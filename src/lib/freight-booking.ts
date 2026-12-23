import {
  containerComposition,
  MIN_CONTAINER_SHARE,
  roundShare,
} from "@/lib/container-composition";
import { addressKey } from "@/lib/order-shipping";
import { addDaysIso } from "@/lib/pre-production";

/*
 * Solicitação de Booking (dono, 21 e 22/12/2026; docs/FREIGHT_BOOKING.md).
 * Regras puras, sem banco:
 *
 * - o que entra é a inspeção aprovada (o pedido inteiro ou a parte dele que
 *   foi inspecionada), nunca parte dela;
 * - uma solicitação é de um Supplier, um local de envio do container, um
 *   porto de destino e uma categoria de família só (`groupKeyOf`);
 * - marítimo: de 1 a 5 containers inteiros, cada um com pelo menos 98%
 *   (`bookingPlan`), sem passar do peso do container;
 * - a sugestão (`suggestBooking`) procura o maior número de containers
 *   cheios, com os mais antigos primeiro;
 * - o portal fecha e envia sozinho (`decideClosing`): 1 container acima do
 *   valor; 2 ou mais quando a folga do ETA acaba; 1 abaixo do valor depois
 *   de perguntar ao Supplier se adianta outro pedido.
 */

/**
 * As quatro categorias em que as famílias se dividem no booking (dono,
 * 22/12/2026): Wellmix Glass, Cerâmica, Brinquedos e UD Diversos (as outras,
 * também a família nova do Sankhya).
 */
export const BOOKING_CATEGORIES = [
  "glass",
  "ceramic",
  "toys",
  "other",
] as const;
export type BookingCategory = (typeof BOOKING_CATEGORIES)[number];

const CATEGORY_OF_FAMILY: Readonly<Record<string, BookingCategory>> = {
  "70000000": "glass", // WELLMIX GLASS
  "160000000": "ceramic", // CERAMICA
  "10000000": "toys", // BRINQUEDO
  "110000000": "toys", // BRINQUEDO JOY
  "80000000": "toys", // FUNS
  "120000000": "toys", // FUNS JOY
  "140000000": "toys", // WELLBABY
  "150000000": "toys", // WELLBABY JOY
};

/** A categoria da família; nula quando o pedido não tem família. */
export const bookingCategoryOf = (
  familyCode: string | null | undefined,
): BookingCategory | null =>
  familyCode ? (CATEGORY_OF_FAMILY[familyCode] ?? "other") : null;

export const isBookingCategory = (v: string): v is BookingCategory =>
  (BOOKING_CATEGORIES as readonly string[]).includes(v);

/** Containers por solicitação, no máximo. */
export const MAX_BOOKING_CONTAINERS = 5;
/** Dias à frente em que a inspeção prevista conta como oportunidade. */
export const OPPORTUNITY_DAYS = 7;

export interface BookingLineInput {
  itemId: string;
  name: string;
  /** Caixas master do produto no pedido. */
  cartons: number | null;
  /** CBM de uma caixa master. */
  cbmPerCarton: number | null;
  /** Peso bruto de uma caixa master (kg); nulo = não informado. */
  grossKgPerCarton?: number | null;
}

/** Uma inspeção (pedido ou parte dele) que pode entrar numa solicitação. */
export interface BookingCandidate {
  orderId: string;
  orderNumber: number;
  /** O número a mostrar: na inspeção parcial, "10000024-1" (`orderCode`). */
  orderCode?: string;
  supplierId: string | null;
  /** Local de envio do container (o endereço da estufagem). */
  loadingAddress: string | null;
  destinationPort: string | null;
  category: BookingCategory | null;
  originPort: string | null;
  /** Data de entrega (ETD) ou, sem ela, o dia da inspeção (ISO). */
  readyAt: string | null;
  inspectedAt: string | null;
  lines: BookingLineInput[];
}

const pos = (n: number | null | undefined): n is number =>
  typeof n === "number" && Number.isFinite(n) && n > 0;
const r4 = (n: number) => Math.round(n * 10_000) / 10_000;

type GroupFacts = Pick<
  BookingCandidate,
  "supplierId" | "loadingAddress" | "destinationPort" | "category"
>;

const placeKey = (text: string | null) => (text && addressKey(text)) || "-";

/** Supplier, local de envio, porto de destino e categoria: não se misturam. */
export const groupKeyOf = (c: GroupFacts) =>
  [
    c.supplierId ?? "-",
    placeKey(c.loadingAddress),
    placeKey(c.destinationPort),
    c.category ?? "-",
  ].join("|");

