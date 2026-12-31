import type { AgencyRate } from "@/lib/db/schema";

/*
 * Preços das agências por Situação e Tipo de embalagem (dono, 30/12/2026;
 * docs/AGENCY_RATES.md): as contas da comparação, sem depender do servidor.
 */

export const AGENCY_RATE_CURRENCIES = ["BRL", "USD", "CNY"] as const;

type Rate = Pick<
  AgencyRate,
  | "agencyId"
  | "packageStatus"
  | "packageType"
  | "price"
  | "currency"
  | "slaServices"
  | "slaMinutes"
>;

export const rateKey = (r: Pick<Rate, "packageStatus" | "packageType">) =>
  `${r.packageStatus}|${r.packageType}`;

/** A combinação tem valor ou SLA? */
export const isFilled = (r: Rate) => r.price !== null || r.slaMinutes !== null;

/** Minutos por serviço: 4 serviços em 60 minutos = 15. */
export const minutesPerService = (r: Rate) =>
  r.slaMinutes && r.slaServices ? r.slaMinutes / r.slaServices : null;

export interface BestOf<T> {
  key: string;
  packageStatus: string;
  packageType: string;
  /** O preenchido de cada agência nesta combinação. */
  rates: T[];
  /** O menor valor (mais de uma, no empate). */
  bestPrice: T[];
  /** O menor tempo por serviço. */
  bestSla: T[];
}

const lowest = <T>(rows: T[], value: (row: T) => number | null): T[] => {
  const scored = rows.flatMap((row) => {
    const n = value(row);
    return n === null ? [] : [{ row, n }];
  });
  const min = Math.min(...scored.map((x) => x.n));
  return scored.filter((x) => x.n === min).map((x) => x.row);
};

/**
 * Uma linha por combinação preenchida, com o melhor valor e o melhor SLA.
 * O valor em outra moeda se compara em reais (`toBrl`); sem cotação dela, o
 * valor aparece e não disputa.
 */
export function compareRates<T extends Rate>(
  rows: readonly T[],
  toBrl: (price: number, currency: string) => number | null,
): BestOf<T>[] {
  const groups = new Map<string, T[]>();
  for (const r of rows)
    if (isFilled(r))
      groups.set(rateKey(r), [...(groups.get(rateKey(r)) ?? []), r]);
  return [...groups].map(([key, rates]) => ({
    key,
    packageStatus: rates[0]!.packageStatus,
    packageType: rates[0]!.packageType,
    rates,
    bestPrice: lowest(rates, (r) =>
      r.price === null ? null : toBrl(r.price, r.currency ?? "BRL"),
    ),
    bestSla: lowest(rates, minutesPerService),
  }));
}

/** Por agência: quantas preencheu e em quantas tem o melhor valor e SLA. */
export function scoreAgencies(compared: readonly BestOf<Rate>[]) {
  const out = new Map<
    string,
    { filled: number; bestPrice: number; bestSla: number }
  >();
  const add = (id: string, field: "filled" | "bestPrice" | "bestSla") => {
    const row = out.get(id) ?? { filled: 0, bestPrice: 0, bestSla: 0 };
    row[field] += 1;
    out.set(id, row);
  };
  for (const c of compared) {
    c.rates.forEach((r) => add(r.agencyId, "filled"));
    c.bestPrice.forEach((r) => add(r.agencyId, "bestPrice"));
    c.bestSla.forEach((r) => add(r.agencyId, "bestSla"));
  }
  return out;
}
