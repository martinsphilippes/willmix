import "server-only";

import { getStore, type User } from "@/lib/db";
import { listColumns } from "@/lib/db/lookup";
import { isWellmix } from "@/lib/auth/permissions";
import { canOpen } from "@/lib/auth/screens";
import { demandKind } from "@/lib/purchase-demand";
import { isStockCustomer } from "./stock-party";

/*
 * Balões da Entrada no menu (dono, 11/12/2026; docs/FLOW_MENU.md, "Balões
 * do menu"): Reposição e Encomendas contam as solicitações (o lote, não cada
 * produto; docs/ORDER_LEVEL_LISTS.md, seção 0) que esperam a Wellmix, para
 * quem abre as telas. Antes, quem escolhe a estratégia (o administrador
 * também) só via o número em Estratégia de compra, por produto.
 * Esperando = Solicitado e ainda sem estratégia de compra.
 */
export interface EntryCounts {
  replenishment: number;
  demands: number;
}

export async function entryWaitingCounts(user: User): Promise<EntryCounts> {
  const none = { replenishment: 0, demands: 0 };
  if (!isWellmix(user) || !canOpen(user, "requests")) return none;
  const rows = await listColumns(
    getStore(),
    "requests",
    ["groupId", "origin", "customerId", "purchaseDecisionId", "status"],
    { filter: { status: "REQUESTED" } },
  );
  const replenishment = new Set<string>();
  const demands = new Set<string>();
  for (const r of rows) {
    if (r.purchaseDecisionId) continue;
    const key = r.groupId ?? r.id;
    const kind = demandKind(r);
    if (kind === "replenishment") replenishment.add(key);
    // Encomendas não lista o Estoque Wellmix (docs/PURCHASE_DEMAND.md).
    else if (kind === "order" && !isStockCustomer(r.customerId))
      demands.add(key);
  }
  return { replenishment: replenishment.size, demands: demands.size };
}
