import "server-only";

import { cache } from "react";
import {
  agencyWorkOpen,
  agencyWorkReady,
  isAgencyWorkKey,
} from "@/lib/agency-lock";
import { isWellmix } from "@/lib/auth/permissions";
import { isSameLogin, partyFilter, userFilter } from "@/lib/auth/profile-view";
import { getStore, type Order, type User } from "@/lib/db";
import { isOrderOpen } from "@/lib/order-status";
import { findStep, itemsInStep, orderInStepHref } from "@/lib/flow";
import { isRetiredInspectionItem } from "@/lib/purchase-lanes";
import {
  agencyPoolView,
  type AgencyPoolView,
  type LockRow,
} from "./agency-lock";
import {
  canDecidePhoto,
  photoPoolRows,
  photoRequestPath,
} from "./commercial-photo-request";
import type { FlowCase } from "./flow";

/*
 * Os trabalhos da agência na aba Pendências do passo Artwork (dono,
 * 23/12/2026; docs/AGENCY_POOL.md, "Os trabalhos no passo Artwork"): numa
 * tabela só, o que está com ela, o que espera no bolsão e o que voltou para
 * corrigir, venha de um Pedido ou de uma Atualização de produto (a foto
 * comercial pedida na ficha do produto). A tela do bolsão saiu.
 */

export interface AgencyWorkRow {
  key: string;
  /** De onde veio: um pedido ou a atualização de um produto. */
  origin: "order" | "product";
  /** O pedido ou o pedido de foto. */
  id: string;
  label: string;
  code: string | null;
  /** A tela do trabalho; nulo: ainda no bolsão, a agência não abre. */
  href: string | null;
  /**
   * `mine`: com quem vê; `other`: com outro login; `pool`: no bolsão;
   * `review`: a foto espera a Wellmix.
   */
  state: "mine" | "other" | "pool" | "review";
  who: string | null;
  /** Artes feitas e o total (nulo: trabalho só de foto). */
  art: { done: number; total: number } | null;
  /** Fotos comerciais entregues e o total. */
  photo: { done: number; total: number };
  products: number;
  /** Produtos que já podem ser feitos (só no bolsão). */
  ready: number;
  /** Correções de arte abertas. */
  fixes: number;
  brief: string | null;
  returned: string | null;
  sinceAt: string | null;
  dueAt: string | null;
  lock: LockRow | null;
  blockedUntil: string | null;
  canStart: boolean;
  /** Quem vê tem o que fazer nele (conta na aba e no balão do menu). */
  actionable: boolean;
}

export interface AgencyWork {
  view: AgencyPoolView;
  /** O login já está com uma foto: não inicia outra. */
  photoBusy: boolean;
  rows: AgencyWorkRow[];
}

/** O login e a agência; uma vez só quando os dois têm o mesmo nome. */
const nameOf = (...names: Array<string | null | undefined>) =>
  [...new Set(names.filter(Boolean))].join(" · ") || null;

const RANK: Record<AgencyWorkRow["state"], number> = {
  mine: 0,
  review: 1,
  pool: 2,
  other: 3,
};

/** O pedido fechado pela agência (ou pelo designer) que voltou a ter arte. */
async function linkedOrders(
  user: User,
  worker: boolean,
  skip: ReadonlySet<string>,
): Promise<Order[]> {
  if (!worker) return [];
  const orders = await getStore().list("orders", {
    filter: isWellmix(user)
      ? { designerUserId: userFilter(user) }
      : { agencyId: partyFilter(user) },
  } as never);
  return orders.filter(
    (o) => isOrderOpen(o.status) && !o.held && !skip.has(o.id),
  );
}

const poolView = cache((user: User) => agencyPoolView(user));
const photoRows = cache((user: User) => photoPoolRows(user));

