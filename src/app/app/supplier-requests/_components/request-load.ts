import type { SupplierRequest } from "@/lib/db/schema";
import { containerComposition } from "@/lib/container-composition";
import { cbmFromDimensions } from "@/lib/logistics/cbm";
import { requestItemSpecs } from "@/lib/supplier-request-specs";

/*
 * Lista de Solicitações ao fornecedor no nível da solicitação (dono,
 * 18/11/2026): quantas programações e quantos containers cada programação
 * ocupa, somando os produtos da solicitação. Só a conta, sem banco.
 */

type Line = Pick<SupplierRequest, "id" | "item" | "quantity" | "schedule">;

/** Programações da solicitação: a maior entre os produtos (sem programação, 1). */
export function requestRounds(products: readonly Line[]): number {
  return Math.max(1, ...products.map((p) => p.schedule?.items.length ?? 0));
}

/**
 * Containers de cada programação (menor e maior), enchidos produto a
 * produto pela caixa master e o CBM (o das medidas quando não há CBM).
 * Nulo quando algum produto não tem caixa master ou CBM: a conta sem ele
 * daria um número errado.
 */
export function requestContainersPerRound(
  products: readonly Line[],
  capacityCbm: number | null,
): { min: number; max: number } | null {
  if (!capacityCbm || capacityCbm <= 0 || !products.length) return null;
  const rounds = requestRounds(products);
  const items = products.map((p) => {
    const specs = requestItemSpecs(p);
    const cbm =
      specs.cbmPerCarton ||
      cbmFromDimensions(specs.lengthCm, specs.widthCm, specs.heightCm);
    const pieces = p.schedule?.items.length
      ? p.schedule.items.map((i) => i.quantity)
      : [p.quantity];
    return {
      key: p.id,
      name: p.id,
      masterCartonQty: specs.masterCartonQty,
      cbmPerCarton: cbm || null,
      pieces,
    };
  });
  const composition = containerComposition(items, rounds, capacityCbm);
  if (composition.missing.length || composition.tooBig.length) return null;
  const perRound = Array.from(
    { length: rounds },
    (_, r) => composition.rows.filter((row) => row.cells[r]).length,
  ).filter((n) => n > 0);
  if (!perRound.length) return null;
  return { min: Math.min(...perRound), max: Math.max(...perRound) };
}

/*
 * Colunas da lista de Consultas (dono, 10/12/2026; docs/SUPPLIER_REQUESTS.md,
 * "Colunas da lista de Consultas"): ainda não há pedido, então a linha mostra
 * o que a consulta tem, pelos itens dela (os cancelados e recusados ficam de
 * fora): itens, programações pelas datas (a mesma data em vários itens é uma
 * programação só), o ETD da primeira à última, os containers de referência
 * enchidos programação a programação, o CBM pelas caixas master e o valor
 * de compra (o preço respondido pelo fornecedor ou, sem ele, o do Book).
 */

type ConsultaLine = Pick<
  SupplierRequest,
  | "id"
  | "item"
  | "quantity"
  | "schedule"
  | "status"
  | "supplierCanDo"
  | "supplierPrice"
  | "supplierCurrency"
  | "supplierIncoterm"
>;

export interface ConsultaSummary {
  /** Itens vivos (cada variação × embalagem é um item). */
  items: number;
  /** Datas das programações, em ordem (vazia: sem data). */
  dates: string[];
  rounds: number;
  /** Containers somando as programações; nulo sem caixa e CBM em nenhum. */
  containers: number | null;
  /** Ocupação média dos containers (0 a 1). */
  occupancy: number | null;
  cbm: number | null;
  /** Itens sem caixa master ou CBM (a conta ficou parcial). */
  missing: number;
  /** Valor de compra por moeda. */
  amounts: { currency: string; amount: number }[];
  /** Incoterm, quando um só para todos os itens com valor. */
  incoterm: string | null;
  /** Itens sem preço (o valor ficou parcial). */
  unpriced: number;
}

export const isClosedConsultaItem = (p: Pick<SupplierRequest, "status">) =>
  p.status === "cancelled" || p.status === "declined";

export function consultaSummary(
  products: readonly ConsultaLine[],
  capacityCbm: number | null,
): ConsultaSummary {
  const live = products.filter((p) => !isClosedConsultaItem(p));
  const list = live.length ? live : products;
  const dates = [
    ...new Set(
      list.flatMap((p) => p.schedule?.items.map((i) => i.expectedAt) ?? []),
    ),
  ]
    .filter(Boolean)
    .sort();
  const rounds = Math.max(1, dates.length);
  let missing = 0;
  let cbm = 0;
  const items = list.map((p) => {
    const specs = requestItemSpecs(p);
    const perCarton =
      specs.cbmPerCarton ||
      cbmFromDimensions(specs.lengthCm, specs.widthCm, specs.heightCm) ||
      null;
    const pieces = Array.from({ length: rounds }, () => 0);
    const scheduled = p.schedule?.items ?? [];
    if (scheduled.length)
      for (const it of scheduled) {
        const i = dates.indexOf(it.expectedAt);
        pieces[i < 0 ? 0 : i] += it.quantity;
      }
    else pieces[0] = p.quantity;
    const master = specs.masterCartonQty;
    if (master && master > 0 && perCarton)
      for (const n of pieces)
        if (n > 0) cbm += Math.ceil(n / master - 1e-9) * perCarton;
    if (!(master && master > 0 && perCarton)) missing += 1;
    return {
      key: p.id,
      name: p.id,
      masterCartonQty: master,
      cbmPerCarton: perCarton,
      pieces,
    };
  });
  let containers: number | null = null;
  let occupancy: number | null = null;
  if (capacityCbm && capacityCbm > 0 && missing < list.length) {
    const composition = containerComposition(items, rounds, capacityCbm);
    let used = 0;
    let filled = 0;
    for (const row of composition.rows)
      for (const cell of row.cells)
        if (cell) {
          used += 1;
          filled += cell.cbm;
        }
    containers = used;
    occupancy = used ? filled / (used * capacityCbm) : null;
  }
  const totals = new Map<string, number>();
  const incoterms = new Set<string>();
  let unpriced = 0;
  for (const p of list) {
    const answered = p.supplierCanDo === "yes" && p.supplierPrice !== null;
    const price = answered ? p.supplierPrice : p.item.price;
    const currency =
      (answered ? (p.supplierCurrency ?? p.item.currency) : p.item.currency) ??
      null;
    if (price === null || price === undefined || !currency) {
      unpriced += 1;
      continue;
    }
    const pieces = p.schedule?.items.length
      ? p.schedule.items.reduce((s, i) => s + i.quantity, 0)
      : p.quantity;
    totals.set(currency, (totals.get(currency) ?? 0) + pieces * price);
    const incoterm = (answered ? p.supplierIncoterm : null) ?? p.item.incoterm;
    incoterms.add(incoterm ?? "");
  }
  return {
    items: list.length,
    dates,
    rounds,
    containers,
    occupancy,
    cbm: missing < list.length ? Math.round(cbm * 1000) / 1000 : null,
    missing,
    amounts: [...totals].map(([currency, amount]) => ({ currency, amount })),
    incoterm: incoterms.size === 1 ? [...incoterms][0] || null : null,
    unpriced,
  };
}
