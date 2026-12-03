"use server";

import { z } from "zod";
import { assertWellmix } from "@/lib/auth/permissions";
import { assertScreen } from "@/lib/auth/screens";
import {
  getStore,
  REQUIREMENT_TYPES,
  type LinePrompts,
  type ProductFamilyRow,
  type RequirementTemplate,
  type User,
} from "@/lib/db";
import { parseList } from "@/lib/ai/prompts";
import { audit } from "@/lib/services/audit";
import { field, requireUser, run, str } from "./helpers";

/*
 * Regras pela Família (dono, 03/12/2026): Cadastros → Famílias (Categoria),
 * `/app/registry/family`. O checklist da Preparação, as certificações
 * obrigatórias, a agência de arte e os prompts de IA ficam na família e valem
 * para todos os produtos dos grupos dela (src/lib/family-rules.ts). A divisão
 * fica em Equipe → Família e divisão (actions/team.ts). Mesma tela de acesso
 * das antigas Linhas ("lines").
 */

const PAGE = "/app/registry/family";

const familyCode = z
  .string()
  .trim()
  .min(1)
  .max(40)
  .regex(/^[\w.-]+$/);

/** A família do formulário, com a checagem de papel e de tela. */
async function familyOf(user: User, form: FormData): Promise<ProductFamilyRow> {
  assertWellmix(user);
  assertScreen(user, "lines");
  const code = familyCode.parse(str(form, "familyCode"));
  const [family] = await getStore().list("product_families", {
    filter: { code },
  });
  if (!family) throw new Error("family_not_found");
  return family;
}

/** Volta do erro: a mesma família aberta (código só com caracteres seguros). */
function editBack(form: FormData): string {
  const code = familyCode.safeParse(str(form, "familyCode"));
  return code.success ? `${PAGE}?edit=${encodeURIComponent(code.data)}` : PAGE;
}

const back = (family: ProductFamilyRow, extra = "") =>
  `${PAGE}?edit=${encodeURIComponent(family.code)}&saved=1${extra}`;

/** "chave | rótulo | tipo | obrigatório" por linha → checklist da Preparação. */
function parseRequirements(text: string): RequirementTemplate[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 40)
    .map((line) => {
      const [key, label, type = "file", required = "1"] = line
        .split("|")
        .map((p) => p.trim());
      const cleanKey = key
        .replace(/[^a-z0-9_]/gi, "_")
        .toLowerCase()
        .slice(0, 60);
      return {
        key: cleanKey,
        label: (label || key).slice(0, 120),
        type: ((REQUIREMENT_TYPES as readonly string[]).includes(type)
          ? type
          : "file") as RequirementTemplate["type"],
        required: required !== "0",
        role: "supplier" as const,
      };
    })
    .filter((r) => r.key);
}

/** Checklist da Preparação da família (vazio = o padrão). */
export async function saveFamilyRequirementsAction(form: FormData) {
  const user = await requireUser();
  await run(editBack(form), async () => {
    const family = await familyOf(user, form);
    const text = field(form, "requirements", z.string().max(8000));
    const requirements = parseRequirements(text);
    await getStore().update("product_families", family.id, {
      requirements: requirements.length ? requirements : null,
    });
    await audit(
      user,
      "family.requirements",
      "product_family",
      family.code,
      `${family.name}: ${requirements.map((r) => r.key).join(", ") || "padrão"}`,
      { requirements: family.requirements ?? null },
      { requirements },
    );
    return back(family);
  });
}

/** Lista separada por vírgula → certificações obrigatórias (nulo quando vazia). */
export async function setFamilyCertificationsAction(form: FormData) {
  const user = await requireUser();
  await run(editBack(form), async () => {
    const family = await familyOf(user, form);
    const text = field(form, "certifications", z.string().max(500));
    const seen = new Set<string>();
    const list = text
      .split(/[,;\n]/)
      .map((s) => s.trim())
      .filter((s) => {
        const key = s.toLowerCase();
        if (!s || seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    await getStore().update("product_families", family.id, {
      requiredCertifications: list.length ? list : null,
    });
    await audit(
      user,
      "family.certifications",
      "product_family",
      family.code,
      `${family.name}: ${list.join(", ") || "nenhuma"}`,
      { requiredCertifications: family.requiredCertifications ?? null },
      { requiredCertifications: list },
    );
    return back(family);
  });
}

/**
 * Agência de arte da família: os pedidos dos grupos dela a herdam; ao salvar,
 * os pedidos abertos ainda sem agência a recebem.
 */
export async function setFamilyAgencyAction(form: FormData) {
  const user = await requireUser();
  await run(editBack(form), async () => {
    const family = await familyOf(user, form);
    const store = getStore();
    const agencyId = field(form, "agencyId", z.string().max(64)) || null;
    if (agencyId) {
      const party = await store.get("parties", agencyId);
      if (!party || party.type !== "agency" || !party.active)
        throw new Error("invalid_agency");
    }
    await store.update("product_families", family.id, { agencyId });
    const { applyFamilyAgency } = await import("@/lib/services/line-agency");
    const applied = agencyId ? await applyFamilyAgency(family.code) : 0;
    await audit(
      user,
      "family.agency",
      "product_family",
      family.code,
      `${family.name}: ${agencyId ?? "sem agência"}; pedidos abertos atualizados: ${applied}`,
      { agencyId: family.agencyId ?? null },
      { agencyId },
    );
    return back(family, `&agencyApplied=${applied}`);
  });
}

const promptsSchema = z.object({
  descriptionPrompt: z.string().max(4000).nullable(),
  marketingPrompt: z.string().max(4000).nullable(),
  imagePrompt: z.string().max(4000).nullable(),
  requiredAttributes: z.array(z.string().max(60)).max(30),
  validationRules: z.array(z.string().max(300)).max(30),
});

/** Configuração de IA e regras da família (nulo quando tudo vazio). */
export async function saveFamilyPromptsAction(form: FormData) {
  const user = await requireUser();
  await run(editBack(form), async () => {
    const family = await familyOf(user, form);
    const parsed: LinePrompts = promptsSchema.parse({
      descriptionPrompt: str(form, "descriptionPrompt") || null,
      marketingPrompt: str(form, "marketingPrompt") || null,
      imagePrompt: str(form, "imagePrompt") || null,
      requiredAttributes: parseList(str(form, "requiredAttributes")),
      validationRules: parseList(str(form, "validationRules")),
    });
    const empty =
      !parsed.descriptionPrompt &&
      !parsed.marketingPrompt &&
      !parsed.imagePrompt &&
      parsed.requiredAttributes.length === 0 &&
      parsed.validationRules.length === 0;
    await getStore().update("product_families", family.id, {
      prompts: empty ? null : parsed,
    });
    await audit(
      user,
      "family.prompts",
      "product_family",
      family.code,
      `${family.name}: ${empty ? "sem configuração" : `atributos ${parsed.requiredAttributes.join(", ") || "—"}`}`,
      { prompts: family.prompts ?? null },
      { prompts: empty ? null : parsed },
    );
    return back(family);
  });
}

/** Atualizar o cadastro de famílias pelo Sankhya (administrador). */
export async function refreshFamilyRulesAction() {
  const user = await requireUser();
  await run(PAGE, async () => {
    assertWellmix(user);
    assertScreen(user, "lines");
    const { refreshFamiliesFromSankhya } =
      await import("@/lib/services/product-families");
    const result = await refreshFamiliesFromSankhya(user);
    return `${PAGE}?synced=${result.families}`;
  });
}