export async function agencyWork(
  user: User,
  cases: readonly FlowCase[],
): Promise<AgencyWork> {
  const [view, photos] = await Promise.all([poolView(user), photoRows(user)]);
  const fixes = new Map<string, number>();
  for (const c of cases)
    if (c.kind === "art_fix" && c.orderId)
      fixes.set(c.orderId, (fixes.get(c.orderId) ?? 0) + 1);
  const locked = new Set(view.locks.map((l) => l.lock.orderId));
  const linked = await linkedOrders(user, view.worker, locked);
  // A Wellmix também acompanha os pedidos que só esperam a foto comercial.
  const waiting = new Map(view.waitingPhoto.map((l) => [l.lock.orderId, l]));
  const others = [...waiting.keys()].filter(
    (id) => !locked.has(id) && !linked.some((o) => o.id === id),
  );
  if (others.length)
    linked.push(
      ...(await getStore().list("orders", { filter: { id: others } })),
    );
  const orderIds = [
    ...view.locks.map((l) => l.lock.orderId),
    ...view.pool.map((p) => p.orderId),
    ...linked.map((o) => o.id),
  ];
  const store = getStore();
  const { commercialPhotoWork } = await import("./commercial-photo");
  const [items, orders, linkedReqs] = await Promise.all([
    orderIds.length
      ? store.list("order_items", { filter: { orderId: orderIds } })
      : [],
    orderIds.length ? store.list("orders", { filter: { id: orderIds } }) : [],
    linked.length
      ? store.list("requirements", {
          filter: { orderId: linked.map((o) => o.id) },
        })
      : [],
  ]);
  const photoWork = await commercialPhotoWork(orders);
  const itemsOf = (orderId: string) => ({
    products: items.filter((i) => i.orderId === orderId).length,
    photo: photoWork.get(orderId) ?? { done: 0, total: 0 },
  });
  const step = findStep("order", "art")!;
  const base = {
    ready: 0,
    brief: null,
    returned: null,
    blockedUntil: null,
    canStart: false,
    lock: null,
  };
  const rows: AgencyWorkRow[] = [];
  for (const lock of view.locks) {
    const id = lock.lock.orderId;
    const mine = lock.mine;
    rows.push({
      ...base,
      ...itemsOf(id),
      key: `order-${id}`,
      origin: "order",
      id,
      label: `#${lock.orderNumber}`,
      code: null,
      href: orderInStepHref(step, id),
      state: mine ? "mine" : "other",
      who: nameOf(lock.userName, lock.agencyName),
      art: { done: lock.total - lock.open, total: lock.total },
      fixes: fixes.get(id) ?? 0,
      sinceAt: lock.lock.lockedAt,
      dueAt: lock.lock.dueAt,
      lock,
      actionable:
        mine || (view.decides && lock.lock.extensionStatus === "pending"),
    });
  }
  for (const order of linked) {
    const reqs = linkedReqs.filter((r) => r.orderId === order.id);
    const open = agencyWorkOpen(reqs).length;
    const total = reqs.filter(
      (r) => isAgencyWorkKey(r.key) && !isRetiredInspectionItem(r),
    ).length;
    const toFix = fixes.get(order.id) ?? 0;
    const hold = waiting.get(order.id);
    if (!open && !toFix && !hold) continue;
    const own = !hold || hold.mine || !view.wellmix;
    rows.push({
      ...base,
      ...itemsOf(order.id),
      key: `order-${order.id}`,
      origin: "order",
      id: order.id,
      label: `#${order.number}`,
      code: null,
      href: orderInStepHref(step, order.id),
      state: own ? "mine" : "other",
      who: hold ? nameOf(hold.userName, hold.agencyName) : null,
      art: { done: total - open, total },
      fixes: toFix,
      sinceAt: null,
      dueAt: null,
      // Parado esperando outro (o selo da certificadora) não é a vez dela.
      actionable:
        own && (toFix > 0 || agencyWorkReady(reqs).length > 0 || !!hold?.mine),
    });
  }
  const photoBusy = photos.some(
    (p) =>
      p.mine &&
      p.request.status === "in_progress" &&
      isSameLogin(user, p.request.workerUserId),
  );
  for (const p of view.pool)
    rows.push({
      ...base,
      ...itemsOf(p.orderId),
      key: `order-${p.orderId}`,
      origin: "order",
      id: p.orderId,
      label: `#${p.number}`,
      code: p.group,
      href: view.wellmix ? orderInStepHref(step, p.orderId) : null,
      state: "pool",
      who: null,
      art: p.art,
      ready: p.ready,
      products: p.products,
      fixes: 0,
      sinceAt: null,
      dueAt: null,
      blockedUntil: p.blockedUntil,
      canStart: view.worker && !view.busy && !photoBusy && !p.blockedUntil,
      actionable: view.worker && !p.blockedUntil,
    });
  for (const p of photos) {
    const { request, product } = p;
    const review = request.status === "submitted";
    const pool = request.status === "pool";
    rows.push({
      ...base,
      key: `photo-${request.id}`,
      origin: "product",
      id: request.id,
      label: product.name,
      code: product.sankhyaCode ?? product.sku,
      href: photoRequestPath(request.id),
      state: review ? "review" : pool ? "pool" : p.mine ? "mine" : "other",
      who: nameOf(p.workerName, p.agencyName),
      art: null,
      photo: { done: review ? 1 : 0, total: 1 },
      products: 1,
      ready: pool ? 1 : 0,
      fixes: 0,
      brief: request.brief,
      returned: request.status === "in_progress" ? request.decisionNote : null,
      sinceAt: request.lockedAt,
      dueAt: request.status === "in_progress" ? request.dueAt : null,
      canStart: pool && view.worker && !view.busy && !photoBusy,
      actionable: review
        ? canDecidePhoto(user, request)
        : pool
          ? view.worker
          : p.mine,
    });
  }
  rows.sort(
    (a, b) =>
      RANK[a.state] - RANK[b.state] ||
      (a.dueAt ?? "9999").localeCompare(b.dueAt ?? "9999"),
  );
  return { view, photoBusy, rows };
}

/** As pendências do passo que a tabela dos trabalhos não mostra. */
export function casesOutsideWork(
  { view, rows }: AgencyWork,
  cases: readonly FlowCase[],
): FlowCase[] {
  const step = findStep("order", "art")!;
  const covered = new Set(
    view.worker
      ? rows
          .filter((r) => r.origin === "order" && r.state !== "pool")
          .map((r) => r.id)
      : [],
  );
  return cases.filter((c) => {
    if (
      c.kind === "photo_request" ||
      c.kind === "photo_request_review" ||
      c.kind === "order_photo"
    )
      return false;
    if (!c.orderId || !covered.has(c.orderId)) return true;
    if (c.kind === "art_fix") return false;
    const items = c.kind === "requirement" ? itemsInStep(step, c) : [];
    return !items.length || items.some((i) => !isAgencyWorkKey(i.key));
  });
}

/** O número da aba Pendências e do balão do menu: os dois sempre iguais. */
export const agencyWorkCount = (work: AgencyWork, rest: readonly unknown[]) =>
  work.rows.filter((r) => r.actionable).length + rest.length;
