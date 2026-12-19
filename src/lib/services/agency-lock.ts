import "server-only";

import {
  activeLockOfOrder,
  activeLockOfUser,
  agencyWorkDone,
  agencyWorkOpen,
  agencyWorkReady,
  canRequestExtension,
  extendedDueAt,
  EXTENSION_MAX_DAYS,
  isAgencyWorkKey,
  lockDueAt,
  lockOverdue,
  relockBlockedUntil,
} from "@/lib/agency-lock";
import { isWellmix, WELLMIX_ROLES } from "@/lib/auth/permissions";
import { ownsParty, ownsUser } from "@/lib/auth/profile-view";
import {
  getStore,
  type AgencyLock,
  type Order,
  type Requirement,
  type User,
} from "@/lib/db";
import { isOrderOpen } from "@/lib/order-status";
import { isRetiredInspectionItem } from "@/lib/purchase-lanes";
import { getSettings } from "@/lib/settings";
import { audit } from "./audit";
import { notify, type NotifyTarget } from "./notifications";

/*
 * Bolsão das agências (dono, 18/12/2026; docs/AGENCY_POOL.md). As regras
 * estão em src/lib/agency-lock.ts; aqui, o banco: o bolsão, a trava, o pedido
 * de postergação, a decisão da Wellmix e a passada que vence o prazo.
 *
 * Com a trava, o pedido ganha a agência (`orders.agencyId`), e tudo o que já
 * lia esse campo (quem abre o pedido, as Pendências, a arte, a conversa)
 * passa a valer para ela. Vencido o prazo, o campo volta a ficar vazio.
 */

export class AgencyLockError extends Error {
  constructor(public code: string) {
    super(code);
    this.name = "AgencyLockError";
  }
}

export const AGENCY_POOL_PATH = "/app/orders/agency-pool";

const isAgency = (user: Pick<User, "role" | "partyId">) =>
  user.role === "agency" && !!user.partyId;

async function allLocks(filter: Record<string, unknown> = {}) {
  try {
    return await getStore().list("agency_locks", { filter: filter as never });
  } catch (error) {
    const { isSchemaMissing } = await import("@/lib/db/errors");
    if (isSchemaMissing(error)) return [] as AgencyLock[];
    throw error;
  }
}

/**
 * Põe ou tira a agência do pedido e acerta o que depende dela: o designer
 * da agência que saiu, o papel das tarefas abertas da arte e o aviso do selo.
 */
export async function setOrderAgency(order: Order, agencyId: string | null) {
  const store = getStore();
  const patch: Partial<Order> = { agencyId };
  // O designer do pedido era um login da agência que saiu: deixa de valer.
  if (order.designerUserId && (order.agencyId ?? null) !== agencyId) {
    const designer = await store.get("users", order.designerUserId);
    if (designer?.role === "agency") patch.designerUserId = null;
  }
  await store.update("orders", order.id, patch);
  const updated = (await store.get("orders", order.id)) ?? order;
  try {
    const { syncLaneRoles } = await import("./purchase-order");
    await syncLaneRoles(null, updated);
    const { reassignOrderArt } = await import("./packaging");
    await reassignOrderArt(order.id);
    // O envio do documento para assinatura é de quem faz a arte: acompanha
    // a agência que entra ou sai (o item nasce com o papel da arte).
    const { ORDER_SIGN_SEND, artRole } =
      await import("@/lib/workflow/templates");
    const role = artRole(
      updated,
      (await getSettings()).agencyValidationEnabled,
    );
    const sends = await store.list("requirements", {
      filter: { orderId: order.id, key: ORDER_SIGN_SEND },
    });
    for (const r of sends)
      if (r.status !== "done" && r.role !== role)
        await store.update("requirements", r.id, { role });
    if (agencyId) {
      const { notifySealPartner } = await import("./import-flow");
      await notifySealPartner(updated, "agencyId", order.agencyId ?? null);
    }
  } catch (error) {
    console.error("[agency-lock] acerto das tarefas da arte", order.id, error);
  }
  return updated;
}

/** A Wellmix que acompanha o pedido: o analista dele; sem ele, a equipe. */
const wellmixTarget = (order: Pick<Order, "ownerUserId">): NotifyTarget =>
  order.ownerUserId
    ? { userIds: [order.ownerUserId] }
    : { role: [...WELLMIX_ROLES] };

