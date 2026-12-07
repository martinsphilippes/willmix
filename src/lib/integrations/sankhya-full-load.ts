import "server-only";
import type { User } from "@/lib/db";
import {
  executeQuery,
  type SankhyaRow,
  type SankhyaTable,
} from "./sankhya-client";
import {
  FULL_LOAD_KEY,
  fullLoadProbeSql,
  fullLoadSql,
  missingColumns,
  sampleSql,
  viewLoadProbeSql,
  viewLoadSql,
  type FullLoadEntity,
} from "./sankhya-mapping";
import {
  missingViewColumns,
  PRODUCT_VIEW,
  productRowFromView,
  productSupplierFromView,
  SUPPLIER_VIEW,
  IMPORT_PAYMENT_VIEW,
} from "./sankhya-views";
import {
  applyStockBalances,
  auditImport,
  importContext,
  upsertGroups,
  upsertStockLocations,
  upsertPartners,
  upsertCustomersFromView,
  upsertPaymentConditions,
  upsertImportConditions,
  upsertProductSuppliers,
  upsertProducts,
  upsertSuppliersFromView,
  type ContextScope,
  type ImportLine,
  type ImportOutcome,
} from "./sankhya-import";
import {
  getSankhyaErpSettings,
  readSetting,
  writeSetting,
} from "./sankhya-settings";

/*
 * Carga completa do Sankhya para o portal (aba Carga do Sankhya;
 * docs/SANKHYA.md): condições de pagamento (TGFTPV), fornecedores
 * (VW_AD_FORNECEDOR_WELL; a TGFPAR com FORNECEDOR = S se a view falhar),
 * vendedores (VW_AD_VENDEDOR_WELL), clientes (VW_AD_CLIENTE_WELL;
 * docs/ECONOMIC_GROUPS.md), produtos (VW_AD_PRODUTO_WELL; a TGFPRO se a view
 * falhar), o vínculo produto × fornecedor (VW_AD_PRODUTO_FORNECEDOR_WELL), com os grupos que
 * eles usam), locais de estoque (TGFLOC), saldos por local (TGFEST da empresa
 * da Integração) e o histórico de notas de importação (TGFCAB das TOPs de
 * importação, com itens, títulos e cadastros). Lê por faixas de código e grava em lotes; cada
 * chamada trabalha até o limite de tempo e guarda onde parou (tabela
 * settings, chave `sankhya.load.<entidade>`). Chamar de novo continua.
 */

export interface FullLoadProgress {
  /** Último código gravado. */
  after: number;
  /** Tamanho da faixa de código por lote (ajusta sozinho). */
  span: number;
  done: boolean;
  /** Quantos ainda faltavam na última consulta. */
  remaining: number | null;
  counts: Partial<Record<ImportOutcome | "failed", number>>;
  /** Colunas do mapeamento que o ERP não tem (lidas com *). */
  missing: string[];
  /** Fotos do Sankhya puladas por erro do gateway ("CODPROD COLUNA: erro"); a próxima passada tenta de novo. */
  failed?: string[];
  startedAt: string | null;
  updatedAt: string | null;
  /**
   * Fornecedores e produtos: de onde a carga leu (a view do portal ou, se ela
   * falhou, a tabela). Ausente nas cargas de antes.
   */
  source?: "view" | "table";
}

const EMPTY: FullLoadProgress = {
  after: 0,
  span: 500,
  done: false,
  remaining: null,
  counts: {},
  missing: [],
  startedAt: null,
  updatedAt: null,
};

const keyOf = (entity: FullLoadEntity) => `sankhya.load.${entity}`;

export async function getFullLoadProgress(
  entity: FullLoadEntity,
): Promise<FullLoadProgress> {
  return {
    ...EMPTY,
    ...((await readSetting<FullLoadProgress>(keyOf(entity))) ?? {}),
  };
}

export async function resetFullLoad(entity: FullLoadEntity) {
  await writeSetting(keyOf(entity), EMPTY);
}

/**
 * Lote por faixa. Parceiros e produtos pedem todas as colunas (para guardar
 * todos os códigos do Sankhya); se o ERP recusar, cai nas colunas do
 * mapeamento. Locais, saldos e notas já vêm prontos do SQL.
 */
