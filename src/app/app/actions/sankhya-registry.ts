"use server";

import { z } from "zod";
import { assertScreen } from "@/lib/auth/screens";
import {
  GROUP_NAME_MAX,
  LAYOUT_LINK_MAX,
  LAYOUT_NAME_MAX,
  LINE_NAME_MAX,
  REGISTRY_KINDS,
  type RegistryResult,
} from "@/lib/sankhya-registry";
import { requireUser, run, str } from "./helpers";

/*
 * Grupo, Cód. da Linha e Layout da embalagem criados no Sankhya pelo portal
 * (dono, 01/12/2026; docs/PRODUCT_REGISTRATION.md, "Grupo, Cód. da Linha e
 * Layout: buscar e cadastrar"): do modal do Cadastrar produto e das telas
 * de Cadastros. Aqui só o formato; o serviço confere quem pode e se o
 * Sankhya aceita inclusões. A resposta volta para a tela, que escolhe o
 * recém-criado sem recarregar (o formulário do produto não perde nada).
 */

const CODE = z.string().regex(/^\d{1,12}$/);
const name = (max: number) => z.string().trim().min(1).max(max);
const level = z.union([
  z.object({ code: CODE }).strict(),
  z.object({ name: name(GROUP_NAME_MAX) }).strict(),
]);

const schema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("group"),
    name: name(GROUP_NAME_MAX),
    categoryCode: CODE,
    collection: level,
    subgroup: level,
  }),
  z.object({ kind: z.literal("line"), name: name(LINE_NAME_MAX) }),
  z.object({
    kind: z.literal("layout"),
    name: name(LAYOUT_NAME_MAX),
    brandCode: CODE,
    link: z
      .string()
      .trim()
      .max(LAYOUT_LINK_MAX)
      .nullable()
      .optional()
      .transform((v) => v || null),
  }),
]);

export async function createRegistryItemAction(
  input: unknown,
): Promise<RegistryResult> {
  const user = await requireUser();
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const data = parsed.data;
  const svc = await import("@/lib/services/sankhya-registry");
  try {
    if (data.kind === "group") {
      const made = await svc.createGroup(user, data);
      return { ok: true, kind: "group", ...made };
    }
    if (data.kind === "line")
      return {
        ok: true,
        kind: "line",
        option: await svc.createLine(user, data.name),
      };
    return {
      ok: true,
      kind: "layout",
      option: await svc.createLayout(user, data),
    };
  } catch (error) {
    if (error instanceof svc.RegistryError)
      return { ok: false, error: error.code, detail: error.detail };
    console.error("[sankhya-registry] criar", data.kind, error);
    return { ok: false, error: "failed" };
  }
}

/** "Atualizar do Sankhya" nas telas de Cadastros: lê as listas de novo. */
export async function refreshRegistryAction(form: FormData) {
  const user = await requireUser();
  const kind = z.enum(REGISTRY_KINDS).catch("group").parse(str(form, "kind"));
  const back = `/app/registry/${kind}`;
  await run(back, async () => {
    assertScreen(user, "products");
    const svc = await import("@/lib/services/sankhya-registry");
    if (!svc.canCreateRegistry(user)) throw new Error("forbidden");
    if (kind === "group") await svc.refreshGroups();
    else {
      const { registrationLookups } =
        await import("@/lib/services/sankhya-lookups");
      await registrationLookups({ refresh: true });
    }
    return `${back}?refreshed=1`;
  });
}