/* ------------------------------------------------------------------------ */
/* Passada do prazo                                                          */
/* ------------------------------------------------------------------------ */

/** Fecha a trava: a agência terminou a arte de todos os produtos. */
async function finishLock(lock: AgencyLock, order: Order, now: Date) {
  await getStore().update("agency_locks", lock.id, {
    status: "done",
    endedAt: now.toISOString(),
  });
  await audit(
    null,
    "agency_lock.done",
    "order",
    order.id,
    `Pedido #${order.number}: a agência fechou a arte de todos os produtos e fica vinculada ao pedido`,
  );
}

/** Vence a trava: o pedido volta ao bolsão e a agência perde o pedido. */
async function expireLock(lock: AgencyLock, order: Order | null, now: Date) {
  const store = getStore();
  await store.update("agency_locks", lock.id, {
    status: "expired",
    endedAt: now.toISOString(),
    // O pedido de postergação sem resposta vence junto com o prazo.
    ...(lock.extensionStatus === "pending"
      ? {
          extensionStatus: "denied" as const,
          extensionDecidedAt: now.toISOString(),
        }
      : {}),
  });
  if (!order) return;
  if (order.agencyId === lock.agencyId) await setOrderAgency(order, null);
  await audit(
    null,
    "agency_lock.expired",
    "order",
    order.id,
    `Pedido #${order.number}: o prazo da agência venceu e o pedido voltou ao bolsão`,
  );
  await notify(
    { userIds: [lock.userId] },
    {
      kind: "alert",
      link: AGENCY_POOL_PATH,
      text: (t) => ({
        subject: t("agencyPool.notify.expired.subject", { n: order.number }),
        body: t("agencyPool.notify.expired.body", { n: order.number }),
      }),
    },
  ).catch((error) => console.error("[agency-lock] aviso do vencimento", error));
  await notify(wellmixTarget(order), {
    kind: "alert",
    link: AGENCY_POOL_PATH,
    text: (t) => ({
      subject: t("agencyPool.notify.expired.subject", { n: order.number }),
      body: t("agencyPool.notify.expiredWellmix.body", { n: order.number }),
    }),
  }).catch((error) =>
    console.error("[agency-lock] aviso do vencimento", error),
  );
}

/**
 * A passada (job de hora em hora, a abertura do bolsão e cada ação): fecha a
 * trava do pedido com a arte toda feita e vence a que passou do prazo.
 */
export async function sweepAgencyLocks(
  now = new Date(),
): Promise<{ done: number; expired: number }> {
  const report = { done: 0, expired: 0 };
  const active = await allLocks({ status: "active" });
  if (!active.length) return report;
  const store = getStore();
  const orderIds = [...new Set(active.map((l) => l.orderId))];
  const [orders, requirements] = await Promise.all([
    store.list("orders", { filter: { id: orderIds } }),
    store.list("requirements", { filter: { orderId: orderIds } }),
  ]);
  const orderById = new Map(orders.map((o) => [o.id, o]));
  for (const lock of active) {
    const order = orderById.get(lock.orderId) ?? null;
    const reqs = requirements.filter((r) => r.orderId === lock.orderId);
    // O feito vale mais que o prazo: terminou, fica com o pedido.
    if (order && agencyWorkDone(reqs)) {
      await finishLock(lock, order, now);
      report.done++;
    } else if (
      !order ||
      !isOrderOpen(order.status) ||
      lockOverdue(lock, now.getTime())
    ) {
      await expireLock(
        lock,
        order && isOrderOpen(order.status) ? order : null,
        now,
      );
      report.expired++;
    }
  }
  return report;
}

async function sweepQuietly() {
  await sweepAgencyLocks().catch((error) =>
    console.error("sweepAgencyLocks", error),
  );
}

/* ------------------------------------------------------------------------ */
/* Leituras                                                                  */
/* ------------------------------------------------------------------------ */

export interface PoolOrderRow {
  orderId: string;
  number: number | string;
  /** Família ou grupo do pedido, para a agência reconhecer o trabalho. */
  group: string | null;
  /** Produtos com arte por fazer e, deles, os que já podem ser feitos. */
  products: number;
  ready: number;
  /** A agência de quem vê não pode travar até esta hora (venceu há < 24 h). */
  blockedUntil: string | null;
}

