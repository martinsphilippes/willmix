"use server";

import { z } from "zod";
import { getT } from "@/i18n/server";
import { assertScreen } from "@/lib/auth/screens";
import { brazilDay } from "@/lib/supplier-terms";
import { revalidatePath } from "next/cache";
import { errorCode, requireUser, run, str, fieldNumber } from "./helpers";

/*
 * Carrinho da vitrine (Explorar). O serviço confere o papel (só o cliente, no
 * próprio carrinho, com os pedidos pela vitrine ligados) e o produto (ativo
 * no catálogo); aqui, formato e limites.
 */

const ID = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);
const quantitySchema = z.number().int().min(1).max(10_000_000);
const notesSchema = z.string().max(500).nullable();
/** Variação escolhida (produto com variações); vazio = sem variação. */
const variantSchema = ID.nullable();

/** Volta só para telas da vitrine (o formulário diz de onde veio). */
function exploreBack(form: FormData, fallback: string) {
  const back = str(form, "back");
  return /^\/app\/explore(\/[A-Za-z0-9_-]{1,64}|\/cart)?(\?[A-Za-z0-9_=&%.+~*-]{0,1500})?$/.test(
    back,
  )
    ? back
    : fallback;
}

/** Tira da volta os avisos da ação anterior (added, qty, error) e junta os novos. */
function withParams(path: string, params: Record<string, string>) {
  const [base, query = ""] = path.split("?");
  const next = new URLSearchParams(query);
  for (const key of ["added", "qty", "error", "fields", "at"]) next.delete(key);
  for (const [k, v] of Object.entries(params)) next.set(k, v);
  const s = next.toString();
  return s ? `${base}?${s}` : base;
}

const optionalText = (form: FormData, key: string) => {
  const v = str(form, key);
  return v ? v : null;
};

export async function addToCartAction(form: FormData) {
  const user = await requireUser();
  const productId = str(form, "productId").slice(0, 64);
  const back = exploreBack(form, "/app/explore");
  await run(back, async () => {
    assertScreen(user, "explore");
    const id = ID.parse(productId);
    const quantity = fieldNumber(form, "quantity", quantitySchema);
    const notes = notesSchema.parse(optionalText(form, "notes"));
    const variantId = variantSchema.parse(optionalText(form, "variantId"));
    const { addToCart } = await import("@/lib/services/cart");
    await addToCart(user, id, quantity, notes, variantId);
    const target = withParams(back, { added: id, qty: String(quantity) });
    // Na grade, volta para o card (e não para o topo da lista).
    return back.startsWith("/app/explore?") || back === "/app/explore"
      ? `${target}#p-${id}`
      : target;
  });
}

/**
 * "Solicitar orçamento agora": só este produto, com a quantidade e a
 * personalização da tela; o carrinho fica como está.
 */
export async function requestNowAction(form: FormData) {
  const user = await requireUser();
  const productId = str(form, "productId").slice(0, 64);
  const back = exploreBack(form, "/app/explore");
  await run(back, async () => {
    assertScreen(user, "explore");
    const id = ID.parse(productId);
    const quantity = fieldNumber(form, "quantity", quantitySchema);
    const notes = notesSchema.parse(optionalText(form, "notes"));
    const variantId = variantSchema.parse(optionalText(form, "variantId"));
    const t = await getT();
    const { requestProductNow } = await import("@/lib/services/cart");
    const { request, salesOrder } = await requestProductNow(
      user,
      id,
      quantity,
      notes,
      t,
      variantId,
    );
    return request
      ? // A página da solicitação, também com um produto só (docs/ORDER_LEVEL_LISTS.md).
        `/app/requests/batch/${encodeURIComponent(request.groupId ?? request.id)}?created=1&fromCart=1`
      : `/app/explore/cart?sent=1&sale=${salesOrder!.number}`;
  });
}

/*
 * Atualizar e remover itens não mudam de tela: o que o cliente já digitou no
 * resumo (data e observações) continua lá, os valores recalculam no lugar e
 * o erro aparece no próprio item (some no próximo acerto).
 */
export type CartLineState = { error: string | null };

/**
 * Atualizar ou remover um item (campo `op`): uma ação só por item, para o
 * aviso refletir sempre o último resultado. Sempre recarrega os dados (com
 * erro também: um item já enviado em outra aba some da tela).
 */
export async function cartLineAction(
  _prev: CartLineState,
  form: FormData,
): Promise<CartLineState> {
  const user = await requireUser();
  let error: string | null = null;
  try {
    assertScreen(user, "explore");
    const itemId = ID.parse(str(form, "itemId"));
    const service = await import("@/lib/services/cart");
    if (str(form, "op") === "remove") {
      await service.removeCartItem(user, itemId);
    } else {
      const quantity = fieldNumber(form, "quantity", quantitySchema);
      const notes = notesSchema.parse(optionalText(form, "notes"));
      await service.updateCartItem(user, itemId, quantity, notes);
    }
  } catch (e) {
    error = errorCode("/app/explore/cart", e);
  }
  revalidatePath("/app", "layout");
  return { error };
}

/** Data do "quando você precisa": dia válido, de hoje em diante. */
function needByDate(form: FormData): string | null {
  const v = optionalText(form, "deadline");
  if (!v) return null;
  const valid =
    /^\d{4}-\d{2}-\d{2}$/.test(v) &&
    new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) === v;
  if (!valid || v < (brazilDay(new Date()) ?? ""))
    throw new Error("cart_deadline_invalid");
  return v;
}

export async function checkoutCartAction(form: FormData) {
  const user = await requireUser();
  await run("/app/explore/cart", async () => {
    assertScreen(user, "explore");
    let deadline: string | null;
    try {
      deadline = needByDate(form);
    } catch {
      throw new Error("cart_deadline_invalid");
    }
    const notes = z
      .string()
      .max(2000)
      .nullable()
      .parse(optionalText(form, "notes"));
    const t = await getT();
    const { checkoutCart } = await import("@/lib/services/cart");
    const { requests: created, salesOrder } = await checkoutCart(
      user,
      { deadline, notes },
      t,
    );
    // Pronta entrega (ordem de venda) e encomenda (docs/PURCHASE_DEMAND.md):
    // a tela mostra as duas coisas que nasceram.
    const sale = salesOrder ? `&sale=${salesOrder.number}` : "";
    const first = created[0];
    if (!first) return `/app/explore/cart?sent=1${sale}`;
    // A página da solicitação, também com um produto só (docs/ORDER_LEVEL_LISTS.md).
    return `/app/requests/batch/${encodeURIComponent(first.groupId ?? first.id)}?created=${created.length}&fromCart=1${sale}`;
  });
}
