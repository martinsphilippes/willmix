import "server-only";

import {
  getStore,
  type PurchaseStrategySend,
  type Request,
  type StrategySendLine,
  type User,
} from "@/lib/db";
import { listByIds } from "@/lib/db/lookup";
import { assertCan } from "@/lib/auth/function-access";
import { isWellmix } from "@/lib/auth/permissions";
import { assertScreen } from "@/lib/auth/screens";
import { brasiliaDay } from "@/lib/dates";
import { receivesQuote, type RecipientCheck } from "@/lib/purchase-recipients";
import type { Translate } from "@/i18n";
import {
  blockDates,
  blockKey,
  datesProblem,
  isBlockDemand,
  mergeDates,
  mergePieces,
  planItems,
  splitByDates,
  demandRounds,
  type BlockDemand,
} from "@/lib/strategy-blocks";
import { isBoxUnit } from "./purchase-history";
import {
  executeSend,
  familiesForLines,
  lastPurchases,
  MAX_RECIPIENTS,
  PurchaseStrategyError,
  strategySuppliers,
  waitingDemands,
} from "./purchase-strategy";
import { itemsOccupancy } from "./request-occupancy";
import { demandPackings } from "./strategy-packing";

/*
 * Blocos da Estratégia de compra (dono, 23/12/2026; docs/PURCHASE_DEMAND.md,
 * "Reposição em blocos por fornecedor e família"): a leitura e o envio. A
 * reposição não muda; o ajuste das quantidades e das datas fica no envio
 * (`StrategySendLine.plan`) e é o que a cotação leva.
 */

/** Demandas que um bloco leva de uma vez. */
export const MAX_BLOCK_DEMANDS = 1000;

export const blockHref = (key: string) =>
  `/app/purchase-strategy?block=${encodeURIComponent(key)}`;

export interface StrategyBlock {
  key: string;
  /** Nulo: o fornecedor não está no cadastro, ou a reposição não tem um. */
  supplierId: string | null;
  supplierName: string | null;
  family: { key: string; name: string } | null;
  demands: Request[];
}

/** Só o que cabe numa chave de endereço. */
const slug = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[^A-Za-z0-9]+/g, "-")
    .slice(0, 40);

/**
 * As reposições por fornecedor e família. O fornecedor é o da Pre-order do
 * Sankhya; sem ele, o da última compra; sem ela, o do cadastro do produto. A
 * família é a da linha do produto. Maior bloco primeiro.
 */
export async function blocksOf(
  demands: readonly Request[],
): Promise<StrategyBlock[]> {
  if (!demands.length) return [];
  const store = getStore();
  const productIds = [...new Set(demands.map((d) => d.productId!))];
  const products = new Map(
    (await listByIds(store, "products", productIds)).map((p) => [p.id, p]),
  );
  const unknown = demands.filter(
    (d) =>
      !d.preOrder?.supplierId &&
      !d.preOrder?.supplierCode &&
      !d.preOrder?.supplierName,
  );
  const [families, last] = await Promise.all([
    familiesForLines([...products.values()].map((p) => p.lineId)),
    lastPurchases(unknown.map((d) => d.productId!)),
  ]);
  const supplierOf = (d: Request) => {
    const pre = d.preOrder;
    if (pre?.supplierId)
      return { id: pre.supplierId, name: pre.supplierName ?? null };
    if (pre?.supplierCode || pre?.supplierName)
      return {
        id: null,
        key: `snk-${slug(String(pre.supplierCode ?? pre.supplierName))}`,
        name: pre.supplierName ?? String(pre.supplierCode),
      };
    const id =
      last.get(d.productId!)?.supplierId ??
      products.get(d.productId!)?.supplierId ??
      null;
    return { id, name: null };
  };
  const resolved = demands.map((d) => ({ d, supplier: supplierOf(d) }));
  const parties = new Map(
    (
      await listByIds(
        store,
        "parties",
        resolved.map((r) => r.supplier.id).filter((id): id is string => !!id),
      )
    ).map((p) => [p.id, p.name]),
  );
  const out = new Map<string, StrategyBlock>();
  for (const { d, supplier } of resolved) {
    const product = products.get(d.productId!);
    const family = product
      ? (families.ofLine.get(product.lineId) ?? null)
      : null;
    const key = blockKey(
      supplier.id ?? ("key" in supplier ? (supplier.key ?? null) : null),
      family?.key ?? null,
    );
    const block = out.get(key) ?? {
      key,
      supplierId: supplier.id,
      supplierName:
        (supplier.id ? parties.get(supplier.id) : null) ?? supplier.name,
      family,
      demands: [],
    };
    block.demands.push(d);
    out.set(key, block);
  }
  return [...out.values()].sort(
    (a, b) => b.demands.length - a.demands.length || a.key.localeCompare(b.key),
  );
}

