import "server-only";

import { can } from "@/lib/auth/function-access";
import { AGENCY_POOL_HREF } from "@/lib/assign-href";
import type { CommercialPhotoWork } from "./commercial-photo";
import {
  activeLockOfOrder,
  agencyWorkDone,
  agencyWorkOpen,
  agencyWorkReady,
  canRequestExtension,
  extendedDueAt,
  EXTENSION_MAX_DAYS,
  isAgencyWorkKey,
  isWellmixLock,
  lockDueAt,
  lockOverdue,
  relockBlockedUntil,
  WELLMIX_AGENCY_ID,
} from "@/lib/agency-lock";
import { isWellmix, WELLMIX_ROLES } from "@/lib/auth/permissions";
import { isSameLogin, ownsParty, ownsUser } from "@/lib/auth/profile-view";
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
 *
 * Designer da Wellmix no bolsão (dono, 21/12/2026, D6b): quem tem "Fazer a
 * arte" na Wellmix trava como uma agência. A trava dele leva a "agência"
 * `WELLMIX_AGENCY_ID` e o login dele; o pedido ganha o designer
 * (`orders.designerUserId`, o mesmo campo que a arte, os arquivos, o
 * briefing e os pedidos filhos já liam) e fica sem agência, para nada que lê
 * `orders.agencyId` (a conversa Agência ↔ Supplier, os avisos às agências,
 * Parceiros do pedido) tratar a Wellmix como uma agência de fora. Vencido o
 * prazo, o designer sai do pedido; quem fecha a arte de todos os produtos
 * fica vinculado, como a agência.
 */

export class AgencyLockError extends Error {
  constructor(public code: string) {
    super(code);
    this.name = "AgencyLockError";
  }
}

/** Os trabalhos ficam no passo Artwork (dono, 23/12/2026). */
export const AGENCY_POOL_PATH = AGENCY_POOL_HREF;

const isAgency = (user: Pick<User, "role" | "partyId">) =>
  user.role === "agency" && !!user.partyId;

/** O Designer da Wellmix (tem "Fazer a arte"): trava como uma agência (D6b). */
async function isDesigner(user: User): Promise<boolean> {
  if (!isWellmix(user)) return false;
  const [{ isWellmixDesigner }, { loadFunctionDefs }] = await Promise.all([
    import("./cert-art-routing"),
    import("./team-functions"),
  ]);
  return isWellmixDesigner(user, await loadFunctionDefs());
}

/**
 * A "agência" da trava de quem trabalha no bolsão: a da agência do login ou,
 * para o Designer da Wellmix, a Wellmix (`WELLMIX_AGENCY_ID`). Nulo: o login
 * não trabalha no bolsão.
 */
export async function lockAgencyOf(user: User): Promise<string | null> {
  if (isAgency(user)) return user.partyId;
  return (await isDesigner(user)) ? WELLMIX_AGENCY_ID : null;
}

/** O login trabalha no bolsão (agência ou Designer da Wellmix; D6b)? */
export async function worksInPool(user: User): Promise<boolean> {
  return !!(await lockAgencyOf(user));
}

/** A trava é deste login (a agência dele ou a Wellmix, e o próprio login)? */
function ownsLock(
  user: User,
  lock: Pick<AgencyLock, "agencyId" | "userId">,
): boolean {
  if (!ownsUser(user, lock.userId)) return false;
  return isWellmixLock(lock)
    ? isWellmix(user)
    : isAgency(user) && ownsParty(user, lock.agencyId);
}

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
  await afterArtHolderChange(
    updated,
    agencyId ? { field: "agencyId", previous: order.agencyId ?? null } : null,
  );
  return updated;
}

/**
 * Põe ou tira o Designer da Wellmix que travou o pedido no bolsão (D6b,
 * `orders.designerUserId`; o pedido fica sem agência) e acerta o que depende
 * de quem faz a arte, como na agência.
 */
export async function setOrderDesigner(order: Order, userId: string | null) {
  const store = getStore();
  await store.update("orders", order.id, { designerUserId: userId });
  const updated = (await store.get("orders", order.id)) ?? order;
  await afterArtHolderChange(
    updated,
    userId
      ? { field: "designerUserId", previous: order.designerUserId ?? null }
      : null,
  );
  return updated;
}

