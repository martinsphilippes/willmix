"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { assertScreen } from "@/lib/auth/screens";
import { ProfileViewReadonlyError } from "@/lib/db/test-scope";
import {
  COLOR_NAME_MAX,
  GROUP_NAME_MAX,
  LAYOUT_NAME_MAX,
  LINE_NAME_MAX,
  REGISTRY_KINDS,
  type RegistryErrorCode,
  type RegistryResult,
} from "@/lib/sankhya-registry";
import type { FormActionState } from "@/lib/form-action-state";
import {
  field,
  oneFile,
  requireUser,
  run,
  runState,
  runStateInPlace,
  str,
} from "./helpers";

/*
 * Grupo, Cód. da Linha e Layout da embalagem criados no Sankhya pelo portal
 * (dono, 01/12/2026; docs/PRODUCT_REGISTRATION.md, "Grupo, Cód. da Linha e
 * Layout: buscar e cadastrar"): do modal do Cadastrar produto e das telas
 * de Cadastros. Aqui só o formato; o serviço confere quem pode e se o
 * Sankhya aceita inclusões. A resposta volta para a tela, que escolhe o
 * recém-criado sem recarregar (o formulário do produto não perde nada).
 */

/** O endereço do portal como quem cadastra o abriu (para o link do PDF). */
async function origin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "";
  const proto = h.get("x-forwarded-proto") ?? "https";
  return `${proto}://${host}`;
}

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
    fileKey: z
      .string()
      .regex(/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/)
      .nullable()
      .optional()
      .transform((v) => v ?? null),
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
    const { pending, ...option } = await svc.createLayout(user, {
      ...data,
      origin: await origin(),
    });
    return { ok: true, kind: "layout", option, pending };
  } catch (error) {
    if (error instanceof svc.RegistryError)
      return { ok: false, error: error.code, detail: error.detail };
    if (error instanceof ProfileViewReadonlyError)
      return { ok: false, error: "view" };
    console.error("[sankhya-registry] criar", data.kind, error);
    return { ok: false, error: "failed" };
  }
}

/**
 * Link assinado para o navegador subir o PDF do layout direto ao
 * armazenamento (nada é gravado; o layout é criado depois, com a chave).
 */
export async function signLayoutFileAction(
  name: unknown,
): Promise<
  | { ok: true; key: string; url: string }
  | { ok: false; error: RegistryErrorCode }
> {
  const user = await requireUser();
  const parsed = z.string().trim().min(1).max(255).safeParse(name);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const svc = await import("@/lib/services/sankhya-registry");
  try {
    return { ok: true, ...(await svc.signLayoutFile(user, parsed.data)) };
  } catch (error) {
    if (error instanceof svc.RegistryError)
      return { ok: false, error: error.code };
    if (error instanceof ProfileViewReadonlyError)
      return { ok: false, error: "view" };
    console.error("[sankhya-registry] link do PDF", error);
    return { ok: false, error: "upload" };
  }
}

const LAYOUTS = "/app/registry/layout";
/** O código do Sankhya ou o id do layout que ainda não está lá. */
const LAYOUT_KEY = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);

/** O lápis da linha: o nome do layout e o Manual de identidade visual. */
export async function updateLayoutAction(
  _prev: FormActionState,
  form: FormData,
): Promise<FormActionState> {
  const user = await requireUser();
  return runState(LAYOUTS, async () => {
    assertScreen(user, "visualIdentity");
    const { updateLayout } = await import("@/lib/services/sankhya-registry");
    await updateLayout(user, LAYOUT_KEY.parse(str(form, "layout")), {
      name: field(form, "name", name(LAYOUT_NAME_MAX)),
      file: await oneFile(form, "file"),
      origin: await origin(),
    });
    return `${LAYOUTS}?layout=saved`;
  });
}

/** O toggle da coluna Situação. */
export async function toggleLayoutAction(
  _prev: FormActionState,
  form: FormData,
): Promise<FormActionState> {
  const user = await requireUser();
  return runStateInPlace(LAYOUTS, async () => {
    assertScreen(user, "visualIdentity");
    const { setLayoutActive } = await import("@/lib/services/sankhya-registry");
    await setLayoutActive(
      user,
      LAYOUT_KEY.parse(str(form, "layout")),
      z.enum(["1", "0"]).parse(str(form, "on")) === "1",
    );
  });
}

/** "Enviar ao Sankhya" no layout que ainda está só no portal. */
export async function retryLayoutSyncAction(form: FormData) {
  const user = await requireUser();
  const back = LAYOUTS;
  await run(back, async () => {
    assertScreen(user, "visualIdentity");
    const { retryLayoutSync } = await import("@/lib/services/sankhya-registry");
    const id = LAYOUT_KEY.parse(str(form, "id"));
    return `${back}?sync=${await retryLayoutSync(user, id)}`;
  });
}

/** "Atualizar do Sankhya" nas telas de Cadastros: lê as listas de novo. */
export async function refreshRegistryAction(form: FormData) {
  const user = await requireUser();
  const kind = z.enum(REGISTRY_KINDS).catch("group").parse(str(form, "kind"));
  const back = `/app/registry/${kind}`;
  await run(back, async () => {
    const svc = await import("@/lib/services/sankhya-registry");
    if (kind === "layout") assertScreen(user, "visualIdentity");
    else {
      assertScreen(user, "products");
      if (!svc.canCreateRegistry(user)) throw new Error("forbidden");
    }
    if (kind === "group") await svc.refreshGroups();
    else {
      const { registrationLookups } =
        await import("@/lib/services/sankhya-lookups");
      await registrationLookups({ refresh: true });
    }
    return `${back}?refreshed=1`;
  });
}

/**
 * Cor da variação fora da lista de cores do Sankhya (dono, 15/12/2026): o
 * botão "Incluir na lista de cores do Sankhya" do Cadastrar produto. O
 * serviço confere quem pode, procura a mesma cor antes e só então inclui.
 */
export async function createColorAction(
  input: unknown,
): Promise<
  | { ok: true; option: { code: string; name: string } }
  | { ok: false; error: RegistryErrorCode; detail?: string | null }
> {
  const user = await requireUser();
  const parsed = z.string().trim().min(1).max(COLOR_NAME_MAX).safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const svc = await import("@/lib/services/sankhya-registry");
  try {
    const made = await svc.createColor(user, parsed.data);
    return { ok: true, option: { code: made.code, name: made.name } };
  } catch (error) {
    if (error instanceof svc.RegistryError)
      return { ok: false, error: error.code, detail: error.detail };
    if (error instanceof ProfileViewReadonlyError)
      return { ok: false, error: "view" };
    console.error("[sankhya-registry] cor", error);
    return { ok: false, error: "failed" };
  }
}
