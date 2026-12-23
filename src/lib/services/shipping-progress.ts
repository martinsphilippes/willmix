import "server-only";

import { isRoundsParent } from "@/lib/purchase-rounds";
import { getStore, type Order, type Requirement, type User } from "@/lib/db";
import { countInspections } from "@/lib/order-kind";
import { isWellmix } from "@/lib/auth/permissions";
import { partyFilter } from "@/lib/auth/profile-view";
import { SAMPLE_SUPPLIER_FIELDS, sampleRemaining } from "@/lib/order-shipping";
import { isOrderOpen } from "@/lib/order-status";
import {
  INSPECTION_SHEET_APPROVED_KEY,
  LANE_KEYS,
  baseKeyOf,
  itemIdOf,
} from "@/lib/purchase-lanes";
import {
  shippingPending,
  splitProgress,
  type ShippingFacts,
  type ShippingPending,
  type SplitProgress,
} from "@/lib/shipping-progress";

/*
 * O que falta do pedido além dos produtos e as partes já inspecionadas, de
 * muitos pedidos de uma vez, para as listas do passo e as Pendências
 * (src/lib/shipping-progress.ts tem a regra).
 */

export interface OrderShippingProgress {
  facts: ShippingFacts;
  pending: ShippingPending[];
}

export async function shippingProgressOf(
  orders: readonly Order[],
): Promise<Map<string, OrderShippingProgress>> {
  const out = new Map<string, OrderShippingProgress>();
  const mine = orders.filter(
    (o) =>
      !o.purchaseRounds?.length &&
      (o.sampleOrder || o.flow === "supplier_request"),
  );
  if (!mine.length) return out;
  const store = getStore();
  const ids = mine.map((o) => o.id);
  const samples = mine.filter((o) => o.sampleOrder).map((o) => o.id);
  const [shippings, requirements, items, picked] = await Promise.all([
    store.list("order_shipping", { filter: { orderId: ids } }),
    store.list("requirements", { filter: { orderId: ids } }),
    samples.length
      ? store.list("order_items", { filter: { orderId: samples } })
      : Promise.resolve([]),
    samples.length
      ? store.list("import_steps", {
          filter: { orderId: samples, key: "samples_picked" },
        })
      : Promise.resolve([]),
  ]);
  const byOrder = new Map<string, Requirement[]>();
  for (const r of requirements)
    byOrder.set(r.orderId, [...(byOrder.get(r.orderId) ?? []), r]);
  for (const order of mine) {
    const reqs = byOrder.get(order.id) ?? [];
    const row = shippings.find((s) => s.orderId === order.id) ?? null;
    const status = row?.status ?? "draft";
    let facts: ShippingFacts;
    if (order.sampleOrder) {
      const waiting = new Set(
        reqs
          .filter(
            (r) =>
              baseKeyOf(r.key) === LANE_KEYS.sampleReview &&
              r.status !== "done",
          )
          .map((r) => itemIdOf(r.key)),
      );
      const units = sampleRemaining(
        items
          .filter((i) => i.orderId === order.id)
          .flatMap((i) =>
            (i.colors?.length
              ? i.colors.map((c) => ({
                  variation: c.color ?? null,
                  ordered: c.quantity ?? 0,
                }))
              : [{ variation: null, ordered: i.quantity }]
            ).map((u) => ({ ...u, orderItemId: i.id, name: i.name })),
          ),
        row?.boxes ?? [],
      );
      facts = {
        kind: "sample",
        status,
        closed: picked.some((p) => p.orderId === order.id && !!p.value),
        data: {
          done: SAMPLE_SUPPLIER_FIELDS.filter((f) => !!row?.[f]?.trim()).length,
          total: SAMPLE_SUPPLIER_FIELDS.length,
        },
        pieces: {
          ordered: units.reduce((n, u) => n + u.ordered, 0),
          boxed: units.reduce((n, u) => n + u.ordered - u.remaining, 0),
          ready: units
            .filter((u) => !waiting.has(u.orderItemId))
            .reduce((n, u) => n + u.remaining, 0),
        },
      };
    } else {
      // Sem o relatório por produto, o pedido não pede estes dados.
      const gate = reqs.find((r) => r.key === INSPECTION_SHEET_APPROVED_KEY);
      if (!gate) continue;
      facts = {
        kind: "purchase",
        status,
        closed: gate.status === "done",
        data: { done: 0, total: 0 },
        pieces: { ordered: 0, boxed: 0, ready: 0 },
      };
    }
    out.set(order.id, { facts, pending: shippingPending(facts) });
  }
  return out;
}

