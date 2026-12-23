import "server-only";
import {
  getStore,
  type Order,
  type ProductionTrack,
  type User,
} from "@/lib/db";
import type { EtdChange } from "@/lib/db/schema";
import { isSchemaMissing } from "@/lib/db/errors";
import { can, holdersOf } from "@/lib/auth/function-access";
import { ForbiddenError, isAdmin, isWellmix } from "@/lib/auth/permissions";
import { brasiliaDay, formatDate } from "@/lib/dates";
import type { Translate } from "@/i18n";
import { addDaysIso } from "@/lib/pre-production";
import { audit } from "./audit";
import { notify } from "./notifications";
import { ProductionError, canEditProduction, getTrack } from "./production";

/*
 * Mudança do ETD (dono, 23/12/2026; docs/PRODUCTION.md, "Mudança do ETD"): o
 * ETD do pedido não muda sozinho. O Supplier ou a Wellmix pede, com o pedido
 * (ou uma inspeção dele) no passo Produção, e a Diretoria de compras aprova. A
 * exceção é o adiantamento para completar um container, que vale com o Sim do
 * Supplier (`advanceEtd`). O ETD aprovado é o do pedido inteiro:
 * vale para o pedido e para todas as inspeções dele, e as parcelas do
 * Supplier acompanham.
 */

export const ETD_APPROVE_ACTION = "approve.purchasingDirector" as const;

const dayOf = (iso: string) => iso.slice(0, 10);

/**
 * O pedido está no passo Produção (dono, 23/12/2026): ele ou, inspecionado
 * em partes, alguma das inspeções dele.
 */
async function inProduction(order: Order): Promise<boolean> {
  if (order.status === "CANCELLED" || order.status === "CLOSED") return false;
  const parts = (await partsOf(order.id)).filter(
    (p) => p.status !== "CANCELLED" && p.status !== "CLOSED",
  );
  const rows = await getStore().list("order_milestones", {
    filter: {
      orderId: [order.id, ...parts.map((p) => p.id)],
      key: "production",
      status: "active",
    },
    limit: 1,
  });
  return rows.length > 0;
}

const partsOf = (orderId: string) =>
  getStore().list("orders", { filter: { splitOfOrderId: orderId } });

export interface EtdChangeView {
  order: Order;
  track: ProductionTrack;
  /** O pedido de mudança à espera da Diretoria de compras. */
  pending: ProductionTrack["etdRequest"];
  canRequest: boolean;
  canDecide: boolean;
}

/** O ETD do pedido e o que dá para fazer com ele; nulo sem ETD ou para os outros papéis. */
export async function etdChangeView(
  user: User,
  opened: Order,
): Promise<EtdChangeView | null> {
  // O ETD é do pedido: a inspeção mostra e muda o dele.
  const order = opened.splitOfOrderId
    ? await getStore().get("orders", opened.splitOfOrderId)
    : opened;
  if (!order || !canEditProduction(user, order)) return null;
  const track = await getTrack(order.id);
  if (!track?.etd) return null;
  const pending =
    track.etdRequestStatus === "pending" ? (track.etdRequest ?? null) : null;
  return {
    order,
    track,
    pending,
    canRequest: !pending && (await inProduction(order)),
    canDecide: !!pending && can(user, ETD_APPROVE_ACTION),
  };
}

async function orderAndTrack(orderId: string) {
  const order = await getStore().get("orders", orderId);
  if (!order) throw new ProductionError("order_not_found");
  const track = await getTrack(orderId);
  if (!track?.etd) throw new ProductionError("etd_missing");
  return { order, track, etd: track.etd };
}

/** Quem aprova: quem tem a ação; sem ninguém, os administradores. */
async function directors(): Promise<string[]> {
  const { loadFunctionDefs } = await import("./team-functions");
  const [team, defs] = await Promise.all([
    getStore().list("users", {
      filter: { role: ["admin", "operator"], active: true },
    }),
    loadFunctionDefs(),
  ]);
  const holders = holdersOf(team, ETD_APPROVE_ACTION, defs);
  return (holders.length ? holders : team.filter(isAdmin)).map((u) => u.id);
}

