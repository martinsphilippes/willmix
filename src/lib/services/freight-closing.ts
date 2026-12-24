import "server-only";
import { sameWorld } from "@/lib/test-seed/ids";

import { randomBytes } from "node:crypto";
import { after } from "next/server";
import type { Translate } from "@/i18n";
import { ForbiddenError, isWellmix } from "@/lib/auth/permissions";
import { ownsParty, partyFilter } from "@/lib/auth/profile-view";
import { getStore, type FreightAdvance, type User } from "@/lib/db";
import {
  decideClosing,
  type AdvanceAsk,
  type ClosingDecision,
  type ClosingRules,
} from "@/lib/freight-booking";
import { brasiliaDay, formatDate } from "@/lib/dates";
import { addDaysIso } from "@/lib/pre-production";
import { getSettings, setRawSetting } from "@/lib/settings";
import { audit } from "./audit";
import {
  buildPool,
  FREIGHT_BOOKING_PATH,
  FreightBookingError,
  logisticsAgents,
  saveSeaBooking,
  sendBooking,
  type BookingGroup,
  type BookingPool,
} from "./freight-booking";
import { notify, notifyWellmix } from "./notifications";

/*
 * Fechamento automático da Solicitação de Container (dono, 22/12/2026;
 * docs/FREIGHT_BOOKING.md). A decisão é a regra pura `decideClosing`; aqui, o
 * que ela manda fazer: gravar e enviar a solicitação ao agente de carga, ou
 * perguntar aos Suppliers se adiantam a produção de outro pedido.
 *
 * Corre de hora em hora (`/api/jobs/freight-bookings`) e logo depois de uma
 * inspeção aprovada ou de uma resposta do Supplier. O pedido de teste
 * segue o mesmo caminho do real (dono, 23/12/2026).
 */

const DAY_MS = 86_400_000;

async function listAdvances(
  filter: Record<string, unknown> = {},
): Promise<FreightAdvance[]> {
  try {
    return await getStore().list("freight_advances", {
      filter: filter as never,
    });
  } catch (error) {
    const { isSchemaMissing } = await import("@/lib/db/errors");
    if (isSchemaMissing(error)) return [];
    throw error;
  }
}

export async function closingRules(): Promise<ClosingRules> {
  const s = await getSettings();
  return {
    transitDays: s.freightTransitDays,
    slackDays: s.freightSlackDays,
    singleValueUsd: s.freightSingleValueUsd,
    advanceWindowDays: s.freightAdvanceWindowDays,
    advanceEtdDays: s.freightAdvanceEtdDays,
    advanceAnswerDays: s.freightAdvanceAnswerDays,
  };
}

/** O que o portal faria agora com cada grupo da fila. */
export function closingDecision(
  group: BookingGroup,
  pool: BookingPool,
  advances: readonly FreightAdvance[],
  rules: ClosingRules,
  now: Date,
): ClosingDecision {
  const candidates = group.candidates;
  const inGroup = new Set(candidates.map((c) => c.orderId));
  // A parte inspecionada de um pedido cumpre o compromisso dele.
  const partOf = new Map(
    candidates
      .filter((c) => c.splitOfOrderId)
      .map((c) => [c.splitOfOrderId!, c.orderId]),
  );
  const asks: AdvanceAsk[] = advances.map((a) => ({
    orderId:
      a.status === "accepted"
        ? (partOf.get(a.orderId) ?? a.orderId)
        : a.orderId,
    baseOrderIds: a.baseOrderIds,
    requestedEtd: a.requestedEtd,
    status: a.status,
    dueAt: a.dueAt,
    inspectionAt: a.inspectionAt,
  }));
  // Quem já responde por outra solicitação não é perguntado de novo.
  const elsewhere = new Set(
    advances
      .filter(
        (a) =>
          (a.status === "pending" || a.status === "accepted") &&
          !a.baseOrderIds.some((id) => inGroup.has(id)),
      )
      .map((a) => a.orderId),
  );
  return decideClosing({
    candidates,
    prospects: group.upcoming.filter((p) => !elsewhere.has(p.orderId)),
    asks,
    capacityCbm: pool.container?.capacityCbm ?? 0,
    maxWeightKg: pool.container?.maxWeightKg ?? null,
    rules,
    now,
  });
}

