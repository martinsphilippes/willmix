import type { Order } from "@/lib/db/schema";
import { deliveryDates } from "@/lib/delivery-dates";
import {
  addDays,
  ETA_TO_WELLMIX_DAYS,
  type DeliveryRules,
} from "@/lib/inquiry-order-terms";

/*
 * Programação de compra em calendário (dono, 04/12/2026; docs/PURCHASE_SCHEDULE.md,
 * "Calendário da programação"): cada entrega de cada pedido aparece no dia
 * dela, com as três datas que a Wellmix acompanha (o Prazo de
 * entrega, o embarque e a chegada ao porto) e, quando há, a chegada na
 * Wellmix. Só leitura: nada aqui grava nem muda o que vai ao Sankhya.
 */

/** Que data o evento marca. */
export const CALENDAR_KINDS = [
  "delivery",
  "etd",
  "eta",
  "wellmix",
  // Agenda da certificação (dono, 04/12/2026, card H05): ensaio, auditoria,
  // inspeção e coleta da amostra (cert_appointments).
  "cert",
] as const;
export type CalendarKind = (typeof CALENDAR_KINDS)[number];

/**
 * Situação da entrega no dia: prevista (o pedido filho ainda não nasceu),
 * aguardando o dia (filho em espera), em andamento, atrasada (o dia passou
 * sem o pedido andar) ou concluída.
 */
export type CalendarState = "planned" | "waiting" | "started" | "late" | "done";

export interface CalendarEvent {
  /** AAAA-MM-DD. */
  date: string;
  kind: CalendarKind;
  /** Pedido que o clique abre (o filho da entrega, se já nasceu). */
  orderId: string;
  /** Número do pedido pai (o que a equipe conhece). */
  orderNumber: number;
  /** Entrega n de N (nulo no pedido sem programação). */
  round: number | null;
  rounds: number | null;
  supplierId: string;
  /** Peças da entrega (soma dos produtos); nulo quando não se sabe. */
  pieces: number | null;
  /** Produtos e peças da entrega, para a conta dos containers. */
  items: Array<{ productId: string; quantity: number }>;
  state: CalendarState;
  /** De onde veio a data: o pedido do portal ou a carga do Sankhya. */
  source: "portal" | "sankhya";
  /** Compromisso da certificação (kind "cert"): o tipo e a hora. */
  cert?: { kind: string; time: string | null; place: string | null } | null;
}

/** Os compromissos da agenda da certificação como eventos do calendário. */
export function certCalendarEvents(
  appointments: ReadonlyArray<{
    orderId: string;
    kind: string;
    date: string;
    time: string | null;
    place: string | null;
    status: "scheduled" | "done" | "cancelled";
  }>,
  orders: ReadonlyMap<string, Pick<Order, "id" | "number" | "supplierId">>,
  today: string,
): CalendarEvent[] {
  const out: CalendarEvent[] = [];
  for (const a of appointments) {
    const order = orders.get(a.orderId);
    if (!order || a.status === "cancelled" || !ISO.test(a.date)) continue;
    out.push({
      date: a.date.slice(0, 10),
      kind: "cert",
      orderId: order.id,
      orderNumber: order.number,
      round: null,
      rounds: null,
      supplierId: order.supplierId,
      pieces: null,
      items: [],
      state: a.status === "done" ? "done" : a.date < today ? "late" : "planned",
      source: "portal",
      cert: { kind: a.kind, time: a.time, place: a.place },
    });
  }
  return out;
}

export type CalendarOrder = Pick<
  Order,
  | "id"
  | "number"
  | "status"
  | "supplierId"
  | "parentOrderId"
  | "held"
  | "purchaseRounds"
  | "importTerms"
  | "sankhyaRefs"
  | "createdAt"
>;

const ISO = /^\d{4}-\d{2}-\d{2}/;
const day = (value: unknown): string | null =>
  typeof value === "string" && ISO.test(value) ? value.slice(0, 10) : null;

const closed = (o: Pick<Order, "status">) => o.status === "CLOSED";

/** Situação de um pedido que já existe (o filho ou o pedido sem programação). */
function orderState(o: CalendarOrder, date: string, today: string) {
  if (closed(o)) return "done" as const;
  if (o.held) return "waiting" as const;
  return date < today ? ("late" as const) : ("started" as const);
}

/**
 * Os eventos do calendário. As datas de cada entrega são as de
 * `deliveryDates` (docs/PRODUCTION.md): `etds` traz o ETD da produção por
 * pedido, que move o ETA e a chegada na Wellmix. O pedido filho não
 * gera eventos próprios: a entrega dele já está no pai (sem o pai à vista,
 * ele entra como um pedido sem programação). O pedido que veio do Sankhya
 * entra pela chegada na Wellmix (`sankhyaRefs.ETA_FINAL`). Cancelado fica
 * de fora.
 */
