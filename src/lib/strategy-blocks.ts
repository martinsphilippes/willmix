import { brasiliaDay } from "@/lib/dates";
import { demandKind, isBookDemand } from "@/lib/purchase-demand";
import type { Request, RequestSchedule } from "@/lib/db/schema";
import { MAX_SCHEDULE_ROUNDS } from "@/lib/workflow/request-schedule";

/*
 * Blocos da Estratégia de compra (dono, 23/12/2026; docs/PURCHASE_DEMAND.md,
 * "Reposição em blocos por fornecedor e família"): as reposições que esperam
 * a cotação aparecem juntas por Fornecedor e Família. No bloco, cada linha é
 * um produto e cada coluna, uma data de entrega: a programação de compra. A
 * cotação sai do bloco, com as quantidades ajustadas para os containers
 * fecharem. Só as contas; a leitura do banco fica em
 * src/lib/services/strategy-blocks.ts.
 */

/** A demanda entra num bloco? A reposição de produto do cadastro. */
export const isBlockDemand = (
  d: Pick<Request, "productId" | "origin" | "customerId" | "bookingSource">,
) => !!d.productId && !isBookDemand(d) && demandKind(d) === "replenishment";

/** A chave do bloco, a mesma no endereço da tela. */
export const blockKey = (supplier: string | null, family: string | null) =>
  `${supplier || "sem"}~${family || "sem"}`;

export interface DemandRound {
  /** AAAA-MM-DD; vazia = a reposição não disse quando. */
  date: string;
  pieces: number;
}

/**
 * As entregas de uma demanda, em peças. Sem programação, uma entrega na data
 * desejada. `factor` = peças por unidade (demanda em caixas).
 */
export function demandRounds(
  d: Pick<Request, "quantity" | "schedule" | "desiredAt">,
  factor = 1,
): DemandRound[] {
  const items = d.schedule?.items ?? [];
  const single = (date: string) => [
    { date, pieces: Math.round(d.quantity * factor) },
  ];
  if (!items.length) return single(d.desiredAt ? brasiliaDay(d.desiredAt) : "");
  if (items.length === 1) return single(items[0].expectedAt.slice(0, 10));
  return items.map((i) => ({
    date: i.expectedAt.slice(0, 10),
    pieces: Math.round(i.quantity * factor),
  }));
}

/** A demanda no bloco: o produto e as entregas dela. */
export interface BlockDemand {
  id: string;
  number: number | null;
  productId: string;
  rounds: DemandRound[];
}

/** As datas do bloco, em ordem (a sem data primeiro). */
export const blockDates = (demands: readonly BlockDemand[]): string[] =>
  [...new Set(demands.flatMap((d) => d.rounds.map((r) => r.date)))].sort();

/** Peças de cada produto em cada data. */
export function blockPieces(
  demands: readonly BlockDemand[],
  dates: readonly string[],
): Map<string, number[]> {
  const out = new Map<string, number[]>();
  for (const d of demands) {
    const row = out.get(d.productId) ?? dates.map(() => 0);
    for (const r of d.rounds) {
      const at = dates.indexOf(r.date);
      if (at >= 0) row[at] += r.pieces;
    }
    out.set(d.productId, row);
  }
  return out;
}

export interface BlockSplit {
  /** Todas as entregas da demanda estão nas datas marcadas. */
  whole: BlockDemand[];
  /** Só parte das entregas está marcada: a reposição não se divide. */
  partial: BlockDemand[];
}

/** As demandas das datas marcadas; a reposição entra inteira ou não entra. */
export function splitByDates(
  demands: readonly BlockDemand[],
  included: ReadonlySet<string>,
): BlockSplit {
  const whole: BlockDemand[] = [];
  const partial: BlockDemand[] = [];
  for (const d of demands) {
    const hits = d.rounds.filter((r) => included.has(r.date)).length;
    if (hits === d.rounds.length) whole.push(d);
    else if (hits) partial.push(d);
  }
  return { whole, partial };
}

/** As datas sem repetir, em ordem: duas colunas na mesma data são uma entrega. */
export const mergeDates = (dates: readonly string[]): string[] =>
  [...new Set(dates)].sort();

/** As peças por coluna da tela somadas por data (`mergeDates`). */
export const mergePieces = (
  dates: readonly string[],
  merged: readonly string[],
  pieces: readonly number[],
): number[] =>
  merged.map((date) =>
    pieces.reduce((sum, n, i) => (dates[i] === date ? sum + n : sum), 0),
  );

/** O que a cotação do bloco leva de cada produto. */
export interface BlockPlanItem {
  productId: string;
  quantity: number;
  schedule: RequestSchedule | null;
}

/**
 * A programação de cada produto pelas colunas da tela: a mesma data em duas
 * colunas vira uma entrega só, e quantidade zero não gera entrega. Sem data
 * (só a coluna única), fica a quantidade sem programação.
 */
export function planItems(
  dates: readonly string[],
  rows: readonly { productId: string; pieces: readonly number[] }[],
): BlockPlanItem[] {
  const merged = mergeDates(dates);
  return rows
    .map(({ productId, pieces }): BlockPlanItem => {
      const list = mergePieces(dates, merged, pieces)
        .map((quantity, i) => ({ expectedAt: merged[i], quantity }))
        .filter((x) => x.quantity > 0);
      const quantity = list.reduce((sum, x) => sum + x.quantity, 0);
      if (!list.length || list.some((x) => !x.expectedAt))
        return { productId, quantity, schedule: null };
      return {
        productId,
        quantity,
        schedule: {
          firstDate: list[0].expectedAt,
          intervalDays: evenInterval(list.map((x) => x.expectedAt)),
          items: list.map((x, i) => ({ index: i + 1, ...x })),
        },
      };
    })
    .filter((i) => i.quantity > 0);
}

/** O intervalo em dias, quando é o mesmo entre todas as datas; senão 0. */
function evenInterval(dates: readonly string[]): number {
  const gaps = dates
    .slice(1)
    .map((d, i) =>
      Math.round(
        (Date.parse(`${d}T12:00:00Z`) - Date.parse(`${dates[i]}T12:00:00Z`)) /
          86_400_000,
      ),
    );
  return gaps.length && gaps.every((g) => g === gaps[0]) ? gaps[0] : 0;
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** O que há de errado com as datas marcadas; nulo quando estão boas. */
export function datesProblem(
  dates: readonly string[],
  today: string,
): "strategy_block_date" | "strategy_block_past" | null {
  // Entrega única sem data: vale, como na reposição aberta sem data.
  if (dates.length === 1 && !dates[0]) return null;
  if (
    dates.length > MAX_SCHEDULE_ROUNDS ||
    dates.some((d) => !DAY.test(d) || Number.isNaN(Date.parse(d)))
  )
    return "strategy_block_date";
  return dates.some((d) => d < today) ? "strategy_block_past" : null;
}
