import "server-only";

import { cache } from "@/lib/request-cache";
import {
  agencyWorkOpen,
  agencyWorkReady,
  isAgencyWorkKey,
} from "@/lib/agency-lock";
import { isWellmix } from "@/lib/auth/permissions";
import { isSameLogin, partyFilter, userFilter } from "@/lib/auth/profile-view";
import { getStore, type Order, type User } from "@/lib/db";
import { isOrderOpen } from "@/lib/order-status";
import { caseHref, findStep, itemsInStep, orderInStepHref } from "@/lib/flow";
import { isRetiredInspectionItem } from "@/lib/purchase-lanes";
import { activityDaysOf, activityDueAt, plusDays } from "@/lib/activity-due";
import { milestoneOfStep } from "@/lib/milestones";
import { getSettings, milestoneDueDaysOf } from "@/lib/settings";
import {
  agencyPoolView,
  type AgencyPoolView,
  type LockRow,
} from "./agency-lock";
import { photoPoolRows, photoRequestPath } from "./commercial-photo-request";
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
   * `review`: a foto espera a validação.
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
  /** Há envio do time esperando a validação de quem vê. */
  toReview: boolean;
  /** Correções de arte abertas. */
  fixes: number;
  brief: string | null;
  returned: string | null;
  /** O que mais espera quem vê neste pedido, fora a arte e a foto. */
  pending: FlowCase[];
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

/** Já contadas na linha: a foto comercial e a correção da arte. */
const IN_ROW: ReadonlySet<string> = new Set([
  "photo_request",
  "photo_request_review",
  "order_photo",
  "art_fix",
]);

/**
 * O que a pendência ainda tem além da arte (que a linha já mostra em "Artes
 * feitas" e no que fazer); nulo quando não sobra nada.
 */
