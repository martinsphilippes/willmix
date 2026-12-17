import "server-only";

import type { Order } from "@/lib/db/schema";
import { getStore } from "@/lib/db";
import { isStockCustomer } from "./stock-party";

/*
 * O pedido vem de uma venda? (dono, 17/12/2026): só o pedido nascido de uma
 * solicitação de cliente (Venda, TS - Trading Sales, proposta ou o carrinho
 * da vitrine), para um cliente de verdade, tem "Venda ao cliente" e
 * "Pagamento do cliente". O do book pela Consulta (`supplier_request`), a
 * reposição e a compra para estoque ("Estoque Wellmix") não têm. O filho
 * da programação segue o pai.
 */
const SALE_ORIGINS = new Set(["manual", "proposal", "cart", "sourcing_demand"]);

export async function orderFromSale(
  order: Pick<Order, "requestId" | "customerId" | "parentOrderId">,
): Promise<boolean> {
  if (!order.customerId || isStockCustomer(order.customerId)) return false;
  const store = getStore();
  let requestId = order.requestId;
  if (!requestId && order.parentOrderId)
    requestId =
      (await store.get("orders", order.parentOrderId))?.requestId ?? null;
  if (!requestId) return false;
  const request = await store.get("requests", requestId).catch(() => null);
  if (!request) return false;
  // Sem origem gravada (as antigas): a solicitação manual do cliente.
  return SALE_ORIGINS.has(request.origin ?? "manual");
}
