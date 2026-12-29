import { MIN_CONTAINER_SHARE } from "@/lib/container-composition";
import {
  bookingPlan,
  fullContainersOf,
  MAX_BOOKING_CONTAINERS,
  type BookingCandidate,
  type BookingPlan,
} from "@/lib/freight-booking";

/*
 * Dividir o plano em uma ou mais Solicitações de Container (dono, 23/12/2026;
 * docs/FREIGHT_BOOKING.md, seção 8). A Wellmix diz só quantos containers
 * ficam em cada uma; o portal reparte a carga das inspeções marcadas por
 * produto, juntando o mesmo produto de inspeções diferentes e cortando o
 * mínimo de produtos. Com uma só, vão os containers cheios e o resto fica na
 * fila. Regras puras, usadas pela tela e pelo servidor.
 */

/** Solicitações de uma vez, no máximo. */
export const MAX_SPLIT_BOOKINGS = 10;
/** Containers do plano todo, no máximo. */
export const MAX_SPLIT_CONTAINERS = MAX_SPLIT_BOOKINGS * MAX_BOOKING_CONTAINERS;

/** Um produto dentro de uma inspeção. */
export interface LoadUnit {
  /** O item do produto na inspeção; nulo = a inspeção vai inteira. */
  lineKey: string | null;
  orderId: string;
  /** O produto, o mesmo em todas as inspeções do pedido. */
  productKey: string;
  name: string;
  cartons: number;
  cbmPerCarton: number;
  grossKgPerCarton: number | null;
  masterQty: number | null;
  /**
   * Valor de compra em USD das peças do produto na inspeção (dono,
   * 28/12/2026); nulo sem preço ou para quem não o vê.
   */
  valueUsd?: number | null;
  /** Peças do produto na inspeção (a conta do valor unitário). */
  pieces?: number | null;
}

export type SplittableCandidate = BookingCandidate & { units: LoadUnit[] };

export interface LoadTake {
  unit: LoadUnit;
  cartons: number;
}

export interface SplitLoad {
  containers: number;
  takes: LoadTake[];
  plan: BookingPlan;
}

export interface SplitResult {
  loads: SplitLoad[];
  /** O que não enche outro container: fica na fila. */
  rest: LoadTake[];
  restCbm: number;
  /** Produtos que ficaram em mais de um lugar. */
  cutProducts: number;
  ok: boolean;
}

const UNIT = 0.01;
/** O mínimo pela ocupação arredondada (97,5% já mostra 98%). */
const MIN = MIN_CONTAINER_SHARE - 0.005;
const cbmOf = (takes: readonly LoadTake[]) =>
  takes.reduce((a, t) => a + t.cartons * t.unit.cbmPerCarton, 0);

/** Os containers cheios que os marcados dão, sem o limite de 5. */
export const splittableContainers = (
  picked: readonly SplittableCandidate[],
  capacityCbm: number,
) =>
  fullContainersOf(
    cbmOf(
      picked.flatMap((c) =>
        c.units.map((unit) => ({ unit, cartons: unit.cartons })),
      ),
    ),
    capacityCbm,
    MAX_SPLIT_CONTAINERS,
  );

/** A inspeção só com o que vai na carga, na forma em que a fila a lê. */
function candidatesOf(
  picked: readonly SplittableCandidate[],
  takes: readonly LoadTake[],
): BookingCandidate[] {
  return picked.flatMap((c) => {
    const mine = takes.filter((t) => t.unit.orderId === c.orderId);
    if (!mine.length) return [];
    // Inteira: as linhas dela mesma.
    if (
      c.units.every((u) =>
        mine.some((t) => t.unit === u && t.cartons === u.cartons),
      )
    )
      return [c];
    const cartons = mine.reduce((a, t) => a + t.cartons, 0);
    const kg = mine.reduce<number | null>(
      (a, t) =>
        a === null || t.unit.grossKgPerCarton === null
          ? null
          : a + t.cartons * t.unit.grossKgPerCarton,
      0,
    );
    return [
      {
        ...c,
        lines: [
          {
            itemId: `${c.orderId}:shipping`,
            name: mine.map((t) => t.unit.name).join(", "),
            cartons,
            cbmPerCarton: Math.round(cbmOf(mine) * 1e4) / 1e4 / cartons,
            grossKgPerCarton: kg === null ? null : kg / cartons,
          },
        ],
      },
    ];
  });
}

interface Product {
  key: string;
  takes: LoadTake[];
  cuttable: boolean;
}

/**
 * O conjunto de produtos inteiros de maior volume até `hi`; volta os índices.
 * Volume arredondado para cima: nunca passa do container.
 */
