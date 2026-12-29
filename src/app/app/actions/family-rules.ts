"use server";

import { z } from "zod";
import { assertWellmix } from "@/lib/auth/permissions";
import { assertScreen } from "@/lib/auth/screens";
import {
  getStore,
  REQUIREMENT_TYPES,
  type Family,
  type LinePrompts,
  type RequirementTemplate,
  type User,
} from "@/lib/db";
import { parseList } from "@/lib/ai/prompts";
import { audit } from "@/lib/services/audit";
import { field, requireUser, run, str } from "./helpers";

/*
 * Regras pela Família (dono, 03/12/2026): Cadastros → Famílias,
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
async function familyOf(user: User, form: FormData): Promise<Family> {
  assertWellmix(user);
  assertScreen(user, "lines");
  const code = field(form, "familyCode", familyCode);
  const [family] = await getStore().list("families", {
    filter: { code },
  });
  if (!family) throw new Error("family_not_found");
  return family;
}

/**
 * Página da família (dono, 06/12/2026: cada família numa página própria com
 * abas e um Salvar só), `/app/registry/family/<código>`. O antigo `?edit=`
 * da lista leva para lá.
 */
const familyPage = (code: string) => `${PAGE}/${encodeURIComponent(code)}`;

/** Volta do erro: a mesma família aberta (código só com caracteres seguros). */
function editBack(form: FormData): string {
  const code = familyCode.safeParse(str(form, "familyCode"));
  return code.success ? familyPage(code.data) : PAGE;
}

/** Os três nomes da Família (só o em português é obrigatório). */
const readNames = (form: FormData) => {
  const name = z.string().trim().max(160);
  return {
    name: field(form, "familyName", name),
    nameEn: field(form, "familyNameEn", name) || null,
    nameZh: field(form, "familyNameZh", name) || null,
  };
};

/** Família nova (dono, 23/12/2026), ainda sem Categoria do grupo. */
export async function createFamilyAction(form: FormData) {
  const user = await requireUser();
  await run(PAGE, async () => {
    const { createFamily } = await import("@/lib/services/families");
    await createFamily(user, readNames(form));
    return `${PAGE}?created=1`;
  });
}

/**
 * A Família de cada Categoria do grupo do Sankhya, a tabela inteira num
 * Salvar só (dono, 23/12/2026).
 */
export async function saveCategoryFamiliesAction(form: FormData) {
  const user = await requireUser();
  await run(PAGE, async () => {
    const choices = new Map<string, string>();
    for (const key of form.keys())
      if (key.startsWith("category."))
        choices.set(
          familyCode.parse(key.slice("category.".length)),
          field(form, key, familyCode),
        );
    const { setCategoryFamilies } = await import("@/lib/services/families");
    const moved = await setCategoryFamilies(user, choices);
    return `${PAGE}?mapped=${moved}#categories`;
  });
}

/** Os Suppliers marcados na Família. */
const readSuppliers = (form: FormData): string[] =>
  z.array(z.string().max(64)).max(1000).parse(form.getAll("supplierId"));

/** Os Suppliers de uma Família, direto na lista (dono, 23/12/2026). */
export async function saveFamilySuppliersAction(form: FormData) {
  const user = await requireUser();
  await run(PAGE, async () => {
    const family = await familyOf(user, form);
    const { applyFamilySuppliers, planFamilySuppliers } =
      await import("@/lib/services/product-families");
    await applyFamilySuppliers(
      user,
      family,
      await planFamilySuppliers(user, family, readSuppliers(form)),
    );
    return `${PAGE}?suppliers=${encodeURIComponent(family.code)}`;
  });
}

const back = (family: Family, extra = "") =>
  `${familyPage(family.code)}?saved=1${extra}`;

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

/*
 * Cada parte das regras em dois passos: ler e validar o formulário
 * (`read…`) e gravar com o registro na auditoria (`apply…`). As ações de
 * uma parte só (o editor antigo) e o Salvar único da página da família
 * (`saveFamilyAction`) usam os mesmos passos.
 */

function readRequirements(form: FormData): RequirementTemplate[] {
  return parseRequirements(field(form, "requirements", z.string().max(8000)));
}

async function applyRequirements(
  user: User,
  family: Family,
  requirements: RequirementTemplate[],
) {
  await getStore().update("families", family.id, {
    requirements: requirements.length ? requirements : null,
  });
  await audit(
    user,
    "family.requirements",
    "family",
    family.code,
    `${family.name}: ${requirements.map((r) => r.key).join(", ") || "padrão"}`,
    { requirements: family.requirements ?? null },
    { requirements },
  );
}

