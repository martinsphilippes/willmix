import "server-only";

import { activityDaysOf, activityDueAt, plusDays } from "@/lib/activity-due";
import { activityDays } from "./activity-due";
import { assertCan } from "@/lib/auth/function-access";
import { destinationPortOf } from "@/lib/order-shipping";
import { orderCode } from "@/lib/order-kind";
import { assertWellmix, isWellmix } from "@/lib/auth/permissions";
import { ownsParty } from "@/lib/auth/profile-view";
import {
  getStore,
  type Document,
  type FreightBooking,
  type FreightBookingLine,
  type FreightBookingSheet,
  type FreightPackingRow,
  type OrderShipping,
  type Order,
  type User,
} from "@/lib/db";
import {
  bookingAnswerDueOf,
  bookingAnswerState,
  bookingPlan,
  candidateCartons,
  candidateCbm,
  candidateComplete,
  closesAlone,
  candidateGrossKg,
  couldJoinGroup,
  fullContainersOf,
  groupKeyOf,
  prospectsFor,
  suggestBooking,
  voyageProblem,
  type AdvanceCandidate,
  type BookingAnswerState,
  type BookingVoyage,
  type BookingCandidate,
  type ClosingCandidate,
  type BookingPlan,
  type BookingProspect,
} from "@/lib/freight-booking";
import type { Translate } from "@/i18n";
import { packingTotals } from "@/lib/freight-packing";
import { isOrderOpen } from "@/lib/order-status";
import {
  deliveryRulesOf,
  orderDates,
  type OrderDates,
} from "@/lib/delivery-dates";
import { addDaysIso, inspectionDueOf } from "@/lib/pre-production";
import type { StepEventData, StepEventKind } from "@/lib/step-events";
import { listedPort, parsePortList } from "@/lib/ports";
import { getSettings, milestoneDueDaysOf } from "@/lib/settings";
import { audit } from "./audit";
import { assertFilesMine } from "./file-owner";
import { familyIndex } from "./families";
import { notify, notifyWellmix } from "./notifications";
import { referenceContainer } from "./request-occupancy";
import { samplesToValidate } from "./sample-pickup";
import {
  recordStepEvent,
  stepEvents,
  type StepEventEntry,
} from "./step-events";

/*
 * Solicitação de Container (dono, 21/12/2026; docs/FREIGHT_BOOKING.md). As
 * regras puras estão em src/lib/freight-booking.ts; aqui, o banco:
 *
 * - a fila: os pedidos de compra com o marco Booking aberto que ainda não
 *   estão numa solicitação (nem com o booking já respondido);
 * - as oportunidades: os pedidos do mesmo grupo em pré-produção com a
 *   inspeção prevista em até 7 dias, ou com o sinal a pagar;
 * - o rascunho, o envio ao agente de carga (que só então vê o pedido no
 *   passo Booking), a resposta do booking para todos os pedidos e a
 *   validação da Wellmix;
 * - a amostra emergencial: uma solicitação aérea, enviada sozinha.
 */

export class FreightBookingError extends Error {
  constructor(public code: string) {
    super(code);
    this.name = "FreightBookingError";
  }
}

export const FREIGHT_BOOKING_PATH = "/app/production/booking-requests";
const COUNTER = "freight_booking_number";

const LIVE = ["draft", "sent"] as const;

async function safeList<T>(fn: () => Promise<T[]>): Promise<T[]> {
  try {
    return await fn();
  } catch (error) {
    const { isSchemaMissing } = await import("@/lib/db/errors");
    if (isSchemaMissing(error)) return [];
    throw error;
  }
}

/** Solicitações vivas (rascunho ou enviada). */
export async function liveBookings(): Promise<FreightBooking[]> {
  return safeList(() =>
    getStore().list("freight_bookings", {
      filter: { status: [...LIVE] },
    }),
  );
}

/**
 * Pedidos já liberados para o agente de carga no passo Booking: numa
 * solicitação enviada. A amostra emergencial vai direto (aéreo), depois de
 * validada no passo Amostra (dono, 24/12/2026).
 */
export async function bookingReleasedIds(
  orders: readonly Pick<
    Order,
    "id" | "sampleUrgent" | "sampleOrder" | "flow" | "splitOfOrderId"
  >[],
): Promise<Set<string>> {
  const urgent = orders.filter((o) => o.sampleUrgent);
  const early = await samplesToValidate(urgent);
  const out = new Set(urgent.map((o) => o.id).filter((id) => !early.has(id)));
  if (orders.length === out.size) return out;
  const sent = await safeList(() =>
    getStore().list("freight_bookings", { filter: { status: "sent" } }),
  );
  const wanted = new Set(
    orders.map((o) => o.id).filter((id) => !early.has(id)),
  );
  for (const b of sent)
    for (const id of b.orderIds ?? []) if (wanted.has(id)) out.add(id);
  return out;
}

/** O pedido segue a Solicitação de Container (pedido de compra que embarca). */
export const followsFreightBooking = (
  order: Pick<Order, "flow" | "purchaseRounds" | "id">,
) =>
  order.flow === "supplier_request" &&
  !order.purchaseRounds?.length &&
  !order.id.startsWith("snk-");

/**
 * Pedidos que esperam a solicitação ser enviada: o booking deles está na
 * Solicitação de Container, e não no Booking (dono, 23/12/2026).
 */
export async function bookingHeldIds(
  orders: readonly Order[],
): Promise<Set<string>> {
  const watched = orders.filter(followsFreightBooking);
  if (!watched.length) return new Set();
  const released = await bookingReleasedIds(watched);
  return new Set(watched.map((o) => o.id).filter((id) => !released.has(id)));
}

/** A tela de montar de uma combinação só (dono, 24/12/2026). */
export const bookingGroupHref = (key: string) =>
  `${FREIGHT_BOOKING_PATH}?group=${encodeURIComponent(key)}`;

/**
 * Onde a Solicitação de Container mostra o pedido: a solicitação dele ou a
 * fila. O parceiro só vê a enviada; antes dela, a lista dele.
 */
export async function bookingSelectionHref(
  user: User,
  order: Pick<Order, "id" | "number">,
): Promise<string> {
  const booking = (await liveBookings()).find((b) =>
    (b.orderIds ?? []).includes(order.id),
  );
  if (!isWellmix(user))
    return booking && canSeeBooking(user, booking)
      ? `${FREIGHT_BOOKING_PATH}/${booking.id}`
      : FREIGHT_BOOKING_PATH;
  return booking
    ? `${FREIGHT_BOOKING_PATH}/${booking.id}`
    : `${FREIGHT_BOOKING_PATH}?q=${order.number}`;
}

/* ------------------------------------------------------------------------ */
/* Fila e oportunidades                                                      */
/* ------------------------------------------------------------------------ */

export interface PoolCandidate extends ClosingCandidate {
  cbm: number;
  cartons: number;
  complete: boolean;
  sampleOrder: boolean;
  /** Parte inspecionada: o pedido de onde ela saiu. */
  splitOfOrderId: string | null;
}

export interface BookingGroup {
  key: string;
  supplierId: string | null;
  supplierName: string | null;
  loadingAddress: string | null;
  destinationPort: string | null;
  family: string | null;
  candidates: PoolCandidate[];
  totalCbm: number;
  /** Containers cheios que a fila do grupo daria (até 5). */
  possible: number;
  suggestion: { orderIds: string[]; plan: BookingPlan } | null;
  prospects: Array<
    BookingProspect & { cbmWith: number; containersWith: number }
  >;
  /** Containers cheios com as oportunidades somadas. */
  possibleWithProspects: number;
  /** Os pedidos do grupo que ainda vão passar pela inspeção. */
  upcoming: AdvanceCandidate[];
}

export interface BookingPool {
  container: {
    code: string;
    capacityCbm: number;
    maxWeightKg?: number | null;
  } | null;
  groups: BookingGroup[];
  /** Pedidos da fila sem caixa ou CBM em algum produto. */
  incomplete: number;
}

interface OrderFacts {
  originPort: string | null;
  loadingAddress: string | null;
  destinationPort: string | null;
  family: string | null;
  incoterm: string | null;
  /** ETD e ETA combinados na entrega (dias ISO). */
  /** As datas do pedido, dado o ETD da produção (docs/PRODUCTION.md). */
  datesWith: (trackEtd: string | null) => OrderDates;
  valueUsd: number | null;
  shipping: OrderShipping | null;
  lines: BookingCandidate["lines"];
}

/** Valor dos itens em USD, pelo câmbio do dia; nulo sem preço ou câmbio. */
export function usdOf(
  value: number | null,
  currency: string | null,
  rates: Readonly<Record<string, number>>,
): number | null {
  if (value === null || !currency) return null;
  if (currency === "USD") return value;
  // As cotações são em BRL por unidade da moeda.
  const from = currency === "BRL" ? 1 : rates[currency];
  return from && rates.USD ? (value * from) / rates.USD : null;
}