function bestSubset(products: readonly Product[], hi: number): Set<number> {
  const size = Math.floor(hi / UNIT + 1e-6) + 1;
  // O último produto que chegou a cada soma (-1 = soma impossível).
  const by = new Int32Array(size).fill(-1);
  by[0] = -2;
  const vols = products.map((p) => Math.ceil(cbmOf(p.takes) / UNIT - 1e-6));
  let top = 0;
  vols.forEach((v, i) => {
    for (let s = size - 1; s >= v; s--)
      if (by[s] === -1 && by[s - v] !== -1 && by[s - v] !== i) {
        by[s] = i;
        if (s > top) top = s;
      }
  });
  const out = new Set<number>();
  for (let s = top; s > 0; s -= vols[by[s]]) out.add(by[s]);
  return out;
}

/** Tira do produto as caixas que cabem em `gap`; volta o que saiu. */
function cut(product: Product, gap: number): LoadTake[] {
  const out: LoadTake[] = [];
  const left: LoadTake[] = [];
  for (const t of product.takes) {
    const n = Math.min(
      t.cartons,
      Math.max(0, Math.floor(gap / t.unit.cbmPerCarton + 1e-9)),
    );
    if (n > 0) out.push({ unit: t.unit, cartons: n });
    if (n < t.cartons) left.push({ unit: t.unit, cartons: t.cartons - n });
    gap -= n * t.unit.cbmPerCarton;
  }
  product.takes = left;
  return out;
}

/** Enche as solicitações na ordem dada; `slack` é a folga das caixas. */
function pack(
  all: readonly Product[],
  sizes: readonly number[],
  capacityCbm: number,
  slack: number,
): { loads: LoadTake[][]; rest: LoadTake[] } {
  let left = all.map((p) => ({ ...p, takes: [...p.takes] }));
  const total = left.reduce((a, p) => a + cbmOf(p.takes), 0);
  const wanted = sizes.reduce((a, n) => a + n, 0) * capacityCbm;
  let after = wanted;
  const loads = sizes.map((n) => {
    after -= n * capacityCbm;
    const now = left.reduce((a, p) => a + cbmOf(p.takes), 0);
    const hi = n * (capacityCbm - slack);
    // Quando tudo cabe no pedido, o que esta não levar tem de caber nas outras.
    const lo = Math.max(
      (n - 1 + MIN) * capacityCbm,
      total <= wanted + 1e-6 ? now - after : 0,
    );
    const whole = bestSubset(left, hi);
    const takes = left.flatMap((p, i) => (whole.has(i) ? p.takes : []));
    left = left.filter((_, i) => !whole.has(i));
    if (cbmOf(takes) < lo - 1e-6) {
      // Um produto só é cortado: o maior dos que sobraram.
      const filler = left
        .filter((p) => p.cuttable)
        .sort((a, b) => cbmOf(b.takes) - cbmOf(a.takes))[0];
      if (filler) takes.push(...cut(filler, hi - cbmOf(takes)));
      left = left.filter((p) => p.takes.length);
    }
    return takes;
  });
  return { loads, rest: left.flatMap((p) => p.takes) };
}

/** As ordens diferentes de encher as solicitações (até 60). */
function orders(sizes: readonly number[]): number[][] {
  const out: number[][] = [];
  const walk = (path: number[], left: number[]) => {
    if (out.length >= 60) return;
    if (!left.length) return void out.push(path);
    const seen = new Set<number>();
    for (const i of left) {
      if (seen.has(sizes[i])) continue;
      seen.add(sizes[i]);
      walk(
        [...path, i],
        left.filter((x) => x !== i),
      );
    }
  };
  walk(
    [],
    sizes.map((_, i) => i),
  );
  return out;
}

/** O resultado de uma repartição: o plano de cada solicitação e o que sobra. */
function resultOf(
  picked: readonly SplittableCandidate[],
  sizes: readonly number[],
  packed: readonly LoadTake[][],
  rest: LoadTake[],
  capacityCbm: number,
  maxWeightKg: number | null,
): SplitResult {
  const loads = sizes.map((containers, i): SplitLoad => {
    const takes = packed[i] ?? [];
    return {
      containers,
      takes,
      plan: bookingPlan(candidatesOf(picked, takes), capacityCbm, maxWeightKg),
    };
  });
  return {
    loads,
    rest,
    restCbm: Math.round(cbmOf(rest) * 1e4) / 1e4,
    cutProducts: spread([...packed, rest], (t) => t.unit.productKey).length,
    ok: loads.every((l) => l.plan.ok && l.plan.containers === l.containers),
  };
}

/** Em quantos lugares ficou o que se dividiu. */
function spread(places: readonly LoadTake[][], key: (t: LoadTake) => string) {
  const n = new Map<string, number>();
  for (const place of places)
    for (const k of new Set(place.map(key))) n.set(k, (n.get(k) ?? 0) + 1);
  return [...n.values()].filter((v) => v > 1);
}

