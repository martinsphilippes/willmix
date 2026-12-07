import "server-only";

import type { Store } from "@/lib/db";
import { listColumns } from "@/lib/db/lookup";
import { missingForCompletion } from "./purchase-sheet-calc";

/*
 * Situação da ficha mestre de cada produto na lista de Produtos (coluna
 * "Ficha"): completa, parcial ou sem ficha. A tela usa para a página
 * mostrada e, ordenando pela coluna, para o catálogo filtrado inteiro
 * (dono, 06/12/2026); o CSV, para a mesma ordem.
 */

export type ProductSheetState = "complete" | "partial" | "none";

/** Ficha de cada produto (a ficha mestre tem `orderId` = id do produto). */
export async function productSheetStates(
  store: Store,
  productIds: readonly string[],
  /** Fotos já lidas (a página mostrada lê todas as colunas para a galeria). */
  knownPhotos?: readonly { productId: string | null; kind: string }[],
): Promise<Map<string, ProductSheetState>> {
  const out = new Map<string, ProductSheetState>();
  const ids = [...new Set(productIds)];
  if (!ids.length) return out;
  const sheets = await store.list("purchase_sheets", {
    filter: { orderId: ids },
  });
  const withSheet = [
    ...new Set(sheets.map((s) => s.orderId).filter((v): v is string => !!v)),
  ];
  const photos =
    knownPhotos ??
    (withSheet.length
      ? await listColumns(store, "product_photos", ["productId", "kind"], {
          filter: { productId: withSheet },
        })
      : []);
  const kindsOf = new Map<string, string[]>();
  for (const ph of photos) {
    if (!ph.productId) continue;
    const list = kindsOf.get(ph.productId) ?? [];
    list.push(ph.kind as string);
    kindsOf.set(ph.productId, list);
  }
  const sheetOf = new Map<string, (typeof sheets)[number]>();
  for (const s of sheets)
    if (s.orderId && !sheetOf.has(s.orderId)) sheetOf.set(s.orderId, s);
  for (const id of ids) {
    const sheet = sheetOf.get(id);
    if (!sheet) {
      out.set(id, "none");
      continue;
    }
    const missing = missingForCompletion(sheet, kindsOf.get(id) ?? []).filter(
      (k) => k !== "lot1" && k !== "productionStartAt",
    );
    out.set(id, missing.length ? "partial" : "complete");
  }
  return out;
}

/** Valor da ordem pela coluna Ficha: completa, parcial; sem ficha no fim. */
export function sheetSortValue(state: ProductSheetState | undefined) {
  return state === "complete" ? 1 : state === "partial" ? 2 : null;
}
