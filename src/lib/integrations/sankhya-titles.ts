import type { SupplierTitleStatus } from "@/lib/db/schema";
import type { SankhyaRow } from "./sankhya-client";
import { sankhyaDate } from "./sankhya-mapping";
import { viewCode } from "./sankhya-views";

/*
 * Financeiro com o fornecedor (técnico do Sankhya, 12/2026;
 * docs/PARTNER_DASHBOARDS.md): a view traz uma linha por título (NUFIN), a
 * pagar e, quando o fornecedor não é cliente, o que ele deve à Wellmix. Lê o
 * financeiro direto e tem todo o histórico (cerca de 190 mil linhas): o
 * portal lê os títulos em aberto e os que vencem ou venceram na janela.
 *
 * O técnico passou os nomes das colunas de valor, situação e provisão; os das
 * datas, da moeda e do número do documento são achados pelo nome entre os
 * usados nas outras views. Coluna que não aparecer vira aviso na tela.
 */

export const SUPPLIER_TITLE_VIEW = "sankhya.VW_AD_FINANCEIRO_FORNECEDOR_WELL";

/** Linhas por consulta. */
export const TITLES_PAGE = 1000;
/** Meses para trás do vencimento que a carga guarda (o aberto vem sempre). */
export const TITLES_BACK_MONTHS = 26;

type Field =
  | "nufin"
  | "supplierCode"
  | "supplierName"
  | "nunota"
  | "trackId"
  | "document"
  | "installment"
  | "issuedAt"
  | "dueDate"
  | "paidAt"
  | "currency"
  | "fxRate"
  | "amountBrl"
  | "amountCurrency"
  | "paidBrl"
  | "paidCurrency"
  | "openBrl"
  | "openCurrency"
  | "balanceBrl"
  | "status"
  | "daysLate"
  | "provisional"
  | "direction";

/** Nomes aceitos de cada campo, na ordem; o texto entre barras é um padrão. */
const COLUMNS: Record<Field, ReadonlyArray<string | RegExp>> = {
  nufin: ["NUFIN"],
  supplierCode: ["COD_FORNECEDOR", "CODPARC"],
  supplierName: ["NOME_FORNECEDOR", "FORNECEDOR", "RAZAO_SOCIAL", "NOMEPARC"],
  nunota: ["NUNOTA"],
  trackId: ["TRACK_ID"],
  document: [
    "NUMNOTA",
    "NUM_NOTA",
    "NUMERO_NOTA",
    "NUM_DOCUMENTO",
    /^NUM.*NOTA/,
  ],
  installment: ["PARCELA", "DESDOBRAMENTO", /PARCELA/],
  issuedAt: [
    "DATA_NEGOCIACAO",
    "DATA_EMISSAO",
    "DT_NEGOCIACAO",
    "DTNEG",
    /^(DATA|DT).*(NEG|EMIS)/,
  ],
  dueDate: ["DATA_VENCIMENTO", "DT_VENCIMENTO", "DTVENC", /^(DATA|DT).*VENC/],
  paidAt: ["DATA_BAIXA", "DT_BAIXA", "DHBAIXA", /^(DATA|DT|DH).*(BAIXA|PAG)/],
  currency: ["MOEDA", "SIGLA_MOEDA", "NOME_MOEDA", "COD_MOEDA", "CODMOEDA"],
  fxRate: ["COTACAO"],
  amountBrl: ["VALOR_TITULO_BRL"],
  amountCurrency: ["VALOR_TITULO_MOEDA"],
  paidBrl: ["VALOR_BAIXADO_BRL"],
  paidCurrency: ["VALOR_BAIXADO_MOEDA"],
  openBrl: ["SALDO_ABERTO_BRL"],
  openCurrency: ["SALDO_ABERTO_MOEDA"],
  balanceBrl: ["SALDO_COM_FORNECEDOR_BRL"],
  status: ["SITUACAO"],
  daysLate: ["DIAS_ATRASO"],
  provisional: ["PROVISAO"],
  direction: ["RECDESP", "TIPO_TITULO", "TIPO", "NATUREZA_TITULO"],
};

