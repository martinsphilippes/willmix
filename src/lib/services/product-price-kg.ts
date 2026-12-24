import "server-only";

import { getStore, type User } from "@/lib/db";
import { isOrderOpen } from "@/lib/order-status";
import { audit } from "./audit";
import { BookingNcmError, assertNcmFiller } from "./booking-ncm";

/*
 * Preço/kg do produto (dono, 24/12/2026; docs/FREIGHT_BOOKING.md, seção 9):
 * em USD, vezes o peso líquido, dá o valor da invoice da Solicitação de
 * Container. Quem informa é o despachante: com o NCM, na Mesa do NCM, ou na
 * tabela dos produtos que já estão num pedido de compra aberto. Não é o
 * preço de compra, que o despachante não vê.
 */

/** O maior Preço/kg aceito (USD). */
export const MAX_PRICE_PER_KG = 100_000;

export interface PriceKgRow {
  productId: string;
  code: string | null;
  name: string;
  ncm: string | null;
  netWeightKg: number | null;
  /** Desde quando falta: o pedido aberto mais antigo com o produto. */
  sinceAt: string;
}

/** Produtos dos pedidos de compra abertos sem o Preço/kg no cadastro. */
export async function productsWithoutPriceKg(
  user: User,
): Promise<PriceKgRow[]> {
  assertNcmFiller(user);
  const store = getStore();
  const { followsFreightBooking } = await import("./freight-booking");
  const orders = (
    await store.list("orders", { filter: { flow: "supplier_request" } })
  ).filter((o) => !o.held && isOrderOpen(o.status) && followsFreightBooking(o));
  if (!orders.length) return [];
  const createdAt = new Map(orders.map((o) => [o.id, o.createdAt]));
  const items = await store.list("order_items", {
    filter: { orderId: orders.map((o) => o.id) },
  });
  const since = new Map<string, string>();
  for (const i of items) {
    if (!i.productId) continue;
    const at = createdAt.get(i.orderId)!;
    const before = since.get(i.productId);
    if (!before || at < before) since.set(i.productId, at);
  }
  if (!since.size) return [];
  const products = await store.list("products", {
    filter: { id: [...since.keys()] },
  });
  return products
    .filter((p) => !p.pricePerKg)
    .map((p) => ({
      productId: p.id,
      code: p.sku || p.sankhyaCode || null,
      name: p.name,
      ncm: p.ncm ?? null,
      netWeightKg: p.netWeightKg ?? null,
      sinceAt: since.get(p.id)!,
    }))
    .sort((a, b) => a.sinceAt.localeCompare(b.sinceAt));
}

/** Grava o Preço/kg de cada produto (a Wellmix também pode). */
export async function setProductPricesPerKg(
  user: User,
  prices: ReadonlyMap<string, number>,
): Promise<number> {
  assertNcmFiller(user);
  if (!prices.size) throw new BookingNcmError("price_kg_none");
  const store = getStore();
  // Só os que a tabela mostra: o despachante não mexe em outro produto.
  const open = new Set(
    (await productsWithoutPriceKg(user)).map((r) => r.productId),
  );
  for (const [id, price] of prices) {
    if (!open.has(id)) throw new BookingNcmError("not_found");
    if (!(price > 0 && price <= MAX_PRICE_PER_KG))
      throw new BookingNcmError("price_kg_invalid");
  }
  const now = new Date().toISOString();
  for (const [id, price] of prices) {
    await store.update("products", id, {
      pricePerKg: price,
      pricePerKgAt: now,
      pricePerKgByUserId: user.id,
    });
    await audit(
      user,
      "product.price_per_kg",
      "product",
      id,
      `Preço/kg do produto: USD ${price}`,
    );
  }
  return prices.size;
}