/* ------------------------------------------------------------------------ */
/* A divisão mudada à mão (dono, 28/12/2026)                                 */
/* ------------------------------------------------------------------------ */

/** As caixas de um produto de uma inspeção num lugar da divisão. */
export interface ManualTake {
  orderId: string;
  lineKey: string | null;
  cartons: number;
}
/** Um lugar por solicitação, na ordem delas, e por último a fila. */
export type ManualSplit = ManualTake[][];

export const manualOf = (result: SplitResult): ManualSplit =>
  [...result.loads.map((l) => l.takes), result.rest].map((takes) =>
    takes.map((t) => ({
      orderId: t.unit.orderId,
      lineKey: t.unit.lineKey,
      cartons: t.cartons,
    })),
  );

const unitKey = (u: { orderId: string; lineKey: string | null }) =>
  `${u.orderId}|${u.lineKey ?? ""}`;

/**
 * Passa caixas de um produto de um lugar para outro (uma solicitação ou a
 * fila). O produto que vem de mais de uma inspeção sai na ordem em que está; a
 * inspeção que não se divide (`lineKey` nulo) só vai inteira.
 */
export function moveCartons(
  split: ManualSplit,
  productUnits: readonly Pick<LoadUnit, "orderId" | "lineKey">[],
  from: number,
  to: number,
  cartons: number,
): ManualSplit {
  if (from === to || !split[from] || !split[to] || !(cartons > 0)) return split;
  const keys = new Set(productUnits.map(unitKey));
  const next = split.map((p) => p.map((t) => ({ ...t })));
  let left = Math.floor(cartons);
  for (const take of next[from]) {
    if (left <= 0) break;
    if (!keys.has(unitKey(take))) continue;
    const n = Math.min(take.cartons, left);
    if (take.lineKey === null && n < take.cartons) continue;
    take.cartons -= n;
    left -= n;
    const there = next[to].find((t) => unitKey(t) === unitKey(take));
    if (there) there.cartons += n;
    else next[to].push({ ...take, cartons: n });
  }
  return next.map((p) => p.filter((t) => t.cartons > 0));
}

/**
 * A divisão mudada à mão, conferida: todas as caixas de cada produto, nem uma
 * a mais nem a menos, e a inspeção que não se divide num lugar só. Nula quando
 * não bate com os marcados.
 */
export function splitFromManual(
  picked: readonly SplittableCandidate[],
  sizes: readonly number[],
  split: ManualSplit,
  capacityCbm: number,
  maxWeightKg: number | null = null,
): SplitResult | null {
  if (
    !validSizes(picked, sizes, capacityCbm) ||
    split.length !== sizes.length + 1
  )
    return null;
  const units = new Map(
    picked.flatMap((c) => c.units).map((u) => [unitKey(u), u]),
  );
  const given = new Map<string, number>();
  const places: LoadTake[][] = [];
  for (const place of split) {
    const takes: LoadTake[] = [];
    for (const t of place) {
      const unit = units.get(unitKey(t));
      if (!unit || !Number.isInteger(t.cartons) || t.cartons <= 0) return null;
      if (unit.lineKey === null && t.cartons !== unit.cartons) return null;
      if (takes.some((x) => x.unit === unit)) return null;
      given.set(unitKey(t), (given.get(unitKey(t)) ?? 0) + t.cartons);
      takes.push({ unit, cartons: t.cartons });
    }
    places.push(takes);
  }
  if ([...units].some(([key, u]) => given.get(key) !== u.cartons)) return null;
  return resultOf(
    picked,
    sizes,
    places.slice(0, -1),
    places.at(-1)!,
    capacityCbm,
    maxWeightKg,
  );
}

const validSizes = (
  picked: readonly SplittableCandidate[],
  sizes: readonly number[],
  capacityCbm: number,
) =>
  picked.length > 0 &&
  capacityCbm > 0 &&
  sizes.length >= 1 &&
  sizes.length <= MAX_SPLIT_BOOKINGS &&
  sizes.every(
    (n) => Number.isInteger(n) && n >= 1 && n <= MAX_BOOKING_CONTAINERS,
  );

