import "server-only";

import {
  getStore,
  type Order,
  type SupplierTitle,
  type SupplierTitleLoad,
  type SupplierTitleSummary,
  type User,
} from "@/lib/db";
import { isSchemaMissing } from "@/lib/db/errors";
import { listColumns } from "@/lib/db/lookup";
import { brasiliaDay } from "@/lib/dates";
import {
  SankhyaError,
  executeQuery,
  type SankhyaClientOptions,
} from "@/lib/integrations/sankhya-client";
import {
  TITLES_BACK_MONTHS,
  TITLES_PAGE,
  missingTitleColumns,
  titleColumns,
  titleFromRow,
  titleProbeSql,
  titlesSql,
  type TitleRow,
} from "@/lib/integrations/sankhya-titles";
import {
  addMonthsTo,
  buildFinanceData,
  financeTotals,
  type FinanceData,
} from "@/lib/partner-finance";
import { audit } from "./audit";

/*
 * Títulos do financeiro com o fornecedor (docs/PARTNER_DASHBOARDS.md): cópia
 * só de leitura da VW_AD_FINANCEIRO_FORNECEDOR_WELL. A carga lê em páginas
 * pelo NUFIN, em rodadas que cabem no tempo da função (o cursor fica
 * gravado), e no fim tira o que o Sankhya não traz mais e refaz os resumos:
 * um por fornecedor e o de todos. As telas leem o resumo; a lista de títulos
 * e o quadro do pedido leem a cópia, nunca o Sankhya na hora.
 */

export const ALL_SUPPLIERS = "all";
const LOAD_ID = "all";
/** Formato do resumo (`FinanceData`). */
export const FINANCE_VERSION = 1;
/** Fornecedores com nome próprio no resumo de todos; o resto, "Outros". */
export const TOP_SUPPLIERS = 20;
/** Rodada parada há mais que isso recomeça do zero. */
const STALE_RUN_MS = 6 * 3_600_000;

const titleId = (nufin: string) => `st${nufin}`;
const summaryId = (code: string) => `sf${code}`;

const errorText = (e: unknown) =>
  (e instanceof SankhyaError
    ? e.detail || e.code
    : e instanceof Error
      ? e.message
      : String(e)
  ).slice(0, 480);

const isNotConfigured = (e: unknown) =>
  e instanceof SankhyaError && e.code === "sankhya_not_configured";

async function upsert<K extends "supplier_titles" | "supplier_title_summaries">(
  table: K,
  rows: Array<Record<string, unknown> & { id: string }>,
) {
  const store = getStore();
  if (store.upsertMany) {
    for (let i = 0; i < rows.length; i += 500)
      await store.upsertMany(table, rows.slice(i, i + 500) as never);
    return;
  }
  for (const { id, ...rest } of rows)
    if (await store.get(table, id))
      await store.update(table, id, rest as never);
    else await store.create(table, { id, ...rest } as never);
}

const titleRow = (t: TitleRow, runId: string, loadedAt: string) => ({
  id: titleId(t.nufin),
  ...t,
  runId,
  loadedAt,
});

export async function readTitleLoad(): Promise<SupplierTitleLoad | null> {
  return getStore()
    .get("supplier_title_loads", LOAD_ID)
    .catch(() => null);
}

async function saveLoad(patch: Partial<SupplierTitleLoad>) {
  const store = getStore();
  if (await store.get("supplier_title_loads", LOAD_ID))
    await store.update("supplier_title_loads", LOAD_ID, patch);
  else
    await store.create("supplier_title_loads", {
      id: LOAD_ID,
      runId: null,
      cursor: null,
      rows: 0,
      startedAt: null,
      loadedAt: null,
      triedAt: null,
      error: null,
      missingColumns: null,
      ...patch,
    } as never);
}

/* ---- Resumos ------------------------------------------------------------ */

