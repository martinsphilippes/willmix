import "server-only";

import { getStore, type ProductFamilyRow, type ProductLine } from "@/lib/db";
import { listByIds } from "@/lib/db/lookup";
import { withFamilyRules } from "@/lib/family-rules";

/*
 * Leitura das regras pela família (dono, 03/12/2026; src/lib/family-rules.ts):
 * o grupo (linha) vem com as regras da família dele no lugar das próprias.
 * O cadastro de famílias é pequeno (algumas dezenas): lido inteiro.
 */

/** Famílias por código (todas, também as inativas: a regra continua valendo). */
export async function familiesByCode(): Promise<Map<string, ProductFamilyRow>> {
  const rows = await getStore()
    .list("product_families")
    .catch(() => [] as ProductFamilyRow[]);
  return new Map(rows.map((f) => [f.code, f]));
}

/** O grupo com as regras da família (nulo: grupo não encontrado). */
export async function lineWithRules(
  lineId: string | null | undefined,
): Promise<ProductLine | null> {
  if (!lineId) return null;
  const line = await getStore().get("product_lines", lineId);
  if (!line) return null;
  return withFamilyRules(line, await familiesByCode());
}

/** Vários grupos com as regras da família de cada um. */
export async function linesWithRules(
  lineIds: Iterable<string | null | undefined>,
): Promise<ProductLine[]> {
  const lines = await listByIds(getStore(), "product_lines", lineIds);
  if (!lines.length) return [];
  const families = await familiesByCode();
  return lines.map((l) => withFamilyRules(l, families));
}
