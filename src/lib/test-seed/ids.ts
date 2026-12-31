/*
 * Carga de teste (docs/CARGA_TESTE.md): como uma linha é reconhecida como
 * "de teste". A marca é o próprio id: `tst-<cadeia>-<aleatório>`. A cadeia
 * (6 caracteres) junta tudo o que nasceu do mesmo artefato (o book, a
 * Pre-order, o produto, o pedido e o que as ações criarem depois); a cadeia
 * `base00` é a das empresas, dos logins e das linhas de produto de teste,
 * que todas as outras usam.
 *
 * Módulo puro: o banco, as telas e os testes importam.
 */

export const TEST_PREFIX = "tst-";
/** Cadeia das empresas, dos logins e dos cadastros de apoio. */
export const TEST_BASE = "base00";
/** Etiqueta no nome de tudo o que é de teste. */
export const TEST_LABEL = "[TESTE]";

const TEST_ID = /^tst-([a-z0-9]{6})-/;

export const isTestId = (v: unknown): v is string =>
  typeof v === "string" && v.startsWith(TEST_PREFIX);

/** A cadeia de um id de teste (nulo se não for de teste). */
export function testChainOf(v: unknown): string | null {
  return typeof v === "string" ? (TEST_ID.exec(v)?.[1] ?? null) : null;
}

const hex = () => crypto.randomUUID().replace(/-/g, "");

export const newTestChain = () => hex().slice(0, 6);

/** Id novo da cadeia, com 35 caracteres (cabe nas validações de id). */
export const newTestId = (chain: string) =>
  `${TEST_PREFIX}${chain}-${hex().slice(0, 24)}`;

/** Id estável de um cadastro de apoio (empresa, login, linha). */
export const testBaseId = (name: string) =>
  `${TEST_PREFIX}${TEST_BASE}-${name}`;

/** Tabelas do sistema: nunca levam a marca e a limpeza não as toca. */
const SYSTEM_TABLES: ReadonlySet<string> = new Set([
  "settings",
  "counters",
  "text_translations",
  "kpi_snapshots",
  "sankhya_stage_rows",
  "sankhya_projection",
  "customer_sales_loads",
  "customer_sales_monthly",
  "supplier_titles",
  "supplier_title_summaries",
  "supplier_title_loads",
  "partner_service_prices",
  "agency_rates",
  "project_docs",
  // Sugestão da equipe: fala da tela, não do item (docs/SUGESTOES.md).
  "suggestions",
]);

export const isSystemTable = (table: string) => SYSTEM_TABLES.has(table);

/**
 * Registros do que aconteceu: citam qualquer coisa sem mexer nela, então a
 * trava da mistura não vale.
 */
const LOG_TABLES: ReadonlySet<string> = new Set([
  "audit_log",
  "notifications",
  "step_touches",
  "message_reads",
  "acknowledgements",
  "form_drafts",
  "video_watches",
  "training_progress",
  "booking_locks",
  "agency_locks",
  "agency_reviews",
  "order_summaries",
  "order_milestones",
]);

export const isLogTable = (table: string) => LOG_TABLES.has(table);

/**
 * Colunas que dizem de qual artefato a linha é. Numa mesma linha, ou todas
 * são de teste ou nenhuma: é o que garante que um teste não mexe no real.
 */
export const TEST_PARENT_COLUMNS = [
  "orderId",
  "requestId",
  "supplierRequestId",
  "lotId",
  "bookingLotId",
  "answeredLotId",
  "bookingItemId",
  "orderItemId",
  "productId",
  "quoteId",
  "decisionId",
  "purchaseDecisionId",
  "sendId",
  "containerId",
  "salesOrderId",
  "purchaseOrderId",
  "parentOrderId",
  "splitOfOrderId",
  "sourceOrderId",
  "offerId",
  "conversationId",
  "topicId",
  "countId",
  "requirementId",
  "stageId",
  "sourcingItemId",
  "visitId",
  "paymentId",
  "kitId",
  "agreementId",
  "originalEntryId",
  "subjectId",
  "entityId",
  "orderIds",
  "baseOrderIds",
  "supplierRequestIds",
  "demandIds",
  "demandRequestId",
] as const;

const PARENTS: ReadonlySet<string> = new Set(TEST_PARENT_COLUMNS);
/** Colunas `…Id`/`…Ids`: apontam para outra linha do banco. */
const REFERENCE = /Ids?$/;
/** Quem fez (login): um login de teste não torna real em teste, nem o contrário. */
const PERSON = /UserIds?$|^userId$|^recipientIds$/;

const values = (v: unknown): string[] =>
  typeof v === "string"
    ? v
      ? [v]
      : []
    : Array.isArray(v)
      ? v.filter((x): x is string => typeof x === "string" && !!x)
      : [];

/** Ids do sistema em colunas de assunto que não são linhas ("system" etc.). */
const looksLikeRow = (v: string) => /^(tst|snk)-|^[A-Za-z0-9_-]{16,}$/.test(v);

/**
 * O que os dados gravados dizem: a cadeia (nula se não citam teste) e se
 * misturam um artefato de teste com um real.
 */
export function readTestMarks(data: object): {
  chain: string | null;
  mixed: boolean;
} {
  const text = JSON.stringify(data);
  if (!text.includes(TEST_PREFIX)) return { chain: null, mixed: false };
  let testParent = false;
  let realParent = false;
  let testReference = false;
  let chain: string | null = null;
  const take = (v: string) => {
    const c = testChainOf(v);
    if (c && c !== TEST_BASE) chain ??= c;
  };
  for (const [key, value] of Object.entries(data)) {
    if (!REFERENCE.test(key)) continue;
    for (const v of values(value)) {
      if (isTestId(v)) {
        if (PARENTS.has(key)) testParent = true;
        if (!PERSON.test(key)) testReference = true;
        take(v);
      } else if (PARENTS.has(key) && looksLikeRow(v)) realParent = true;
    }
  }
  // Ids dentro de colunas JSON (itens, eventos, links): também contam.
  if (!chain)
    for (const [, c] of text.matchAll(/tst-([a-z0-9]{6})-/g))
      if (c !== TEST_BASE) {
        chain = c;
        break;
      }
  if (realParent && !testParent && !testReference)
    return { chain: null, mixed: false };
  return { chain: chain ?? TEST_BASE, mixed: realParent };
}

/** A linha é de teste (pelo id ou pelo artefato dela)? */
export function isTestRow(row: object): boolean {
  return testRowChain(row) !== null;
}

/** A cadeia da linha: a do id dela ou a do artefato a que pertence. */
export function testRowChain(row: object): string | null {
  const r = row as Record<string, unknown>;
  const own = testChainOf(r.id);
  if (own) return own;
  for (const column of ["orderId", "subjectId"] as const) {
    const parent = testChainOf(r[column]);
    if (parent) return parent;
  }
  return null;
}

/** Os que não são de teste (indicadores de dinheiro, escolhas automáticas). */
export const withoutTests = <T extends object>(rows: readonly T[]): T[] =>
  rows.filter((r) => !isTestRow(r));

/** O que é do mesmo mundo do artefato: teste com teste, real com real. */
export const sameWorld = <T extends { id: string }>(
  rows: readonly T[],
  id: string,
): T[] => rows.filter((r) => isTestId(r.id) === isTestId(id));
