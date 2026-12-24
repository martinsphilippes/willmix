import "server-only";
import { cache } from "@/lib/request-cache";
import { getStore } from "@/lib/db";
import { listByIds } from "@/lib/db/lookup";
import { isRoundsParent } from "@/lib/purchase-rounds";
import {
  flowClosedCounts,
  type SalesFlowStep,
  type SalesPending,
} from "./flow-contribution";

/*
 * Pedidos encerrados que ainda contam nos passos e os produtos em aberto de
 * Vendas (dono, 08/12/2026; docs/FLOW_MENU.md, "Decisões do dono sobre os
 * passos parados"). Leitura das tabelas, uma vez por página (cache do React):
 *
 * - Entrega → Armazenagem e Retorno: o pedido encerrado segue no passo
 *   enquanto o recebimento no CD está aberto (os mesmos candidatos das
 *   Pendências, `flowReceivingCasesFor`: o marco Entrega começou ou há
 *   recebimento aberto).
 * - Vendas → Amostras, Ofertas e Venda: o pedido segue no passo enquanto tem
 *   algo aberto nele, com os produtos que esperam.
 */

/** Pedidos encerrados com o recebimento no CD possivelmente aberto. */
export const closedReceivingOrderIds = cache(async (): Promise<Set<string>> => {
  const store = getStore();
  const [delivering, opened] = await Promise.all([
    store
      .list("order_milestones", {
        filter: { key: "delivery", status: ["active", "blocked", "done"] },
      })
      .catch(() => []),
    store.list("receivings", { filter: { closedAt: null } }).catch(() => []),
  ]);
  return closedOf([
    ...delivering.map((r) => r.orderId),
    ...opened.map((r) => r.orderId),
  ]);
});

/** Pedidos encerrados com algo aberto em Vendas. */
export const closedSalesOrderIds = cache(async (): Promise<Set<string>> =>
  closedOf([...(await salesPendingByOrder()).keys()]),
);

/** Todos os encerrados que ainda contam em algum passo. */
export const closedFlowOrderIds = cache(
  async (): Promise<Set<string>> =>
    new Set([
      ...(await closedReceivingOrderIds()),
      ...(await closedSalesOrderIds()),
    ]),
);

async function closedOf(ids: string[]): Promise<Set<string>> {
  const unique = [...new Set(ids)];
  if (!unique.length) return new Set();
  const orders = await listByIds(getStore(), "orders", unique);
  // O pai da programação encerra quando a última entrega começa: o que
  // segue (recebimento, Vendas) é de cada entrega, não dele.
  return new Set(
    orders
      .filter((o) => flowClosedCounts(o) && !isRoundsParent(o))
      .map((o) => o.id),
  );
}

const doneStep = (s: { status: string }) =>
  s.status === "submitted" || s.status === "validated";

const earliest = (dates: (string | null | undefined)[]) =>
  dates.filter((d): d is string => !!d).sort()[0] ?? null;

/**
 * Produtos de cada pedido (não cancelado nem do histórico em espera) com algo
 * aberto em Vendas:
 * - Amostras: a amostra conferida no show room (samples_brazil_received) e
 *   ainda não oferecida: os produtos do pedido.
 * - Ofertas: o produto com a venda ativada (foto real aprovada) e ainda não
 *   oferecido neste pedido (a oferta ligada ao pedido; a antiga, sem pedido,
 *   vale para o produto em todos).
 * - Venda: a ordem de venda em rascunho ligada ao pedido (entrega a agendar
 *   com o cliente; mapa V7/V8).
 * Cada um com o total do pedido no passo (o que já foi oferecido ou
 * agendado e o que falta), para a completude da linha.
 */
