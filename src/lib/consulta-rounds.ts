import {
  addDaysIso,
  type RequestSchedule,
} from "@/lib/workflow/request-schedule";

/*
 * Programações da Consulta pela data (dono, 10/12/2026;
 * docs/SUPPLIER_REQUESTS.md, "Gestão da consulta e ajuste dos containers"):
 * a Composição de containers da Seleção de itens e a do modal "Containers e
 * programações" da Consulta somam os produtos pela mesma regra. A
 * programação de cada produto entra na coluna da data dela (duas datas
 * iguais = a mesma programação); a entrega única (sem data) entra na
 * primeira. Antes, a Seleção somava pela posição (a 1ª de um produto com a
 * 1ª do outro, mesmo em datas diferentes), e as duas telas não batiam.
 */

export interface DatedPieces {
  /** Quantidade de cada programação, na ordem. */
  pieces: number[];
  /** Data (AAAA-MM-DD) de cada programação; vazia na entrega única. */
  dates: string[];
}

export interface AlignedRounds {
  /** As datas de todas as programações, em ordem (vazia: só entrega única). */
  dates: string[];
  /** Por produto, a quantidade em cada coluna de `dates` (0 onde não tem). */
  pieces: number[][];
  /** Por produto, se tem entrega em cada coluna. */
  present: boolean[][];
}

/** Alinha as programações de vários produtos pela data. */
export function alignRoundsByDate(rows: readonly DatedPieces[]): AlignedRounds {
  const dated = (r: DatedPieces) =>
    r.dates.length === r.pieces.length && r.dates.every(Boolean);
  const dates = [
    ...new Set(rows.flatMap((r) => (dated(r) ? r.dates : []))),
  ].sort();
  const width = Math.max(1, dates.length);
  const pieces: number[][] = [];
  const present: boolean[][] = [];
  for (const r of rows) {
    const q = Array.from({ length: width }, () => 0);
    const p = Array.from({ length: width }, () => false);
    if (dated(r) && r.pieces.length) {
      r.pieces.forEach((n, i) => {
        const at = dates.indexOf(r.dates[i]);
        q[at] += n;
        p[at] = true;
      });
    } else if (r.pieces.length) {
      // Sem data: a entrega única (ou a programação sem data) vai, pela
      // ordem, a partir da primeira coluna.
      r.pieces.forEach((n, i) => {
        const at = Math.min(i, width - 1);
        q[at] += n;
        p[at] = true;
      });
    }
    pieces.push(q);
    present.push(p);
  }
  return { dates, pieces, present };
}

/**
 * A programação com a 1ª data e/ou o intervalo novos: as mesmas quantidades,
 * cada data = 1ª data + intervalo × posição. Nula sem programação.
 */
export function reschedule(
  schedule: RequestSchedule | null | undefined,
  change: { firstDate?: string | null; intervalDays?: number | null },
): RequestSchedule | null {
  if (!schedule?.items.length) return null;
  const firstDate =
    change.firstDate || schedule.firstDate || schedule.items[0].expectedAt;
  const intervalDays =
    change.intervalDays !== undefined && change.intervalDays !== null
      ? change.intervalDays
      : inferInterval(schedule);
  return {
    ...schedule,
    firstDate,
    intervalDays,
    items: schedule.items.map((it, i) => ({
      ...it,
      expectedAt: addDaysIso(firstDate, intervalDays * i),
    })),
  };
}

/** O intervalo gravado; sem ele, o das duas primeiras datas. */
export function inferInterval(schedule: RequestSchedule): number {
  if (schedule.intervalDays > 0) return schedule.intervalDays;
  const [a, b] = schedule.items;
  if (!a || !b) return 0;
  const days = Math.round(
    (Date.parse(`${b.expectedAt}T12:00:00Z`) -
      Date.parse(`${a.expectedAt}T12:00:00Z`)) /
      86_400_000,
  );
  return days > 0 ? days : 0;
}

/**
 * Caixas master de um percentual do container (o ajuste fino linha a linha
 * do modal da Consulta): caixas inteiras que ocupam o percentual mais perto
 * do digitado. Nulo sem caixa ou CBM.
 */
export function cartonsForShare(
  percent: number,
  capacityCbm: number,
  cbmPerCarton: number | null,
): number | null {
  if (!cbmPerCarton || cbmPerCarton <= 0 || !(capacityCbm > 0)) return null;
  if (!Number.isFinite(percent) || percent <= 0) return 0;
  return Math.max(
    0,
    Math.round(((percent / 100) * capacityCbm) / cbmPerCarton),
  );
}

/** O valor mais comum (o primeiro na ordem, no empate); nulo sem nenhum. */
export function mostCommon<T extends string | number>(
  values: readonly T[],
): T | null {
  const count = new Map<T, number>();
  for (const v of values) count.set(v, (count.get(v) ?? 0) + 1);
  let best: T | null = null;
  let max = 0;
  for (const [v, n] of count)
    if (n > max) {
      best = v;
      max = n;
    }
  return best;
}