/** Local, portos, Família, datas, valor e as caixas de cada pedido. */
async function orderFacts(orders: readonly Order[]) {
  const store = getStore();
  const { getFxRates } = await import("./fx");
  const needsFx = orders.some((o) => (o.fobCurrency ?? "USD") !== "USD");
  const rates = needsFx
    ? ((await getFxRates().catch(() => null))?.rates ?? {})
    : {};
  const settings = await getSettings();
  const dateRules = deliveryRulesOf(settings);
  const ids = orders.map((o) => o.id);
  const parentIds = [
    ...new Set(
      orders.filter((o) => o.parentOrderId).map((o) => o.parentOrderId!),
    ),
  ];
  const [items, parents, shippings] = await Promise.all([
    ids.length
      ? store.list("order_items", { filter: { orderId: ids } })
      : Promise.resolve([]),
    parentIds.length
      ? store.list("orders", { filter: { id: parentIds } })
      : Promise.resolve([] as Order[]),
    // Dados do pedido para o booking que o Supplier informou na Inspeção
    // (docs/INSPECTION_SHEET.md, seção 11): o porto de origem e as caixas
    // de cada produto valem por cima do pedido de importação e da conta.
    ids.length
      ? safeList(() =>
          store.list("order_shipping", { filter: { orderId: ids } }),
        )
      : Promise.resolve([]),
  ]);
  const shippingOf = new Map(shippings.map((x) => [x.orderId, x]));
  const productIds = [
    ...new Set(items.map((i) => i.productId).filter((x): x is string => !!x)),
  ];
  const products = productIds.length
    ? await store.list("products", { filter: { id: productIds } })
    : [];
  const lineIds = [
    ...new Set(
      [...orders.map((o) => o.lineId), ...products.map((p) => p.lineId)].filter(
        (x): x is string => !!x,
      ),
    ),
  ];
  const lines = lineIds.length
    ? await store.list("product_lines", { filter: { id: lineIds } })
    : [];
  const registry = await familyIndex();
  const categoryOfLine = new Map(
    lines.map((l) => [l.id, l.familyCode ?? null]),
  );
  const productOf = new Map(products.map((p) => [p.id, p]));
  const parentOf = new Map(parents.map((p) => [p.id, p]));
  // O mesmo porto em duas grafias ("SANTOS" e o nome da lista) junta a carga.
  const destinationList = parsePortList(settings.destinationPorts);
  const originList = parsePortList(settings.originPorts);
  const out = new Map<string, OrderFacts>();
  for (const order of orders) {
    const mine = items
      .filter((i) => i.orderId === order.id)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    const terms =
      order.importTerms ??
      (order.parentOrderId
        ? (parentOf.get(order.parentOrderId)?.importTerms ?? null)
        : null);
    const firstProduct = mine
      .map((i) => (i.productId ? productOf.get(i.productId) : undefined))
      .find((p) => !!p);
    // A Família sai da Categoria do grupo do produto (docs/PARTNER_FAMILIES.md).
    const categoryCode =
      (order.lineId ? categoryOfLine.get(order.lineId) : null) ??
      (firstProduct?.lineId ? categoryOfLine.get(firstProduct.lineId) : null) ??
      null;
    const shipping = shippingOf.get(order.id) ?? null;
    const priced = mine.length > 0 && mine.every((i) => i.unitPrice !== null);
    const value =
      order.fobTotal ??
      (priced ? mine.reduce((a, i) => a + i.unitPrice! * i.quantity, 0) : null);
    // Só o que a Inspeção aprovou vale como peso da carga.
    const grossTotal = shipping?.totals?.grossKg ?? null;
    out.set(order.id, {
      loadingAddress: shipping?.address?.trim() || null,
      destinationPort: listedPort(
        destinationPortOf(order, shipping),
        destinationList,
      ),
      family: registry.familyOf(categoryCode),
      incoterm: order.incoterm ?? terms?.incoterm ?? null,
      datesWith: (trackEtd) =>
        orderDates(
          order,
          order.parentOrderId ? parentOf.get(order.parentOrderId) : null,
          trackEtd,
          dateRules,
        ),
      valueUsd: usdOf(value, order.fobCurrency ?? null, rates as never),
      shipping,
      originPort: listedPort(
        shipping?.originPort?.trim() ||
          (terms as { portCode?: string } | null)?.portCode?.trim() ||
          null,
        originList,
      ),
      // Com os totais da Inspeção (as caixas informadas pelo Supplier e a
      // caixa master medida e aprovada), o pedido entra por eles: uma linha
      // com todas as caixas e a caixa média.
      lines:
        shipping?.totals?.cartons && shipping.totals.cbm
          ? [
              {
                itemId: `${order.id}:shipping`,
                name: mine.map((i) => i.name).join(", "),
                cartons: shipping.totals.cartons,
                cbmPerCarton: shipping.totals.cbm / shipping.totals.cartons,
                grossKgPerCarton: grossTotal
                  ? grossTotal / shipping.totals.cartons
                  : null,
              },
            ]
          : mine.map((item) => {
              const product = item.productId
                ? productOf.get(item.productId)
                : null;
              const perBox =
                item.variant?.masterBoxQty ?? product?.masterBoxQty;
              const cbmPerCarton = item.variant?.cbm ?? product?.cbm ?? null;
              const informed = shipping?.cartons?.[item.id];
              const grossUnit =
                item.variant?.grossWeightKg ?? product?.grossWeightKg ?? null;
              return {
                itemId: item.id,
                name: item.name,
                cartons:
                  typeof informed === "number" && informed > 0
                    ? informed
                    : perBox && perBox > 0
                      ? Math.ceil(item.quantity / perBox - 1e-9)
                      : null,
                cbmPerCarton:
                  cbmPerCarton && cbmPerCarton > 0 ? cbmPerCarton : null,
                grossKgPerCarton:
                  grossUnit && perBox && grossUnit > 0 && perBox > 0
                    ? grossUnit * perBox
                    : null,
              };
            }),
    });
  }
  return out;
}

function poolCandidate(
  order: Order,
  f: OrderFacts,
  trackEtd: string | null,
  inspectedAt: string | null,
): PoolCandidate {
  const { etd, dueAt } = f.datesWith(trackEtd ?? order.sampleEtd ?? null);
  const c: BookingCandidate = {
    orderId: order.id,
    orderNumber: order.number,
    orderCode: orderCode(order),
    supplierId: order.supplierId ?? null,
    loadingAddress: f.loadingAddress,
    destinationPort: f.destinationPort,
    family: f.family,
    originPort: f.originPort,
    readyAt: etd,
    inspectedAt,
    lines: f.lines,
  };
  return {
    ...c,
    cbm: candidateCbm(c),
    cartons: candidateCartons(c),
    complete: candidateComplete(c),
    etd,
    dueAt,
    valueUsd: f.valueUsd,
    sampleOrder: !!order.sampleOrder,
    splitOfOrderId: order.splitOfOrderId ?? null,
  };
}

async function activeMilestoneOrders(keys: string[]) {
  const rows = await safeList(() =>
    getStore().list("order_milestones", {
      filter: { key: keys, status: "active" },
    }),
  );
  return rows.filter((r) => !r.held);
}

async function liveOrders(ids: string[]): Promise<Order[]> {
  if (!ids.length) return [];
  const orders = await getStore().list("orders", { filter: { id: ids } });
  return orders.filter(
    (o) => !o.held && isOrderOpen(o.status) && followsFreightBooking(o),
  );
}

/** A fila do Booking: os pedidos prontos, por grupo, com as oportunidades. */
export async function bookingPool(
  user: User,
  now = new Date(),
): Promise<BookingPool> {
  assertWellmix(user);
  return buildPool(now);
}