/** Os blocos que esperam a cotação. */
export const waitingBlocks = async () =>
  blocksOf((await waitingDemands()).filter(isBlockDemand));

/** O produto do bloco: a embalagem e a unidade em que ele é cotado. */
export interface BlockProduct {
  productId: string;
  name: string;
  unit: string;
  masterQty: number | null;
  cbmPerCarton: number | null;
}

export interface BlockContent {
  demands: BlockDemand[];
  products: BlockProduct[];
}

/**
 * As entregas e a embalagem de cada produto do bloco. A demanda em caixas
 * vira peças pela caixa master; sem ela, fica na unidade gravada.
 */
export async function blockContents(
  user: User,
  blocks: readonly StrategyBlock[],
): Promise<Map<string, BlockContent>> {
  const packings = await demandPackings(
    user,
    blocks.flatMap((b) => b.demands),
  );
  return new Map(
    blocks.map((b) => {
      const products = new Map<string, BlockProduct>();
      const demands = b.demands.map((d): BlockDemand => {
        const basis = packings.get(d.id)?.facts.basis;
        const box = isBoxUnit(d.unit);
        const factor = box && basis?.perMaster ? basis.perMaster : 1;
        if (!products.has(d.productId!))
          products.set(d.productId!, {
            productId: d.productId!,
            name: d.productName,
            unit: factor > 1 ? "pcs" : d.unit,
            // Em caixas sem as peças por caixa: não há como fazer a conta.
            masterQty: box && factor === 1 ? null : (basis?.perMaster ?? null),
            cbmPerCarton: basis?.cbmPerMaster ?? null,
          });
        return {
          id: d.id,
          number: d.number ?? null,
          productId: d.productId!,
          rounds: demandRounds(d, factor),
        };
      });
      return [b.key, { demands, products: [...products.values()] }] as const;
    }),
  );
}

/** Os parceiros do bloco: o fornecedor dele primeiro, depois os da família. */
export async function blockRecipients(
  block: StrategyBlock,
  t: Translate,
): Promise<{ otherIds: string[]; checks: Map<string, RecipientCheck> }> {
  const [origin, primacy, recipients] = await Promise.all([
    strategySuppliers(block.demands).catch(() => null),
    import("./supplier-primacy"),
    import("./purchase-recipients"),
  ]);
  const others = (origin?.supplierIds ?? []).filter(
    (id) => id !== block.supplierId,
  );
  const checks = await recipients.checkRecipients(
    [...(block.supplierId ? [block.supplierId] : []), ...others],
    t,
    primacy.demandRefs(block.demands),
  );
  return {
    otherIds: others.filter((id) => receivesQuote(checks.get(id)?.type)),
    checks,
  };
}

export interface StrategyBlockInput {
  key: string;
  /** As demandas que a tela mostrou: mudou alguma, nada é enviado. */
  demandIds: string[];
  /** As programações marcadas: a data da reposição e a que vale agora. */
  columns: Array<{ from: string; to: string }>;
  /** Peças de cada produto em cada programação marcada, na mesma ordem. */
  rows: Array<{ productId: string; pieces: number[] }>;
  recipientIds: string[];
  note: string | null;
}

/**
 * Abre a cotação de um bloco: os produtos com quantidade nas programações
 * marcadas, para os parceiros escolhidos. A reposição entra inteira ou fica
 * na fila; o produto sem quantidade fica na fila; cada container de cada
 * programação precisa estar com 98% ou mais.
 */