/**
 * Quem faz a arte mudou (trava, fim do prazo): o papel das tarefas abertas
 * da arte, o envio do documento para assinatura e o aviso do selo já
 * chegado a quem passa a fazer a arte.
 */
async function afterArtHolderChange(
  updated: Order,
  entered: {
    field: "agencyId" | "designerUserId";
    previous: string | null;
  } | null,
) {
  const store = getStore();
  try {
    const { syncLaneRoles } = await import("./purchase-order");
    await syncLaneRoles(null, updated);
    const { reassignOrderArt } = await import("./packaging");
    await reassignOrderArt(updated.id);
    // O envio do documento para assinatura é de quem faz a arte: acompanha
    // quem trava ou sai (o item nasce com o papel da arte).
    const { ORDER_SIGN_SEND, artRole } =
      await import("@/lib/workflow/templates");
    const role = artRole(updated);
    const sends = await store.list("requirements", {
      filter: { orderId: updated.id, key: ORDER_SIGN_SEND },
    });
    for (const r of sends)
      if (r.status !== "done" && r.role !== role)
        await store.update("requirements", r.id, { role });
    if (entered) {
      const { notifySealPartner } = await import("./import-flow");
      await notifySealPartner(updated, entered.field, entered.previous);
    }
  } catch (error) {
    console.error(
      "[agency-lock] acerto das tarefas da arte",
      updated.id,
      error,
    );
  }
}

/** A Wellmix que acompanha o pedido: o analista dele; sem ele, a equipe. */
const wellmixTarget = (order: Pick<Order, "ownerUserId">): NotifyTarget =>
  order.ownerUserId
    ? { userIds: [order.ownerUserId] }
    : { role: [...WELLMIX_ROLES] };

/* ------------------------------------------------------------------------ */
/* Passada do prazo                                                          */
/* ------------------------------------------------------------------------ */