/** O agente do envio automático: o das Configurações ou o único ativo. */
async function defaultAgent(orderId: string): Promise<string | null> {
  const [settings, all] = await Promise.all([getSettings(), logisticsAgents()]);
  // Carga de teste só com o agente de teste (docs/CARGA_TESTE.md).
  const agents = sameWorld(all, orderId);
  const chosen = agents.find((a) => a.id === settings.freightDefaultAgentId);
  return chosen?.id ?? (agents.length === 1 ? agents[0].id : null);
}

async function closeBooking(
  decision: Extract<ClosingDecision, { action: "send" }>,
): Promise<boolean> {
  const agent = await defaultAgent(decision.orderIds[0]);
  const booking = await saveSeaBooking(null, {
    orderIds: decision.orderIds,
    logisticsId: agent,
    notes: null,
    autoReason: decision.reason,
    cargoReadyAt: decision.cargoReadyAt,
  });
  if (agent)
    try {
      await sendBooking(null, booking.id);
    } catch (error) {
      // Mudou no meio do caminho: os pedidos voltam para a fila.
      await getStore().update("freight_bookings", booking.id, {
        status: "cancelled",
        cancelledAt: new Date().toISOString(),
      });
      throw error;
    }
  await notifyWellmix({
    link: `${FREIGHT_BOOKING_PATH}/${booking.id}`,
    kind: agent ? "info" : "action",
    text: (t: Translate) => ({
      subject: t(
        agent
          ? "freightBooking.notify.auto.subject"
          : "freightBooking.notify.noAgent.subject",
        { n: String(booking.number) },
      ),
      body: t(
        agent
          ? "freightBooking.notify.auto.body"
          : "freightBooking.notify.noAgent.body",
        {
          containers: String(booking.containers ?? 0),
          orders: String(booking.orderIds.length),
        },
      ),
    }),
  }).catch((error) => console.error("notify(freight_closing)", error));
  return true;
}

async function askAdvance(
  decision: Extract<ClosingDecision, { action: "ask" }>,
  group: BookingGroup,
  rules: ClosingRules,
  now: Date,
): Promise<number> {
  const store = getStore();
  const dueAt = new Date(
    now.getTime() + rules.advanceAnswerDays * DAY_MS,
  ).toISOString();
  let asked = 0;
  for (const target of group.upcoming.filter((p) =>
    decision.targets.includes(p.orderId),
  )) {
    const ask = await store.create("freight_advances", {
      orderId: target.orderId,
      orderNumber: target.orderNumber,
      supplierId: group.supplierId!,
      baseOrderIds: decision.orderIds,
      baseEtd: decision.baseEtd,
      requestedEtd: decision.requestedEtd,
      previousEtd: target.etd?.slice(0, 10) ?? null,
      loadingAddress: group.loadingAddress,
      status: "pending",
      dueAt,
      answeredAt: null,
      answeredByUserId: null,
      inspectionAt: null,
      note: null,
    });
    asked++;
    await audit(
      null,
      "freight_advance.asked",
      "order",
      target.orderId,
      `Portal perguntou ao Supplier se adianta a produção do pedido #${target.orderNumber} para ${decision.requestedEtd}`,
    );
    await notify(
      { role: "supplier", partyId: group.supplierId },
      {
        link: advancePath(ask.orderId),
        kind: "action",
        text: (t: Translate) => ({
          subject: t("freightAdvance.notify.ask.subject", {
            n: String(ask.orderNumber),
          }),
          body: t("freightAdvance.notify.ask.body", {
            date: formatDate(ask.requestedEtd, t),
            due: formatDate(ask.dueAt, t),
          }),
        }),
      },
    ).catch((error) => console.error("notify(freight_advance)", error));
  }
  return asked;
}

/** A tela em que o Supplier responde. */
export const advancePath = (orderId: string) =>
  `/app/orders/${orderId}/advance`;

const LOCK_KEY = "freightClosing.runner";
const LOCK_MS = 6 * 60 * 1000;
interface Lock {
  lockUntil: string | null;
  lockToken: string | null;
}
const readLock = async (): Promise<Lock> => {
  const [row] = await getStore().list("settings", {
    filter: { key: LOCK_KEY },
    limit: 1,
  });
  return (
    (row?.value as Lock | undefined) ?? { lockUntil: null, lockToken: null }
  );
};