/** Pede a mudança do ETD (o Supplier do pedido ou a Wellmix), com o motivo. */
export async function requestEtdChange(
  user: User,
  orderId: string,
  input: { etd: string; reason: string | null },
): Promise<ProductionTrack> {
  const { order, track, etd } = await orderAndTrack(orderId);
  if (order.splitOfOrderId || !canEditProduction(user, order))
    throw new ForbiddenError();
  if (!(await inProduction(order))) throw new ProductionError("etd_locked");
  if (track.etdRequestStatus === "pending")
    throw new ProductionError("etd_request_pending");
  const reason = input.reason?.trim() || null;
  if (!reason) throw new ProductionError("etd_reason_required");
  const next = dayOf(input.etd);
  if (next === dayOf(etd) || next < brasiliaDay())
    throw new ProductionError("etd_invalid");
  const saved = await getStore().update("production_tracks", track.id, {
    etdRequest: {
      from: etd,
      to: addDaysIso(next, 0),
      reason,
      byUserId: user.id,
      at: new Date().toISOString(),
    },
    etdRequestStatus: "pending",
  });
  await audit(
    user,
    "production.etd_requested",
    "order",
    orderId,
    `Pedido #${order.number}: mudança do ETD de ${dayOf(etd)} para ${next} pedida à Diretoria de compras (${reason})`,
  );
  await notify(
    { userIds: await directors() },
    {
      link: `/app/orders/${orderId}#etd`,
      kind: "action",
      text: (t: Translate) => ({
        subject: t("etdChange.notify.ask.subject", { n: String(order.number) }),
        body: t("etdChange.notify.ask.body", {
          from: formatDate(etd, t),
          to: formatDate(next, t),
          reason,
        }),
      }),
    },
  ).catch((error) => console.error("notify(etd_change)", error));
  return saved;
}

/**
 * Grava o novo ETD no pedido e em todas as inspeções dele, com o histórico. As
 * inspeções primeiro: se algo falhar no meio, dá para repetir. O prazo da
 * Produção acompanha.
 */
async function applyEtd(
  track: ProductionTrack,
  change: Omit<EtdChange, "from" | "to"> & { to: string },
  patch: Partial<ProductionTrack>,
): Promise<void> {
  const store = getStore();
  const parts = await partsOf(track.orderId);
  const tracks = parts.length
    ? await store.list("production_tracks", {
        filter: { orderId: parts.map((p) => p.id) },
      })
    : [];
  for (const row of tracks)
    if (!row.etd || dayOf(row.etd) !== dayOf(change.to))
      await store.update("production_tracks", row.id, {
        etd: change.to,
        etdHistory: [...(row.etdHistory ?? []), { ...change, from: row.etd }],
      });
  await store.update("production_tracks", track.id, {
    ...patch,
    etd: change.to,
    etdHistory: [...(track.etdHistory ?? []), { ...change, from: track.etd }],
  });
  const { syncMilestones } = await import("./order-milestones");
  for (const id of [track.orderId, ...parts.map((p) => p.id)])
    await syncMilestones(id);
}

/**
 * O Supplier aceitou adiantar a produção para completar o container do booking
 * (docs/FREIGHT_BOOKING.md): o ETD do pedido muda na hora, sem a Diretoria de
 * compras (dono, 23/12/2026).
 */
export async function advanceEtd(
  user: User,
  orderId: string,
  etd: string,
): Promise<void> {
  const { track } = await orderAndTrack(orderId);
  await applyEtd(
    track,
    {
      to: addDaysIso(dayOf(etd), 0),
      at: new Date().toISOString(),
      byUserId: user.id,
      reason: "Produção adiantada para completar o container do booking",
    },
    // O pedido de mudança que esperava a Diretoria perde o efeito: valeria por
    // cima do que o Supplier acabou de aceitar.
    { etdRequest: null, etdRequestStatus: null, updatedByUserId: user.id },
  );
}

