import "server-only";

import type { Order, Request } from "@/lib/db/schema";
import { getStore } from "@/lib/db";
import { listColumns } from "@/lib/db/lookup";
import { isStockCustomer } from "./stock-party";

/*
 * O pedido vem de uma venda? (dono, 17/12/2026): só o pedido de uma venda
 * (Venda, TS - Trading Sales, proposta, o carrinho da vitrine ou a
 * encomenda do cliente), para um cliente de verdade, tem "Venda ao cliente"
 * e "Pagamento do cliente". O do book pela Consulta, a reposição e a
 * compra para estoque ("Estoque Wellmix") não têm. O filho da programação
 * segue o pai.
 *
 * O pedido criado pela Consulta tem uma solicitação interna (origem
 * `supplier_request`, cliente = a própria Wellmix); a venda que o originou
 * está nas encomendas do pedido e dos itens da Consulta (`orders.demandIds`,
 * `supplier_requests.demandIds`).
 */
const SALE_ORIGINS = new Set(["manual", "proposal", "cart", "sourcing_demand"]);

const isSale = (r: Pick<Request, "origin" | "customerId">) =>
  // Sem origem gravada (as antigas): a solicitação manual do cliente.
  SALE_ORIGINS.has(r.origin ?? "manual") && !isStockCustomer(r.customerId);

export async function orderFromSale(
  order: Pick<Order, "id" | "requestId" | "parentOrderId" | "demandIds">,
): Promise<boolean> {
  const store = getStore();
  const root = order.parentOrderId
    ? ((await store.get("orders", order.parentOrderId).catch(() => null)) ??
      order)
    : order;
  // A solicitação do próprio pedido (pedido antigo, direto da venda).
  const own = root.requestId
    ? await store.get("requests", root.requestId).catch(() => null)
    : null;
  if (own && own.origin !== "supplier_request") return isSale(own);
  // Pedido da Consulta: as encomendas de cliente dos itens dela.
  const items = await listColumns(store, "supplier_requests", ["demandIds"], {
    filter: { orderId: root.id },
  }).catch(() => []);
  const demandIds = [
    ...new Set([
      ...(root.demandIds ?? []),
      ...items.flatMap((i) => (i.demandIds as string[] | null) ?? []),
    ]),
  ];
  if (!demandIds.length) return false;
  const demands = await store
    .list("requests", { filter: { id: demandIds } })
    .catch(() => []);
  return demands.some(isSale);
}