/** Pega a vez de mexer na fila; falso = outra passada está com ela. */
async function takeClosingLock(settleMs: number): Promise<boolean> {
  const lock = await readLock();
  if (lock.lockUntil && Date.parse(lock.lockUntil) > Date.now()) return false;
  const token = randomBytes(8).toString("hex");
  try {
    await setRawSetting(LOCK_KEY, {
      lockUntil: new Date(Date.now() + LOCK_MS).toISOString(),
      lockToken: token,
    });
  } catch (error) {
    // Duas passadas criando a trava ao mesmo tempo: a outra ficou com ela.
    if ((await readLock()).lockToken) return false;
    throw error;
  }
  if (settleMs > 0) await new Promise((r) => setTimeout(r, settleMs));
  return (await readLock()).lockToken === token;
}

const freeClosingLock = () =>
  setRawSetting(LOCK_KEY, { lockUntil: null, lockToken: null });

/**
 * Roda com o fechamento automático parado: a divisão do plano (seção 8) mexe
 * nas inspeções da fila e o portal não pode fechá-las no meio.
 */
export async function withClosingPaused<T>(fn: () => Promise<T>): Promise<T> {
  if (!(await takeClosingLock(200)))
    throw new FreightBookingError("freight_booking_busy");
  try {
    return await fn();
  } finally {
    await freeClosingLock();
  }
}

export interface ClosingSweep {
  ran: boolean;
  sent: number;
  asked: number;
  expired: number;
  failed: number;
}

/**
 * Uma passada: vence as perguntas sem resposta, fecha o que a regra manda e
 * pergunta o que falta. Uma de cada vez (trava em `settings`, com a marca
 * relida, como a carga de books).
 */
export async function sweepFreightClosing({
  now = new Date(),
  settleMs = 0,
}: { now?: Date; settleMs?: number } = {}): Promise<ClosingSweep> {
  const out: ClosingSweep = {
    ran: false,
    sent: 0,
    asked: 0,
    expired: 0,
    failed: 0,
  };
  if (!(await takeClosingLock(settleMs))) return out;
  out.ran = true;
  try {
    const store = getStore();
    const rules = await closingRules();
    for (const a of await listAdvances({ status: "pending" }))
      if (Date.parse(a.dueAt) <= now.getTime()) {
        await store.update("freight_advances", a.id, { status: "expired" });
        out.expired++;
      }
    const broken = new Set<string>();
    let pool = await buildPool(now);
    // Cada envio muda a fila: refaz a conta (o que sobrou pode fechar outra).
    for (let round = 0; round < 10; round++) {
      const advances = await listAdvances();
      let sent = 0;
      for (const group of pool.groups) {
        if (broken.has(group.key)) continue;
        const decision = closingDecision(group, pool, advances, rules, now);
        try {
          if (decision.action === "send") {
            await closeBooking(decision);
            sent++;
          } else if (decision.action === "ask")
            out.asked += await askAdvance(decision, group, rules, now);
        } catch (error) {
          broken.add(group.key);
          out.failed++;
          console.error("freight closing", group.key, error);
        }
      }
      out.sent += sent;
      if (!sent) break;
      pool = await buildPool(now);
    }
    // A solicitação que esperava já saiu: a pergunta perdeu o sentido.
    const queue = new Set(
      pool.groups.flatMap((g) => g.candidates.map((c) => c.orderId)),
    );
    for (const a of await listAdvances({ status: "pending" }))
      if (!a.baseOrderIds.some((id) => queue.has(id)))
        await store.update("freight_advances", a.id, { status: "cancelled" });
  } finally {
    await freeClosingLock();
  }
  return out;
}

/** Depois de responder à tela; fora de uma requisição (teste), o job faz. */
export function sweepFreightClosingLater(): void {
  try {
    after(() =>
      sweepFreightClosing({ settleMs: 300 }).catch((error: unknown) =>
        console.error("freight closing", error),
      ),
    );
  } catch {
    // Sem requisição: a passada de hora em hora cuida.
  }
}