/**
 * O pedido ainda sem inspeção pode compor o grupo: mesmo Supplier e mesma
 * categoria; o local e o destino só separam quando já foram informados.
 */
export const couldJoinGroup = (group: GroupFacts, c: GroupFacts) =>
  !!group.supplierId &&
  group.supplierId === c.supplierId &&
  group.category === c.category &&
  (!c.loadingAddress ||
    placeKey(c.loadingAddress) === placeKey(group.loadingAddress)) &&
  (!c.destinationPort ||
    placeKey(c.destinationPort) === placeKey(group.destinationPort));

/** Local de envio e portos: sem eles não há booking a pedir. */
export const candidateShips = (
  c: Pick<
    BookingCandidate,
    "loadingAddress" | "destinationPort" | "originPort"
  >,
) => !!(c.loadingAddress && c.destinationPort && c.originPort);

export const lineComplete = (l: BookingLineInput) =>
  pos(l.cartons) && pos(l.cbmPerCarton);

/** O pedido tem caixa e CBM em todos os produtos. */
export const candidateComplete = (c: Pick<BookingCandidate, "lines">) =>
  c.lines.length > 0 && c.lines.every(lineComplete);

/** CBM do pedido (as linhas com caixa e CBM). */
export const candidateCbm = (c: Pick<BookingCandidate, "lines">) =>
  r4(
    c.lines.reduce(
      (a, l) => a + (lineComplete(l) ? l.cartons! * l.cbmPerCarton! : 0),
      0,
    ),
  );

export const candidateCartons = (c: Pick<BookingCandidate, "lines">) =>
  c.lines.reduce((a, l) => a + (pos(l.cartons) ? l.cartons : 0), 0);

/** Peso bruto (kg) das linhas; nulo quando falta o de alguma. */
export const candidateGrossKg = (
  c: Pick<BookingCandidate, "lines">,
): number | null =>
  c.lines.length &&
  c.lines.every((l) => pos(l.cartons) && pos(l.grossKgPerCarton))
    ? Math.round(
        c.lines.reduce((a, l) => a + l.cartons! * l.grossKgPerCarton!, 0) *
          1000,
      ) / 1000
    : null;

export type BookingProblem =
  | "empty"
  | "mixed_group"
  | "missing_shipping"
  | "missing_packing"
  | "too_big"
  | "over_max"
  | "under_min"
  | "over_weight";

export interface BookingPlan {
  totalCbm: number;
  cartons: number;
  /** Ocupação de cada container (0 a 1), na ordem em que enchem. */
  shares: number[];
  containers: number;
  /** m³ que faltam para o último container chegar a 98%. */
  missingCbm: number;
  /** m³ livres até encher o último container. */
  freeCbm: number;
  /** Peso bruto total e por container (kg); nulo = falta o de algum. */
  grossKg: number | null;
  grossPerContainerKg: number | null;
  problems: BookingProblem[];
  ok: boolean;
}

/**
 * Os containers dos pedidos escolhidos: as caixas master enchem os
 * containers em ordem, as maiores primeiro (a mesma conta da Composição de
 * containers do portal). Vale com 1 a 5 containers, todos com 98% ou mais,
 * do mesmo grupo e sem passar do peso do container (a carga se divide por
 * igual entre eles).
 */
