import {
  containerComposition,
  MIN_CONTAINER_SHARE,
  roundShare,
} from "@/lib/container-composition";

/*
 * Solicitação de Booking (dono, 21/12/2026; docs/FREIGHT_BOOKING.md). Regras
 * puras, sem banco:
 *
 * - o pedido inspecionado entra no Booking com a ação da Wellmix, que junta
 *   pedidos num pedido de reserva ao agente de carga;
 * - uma solicitação é de um Supplier, um porto de origem e uma família só
 *   (`groupKeyOf`);
 * - marítimo: de 1 a 5 containers inteiros, cada um com pelo menos 98%
 *   (`bookingPlan`), pelas caixas master de cada produto;
 * - a sugestão (`suggestBooking`) procura o maior número de containers
 *   cheios, com os pedidos mais antigos primeiro;
 * - oportunidade: pedido do mesmo grupo com a inspeção prevista em até 7
 *   dias (em pré-produção) ou com o sinal a pagar.
 */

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
}

/** Um pedido que pode entrar numa solicitação. */
export interface BookingCandidate {
  orderId: string;
  orderNumber: number;
  supplierId: string | null;
  originPort: string | null;
  familyCode: string | null;
  /** Data de entrega (ETD) ou, sem ela, o dia da inspeção (ISO). */
  readyAt: string | null;
  inspectedAt: string | null;
  lines: BookingLineInput[];
}

const pos = (n: number | null | undefined): n is number =>
  typeof n === "number" && Number.isFinite(n) && n > 0;
const r4 = (n: number) => Math.round(n * 10_000) / 10_000;

/** Supplier, porto de origem e família: o que não se mistura. */
export const groupKeyOf = (
  c: Pick<BookingCandidate, "supplierId" | "originPort" | "familyCode">,
) => `${c.supplierId ?? "-"}|${c.originPort ?? "-"}|${c.familyCode ?? "-"}`;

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

export type BookingProblem =
  | "empty"
  | "mixed_group"
  | "missing_packing"
  | "too_big"
  | "over_max"
  | "under_min";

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
  problems: BookingProblem[];
  ok: boolean;
}

/**
 * Os containers dos pedidos escolhidos: as caixas master enchem os
 * containers em ordem, as maiores primeiro (a mesma conta da Composição de
 * containers do portal). Vale com 1 a 5 containers, todos com 98% ou mais,
 * e os pedidos do mesmo grupo.
 */
export function bookingPlan(
  picked: readonly BookingCandidate[],
  capacityCbm: number,
  max = MAX_BOOKING_CONTAINERS,
): BookingPlan {
  const problems: BookingProblem[] = [];
  if (!picked.length) problems.push("empty");
  if (new Set(picked.map(groupKeyOf)).size > 1) problems.push("mixed_group");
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
  return {
    totalCbm,
    cartons: lines.reduce((a, l) => a + l.cartons!, 0),
    shares,
    containers: shares.length,
    missingCbm: shares.length
      ? r4(Math.max(0, (MIN_CONTAINER_SHARE - last) * capacityCbm))
      : r4(MIN_CONTAINER_SHARE * capacityCbm),
    freeCbm: shares.length ? r4(Math.max(0, (1 - last) * capacityCbm)) : 0,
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
      const plan = bookingPlan(chosen, capacityCbm, max);
      if (plan.ok && plan.containers === containers)
        return { orderIds: chosen.map((c) => c.orderId), plan };
    }
  }
  return null;
}

export interface BookingProspect {
  orderId: string;
  orderNumber: number;
  groupKey: string;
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
  groupKey: string,
  prospects: readonly BookingProspect[],
  now: Date,
  days = OPPORTUNITY_DAYS,
): BookingProspect[] {
  const limit = now.getTime() + days * 86_400_000;
  return prospects
    .filter(
      (p) =>
        p.groupKey === groupKey &&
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