export const salesPendingByOrder = cache(
  async (): Promise<
    Map<string, Partial<Record<SalesFlowStep, SalesPending>>>
  > => {
    const store = getStore();
    const [arrived, approved, offers, drafts] = await Promise.all([
      store
        .list("import_steps", { filter: { key: "samples_brazil_received" } })
        .catch(() => []),
      store
        .list("real_media", { filter: { status: "approved" } })
        .catch(() => []),
      store.list("sales_offers").catch(() => []),
      store
        .list("sales_orders", { filter: { status: "draft" } })
        .catch(() => []),
    ]);
    const offeredOrders = new Set(
      offers.filter((o) => o.kind === "sample").map((o) => o.orderId),
    );
    // A pendência da oferta é do produto (dono, 09/12/2026, ponto 4): o
    // produto oferecido em qualquer pedido (ou na oferta antiga, sem pedido)
    // não espera oferta em nenhum. A oferta segue ligada ao pedido em que foi
    // gravada (`sales_offers.orderId`), para saber de onde sai a venda.
    const offeredProducts = new Set(
      offers
        .filter((o) => o.kind === "product" && !!o.productId)
        .map((o) => o.productId),
    );
    const sampleSteps = arrived.filter(
      (x) => doneStep(x) && !offeredOrders.has(x.orderId),
    );
    const media = approved.filter(
      (m) => !!m.productId && !offeredProducts.has(m.productId),
    );
    const sales = drafts.filter((d) => !!d.purchaseOrderId);
    const orderIds = [
      ...new Set([
        ...sampleSteps.map((x) => x.orderId),
        ...media.map((m) => m.orderId),
        ...sales.map((d) => d.purchaseOrderId!),
      ]),
    ];
    const out = new Map<string, Partial<Record<SalesFlowStep, SalesPending>>>();
    if (!orderIds.length) return out;
    const [orders, items, allSales] = await Promise.all([
      listByIds(store, "orders", orderIds),
      store
        .list("order_items", { filter: { orderId: orderIds } })
        .catch(() => []),
      sales.length
        ? store
            .list("sales_orders", {
              filter: {
                purchaseOrderId: [
                  ...new Set(sales.map((d) => d.purchaseOrderId!)),
                ],
              },
            })
            .catch(() => [])
        : Promise.resolve([]),
    ]);
    const live = new Set(
      orders
        .filter((o) => o.status !== "CANCELLED" && !o.held)
        .map((o) => o.id),
    );
    const set = (
      orderId: string,
      key: SalesFlowStep,
      products: string[],
      since: string | null,
      options: { count?: number; total?: number } = {},
    ) => {
      if (!live.has(orderId) || !products.length) return;
      const row = out.get(orderId) ?? {};
      const unique = [...new Set(products)];
      const count = options.count ?? unique.length;
      row[key] = {
        products: unique,
        since,
        count,
        total: Math.max(count, options.total ?? count),
      };
      out.set(orderId, row);
    };
    for (const orderId of new Set(sampleSteps.map((x) => x.orderId))) {
      const mine = sampleSteps.filter((x) => x.orderId === orderId);
      set(
        orderId,
        "samples",
        items.filter((i) => i.orderId === orderId).map((i) => i.name),
        earliest(mine.map((x) => x.submittedAt ?? x.updatedAt)),
      );
    }
    for (const orderId of new Set(media.map((m) => m.orderId))) {
      const mine = media.filter((m) => m.orderId === orderId);
      const names = new Map(
        items.filter((i) => i.orderId === orderId).map((i) => [i.id, i.name]),
      );
      set(
        orderId,
        "offers",
        mine.map((m) => names.get(m.orderItemId) ?? m.productId!),
        earliest(mine.map((m) => m.decidedAt)),
        {
          total: new Set(
            approved
              .filter((m) => m.orderId === orderId && !!m.productId)
              .map((m) => m.productId),
          ).size,
        },
      );
    }
    for (const orderId of new Set(sales.map((d) => d.purchaseOrderId!))) {
      const mine = sales.filter((d) => d.purchaseOrderId === orderId);
      set(
        orderId,
        "sale",
        mine.flatMap((d) => d.lines.map((l) => l.name)),
        earliest(mine.map((d) => d.createdAt)),
        // Venda: quantas ordens de venda a agendar (dono, 08/12/2026).
        {
          count: mine.length,
          total: allSales.filter(
            (s) => s.purchaseOrderId === orderId && s.status !== "cancelled",
          ).length,
        },
      );
    }
    return out;
  },
);
