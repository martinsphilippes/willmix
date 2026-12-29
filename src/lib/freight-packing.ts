import type { FreightPackingRow } from "@/lib/db/schema";

/*
 * O espelho do packing list da Solicitação de Container (dono, 24/12/2026;
 * docs/FREIGHT_BOOKING.md, seção 9): as contas, sem banco.
 */

const round = (n: number, places: number) => {
  const f = 10 ** places;
  return Math.round(n * f) / f;
};

/**
 * Reparte um total inteiro (caixas) pelos pesos (peças), sem perder nem
 * sobrar: cada um leva a parte inteira e o que sobra vai aos maiores restos.
 */
export function shareWhole(
  total: number,
  weights: readonly number[],
): number[] {
  const sum = weights.reduce((a, w) => a + w, 0);
  if (!sum) return weights.map(() => 0);
  const exact = weights.map((w) => (total * w) / sum);
  const out = exact.map(Math.floor);
  const rest = total - out.reduce((a, n) => a + n, 0);
  exact
    .map((e, i) => ({ i, r: e - out[i] }))
    .sort((a, b) => b.r - a.r || a.i - b.i)
    .slice(0, rest)
    .forEach(({ i }) => out[i]++);
  return out;
}

/** Os dados da caixa do produto e quantas caixas ele leva. */
export interface PackingLoad {
  cartons: number | null;
  masterQty: number | null;
  netUnitKg: number | null;
  grossUnitKg: number | null;
  cbmPerCarton: number | null;
}

/**
 * Caixas, pesos e CBM de cada variação do produto: a parte dela no total das
 * caixas (o mesmo que a Inspeção aprovou), pelas peças. Falta um dado: nulo.
 */
export function packingShares(load: PackingLoad, pieces: readonly number[]) {
  const all = pieces.reduce((a, n) => a + n, 0);
  const { cartons, masterQty, netUnitKg, grossUnitKg, cbmPerCarton } = load;
  const boxes = cartons === null ? null : shareWhole(cartons, pieces);
  const boxed = cartons && masterQty ? cartons * masterQty : null;
  const part = (total: number | null, n: number, places: number) =>
    total === null || !all ? null : round((total * n) / all, places);
  return pieces.map((n, i) => ({
    pieces: n,
    cartons: boxes?.[i] ?? null,
    netKg: part(boxed && netUnitKg ? boxed * netUnitKg : null, n, 3),
    grossKg: part(boxed && grossUnitKg ? boxed * grossUnitKg : null, n, 3),
    cbm: part(cartons && cbmPerCarton ? cartons * cbmPerCarton : null, n, 4),
  }));
}

/** O total de uma coluna; nulo se faltar em alguma linha (não chuta). */
const totalOf = (
  rows: readonly FreightPackingRow[],
  of: (r: FreightPackingRow) => number | null,
  places: number,
) =>
  rows.length && rows.every((r) => of(r) !== null)
    ? round(
        rows.reduce((a, r) => a + of(r)!, 0),
        places,
      )
    : null;

export const packingTotals = (rows: readonly FreightPackingRow[]) => ({
  pieces: rows.reduce((a, r) => a + r.pieces, 0),
  cartons: totalOf(rows, (r) => r.cartons, 0),
  netKg: totalOf(rows, (r) => r.netKg, 3),
  grossKg: totalOf(rows, (r) => r.grossKg, 3),
  cbm: totalOf(rows, (r) => r.cbm, 4),
});

/** Valor da linha na invoice (USD): Preço/kg × peso líquido. */
export const packingValue = (r: FreightPackingRow): number | null =>
  r.pricePerKg !== null && r.netKg !== null
    ? round(r.pricePerKg * r.netKg, 2)
    : null;

/** Valor da invoice (USD); nulo enquanto faltar o de algum produto. */
export const invoiceValue = (
  rows: readonly FreightPackingRow[],
): number | null => totalOf(rows, packingValue, 2);

/** Os produtos sem Preço/kg no cadastro (o código e o nome). */
export const packingWithoutPrice = (rows: readonly FreightPackingRow[]) => [
  ...new Map(
    rows
      .filter((r) => r.pricePerKg === null)
      .map((r) => [r.productId ?? r.itemId, r.code ?? r.name]),
  ).values(),
];
