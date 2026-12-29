/*
 * Composição de containers da Nova solicitação (dono, 15/11/2026;
 * docs/ORDER_TERMS.md seção 8): por programação, os produtos do pedido
 * enchem os containers em ordem (o 1º produto primeiro), em caixas master
 * inteiras, pelo CBM da caixa. Cada container de cada programação tem a
 * ocupação (soma das caixas dos produtos dentro dele) e a de cada produto.
 */

export interface CompositionItem {
  /** Chave estável da linha de produto do formulário. */
  key: string;
  name: string;
  /** Peças por caixa master; sem ela não há como saber as caixas. */
  masterCartonQty: number | null;
  /** CBM de uma caixa master. */
  cbmPerCarton: number | null;
  /** Peças em cada programação (índice = programação). */
  pieces: number[];
}

export interface CompositionShare {
  key: string;
  name: string;
  cartons: number;
  cbm: number;
  /** Fração do container (0 a 1). */
  share: number;
}

export interface CompositionCell {
  cbm: number;
  /** Fração do container ocupada (0 a 1). */
  share: number;
  products: CompositionShare[];
}

export interface CompositionRow {
  /** Container nº (1, 2…) dentro de cada programação. */
  n: number;
  /** Uma célula por programação; nula = a programação não usa este container. */
  cells: Array<CompositionCell | null>;
}

export interface Composition {
  rounds: number;
  capacityCbm: number;
  rows: CompositionRow[];
  /** Produtos sem caixa master ou CBM (ficam fora da conta). */
  missing: string[];
  /** Produtos cuja caixa não cabe no container. */
  tooBig: string[];
}

const r4 = (n: number) => Math.round(n * 10_000) / 10_000;
const pos = (n: number | null | undefined): n is number =>
  typeof n === "number" && Number.isFinite(n) && n > 0;

/** Os containers de cada programação, enchidos produto a produto. */
export function containerComposition(
  items: readonly CompositionItem[],
  rounds: number,
  capacityCbm: number,
): Composition {
  const missing: string[] = [];
  const tooBig: string[] = [];
  const usable = items.filter((item) => {
    if (!item.pieces.some((p) => p > 0)) return false;
    if (!pos(item.masterCartonQty) || !pos(item.cbmPerCarton)) {
      missing.push(item.name);
      return false;
    }
    if (item.cbmPerCarton > capacityCbm + 1e-9) {
      tooBig.push(item.name);
      return false;
    }
    return true;
  });
  // Por programação: a lista de containers, cada um com os produtos dentro.
  const perRound: CompositionCell[][] = [];
  for (let r = 0; r < rounds; r++) {
    const containers: CompositionCell[] = [];
    let current: CompositionCell | null = null;
    for (const item of usable) {
      const pieces = item.pieces[r] ?? 0;
      if (!(pieces > 0)) continue;
      let left = Math.ceil(pieces / item.masterCartonQty! - 1e-9);
      const cbm = item.cbmPerCarton!;
      while (left > 0) {
        if (!current || capacityCbm - current.cbm < cbm - 1e-9) {
          current = { cbm: 0, share: 0, products: [] };
          containers.push(current);
        }
        const fit = Math.floor((capacityCbm - current.cbm) / cbm + 1e-9);
        const take = Math.min(fit, left);
        const share = current.products.find((p) => p.key === item.key);
        if (share) {
          share.cartons += take;
          share.cbm = r4(share.cartons * cbm);
        } else
          current.products.push({
            key: item.key,
            name: item.name,
            cartons: take,
            cbm: r4(take * cbm),
            share: 0,
          });
        current.cbm = r4(current.cbm + take * cbm);
        left -= take;
      }
    }
    for (const c of containers) {
      c.share = c.cbm / capacityCbm;
      for (const p of c.products) p.share = p.cbm / capacityCbm;
    }
    perRound.push(containers);
  }
  const most = Math.max(0, ...perRound.map((c) => c.length));
  const rows: CompositionRow[] = Array.from({ length: most }, (_, i) => ({
    n: i + 1,
    cells: perRound.map((c) => c[i] ?? null),
  }));
  return { rounds, capacityCbm, rows, missing, tooBig };
}

/**
 * Ocupação arredondada no percentual inteiro (dono, 16/12/2026): é a que se
 * mostra e a que vale na trava dos 98% e no "cheio" (99,5% = 100%).
 */
export const roundShare = (share: number) => Math.round(share * 100) / 100;

/**
 * Ocupação para mostrar, sem casas e arredondada (dono, 16/12/2026): "26"
 * (de 0,262), "100" (de 0,996); "<1" para quase nada.
 */
export function sharePercent(share: number, locale?: string): string {
  void locale;
  const pct = Math.round(share * 100);
  return share > 0 && pct < 1 ? "<1" : String(pct);
}

/**
 * Ocupação mínima de cada container para a encomenda ou a reposição ser
 * criada (dono, 07/12/2026): abaixo disto não envia; entre isto e 100%,
 * avisa e deixa "Enviar assim mesmo".
 */
export const MIN_CONTAINER_SHARE = 0.98;

export interface OccupancyShort {
  /** Programação (1, 2…). */
  round: number;
  /** Container nº dentro da programação. */
  n: number;
  share: number;
  /** m³ livres no container. */
  freeCbm: number;
  /** Caixas master de cada produto do pedido que ainda cabem nele. */
  fits: Array<{ key: string; name: string; cartons: number }>;
}

export interface OccupancyCheck {
  /** Containers abaixo do mínimo: a solicitação não é criada. */
  blocked: OccupancyShort[];
  /** Containers no mínimo, mas abaixo de 100%: aviso com "Enviar assim mesmo". */
  partial: OccupancyShort[];
}

/** Quantos containers cada programação leva (o incompleto conta um). */
export const containersPerRound = (composition: Composition): number[] =>
  Array.from(
    { length: Math.max(0, ...composition.rows.map((r) => r.cells.length)) },
    (_, i) => composition.rows.filter((row) => row.cells[i]).length,
  );

/** Confere a ocupação de cada container de cada programação. */
export function occupancyCheck(
  composition: Composition,
  items: readonly CompositionItem[],
): OccupancyCheck {
  const blocked: OccupancyShort[] = [];
  const partial: OccupancyShort[] = [];
  const usable = items.filter(
    (i) =>
      pos(i.masterCartonQty) &&
      pos(i.cbmPerCarton) &&
      i.cbmPerCarton <= composition.capacityCbm + 1e-9 &&
      i.pieces.some((p) => p > 0),
  );
  for (const row of composition.rows)
    row.cells.forEach((cell, r) => {
      // Cheio e o mínimo pela ocupação arredondada em duas casas.
      if (!cell || roundShare(cell.share) >= 1) return;
      const freeCbm = r4(Math.max(0, composition.capacityCbm - cell.cbm));
      const fits = usable
        .map((i) => ({
          key: i.key,
          name: i.name,
          cartons: Math.floor(freeCbm / i.cbmPerCarton! + 1e-9),
        }))
        .filter((f) => f.cartons > 0);
      const short = {
        round: r + 1,
        n: row.n,
        share: cell.share,
        freeCbm,
        fits,
      };
      (roundShare(cell.share) >= MIN_CONTAINER_SHARE ? partial : blocked).push(
        short,
      );
    });
  const order = (a: OccupancyShort, b: OccupancyShort) =>
    a.round - b.round || a.n - b.n;
  return { blocked: blocked.sort(order), partial: partial.sort(order) };
}