export interface LockRow {
  lock: AgencyLock;
  orderNumber: number | string;
  agencyName: string;
  userName: string;
  /** Arte por fazer / total de itens de arte do pedido. */
  open: number;
  total: number;
  canRequestExtension: boolean;
}

export interface AgencyPoolView {
  wellmix: boolean;
  /** A hora da leitura (o relógio do prazo na tela). */
  now: number;
  slaDays: number;
  /** A trava ativa de quem vê (agência) ou todas as ativas (Wellmix). */
  locks: LockRow[];
  /** O login da agência já está com um pedido: não inicia outro. */
  busy: boolean;
  pool: PoolOrderRow[];
  /** Histórico recente (as últimas travas fechadas ou vencidas). */
  history: LockRow[];
}

const itemOf = (key: string) => key.split("__")[1] ?? key;

/** Pedidos abertos sem agência e com arte por fazer. */
async function poolOrders(): Promise<
  Array<{ order: Order; requirements: Requirement[] }>
> {
  const store = getStore();
  const orders = (
    await store.list("orders", { filter: { agencyId: null, held: null } })
  ).filter((o) => isOrderOpen(o.status));
  if (!orders.length) return [];
  const requirements = await store.list("requirements", {
    filter: { orderId: orders.map((o) => o.id) },
  });
  const byOrder = new Map<string, Requirement[]>();
  for (const r of requirements) {
    const list = byOrder.get(r.orderId) ?? [];
    list.push(r);
    byOrder.set(r.orderId, list);
  }
  return orders
    .map((order) => ({ order, requirements: byOrder.get(order.id) ?? [] }))
    .filter((row) => agencyWorkReady(row.requirements).length > 0);
}

async function lockRows(locks: AgencyLock[], now: number): Promise<LockRow[]> {
  if (!locks.length) return [];
  const store = getStore();
  const [orders, parties, users, requirements] = await Promise.all([
    store.list("orders", {
      filter: { id: [...new Set(locks.map((l) => l.orderId))] },
    }),
    store.list("parties", {
      filter: { id: [...new Set(locks.map((l) => l.agencyId))] },
    }),
    store.list("users", {
      filter: { id: [...new Set(locks.map((l) => l.userId))] },
    }),
    store.list("requirements", {
      filter: { orderId: [...new Set(locks.map((l) => l.orderId))] },
    }),
  ]);
  return locks.map((lock) => {
    const reqs = requirements.filter((r) => r.orderId === lock.orderId);
    const open = agencyWorkOpen(reqs).length;
    return {
      lock,
      orderNumber: orders.find((o) => o.id === lock.orderId)?.number ?? "—",
      agencyName: parties.find((p) => p.id === lock.agencyId)?.name ?? "—",
      userName: users.find((u) => u.id === lock.userId)?.name ?? "—",
      open,
      total: reqs.filter(
        (r) => isAgencyWorkKey(r.key) && !isRetiredInspectionItem(r),
      ).length,
      canRequestExtension: canRequestExtension(lock, now),
    };
  });
}

/** O bolsão para quem vê: a agência (os dela) ou a Wellmix (todos). */
export async function agencyPoolView(user: User): Promise<AgencyPoolView> {
  const wellmix = isWellmix(user);
  if (!wellmix && !isAgency(user)) throw new AgencyLockError("forbidden");
  await sweepQuietly();
  const now = Date.now();
  const [settings, locks, pool] = await Promise.all([
    getSettings(),
    allLocks(),
    poolOrders(),
  ]);
  const mine = (l: AgencyLock) => wellmix || ownsParty(user, l.agencyId);
  const active = locks.filter((l) => l.status === "active" && mine(l));
  const closed = locks
    .filter((l) => l.status !== "active" && mine(l))
    .sort((a, b) => (b.endedAt ?? "").localeCompare(a.endedAt ?? ""))
    .slice(0, 20);
  const store = getStore();
  const lineIds = [...new Set(pool.map((p) => p.order.lineId).filter(Boolean))];
  const lines = lineIds.length
    ? await store.list("product_lines", { filter: { id: lineIds as string[] } })
    : [];
  return {
    wellmix,
    now,
    slaDays: settings.agencyLockSlaDays,
    locks: await lockRows(active, now),
    busy: !wellmix && active.some((l) => ownsUser(user, l.userId)),
    pool: pool
      .map(({ order, requirements }) => ({
        orderId: order.id,
        number: order.number,
        group: lines.find((l) => l.id === order.lineId)?.name ?? null,
        products: new Set(
          agencyWorkOpen(requirements).map((r) => itemOf(r.key)),
        ).size,
        ready: new Set(agencyWorkReady(requirements).map((r) => itemOf(r.key)))
          .size,
        blockedUntil:
          !wellmix && user.partyId
            ? relockBlockedUntil(locks, user.partyId, order.id, now)
            : null,
      }))
      .sort((a, b) => Number(a.number) - Number(b.number)),
    history: await lockRows(closed, now),
  };
}

