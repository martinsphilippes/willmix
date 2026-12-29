import "server-only";

import { getStore } from "@/lib/db";
import { indexBy, listByIds, listColumns } from "@/lib/db/lookup";
import type { TowerRow } from "./control-tower";

/*
 * O código Wellmix (`products.sku`) que vai em cinza embaixo do nome do
 * produto (P17; docs/ARQUITETURA.md, "Tabelas: ações à direita…"), para as
 * telas cujas linhas só trazem o nome. A tela pede os códigos das linhas que
 * mostra, e não da lista inteira.
 */

/** Código de cada produto (id do produto → código). */
export async function productCodes(
  productIds: Iterable<string | null | undefined>,
): Promise<Map<string, string>> {
  const products = await listByIds(getStore(), "products", productIds);
  const out = new Map<string, string>();
  for (const p of products) if (p.sku) out.set(p.id, p.sku);
  return out;
}

/**
 * Código do produto que a lista mostra em cada pedido (id do pedido →
 * código): o do primeiro item, o mesmo de onde sai o nome da linha.
 */
export async function orderProductCodes(
  orderIds: Iterable<string | null | undefined>,
): Promise<Map<string, string>> {
  const ids = [...new Set([...orderIds].filter((v): v is string => !!v))];
  if (!ids.length) return new Map();
  const items = await listColumns(
    getStore(),
    "order_items",
    ["orderId", "productId"],
    { filter: { orderId: ids } },
  );
  const first = indexBy(items, "orderId");
  const codes = await productCodes([...first.values()].map((i) => i.productId));
  const out = new Map<string, string>();
  for (const [orderId, item] of first) {
    const code = item.productId ? codes.get(item.productId) : undefined;
    if (code) out.set(orderId, code);
  }
  return out;
}

/** Código do produto de cada item dos pedidos (id do item → código). */
export async function orderItemCodes(
  orderIds: Iterable<string>,
): Promise<Map<string, string>> {
  const ids = [...new Set(orderIds)];
  if (!ids.length) return new Map();
  const items = await listColumns(getStore(), "order_items", ["productId"], {
    filter: { orderId: ids },
  });
  const codes = await productCodes(items.map((i) => i.productId));
  const out = new Map<string, string>();
  for (const item of items) {
    const code = item.productId ? codes.get(item.productId) : undefined;
    if (code) out.set(item.id, code);
  }
  return out;
}

/** Código do produto de cada linha da Torre de controle (id da linha → código). */
export async function towerRowCodes(
  rows: readonly TowerRow[],
): Promise<Map<string, string>> {
  const isOrder = (r: TowerRow) =>
    r.kind ? r.kind === "order" : r.stageKey !== null;
  const [byOrder, byProduct] = await Promise.all([
    orderProductCodes(rows.filter(isOrder).map((r) => r.id)),
    productCodes(rows.map((r) => r.productId)),
  ]);
  const out = new Map(byOrder);
  for (const r of rows) {
    const code = r.productId ? byProduct.get(r.productId) : undefined;
    if (code) out.set(r.id, code);
  }
  return out;
}
