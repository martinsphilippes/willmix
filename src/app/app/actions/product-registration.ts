"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { assertRole } from "@/lib/auth/permissions";
import {
  errorCode,
  invalidFieldNames,
  requireUser,
  run,
  str,
  field,
} from "./helpers";

/*
 * Cadastrar produto (dono, 26/11/2026; docs/PRODUCT_REGISTRATION.md): gravar
 * o rascunho, cadastrar o produto no portal (e enviar ao Sankhya) e reenviar
 * ao Sankhya. As regras ficam no serviço (src/lib/services/product-registration.ts).
 *
 * O rascunho é gravado antes de tudo: com qualquer recusa, o que foi
 * digitado volta na tela (o formulário é grande demais para se perder).
 */

const ID = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);
const LIST = "/app/product-registration";

/** Os campos do formulário (nome "f.<campo>"). */
function formValues(form: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of form.entries())
    if (key.startsWith("f.") && typeof value === "string")
      out[key.slice(2)] = value;
  return out;
}

function itemIds(form: FormData): string[] {
  return z
    .array(ID)
    .max(60)
    .parse(
      form.getAll("itemIds").filter((v): v is string => typeof v === "string"),
    );
}

const withParams = (target: string, params: Record<string, string>) => {
  const url = new URL(target, "http://x");
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  return url.pathname + url.search + url.hash;
};

export async function registrationAction(form: FormData) {
  const user = await requireUser();
  const raw = str(form, "id");
  const back = ID.safeParse(raw).success ? `${LIST}/${raw}` : LIST;
  const intent = z
    .enum(["draft", "register", "send", "similarPick", "similarApply"])
    .catch("draft")
    .parse(str(form, "intent"));
  let target = back;
  let anchor = "#cadastro";
  try {
    const id = ID.parse(raw);
    const svc = await import("@/lib/services/product-registration");
    const values = formValues(form);
    // Pelo produto pai (dono, 11/12/2026): o formulário vale para todas as
    // variações, cada uma com a cor solicitada e o Pantone dela.
    const family = str(form, "family") === "1";
    await svc.saveRegistrationDraft(user, id, values, { family });
    if (intent === "draft")
      target = withParams(back, { registration: "saved" });
    else if (intent === "similarPick") {
      // "É semelhante a algum do catálogo?" (dono, 27/11/2026): com o
      // rascunho gravado, abre o quadro dos campos a trazer.
      const similar = ID.parse(str(form, "similarId"));
      target = withParams(back, { similar });
      anchor = "#semelhante";
    } else if (intent === "similarApply") {
      const similar = ID.parse(str(form, "similarId"));
      const fields = z
        .array(z.string().regex(/^[A-Za-z]{1,40}$/))
        .max(120)
        .parse(
          form
            .getAll("similarField")
            .filter((v): v is string => typeof v === "string"),
        );
      const n = await svc.applySimilarProduct(
        user,
        id,
        values,
        similar,
        fields,
      );
      target = withParams(back, { similarApplied: String(n) });
    } else if (family && (intent === "register" || intent === "send")) {
      const result = await svc.registerFamily(user, id, values, itemIds(form));
      target = withParams(back, {
        ...(result.created ? { product: "created" } : {}),
        erp: result.send,
      });
    } else if (intent === "register") {
      const result = await svc.registerProduct(user, id, values, itemIds(form));
      target = withParams(back, { product: "created", erp: result.send });
    } else {
      const sent = await svc.sendRegistration(user, id, values);
      target = withParams(back, { erp: sent });
    }
  } catch (error) {
    const { ProductRegistrationError } =
      await import("@/lib/services/product-registration");
    const fields =
      error instanceof ProductRegistrationError
        ? error.fields
        : invalidFieldNames(error);
    target = withParams(back, {
      error: errorCode(back, error),
      ...(fields.length
        ? { fields: fields.slice(0, 20).join(","), at: String(Date.now()) }
        : {}),
    });
  }
  revalidatePath("/app", "layout");
  redirect(`${target}${target.includes("error=") ? "#cadastro" : anchor}`);
}

/**
 * Rascunho automático (dono, 15/12/2026): o mesmo "Gravar rascunho", chamado
 * pela tela a cada pausa, sem recarregar a página. Como a tela abre com o
 * rascunho gravado, o que foi digitado volta ao atualizar, sair e voltar.
 */
export async function autosaveRegistrationAction(
  form: FormData,
): Promise<{ ok: true; savedAt: string } | { ok: false }> {
  const user = await requireUser();
  const parsed = ID.safeParse(str(form, "id"));
  if (!parsed.success) return { ok: false };
  try {
    const svc = await import("@/lib/services/product-registration");
    await svc.saveRegistrationDraft(user, parsed.data, formValues(form), {
      family: str(form, "family") === "1",
    });
    return { ok: true, savedAt: new Date().toISOString() };
  } catch (error) {
    console.error("[product-registration] rascunho automático", error);
    return { ok: false };
  }
}