const SUMMARY_COLUMNS = [
  "supplierCode",
  "supplierName",
  "nunota",
  "dueDate",
  "paidAt",
  "issuedAt",
  "currency",
  "openCurrency",
  "amountCurrency",
  "amountBrl",
  "openBrl",
  "paidCurrency",
  "paidBrl",
  "balanceBrl",
  "status",
  "provisional",
  "owed",
] as const;
type SummaryTitle = Pick<SupplierTitle, (typeof SUMMARY_COLUMNS)[number]>;

function summaryRow(
  code: string,
  titles: readonly SummaryTitle[],
  loadedAt: string,
) {
  const all = code === ALL_SUPPLIERS;
  const data = buildFinanceData(titles, all ? { top: TOP_SUPPLIERS } : {});
  return {
    id: summaryId(code),
    supplierCode: code,
    supplierName: all
      ? null
      : (titles.find((t) => t.supplierName)?.supplierName ?? null),
    version: FINANCE_VERSION,
    titles: titles.length,
    balanceBrl: data.balanceBrl,
    ...financeTotals(data, brasiliaDay(loadedAt)),
    data,
    loadedAt,
  };
}

/** Refaz os resumos de todos os fornecedores e o geral, da cópia gravada. */
export async function rebuildTitleSummaries(now = new Date()): Promise<number> {
  const store = getStore();
  const titles = await listColumns(store, "supplier_titles", SUMMARY_COLUMNS);
  const loadedAt = now.toISOString();
  const bySupplier = new Map<string, SummaryTitle[]>();
  for (const t of titles) {
    const list = bySupplier.get(t.supplierCode);
    if (list) list.push(t);
    else bySupplier.set(t.supplierCode, [t]);
  }
  const rows = [...bySupplier].map(([code, list]) =>
    summaryRow(code, list, loadedAt),
  );
  rows.push(summaryRow(ALL_SUPPLIERS, titles, loadedAt));
  // Um resumo grande por vez pesa pouco; de 50 em 50 o pedido não estoura.
  for (let i = 0; i < rows.length; i += 50)
    await upsert("supplier_title_summaries", rows.slice(i, i + 50));
  const keep = new Set(rows.map((r) => r.id));
  const old = await listColumns(store, "supplier_title_summaries", [
    "supplierCode",
  ]);
  for (const r of old)
    if (!keep.has(r.id)) await store.remove("supplier_title_summaries", r.id);
  return rows.length;
}

/* ---- Carga -------------------------------------------------------------- */

export type TitlesRun = {
  state: "done" | "running" | "fresh" | "not_configured" | "error";
  rows: number;
  message?: string;
};

const sinceDay = (now: Date) =>
  addMonthsTo(brasiliaDay(now), -TITLES_BACK_MONTHS);

/**
 * Uma rodada da carga de todos os títulos: continua do cursor gravado, ou
 * começa outra se a de hoje ainda não terminou. `force`: relê mesmo assim.
 */
