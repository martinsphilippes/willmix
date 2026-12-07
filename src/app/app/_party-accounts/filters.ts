import type { Party } from "@/lib/db/schema";

/** Filtros de coluna (texto e modalidade), pelo nome do campo no endereço. */
export const TEXT_FILTERS = ["name", "taxId", "city", "email"] as const;
export const COLUMN_FILTERS = [...TEXT_FILTERS, "mode"] as const;
export type ColumnFilter = (typeof COLUMN_FILTERS)[number];
/** Modalidade em branco no filtro. */
export const NO_MODE = "none";

/** Texto para comparar: sem acento, minúsculo. */
const norm = (v: string | null | undefined) =>
  (v ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
const digits = (v: string | null | undefined) => (v ?? "").replace(/\D/g, "");
/** "Contém", sem acento; no CNPJ, também só pelos dígitos. */
const contains = (
  value: string | null | undefined,
  filter: string,
  byDigits = false,
) =>
  !filter ||
  norm(value).includes(norm(filter)) ||
  (byDigits && !!digits(filter) && digits(value).includes(digits(filter)));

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

/** O parceiro passa nos filtros de coluna? */
export function matchesColumnFilters(
  party: Pick<Party, "name" | "taxId" | "city" | "email" | "operationMode">,
  filters: Record<ColumnFilter, string>,
): boolean {
  return (
    contains(party.name, filters.name) &&
    contains(party.taxId, filters.taxId, true) &&
    contains(party.city, filters.city) &&
    contains(party.email, filters.email) &&
    (!filters.mode ||
      (filters.mode === NO_MODE
        ? !party.operationMode
        : party.operationMode === filters.mode))
  );
}
