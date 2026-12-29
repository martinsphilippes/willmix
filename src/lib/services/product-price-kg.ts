import "server-only";

import { getStore, type NcmPrice, type User } from "@/lib/db";
import { normalizeNcm } from "@/lib/fiscal";
import { isOrderOpen } from "@/lib/order-status";
import { audit } from "./audit";
import { BookingNcmError, activeBrokers, assertNcmFiller } from "./booking-ncm";

/*
 * Preço/kg (dono, 24/12/2026; docs/FREIGHT_BOOKING.md, seção 9): em USD,
 * vezes o peso líquido, dá o valor da invoice da Solicitação de Container.
 * Desde 28/12/2026 é do NCM (`ncm_prices`): vale para todos os produtos dele,
 * e o NCM sem valor vira pendência do despachante, no produto já pedido e no
 * item do book, assim que o NCM entra. O valor gravado no próprio produto
 * (`products.pricePerKg`) vale na frente do valor do NCM. Não é o preço de
 * compra, que o despachante não vê.
 */

/** O maior Preço/kg aceito (USD). */
export const MAX_PRICE_PER_KG = 100_000;

/** Os Preço/kg gravados, por NCM. Sem a tabela no banco, nenhum. */
export async function ncmPrices(
  ncms: Iterable<string | null | undefined>,
): Promise<Map<string, NcmPrice>> {
  const keys = [
    ...new Set([...ncms].map(normalizeNcm).filter((n): n is string => !!n)),
  ];
  if (!keys.length) return new Map();
  try {
    const rows = await getStore().list("ncm_prices", { filter: { ncm: keys } });
    return new Map(rows.map((r) => [r.ncm, r]));
  } catch (error) {
    const { isSchemaMissing } = await import("@/lib/db/errors");
    if (isSchemaMissing(error)) return new Map();
    throw error;
  }
}

/** O Preço/kg de cada produto: o dele ou, sem ele, o do NCM. */
export async function productPricesPerKg(
  products: ReadonlyArray<{
    id: string;
    ncm?: string | null;
    pricePerKg?: number | null;
  }>,
): Promise<Map<string, number | null>> {
  const byNcm = await ncmPrices(
    products.filter((p) => !p.pricePerKg).map((p) => p.ncm),
  );
  return new Map(
    products.map((p) => [
      p.id,
      p.pricePerKg || byNcm.get(normalizeNcm(p.ncm) ?? "")?.pricePerKg || null,
    ]),
  );
}

export interface PriceKgRow {
  /** "ncm:<8 dígitos>" ou, no produto ainda sem NCM, "product:<id>". */
  key: string;
  ncm: string | null;
  description: string | null;
  /** Um produto do NCM, para reconhecer, e quantos ao todo. */
  name: string;
  code: string | null;
  count: number;
  /** Algum deles já está num pedido de compra aberto. */
  ordered: boolean;
  /** Desde quando falta. */
  sinceAt: string;
}

/** Produtos nos pedidos de compra abertos, com o pedido mais antigo. */
async function orderedProducts(): Promise<Map<string, string>> {
  const store = getStore();
  const { followsFreightBooking } = await import("./freight-booking");
  const orders = (
    await store.list("orders", { filter: { flow: "supplier_request" } })
  ).filter((o) => !o.held && isOrderOpen(o.status) && followsFreightBooking(o));
  const since = new Map<string, string>();
  if (!orders.length) return since;
  const createdAt = new Map(orders.map((o) => [o.id, o.createdAt]));
  const items = await store.list("order_items", {
    filter: { orderId: orders.map((o) => o.id) },
  });
  for (const i of items) {
    if (!i.productId) continue;
    const at = createdAt.get(i.orderId)!;
    const before = since.get(i.productId);
    if (!before || at < before) since.set(i.productId, at);
  }
  return since;
}

/**
 * Os NCM sem Preço/kg: dos produtos nos pedidos de compra abertos e dos itens
 * dos books ativos. O produto pedido e ainda sem NCM entra sozinho.
 */
