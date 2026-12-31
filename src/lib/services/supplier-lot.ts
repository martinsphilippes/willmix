import "server-only";

import type { SankhyaRow } from "@/lib/integrations/sankhya-client";
import { SUPPLIER_LOTS } from "@/lib/supplier-lots";

/*
 * O lote do fornecedor na embalagem (dono, 31/12/2026; docs/SANKHYA.md,
 * "Lote do fornecedor"): vem do Sankhya. O nome do campo não é adivinhado: o
 * portal lê os fornecedores da planilha do dono e fica com o campo cujos
 * valores são os da planilha. Enquanto ele não foi achado, vale a planilha.
 */

const KEY = "sankhya.supplierLots";
const DAY = 24 * 3_600_000;

export interface SupplierLots {
  /** "TABELA.CAMPO" confirmado; nulo = nenhum campo bateu com a planilha. */
  field: string | null;
  /** Fornecedores com o mesmo lote da planilha, de quantos estão nela. */
  matched: number;
  total: number;
  checkedAt: string | null;
  /** CODPARC → lote, de todos os fornecedores com lote no Sankhya. */
  lots: Record<string, string>;
}

const codeOf = (v: unknown) => {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? String(n) : "";
};
const lotOf = (v: unknown) =>
  v == null ? "" : String(v).trim().toUpperCase().slice(0, 40);

async function settings() {
  return import("@/lib/integrations/sankhya-settings");
}

export async function readSupplierLots(): Promise<SupplierLots> {
  const { readSetting } = await settings();
  return (
    (await readSetting<SupplierLots>(KEY)) ?? {
      field: null,
      matched: 0,
      total: Object.keys(SUPPLIER_LOTS).length,
      checkedAt: null,
      lots: {},
    }
  );
}

/**
 * O campo cujos valores são os lotes da planilha: o que mais bate, desde que
 * bata em metade dos fornecedores dela e em nove de cada dez preenchidos.
 */
export function lotColumn(
  rows: readonly SankhyaRow[],
): { column: string; matched: number } | null {
  const score = new Map<string, { matched: number; filled: number }>();
  for (const row of rows) {
    const expected = SUPPLIER_LOTS[codeOf(row.CODPARC)];
    if (!expected) continue;
    for (const [column, raw] of Object.entries(row)) {
      const value = lotOf(raw);
      if (!value || column === "CODPARC") continue;
      const s = score.get(column) ?? { matched: 0, filled: 0 };
      s.filled++;
      if (value === expected) s.matched++;
      score.set(column, s);
    }
  }
  const [best] = [...score].sort((a, b) => b[1].matched - a[1].matched);
  if (!best) return null;
  const [column, { matched, filled }] = best;
  const enough =
    matched * 2 >= Object.keys(SUPPLIER_LOTS).length &&
    matched * 10 >= filled * 9;
  return enough ? { column, matched } : null;
}

/** Procura o campo no cadastro do parceiro e, sem ele, nas tabelas próprias. */
async function find() {
  const { executeQuery } = await import("@/lib/integrations/sankhya-client");
  const { tableName } = await import("@/lib/integrations/sankhya-dictionary");
  const codes = Object.keys(SUPPLIER_LOTS).join(", ");
  const tryTable = async (table: string) => {
    const { rows } = await executeQuery(
      `SELECT * FROM ${table} WHERE CODPARC IN (${codes})`,
    );
    const hit = lotColumn(rows);
    return hit && tableName(hit.column) ? { table, ...hit } : null;
  };
  const partner = await tryTable("TGFPAR");
  if (partner) return partner;
  const own = await executeQuery(
    [
      "SELECT DISTINCT C.NOMETAB FROM TDDCAM C",
      "WHERE C.NOMETAB LIKE 'AD[_]%'",
      "AND (UPPER(C.NOMECAMPO) LIKE '%LOTE%' OR UPPER(C.DESCRCAMPO) LIKE '%LOTE%')",
      "AND EXISTS (SELECT 1 FROM TDDCAM P WHERE P.NOMETAB = C.NOMETAB AND P.NOMECAMPO = 'CODPARC')",
    ].join(" "),
  );
  for (const row of own.rows.slice(0, 10)) {
    const table = tableName(String(row.NOMETAB ?? ""));
    if (!table) continue;
    const hit = await tryTable(table).catch((error: unknown) => {
      console.error("[supplier-lot]", table, error);
      return null;
    });
    if (hit) return hit;
  }
  return null;
}

/** Lê os lotes do Sankhya e confere o campo com a planilha. */
export async function refreshSupplierLots(
  now = Date.now(),
): Promise<SupplierLots> {
  const { getSankhyaConfigStatus, writeSetting } = await settings();
  const before = await readSupplierLots();
  if (!(await getSankhyaConfigStatus()).config) return before;
  const hit = await find();
  const lots: Record<string, string> = {};
  if (hit) {
    const { executeQuery } = await import("@/lib/integrations/sankhya-client");
    const { rows } = await executeQuery(
      `SELECT CODPARC, ${hit.column} AS LOTE FROM ${hit.table} WHERE ${hit.column} IS NOT NULL`,
    );
    for (const row of rows) {
      const code = codeOf(row.CODPARC);
      const lot = lotOf(row.LOTE);
      if (code && lot) lots[code] = lot;
    }
  }
  const next: SupplierLots = {
    field: hit ? `${hit.table}.${hit.column}` : null,
    matched: hit?.matched ?? 0,
    total: Object.keys(SUPPLIER_LOTS).length,
    checkedAt: new Date(now).toISOString(),
    // Sem o campo desta vez, ficam os últimos lidos.
    lots: hit ? lots : before.lots,
  };
  await writeSetting(KEY, next);
  return next;
}

/** O lote do primeiro destes fornecedores (CODPARC) que tem um. */
export async function supplierLot(
  codes: ReadonlyArray<string | number | null | undefined>,
): Promise<string | null> {
  let saved = await readSupplierLots();
  if (!saved.checkedAt || Date.now() - Date.parse(saved.checkedAt) > DAY)
    saved = await refreshSupplierLots().catch((error: unknown) => {
      console.error("[supplier-lot]", error);
      return saved;
    });
  for (const raw of codes) {
    const code = codeOf(raw);
    const lot = saved.lots[code] ?? SUPPLIER_LOTS[code];
    if (lot) return lot;
  }
  return null;
}