/** As partes já inspecionadas de cada pedido desmembrado. */
export async function splitProgressOf(
  orders: readonly Order[],
): Promise<Map<string, SplitProgress>> {
  const out = new Map<string, SplitProgress>();
  if (!orders.length) return out;
  const store = getStore();
  const parts = (
    await store.list("orders", {
      filter: { splitOfOrderId: orders.map((o) => o.id) },
    })
  ).filter((o) => o.status !== "CANCELLED");
  if (!parts.length) return out;
  const originals = orders.filter((o) =>
    parts.some((p) => p.splitOfOrderId === o.id),
  );
  const items = await store.list("order_items", {
    filter: { orderId: [...parts, ...originals].map((o) => o.id) },
  });
  const pieces = (ids: readonly string[]) =>
    items
      .filter((i) => ids.includes(i.orderId))
      .reduce((n, i) => n + i.quantity, 0);
  for (const order of originals) {
    const own = parts.filter((p) => p.splitOfOrderId === order.id);
    const progress = splitProgress({
      parts: countInspections(own),
      pieces: pieces(own.map((p) => p.id)),
      total: pieces([order.id]),
      splitDoneAt: order.splitDoneAt,
    });
    if (progress) out.set(order.id, progress);
  }
  return out;
}

export interface OrderShippingTask {
  order: Order;
  kind: "fill" | "redo" | "review";
  sinceAt: string | null;
}

/**
 * Pendências dos dados do pedido e das caixas: a Wellmix valida o enviado; o
 * Supplier informa, monta as caixas ou corrige o recusado. No pedido de
 * compra, a do Supplier só entra com o relatório de todos os produtos
 * enviado (antes, a pendência é o relatório).
 */
export async function orderShippingTasks(
  user: User,
): Promise<OrderShippingTask[]> {
  const store = getStore();
  const wellmix = isWellmix(user);
  if (!wellmix && (user.role !== "supplier" || !user.partyId)) return [];
  let orders: Order[];
  if (wellmix) {
    const sent = await store.list("order_shipping", {
      filter: { status: "submitted" },
    });
    if (!sent.length) return [];
    orders = await store.list("orders", {
      filter: { id: sent.map((s) => s.orderId) },
    });
  } else {
    const active = await store.list("order_milestones", {
      filter: { key: ["inspection", "samples"], status: "active" },
    });
    if (!active.length) return [];
    const open = await store.list("orders", {
      filter: {
        id: [...new Set(active.map((m) => m.orderId))],
        supplierId: partyFilter(user),
      },
    });
    orders = open.filter((o) =>
      active.some(
        (m) =>
          m.orderId === o.id &&
          m.key === (o.sampleOrder ? "samples" : "inspection"),
      ),
    );
  }
  orders = orders.filter(
    (o) => isOrderOpen(o.status) && o.held !== true && !isRoundsParent(o),
  );
  const [progress, rows] = await Promise.all([
    shippingProgressOf(orders),
    orders.length
      ? store.list("order_shipping", {
          filter: { orderId: orders.map((o) => o.id) },
        })
      : Promise.resolve([]),
  ]);
  const { inspectionSheetProgress } = await import("./inspection-sheet");
  const out: OrderShippingTask[] = [];
  for (const order of orders) {
    const own = progress.get(order.id);
    const next = own?.pending.find(
      (p) => p.party === (wellmix ? "wellmix" : "supplier"),
    );
    if (!own || !next) continue;
    if (
      !wellmix &&
      own.facts.kind === "purchase" &&
      !(await inspectionSheetProgress(order.id)).sent
    )
      continue;
    const row = rows.find((r) => r.orderId === order.id);
    out.push({
      order,
      kind: wellmix ? "review" : next.action === "fix" ? "redo" : "fill",
      sinceAt: wellmix
        ? (row?.submittedAt ?? null)
        : next.action === "fix"
          ? (row?.reviewedAt ?? null)
          : null,
    });
  }
  return out;
}
