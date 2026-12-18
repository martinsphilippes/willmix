import "server-only";
import { getStore, type Order, type User } from "@/lib/db";
import { ownsParty } from "@/lib/auth/profile-view";
import { canSeeOrderPurchasePrice } from "@/lib/auth/function-access";
import { autoPreProduction, inspectionDueOf } from "@/lib/pre-production";
import { DOWN_PAYMENT_KEY } from "@/lib/purchase-lanes";
import { isPurchaseFlow } from "@/lib/workflow/templates";

/*
 * Colunas da Pré-produção nas tabelas do passo (dono, 18/12/2026;
 * docs/PRODUCTION.md, "Pré-produção automática"): pagamento do sinal, início
 * da produção (pagamento + 1), ciência do Supplier, ETD e prazo da inspeção.
 */
export interface PreProductionCell {
  /** O pedido segue a Pré-produção automática (pedido de compra). */
  auto: boolean;
  paidAt: string | null;
  startAt: string | null;
  etd: string | null;
  inspectionDueAt: string | null;
  ackAt: string | null;
  /** Quem vê é o fornecedor do pedido e ainda não deu ciência. */
  canAck: boolean;
}

export async function preProductionCells(
  user: User,
  orders: readonly Order[],
): Promise<Map<string, PreProductionCell>> {
  const out = new Map<string, PreProductionCell>();
  const ids = orders.map((o) => o.id);
  if (!ids.length) return out;
  const store = getStore();
  const [tracks, paid] = await Promise.all([
    store
      .list("production_tracks", { filter: { orderId: ids } })
      .catch(() => []),
    store
      .list("requirements", {
        filter: { orderId: ids, key: DOWN_PAYMENT_KEY, status: "done" },
      })
      .catch(() => []),
  ]);
  for (const order of orders) {
    const track = tracks.find((x) => x.orderId === order.id) ?? null;
    const payment = paid.find((x) => x.orderId === order.id) ?? null;
    const auto = autoPreProduction(order);
    const startAt = track?.productionStartAt ?? null;
    out.set(order.id, {
      auto,
      paidAt: payment ? (payment.submittedAt ?? payment.updatedAt) : null,
      startAt,
      etd: track?.etd ?? null,
      inspectionDueAt: auto ? inspectionDueOf(startAt) : null,
      ackAt: track?.startAckAt ?? null,
      canAck:
        auto &&
        !!startAt &&
        !track?.startAckAt &&
        !order.held &&
        user.role === "supplier" &&
        ownsParty(user, order.supplierId),
    });
  }
  return out;
}

/** Itens e valor do pedido de compra, lidos do próprio pedido. */
export interface PurchaseOrderCell {
  /** Produtos do pedido. */
  items: number;
  /** Valor de compra; nulo para quem não pode ver o preço de compra. */
  value: { amount: number; currency: string } | null;
}

/**
 * Itens e valor do pedido de compra (dono, 18/12/2026): a quantidade de
 * produtos e o valor são os do próprio pedido (cada entrega e cada amostra
 * tem os seus), não os da solicitação de origem. O valor é o de compra:
 * só para quem pode vê-lo (`canSeeOrderPurchasePrice`), nunca o cliente.
 */
export async function purchaseOrderCells(
  user: User,
  orders: readonly Order[],
): Promise<Map<string, PurchaseOrderCell>> {
  const out = new Map<string, PurchaseOrderCell>();
  const mine = orders.filter((o) => isPurchaseFlow(o));
  if (!mine.length) return out;
  const items = await getStore()
    .list("order_items", { filter: { orderId: mine.map((o) => o.id) } })
    .catch(() => []);
  for (const order of mine) {
    const own = items.filter((i) => i.orderId === order.id && i.quantity > 0);
    const priced = own.filter((i) => typeof i.unitPrice === "number");
    const amount =
      typeof order.fobTotal === "number" && order.fobTotal > 0
        ? order.fobTotal
        : priced.length
          ? priced.reduce((n, i) => n + i.quantity * (i.unitPrice ?? 0), 0)
          : null;
    out.set(order.id, {
      items: new Set(own.map((i) => i.productId ?? `n:${i.name}`)).size,
      value:
        amount !== null && canSeeOrderPurchasePrice(user, order)
          ? { amount, currency: order.fobCurrency ?? "USD" }
          : null,
    });
  }
  return out;
}