async function fetchRange(
  entity: FullLoadEntity,
  after: number,
  upTo: number,
  codEmp: number | null,
  source: "view" | "table" = "table",
): Promise<{ table: SankhyaTable; missing: string[] }> {
  if ((entity === "partners" || entity === "products") && source === "view") {
    const table = await executeQuery(viewLoadSql(entity, after, upTo));
    return {
      table,
      missing: table.rows.length
        ? missingViewColumns(
            entity === "partners" ? "suppliers" : "products",
            table.columns.length ? table.columns : Object.keys(table.rows[0]),
          ).map(
            (c) =>
              `${entity === "partners" ? SUPPLIER_VIEW : PRODUCT_VIEW}.${c}`,
          )
        : [],
    };
  }
  if (
    entity === "partners" ||
    entity === "products" ||
    entity === "paymentConditions"
  ) {
    try {
      const table = await executeQuery(fullLoadSql(entity, after, upTo, true));
      return {
        table,
        missing:
          entity === "paymentConditions"
            ? []
            : missingColumns(entity, table.columns),
      };
    } catch {
      return {
        table: await executeQuery(fullLoadSql(entity, after, upTo)),
        missing: [],
      };
    }
  }
  return {
    table: await executeQuery(fullLoadSql(entity, after, upTo, false, codEmp)),
    missing: [],
  };
}

/** Linhas por lote: notas são pesadas (pedido, itens, etapas, títulos). */
const ROWS: Record<FullLoadEntity, { min: number; max: number }> = {
  paymentConditions: { min: 100, max: 400 },
  // Cada parceiro/produto grava várias linhas no banco: lotes menores
  // cabem na rodada (no Supabase, 300 por lote passava do limite de 60 s).
  partners: { min: 40, max: 120 },
  // Vendedores: uma leitura só (rca.ts).
  sellers: { min: 1, max: 1 },
  customers: { min: 40, max: 120 },
  products: { min: 40, max: 120 },
  // Linhas da view (vários portos por par): as de um produto ficam juntas.
  productSuppliers: { min: 100, max: 400 },
  stockLocations: { min: 100, max: 400 },
  stockBalances: { min: 100, max: 400 },
  // Lotes de até 8 notas (12/11/2026): com a nota levando ~1,3 s no portal,
  // a consulta ao Sankhya (custo quase fixo por lote) pesava mais que a
  // gravação; o cursor continua gravado a cada lote.
  // Fotos: a faixa e os lotes ficam em sankhya-images.ts.
  productImages: { min: 60, max: 200 },
  // Caixas: a faixa e os lotes ficam em sankhya-cartons.ts.
  productCartons: { min: 100, max: 600 },
  // Cópia para análise: páginas de 4.000 em sankhya-stage.ts.
  stagePurchaseHeaders: { min: 1, max: 4000 },
  stagePurchaseItems: { min: 1, max: 4000 },
  stagePurchaseLinks: { min: 1, max: 4000 },
  stagePurchaseTracks: { min: 1, max: 4000 },
};

export interface FullLoadResult {
  progress: FullLoadProgress;
  lines: ImportLine[];
}

/**
 * Processa lotes até `budgetMs` (padrão 30 s, abaixo do limite de 60 s da
 * Vercel) e
 * devolve o progresso. Rodar de novo continua de onde parou.
 */
