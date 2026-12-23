import "server-only";
import type { Translate } from "@/i18n";
import { getStore, type Product, type User } from "@/lib/db";
import { isPieceUnit } from "@/lib/moq";
import {
  containerComposition,
  containersPerRound,
  occupancyCheck,
  type CompositionItem,
  type OccupancyCheck,
} from "@/lib/container-composition";
import type { RequestSchedule } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { requestProductFills } from "./request-product-fill";

/** A linha da Nova solicitação que entra na conta. */
export interface OccupancyRow {
  index: number;
  productId: string | null;
  variantId: string | null;
  quantity: number | null;
  unit: string;
  schedule: RequestSchedule | null;
  /** Container escolhido no card da programação (`p<n>.container`). */
  containerCode: string | null;
}

/**
 * O container de referência, como na tela: o da 1ª linha que escolheu um
 * conhecido; sem nenhum, o 40HC (ou o maior), o mesmo que o card escolhe.
 */
export function referenceContainer<
  C extends { code: string; capacityCbm: number },
>(
  rows: readonly Pick<OccupancyRow, "containerCode">[],
  types: ReadonlyArray<C>,
): C | null {
  for (const row of rows) {
    const known = types.find((c) => c.code === row.containerCode);
    if (known) return known;
  }
  return (
    types.find((c) => c.code === "40HC") ??
    [...types].sort((a, b) => b.capacityCbm - a.capacityCbm)[0] ??
    null
  );
}

/**
 * Ocupação dos containers da Nova solicitação, refeita no servidor (dono,
 * 07/12/2026; docs/ORDER_TERMS.md seção 8): a mesma conta da Composição de
 * containers da tela, com a caixa master e o CBM do produto (ou da variação)
 * pela mesma fonte da tela e as peças de cada programação. Nula sem
 * composição (nenhum produto com caixa e CBM, ou sem container).
 */
export async function requestOccupancy(
  user: User,
  t: Translate,
  rows: readonly OccupancyRow[],
): Promise<OccupancyCheck | null> {
  const items = await occupancyItems(user, t, rows);
  return items.length ? itemsOccupancy(items, rows) : null;
}

/**
 * A carga de cada linha (caixa master, CBM e peças por programação), pela
 * mesma fonte da tela (`requestProductFills`). Também o carrinho da vitrine,
 * que mostra a Composição com ela.
 */
export async function occupancyItems(
  user: User,
  t: Translate,
  rows: readonly OccupancyRow[],
): Promise<CompositionItem[]> {
  const ids = [
    ...new Set(rows.map((r) => r.productId).filter((id): id is string => !!id)),
  ];
  if (!ids.length) return [];
  const store = getStore();
  const products = (
    await Promise.all(ids.map((id) => store.get("products", id)))
  ).filter((p): p is Product => !!p);
  const fills = new Map(
    (await requestProductFills(user, t, products)).map((f) => [f.id, f]),
  );
  return rows.map((row): CompositionItem => {
    const fill = row.productId ? fills.get(row.productId) : undefined;
    const variant = row.variantId
      ? fill?.variants.find((v) => v.id === row.variantId)
      : undefined;
    const piece = isPieceUnit(row.unit);
    const pieces = row.schedule
      ? row.schedule.items.map((i) => i.quantity)
      : row.quantity
        ? [row.quantity]
        : [];
    return {
      key: `row-${row.index}`,
      name: fill?.productName ?? row.productId ?? "",
      // Caixa master só com a quantidade em peças (como na tela).
      masterCartonQty: piece
        ? ((variant ? variant.masterCartonQty : fill?.masterCartonQty) ?? null)
        : null,
      cbmPerCarton: piece
        ? ((variant ? variant.cbmPerCarton : fill?.cbmPerCarton) ?? null)
        : null,
      pieces,
    };
  });
}

/**
 * A conta da Composição de containers para produtos já com a caixa, o CBM e
 * as peças de cada programação (a Nova solicitação e o pedido da consulta),
 * no container de referência (o da 1ª linha que escolheu um; sem nenhum, o
 * 40HC). Nula sem composição.
 */
export async function itemsOccupancy(
  items: readonly CompositionItem[],
  chosen: readonly Pick<OccupancyRow, "containerCode">[] = [],
): Promise<(OccupancyCheck & { containers: number[] }) | null> {
  const settings = await getSettings();
  const container = referenceContainer(chosen, settings.containerTypes);
  if (!container) return null;
  const rounds = Math.max(0, ...items.map((i) => i.pieces.length));
  if (!rounds) return null;
  const composition = containerComposition(
    items,
    rounds,
    container.capacityCbm,
  );
  return composition.rows.length
    ? {
        ...occupancyCheck(composition, items),
        containers: containersPerRound(composition),
      }
    : null;
}

/**
 * Recusa a solicitação com algum container abaixo do mínimo (98%):
 * Error("container_occupancy"). De 98% a 100% passa (a tela já avisou).
 */
export async function assertRequestOccupancy(
  user: User,
  t: Translate,
  rows: readonly OccupancyRow[],
): Promise<void> {
  const check = await requestOccupancy(user, t, rows);
  if (check?.blocked.length) throw new Error("container_occupancy");
}