export async function sendStrategyBlock(
  user: User,
  input: StrategyBlockInput,
  t: Translate,
): Promise<PurchaseStrategySend> {
  if (!isWellmix(user)) throw new PurchaseStrategyError("forbidden");
  assertCan(user, "purchaseStrategy.choose");
  assertScreen(user, "purchaseStrategy");
  const block = (await waitingBlocks()).find((b) => b.key === input.key);
  if (!block) throw new PurchaseStrategyError("strategy_block_changed");
  const { demands, products } = (await blockContents(user, [block])).get(
    block.key,
  )!;
  const from = input.columns.map((c) => c.from);
  const known = new Set(blockDates(demands));
  if (new Set(from).size !== from.length || from.some((d) => !known.has(d)))
    throw new PurchaseStrategyError("strategy_block_changed");
  if (
    input.rows.some((r) => r.pieces.length !== from.length) ||
    new Set(input.rows.map((r) => r.productId)).size !== input.rows.length
  )
    throw new PurchaseStrategyError("invalid_input");
  const dates = input.columns.map((c) => c.to);
  const problem = datesProblem(mergeDates(dates), brasiliaDay(new Date()));
  if (problem) throw new PurchaseStrategyError(problem);

  const items = planItems(dates, input.rows);
  if (!items.length) throw new PurchaseStrategyError("strategy_block_empty");
  const planned = new Set(items.map((i) => i.productId));
  // Só as reposições dos produtos que vão; cada uma inteira.
  const { whole, partial } = splitByDates(
    demands.filter((d) => planned.has(d.productId)),
    new Set(from),
  );
  if (partial.length) throw new PurchaseStrategyError("strategy_block_partial");
  const withDemand = new Set(whole.map((d) => d.productId));
  if ([...planned].some((id) => !withDemand.has(id)))
    throw new PurchaseStrategyError("strategy_block_changed");
  const ids = new Set(whole.map((d) => d.id));
  if (
    ids.size !== new Set(input.demandIds).size ||
    input.demandIds.some((id) => !ids.has(id))
  )
    throw new PurchaseStrategyError("strategy_block_changed");
  if (ids.size > MAX_BLOCK_DEMANDS)
    throw new PurchaseStrategyError("invalid_input");

  const productOf = new Map(products.map((p) => [p.productId, p]));
  const merged = mergeDates(dates);
  const check = await itemsOccupancy(
    input.rows
      .filter((r) => planned.has(r.productId))
      .map((r) => {
        const p = productOf.get(r.productId)!;
        return {
          key: r.productId,
          name: p.name,
          masterCartonQty: p.masterQty,
          cbmPerCarton: p.cbmPerCarton,
          pieces: mergePieces(dates, merged, r.pieces),
        };
      }),
  );
  if (check?.blocked.length)
    throw new PurchaseStrategyError("container_occupancy");

  const recipientIds = [...new Set(input.recipientIds)].slice(
    0,
    MAX_RECIPIENTS,
  );
  if (!recipientIds.length)
    throw new PurchaseStrategyError("strategy_send_recipients");
  const taken = block.demands.filter((d) => ids.has(d.id));
  const primacy = await import("./supplier-primacy");
  const { checkRecipients } = await import("./purchase-recipients");
  await primacy.ensureSupplierLogins(user, recipientIds);
  const checks = await checkRecipients(
    recipientIds,
    t,
    primacy.demandRefs(taken),
  );
  if (recipientIds.some((id) => !receivesQuote(checks.get(id)?.type)))
    throw new PurchaseStrategyError("strategy_recipient_type");
  if (!recipientIds.some((id) => checks.get(id)?.ok))
    throw new PurchaseStrategyError("strategy_send_no_ok_recipient");

  const line: StrategySendLine = {
    demandId: taken[0].id,
    demandIds: taken.map((d) => d.id),
    productId: items[0].productId,
    choice: "quote",
    recipientIds,
    decisionId: null,
    quoteId: null,
    error: null,
    recipients: [],
    plan: {
      supplierId: block.supplierId,
      supplierName: block.supplierName,
      familyCode: block.family?.key ?? null,
      familyName: block.family?.name ?? null,
      items: items.map((i) => ({
        ...i,
        unit: productOf.get(i.productId)!.unit,
      })),
    },
  };
  return executeSend(
    user,
    [line],
    taken,
    await lastPurchases(items.map((i) => i.productId)),
    checks,
    input.note,
  );
}
