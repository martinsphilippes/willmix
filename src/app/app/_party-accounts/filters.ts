import type { Party } from "@/lib/db/schema";

/**
 * Filtros de coluna pelo nome do campo no endereço: só a modalidade. Os de
 * texto (Nome, CNPJ, Cidade e E-mail) saíram (dono, 21/12/2026, padrão P3:
 * uma busca só por tela): a busca da tela (`q`) acha por todos eles, o CNPJ
 * também só pelos números, e os endereços antigos viram a busca
 * (`legacyTextSearch`).
 */
export const LEGACY_TEXT_FILTERS = ["name", "taxId", "city", "email"] as const;
export const COLUMN_FILTERS = ["mode"] as const;
export type ColumnFilter = (typeof COLUMN_FILTERS)[number];
/** Modalidade em branco no filtro. */
export const NO_MODE = "none";

/** Lê os filtros de coluna do endereço (lista e CSV). */
export function readColumnFilters(
  get: (key: string) => string | null | undefined,
): Record<ColumnFilter, string> {
  return Object.fromEntries(
    COLUMN_FILTERS.map((k) => [k, (get(k) ?? "").trim().slice(0, 120)]),
  ) as Record<ColumnFilter, string>;
}

export const hasColumnFilters = (filters: Record<ColumnFilter, string>) =>
  COLUMN_FILTERS.some((k) => filters[k]);

/** O antigo filtro de texto do endereço (`?name=` e os outros) vale como a busca. */
export function legacyTextSearch(
  get: (key: string) => string | null | undefined,
): string {
  for (const key of LEGACY_TEXT_FILTERS) {
    const value = (get(key) ?? "").trim();
    if (value) return value.slice(0, 120);
  }
  return "";
}

/** O parceiro passa nos filtros de coluna? */
export function matchesColumnFilters(
  party: Pick<Party, "operationMode">,
  filters: Record<ColumnFilter, string>,
): boolean {
  return (
    !filters.mode ||
    (filters.mode === NO_MODE
      ? !party.operationMode
      : party.operationMode === filters.mode)
  );
}