export async function buildPool(now: Date): Promise<BookingPool> {
  const store = getStore();
  const settings = await getSettings();
  const container = referenceContainer([], settings.containerTypes);
  const [bookingRows, prospectRows, live] = await Promise.all([
    activeMilestoneOrders(["booking"]),
    activeMilestoneOrders(["pre-production", "inspection", "down-payment"]),
    liveBookings(),
  ]);
  const taken = new Set(live.flatMap((b) => b.orderIds ?? []));
  const readyIds = [...new Set(bookingRows.map((r) => r.orderId))].filter(
    (id) => !taken.has(id),
  );
  const open = (await liveOrders(readyIds)).filter((o) => !o.sampleUrgent);
  // A amostra só entra depois de validada (dono, 24/12/2026).
  const early = await samplesToValidate(open);
  const ready = open.filter((o) => !early.has(o.id));
  // O booking já respondido (antes da solicitação) fica de fora.
  const answered = new Set(
    (ready.length
      ? await safeList(() =>
          store.list("import_steps", {
            filter: { orderId: ready.map((o) => o.id), key: "booking" },
          }),
        )
      : []
    ).map((s) => s.orderId),
  );
  const queue = ready.filter((o) => !answered.has(o.id));
  const readySet = new Set(queue.map((o) => o.id));
  const prospectIds = [...new Set(prospectRows.map((r) => r.orderId))].filter(
    (id) => !readySet.has(id) && !taken.has(id),
  );
  const prospectOrders = (await liveOrders(prospectIds)).filter(
    (o) => !o.sampleUrgent,
  );
  const all = [...queue, ...prospectOrders];
  const allIds = all.map((o) => o.id);
  const [facts, inspections, tracks] = await Promise.all([
    orderFacts(all),
    allIds.length
      ? safeList(() =>
          store.list("order_milestones", {
            filter: { orderId: allIds, key: "inspection" },
          }),
        )
      : Promise.resolve([]),
    allIds.length
      ? safeList(() =>
          store.list("production_tracks", { filter: { orderId: allIds } }),
        )
      : Promise.resolve([]),
  ]);
  const inspectedOf = new Map(
    inspections
      .filter((m) => m.status === "done")
      .map((m) => [m.orderId, m.completedAt]),
  );
  const trackOf = new Map(tracks.map((t) => [t.orderId, t]));
  const candidates: PoolCandidate[] = queue.map((order) =>
    poolCandidate(
      order,
      facts.get(order.id)!,
      trackOf.get(order.id)?.etd ?? null,
      inspectedOf.get(order.id) ??
        (order.splitOfOrderId ? order.createdAt : null),
    ),
  );
  const stageOf = new Map<string, BookingProspect["stage"]>();
  for (const r of prospectRows)
    if (r.key === "down-payment") {
      if (!stageOf.has(r.orderId)) stageOf.set(r.orderId, "down_payment");
    } else stageOf.set(r.orderId, "pre_production");
  const days = await activityDays();
  const prospects: BookingProspect[] = prospectOrders.map((order) => {
    const f = facts.get(order.id)!;
    const track = trackOf.get(order.id);
    const stage = stageOf.get(order.id) ?? "pre_production";
    return {
      orderId: order.id,
      orderNumber: order.number,
      supplierId: order.supplierId ?? null,
      loadingAddress: f.loadingAddress,
      destinationPort: f.destinationPort,
      family: f.family,
      cbm: candidateCbm({ lines: f.lines }),
      expectedAt:
        stage === "down_payment"
          ? null
          : (track?.inspectionScheduledAt ??
            inspectionDueOf(
              track?.productionStartAt ?? null,
              days.inspection_due,
            )),
      stage,
    };
  });
  // Para o adiantamento: só quem já produz (o sinal a pagar depende da
  // Wellmix) e nunca a amostra.
  const upcoming: AdvanceCandidate[] = prospectOrders
    .filter((o) => stageOf.get(o.id) === "pre_production" && !o.sampleOrder)
    .map((o) =>
      poolCandidate(o, facts.get(o.id)!, trackOf.get(o.id)?.etd ?? null, null),
    );
  // Nomes do Supplier.
  const supplierIds = [
    ...new Set(
      candidates.map((c) => c.supplierId).filter((x): x is string => !!x),
    ),
  ];
  const suppliers = supplierIds.length
    ? await store.list("parties", { filter: { id: supplierIds } })
    : [];
  const byKey = new Map<string, PoolCandidate[]>();
  for (const c of candidates) {
    const k = groupKeyOf(c);
    byKey.set(k, [...(byKey.get(k) ?? []), c]);
  }
  const cap = container?.capacityCbm ?? 0;
  const groups: BookingGroup[] = [...byKey.entries()].map(([key, list]) => {
    const first = list[0];
    const sorted = [...list].sort(
      (a, b) =>
        (a.readyAt ?? "9999").localeCompare(b.readyAt ?? "9999") ||
        a.orderNumber - b.orderNumber,
    );
    const totalCbm = sorted.reduce((a, c) => a + (c.complete ? c.cbm : 0), 0);
    const near = prospectsFor(first, prospects, now);
    let running = totalCbm;
    return {
      key,
      supplierId: first.supplierId,
      supplierName:
        suppliers.find((s) => s.id === first.supplierId)?.name ?? null,
      loadingAddress: first.loadingAddress,
      destinationPort: first.destinationPort,
      family: first.family,
      candidates: sorted,
      totalCbm: Math.round(totalCbm * 1000) / 1000,
      possible: fullContainersOf(totalCbm, cap),
      suggestion: cap
        ? suggestBooking(sorted, cap, container?.maxWeightKg ?? null)
        : null,
      prospects: near.map((p) => {
        running += p.cbm;
        return {
          ...p,
          cbmWith: Math.round(running * 1000) / 1000,
          containersWith: fullContainersOf(running, cap),
        };
      }),
      possibleWithProspects: fullContainersOf(running, cap),
      upcoming: upcoming.filter((p) => couldJoinGroup(first, p)),
    };
  });
  groups.sort(
    (a, b) =>
      b.possible - a.possible ||
      b.totalCbm - a.totalCbm ||
      a.key.localeCompare(b.key),
  );
  return {
    container,
    groups,
    incomplete: candidates.filter((c) => !c.complete).length,
  };
}

/* ------------------------------------------------------------------------ */
/* Pendência "Montar a Solicitação de Container", pronta                      */
/* ------------------------------------------------------------------------ */

/*
 * A pendência da Wellmix (dono, 21/12/2026; docs/FREIGHT_BOOKING.md): um
 * grupo da fila que já fecha containers cheios. As Pendências leem só o
 * resumo pronto (`kpi_snapshots`, docs/RESUMOS.md), refeito com as levas de
 * gravação dos resumos e na reconstrução de toda noite.
 */
export const FREIGHT_BOOKING_TASKS_KEY = "freight-booking-tasks";
const FREIGHT_BOOKING_TASKS_VERSION = 6;

export interface FreightBookingTaskDraft {
  /** Rascunho do fechamento automático à espera do agente de carga. */
  draft?: number;
  /** O agente disse que não consegue reservar. */
  declined?: boolean;
  values: {
    n?: number;
    supplier: string;
    port: string;
    /** A Família (`families.code`); as Pendências mostram o nome. */
    family: string;
    orders: number;
    containers: number;
  };
  link: string;
  sinceAt: string | null;
}

interface FreightBookingTasksSnapshot {
  version: number;
  computedAt: string;
  drafts: FreightBookingTaskDraft[];
}

/**
 * O que ainda pede a Wellmix (dono, 22/12/2026): o grupo cheio que o portal
 * não fecha sozinho (sem peso, sem algum dado do grupo ou que só fecha
 * dividindo uma inspeção) e a
 * solicitação fechada que ficou sem agente de carga.
 */
async function draftsOf(pool: BookingPool): Promise<FreightBookingTaskDraft[]> {
  const waiting = (
    await safeList(() =>
      getStore().list("freight_bookings", { filter: { status: "draft" } }),
    )
  ).filter((b) => b.autoReason || b.declinedAt);
  const names = waiting.length
    ? await getStore().list("parties", {
        filter: {
          id: waiting.map((b) => b.supplierId).filter((x): x is string => !!x),
        },
      })
    : [];
  const cap = pool.container?.capacityCbm ?? 0;
  const kg = pool.container?.maxWeightKg ?? null;
  const agentless = waiting.map((b) => ({
    draft: b.number,
    declined: !!b.declinedAt,
    values: {
      n: b.number,
      supplier: names.find((p) => p.id === b.supplierId)?.name ?? "—",
      port: b.destinationPort ?? "—",
      family: b.category ?? "",
      orders: b.orderIds.length,
      containers: b.containers ?? 0,
    },
    link: `${FREIGHT_BOOKING_PATH}/${b.id}`,
    sinceAt: b.declinedAt ?? b.createdAt,
  }));
  const manual = pool.groups
    .filter(
      (g) =>
        // Também o grupo em que só dividindo uma inspeção se fecha container.
        g.possible > 0 &&
        g.candidates.some((c) => !c.sampleOrder) &&
        !suggestBooking(
          g.candidates.filter((c) => closesAlone(c)),
          cap,
          kg,
        ),
    )
    .map((g) => {
      const since = g.candidates
        .map((c) => c.inspectedAt ?? c.readyAt)
        .filter((x): x is string => !!x)
        .sort()[0];
      return {
        values: {
          supplier: g.supplierName ?? "—",
          port: g.destinationPort ?? "—",
          family: g.family ?? "",
          orders: g.candidates.length,
          containers: g.possible,
        },
        link: bookingGroupHref(g.key),
        sinceAt: since ?? null,
      };
    });
  return [...agentless, ...manual];
}