/** Reparte os marcados em solicitações com estes containers cada. */
export function splitBooking(
  picked: readonly SplittableCandidate[],
  sizes: readonly number[],
  capacityCbm: number,
  maxWeightKg: number | null = null,
): SplitResult | null {
  if (!validSizes(picked, sizes, capacityCbm)) return null;
  const byKey = new Map<string, Product>();
  for (const unit of picked.flatMap((c) => c.units)) {
    const p = byKey.get(unit.productKey) ?? {
      key: unit.productKey,
      takes: [],
      cuttable: true,
    };
    p.takes.push({ unit, cartons: unit.cartons });
    p.cuttable &&= unit.lineKey !== null;
    byKey.set(unit.productKey, p);
  }
  const products = [...byKey.values()];
  for (const p of products) p.takes.sort((a, b) => b.cartons - a.cartons);
  const biggest = Math.max(
    0,
    ...products.flatMap((p) => p.takes.map((t) => t.unit.cbmPerCarton)),
  );
  let best: { result: SplitResult; score: number } | null = null;
  for (const order of orders(sizes))
    for (const slack of [0, Math.min(biggest, capacityCbm * 0.02)]) {
      const { loads: packed, rest } = pack(
        products,
        order.map((i) => sizes[i]),
        capacityCbm,
        slack,
      );
      const result = resultOf(
        picked,
        sizes,
        sizes.map((_, i) => packed[order.indexOf(i)]),
        rest,
        capacityCbm,
        maxWeightKg,
      );
      const bad = result.loads.filter(
        (l) => !l.plan.ok || l.plan.containers !== l.containers,
      ).length;
      const score =
        bad * 1e6 +
        result.cutProducts * 1e3 +
        spread(
          [...result.loads.map((l) => l.takes), rest],
          (t) => t.unit.orderId,
        ).reduce((a, v) => a + v, 0);
      if (!best || score < best.score) best = { score, result };
    }
  return best?.result ?? null;
}

/**
 * A divisão que a tela propõe: até 5 containers, uma solicitação com os cheios
 * (o resto fica na fila); acima, em duas, a que corta menos produtos (no
 * empate, a primeira com mais containers); acima de 10, de 5 em 5. `atLeast`
 * 2: o plano já fecha numa só e a Wellmix pediu para dividir.
 */
export function defaultSizes(
  picked: readonly SplittableCandidate[],
  capacityCbm: number,
  maxWeightKg: number | null = null,
  atLeast: 1 | 2 = 1,
): number[] {
  const n = splittableContainers(picked, capacityCbm);
  const max = MAX_BOOKING_CONTAINERS;
  if (n < atLeast) return [];
  if (
    n === 1 ||
    (n <= max &&
      atLeast === 1 &&
      splitBooking(picked, [n], capacityCbm, maxWeightKg)?.ok)
  )
    return [n];
  if (n > 2 * max)
    return Array.from({ length: Math.ceil(n / max) }, (_, i) =>
      Math.min(max, n - i * max),
    );
  let best: { sizes: number[]; score: number } | null = null;
  for (let a = Math.min(max, n - 1); a >= n - a; a--) {
    const sizes = [a, n - a];
    const r = splitBooking(picked, sizes, capacityCbm, maxWeightKg);
    const score = r ? (r.ok ? 0 : 1000) + r.cutProducts : 1e6;
    if (!best || score < best.score) best = { sizes, score };
  }
  return best?.sizes ?? [];
}

/* ------------------------------------------------------------------------ */
/* As peças de cada parte                                                    */
/* ------------------------------------------------------------------------ */

export interface PieceItem {
  id: string;
  quantity: number;
  colors?: ReadonlyArray<{ color: string; quantity: number }> | null;
}

export interface PieceShare {
  id: string;
  quantity: number;
  colors: Array<{ color: string; quantity: number }>;
}

/**
 * Reparte as peças de um produto pelas caixas de cada parte. As variações (e
 * as cores) vão em ordem, uma depois da outra: só a que fica na divisa é
 * cortada. A última parte leva o que sobra da caixa incompleta.
 */
export function sharePieces(
  items: readonly PieceItem[],
  cartons: readonly number[],
  masterQty: number | null,
): PieceShare[][] {
  const total = items.reduce((a, i) => a + i.quantity, 0);
  const boxes = cartons.reduce((a, n) => a + n, 0);
  const last = cartons.findLastIndex((n) => n > 0);
  // Caixas a mais do que as peças pedem: a parte vai pela proporção.
  const perBox =
    masterQty && (boxes - 1) * masterQty < total && total <= boxes * masterQty
      ? masterQty
      : boxes
        ? total / boxes
        : 0;
  const queue = items.map((i) => ({
    id: i.id,
    left: i.quantity,
    colors: (i.colors ?? []).map((c) => ({ ...c })),
  }));
  let given = 0;
  return cartons.map((n, part) => {
    let want = !n ? 0 : part === last ? total - given : Math.floor(n * perBox);
    given += want;
    const out: PieceShare[] = [];
    for (const item of queue) {
      if (want <= 0) break;
      const take = Math.min(item.left, want);
      if (take <= 0) continue;
      item.left -= take;
      want -= take;
      let paint = take;
      const colors: PieceShare["colors"] = [];
      for (const c of item.colors) {
        const q = Math.min(c.quantity, paint);
        if (q <= 0) continue;
        c.quantity -= q;
        paint -= q;
        colors.push({ color: c.color, quantity: q });
      }
      out.push({ id: item.id, quantity: take, colors });
    }
    return out;
  });
}