function besidesArt(c: FlowCase): FlowCase | null {
  if (IN_ROW.has(c.kind)) return null;
  if (c.kind !== "requirement") return c;
  const items = itemsInStep(findStep("order", "art")!, c);
  if (!items.length) return c;
  const rest = items.filter((i) => !isAgencyWorkKey(i.key));
  return rest.length ? { ...c, items: rest } : null;
}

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
  const listed = new Set([
    ...view.locks.map((l) => l.lock.orderId),
    ...view.pool.map((p) => p.orderId),
    ...linked.map((o) => o.id),
  ]);
  // Pedidos do passo fora do bolsão e das travas: só têm pendências.
  const casesOf = new Map<string, FlowCase[]>();
  for (const c of cases)
    if (c.orderId)
      casesOf.set(c.orderId, [...(casesOf.get(c.orderId) ?? []), c]);
  const extraIds = [...casesOf.keys()].filter((id) => !listed.has(id));
  const orderIds = [...listed, ...extraIds];
  const reqIds = [...linked.map((o) => o.id), ...extraIds];
  const store = getStore();
  const { commercialPhotoWork } = await import("./commercial-photo");
  // O prazo de cada trabalho (dono, 24/12/2026; docs/SLA_PANEL.md): com a
  // agência sem trava, o do marco do Artwork; no bolsão, o de iniciar.
  const artMilestone = milestoneOfStep("order/art")!;
  const [items, orders, readReqs, milestones, settings] = await Promise.all([
    orderIds.length
      ? store.list("order_items", { filter: { orderId: orderIds } })
      : [],
    orderIds.length ? store.list("orders", { filter: { id: orderIds } }) : [],
    reqIds.length
      ? store.list("requirements", { filter: { orderId: reqIds } })
      : [],
    orderIds.length
      ? store
          .list("order_milestones", {
            filter: { orderId: orderIds, key: artMilestone },
          })
          .catch(() => [])
      : [],
    getSettings(),
  ]);
  const days = activityDaysOf(settings);
  const { ordersToReview, reviewDecider } = await import("./agency-review");
  const [decider, toReview] = await Promise.all([
    reviewDecider(user),
    ordersToReview(user),
  ]);
  const milestoneOf = new Map(milestones.map((m) => [m.orderId, m]));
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
    toReview: false,
    lock: null,
    pending: [] as FlowCase[],
  };
  const artOf = (orderId: string) => {
    const reqs = readReqs.filter((r) => r.orderId === orderId);
    const open = agencyWorkOpen(reqs).length;
    const total = reqs.filter(
      (r) => isAgencyWorkKey(r.key) && !isRetiredInspectionItem(r),
    ).length;
    return { reqs, open, total };
  };
  const milestoneDue = (order: Order) =>
    milestoneOf.get(order.id)?.dueAt ??
    plusDays(
      milestoneOf.get(order.id)?.startedAt ?? order.createdAt,
      milestoneDueDaysOf(settings)[artMilestone] ?? 0,
    );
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
      toReview: toReview.has(id),
      who: nameOf(lock.userName, lock.agencyName),
      art: { done: lock.total - lock.open, total: lock.total },
      fixes: fixes.get(id) ?? 0,
      sinceAt: lock.lock.lockedAt,
      dueAt: lock.lock.dueAt,
      lock,
      actionable:
        mine ||
        toReview.has(id) ||
        (view.decides && lock.lock.extensionStatus === "pending"),
    });
  }
  for (const order of linked) {
    const { reqs, open, total } = artOf(order.id);
    const toFix = fixes.get(order.id) ?? 0;
    if (!open && !toFix) continue;
    const ready = agencyWorkReady(reqs).length > 0;
    // Nada feito e nada liberado (falta o certificado ou a Embalagem): o
    // pedido ainda não está no Artwork (dono, 02/01/2027).
    if (!ready && !toFix && open === total && !toReview.has(order.id)) continue;
    rows.push({
      ...base,
      ...itemsOf(order.id),
      key: `order-${order.id}`,
      origin: "order",
      id: order.id,
      label: `#${order.number}`,
      code: null,
      href: orderInStepHref(step, order.id),
      state: "mine",
      toReview: toReview.has(order.id),
      who: null,
      art: { done: total - open, total },
      fixes: toFix,
      sinceAt: milestoneOf.get(order.id)?.startedAt ?? null,
      dueAt: milestoneDue(order),
      // Parado esperando outro (o selo da certificadora) não é a vez dela.
      actionable: toFix > 0 || toReview.has(order.id) || ready,
    });
  }
  const photoBusy = photos.some(
    (p) =>
      p.mine &&
      p.request.status === "in_progress" &&
      isSameLogin(user, p.request.workerUserId),
  );
  for (const p of view.pool) {
    // Espera quem inicie: de quando voltou ao bolsão ou o Artwork começou.
    const sinceAt =
      p.returnedAt ??
      milestoneOf.get(p.orderId)?.startedAt ??
      orders.find((o) => o.id === p.orderId)?.createdAt ??
      null;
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
      sinceAt,
      dueAt: activityDueAt("agency_pool", sinceAt, days),
      blockedUntil: p.blockedUntil,
      canStart: view.worker && !view.busy && !photoBusy && !p.blockedUntil,
      actionable: view.worker && !p.blockedUntil,
    });
  }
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
      sinceAt: review
        ? request.submittedAt
        : pool
          ? request.updatedAt
          : request.lockedAt,
      dueAt: review
        ? activityDueAt("photo_request_review", request.submittedAt, days)
        : pool
          ? activityDueAt("agency_pool", request.updatedAt, days)
          : request.dueAt,
      canStart: pool && view.worker && !view.busy && !photoBusy,
      actionable: review ? decider.turn(request) : pool ? view.worker : p.mine,
    });
  }
  // O pedido que não está no bolsão nem travado: já com a agência (visto
  // pela Wellmix), com a arte pronta esperando a validação ou o selo.
  const agencyIds = [
    ...new Set(
      orders
        .filter((o) => extraIds.includes(o.id) && o.agencyId)
        .map((o) => o.agencyId!),
    ),
  ];
  const agencies = agencyIds.length
    ? await store.list("parties", { filter: { id: agencyIds } })
    : [];
  for (const id of extraIds) {
    const order = orders.find((o) => o.id === id);
    if (!order) continue;
    const mine = casesOf.get(id)!;
    const rest = mine.map(besidesArt).filter((c): c is FlowCase => !!c);
    const { open, total } = artOf(id);
    const toFix = fixes.get(id) ?? 0;
    // A arte e a correção são de quem faz a arte; sem ninguém, de quem vê.
    const maker = !!(order.agencyId || order.designerUserId) && !view.worker;
    if (!rest.length && !toFix && !open) continue;
    const acts = rest.length > 0 || toReview.has(id) || !maker;
    rows.push({
      ...base,
      ...itemsOf(id),
      key: `order-${id}`,
      origin: "order",
      id,
      label: `#${order.number}`,
      code: null,
      href: orderInStepHref(step, id),
      state: acts ? "mine" : "other",
      toReview: toReview.has(id),
      who: agencies.find((a) => a.id === order.agencyId)?.name ?? null,
      art: { done: total - open, total },
      fixes: toFix,
      sinceAt: milestoneOf.get(id)?.startedAt ?? null,
      dueAt: milestoneDue(order),
      actionable: acts,
    });
  }
  // As outras pendências na linha do pedido.
  for (const row of rows) {
    if (row.origin !== "order") continue;
    row.pending = (casesOf.get(row.id) ?? [])
      .map(besidesArt)
      .filter((c): c is FlowCase => !!c);
    if (row.pending.length) row.actionable = true;
  }
  // Pendência sem pedido (ou de um que não se acha): não se perde.
  cases.forEach((c, n) => {
    if (c.orderId && orders.some((o) => o.id === c.orderId)) return;
    const rest = besidesArt(c);
    if (!rest) return;
    rows.push({
      ...base,
      key: `case-${n}`,
      origin: "order",
      id: `case-${n}`,
      label: c.orderNumber ? `#${c.orderNumber}` : c.title,
      code: null,
      href: caseHref(step, c),
      state: "mine",
      who: null,
      art: null,
      photo: { done: 0, total: 0 },
      products: 0,
      fixes: 0,
      pending: [rest],
      sinceAt: c.sinceAt ?? null,
      dueAt: c.dueAt,
      actionable: true,
    });
  });
  rows.sort(
    (a, b) =>
      RANK[a.state] - RANK[b.state] ||
      (a.dueAt ?? "9999").localeCompare(b.dueAt ?? "9999"),
  );
  return { view, photoBusy, rows };
}

/** O número da aba Pendências e do balão do menu: os dois sempre iguais. */
export const agencyWorkCount = (work: AgencyWork) =>
  work.rows.filter((r) => r.actionable).length;