export function bookingPlan(
  picked: readonly BookingCandidate[],
  capacityCbm: number,
  maxWeightKg: number | null = null,
  max = MAX_BOOKING_CONTAINERS,
): BookingPlan {
  const problems: BookingProblem[] = [];
  if (!picked.length) problems.push("empty");
  if (new Set(picked.map(groupKeyOf)).size > 1) problems.push("mixed_group");
  if (picked.some((c) => !candidateShips(c))) problems.push("missing_shipping");
  if (picked.some((c) => !candidateComplete(c)))
    problems.push("missing_packing");
  const lines = picked
    .flatMap((c) =>
      c.lines.filter(lineComplete).map((l) => ({ ...l, orderId: c.orderId })),
    )
    .sort((a, b) => b.cbmPerCarton! - a.cbmPerCarton!);
  if (lines.some((l) => l.cbmPerCarton! > capacityCbm + 1e-9))
    problems.push("too_big");
  const composition = containerComposition(
    lines.map((l) => ({
      key: `${l.orderId}:${l.itemId}`,
      name: l.name,
      masterCartonQty: 1,
      cbmPerCarton: l.cbmPerCarton,
      pieces: [l.cartons!],
    })),
    1,
    capacityCbm,
  );
  const shares = composition.rows.map((r) => r.cells[0]?.share ?? 0);
  const totalCbm = r4(
    lines.reduce((a, l) => a + l.cartons! * l.cbmPerCarton!, 0),
  );
  const last = shares.length ? shares[shares.length - 1] : 0;
  if (shares.length > max) problems.push("over_max");
  if (shares.some((s) => roundShare(s) < MIN_CONTAINER_SHARE))
    problems.push("under_min");
  const weights = picked.map(candidateGrossKg);
  const grossKg = weights.reduce<number | null>(
    (a, w) => (a === null || w === null ? null : a + w),
    weights.length ? 0 : null,
  );
  const grossPerContainerKg =
    grossKg !== null && shares.length ? grossKg / shares.length : null;
  // Com o peso de algum por informar, o que se conhece já pode passar.
  const knownKg = weights.reduce<number>((a, w) => a + (w ?? 0), 0);
  if (
    pos(maxWeightKg) &&
    shares.length &&
    knownKg / shares.length > maxWeightKg + 1e-6
  )
    problems.push("over_weight");
  return {
    totalCbm,
    cartons: lines.reduce((a, l) => a + l.cartons!, 0),
    shares,
    containers: shares.length,
    missingCbm: shares.length
      ? r4(Math.max(0, (MIN_CONTAINER_SHARE - last) * capacityCbm))
      : r4(MIN_CONTAINER_SHARE * capacityCbm),
    freeCbm: shares.length ? r4(Math.max(0, (1 - last) * capacityCbm)) : 0,
    grossKg,
    grossPerContainerKg,
    problems: [...new Set(problems)],
    ok: problems.length === 0,
  };
}

/** Quantos containers cheios (98%+) dá um volume, no máximo `max`. */
export function fullContainersOf(
  cbm: number,
  capacityCbm: number,
  max = MAX_BOOKING_CONTAINERS,
): number {
  if (!pos(cbm) || !pos(capacityCbm)) return 0;
  const whole = Math.floor(cbm / capacityCbm + 1e-9);
  const rest = cbm - whole * capacityCbm;
  const n = whole + (rest >= MIN_CONTAINER_SHARE * capacityCbm - 1e-9 ? 1 : 0);
  return Math.min(n, max);
}

/**
 * A melhor solicitação de um grupo: o maior número de containers (até 5)
 * com todos a 98% ou mais, preferindo os pedidos que ficaram prontos antes.
 * Volta os pedidos escolhidos e o plano; nula quando nem um container
 * fecha.
 */
export function suggestBooking(
  candidates: readonly BookingCandidate[],
  capacityCbm: number,
  maxWeightKg: number | null = null,
  max = MAX_BOOKING_CONTAINERS,
): { orderIds: string[]; plan: BookingPlan } | null {
  if (!pos(capacityCbm)) return null;
  const unit = 0.01;
  const usable = candidates
    .filter(candidateComplete)
    .map((c) => ({ c, cbm: candidateCbm(c) }))
    .filter((x) => x.cbm > 0 && x.cbm <= max * capacityCbm + 1e-9)
    .sort(
      (a, b) =>
        (a.c.readyAt ?? "9999").localeCompare(b.c.readyAt ?? "9999") ||
        a.c.orderNumber - b.c.orderNumber,
    )
    .slice(0, 120);
  if (!usable.length) return null;
  const size = Math.ceil((max * capacityCbm) / unit) + 1;
  const n = usable.length;
  // Peso: o mais antigo vale mais (desempata para levar o mais antigo).
  const weight = usable.map((_, i) => 1 + (n - i) / n);
  const vol = usable.map((x) => Math.round(x.cbm / unit));
  const score = new Float64Array(size).fill(-1);
  score[0] = 0;
  const took: Uint8Array[] = [];
  for (let i = 0; i < n; i++) {
    const row = new Uint8Array(size);
    for (let s = size - 1; s >= vol[i]; s--) {
      const from = score[s - vol[i]];
      if (from < 0) continue;
      const next = from + weight[i];
      if (next > score[s] + 1e-9) {
        score[s] = next;
        row[s] = 1;
      }
    }
    took.push(row);
  }
  const pick = (sum: number): string[] => {
    const ids: string[] = [];
    let s = sum;
    for (let i = n - 1; i >= 0 && s > 0; i--)
      if (took[i][s]) {
        ids.push(usable[i].c.orderId);
        s -= vol[i];
      }
    return ids;
  };
  for (let containers = max; containers >= 1; containers--) {
    // O mínimo pela ocupação arredondada (97,5% já mostra 98%).
    const lo = Math.ceil(
      ((containers - 1 + MIN_CONTAINER_SHARE - 0.005) * capacityCbm) / unit,
    );
    const hi = Math.min(
      size - 1,
      Math.floor((containers * capacityCbm) / unit),
    );
    // As somas possíveis da faixa, da de melhor peso para a pior.
    const sums: number[] = [];
    for (let s = lo; s <= hi; s++) if (score[s] >= 0) sums.push(s);
    sums.sort((a, b) => score[b] - score[a] || b - a);
    for (const sum of sums.slice(0, 40)) {
      const ids = new Set(pick(sum));
      const chosen = usable.filter((x) => ids.has(x.c.orderId)).map((x) => x.c);
      const plan = bookingPlan(chosen, capacityCbm, maxWeightKg, max);
      if (plan.ok && plan.containers === containers)
        return { orderIds: chosen.map((c) => c.orderId), plan };
    }
  }
  return null;
}