/** Quantos pedidos esperam no bolsão (o atalho do passo Artwork). */
export async function agencyPoolCount(): Promise<number> {
  try {
    return (await poolOrders()).length;
  } catch (error) {
    console.error("agencyPoolCount", error);
    return 0;
  }
}

/** A trava ativa do pedido, com quem está (a tela do pedido da Wellmix). */
export async function activeAgencyLock(
  orderId: string,
): Promise<AgencyLock | null> {
  return activeLockOfOrder(await allLocks({ orderId }), orderId);
}

/* ------------------------------------------------------------------------ */
/* Ações                                                                     */
/* ------------------------------------------------------------------------ */

/** "Iniciar trabalho": trava o pedido para a agência do login. */
export async function startAgencyWork(
  user: User,
  orderId: string,
): Promise<AgencyLock> {
  if (!isAgency(user) || !user.partyId) throw new AgencyLockError("forbidden");
  await sweepAgencyLocks();
  const store = getStore();
  const [order, locks] = await Promise.all([
    store.get("orders", orderId),
    allLocks(),
  ]);
  if (!order || !isOrderOpen(order.status) || order.held)
    throw new AgencyLockError("not_in_pool");
  // Um pedido por login por vez.
  if (activeLockOfUser(locks, user.id)) throw new AgencyLockError("user_busy");
  if (order.agencyId || activeLockOfOrder(locks, orderId))
    throw new AgencyLockError("taken");
  const now = new Date();
  if (relockBlockedUntil(locks, user.partyId, orderId, now.getTime()))
    throw new AgencyLockError("relock_blocked");
  const requirements = await store.list("requirements", {
    filter: { orderId },
  });
  if (!agencyWorkReady(requirements).length)
    throw new AgencyLockError("not_in_pool");
  const settings = await getSettings();
  const lockedAt = now.toISOString();
  const lock = await store.create("agency_locks", {
    orderId,
    agencyId: user.partyId,
    userId: user.id,
    status: "active",
    lockedAt,
    dueAt: lockDueAt(lockedAt, settings.agencyLockSlaDays),
    endedAt: null,
    extensionDays: null,
    extensionReason: null,
    extensionRequestedAt: null,
    extensionStatus: null,
    extensionDecidedByUserId: null,
    extensionDecidedAt: null,
  });
  // Dois logins no mesmo instante: vale a trava mais antiga.
  const first = (await allLocks({ orderId }))
    .filter((l) => l.status === "active")
    .sort(
      (a, b) =>
        a.lockedAt.localeCompare(b.lockedAt) || a.id.localeCompare(b.id),
    )[0];
  if (first && first.id !== lock.id) {
    await store.remove("agency_locks", lock.id);
    throw new AgencyLockError("taken");
  }
  await setOrderAgency(order, user.partyId);
  await audit(
    user,
    "agency_lock.start",
    "order",
    orderId,
    `Pedido #${order.number}: a agência iniciou o trabalho; prazo até ${lock.dueAt}`,
  );
  await notify(wellmixTarget(order), {
    kind: "info",
    link: `/app/orders/${orderId}`,
    text: (t) => ({
      subject: t("agencyPool.notify.started.subject", { n: order.number }),
      body: t("agencyPool.notify.started.body", {
        n: order.number,
        name: user.name,
      }),
    }),
  }).catch((error) => console.error("[agency-lock] aviso do início", error));
  return lock;
}

