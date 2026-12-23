import "server-only";

import { getStore, type ProductLine } from "@/lib/db";
import { listByIds } from "@/lib/db/lookup";
import { withFamilyRules } from "@/lib/family-rules";
import { familyIndex } from "./families";

/*
 * Leitura das regras pela família (dono, 03/12/2026; src/lib/family-rules.ts):
 * o grupo (linha) vem com as regras da família dele no lugar das próprias.
 */

/** O grupo com as regras da família (nulo: grupo não encontrado). */
export async function lineWithRules(
  lineId: string | null | undefined,
): Promise<ProductLine | null> {
  if (!lineId) return null;
  const line = await getStore().get("product_lines", lineId);
  if (!line) return null;
  return withFamilyRules(line, await familyIndex());
}

/** Vários grupos com as regras da família de cada um. */
export async function linesWithRules(
  lineIds: Iterable<string | null | undefined>,
): Promise<ProductLine[]> {
  const lines = await listByIds(getStore(), "product_lines", lineIds);
  if (!lines.length) return [];
  const index = await familyIndex();
  return lines.map((l) => withFamilyRules(l, index));
}