/** Refaz e grava a pendência pronta. */
export async function rebuildFreightBookingTasks(
  now = new Date(),
): Promise<FreightBookingTaskDraft[]> {
  const drafts = await draftsOf(await buildPool(now));
  const data: FreightBookingTasksSnapshot = {
    version: FREIGHT_BOOKING_TASKS_VERSION,
    computedAt: now.toISOString(),
    drafts,
  };
  const store = getStore();
  const row = {
    id: FREIGHT_BOOKING_TASKS_KEY,
    key: FREIGHT_BOOKING_TASKS_KEY,
    version: FREIGHT_BOOKING_TASKS_VERSION,
    data,
    validUntil: null,
    computedAt: data.computedAt,
  };
  try {
    if (store.upsertMany) await store.upsertMany("kpi_snapshots", [row]);
    else {
      const { id, ...rest } = row;
      if (await store.get("kpi_snapshots", id))
        await store.update("kpi_snapshots", id, rest);
      else await store.create("kpi_snapshots", row);
    }
  } catch {
    // Sem gravar (visão por perfil, tabela ausente): vale a conta da hora.
  }
  return drafts;
}

/**
 * A pendência para as Pendências: o resumo pronto; sem os resumos em uso,
 * a conta na hora (o caminho antigo das outras pendências).
 */
export async function readFreightBookingTasks(
  now = new Date(),
): Promise<FreightBookingTaskDraft[]> {
  const { summariesReady } = await import("./order-summary");
  if (!(await summariesReady())) return await draftsOf(await buildPool(now));
  const { flushSummaryChanges } = await import("@/lib/db/summary-dirty");
  await flushSummaryChanges();
  const row = await getStore()
    .get("kpi_snapshots", FREIGHT_BOOKING_TASKS_KEY)
    .catch(() => null);
  const data = row?.data as FreightBookingTasksSnapshot | undefined;
  if (data && data.version === FREIGHT_BOOKING_TASKS_VERSION)
    return data.drafts;
  return rebuildFreightBookingTasks(now);
}

/* ------------------------------------------------------------------------ */
/* Rascunho, envio e resposta                                                */
/* ------------------------------------------------------------------------ */

/** Os portos de origem dos escolhidos (quase sempre um só). */
const portsOf = (list: readonly PoolCandidate[]) =>
  [...new Set(list.map((c) => c.originPort).filter((p): p is string => !!p))]
    .join(" / ")
    .slice(0, 120) || null;

/** O ETD mais tarde entre os pedidos (dono, 22/12/2026). */
const latestEtd = (list: readonly PoolCandidate[]) =>
  list
    .map((c) => c.readyAt?.slice(0, 10))
    .filter((d): d is string => !!d)
    .sort()
    .at(-1) ?? null;

/**
 * Data estimada de prontidão = ETD + X dias, das Configurações (dono,
 * 28/12/2026: 2 dias).
 */
export async function readyDateOf(etd: string | null): Promise<string | null> {
  return etd
    ? addDaysIso(
        etd.slice(0, 10),
        (await getSettings()).freightReadyDays,
      ).slice(0, 10)
    : null;
}

/** O histórico da solicitação na coluna da direita (dono, 28/12/2026). */
const history = (
  user: User | null,
  booking: Pick<FreightBooking, "id" | "number">,
  kind: StepEventKind,
  data: Partial<StepEventData> = {},
) =>
  recordStepEvent(
    user,
    booking.id,
    { step: "production/booking", kind, subject: "booking", ...data },
    `Solicitação de Container #${booking.number}: ${kind}`,
  );

/**
 * Os eventos da solicitação para quem vê. A montagem e a recusa de outro
 * agente são da Wellmix. A de antes do histórico mostra o que ela guarda: a
 * criação, o envio e o cancelamento.
 */
export async function bookingHistory(
  user: User,
  booking: FreightBooking,
): Promise<StepEventEntry[]> {
  const events = await stepEvents(booking.id).catch((error: unknown) => {
    console.error("bookingHistory", booking.id, error);
    return [];
  });
  const stored = (
    [
      ["open", booking.createdAt, booking.createdByUserId],
      ["send", booking.sentAt, booking.sentByUserId],
      ["cancel", booking.cancelledAt, booking.cancelledByUserId],
    ] as const
  ).filter(([kind, at]) => at && !events.some((e) => e.kind === kind));
  const ids = stored.flatMap(([, , id]) => (id ? [id] : []));
  const users = ids.length
    ? await getStore().list("users", { filter: { id: ids } })
    : [];
  const all = [
    ...stored.map(([kind, at, by]): StepEventEntry => {
      const actor = users.find((u) => u.id === by);
      return {
        id: `${booking.id}:${kind}`,
        at: at!,
        actor: actor ? { name: actor.name, role: actor.role } : null,
        round: 0,
        documents: [],
        step: "production/booking",
        kind,
        subject: "booking",
      };
    }),
    ...events,
  ];
  return isWellmix(user)
    ? all
    : all.filter((e) => !["open", "change", "decline"].includes(e.kind));
}

function linesOf(candidates: readonly PoolCandidate[]): FreightBookingLine[] {
  return candidates.flatMap((c) =>
    c.lines.map((l) => ({
      orderId: c.orderId,
      orderNumber: c.orderNumber,
      ...(c.orderCode ? { orderCode: c.orderCode } : {}),
      itemId: l.itemId,
      name: l.name,
      cartons: l.cartons,
      cbm:
        l.cartons && l.cbmPerCarton
          ? Math.round(l.cartons * l.cbmPerCarton * 10_000) / 10_000
          : null,
    })),
  );
}

/**
 * A ficha "Booking Request" (dono, 22/12/2026): o que o agente de carga
 * recebe, uma por solicitação. O preço de compra nunca entra; o valor da
 * invoice sai do packing list (Preço/kg × peso líquido).
 */
async function sheetOf(
  booking: FreightBooking,
  packing: readonly FreightPackingRow[],
): Promise<FreightBookingSheet> {
  const store = getStore();
  const ids = booking.orderIds;
  const orders = ids.length
    ? await store.list("orders", { filter: { id: ids } })
    : [];
  const [facts, items, milestones, supplier] = await Promise.all([
    orderFacts(orders),
    ids.length
      ? store.list("order_items", { filter: { orderId: ids } })
      : Promise.resolve([]),
    ids.length
      ? safeList(() =>
          store.list("order_milestones", {
            filter: { orderId: ids, key: "inspection" },
          }),
        )
      : Promise.resolve([]),
    booking.supplierId ? store.get("parties", booking.supplierId) : null,
  ]);
  const all = orders.map((o) => facts.get(o.id)!);
  const contact = all.find((f) => f.shipping?.contactName)?.shipping ?? null;
  const incoterm = all.find((f) => f.incoterm)?.incoterm ?? null;
  const weights = all.map((f) => candidateGrossKg({ lines: f.lines }));
  const grossKg =
    weights.length && weights.every((w) => w !== null)
      ? weights.reduce<number>((a, w) => a + w!, 0)
      : packingTotals(packing).grossKg;
  const names = [...new Set(items.map((i) => i.name.trim()).filter(Boolean))];
  return {
    orderNumbers: orders
      .toSorted(
        (a, b) =>
          a.number - b.number ||
          (a.inspectionPart ?? 0) - (b.inspectionPart ?? 0),
      )
      .map((o) => (o.inspectionPart ? orderCode(o) : o.number)),
    supplierName: supplier?.name ?? null,
    loadingAddress: booking.loadingAddress ?? null,
    contactName: contact?.contactName ?? supplier?.contactName ?? null,
    contactEmail: contact
      ? (contact.contactEmail ?? null)
      : (supplier?.email ?? null),
    contactPhone: contact
      ? (contact.contactPhone ?? null)
      : (supplier?.phone ?? null),
    incoterm,
    namedPlace:
      incoterm === "EXW"
        ? (booking.loadingAddress ?? null)
        : (booking.originPort ?? null),
    cargoReadyAt: booking.cargoReadyAt ?? null,
    containers: booking.containers,
    containerCode: booking.containerCode,
    commodity: names.join(", ").slice(0, 400) || null,
    grossKg,
    grossPerContainerKg:
      grossKg !== null && booking.containers
        ? grossKg / booking.containers
        : null,
    totalCbm: booking.totalCbm,
    originPort: booking.originPort,
    destinationPort: booking.destinationPort ?? null,
    // A inspeção parcial nasce aprovada; o marco é do pedido dela.
    inspected:
      orders.length > 0 &&
      milestones.every((m) => m.status === "done") &&
      orders.every(
        (o) => o.splitOfOrderId || milestones.some((m) => m.orderId === o.id),
      ),
    // Só o cadastro diz (dono, 24/12/2026): produto com pilha ou bateria.
    dangerousGoods: packing.length ? packing.some((r) => r.battery) : null,
  };
}

