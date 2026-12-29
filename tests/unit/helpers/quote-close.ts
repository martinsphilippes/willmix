/*
 * Fecha a Pre-order de compra com um fornecedor (dono, 23/12/2026;
 * docs/PURCHASE_DEMAND.md, "Preço campeão e contraproposta automática"), pelo
 * caminho de verdade: a contraproposta aceita por ele, quando houve rodada, a
 * escolha do Comprador e a criação das Pre-orders e do pedido.
 *
 * Importe depois de `withTempStore()`.
 */
import type { PurchaseQuote, User } from "@/lib/db";

export async function closeQuoteWith(
  buyer: User,
  quoteId: string,
  responseId: string,
  now = new Date(),
): Promise<PurchaseQuote> {
  const { getStore } = await import("@/lib/db");
  const round = await import("@/lib/services/quote-round");
  const store = getStore();
  const stage = async () =>
    (await store.get("purchase_quotes", quoteId))!.round?.stage ?? null;
  let at = now;
  if ((await stage()) === "proposal") {
    const r = (await store.get("purchase_quote_responses", responseId))!;
    const asked = r.proposal!.items.filter((i) => !i.own);
    if (asked.length) {
      const suppliers = await store.list("users", {
        filter: { role: "supplier" },
      });
      const owner =
        suppliers.find((u) => u.partyId === r.supplierId) ??
        ({ ...suppliers[0], partyId: r.supplierId } as User);
      await round.answerQuoteProposal(
        owner,
        quoteId,
        asked.map((i) => ({
          productId: i.productId,
          decision: "accept" as const,
          price: null,
        })),
        new Date(Date.parse(r.dueAt) - 60_000),
      );
    }
    // Os outros não respondem: o prazo da rodada acaba.
    const responses = await store.list("purchase_quote_responses", {
      filter: { quoteId },
    });
    at = new Date(
      Math.max(...responses.map((x) => Date.parse(x.dueAt)), now.getTime()) + 1,
    );
    await round.advanceQuote(
      (await store.get("purchase_quotes", quoteId))!,
      responses,
      at,
    );
  }
  if ((await stage()) !== "placing")
    await round.chooseQuoteSupplier(
      buyer,
      quoteId,
      responseId,
      { shortConfirmed: true },
      at,
    );
  await round.placeQuoteOrders(quoteId);
  return (await store.get("purchase_quotes", quoteId))!;
}