export async function runFullLoad(
  user: User,
  entity: FullLoadEntity,
  budgetMs = 30_000,
  /**
   * `brief`: a auditoria guarda só o resumo da rodada, sem a lista de até
   * 500 registros (rodada diária: a cada 30 s, todos os dias).
   */
  { brief = false }: { brief?: boolean } = {},
): Promise<FullLoadResult> {
  if (entity === "productCartons") {
    const { runCartonLoad } = await import("./sankhya-cartons");
    return { progress: await runCartonLoad(user, budgetMs), lines: [] };
  }
  if (entity === "productImages") {
    const { runImageLoad } = await import("./sankhya-images");
    return { progress: await runImageLoad(user, budgetMs), lines: [] };
  }
  if (entity === "sellers") return runSellerLoad(user);
  if (entity === "paymentConditions") {
    const viaView = await runImportConditionsLoad(user);
    if (viaView) return viaView;
  }
  if (entity.startsWith("stage")) {
    const { datasetOfEntity, runStageLoad } = await import("./sankhya-stage");
    const dataset = datasetOfEntity(entity);
    if (dataset)
      return {
        progress: await runStageLoad(user, dataset, budgetMs),
        lines: [],
      };
  }
  const started = Date.now();
  const progress = await getFullLoadProgress(entity);
  if (progress.done) return { progress, lines: [] };
  progress.startedAt ??= new Date().toISOString();
  const erp = await getSankhyaErpSettings();
  const codEmp = erp.codEmp ?? null;
  // Um contexto por lote, só com os cadastros dos códigos do lote (antes, a
  // cada 30 s, as tabelas inteiras de parceiros e produtos; 07/12/2026).
  const out: ImportLine[] = [];
  const key = FULL_LOAD_KEY[entity];
  const limit = ROWS[entity];

  // O progresso é gravado a cada lote: se a função for cortada no limite de
  // tempo, a próxima rodada continua do último lote gravado.
  let counted = 0;
  const persist = async () => {
    for (const line of out.slice(counted))
      progress.counts[line.outcome] = (progress.counts[line.outcome] ?? 0) + 1;
    counted = out.length;
    progress.updatedAt = new Date().toISOString();
    await writeSetting(keyOf(entity), progress);
  };
  // Pelo menos um lote por chamada; outro só se couber no tempo que falta
  // (pelo tempo do último lote).
  let lastBatchMs = 0;
  // Fornecedores e produtos: a view do portal; se ela falhar, a tabela
  // (fica a escolha da primeira rodada até recomeçar).
  const viewEntity = entity === "partners" || entity === "products";
  const probeOf = async (after: number) => {
    if (viewEntity && progress.source !== "table") {
      try {
        const table = await executeQuery(viewLoadProbeSql(entity, after));
        progress.source = "view";
        return table;
      } catch (error) {
        if (progress.source === "view") throw error;
        console.warn(
          `[sankhya-load] ${entity}: view falhou, lendo a tabela`,
          error,
        );
        progress.source = "table";
      }
    }
    return executeQuery(fullLoadProbeSql(entity, after, codEmp));
  };
  do {
    const batchStarted = Date.now();
    const probe = await probeOf(progress.after);
    const next = Number(probe.rows[0]?.NEXTCODE);
    progress.remaining = Number(probe.rows[0]?.REMAINING) || 0;
    if (!Number.isFinite(next) || !progress.remaining) {
      progress.done = true;
      break;
    }
    // Começa no próximo código existente (pula buracos na numeração).
    const from = next - 1;
    const upTo = from + progress.span;
    const fetched = await fetchRange(
      entity,
      from,
      upTo,
      codEmp,
      progress.source,
    );
    if (fetched.missing.length)
      progress.missing = [
        ...new Set([...progress.missing, ...fetched.missing]),
      ];
    // Lote grande demais: grava só o começo e continua dali (os saldos de
    // um mesmo produto ficam juntos).
    const all = fetched.table.rows;
    let rows = all.slice(0, limit.max);
    if (
      all.length > limit.max &&
      (entity === "stockBalances" || entity === "productSuppliers")
    ) {
      const lastProd = rows[rows.length - 1]?.[key];
      rows = all.filter((r, i) => i < limit.max || r[key] === lastProd);
    }
    const truncated = rows.length < all.length;
    const fromView = progress.source === "view";
    if (entity === "products" && fromView) rows = rows.map(productRowFromView);
    const ctx = await importContext(user, true, fullLoadScope(entity, rows));
    ctx.out = out;

    if (entity === "paymentConditions") {
      await upsertPaymentConditions(ctx, rows);
    } else if (entity === "partners") {
      if (progress.source === "view") await upsertSuppliersFromView(ctx, rows);
      else await upsertPartners(ctx, rows);
    } else if (entity === "productSuppliers") {
      await upsertProductSuppliers(ctx, rows);
    } else if (entity === "customers") {
      await upsertCustomersFromView(ctx, rows);
    } else if (entity === "stockLocations") {
      await upsertStockLocations(ctx, rows);
    } else if (entity === "stockBalances") {
      await applyStockBalances(ctx, rows);
    } else {
      const groupCodes = [
        ...new Set(rows.map((r) => r.CODGRUPOPROD).filter((v) => v != null)),
      ];
      let groups: SankhyaRow[] = [];
      if (groupCodes.length) {
        try {
          groups = (
            await executeQuery(
              sampleSql("productGroups", groupCodes as number[]),
            )
          ).rows;
        } catch {
          groups = (
            await executeQuery(
              sampleSql("productGroups", groupCodes as number[], true),
            )
          ).rows;
        }
      }
      const lineByGroup = await upsertGroups(ctx, groups);
      await upsertProducts(ctx, rows, lineByGroup, erp.currency, {
        fromView,
      });
    }

    // Na view de fornecedores o código é COD_FORNECEDOR; os produtos já
    // viraram linhas da TGFPRO (CODPROD).
    const keyOf =
      entity === "partners" && progress.source === "view"
        ? "COD_FORNECEDOR"
        : key;
    const last = rows.length
      ? Math.max(...rows.map((r) => Number(r[keyOf]) || 0))
      : upTo;
    progress.after = truncated ? last : Math.max(upTo, last);
    // Faixa adaptativa: mira entre o mínimo e o máximo de linhas por lote.
    if (all.length > limit.max)
      progress.span = Math.max(1, Math.floor(progress.span / 2));
    else if (all.length < limit.min)
      progress.span = Math.min(1_000_000, progress.span * 2);
    await persist();
    lastBatchMs = Date.now() - batchStarted;
  } while (Date.now() - started + lastBatchMs < budgetMs);

  await persist();
  if (out.length)
    await auditImport(user, `full:${entity}`, out, { lines: !brief });
  return { progress, lines: out };
}