export async function missingPricesPerKg(user: User): Promise<PriceKgRow[]> {
  assertNcmFiller(user);
  const store = getStore();
  const [since, lots] = await Promise.all([
    orderedProducts(),
    store.list("booking_lots", {
      filter: { status: ["draft", "closed", "in_progress", "done"] },
    }),
  ]);
  const [products, items] = await Promise.all([
    since.size
      ? store.list("products", { filter: { id: [...since.keys()] } })
      : [],
    lots.length
      ? store.list("booking_items", {
          filter: { lotId: lots.map((l) => l.id) },
        })
      : [],
  ]);
  const rows = new Map<string, PriceKgRow>();
  const add = (row: Omit<PriceKgRow, "count" | "description">) => {
    const known = rows.get(row.key);
    if (!known) {
      rows.set(row.key, { ...row, count: 1, description: null });
      return;
    }
    known.count += 1;
    known.ordered ||= row.ordered;
    if (row.sinceAt < known.sinceAt) known.sinceAt = row.sinceAt;
  };
  for (const p of products) {
    if (p.pricePerKg) continue;
    const ncm = normalizeNcm(p.ncm);
    add({
      key: ncm ? `ncm:${ncm}` : `product:${p.id}`,
      ncm,
      name: p.name,
      code: p.sku || p.sankhyaCode || null,
      ordered: true,
      sinceAt: since.get(p.id)!,
    });
  }
  for (const i of items) {
    const ncm = normalizeNcm(i.ncm);
    // O item já ligado a um produto do cadastro segue o produto.
    if (!ncm || i.productId) continue;
    add({
      key: `ncm:${ncm}`,
      ncm,
      name: i.description ?? i.productName ?? i.factoryItemCode ?? ncm,
      code: i.factoryItemCode,
      ordered: false,
      sinceAt: i.ncmAt ?? i.createdAt,
    });
  }
  const priced = await ncmPrices([...rows.values()].map((r) => r.ncm));
  const missing = [...rows.values()].filter(
    (r) => !r.ncm || !priced.get(r.ncm)?.pricePerKg,
  );
  const { lookupNcm } = await import("./fiscal");
  await Promise.all(
    missing.map(async (r) => {
      if (r.ncm)
        r.description =
          (await lookupNcm(r.ncm).catch(() => null))?.description ?? null;
    }),
  );
  return missing.sort(
    (a, b) =>
      Number(b.ordered) - Number(a.ordered) ||
      a.sinceAt.localeCompare(b.sinceAt),
  );
}

/** Grava o Preço/kg de um NCM (cria a linha ou troca o valor). */
export async function setNcmPrice(
  user: User,
  ncm: string,
  price: number,
): Promise<void> {
  assertNcmFiller(user);
  if (!(price > 0 && price <= MAX_PRICE_PER_KG))
    throw new BookingNcmError("price_kg_invalid");
  const store = getStore();
  const before = (await ncmPrices([ncm])).get(ncm);
  const values = {
    pricePerKg: price,
    pricedAt: new Date().toISOString(),
    pricedByUserId: user.id,
  };
  if (before) await store.update("ncm_prices", before.id, values);
  else await store.create("ncm_prices", { ncm, requestedAt: null, ...values });
  await audit(
    user,
    "ncm.price_per_kg",
    "ncm_price",
    ncm,
    `Preço/kg do NCM ${ncm}: USD ${price}${before?.pricePerKg ? ` (antes, USD ${before.pricePerKg})` : ""}`,
  );
}

/** A tabela da Mesa do NCM: grava os valores preenchidos (a Wellmix também). */
export async function savePricesPerKg(
  user: User,
  prices: ReadonlyMap<string, number>,
): Promise<number> {
  assertNcmFiller(user);
  if (!prices.size) throw new BookingNcmError("price_kg_none");
  // Só o que a tabela mostra: o despachante não mexe em outro produto.
  const open = new Map((await missingPricesPerKg(user)).map((r) => [r.key, r]));
  for (const [key, price] of prices) {
    if (!open.has(key)) throw new BookingNcmError("not_found");
    if (!(price > 0 && price <= MAX_PRICE_PER_KG))
      throw new BookingNcmError("price_kg_invalid");
  }
  for (const [key, price] of prices) {
    const { ncm } = open.get(key)!;
    if (ncm) {
      await setNcmPrice(user, ncm, price);
      continue;
    }
    const id = key.slice("product:".length);
    await getStore().update("products", id, {
      pricePerKg: price,
      pricePerKgAt: new Date().toISOString(),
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

/**
 * O NCM entrou num item de book: sem Preço/kg gravado, o despachante é
 * avisado na hora, uma vez por NCM (dono, 28/12/2026). A pendência fica até
 * ele informar. Falha no aviso não desfaz o NCM.
 */
export async function requestNcmPrices(
  ncms: Iterable<string>,
  actorId: string | null = null,
): Promise<void> {
  try {
    const store = getStore();
    const keys = [
      ...new Set([...ncms].map(normalizeNcm).filter((n): n is string => !!n)),
    ];
    const known = await ncmPrices(keys);
    const asked = keys.filter((n) => {
      const row = known.get(n);
      return !row?.pricePerKg && !row?.requestedAt;
    });
    if (!asked.length) return;
    const brokers = (await activeBrokers()).filter((b) => b.id !== actorId);
    const requestedAt = new Date().toISOString();
    for (const ncm of asked) {
      const row = known.get(ncm);
      if (row) await store.update("ncm_prices", row.id, { requestedAt });
      else
        await store.create("ncm_prices", {
          ncm,
          pricePerKg: null,
          pricedAt: null,
          pricedByUserId: null,
          requestedAt,
        });
    }
    if (!brokers.length) return;
    const { notify } = await import("./notifications");
    const values = { n: asked.length, ncms: asked.join(", ") };
    await notify(
      { userIds: brokers.map((u) => u.id) },
      {
        kind: "action",
        link: "/app/ncm-items#price",
        text: (t) => ({
          subject: t("priceKg.task.title", values),
          body: t("priceKg.notify.body", values),
        }),
      },
    );
  } catch (error) {
    console.error("[price-kg] pedido do Preço/kg falhou", error);
  }
}