export async function runTitlesLoad(
  budgetMs: number,
  {
    now = () => Date.now(),
    force = false,
    options = {},
  }: {
    now?: () => number;
    force?: boolean;
    options?: SankhyaClientOptions;
  } = {},
): Promise<TitlesRun> {
  const started = now();
  let load = await readTitleLoad();
  const running =
    !!load?.cursor &&
    !!load.runId &&
    !!load.startedAt &&
    started - Date.parse(load.startedAt) < STALE_RUN_MS;
  if (
    !running &&
    !force &&
    load?.loadedAt &&
    brasiliaDay(load.loadedAt) === brasiliaDay(new Date(started))
  )
    return { state: "fresh", rows: load.rows };
  try {
    const probe = await executeQuery(titleProbeSql(), options);
    const columns = titleColumns(probe.columns);
    if (!running) {
      await saveLoad({
        runId: String(started),
        cursor: "0",
        rows: 0,
        startedAt: new Date(started).toISOString(),
        triedAt: new Date(started).toISOString(),
        missingColumns: probe.columns.length
          ? missingTitleColumns(probe.columns)
          : null,
      });
      load = await readTitleLoad();
    }
    const runId = load!.runId!;
    let cursor = load!.cursor ?? "0";
    let rows = load!.rows ?? 0;
    const since = sinceDay(new Date(started));
    for (;;) {
      const table = await executeQuery(
        titlesSql({ after: cursor, since, dueColumn: columns.dueDate }),
        options,
      );
      const loadedAt = new Date(now()).toISOString();
      const titles = table.rows
        .map((r) => titleFromRow(r, columns))
        .filter((t): t is TitleRow => !!t);
      await upsert(
        "supplier_titles",
        titles.map((t) => titleRow(t, runId, loadedAt)),
      );
      rows += titles.length;
      const last = titles.at(-1)?.nufin;
      if (table.rows.length < TITLES_PAGE) break;
      // Página cheia sem nenhum NUFIN lido: a view mudou de formato.
      if (!last || last === cursor)
        throw new Error("A view não trouxe o NUFIN dos títulos.");
      cursor = last;
      await saveLoad({ cursor, rows });
      if (now() - started > budgetMs) return { state: "running", rows };
    }
    await dropVanished(runId, rows);
    await rebuildTitleSummaries(new Date(now()));
    const loadedAt = new Date(now()).toISOString();
    await saveLoad({
      cursor: null,
      rows,
      loadedAt,
      triedAt: loadedAt,
      error: null,
    });
    return { state: "done", rows };
  } catch (e) {
    if (isNotConfigured(e)) return { state: "not_configured", rows: 0 };
    const message = errorText(e);
    // A cópia anterior fica; só o erro e a hora da tentativa mudam.
    await saveLoad({
      triedAt: new Date(now()).toISOString(),
      error: message,
    }).catch(() => undefined);
    return { state: "error", rows: 0, message };
  }
}

/**
 * Tira da cópia os títulos que a rodada não trouxe (excluídos no Sankhya ou
 * fora da janela). Rodada que trouxe menos da metade do que há guardado não
 * apaga nada: parece leitura pela metade, não mudança de verdade.
 */
async function dropVanished(runId: string, read: number) {
  const store = getStore();
  const kept = await listColumns(store, "supplier_titles", ["runId"]);
  const gone = kept.filter((t) => t.runId !== runId);
  if (!gone.length || read * 2 < kept.length) return;
  for (let i = 0; i < gone.length; i += 20)
    await Promise.all(
      gone.slice(i, i + 20).map((t) => store.remove("supplier_titles", t.id)),
    );
}

/** Lê de novo, agora, os títulos de um fornecedor e refaz o resumo dele. */
export async function refreshSupplierTitles(
  user: User,
  supplierCode: string,
  now = new Date(),
  options: SankhyaClientOptions = {},
): Promise<TitlesRun> {
  const store = getStore();
  try {
    const probe = await executeQuery(titleProbeSql(), options);
    const columns = titleColumns(probe.columns);
    const runId = `r${now.getTime()}`;
    const loadedAt = now.toISOString();
    const titles: TitleRow[] = [];
    let cursor = "0";
    for (;;) {
      const table = await executeQuery(
        titlesSql({
          after: cursor,
          since: sinceDay(now),
          dueColumn: columns.dueDate,
          supplierCode,
        }),
        options,
      );
      titles.push(
        ...table.rows
          .map((r) => titleFromRow(r, columns))
          .filter((t): t is TitleRow => !!t && t.supplierCode === supplierCode),
      );
      const last = titles.at(-1)?.nufin;
      if (table.rows.length < TITLES_PAGE || !last || last === cursor) break;
      cursor = last;
    }
    await upsert(
      "supplier_titles",
      titles.map((t) => titleRow(t, runId, loadedAt)),
    );
    const keep = new Set(titles.map((t) => titleId(t.nufin)));
    const old = await listColumns(store, "supplier_titles", ["nufin"], {
      filter: { supplierCode },
    });
    for (const r of old)
      if (!keep.has(r.id)) await store.remove("supplier_titles", r.id);
    await upsert("supplier_title_summaries", [
      summaryRow(supplierCode, titles, loadedAt),
    ]);
    await audit(
      user,
      "supplier_titles.refresh",
      "party",
      supplierCode,
      `Financeiro do fornecedor ${supplierCode} atualizado do Sankhya: ${titles.length} título(s)`,
    );
    return { state: "done", rows: titles.length };
  } catch (e) {
    if (isNotConfigured(e)) return { state: "not_configured", rows: 0 };
    return { state: "error", rows: 0, message: errorText(e) };
  }
}