/** Campos sem os quais a leitura não serve ou fica incompleta. */
const EXPECTED: readonly Field[] = [
  "nufin",
  "supplierCode",
  "nunota",
  "currency",
  "dueDate",
  "paidAt",
  "amountBrl",
  "paidBrl",
  "openBrl",
  "balanceBrl",
  "status",
  "provisional",
];

export type TitleColumns = Partial<Record<Field, string>>;

/** A coluna da view que responde por cada campo. */
export function titleColumns(columns: readonly string[]): TitleColumns {
  const out: TitleColumns = {};
  for (const [field, names] of Object.entries(COLUMNS) as Array<
    [Field, ReadonlyArray<string | RegExp>]
  >)
    for (const name of names) {
      const hit = columns.find((c) =>
        typeof name === "string"
          ? c.toUpperCase() === name
          : name.test(c.toUpperCase()),
      );
      if (hit) {
        out[field] = hit;
        break;
      }
    }
  return out;
}

/** O que a view deveria trazer e não trouxe (nome do campo na view). */
export const missingTitleColumns = (columns: readonly string[]): string[] => {
  const map = titleColumns(columns);
  return EXPECTED.filter((f) => !map[f]).map((f) => String(COLUMNS[f][0]));
};

/** Uma linha, só para conhecer as colunas da view. */
export const titleProbeSql = () => `SELECT TOP 1 * FROM ${SUPPLIER_TITLE_VIEW}`;

const digits = (v: string | number) => {
  const s = String(v).trim();
  if (!/^\d{1,18}$/.test(s)) throw new Error("invalid_input");
  return s;
};

/**
 * Uma página de títulos a partir do NUFIN, só os em aberto ou com o
 * vencimento de `since` (AAAA-MM-DD) para frente; `supplierCode`: só os dele.
 * `dueColumn` vem da própria view (`titleColumns`); sem ela, sem janela.
 */
export function titlesSql(input: {
  after: string | number;
  since: string;
  dueColumn?: string;
  supplierCode?: string;
}): string {
  const where = [`NUFIN > ${digits(input.after)}`];
  if (input.supplierCode)
    where.push(`COD_FORNECEDOR = ${digits(input.supplierCode)}`);
  if (input.dueColumn && /^[A-Z][A-Z0-9_]*$/i.test(input.dueColumn)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.since))
      throw new Error("invalid_input");
    where.push(
      `(SALDO_ABERTO_BRL <> 0 OR ${input.dueColumn} >= '${input.since.replaceAll("-", "")}')`,
    );
  }
  return `SELECT TOP ${TITLES_PAGE} * FROM ${SUPPLIER_TITLE_VIEW} WHERE ${where.join(" AND ")} ORDER BY NUFIN`;
}

const blank = (v: unknown) => v == null || String(v).trim() === "";
const text = (v: unknown, max: number) =>
  blank(v) ? null : String(v).trim().slice(0, max);