export function calendarEvents(
  orders: readonly CalendarOrder[],
  today: string,
  rules: DeliveryRules,
  etds: ReadonlyMap<string, string | null> = new Map(),
): CalendarEvent[] {
  const datesOf = (
    holder: CalendarOrder,
    index: number,
    actualEtd: string | null | undefined,
  ): Array<[CalendarKind, string]> => {
    const d = deliveryDates(holder, index, actualEtd, rules);
    return [
      ["delivery", d.dueAt],
      ["etd", d.etd],
      ["eta", d.eta],
      ["wellmix", addDays(d.eta, ETA_TO_WELLMIX_DAYS)],
    ];
  };
  const byId = new Map(orders.map((o) => [o.id, o]));
  const events: CalendarEvent[] = [];
  for (const order of orders) {
    if (order.status === "CANCELLED") continue;
    if (order.parentOrderId && byId.has(order.parentOrderId)) continue;
    const deliveries = order.importTerms?.deliveries ?? [];
    const rounds = order.purchaseRounds ?? [];
    const base = {
      orderNumber: order.number,
      supplierId: order.supplierId,
      source: "portal" as const,
    };
    if (rounds.length) {
      rounds.forEach((round, i) => {
        const child = round.orderId ? (byId.get(round.orderId) ?? null) : null;
        if (child?.status === "CANCELLED") return;
        const items = round.items.map((it) => ({
          productId: it.productId,
          quantity: it.quantity,
        }));
        const pieces = items.reduce((sum, it) => sum + it.quantity, 0);
        const dates = datesOf(order, i, child ? etds.get(child.id) : null);
        for (const [kind, date] of dates) {
          const state: CalendarState = child
            ? orderState(child, date, today)
            : closed(order)
              ? "done"
              : kind === "delivery" && date < today
                ? "late"
                : "planned";
          events.push({
            ...base,
            date,
            kind,
            orderId: child?.id ?? order.id,
            round: i + 1,
            rounds: rounds.length,
            pieces: items.length ? pieces : null,
            items,
            state,
          });
        }
      });
      continue;
    }
    const single = deliveries[0];
    const dates: Array<[CalendarKind, string | null]> = single
      ? datesOf(order, 0, etds.get(order.id))
      : [["wellmix", day(order.sankhyaRefs?.ETA_FINAL)]];
    for (const [kind, date] of dates) {
      if (!date) continue;
      events.push({
        ...base,
        source: single ? "portal" : "sankhya",
        date,
        kind,
        orderId: order.id,
        round: null,
        rounds: null,
        pieces: null,
        items: [],
        state: orderState(order, date, today),
      });
    }
  }
  const kindRank = (k: CalendarKind) => CALENDAR_KINDS.indexOf(k);
  return events.sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      kindRank(a.kind) - kindRank(b.kind) ||
      a.orderNumber - b.orderNumber ||
      (a.round ?? 0) - (b.round ?? 0),
  );
}

/** Mês do endereço (AAAA-MM); fora do formato, o mês de hoje. */
export function calendarMonth(value: unknown, today: string): string {
  return typeof value === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(value)
    ? value
    : today.slice(0, 7);
}

/** O mês antes ou depois (AAAA-MM). */
export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return d.toISOString().slice(0, 7);
}

/**
 * As semanas do mês, de domingo a sábado, com os dias do mês anterior e do
 * seguinte que completam a primeira e a última semana.
 */
export function monthWeeks(month: string): string[][] {
  const [y, m] = month.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1));
  const start = new Date(first);
  start.setUTCDate(1 - first.getUTCDay());
  const weeks: string[][] = [];
  const cursor = new Date(start);
  do {
    const week: string[] = [];
    for (let i = 0; i < 7; i++) {
      week.push(cursor.toISOString().slice(0, 10));
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
    weeks.push(week);
  } while (cursor.toISOString().slice(0, 7) === month);
  return weeks;
}

/** O filtro de datas do endereço (?k=): uma das três (ou a Wellmix) ou todas. */
export function calendarKindFilter(value: unknown): CalendarKind | "all" {
  return (CALENDAR_KINDS as readonly unknown[]).includes(value)
    ? (value as CalendarKind)
    : "all";
}

/**
 * Containers de uma entrega: a cubagem dos produtos (caixas master inteiras
 * × m³ por caixa) no maior container das Configurações, arredondado para
 * cima. Falta a caixa ou o m³ de um produto: nulo ("—"), nunca um número
 * enganoso.
 */
export function deliveryContainers(
  items: ReadonlyArray<{ productId: string; quantity: number }>,
  packing: ReadonlyMap<
    string,
    { masterBoxQty: number | null; cbm: number | null }
  >,
  capacityCbm: number | null,
): number | null {
  if (!items.length || !capacityCbm || capacityCbm <= 0) return null;
  let total = 0;
  for (const it of items) {
    const p = packing.get(it.productId);
    if (!p?.masterBoxQty || p.masterBoxQty <= 0 || !p.cbm || p.cbm <= 0)
      return null;
    total += Math.ceil(it.quantity / p.masterBoxQty) * p.cbm;
  }
  return Math.max(1, Math.ceil(total / capacityCbm - 1e-9));
}
