import type { Translate } from "@/i18n";
import type { DictionaryKey } from "@/i18n/dictionaries";

/*
 * Vendas → Amostras, Ofertas e Venda (dono, 08/12/2026; docs/FLOW_MENU.md,
 * "Decisões do dono sobre os passos parados", segunda rodada): regras puras,
 * sem banco nem tela.
 *
 * - O texto do que espera em cada passo, com singular e plural de verdade
 *   (nada de "produto(s)"): "1 amostra a oferecer" / "3 amostras a
 *   oferecer", "1 produto sem oferta" / "2 produtos sem oferta", "1 ordem de
 *   venda a agendar" / "2 ordens de venda a agendar".
 * - A oferta do produto é do pedido e do produto (`sales_offers.orderId`):
 *   no pedido, o produto está oferecido pela oferta ligada a ele; a oferta
 *   antiga, sem pedido, vale para o produto em todos os pedidos (como antes).
 */

export type SalesStepKey = "samples" | "offers" | "sale";

/** A chave do texto "N … a …" do passo, no singular com 1. */
export function salesPendingKey(
  step: SalesStepKey,
  count: number,
): DictionaryKey {
  return `flow.all.sales.${step}${count === 1 ? ".one" : ""}` as DictionaryKey;
}

/** "1 amostra a oferecer", "2 produtos sem oferta", "3 ordens de venda a agendar". */
export function salesPendingText(
  t: Translate,
  step: SalesStepKey,
  count: number,
): string {
  return t(salesPendingKey(step, count), { count: String(count) });
}

/** "1 pedido" / "2 pedidos" (o resumo das Pendências de Vendas). */
export function ordersCountText(t: Translate, count: number): string {
  return t(count === 1 ? "flow.sales.orders.one" : "flow.sales.orders", {
    count: String(count),
  });
}

/** "1 produto" / "2 produtos". */
export function productsCountText(t: Translate, count: number): string {
  return t(count === 1 ? "flow.sales.products.one" : "flow.sales.products", {
    count: String(count),
  });
}

/** O passo de Vendas de uma pendência do menu, se for um. */
export function salesStepOfKind(kind: string): SalesStepKey | null {
  return kind === "sales_sample"
    ? "samples"
    : kind === "sales_product"
      ? "offers"
      : kind === "sales_sale"
        ? "sale"
        : null;
}

interface OfferLike {
  kind: string;
  orderId: string | null;
  productId: string | null;
}

/**
 * A oferta vale para este produto neste pedido? A do pedido (gravada no
 * pedido no passo) ou a antiga, sem pedido (vale para o produto em todos).
 */
export function offerCountsFor(
  offer: OfferLike,
  productId: string,
  orderId: string,
): boolean {
  return (
    offer.kind === "product" &&
    offer.productId === productId &&
    (!offer.orderId || offer.orderId === orderId)
  );
}

/**
 * Quantos esperam numa pendência de Vendas, na unidade do passo: a amostra
 * conta os produtos que ela traz (ao menos 1), a ordem de venda e o produto
 * sem oferta contam 1. O resumo da aba Pendências soma por aqui (antes, "1
 * pedido(s) · 0 produto(s)": a pendência da amostra não traz os itens).
 */
export function salesUnitsOf(task: {
  kind: string;
  text?: { values?: Record<string, string | number> } | null;
}): number {
  if (task.kind === "sales_sample")
    return Math.max(1, Number(task.text?.values?.count) || 0);
  return salesStepOfKind(task.kind) ? 1 : 0;
}

/** O resumo da aba Pendências de Vendas: "1 pedido · 3 amostras a oferecer". */
export function salesSummaryText(
  t: Translate,
  step: SalesStepKey,
  orders: number,
  tasks: readonly Parameters<typeof salesUnitsOf>[0][],
): string {
  const count = tasks.reduce((n, x) => n + salesUnitsOf(x), 0);
  return t("flow.sales.summary", {
    orders: ordersCountText(t, orders),
    pending: salesPendingText(t, step, count),
  });
}

/**
 * A ordem de venda já tem o preço do produto? (Venda: o preço que existe só
 * se confere no agendamento, sem campo; dono, 08/12/2026.)
 */
export function salePriceSet(price: number | null | undefined): boolean {
  return typeof price === "number" && Number.isFinite(price) && price > 0;
}

/** O produto já foi oferecido neste pedido (pela regra acima)? */
export function productOfferedInOrder(
  offers: readonly OfferLike[],
  productId: string,
  orderId: string,
): boolean {
  return offers.some((o) => offerCountsFor(o, productId, orderId));
}