export interface BookingProspect extends GroupFacts {
  orderId: string;
  orderNumber: number;
  cbm: number;
  /** Inspeção prevista (ISO); nula no sinal a pagar. */
  expectedAt: string | null;
  stage: "pre_production" | "down_payment";
}

/**
 * Oportunidades do grupo: a inspeção prevista em até 7 dias, ou o sinal a
 * pagar (a inspeção vem uns 8 dias depois do pagamento).
 */
export function prospectsFor(
  group: GroupFacts,
  prospects: readonly BookingProspect[],
  now: Date,
  days = OPPORTUNITY_DAYS,
): BookingProspect[] {
  const limit = now.getTime() + days * 86_400_000;
  return prospects
    .filter(
      (p) =>
        couldJoinGroup(group, p) &&
        (p.stage === "down_payment" ||
          (p.expectedAt !== null && Date.parse(p.expectedAt) <= limit)),
    )
    .sort(
      (a, b) =>
        (a.expectedAt ?? "9999").localeCompare(b.expectedAt ?? "9999") ||
        a.orderNumber - b.orderNumber,
    );
}

/** O pedido está dentro da janela de datas (dia ISO; vazio = sem limite). */
export function inWindow(
  readyAt: string | null,
  from: string | null,
  to: string | null,
): boolean {
  if (!from && !to) return true;
  if (!readyAt) return false;
  const day = readyAt.slice(0, 10);
  return (!from || day >= from) && (!to || day <= to);
}

/* ------------------------------------------------------------------------ */
/* Fechamento automático (dono, 22/12/2026)                                  */
/* ------------------------------------------------------------------------ */

/** Os números das Configurações → Pedido e produção. */
export interface ClosingRules {
  /** Tempo de trânsito, em dias (ETD → ETA). */
  transitDays: number;
  /** X: dias de folga antes do embarque limite. */
  slackDays: number;
  /** Valor (USD) acima do qual 1 container já sai. */
  singleValueUsd: number;
  /** Até quantos dias depois do ETD vale perguntar pelo adiantamento. */
  advanceWindowDays: number;
  /** O novo ETD pedido: o da solicitação mais estes dias. */
  advanceEtdDays: number;
  /** Dias para o Supplier responder. */
  advanceAnswerDays: number;
}

/** Uma inspeção da fila com as datas e o valor dela. */
export interface ClosingCandidate extends BookingCandidate {
  /** Sempre há (dono, 22/12/2026): o real ou o previsto (`orderDates`). */
  etd: string;
  /** Prazo de entrega, a data prometida: é dele a folga, nunca do ETA. */
  dueAt: string;
  /** Valor dos itens em USD; nulo sem preço ou sem câmbio. */
  valueUsd: number | null;
}

/** Tem tudo o que o portal precisa para fechar sem ninguém olhar. */
export const closesAlone = (c: BookingCandidate) =>
  candidateComplete(c) &&
  candidateShips(c) &&
  candidateGrossKg(c) !== null &&
  !!c.supplierId &&
  !!c.category;

/** Um pedido do grupo que ainda vai passar pela inspeção. */
export interface AdvanceCandidate extends BookingCandidate {
  etd: string;
}

/** Um pedido de adiantamento já feito ao Supplier. */
export interface AdvanceAsk {
  orderId: string;
  baseOrderIds: readonly string[];
  requestedEtd: string;
  status: "pending" | "accepted" | "declined" | "expired" | "cancelled";
  dueAt: string;
  /** Dia da inspeção que o Supplier assumiu no Sim. */
  inspectionAt: string | null;
}