/** Lista separada por vírgula → certificações, sem repetidas. */
function readCertifications(form: FormData): string[] {
  const text = field(form, "certifications", z.string().max(500));
  const seen = new Set<string>();
  return text
    .split(/[,;\n]/)
    .map((s) => s.trim())
    .filter((s) => {
      const key = s.toLowerCase();
      if (!s || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

async function applyCertifications(user: User, family: Family, list: string[]) {
  await getStore().update("families", family.id, {
    requiredCertifications: list.length ? list : null,
  });
  await audit(
    user,
    "family.certifications",
    "family",
    family.code,
    `${family.name}: ${list.join(", ") || "nenhuma"}`,
    { requiredCertifications: family.requiredCertifications ?? null },
    { requiredCertifications: list },
  );
}

/** A agência escolhida (vazio = nenhuma); só agência ativa. */
async function readAgency(form: FormData): Promise<string | null> {
  const agencyId = field(form, "agencyId", z.string().max(64)) || null;
  if (agencyId) {
    const party = await getStore().get("parties", agencyId);
    if (!party || party.type !== "agency" || !party.active)
      throw new Error("invalid_agency");
  }
  return agencyId;
}

/** Grava a agência; os pedidos abertos ainda sem agência a recebem. */
async function applyAgency(
  user: User,
  family: Family,
  agencyId: string | null,
): Promise<number> {
  await getStore().update("families", family.id, { agencyId });
  const { applyFamilyAgency } = await import("@/lib/services/line-agency");
  const applied = agencyId ? await applyFamilyAgency(family.code) : 0;
  await audit(
    user,
    "family.agency",
    "family",
    family.code,
    `${family.name}: ${agencyId ?? "sem agência"}; pedidos abertos atualizados: ${applied}`,
    { agencyId: family.agencyId ?? null },
    { agencyId },
  );
  return applied;
}

const promptsSchema = z.object({
  descriptionPrompt: z.string().max(4000).nullable(),
  marketingPrompt: z.string().max(4000).nullable(),
  imagePrompt: z.string().max(4000).nullable(),
  requiredAttributes: z.array(z.string().max(60)).max(30),
  validationRules: z.array(z.string().max(300)).max(30),
});

/** Configuração de IA do formulário; nulo quando tudo vazio. */
function readPrompts(form: FormData): LinePrompts | null {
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
  return empty ? null : parsed;
}

async function applyPrompts(
  user: User,
  family: Family,
  prompts: LinePrompts | null,
) {
  await getStore().update("families", family.id, { prompts });
  await audit(
    user,
    "family.prompts",
    "family",
    family.code,
    `${family.name}: ${prompts ? `atributos ${prompts.requiredAttributes?.join(", ") || "—"}` : "sem configuração"}`,
    { prompts: family.prompts ?? null },
    { prompts },
  );
}

const same = (a: unknown, b: unknown) =>
  JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/**
 * Salvar único da página da família (dono, 06/12/2026): nome, checklist,
 * Suppliers, certificações, agência e IA de uma vez. Tudo é validado antes de gravar
 * (um campo recusado não deixa nada pela metade), e só a parte que mudou
 * é gravada e vai para a auditoria. A agência, quando há, é aplicada de novo
 * aos pedidos abertos sem agência, como no Salvar da agência de antes.
 */
export async function saveFamilyAction(form: FormData) {
  const user = await requireUser();
  await run(editBack(form), async () => {
    const family = await familyOf(user, form);
    const names = readNames(form);
    const requirements = readRequirements(form);
    const certifications = readCertifications(form);
    const agencyId = await readAgency(form);
    const prompts = readPrompts(form);
    const { applyFamilySuppliers, planFamilySuppliers } =
      await import("@/lib/services/product-families");
    const suppliers = await planFamilySuppliers(
      user,
      family,
      readSuppliers(form),
    );
    const { renameFamily } = await import("@/lib/services/families");
    await renameFamily(user, family, names);
    await applyFamilySuppliers(user, family, suppliers);
    if (!same(requirements.length ? requirements : null, family.requirements))
      await applyRequirements(user, family, requirements);
    if (
      !same(
        certifications.length ? certifications : null,
        family.requiredCertifications,
      )
    )
      await applyCertifications(user, family, certifications);
    let applied = 0;
    if (agencyId !== (family.agencyId ?? null))
      applied = await applyAgency(user, family, agencyId);
    else if (agencyId) {
      const { applyFamilyAgency } = await import("@/lib/services/line-agency");
      applied = await applyFamilyAgency(family.code);
    }
    if (!same(prompts, family.prompts))
      await applyPrompts(user, family, prompts);
    return back(family, applied ? `&agencyApplied=${applied}` : "");
  });
}

/** Ler de novo as Categorias do grupo do Sankhya (administrador). */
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