/* ---- Leitura ------------------------------------------------------------ */

export type FinanceSummary = Omit<SupplierTitleSummary, "data"> & {
  data: FinanceData;
};

/** O resumo pronto do fornecedor (ou de todos); nulo: ainda não há. */
export async function readFinanceSummary(
  code: string,
): Promise<FinanceSummary | null> {
  try {
    const row = await getStore().get(
      "supplier_title_summaries",
      summaryId(code),
    );
    return row && row.version === FINANCE_VERSION
      ? (row as FinanceSummary)
      : null;
  } catch (e) {
    if (isSchemaMissing(e)) return null;
    throw e;
  }
}

export type FinanceSupplier = Pick<
  SupplierTitleSummary,
  | "supplierCode"
  | "supplierName"
  | "titles"
  | "balanceBrl"
  | "openBrl"
  | "overdueBrl"
  | "forecastBrl"
  | "paidYearBrl"
>;

/** Os fornecedores com título, com os totais prontos (só a Wellmix lê). */
export async function listFinanceSuppliers(): Promise<FinanceSupplier[]> {
  const rows = await listColumns(getStore(), "supplier_title_summaries", [
    "supplierCode",
    "supplierName",
    "titles",
    "balanceBrl",
    "openBrl",
    "overdueBrl",
    "forecastBrl",
    "paidYearBrl",
  ]).catch(() => []);
  return rows.filter((r) => r.supplierCode !== ALL_SUPPLIERS);
}

/** Os títulos de um fornecedor, do vencimento mais antigo ao mais distante. */
export async function supplierTitles(code: string): Promise<SupplierTitle[]> {
  return getStore()
    .list("supplier_titles", {
      filter: { supplierCode: code },
      orderBy: "dueDate",
    })
    .catch(() => []);
}

/** NUNOTAs do pedido no Sankhya: a dele e as que nasceram dela. */
export function orderNunotas(
  order: Pick<Order, "sankhyaCode" | "sankhyaChain">,
): number[] {
  const own = Number(order.sankhyaCode);
  return [
    ...new Set([
      ...(Number.isInteger(own) && own > 0 ? [own] : []),
      ...(order.sankhyaChain ?? []).map((d) => d.nunota),
    ]),
  ];
}

/**
 * Os títulos do Sankhya de um pedido (passo Financeiro do Supplier): pela
 * NUNOTA do pedido e das notas dele ou pelo TRACK_ID, só os do fornecedor do
 * pedido (o frete e o despachante também citam a mesma nota).
 */
export async function orderTitles(order: Order): Promise<SupplierTitle[]> {
  const store = getStore();
  const nunotas = orderNunotas(order);
  if (!nunotas.length && !order.sankhyaTrackId) return [];
  const party = await store.get("parties", order.supplierId).catch(() => null);
  if (!party?.sankhyaCode) return [];
  try {
    const [byNote, byTrack] = await Promise.all([
      nunotas.length
        ? store.list("supplier_titles", {
            filter: { supplierCode: party.sankhyaCode, nunota: nunotas },
          })
        : [],
      order.sankhyaTrackId
        ? store.list("supplier_titles", {
            filter: {
              supplierCode: party.sankhyaCode,
              trackId: order.sankhyaTrackId,
            },
          })
        : [],
    ]);
    return [
      ...new Map([...byNote, ...byTrack].map((t) => [t.id, t])).values(),
    ].sort((a, b) => (a.dueDate ?? "9").localeCompare(b.dueDate ?? "9"));
  } catch (e) {
    if (isSchemaMissing(e)) return [];
    throw e;
  }
}