/**
 * Grava a solicitação marítima (rascunho) com os pedidos escolhidos: todos
 * da fila, do mesmo grupo, de 1 a 5 containers a 98% ou mais.
 */
export async function saveSeaBooking(
  /** Nulo: o portal, no fechamento automático. */
  user: User | null,
  input: {
    id?: string | null;
    orderIds: string[];
    logisticsId: string | null;
    notes: string | null;
    /** Fechamento automático: a regra e o ETD da solicitação. */
    autoReason?: string | null;
    etd?: string | null;
  },
): Promise<FreightBooking> {
  if (user) assertCan(user, "freightBooking.manage");
  const store = getStore();
  const current = input.id
    ? await store.get("freight_bookings", input.id)
    : null;
  if (input.id && (!current || current.status !== "draft"))
    throw new FreightBookingError("freight_booking_not_draft");
  const pool = await buildPool(new Date());
  if (!pool.container)
    throw new FreightBookingError("freight_booking_no_container");
  // Os pedidos do próprio rascunho voltam a valer como fila.
  const own = new Set(current?.orderIds ?? []);
  const available = new Map(
    pool.groups.flatMap((g) => g.candidates).map((c) => [c.orderId, c]),
  );
  let ownCandidates: PoolCandidate[] = [];
  if (own.size) {
    // O que já está no rascunho não está na fila: refaz os fatos dele.
    ownCandidates = await candidatesOf([...own]);
    for (const c of ownCandidates) available.set(c.orderId, c);
  }
  const picked = [...new Set(input.orderIds)].map((id) => {
    const c = available.get(id);
    if (!c) throw new FreightBookingError("freight_booking_order_unavailable");
    return c;
  });
  const plan = bookingPlan(
    picked,
    pool.container.capacityCbm,
    pool.container.maxWeightKg ?? null,
  );
  if (!plan.ok)
    throw new FreightBookingError(`freight_booking_${plan.problems[0]}`);
  if (input.logisticsId) {
    const party = await store.get("parties", input.logisticsId);
    if (!party || party.type !== "logistics")
      throw new FreightBookingError("freight_booking_agent_invalid");
  }
  const first = picked[0];
  const data = {
    mode: "sea" as const,
    status: "draft" as const,
    supplierId: first.supplierId,
    originPort: portsOf(picked),
    loadingAddress: first.loadingAddress,
    destinationPort: first.destinationPort,
    category: first.family,
    cargoReadyAt: await readyDateOf(input.etd ?? latestEtd(picked)),
    autoReason: input.autoReason ?? null,
    logisticsId: input.logisticsId,
    containerCode: pool.container.code,
    containers: plan.containers,
    totalCbm: plan.totalCbm,
    orderIds: picked.map((c) => c.orderId),
    lines: linesOf(picked),
    shares: plan.shares,
    notes: input.notes?.trim() || null,
  };
  const saved = current
    ? await store.update("freight_bookings", current.id, data)
    : await store.create("freight_bookings", {
        ...data,
        number: await store.nextNumber(COUNTER),
        createdByUserId: user?.id ?? null,
        sentAt: null,
        sentByUserId: null,
        cancelledAt: null,
        cancelledByUserId: null,
      });
  await audit(
    user,
    "freight_booking.saved",
    "freight_booking",
    saved.id,
    `Solicitação de Container #${saved.number}: ${plan.containers} container(s), ${picked.length} pedido(s)`,
  );
  await history(user, saved, current ? "change" : "open", {
    note: `${plan.containers} × ${pool.container.code} · ${picked.map((c) => `#${c.orderCode ?? c.orderNumber}`).join(", ")}`,
  });
  return saved;
}

/** Os fatos de pedidos fora da fila (os do próprio rascunho). */
async function candidatesOf(ids: string[]): Promise<PoolCandidate[]> {
  const orders = await liveOrders(ids);
  const facts = await orderFacts(orders);
  const tracks = ids.length
    ? await safeList(() =>
        getStore().list("production_tracks", { filter: { orderId: ids } }),
      )
    : [];
  return orders.map((order) =>
    poolCandidate(
      order,
      facts.get(order.id)!,
      tracks.find((t) => t.orderId === order.id)?.etd ?? null,
      null,
    ),
  );
}

/** Põe o agente de carga nos pedidos da solicitação. */
async function assignAgent(orderIds: readonly string[], logisticsId: string) {
  const store = getStore();
  for (const id of orderIds) {
    const order = await store.get("orders", id);
    if (order && order.logisticsId !== logisticsId)
      await store.update("orders", id, { logisticsId });
  }
}

async function notifyAgent(booking: FreightBooking) {
  if (!booking.logisticsId) return;
  await notify(
    { role: "logistics", partyId: booking.logisticsId },
    {
      link: `${FREIGHT_BOOKING_PATH}/${booking.id}`,
      kind: "action",
      text: (t) => ({
        subject: t("freightBooking.notify.sent.subject", {
          n: String(booking.number),
        }),
        body: t(
          booking.mode === "air"
            ? "freightBooking.notify.sent.bodyAir"
            : "freightBooking.notify.sent.body",
          {
            containers: String(booking.containers ?? 0),
            orders: String(booking.orderIds.length),
          },
        ),
      }),
    },
  );
}

/**
 * O Supplier fica ciente (dono, 24/12/2026): a solicitação enviada e o
 * booking confirmado, com os documentos. Só para acompanhar.
 */
async function notifySupplier(
  booking: FreightBooking,
  event: "sent" | "answered",
  value = "",
) {
  if (!booking.supplierId) return;
  await notify(
    { role: "supplier", partyId: booking.supplierId },
    {
      link: `${FREIGHT_BOOKING_PATH}/${booking.id}`,
      kind: "info",
      text: (t) => ({
        subject: t(`freightBooking.notify.supplier.${event}.subject`, {
          n: String(booking.number),
        }),
        body: t(`freightBooking.notify.supplier.${event}.body`, {
          orders: String(booking.orderIds.length),
          value,
        }),
      }),
    },
  );
}

/** O prazo da resposta conta de agora (envio, reenvio ou resposta recusada). */
const freshAnswer = (logisticsId: string | null, days: number) => ({
  answerDueAt: logisticsId
    ? new Date(Date.now() + days * 86_400_000).toISOString()
    : null,
  overdueNotifiedAt: null,
});

/** Envia ao agente de carga: os pedidos aparecem no passo Booking dele. */
export async function sendBooking(
  /** Nulo: o portal, no fechamento automático. */
  user: User | null,
  id: string,
): Promise<FreightBooking> {
  if (user) assertCan(user, "freightBooking.manage");
  const store = getStore();
  const booking = await store.get("freight_bookings", id);
  if (!booking || booking.status !== "draft")
    throw new FreightBookingError("freight_booking_not_draft");
  // Sem agente de carga escolhido, a Wellmix faz o booking ela mesma
  // (como no passo Booking sem agente no pedido): a solicitação segue
  // enviada, e o booking é respondido nela.
  // Confere de novo a ocupação com as caixas de agora.
  const settings = await getSettings();
  const container =
    settings.containerTypes.find((c) => c.code === booking.containerCode) ??
    referenceContainer([], settings.containerTypes);
  const candidates = await candidatesOf(booking.orderIds);
  if (candidates.length !== booking.orderIds.length)
    throw new FreightBookingError("freight_booking_order_unavailable");
  if (booking.mode === "sea") {
    const plan = bookingPlan(
      candidates,
      container?.capacityCbm ?? 0,
      container?.maxWeightKg ?? null,
    );
    if (!plan.ok)
      throw new FreightBookingError(`freight_booking_${plan.problems[0]}`);
  }
  if (booking.logisticsId)
    await assignAgent(booking.orderIds, booking.logisticsId);
  const { packingOf } = await import("./freight-packing");
  const packing = await packingOf(booking);
  const sent = await store.update("freight_bookings", id, {
    status: "sent",
    sentAt: new Date().toISOString(),
    sentByUserId: user?.id ?? null,
    lines: linesOf(candidates),
    // A ficha como foi: o que mudar depois no cadastro não muda o que o
    // agente recebeu.
    sheet: await sheetOf(booking, packing),
    packing,
    ...freshAnswer(booking.logisticsId, settings.freightBookingAnswerDays),
    declinedAt: null,
    declineReason: null,
    declinedByUserId: null,
  });
  await audit(
    user,
    "freight_booking.sent",
    "freight_booking",
    id,
    `Solicitação de Container #${sent.number} enviada ao agente de carga`,
  );
  await history(user, sent, "send");
  await notifyAgent(sent);
  await notifySupplier(sent, "sent");
  return sent;
}