const num = (v: unknown): number | null => {
  if (blank(v)) return null;
  const n = Number(String(v).trim().replace(",", "."));
  return Number.isFinite(n) ? n : null;
};
const fold = (v: unknown) =>
  String(v ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toUpperCase();

/** "DOLAR", "US$", "USD - Dólar"… → a sigla da moeda; sem reconhecer, o texto. */
export function titleCurrency(value: unknown): string | null {
  const v = fold(value);
  if (!v) return null;
  const code = /\b(BRL|USD|EUR|CNY|RMB|HKD|GBP|JPY)\b/.exec(v)?.[1];
  if (code) return code === "RMB" ? "CNY" : code;
  if (/US\$|DOLAR|DOLLAR/.test(v)) return "USD";
  if (/REAL|REAIS|R\$/.test(v)) return "BRL";
  if (/EURO/.test(v)) return "EUR";
  if (/YUAN|RENMINBI|IUAN/.test(v)) return "CNY";
  return v.slice(0, 10);
}

export function titleStatus(value: unknown): SupplierTitleStatus | null {
  const v = fold(value);
  if (v.startsWith("BAIXAD")) return "paid";
  if (v.startsWith("VENCID")) return "overdue";
  if (v.includes("VENCER")) return "open";
  return null;
}

/** O título lido da view, no formato do portal. */
export interface TitleRow {
  nufin: string;
  supplierCode: string;
  supplierName: string | null;
  nunota: number | null;
  trackId: string | null;
  document: string | null;
  installment: string | null;
  issuedAt: string | null;
  dueDate: string | null;
  paidAt: string | null;
  currency: string | null;
  fxRate: number | null;
  amountBrl: number | null;
  amountCurrency: number | null;
  paidBrl: number | null;
  paidCurrency: number | null;
  openBrl: number | null;
  openCurrency: number | null;
  balanceBrl: number | null;
  status: SupplierTitleStatus;
  daysLate: number | null;
  provisional: boolean;
  owed: boolean;
  extra: Record<string, string | number | null> | null;
}

/**
 * O título é do fornecedor para a Wellmix (a receber)? Pelo sinal do saldo
 * com o fornecedor (negativo) e, no título já baixado (saldo zero), pela
 * coluna do tipo, quando a view a traz (RECDESP: 1 recebe, -1 paga).
 */
function isOwed(balance: number | null, direction: unknown): boolean {
  if (balance) return balance < 0;
  if (blank(direction)) return false;
  const n = num(direction);
  if (n !== null) return n > 0;
  return /RECEB|RECEITA/.test(fold(direction));
}

export function titleFromRow(
  row: SankhyaRow,
  map: TitleColumns = titleColumns(Object.keys(row)),
): TitleRow | null {
  const get = (f: Field) => (map[f] ? row[map[f]!] : null);
  const nufin = viewCode(get("nufin"));
  const supplierCode = viewCode(get("supplierCode"));
  if (!nufin || !supplierCode) return null;
  const amountBrl = num(get("amountBrl"));
  const openBrl = num(get("openBrl"));
  const balanceBrl = num(get("balanceBrl"));
  const daysLate = num(get("daysLate"));
  const used = new Set(Object.values(map));
  const extra: Record<string, string | number | null> = {};
  for (const [k, v] of Object.entries(row))
    if (!used.has(k) && !blank(v))
      extra[k.toUpperCase()] =
        typeof v === "number" ? v : String(v).trim().slice(0, 200);
  const nunota = num(get("nunota"));
  return {
    nufin,
    supplierCode,
    supplierName: text(get("supplierName"), 200),
    nunota: nunota && nunota > 0 ? Math.trunc(nunota) : null,
    trackId: text(get("trackId"), 60),
    document: text(get("document"), 60),
    installment: text(get("installment"), 20),
    issuedAt: sankhyaDate(get("issuedAt")),
    dueDate: sankhyaDate(get("dueDate")),
    paidAt: sankhyaDate(get("paidAt")),
    currency: titleCurrency(get("currency")),
    fxRate: num(get("fxRate")),
    amountBrl,
    amountCurrency: num(get("amountCurrency")),
    paidBrl: num(get("paidBrl")),
    paidCurrency: num(get("paidCurrency")),
    openBrl,
    openCurrency: num(get("openCurrency")),
    balanceBrl,
    status:
      titleStatus(get("status")) ??
      (openBrl === 0 ? "paid" : daysLate && daysLate > 0 ? "overdue" : "open"),
    daysLate,
    provisional: fold(get("provisional")) === "S",
    owed: isOwed(balanceBrl, get("direction")),
    extra: Object.keys(extra).length ? extra : null,
  };
}