/** Dias depois da inspeção assumida em que a aprovação ainda vale. */
export const ADVANCE_INSPECTION_GRACE_DAYS = 1;

export type ClosingReason =
  /** 1 container com o valor acima do limite. */
  | "value"
  /** 2 ou mais containers e a folga até o Prazo de entrega acabou. */
  | "deadline"
  /** Chegou a 5 containers. */
  | "max"
  /** A inspeção adiantada entrou. */
  | "advance"
  /** 1 container: ninguém adiantou (ou não havia quem). */
  | "single";

export type ClosingDecision =
  | { action: "none"; reason: "incomplete" | "no_container" }
  | {
      action: "send";
      reason: ClosingReason;
      orderIds: string[];
      plan: BookingPlan;
      /** Data em que a carga da solicitação fica pronta (a mais tarde). */
      cargoReadyAt: string | null;
    }
  | {
      action: "wait";
      reason: "deadline" | "answer" | "inspection";
      /** Dia em que fecha mesmo assim. */
      until: string;
      orderIds: string[];
      plan: BookingPlan;
    }
  | {
      action: "ask";
      targets: string[];
      baseEtd: string;
      requestedEtd: string;
      orderIds: string[];
      plan: BookingPlan;
    };

const dayOf = (at: string) => at.slice(0, 10);
const plusDays = (at: string, n: number) => dayOf(addDaysIso(at, n));
const latest = (days: Array<string | null>) =>
  days
    .filter((d): d is string => !!d)
    .map(dayOf)
    .sort()
    .at(-1) ?? null;

/**
 * O que fazer agora com um grupo da fila. As datas são dias ISO. A folga
 * conta do Prazo de entrega (a data prometida), não do ETA, que depois do
 * sinal é ETD + trânsito + margem e nunca teria folga (dono, 22/12/2026).
 */