/** Conversa com o GP no Cadastrar produto (dono, 30/11/2026). */
export async function registrationChatAction(form: FormData) {
  const user = await requireUser();
  const raw = str(form, "id");
  const back = ID.safeParse(raw).success ? `${LIST}/${raw}` : LIST;
  let target = back;
  try {
    const id = ID.parse(raw);
    const body = field(form, "body", z.string().trim().min(1).max(2000));
    const svc = await import("@/lib/services/product-registration");
    await svc.postRegistrationChat(user, id, body);
  } catch (error) {
    target = withParams(back, { error: errorCode(back, error) });
  }
  revalidatePath(back);
  redirect(`${target}#conversa-gp`);
}

/** Lê de novo as listas do Sankhya (grupos, linha, embalagem, unidades...). */
export async function refreshRegistrationListsAction() {
  const user = await requireUser();
  const back = `${LIST}/sankhya`;
  await run(`${back}#campos-sankhya`, async () => {
    const svc = await import("@/lib/services/product-registration");
    svc.assertRegistration(user);
    const { registrationLookups } =
      await import("@/lib/services/sankhya-lookups");
    await registrationLookups({ refresh: true });
    return withParams(back, { lists: "1" }) + "#campos-sankhya";
  });
}

/** Tabela de cada lista ("TABELA.CODIGO.NOME"), escolhida pelo administrador. */
export async function saveRegistrationListSourcesAction(form: FormData) {
  const user = await requireUser();
  const back = `${LIST}/sankhya`;
  await run(`${back}#campos-sankhya`, async () => {
    const svc = await import("@/lib/services/product-registration");
    svc.assertRegistration(user);
    const sources: Record<string, string> = {};
    for (const [key, value] of form.entries())
      if (key.startsWith("source.") && typeof value === "string")
        sources[key.slice(7)] = value;
    const lookups = await import("@/lib/services/sankhya-lookups");
    await lookups.saveLookupSources(user, sources);
    await lookups.registrationLookups({ refresh: true });
    return withParams(back, { lists: "1" }) + "#campos-sankhya";
  });
}

/** Lê de novo os campos da TGFPRO no dicionário do Sankhya. */
export async function loadRegistrationDictionaryAction() {
  const user = await requireUser();
  const back = `${LIST}/sankhya`;
  await run(`${back}#campos-sankhya`, async () => {
    const svc = await import("@/lib/services/product-registration");
    const dictionary = await svc.loadProductDictionary(user);
    return (
      withParams(back, { dictionary: String(dictionary.fields.length) }) +
      "#campos-sankhya"
    );
  });
}

/** De-para escolhido pelo administrador (coluna da TGFPRO por campo). */
export async function saveRegistrationFieldMapAction(form: FormData) {
  const user = await requireUser();
  const back = `${LIST}/sankhya`;
  await run(`${back}#campos-sankhya`, async () => {
    const map: Record<string, string> = {};
    for (const [key, value] of form.entries())
      if (key.startsWith("map.") && typeof value === "string")
        map[key.slice(4)] = value;
    const svc = await import("@/lib/services/product-registration");
    await svc.saveFieldOverrides(user, map);
    return withParams(back, { map: "saved" }) + "#campos-sankhya";
  });
}

/**
 * Cópia de teste só no portal (dono, 15/12/2026; docs/PRODUCT_REGISTRATION.md,
 * "Cópia de teste só no portal"): só o administrador (decisão D3 do dono,
 * 21/12/2026, docs/LIMPEZA_GO_LIVE.md; o serviço confere de novo). Abre o
 * pedido criado.
 */
export async function portalTestCopyAction(form: FormData) {
  const user = await requireUser();
  const raw = str(form, "id");
  const back = ID.safeParse(raw).success ? `${LIST}/${raw}` : LIST;
  let target = back;
  try {
    assertRole(user, ["admin"]);
    const id = ID.parse(raw);
    const svc = await import("@/lib/services/product-registration");
    const copy = await svc.createPortalTestCopy(user, id);
    target = `/app/orders/${copy.orderId}?testCopy=1`;
  } catch (error) {
    target = withParams(back, { error: errorCode(back, error) });
  }
  revalidatePath("/app", "layout");
  redirect(target);
}

/**
 * Trava da Pre-order no cadastro (dono, 16/12/2026; docs/PRODUCT_REGISTRATION.md,
 * "Trava da Pre-order no cadastro"): "Iniciar o cadastro desta Pre-order"
 * (`do=start`) e "Liberar a trava" (`do=release`).
 */
export async function registrationLockAction(form: FormData) {
  const user = await requireUser();
  const raw = str(form, "id");
  const back = ID.safeParse(raw).success ? `${LIST}/${raw}` : LIST;
  let target = back;
  try {
    const id = ID.parse(raw);
    const svc = await import("@/lib/services/registration-lock");
    if (str(form, "do") === "release") {
      await svc.releaseRegistrationLock(user, id);
      target = withParams(back, { lock: "released" });
    } else {
      await svc.startRegistrationLock(user, id);
      target = withParams(back, { lock: "started" });
    }
  } catch (error) {
    target = withParams(back, { error: errorCode(back, error) });
  }
  revalidatePath(LIST);
  redirect(target);
}