/* ------------------------------------------------------------------------ */
/* A resposta do Supplier                                                    */
/* ------------------------------------------------------------------------ */

/** As perguntas que o login vê: a Wellmix, todas; o Supplier, as dele. */
export async function advancesFor(
  user: User,
  filter: { orderId?: string; status?: FreightAdvance["status"] } = {},
): Promise<FreightAdvance[]> {
  if (!isWellmix(user) && user.role !== "supplier") return [];
  const rows = await listAdvances({
    ...filter,
    ...(isWellmix(user) ? {} : { supplierId: partyFilter(user) }),
  });
  return rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/**
 * O Supplier diz se adianta. No Sim, o ETD do pedido passa a ser o novo, sem
 * a Diretoria de compras (dono, 23/12/2026), e a inspeção fica marcada para a
 * data que ele informou: quando ela for aprovada, o pedido entra na solicitação e o booking fecha.
 */
export async function answerAdvance(
  user: User,
  id: string,
  input: { accept: boolean; inspectionAt: string | null; note: string | null },
  now = new Date(),
): Promise<FreightAdvance> {
  const store = getStore();
  const ask = await store.get("freight_advances", id);
  if (!ask) throw new FreightBookingError("freight_booking_not_found");
  if (user.role !== "supplier" || !ownsParty(user, ask.supplierId))
    throw new ForbiddenError();
  if (ask.status !== "pending" || Date.parse(ask.dueAt) <= now.getTime())
    throw new FreightBookingError("freight_advance_closed");
  const note = input.note?.trim().slice(0, 1000) || null;
  let inspectionAt: string | null = null;
  if (input.accept) {
    inspectionAt = input.inspectionAt;
    // O dia de Brasília, o mesmo que a tela oferece.
    const today = brasiliaDay(now);
    if (
      !inspectionAt ||
      !/^\d{4}-\d{2}-\d{2}$/.test(inspectionAt) ||
      Number.isNaN(Date.parse(inspectionAt)) ||
      inspectionAt < today ||
      inspectionAt > ask.requestedEtd
    )
      throw new FreightBookingError("freight_advance_date");
    const { getTrack, savePlan } = await import("./production");
    const etd = addDaysIso(ask.requestedEtd, 0);
    const track = await getTrack(ask.orderId);
    // O ETD que já era antes do novo fica como está.
    if (!track?.etd) await savePlan(user, ask.orderId, { etd });
    else if (track.etd.slice(0, 10) > ask.requestedEtd) {
      const { advanceEtd } = await import("./etd-change");
      await advanceEtd(user, ask.orderId, etd);
    }
    const current = await getTrack(ask.orderId);
    if (current)
      await store.update("production_tracks", current.id, {
        inspectionScheduledAt: addDaysIso(inspectionAt, 0),
        ...(note ? { inspectionNote: note } : {}),
        updatedByUserId: user.id,
      });
  }
  const saved = await store.update("freight_advances", id, {
    status: input.accept ? "accepted" : "declined",
    answeredAt: now.toISOString(),
    answeredByUserId: user.id,
    inspectionAt,
    note,
  });
  await audit(
    user,
    input.accept ? "freight_advance.accepted" : "freight_advance.declined",
    "order",
    ask.orderId,
    input.accept
      ? `Supplier adianta o pedido #${ask.orderNumber}: ETD até ${ask.requestedEtd}, inspeção em ${inspectionAt}`
      : `Supplier não adianta o pedido #${ask.orderNumber}`,
  );
  await notifyWellmix({
    link: FREIGHT_BOOKING_PATH,
    kind: "info",
    text: (t: Translate) => ({
      subject: t(
        input.accept
          ? "freightAdvance.notify.yes.subject"
          : "freightAdvance.notify.no.subject",
        { n: String(ask.orderNumber) },
      ),
      body: input.accept
        ? t("freightAdvance.notify.yes.body", {
            date: formatDate(inspectionAt!, t),
            etd: formatDate(ask.requestedEtd, t),
          })
        : t("freightAdvance.notify.no.body", { note: note ?? "—" }),
    }),
  }).catch((error) => console.error("notify(freight_advance)", error));
  sweepFreightClosingLater();
  return saved;
}