export function decideClosing(input: {
  candidates: readonly ClosingCandidate[];
  prospects: readonly AdvanceCandidate[];
  asks: readonly AdvanceAsk[];
  capacityCbm: number;
  maxWeightKg: number | null;
  rules: ClosingRules;
  now: Date;
}): ClosingDecision {
  const { asks, capacityCbm, maxWeightKg, rules, now } = input;
  const today = now.toISOString().slice(0, 10);
  const usable = input.candidates.filter(closesAlone);
  if (!usable.length)
    return {
      action: "none",
      reason: input.candidates.length ? "incomplete" : "no_container",
    };
  const best = suggestBooking(usable, capacityCbm, maxWeightKg);
  if (!best) return { action: "none", reason: "no_container" };
  const { orderIds, plan } = best;
  const picked = usable.filter((c) => orderIds.includes(c.orderId));
  const inBase = new Set(usable.map((c) => c.orderId));
  // Os pedidos de adiantamento desta solicitação em construção.
  const mine = asks.filter(
    (a) =>
      a.status !== "cancelled" && a.baseOrderIds.some((i) => inBase.has(i)),
  );
  const accepted = mine.filter((a) => a.status === "accepted");
  const etd = latest(picked.map((c) => c.etd))!;
  const send = (reason: ClosingReason): ClosingDecision => ({
    action: "send",
    reason,
    orderIds,
    plan,
    // Com o adiantamento aceito, o ETD da solicitação é o novo.
    cargoReadyAt:
      reason === "advance"
        ? latest([etd, ...accepted.map((a) => a.requestedEtd)])
        : etd,
  });
  if (plan.containers >= MAX_BOOKING_CONTAINERS) return send("max");
  if (plan.containers >= 2) {
    // O Supplier que se comprometeu cumpriu: fecha.
    if (accepted.some((a) => orderIds.includes(a.orderId)))
      return send("advance");
    const dueAt = picked.map((c) => dayOf(c.dueAt)).sort()[0];
    // X dias antes do embarque limite (o Prazo de entrega mais cedo menos o
    // trânsito).
    const until = plusDays(dueAt, -(rules.transitDays + rules.slackDays));
    return until <= etd || until <= today
      ? send("deadline")
      : { action: "wait", reason: "deadline", until, orderIds, plan };
  }
  // Um container só.
  const values = picked.map((c) => c.valueUsd);
  if (values.reduce<number>((a, v) => a + (v ?? 0), 0) > rules.singleValueUsd)
    return send("value");
  /** Com estes pedidos a mais, dá outro container cheio? */
  const fillsAnother = (ids: ReadonlySet<string>) => {
    const extra = input.prospects
      .filter((p) => ids.has(p.orderId) && candidateComplete(p))
      .map((p) => ({
        ...p,
        // O que ainda não foi inspecionado segue o local da solicitação.
        supplierId: picked[0].supplierId,
        loadingAddress: picked[0].loadingAddress,
        destinationPort: picked[0].destinationPort,
        originPort: picked[0].originPort,
        category: picked[0].category,
      }));
    const all = suggestBooking([...usable, ...extra], capacityCbm, maxWeightKg);
    return !!all && all.plan.containers >= 2;
  };
  if (!mine.length) {
    const limit = plusDays(etd, rules.advanceWindowDays);
    const targets = input.prospects.filter(
      (p) =>
        candidateComplete(p) &&
        dayOf(p.etd) <= limit &&
        couldJoinGroup(picked[0], p),
    );
    const requestedEtd = plusDays(etd, rules.advanceEtdDays);
    const ids = new Set(targets.map((p) => p.orderId));
    // O novo ETD já passou: não há o que adiantar.
    if (requestedEtd < today || !ids.size || !fillsAnother(ids))
      return send("single");
    return {
      action: "ask",
      targets: [...ids],
      baseEtd: etd,
      requestedEtd,
      orderIds,
      plan,
    };
  }
  // O aceite só segura se o volume encher mesmo outro container, e até a
  // data da inspeção assumida + 1 dia (dono, 22/12/2026): a inspeção que não
  // foi aprovada até lá não prende a carga pronta.
  const holdsUntil = (a: AdvanceAsk) =>
    plusDays(a.inspectionAt ?? a.requestedEtd, ADVANCE_INSPECTION_GRACE_DAYS);
  const coming = accepted.filter(
    (a) => !inBase.has(a.orderId) && holdsUntil(a) >= today,
  );
  const pending = mine.filter(
    (a) => a.status === "pending" && Date.parse(a.dueAt) > now.getTime(),
  );
  const idsOf = (list: readonly AdvanceAsk[]) =>
    new Set(list.map((a) => a.orderId));
  if (pending.length && fillsAnother(idsOf([...coming, ...pending])))
    return {
      action: "wait",
      reason: "answer",
      until: dayOf(
        pending
          .map((a) => a.dueAt)
          .sort()
          .at(-1)!,
      ),
      orderIds,
      plan,
    };
  const until = latest(coming.map(holdsUntil));
  if (until && fillsAnother(idsOf(coming)))
    return { action: "wait", reason: "inspection", until, orderIds, plan };
  return send("single");
}

/* ------------------------------------------------------------------------ */
/* A resposta do agente de carga (dono, 22/12/2026)                          */
/* ------------------------------------------------------------------------ */

/** A resposta de uma solicitação enviada, pelo passo Booking dos pedidos. */
export const BOOKING_ANSWER_STATES = ["answer", "review", "confirmed"] as const;
export type BookingAnswerState = (typeof BOOKING_ANSWER_STATES)[number];

/**
 * "answer" enquanto algum pedido espera o booking (também o recusado),
 * "review" com a resposta esperando a Wellmix e "confirmed" com tudo validado.
 */
export function bookingAnswerState(
  statuses: readonly (string | null | undefined)[],
): BookingAnswerState {
  if (statuses.some((s) => s !== "submitted" && s !== "validated"))
    return "answer";
  return statuses.includes("submitted") ? "review" : "confirmed";
}

/** Até quando o agente responde; nulo sem envio ou sem agente. */
export function bookingAnswerDueOf(
  booking: {
    logisticsId: string | null;
    sentAt: string | null;
    answerDueAt?: string | null;
  },
  days: number,
): string | null {
  if (!booking.logisticsId) return null;
  if (booking.answerDueAt) return booking.answerDueAt;
  return booking.sentAt
    ? new Date(Date.parse(booking.sentAt) + days * 86_400_000).toISOString()
    : null;
}

/** O que o agente reservou, além do número e do documento. */
export interface BookingVoyage {
  vessel: string;
  etd: string;
  eta: string;
  cutoffAt: string | null;
}

/** O que não fecha nas datas do navio; nulo = tudo certo. */
export function voyageProblem(v: BookingVoyage): "eta" | "cutoff" | null {
  if (v.eta < v.etd) return "eta";
  if (v.cutoffAt && v.cutoffAt > v.etd) return "cutoff";
  return null;
}