/** Fecha a trava: as artes e as fotos comerciais de todos os produtos. */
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
    isWellmixLock(lock)
      ? `Pedido #${order.number}: o Designer da Wellmix entregou as artes e as fotos comerciais de todos os produtos e fica vinculado ao pedido`
      : `Pedido #${order.number}: a agência entregou as artes e as fotos comerciais de todos os produtos e fica vinculada ao pedido`,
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
  const { supersedeReviews } = await import("./agency-review");
  await supersedeReviews(lock.orderId);
  if (!order) return;
  if (isWellmixLock(lock)) {
    if (order.designerUserId === lock.userId)
      await setOrderDesigner(order, null);
  } else if (order.agencyId === lock.agencyId)
    await setOrderAgency(order, null);
  await audit(
    null,
    "agency_lock.expired",
    "order",
    order.id,
    `Pedido #${order.number}: o prazo ${isWellmixLock(lock) ? "do Designer da Wellmix" : "da agência"} venceu e o pedido voltou ao bolsão`,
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
 * As fotos comerciais dos pedidos com a arte toda feita (o que decide se a
 * trava fecha). Nos outros a arte ainda falta e a foto não muda nada.
 */
async function photosOfArtDone(
  rows: Array<{ order: Order; requirements: Requirement[] }>,
): Promise<Map<string, CommercialPhotoWork>> {
  const ready = rows.filter((r) => agencyWorkDone(r.requirements));
  if (!ready.length) return new Map();
  const { commercialPhotoWork } = await import("./commercial-photo");
  return commercialPhotoWork(ready.map((r) => r.order));
}

/**
 * A passada (job de hora em hora, a abertura do bolsão e cada ação): fecha a
 * trava do pedido com as artes e as fotos comerciais entregues e vence a que
 * passou do prazo. A foto comercial é do Artwork e conta no mesmo prazo
 * (dono, 23/12/2026).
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
  const photos = await photosOfArtDone(
    orders.map((order) => ({
      order,
      requirements: requirements.filter((r) => r.orderId === order.id),
    })),
  );
  for (const lock of active) {
    const order = orderById.get(lock.orderId) ?? null;
    const reqs = requirements.filter((r) => r.orderId === lock.orderId);
    // O feito vale mais que o prazo: terminou, fica com o pedido.
    if (
      order &&
      agencyWorkDone(reqs) &&
      !photos.get(order.id)?.missing.length
    ) {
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
/* Um trabalho por login (dono, 23/12/2026)                                   */
/* ------------------------------------------------------------------------ */

/** O trabalho que já está com o login: um por vez, venha de onde vier. */
export async function assertFreeForWork(userId: string): Promise<void> {
  if ((await allLocks({ userId, status: "active" })).length)
    throw new AgencyLockError("user_busy");
  const { photoInProgressOf } = await import("./commercial-photo-request");
  if (await photoInProgressOf(userId))
    throw new AgencyLockError("photo_request_pending");
}

/** Pendências: a foto comercial do pedido com a arte pronta. */
export async function orderPhotoTaskDrafts(user: User) {
  if (user.role !== "agency" && !isWellmix(user)) return [];
  const locks = (await allLocks({ status: "active" })).filter((l) =>
    ownsLock(user, l),
  );
  if (!locks.length) return [];
  const store = getStore();
  const orderIds = locks.map((l) => l.orderId);
  const [orders, requirements] = await Promise.all([
    store.list("orders", { filter: { id: orderIds } }),
    store.list("requirements", { filter: { orderId: orderIds } }),
  ]);
  const photos = await photosOfArtDone(
    orders
      .filter((o) => isOrderOpen(o.status))
      .map((order) => ({
        order,
        requirements: requirements.filter((r) => r.orderId === order.id),
      })),
  );
  // A foto já enviada, que espera o time da agência, não é mais de quem fez.
  const { waitingReviews } = await import("./agency-review");
  const sent = new Set(
    (await waitingReviews([...photos.keys()])).flatMap((r) =>
      r.kind === "photo" && r.orderItemId ? [r.orderItemId] : [],
    ),
  );
  const waiting = locks.flatMap((lock) => {
    const order = orders.find((o) => o.id === lock.orderId);
    const work = photos.get(lock.orderId);
    const photo = work && {
      ...work,
      missing: work.missing.filter((i) => !sent.has(i.id)),
    };
    return order && photo?.missing.length ? [{ lock, order, photo }] : [];
  });
  if (!waiting.length) return [];
  const { translator } = await import("@/i18n");
  const pt = translator("pt");
  return waiting.map(({ lock, order, photo }) => {
    const values = {
      n: String(order.number),
      products: photo.missing.map((i) => i.name).join(", "),
    };
    const title = "agencyPool.task.photo.title" as const;
    const detail = "agencyPool.task.photo.detail" as const;
    return {
      kind: "order_photo" as const,
      title: pt(title, values),
      detail: pt(detail, values),
      text: { title, detail, values },
      link: `${AGENCY_POOL_PATH}/${order.id}?item=${photo.missing[0].id}`,
      orderId: order.id,
      dueAt: lock.dueAt,
      sinceAt: lock.lockedAt,
      ownerUserId: lock.userId,
    };
  });
}

/* ------------------------------------------------------------------------ */
/* Leituras                                                                  */
/* ------------------------------------------------------------------------ */

export interface PoolOrderRow {
  orderId: string;
  number: number | string;
  /** Família ou grupo do pedido, para a agência reconhecer o trabalho. */
  group: string | null;
  /** Produtos por fazer (arte ou foto) e, deles, os que já podem ser feitos. */
  products: number;
  ready: number;
  /** Artes feitas e o total do pedido. */
  art: { done: number; total: number };
  /** Quando a última trava dele terminou; nulo: nunca saiu do bolsão. */
  returnedAt: string | null;
  /** A agência de quem vê não pode travar até esta hora (venceu há < 24 h). */
  blockedUntil: string | null;
}

export interface LockRow {
  lock: AgencyLock;
  orderNumber: number | string;
  /** Nome da agência; na trava do Designer da Wellmix (D6b), nulo. */
  agencyName: string | null;
  /** A trava é de um Designer da Wellmix (D6b). */
  wellmixLock: boolean;
  /** A trava é de quem vê (pede a postergação; não decide a própria). */
  mine: boolean;
  userName: string;
  /** Arte por fazer / total de itens de arte do pedido. */
  open: number;
  total: number;
  canRequestExtension: boolean;
}

export interface AgencyPoolView {
  wellmix: boolean;
  /** Quem vê autoriza ou nega a postergação (ação da função). */
  decides: boolean;
  /**
   * Quem vê trabalha no bolsão: o login da agência ou o Designer da Wellmix
   * (D6b), que inicia o trabalho e pede a postergação.
   */
  worker: boolean;
  /** A hora da leitura (o relógio do prazo na tela). */
  now: number;
  slaDays: number;
  /** A trava ativa de quem vê (agência) ou todas as ativas (Wellmix). */
  locks: LockRow[];
  /** O login de quem trabalha já está com um pedido: não inicia outro. */
  busy: boolean;
  pool: PoolOrderRow[];
  /** Histórico recente (as últimas travas fechadas ou vencidas). */
  history: LockRow[];
}

const itemOf = (key: string) => key.split("__")[1] ?? key;

interface PoolOrder {
  order: Order;
  requirements: Requirement[];
  /** Produtos sem a foto comercial, com a arte toda feita. */
  missingPhotos: number;
}

/**
 * Pedidos abertos sem quem faça a arte (sem agência, sem o Designer da
 * Wellmix que travou e sem trava ativa) e com arte por fazer. O que venceu
 * com a arte feita e a foto comercial por enviar também volta ao bolsão, só
 * pela foto. O pedido que nunca passou pelo bolsão não entra só pela foto.
 */
async function poolOrders(): Promise<PoolOrder[]> {
  const store = getStore();
  const [candidates, locks] = await Promise.all([
    store.list("orders", { filter: { agencyId: null, held: null } }),
    allLocks({ status: ["active", "expired"] }),
  ]);
  const withStatus = (status: AgencyLock["status"]) =>
    new Set(locks.filter((l) => l.status === status).map((l) => l.orderId));
  const locked = withStatus("active");
  const expired = withStatus("expired");
  let orders = candidates.filter(
    (o) => isOrderOpen(o.status) && !locked.has(o.id),
  );
  if (orders.some((o) => o.designerUserId)) {
    const { loadRoutingContext, orderDesigner } =
      await import("./cert-art-routing");
    const ctx = await loadRoutingContext();
    orders = orders.filter((o) => !orderDesigner(o, ctx));
  }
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
  const rows = orders.map((order) => ({
    order,
    requirements: byOrder.get(order.id) ?? [],
  }));
  const photos = await photosOfArtDone(
    rows.filter((row) => expired.has(row.order.id)),
  );
  return rows
    .map((row) => ({
      ...row,
      missingPhotos: photos.get(row.order.id)?.missing.length ?? 0,
    }))
    .filter(
      (row) =>
        agencyWorkReady(row.requirements).length > 0 || row.missingPhotos > 0,
    );
}

function artProgress(requirements: Requirement[]) {
  const total = requirements.filter(
    (r) => isAgencyWorkKey(r.key) && !isRetiredInspectionItem(r),
  ).length;
  return { done: total - agencyWorkOpen(requirements).length, total };
}

async function lockRows(
  locks: AgencyLock[],
  now: number,
  viewer: User | null = null,
): Promise<LockRow[]> {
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
    const wellmixLock = isWellmixLock(lock);
    return {
      lock,
      orderNumber: orders.find((o) => o.id === lock.orderId)?.number ?? "—",
      agencyName: wellmixLock
        ? null
        : (parties.find((p) => p.id === lock.agencyId)?.name ?? "—"),
      wellmixLock,
      mine: !!viewer && ownsLock(viewer, lock),
      userName: users.find((u) => u.id === lock.userId)?.name ?? "—",
      open,
      total: reqs.filter(
        (r) => isAgencyWorkKey(r.key) && !isRetiredInspectionItem(r),
      ).length,
      canRequestExtension: canRequestExtension(lock, now),
    };
  });
}

