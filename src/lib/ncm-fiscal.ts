/*
 * Campos fiscais pelo NCM (dono, 27/11/2026; docs/PRODUCT_REGISTRATION.md,
 * seção "Campos fiscais pelo NCM"): ao incluir um produto no Sankhya, os
 * campos fiscais da TGFPRO que dependem do NCM vão com o valor que a maioria
 * dos produtos do Sankhya com o mesmo NCM tem, coluna por coluna (empate: o
 * do produto mais recente). Sem produto ativo com o NCM, valem os inativos;
 * sem nenhum, nada vai (ficam os valores fixos das Configurações).
 *
 * Puro: a consulta (SQL) e a escolha dos valores. A leitura no Sankhya fica
 * em src/lib/services/product-registration.ts.
 */

/**
 * As colunas da TGFPRO que vão pelo padrão do NCM (técnico do Sankhya,
 * 28/11/2026): origem, ICMS, IPI (se tem, situação tributária na entrada e
 * na saída e o código), substituição tributária e CEST, grupo de PIS e de
 * COFINS e as casas decimais. Não vão (vazias nos produtos recentes): o
 * enquadramento legal do IPI, os grupos de ICMS, a natureza do PIS/COFINS e
 * as cargas médias.
 */
export const NCM_FISCAL_COLUMNS = [
  "ORIGPROD",
  "TEMICMS",
  "TEMIPICOMPRA",
  "TEMIPIVENDA",
  "CSTIPIENT",
  "CSTIPISAI",
  "CODIPI",
  "CLASSUBTRIB",
  "CODESPECST",
  "GRUPOPIS",
  "GRUPOCOFINS",
  "DECVLR",
  "DECQTD",
] as const;

/**
 * Padrão do técnico do Sankhya (28/11/2026): os produtos de revenda da
 * Wellmix mais recentes do NCM (ativos, USOPROD = R e com Marca Wellmix).
 */
export const NCM_FISCAL_RECENT = 10;

/** Quantos produtos do NCM são lidos (os mais recentes). */
export const NCM_FISCAL_SAMPLE = 300;

/** O NCM com os 8 dígitos (ou nulo, se não tiver 8). */
export function ncmDigits(raw: string | null | undefined): string | null {
  const digits = (raw ?? "").replace(/\D/g, "");
  return digits.length === 8 ? digits : null;
}

/** O NCM com os pontos (7009.92.00), como alguns cadastros antigos guardam. */
const dotted = (ncm: string) =>
  `${ncm.slice(0, 4)}.${ncm.slice(4, 6)}.${ncm.slice(6)}`;

/**
 * A consulta dos produtos do NCM: as colunas pedidas, o ATIVO e o CODPROD,
 * dos mais recentes para os mais antigos. Só aceita o NCM com 8 dígitos e
 * colunas da lista (nada digitado entra no SQL).
 */
export function ncmFiscalQuery(
  ncm: string,
  columns: readonly string[] = NCM_FISCAL_COLUMNS,
): string {
  const digits = ncmDigits(ncm);
  if (!digits) throw new Error(`NCM inválido: ${ncm}`);
  const allowed = new Set<string>(NCM_FISCAL_COLUMNS);
  const cols = columns.filter((c) => allowed.has(c));
  if (!cols.length) throw new Error("nenhuma coluna fiscal");
  return [
    `SELECT TOP ${NCM_FISCAL_SAMPLE} CODPROD, ATIVO, USOPROD, AD_CODMARCAWELL, ${cols.join(", ")}`,
    `FROM TGFPRO WHERE NCM IN ('${digits}', '${dotted(digits)}')`,
    "ORDER BY CODPROD DESC",
  ].join(" ");
}

export interface NcmFiscal {
  ncm: string;
  /** Produtos do Sankhya considerados. */
  products: number;
  /** Nenhum ativo com o NCM: valeram os inativos. */
  inactiveOnly: boolean;
  /** Coluna → valor escolhido (só as que algum produto tem preenchida). */
  values: Record<string, string>;
  /** Coluna → em quantos dos produtos o valor escolhido aparece. */
  counts: Record<string, number>;
}

/** Valor do Sankhya em texto (número com ponto, sem notação científica). */
function valueText(v: unknown): string | null {
  if (v === null || v === undefined) return null;
  if (typeof v === "number")
    return Number.isFinite(v) ? String(Math.round(v * 1e6) / 1e6) : null;
  const text = String(v).trim();
  return text ? text : null;
}

const codeOf = (row: Record<string, unknown>) => {
  const n = Number(row.CODPROD);
  return Number.isFinite(n) ? n : 0;
};

/**
 * Os valores fiscais do NCM a partir das linhas da TGFPRO: por coluna, o
 * valor mais frequente entre os produtos (empate: o do produto mais recente,
 * maior CODPROD). Os ativos primeiro; sem ativo, todos.
 */
export function ncmFiscalFrom(
  ncm: string,
  rows: ReadonlyArray<Record<string, unknown>>,
  columns: readonly string[] = NCM_FISCAL_COLUMNS,
): NcmFiscal {
  const upper = rows.map((r) =>
    Object.fromEntries(Object.entries(r).map(([k, v]) => [k.toUpperCase(), v])),
  );
  const recent = (list: typeof upper) =>
    list.slice().sort((a, b) => codeOf(b) - codeOf(a));
  const active = upper.filter((r) => valueText(r.ATIVO) === "S");
  // Primeiro os de revenda da Wellmix (os 10 mais recentes); sem nenhum,
  // todos os ativos; sem ativo, todos.
  const resale = recent(
    active.filter(
      (r) =>
        valueText(r.USOPROD) === "R" && valueText(r.AD_CODMARCAWELL) !== null,
    ),
  ).slice(0, NCM_FISCAL_RECENT);
  const pool = resale.length
    ? resale
    : recent(active.length ? active : upper);
  const values: Record<string, string> = {};
  const counts: Record<string, number> = {};
  for (const column of columns) {
    // Contagem e a posição do primeiro (o mais recente) de cada valor.
    const seen = new Map<string, { count: number; first: number }>();
    pool.forEach((row, i) => {
      const v = valueText(row[column]);
      if (v === null) return;
      const hit = seen.get(v);
      if (hit) hit.count += 1;
      else seen.set(v, { count: 1, first: i });
    });
    let best: [string, { count: number; first: number }] | null = null;
    for (const entry of seen) {
      if (
        !best ||
        entry[1].count > best[1].count ||
        (entry[1].count === best[1].count && entry[1].first < best[1].first)
      )
        best = entry;
    }
    if (best) {
      values[column] = best[0];
      counts[column] = best[1].count;
    }
  }
  return {
    ncm: ncmDigits(ncm) ?? ncm,
    products: pool.length,
    inactiveOnly: pool.length > 0 && active.length === 0,
    values,
    counts,
  };
}

/** Resumo para o detalhe do envio: "fiscal do NCM 70099200 (12 produtos)". */
export function ncmFiscalNote(fiscal: NcmFiscal | null, ncm: string | null) {
  if (!ncm) return "sem NCM: campos fiscais só pelos valores fixos";
  if (!fiscal || !fiscal.products)
    return `nenhum produto com o NCM ${ncm} no Sankhya: campos fiscais só pelos valores fixos`;
  return `fiscal do NCM ${fiscal.ncm} (${fiscal.products} produto(s)${fiscal.inactiveOnly ? ", só inativos" : ""}): ${Object.entries(
    fiscal.values,
  )
    .map(([k, v]) => `${k}=${v}`)
    .join(", ")}`;
}