/** Cancela: os pedidos voltam para a fila do Booking. */
export async function cancelBooking(
  user: User,
  id: string,
): Promise<FreightBooking> {
  assertCan(user, "freightBooking.manage");
  const store = getStore();
  const booking = await store.get("freight_bookings", id);
  if (!booking || booking.status === "cancelled")
    throw new FreightBookingError("freight_booking_not_found");
  // Com o booking já respondido num pedido, não volta.
  const steps = await safeList(() =>
    store.list("import_steps", {
      filter: { orderId: booking.orderIds, key: "booking" },
    }),
  );
  if (steps.some((s) => s.status === "submitted" || s.status === "validated"))
    throw new FreightBookingError("freight_booking_answered");
  const done = await store.update("freight_bookings", id, {
    status: "cancelled",
    cancelledAt: new Date().toISOString(),
    cancelledByUserId: user.id,
  });
  await audit(
    user,
    "freight_booking.cancelled",
    "freight_booking",
    id,
    `Solicitação de Container #${done.number} cancelada: os pedidos voltam para a fila`,
  );
  await history(user, done, "cancel");
  return done;
}

/**
 * A amostra que entrou no Booking antes de validada (a regra até 24/12/2026)
 * volta a esperar: a solicitação aérea dela, ainda sem resposta do agente, é
 * cancelada, e o marco Booking sai até a validação. Depois, a emergencial
 * ganha uma solicitação nova.
 */
async function returnEarlySamples(early: ReadonlySet<string>): Promise<void> {
  const store = getStore();
  const answered = new Set(
    (
      await store.list("import_steps", {
        filter: { orderId: [...early], key: "booking" },
      })
    )
      .filter((s) => s.status === "submitted" || s.status === "validated")
      .map((s) => s.orderId),
  );
  for (const b of await liveBookings()) {
    const ids = b.orderIds ?? [];
    if (b.mode !== "air" || !ids.length) continue;
    if (!ids.every((id) => early.has(id) && !answered.has(id))) continue;
    await store.update("freight_bookings", b.id, {
      status: "cancelled",
      cancelledAt: new Date().toISOString(),
      cancelledByUserId: null,
    });
    await audit(
      null,
      "freight_booking.cancelled",
      "freight_booking",
      b.id,
      `Solicitação de Container #${b.number} cancelada: a amostra ainda não foi validada no passo Amostra`,
    );
  }
  const { syncMilestones } = await import("./order-milestones");
  for (const id of early) await syncMilestones(id, { shadow: true });
}

/**
 * Amostra emergencial (dono, 21/12/2026): vai direto ao agente de carga como
 * uma solicitação aérea, sozinha, assim que o Booking dela abre, com a
 * amostra validada (dono, 24/12/2026). Sem agente no pedido, a solicitação
 * nasce em rascunho e a Wellmix escolhe o agente.
 */
export async function ensureAirBookings(): Promise<number> {
  const store = getStore();
  const rows = await activeMilestoneOrders(["booking"]);
  if (!rows.length) return 0;
  // O pedido de teste também: um fluxo só (dono, 23/12/2026).
  const open = await liveOrders([...new Set(rows.map((r) => r.orderId))]);
  const early = await samplesToValidate(open);
  if (early.size) await returnEarlySamples(early);
  const orders = open.filter((o) => o.sampleUrgent && !early.has(o.id));
  if (!orders.length) return 0;
  const live = await liveBookings();
  const taken = new Set(live.flatMap((b) => b.orderIds ?? []));
  let created = 0;
  for (const order of orders.filter((o) => !taken.has(o.id))) {
    const [c] = await candidatesOf([order.id]);
    if (!c) continue;
    const agent = order.logisticsId ?? null;
    const booking = await store.create("freight_bookings", {
      number: await store.nextNumber(COUNTER),
      mode: "air",
      status: agent ? "sent" : "draft",
      supplierId: c.supplierId,
      originPort: c.originPort,
      loadingAddress: c.loadingAddress,
      destinationPort: c.destinationPort,
      category: c.family,
      cargoReadyAt: await readyDateOf(latestEtd([c])),
      logisticsId: agent,
      containerCode: null,
      containers: null,
      totalCbm: c.cbm || null,
      orderIds: [order.id],
      lines: linesOf([c]),
      shares: null,
      notes: null,
      createdByUserId: null,
      sentAt: agent ? new Date().toISOString() : null,
      sentByUserId: null,
      cancelledAt: null,
      cancelledByUserId: null,
    });
    created++;
    await audit(
      null,
      "freight_booking.air",
      "freight_booking",
      booking.id,
      `Amostra emergencial #${order.number}: Solicitação de Container aérea #${booking.number}${agent ? " enviada ao agente de carga" : " (falta o agente de carga)"}`,
    );
    if (agent) {
      const { packingOf } = await import("./freight-packing");
      const packing = await packingOf(booking);
      await store.update("freight_bookings", booking.id, {
        sheet: await sheetOf(booking, packing),
        packing,
        ...freshAnswer(agent, (await getSettings()).freightBookingAnswerDays),
      });
      await notifyAgent(booking);
      await notifySupplier(booking, "sent");
    }
  }
  return created;
}

/** O agente e, na solicitação devolvida, a data da carga pronta do rascunho. */
export async function setBookingAgent(
  user: User,
  id: string,
  logisticsId: string | null,
  cargoReadyAt: string | null = null,
): Promise<FreightBooking> {
  assertCan(user, "freightBooking.manage");
  const store = getStore();
  const booking = await store.get("freight_bookings", id);
  if (!booking || booking.status !== "draft")
    throw new FreightBookingError("freight_booking_not_draft");
  if (logisticsId) {
    const party = await store.get("parties", logisticsId);
    if (!party || party.type !== "logistics")
      throw new FreightBookingError("freight_booking_agent_invalid");
  }
  const data = {
    ...(logisticsId ? { logisticsId } : {}),
    ...(cargoReadyAt ? { cargoReadyAt } : {}),
  };
  if (!Object.keys(data).length) return booking;
  return store.update("freight_bookings", id, data);
}

/* ------------------------------------------------------------------------ */
/* Leitura                                                                   */
/* ------------------------------------------------------------------------ */

export const canSeeBooking = (user: User, booking: FreightBooking) =>
  isWellmix(user) ||
  (booking.status === "sent" &&
    ((user.role === "logistics" && ownsParty(user, booking.logisticsId)) ||
      // O Supplier da carga acompanha (dono, 24/12/2026).
      (user.role === "supplier" && ownsParty(user, booking.supplierId))));

/** Quem abre a tela das solicitações. */
export const usesBookingScreen = (user: Pick<User, "role">) =>
  isWellmix(user) || user.role === "logistics" || user.role === "supplier";

/**
 * O arquivo é de uma solicitação que o login vê: um documento do agente ou a
 * foto de um produto do packing list.
 */
export async function bookingSeesFile(
  user: User,
  documentId: string,
): Promise<boolean> {
  return (await bookingsFor(user)).some(
    (b) =>
      [...bookingDocuments(b), ...oldBookingDocuments(b)].some(
        (d) => d.documentId === documentId,
      ) || !!b.packing?.some((r) => r.photoId === documentId),
  );
}

/**
 * O que o agente carrega com o booking: só o draft de BL (dono, 28/12/2026). A
 * invoice e o packing list entram depois da estufagem, nos Documentos do
 * embarque (docs/SHIPPING_DOCS.md).
 */
export const BOOKING_DOCUMENTS = [
  "bl",
] as const satisfies readonly BookingDocumentKind[];
export type BookingDocumentKind = "bl";

const DOCUMENT_FIELD = {
  bl: "blDocumentId",
} as const satisfies Record<BookingDocumentKind, keyof FreightBooking>;

/** O packing list e a invoice das respostas de 24 a 28/12/2026: só leitura. */
export const oldBookingDocuments = (booking: FreightBooking) =>
  [
    { kind: "packingList", documentId: booking.packingListDocumentId ?? null },
    { kind: "invoice", documentId: booking.invoiceDocumentId ?? null },
  ].filter((d) => d.documentId);

export const bookingDocuments = (booking: FreightBooking) =>
  BOOKING_DOCUMENTS.map((kind) => ({
    kind,
    documentId: booking[DOCUMENT_FIELD[kind]] ?? null,
  }));

/**
 * O pedido está numa solicitação enviada sem o draft de BL: o booking se
 * responde nela, e não pelo passo do pedido.
 */
export async function bookingLacksDocuments(orderId: string) {
  const booking = (await liveBookings()).find(
    (b) => b.status === "sent" && (b.orderIds ?? []).includes(orderId),
  );
  return !!booking && bookingDocuments(booking).some((d) => !d.documentId);
}

/**
 * O arquivo que o agente carregou com o booking do pedido, já validado pela
 * Wellmix (dono, 24/12/2026): os Documentos do embarque o aproveitam.
 */