/**
 * O bolsão para quem vê: a agência (os dela) ou a Wellmix (todos). O
 * Designer da Wellmix vê como a Wellmix e também trabalha no bolsão (D6b).
 */
export async function agencyPoolView(user: User): Promise<AgencyPoolView> {
  const wellmix = isWellmix(user);
  if (!wellmix && !isAgency(user)) throw new AgencyLockError("forbidden");
  await sweepQuietly();
  const now = Date.now();
  const [settings, locks, pool, lockAgency] = await Promise.all([
    getSettings(),
    allLocks(),
    poolOrders(),
    lockAgencyOf(user),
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
    decides: can(user, "agencyExtension.decide"),
    worker: !!lockAgency,
    now,
    slaDays: settings.agencyLockSlaDays,
    locks: await lockRows(active, now, user),
    busy: !!lockAgency && active.some((l) => isSameLogin(user, l.userId)),
    pool: pool
      .map(({ order, requirements, missingPhotos }) => ({
        orderId: order.id,
        number: order.number,
        group: lines.find((l) => l.id === order.lineId)?.name ?? null,
        // Só com a foto por fazer, contam os produtos sem ela.
        products:
          missingPhotos ||
          new Set(agencyWorkOpen(requirements).map((r) => itemOf(r.key))).size,
        ready:
          missingPhotos ||
          new Set(agencyWorkReady(requirements).map((r) => itemOf(r.key))).size,
        art: artProgress(requirements),
        returnedAt:
          locks
            .filter((l) => l.orderId === order.id)
            .map((l) => l.endedAt ?? "")
            .sort()
            .at(-1) || null,
        blockedUntil: lockAgency
          ? relockBlockedUntil(locks, lockAgency, order.id, now)
          : null,
      }))
      .sort((a, b) => Number(a.number) - Number(b.number)),
    history: await lockRows(closed, now, user),
  };
}

/** Quantos pedidos e fotos comerciais esperam no bolsão (o atalho do passo Artwork). */
export async function agencyPoolCount(): Promise<number> {
  try {
    const { openPhotoRequests } = await import("./commercial-photo-request");
    const [orders, photos] = await Promise.all([
      poolOrders(),
      // Foto comercial pedida na ficha do produto, sem pedido (22/12/2026).
      openPhotoRequests(),
    ]);
    return (
      orders.length +
      photos.filter((request) => request.status === "pool").length
    );
  } catch (error) {
    console.error("agencyPoolCount", error);
    return 0;
  }
}

/* ------------------------------------------------------------------------ */
/* Ações                                                                     */
/* ------------------------------------------------------------------------ */

/**
 * "Iniciar trabalho": trava o pedido para a agência do login ou, para o
 * Designer da Wellmix, para ele mesmo (D6b), com as mesmas regras.
 */
export async function startAgencyWork(
  user: User,
  orderId: string,
): Promise<AgencyLock> {
  const lockAgency = await lockAgencyOf(user);
  if (!lockAgency) throw new AgencyLockError("forbidden");
  const designer = lockAgency === WELLMIX_AGENCY_ID;
  await sweepAgencyLocks();
  const store = getStore();
  const [order, locks] = await Promise.all([
    store.get("orders", orderId),
    allLocks(),
  ]);
  if (!order || !isOrderOpen(order.status) || order.held)
    throw new AgencyLockError("not_in_pool");
  // Um trabalho por login por vez, com a foto comercial.
  await assertFreeForWork(user.id);
  if (order.agencyId || activeLockOfOrder(locks, orderId))
    throw new AgencyLockError("taken");
  // O pedido já tem o Designer da Wellmix que travou (ou fechou) a arte.
  const { loadRoutingContext, orderDesigner } =
    await import("./cert-art-routing");
  if (orderDesigner(order, await loadRoutingContext()))
    throw new AgencyLockError("taken");
  const now = new Date();
  if (relockBlockedUntil(locks, lockAgency, orderId, now.getTime()))
    throw new AgencyLockError("relock_blocked");
  if (!(await poolOrders()).some((row) => row.order.id === orderId))
    throw new AgencyLockError("not_in_pool");
  const settings = await getSettings();
  const lockedAt = now.toISOString();
  const lock = await store.create("agency_locks", {
    orderId,
    agencyId: lockAgency,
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
  if (designer) await setOrderDesigner(order, user.id);
  else await setOrderAgency(order, lockAgency);
  await audit(
    user,
    "agency_lock.start",
    "order",
    orderId,
    `Pedido #${order.number}: ${designer ? "o Designer da Wellmix" : "a agência"} iniciou o trabalho; prazo até ${lock.dueAt}`,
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
  // Só o login que travou (da agência ou o Designer da Wellmix, D6b).
  if (!lock || !ownsLock(user, lock)) throw new AgencyLockError("forbidden");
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
    `Pedido #${order?.number ?? "—"}: ${isWellmixLock(fresh) ? "o Designer da Wellmix" : "a agência"} pediu mais ${days} dia(s) de prazo`,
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
  if (!can(user, "agencyExtension.decide"))
    throw new AgencyLockError("forbidden");
  await sweepAgencyLocks();
  const store = getStore();
  const lock = await store.get("agency_locks", lockId);
  if (!lock) throw new AgencyLockError("not_found");
  // O Designer da Wellmix não decide a própria postergação (D6b).
  if (lock.userId === user.id) throw new AgencyLockError("own_extension");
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