/** Pedido de postergação: só nas últimas 24 h do prazo. */
export async function requestAgencyExtension(
  user: User,
  lockId: string,
  days: number,
  reason: string,
): Promise<void> {
  const store = getStore();
  const lock = await store.get("agency_locks", lockId);
  if (!lock || !isAgency(user) || !ownsParty(user, lock.agencyId))
    throw new AgencyLockError("forbidden");
  if (!ownsUser(user, lock.userId)) throw new AgencyLockError("forbidden");
  if (!Number.isInteger(days) || days < 1 || days > EXTENSION_MAX_DAYS)
    throw new AgencyLockError("extension_days_invalid");
  await sweepAgencyLocks();
  const fresh = await store.get("agency_locks", lockId);
  if (!fresh || fresh.status !== "active")
    throw new AgencyLockError("lock_ended");
  if (fresh.extensionStatus === "pending")
    throw new AgencyLockError("extension_pending");
  if (!canRequestExtension(fresh, Date.now()))
    throw new AgencyLockError("extension_too_early");
  const now = new Date().toISOString();
  await store.update("agency_locks", lockId, {
    extensionDays: days,
    extensionReason: reason.trim() || null,
    extensionRequestedAt: now,
    extensionStatus: "pending",
    extensionDecidedByUserId: null,
    extensionDecidedAt: null,
  });
  const order = await store.get("orders", fresh.orderId);
  await audit(
    user,
    "agency_lock.extension_request",
    "order",
    fresh.orderId,
    `Pedido #${order?.number ?? "—"}: a agência pediu mais ${days} dia(s) de prazo`,
  );
  if (order)
    await notify(wellmixTarget(order), {
      kind: "action",
      link: AGENCY_POOL_PATH,
      text: (t) => ({
        subject: t("agencyPool.notify.extension.subject", { n: order.number }),
        body: t("agencyPool.notify.extension.body", {
          n: order.number,
          name: user.name,
          days,
        }),
      }),
    }).catch((error) => console.error("[agency-lock] aviso do pedido", error));
}

/** A Wellmix autoriza ou não a postergação. */
export async function decideAgencyExtension(
  user: User,
  lockId: string,
  approve: boolean,
): Promise<void> {
  if (!isWellmix(user)) throw new AgencyLockError("forbidden");
  await sweepAgencyLocks();
  const store = getStore();
  const lock = await store.get("agency_locks", lockId);
  if (!lock) throw new AgencyLockError("not_found");
  if (lock.status !== "active") throw new AgencyLockError("lock_ended");
  if (lock.extensionStatus !== "pending" || !lock.extensionDays)
    throw new AgencyLockError("extension_not_pending");
  const now = new Date().toISOString();
  const dueAt = approve
    ? extendedDueAt(lock.dueAt, lock.extensionDays)
    : lock.dueAt;
  await store.update("agency_locks", lockId, {
    dueAt,
    extensionStatus: approve ? "approved" : "denied",
    extensionDecidedByUserId: user.id,
    extensionDecidedAt: now,
  });
  const order = await store.get("orders", lock.orderId);
  await audit(
    user,
    approve ? "agency_lock.extension_approved" : "agency_lock.extension_denied",
    "order",
    lock.orderId,
    `Pedido #${order?.number ?? "—"}: postergação de ${lock.extensionDays} dia(s) ${approve ? `autorizada; prazo até ${dueAt}` : "não autorizada"}`,
  );
  await notify(
    { userIds: [lock.userId] },
    {
      kind: approve ? "done" : "alert",
      link: AGENCY_POOL_PATH,
      text: (t) => ({
        subject: t(
          approve
            ? "agencyPool.notify.approved.subject"
            : "agencyPool.notify.denied.subject",
          { n: order?.number ?? "—" },
        ),
        body: t(
          approve
            ? "agencyPool.notify.approved.body"
            : "agencyPool.notify.denied.body",
          { n: order?.number ?? "—", days: lock.extensionDays ?? 0 },
        ),
      }),
    },
  ).catch((error) => console.error("[agency-lock] aviso da decisão", error));
}

/** Pedidos de postergação esperando a Wellmix (Pendências). */
export async function pendingAgencyExtensions(): Promise<LockRow[]> {
  const locks = (await allLocks({ status: "active" })).filter(
    (l) => l.extensionStatus === "pending",
  );
  return lockRows(locks, Date.now());
}