export async function agentBookingDocument(
  orderId: string,
  kind: BookingDocumentKind,
): Promise<Document | null> {
  const booking = (await liveBookings()).find(
    (b) => b.status === "sent" && (b.orderIds ?? []).includes(orderId),
  );
  const documentId = booking?.[DOCUMENT_FIELD[kind]];
  if (!documentId) return null;
  const store = getStore();
  const [step] = await safeList(() =>
    store.list("import_steps", { filter: { orderId, key: "booking" } }),
  );
  if (step?.status !== "validated") return null;
  return store.get("documents", documentId);
}

/** As solicitações que o login vê (os parceiros, só as enviadas). */
export async function bookingsFor(user: User): Promise<FreightBooking[]> {
  if (!usesBookingScreen(user)) return [];
  const rows = await safeList(() => getStore().list("freight_bookings"));
  return rows
    .filter((b) => canSeeBooking(user, b))
    .sort((a, b) => b.number - a.number);
}

/** Uma solicitação na lista, com a resposta do agente. */
export interface BookingRow {
  booking: FreightBooking;
  /** Nula no rascunho e na cancelada. */
  answer: BookingAnswerState | null;
  dueAt: string | null;
  overdue: boolean;
  /** O booking recusado pela Wellmix, a refazer. */
  rejected: boolean;
  /** O número do booking respondido. */
  value: string | null;
}

/** As solicitações com a resposta de cada uma (pelos passos dos pedidos). */
async function withAnswers(
  bookings: readonly FreightBooking[],
  now: Date,
): Promise<BookingRow[]> {
  const store = getStore();
  const ids = [
    ...new Set(
      bookings.filter((b) => b.status === "sent").flatMap((b) => b.orderIds),
    ),
  ];
  const [steps, orders, settings, milestones] = await Promise.all([
    ids.length
      ? safeList(() =>
          store.list("import_steps", {
            filter: { orderId: ids, key: "booking" },
          }),
        )
      : [],
    ids.length ? store.list("orders", { filter: { id: ids } }) : [],
    getSettings(),
    ids.length
      ? safeList(() =>
          store.list("order_milestones", {
            filter: { orderId: ids, key: "booking" },
          }),
        )
      : [],
  ]);
  const days = activityDaysOf(settings);
  // Conferir o booking respondido: o prazo do marco Booking, o das Pendências.
  const reviewDueOf = (orderIds: readonly string[]) =>
    milestones
      .filter((m) => m.dueAt && orderIds.includes(m.orderId))
      .map((m) => m.dueAt!)
      .sort()[0] ??
    plusDays(
      steps
        .filter((s) => orderIds.includes(s.orderId))
        .map((s) => s.submittedAt ?? s.updatedAt)
        .sort()[0],
      milestoneDueDaysOf(settings).booking ?? 0,
    );
  const statusOf = new Map(steps.map((s) => [s.orderId, s.status]));
  const valueOf = new Map(steps.map((s) => [s.orderId, s.value]));
  // O pedido cancelado não espera booking.
  const live = new Set(
    orders.filter((o) => o.status !== "CANCELLED").map((o) => o.id),
  );
  return bookings.map((booking) => {
    if (booking.status !== "sent")
      return {
        booking,
        answer: null,
        // O rascunho espera o envio (dono, 24/12/2026; docs/SLA_PANEL.md).
        dueAt:
          booking.status === "draft"
            ? activityDueAt("freight_booking", booking.createdAt, days)
            : null,
        overdue: false,
        rejected: false,
        value: null,
      };
    const statuses = booking.orderIds
      .filter((id) => live.has(id))
      .map((id) => statusOf.get(id));
    const answer = bookingAnswerState(statuses);
    const dueAt =
      answer === "answer"
        ? bookingAnswerDueOf(booking, settings.freightBookingAnswerDays)
        : answer === "review"
          ? reviewDueOf(booking.orderIds)
          : null;
    return {
      booking,
      answer,
      dueAt,
      // Só a resposta do agente: é o atraso que se avisa a ele.
      overdue:
        answer === "answer" && !!dueAt && Date.parse(dueAt) < now.getTime(),
      rejected: statuses.includes("rejected"),
      value:
        booking.orderIds.map((id) => valueOf.get(id)).find((v) => !!v) ?? null,
    };
  });
}

/**
 * O booking do pedido foi recusado (na solicitação ou no pedido): o agente
 * ganha o prazo de novo. Devolve a tela da solicitação; nula sem solicitação.
 */
export async function restartAnswer(orderId: string): Promise<string | null> {
  const booking = (await liveBookings()).find(
    (b) => b.status === "sent" && b.orderIds.includes(orderId),
  );
  if (!booking?.logisticsId) return null;
  await getStore().update(
    "freight_bookings",
    booking.id,
    freshAnswer(
      booking.logisticsId,
      (await getSettings()).freightBookingAnswerDays,
    ),
  );
  return `${FREIGHT_BOOKING_PATH}/${booking.id}`;
}

/** A lista das solicitações do login, com a resposta de cada uma. */
export const bookingRowsFor = async (user: User, now = new Date()) =>
  withAnswers(await bookingsFor(user), now);

/** Pedidos que o agente responde numa solicitação enviada a ele. */
export async function answeredInBooking(
  user: User,
  orderIds: readonly string[],
): Promise<Set<string>> {
  if (user.role !== "logistics" || !orderIds.length) return new Set();
  const inSent = new Set((await bookingsFor(user)).flatMap((b) => b.orderIds));
  return new Set(orderIds.filter((id) => inSent.has(id)));
}

/**
 * Prazo da resposta vencido (dono, 22/12/2026): avisa uma vez o agente e a
 * Wellmix. Corre com a passada de hora em hora.
 */
export async function notifyLateAnswers(now = new Date()): Promise<number> {
  const store = getStore();
  const waiting = (await liveBookings()).filter(
    (b) => b.status === "sent" && b.logisticsId && !b.overdueNotifiedAt,
  );
  const late = (await withAnswers(waiting, now)).filter((r) => r.overdue);
  for (const { booking } of late) {
    await store.update("freight_bookings", booking.id, {
      overdueNotifiedAt: now.toISOString(),
    });
    const message = {
      link: `${FREIGHT_BOOKING_PATH}/${booking.id}`,
      kind: "action" as const,
      text: (t: Translate) => ({
        subject: t("freightBooking.notify.late.subject", {
          n: String(booking.number),
        }),
        body: t("freightBooking.notify.late.body"),
      }),
    };
    await notify({ role: "logistics", partyId: booking.logisticsId! }, message);
    await notifyWellmix(message);
  }
  return late.length;
}

export interface BookingDetail {
  booking: FreightBooking;
  supplierName: string | null;
  agentName: string | null;
  /** A ficha "Booking Request": a do envio ou, no rascunho, a de agora. */
  sheet: FreightBookingSheet;
  /** O espelho do packing list: o do envio ou, no rascunho, o de agora. */
  packing: FreightPackingRow[];
  /** O documento único das respostas de antes de 24/12/2026. */
  oldDocumentId: string | null;
  /** Data de carregamento (dia ISO). */
  bookingDate: string | null;
  orders: Array<{
    id: string;
    number: number;
    code: string;
    step: {
      status: string;
      value: string | null;
      rejectReason: string | null;
    } | null;
  }>;
  /** O booking respondido de todos os pedidos (o mesmo número). */
  answer: string | null;
  /** Até quando o agente responde; nulo depois de respondida. */
  dueAt: string | null;
  overdue: boolean;
  allSubmitted: boolean;
  allValidated: boolean;
}