/** A Diretoria de compras aprova (o ETD muda no pedido inteiro) ou recusa. */
export async function decideEtdChange(
  user: User,
  orderId: string,
  input: { approve: boolean; note: string | null },
): Promise<void> {
  if (!can(user, ETD_APPROVE_ACTION)) throw new ForbiddenError();
  const store = getStore();
  const { order, track } = await orderAndTrack(orderId);
  const ask = track.etdRequest;
  if (track.etdRequestStatus !== "pending" || !ask)
    throw new ProductionError("etd_request_closed");
  const note = input.note?.trim() || null;
  if (!input.approve && !note) throw new ProductionError("note_required");
  const decided = {
    ...ask,
    decidedByUserId: user.id,
    decidedAt: new Date().toISOString(),
    note,
  };
  if (input.approve) {
    await applyEtd(
      track,
      {
        to: ask.to,
        at: decided.decidedAt,
        byUserId: ask.byUserId,
        reason: ask.reason,
        approvedByUserId: user.id,
      },
      {
        etdRequest: decided,
        etdRequestStatus: "approved",
        updatedByUserId: user.id,
      },
    );
  } else
    await store.update("production_tracks", track.id, {
      etdRequest: decided,
      etdRequestStatus: "rejected",
    });
  await audit(
    user,
    input.approve ? "production.etd_approved" : "production.etd_rejected",
    "order",
    orderId,
    input.approve
      ? `Pedido #${order.number}: ETD ${dayOf(ask.from)} → ${dayOf(ask.to)}, no pedido inteiro (${ask.reason})`
      : `Pedido #${order.number}: mudança do ETD para ${dayOf(ask.to)} recusada (${note})`,
  );
  const message = {
    link: `/app/orders/${orderId}#etd`,
    kind: "info" as const,
    text: (t: Translate) => ({
      subject: t(
        input.approve
          ? "etdChange.notify.yes.subject"
          : "etdChange.notify.no.subject",
        { n: String(order.number) },
      ),
      body: input.approve
        ? t("etdChange.notify.yes.body", {
            from: formatDate(ask.from, t),
            to: formatDate(ask.to, t),
            reason: ask.reason,
          })
        : t("etdChange.notify.no.body", {
            to: formatDate(ask.to, t),
            note: note ?? "—",
          }),
    }),
  };
  const asker = await store.get("users", ask.byUserId);
  await Promise.all([
    notify({ role: "supplier", partyId: order.supplierId }, message),
    asker && isWellmix(asker)
      ? notify({ userIds: [asker.id] }, message)
      : Promise.resolve(),
  ]).catch((error) => console.error("notify(etd_change)", error));
}

/** As mudanças de ETD à espera da Diretoria de compras (Pendências). */
export async function pendingEtdChanges(): Promise<
  Array<{ order: Order; ask: NonNullable<ProductionTrack["etdRequest"]> }>
> {
  const store = getStore();
  let tracks: ProductionTrack[];
  try {
    tracks = await store.list("production_tracks", {
      filter: { etdRequestStatus: "pending" },
    });
  } catch (error) {
    if (isSchemaMissing(error)) return [];
    throw error;
  }
  if (!tracks.length) return [];
  const orders = await store.list("orders", {
    filter: { id: tracks.map((t) => t.orderId) },
  });
  return tracks.flatMap((track) => {
    const order = orders.find((o) => o.id === track.orderId);
    return order &&
      track.etdRequest &&
      !order.held &&
      order.status !== "CANCELLED" &&
      order.status !== "CLOSED"
      ? [{ order, ask: track.etdRequest }]
      : [];
  });
}