/** Código do Sankhya como o portal grava (sem zeros à esquerda). */
const codeOf = (v: unknown): string[] => {
  const raw = v == null ? "" : String(v).trim();
  if (!raw || raw === "0") return [];
  return /^\d{1,12}$/.test(raw)
    ? [...new Set([raw, String(Number(raw))])]
    : [raw];
};

/**
 * Os cadastros do portal que um lote da carga completa usa (mais os sem
 * código, que a carga liga por CNPJ, nome ou SKU). Os grupos vão inteiros:
 * casam também pelo nome e são poucos.
 */
export function fullLoadScope(
  entity: FullLoadEntity,
  rows: SankhyaRow[],
): ContextScope {
  const pick = (...cols: string[]) =>
    rows.flatMap((r) => cols.flatMap((c) => codeOf(r[c])));
  switch (entity) {
    case "partners":
      return {
        parties: pick("COD_FORNECEDOR", "CODPARC"),
        products: [],
        lines: [],
      };
    case "customers":
      return { parties: pick("COD_CLIENTE"), products: [], lines: [] };
    case "products":
      return {
        parties: pick("CODPARCFORN"),
        products: pick("CODPROD"),
        lines: "all",
      };
    case "productSuppliers": {
      const parsed = rows
        .map(productSupplierFromView)
        .filter((r): r is NonNullable<typeof r> => r != null);
      return {
        parties: parsed.map((r) => r.supplierCode),
        products: parsed.map((r) => r.productCode),
        lines: [],
      };
    }
    case "stockBalances":
      return { parties: [], products: pick("CODPROD"), lines: [] };
    default:
      return { parties: [], products: [], lines: [] };
  }
}

/**
 * Condições de pagamento pela VW_AD_CONDPAGTO_IMPORT_WELL (03/12/2026): uma
 * leitura só (umas 40 linhas). Se a view falhar, nulo: a carga segue pela
 * TGFTPV, como antes.
 */
async function runImportConditionsLoad(
  user: User,
): Promise<FullLoadResult | null> {
  let table: SankhyaTable;
  try {
    table = await executeQuery(`SELECT * FROM ${IMPORT_PAYMENT_VIEW}`);
  } catch (error) {
    console.warn(
      "[sankhya-load] paymentConditions: view de importação falhou, lendo a TGFTPV",
      error,
    );
    return null;
  }
  const now = new Date().toISOString();
  const before = await getFullLoadProgress("paymentConditions");
  // As condições não usam parceiros nem produtos.
  const ctx = await importContext(user, true, {
    parties: [],
    products: [],
    lines: [],
  });
  await upsertImportConditions(ctx, table.rows);
  const counts: FullLoadProgress["counts"] = {};
  for (const line of ctx.out)
    counts[line.outcome] = (counts[line.outcome] ?? 0) + 1;
  const progress: FullLoadProgress = {
    ...EMPTY,
    after: table.rows.length,
    done: true,
    remaining: 0,
    counts,
    missing: table.rows.length ? [] : [`${IMPORT_PAYMENT_VIEW} vazia`],
    startedAt: before.done ? now : (before.startedAt ?? now),
    updatedAt: now,
    source: "view",
  };
  await writeSetting(keyOf("paymentConditions"), progress);
  return { progress, lines: ctx.out };
}

/**
 * Vendedores (RCAs) pela VW_AD_VENDEDOR_WELL (20/11/2026): uma leitura só,
 * que troca a lista de RCAs do portal e liga o vendedor ao login da equipe
 * pelo e-mail (rca.ts, syncSellers).
 */
async function runSellerLoad(user: User): Promise<FullLoadResult> {
  const { syncSellers } = await import("@/lib/services/rca");
  const now = new Date().toISOString();
  const before = await getFullLoadProgress("sellers");
  const result = await syncSellers(user);
  const progress: FullLoadProgress = {
    ...EMPTY,
    after: result.list.sellers.length,
    done: true,
    remaining: 0,
    counts: {
      updated: result.list.sellers.length,
      linked: result.linkedUsers,
    },
    missing: result.missing,
    startedAt: before.startedAt ?? now,
    updatedAt: now,
    source: result.source,
  };
  await writeSetting(keyOf("sellers"), progress);
  return { progress, lines: [] };
}