export async function bookingDetail(
  user: User,
  id: string,
): Promise<BookingDetail | null> {
  const store = getStore();
  const booking = await safeList(async () => {
    const b = await store.get("freight_bookings", id);
    return b ? [b] : [];
  }).then((r) => r[0] ?? null);
  if (!booking || !canSeeBooking(user, booking)) return null;
  const [orders, steps, supplier, agent] = await Promise.all([
    booking.orderIds.length
      ? store.list("orders", { filter: { id: booking.orderIds } })
      : Promise.resolve([] as Order[]),
    booking.orderIds.length
      ? safeList(() =>
          store.list("import_steps", {
            filter: { orderId: booking.orderIds, key: "booking" },
          }),
        )
      : Promise.resolve([]),
    booking.supplierId ? store.get("parties", booking.supplierId) : null,
    booking.logisticsId ? store.get("parties", booking.logisticsId) : null,
  ]);
  const rows = orders
    .filter((o) => o.status !== "CANCELLED")
    .sort(
      (a, b) =>
        a.number - b.number ||
        (a.inspectionPart ?? 0) - (b.inspectionPart ?? 0),
    )
    .map((o) => {
      const s = steps.find((x) => x.orderId === o.id);
      return {
        id: o.id,
        number: o.number,
        code: orderCode(o),
        step: s
          ? {
              status: s.status,
              value: s.value,
              rejectReason: s.rejectReason ?? null,
            }
          : null,
      };
    });
  const values = [...new Set(rows.map((r) => r.step?.value).filter(Boolean))];
  const dueAt =
    booking.status === "sent" &&
    bookingAnswerState(rows.map((r) => r.step?.status)) === "answer"
      ? bookingAnswerDueOf(
          booking,
          (await getSettings()).freightBookingAnswerDays,
        )
      : null;
  const { packingOf, withCurrentPrices } = await import("./freight-packing");
  const packing = booking.packing
    ? await withCurrentPrices(booking.packing)
    : await packingOf(booking);
  return {
    booking,
    supplierName: supplier?.name ?? null,
    agentName: agent?.name ?? null,
    sheet: {
      ...(booking.sheet ?? (await sheetOf(booking, packing))),
      // O que o Supplier dizia até 24/12/2026 não vale mais: só o cadastro.
      dangerousGoods: packing.length ? packing.some((r) => r.battery) : null,
    },
    packing,
    oldDocumentId: steps.find((s) => s.documentId)?.documentId ?? null,
    bookingDate: steps.find((s) => s.bookingDate)?.bookingDate ?? null,
    orders: rows,
    answer: values.length === 1 ? (values[0] as string) : null,
    dueAt,
    overdue: !!dueAt && Date.parse(dueAt) < Date.now(),
    allSubmitted:
      rows.length > 0 &&
      rows.every(
        (r) => r.step?.status === "submitted" || r.step?.status === "validated",
      ),
    allValidated:
      rows.length > 0 && rows.every((r) => r.step?.status === "validated"),
  };
}

/**
 * A data estimada de prontidão de um pedido (dono, 28/12/2026): a da
 * solicitação dele ou, antes dela, o ETD de agora + os dias das Configurações.
 */
export async function orderReadyDate(orderId: string): Promise<string | null> {
  const booking = (await liveBookings()).find((b) =>
    (b.orderIds ?? []).includes(orderId),
  );
  if (booking?.cargoReadyAt) return booking.cargoReadyAt;
  const [c] = await candidatesOf([orderId]);
  return c ? readyDateOf(latestEtd([c])) : null;
}

/** Agentes de carga ativos (para a escolha na solicitação). */
export async function logisticsAgents() {
  const parties = await getStore().list("parties", {
    filter: { type: "logistics" },
  });
  return parties
    .filter((p) => p.active)
    .sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * O agente responde o booking da solicitação: o mesmo número vai para o
 * passo Booking de cada pedido (pelo envio de sempre, com as mesmas regras).
 */
export async function answerBooking(
  user: User,
  id: string,
  input: {
    /** O número do booking. */
    value: string;
    /** Data de carregamento (dia ISO): o container no local de envio. */
    bookingDate: string | null;
    /** Armador, navio, viagem e as datas. */
    voyage: BookingVoyage;
    /** O draft de BL, obrigatório; na resposta refeita, fica o que está. */
    documents: Partial<Record<BookingDocumentKind, string | null>>;
  },
): Promise<number> {
  const { value, bookingDate, voyage } = input;
  const problem = voyageProblem(voyage);
  if (problem)
    throw new FreightBookingError(`freight_booking_voyage_${problem}`);
  const detail = await bookingDetail(user, id);
  if (!detail || detail.booking.status !== "sent")
    throw new FreightBookingError("freight_booking_not_found");
  const store = getStore();
  const documents = Object.fromEntries(
    bookingDocuments(detail.booking).map((d) => [
      DOCUMENT_FIELD[d.kind],
      input.documents[d.kind] ?? d.documentId,
    ]),
  );
  // O draft que veio do agente, a Wellmix não troca (dono, 31/12/2026).
  await assertFilesMine(
    user,
    bookingDocuments(detail.booking)
      .filter((d) => (input.documents[d.kind] ?? d.documentId) !== d.documentId)
      .map((d) => d.documentId),
    (code) => new FreightBookingError(code),
  );
  for (const documentId of Object.values(documents)) {
    const doc = documentId ? await store.get("documents", documentId) : null;
    if (!doc?.orderId || !detail.booking.orderIds.includes(doc.orderId))
      throw new FreightBookingError("freight_booking_document_required");
  }
  const { canSubmitStep, submitStep } = await import("./import-flow");
  const open = detail.orders.filter(
    (o) => o.step?.status !== "validated" && o.step?.status !== "submitted",
  );
  if (!open.length)
    throw new FreightBookingError("freight_booking_nothing_to_answer");
  // Antes de gravar: o Supplier vê a solicitação, mas não responde.
  for (const o of open) {
    const order = await store.get("orders", o.id);
    if (!order || !(await canSubmitStep(user, order, "booking")))
      throw new FreightBookingError("forbidden");
  }
  // Os documentos primeiro: o passo de cada pedido os exige (`submitStep`).
  await store.update("freight_bookings", id, {
    ...documents,
    carrier: voyage.carrier,
    vessel: voyage.vessel,
    voyage: voyage.voyage,
    vesselEtd: voyage.etd,
    vesselEta: voyage.eta,
  });
  for (const o of open)
    await submitStep(user, o.id, "booking", {
      value,
      bookingDate,
      containerCount: detail.booking.containers ?? null,
    });
  await history(user, detail.booking, "answer", {
    note: value,
    files: Object.values(documents).filter((d): d is string => !!d),
  });
  const text = {
    link: `${FREIGHT_BOOKING_PATH}/${id}`,
    kind: "action" as const,
    text: (t: Translate) => ({
      subject: t("freightBooking.notify.answered.subject", {
        n: String(detail.booking.number),
      }),
      body: t("freightBooking.notify.answered.body", { value }),
    }),
  };
  // Enviada pelo portal: avisa a Wellmix.
  if (detail.booking.sentByUserId)
    await notify({ userIds: [detail.booking.sentByUserId] }, text);
  else await notifyWellmix(text);
  await notifySupplier(detail.booking, "answered", value);
  return open.length;
}

/**
 * "Não consigo reservar" (dono, 22/12/2026): com o motivo, a solicitação volta
 * à Wellmix em rascunho, com os mesmos pedidos, para trocar o agente ou a data
 * e enviar de novo. O portal não a reenvia sozinho.
 */
export async function declineBooking(
  user: User,
  id: string,
  reason: string,
): Promise<void> {
  const detail = await bookingDetail(user, id);
  if (user.role !== "logistics" || !detail || detail.booking.status !== "sent")
    throw new FreightBookingError("freight_booking_not_found");
  if (
    detail.orders.some(
      (o) => o.step?.status === "submitted" || o.step?.status === "validated",
    )
  )
    throw new FreightBookingError("freight_booking_answered");
  const { number } = detail.booking;
  await getStore().update("freight_bookings", id, {
    status: "draft",
    sheet: null,
    packing: null,
    answerDueAt: null,
    overdueNotifiedAt: null,
    packingListDocumentId: null,
    invoiceDocumentId: null,
    blDocumentId: null,
    carrier: null,
    vessel: null,
    voyage: null,
    vesselEtd: null,
    vesselEta: null,
    cargoCutoffAt: null,
    declinedAt: new Date().toISOString(),
    declineReason: reason,
    declinedByUserId: user.id,
  });
  await audit(
    user,
    "freight_booking.declined",
    "freight_booking",
    id,
    `Solicitação de Container #${number}: ${detail.agentName ?? "o agente"} não consegue reservar (${reason})`,
  );
  await history(user, detail.booking, "decline", { note: reason });
  await notifyWellmix({
    link: `${FREIGHT_BOOKING_PATH}/${id}`,
    kind: "action",
    text: (t) => ({
      subject: t("freightBooking.notify.declined.subject", {
        n: String(number),
      }),
      body: t("freightBooking.notify.declined.body", {
        agent: detail.agentName ?? "—",
        reason,
      }),
    }),
  });
}

/** A Wellmix valida ou recusa o booking de todos os pedidos da solicitação. */
export async function reviewBooking(
  user: User,
  id: string,
  decision: "validated" | "rejected",
  reason: string | null,
): Promise<number> {
  assertWellmix(user);
  const detail = await bookingDetail(user, id);
  if (!detail) throw new FreightBookingError("freight_booking_not_found");
  const { validateStep } = await import("./import-flow");
  let n = 0;
  for (const o of detail.orders) {
    if (o.step?.status !== "submitted") continue;
    await validateStep(user, o.id, "booking", decision, reason);
    n++;
  }
  if (!n) throw new FreightBookingError("freight_booking_nothing_to_review");
  const ok = decision === "validated";
  await history(user, detail.booking, "review", {
    yes: ok ? 1 : 0,
    no: ok ? 0 : 1,
    outcome: ok ? "approved" : "rejected",
    note: ok ? null : reason,
  });
  return n;
}
