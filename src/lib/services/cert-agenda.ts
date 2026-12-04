import "server-only";
import {
  ForbiddenError,
  isOrderCertifier,
  isWellmix,
} from "@/lib/auth/permissions";
import { canOpen } from "@/lib/auth/screens";
import {
  getStore,
  type CertAppointment,
  type CertAppointmentKind,
  type CertAppointmentStatus,
  type Order,
  type User,
} from "@/lib/db";
import { isSchemaMissing } from "@/lib/db/errors";
import { audit } from "./audit";

/*
 * Agenda da certificação (dono, 04/12/2026, card H05: "quer datas de ensaio
 * e de auditoria por pedido, num calendário igual ao da programação?" —
 * "Sim"; mapa P15). Cada pedido tem os compromissos da certificação (ensaio
 * em laboratório, auditoria, inspeção, coleta da amostra), com o dia, a
 * hora, o lugar e a situação. Quem marca: a certificadora (OCP) do pedido,
 * o despachante do pedido (o laudo é dele) e a Wellmix. Quem vê: os mesmos.
 * Os compromissos entram no calendário dos pedidos (/app/orders/calendar,
 * "Certificação") e na mesa da certificadora.
 */

export class CertAgendaError extends Error {}

export interface CertAppointmentInput {
  kind: CertAppointmentKind;
  date: string;
  time: string | null;
  place: string | null;
  notes: string | null;
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^\d{2}:\d{2}$/;

/** Vê e marca a agenda do pedido: a Wellmix, a certificadora e o despachante dele. */
export function canUseCertAgenda(
  user: User,
  order: Pick<Order, "ocpId" | "brokerId">,
): boolean {
  if (isWellmix(user)) return canOpen(user, "orders");
  return isOrderCertifier(user, order);
}

async function listOf(orderIds: string[]): Promise<CertAppointment[]> {
  if (!orderIds.length) return [];
  try {
    return await getStore().list("cert_appointments", {
      filter: { orderId: orderIds },
    });
  } catch (error) {
    if (isSchemaMissing(error)) return [];
    throw error;
  }
}

const byWhen = (a: CertAppointment, b: CertAppointment) =>
  `${a.date} ${a.time ?? ""}`.localeCompare(`${b.date} ${b.time ?? ""}`);

/** Compromissos do pedido, do mais cedo ao mais tarde (nulo: não abre). */
export async function certAgendaOf(
  user: User,
  order: Order,
): Promise<CertAppointment[] | null> {
  if (!canUseCertAgenda(user, order)) return null;
  return (await listOf([order.id])).sort(byWhen);
}

/** Compromissos de vários pedidos (o calendário já filtrou quem vê cada pedido). */
export async function certAgendaForOrders(
  user: User,
  orders: Array<Pick<Order, "id" | "ocpId" | "brokerId">>,
): Promise<CertAppointment[]> {
  const ids = orders.filter((o) => canUseCertAgenda(user, o)).map((o) => o.id);
  return (await listOf(ids)).sort(byWhen);
}

function clean(input: CertAppointmentInput): CertAppointmentInput {
  if (!DATE.test(input.date)) throw new CertAgendaError("cert_agenda_date");
  const time = input.time?.trim() || null;
  if (time && !TIME.test(time)) throw new CertAgendaError("cert_agenda_time");
  return {
    kind: input.kind,
    date: input.date,
    time,
    place: input.place?.trim().slice(0, 160) || null,
    notes: input.notes?.trim().slice(0, 2000) || null,
  };
}

async function orderFor(user: User, orderId: string) {
  const order = await getStore().get("orders", orderId);
  if (!order) throw new CertAgendaError("order_not_found");
  if (!canUseCertAgenda(user, order)) throw new ForbiddenError();
  if (order.status === "CANCELLED" || order.status === "CLOSED")
    throw new CertAgendaError("cert_agenda_order_closed");
  return order;
}

/** Marca um compromisso e avisa o outro lado. */
export async function addCertAppointment(
  user: User,
  orderId: string,
  input: CertAppointmentInput,
): Promise<CertAppointment> {
  const order = await orderFor(user, orderId);
  const data = clean(input);
  const row = await getStore().create("cert_appointments", {
    orderId: order.id,
    ...data,
    status: "scheduled",
    createdByUserId: user.id,
    updatedByUserId: null,
  });
  await audit(
    user,
    "cert.appointment",
    "order",
    order.id,
    `Agenda da certificação do pedido #${order.number}: ${data.kind} em ${data.date}${data.time ? ` ${data.time}` : ""}`,
    null,
    row,
  );
  await tellOtherSide(user, order, "scheduled", data.date).catch(
    () => undefined,
  );
  return row;
}

/** Feito ou cancelado (ou de volta a marcado), por quem marca a agenda. */
export async function setCertAppointmentStatus(
  user: User,
  appointmentId: string,
  status: CertAppointmentStatus,
): Promise<void> {
  const store = getStore();
  const row = await store.get("cert_appointments", appointmentId);
  if (!row) throw new CertAgendaError("cert_agenda_not_found");
  const order = await orderFor(user, row.orderId);
  if (row.status === status) return;
  await store.update("cert_appointments", row.id, {
    status,
    updatedByUserId: user.id,
  });
  await audit(
    user,
    "cert.appointment_status",
    "order",
    order.id,
    `Agenda da certificação do pedido #${order.number}: ${row.kind} em ${row.date} → ${status}`,
    { status: row.status },
    { status },
  );
  if (status === "cancelled")
    await tellOtherSide(user, order, "cancelled", row.date).catch(
      () => undefined,
    );
}

/** A certificadora avisa a Wellmix; a Wellmix (ou o despachante), a certificadora. */
async function tellOtherSide(
  user: User,
  order: Order,
  what: "scheduled" | "cancelled",
  date: string,
) {
  const { notify, notifyWellmix } = await import("./notifications");
  const link = `/app/flow/order/certification/${order.id}#cert-agenda`;
  const text = (t: import("@/i18n").Translate) => ({
    subject: t(`certAgenda.notify.${what}.subject`, {
      n: String(order.number),
    }),
    body: t(`certAgenda.notify.${what}.body`, {
      n: String(order.number),
      date,
    }),
  });
  if (user.role === "ocp") {
    // O analista dono do pedido; sem ele, a equipe Wellmix.
    if (order.ownerUserId)
      await notify(
        { userIds: [order.ownerUserId] },
        { link, kind: "info", text },
      );
    else await notifyWellmix({ link, kind: "info", text });
    return;
  }
  if (order.ocpId)
    await notify(
      { role: "ocp", partyId: order.ocpId },
      { link, kind: "info", text },
    );
}
