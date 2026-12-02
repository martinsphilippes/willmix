import type { RequestSchedule, SupplierRequest } from "@/lib/db/schema";
import { samplingApproved } from "@/lib/supplier-request-sampling";

/*
 * Pedido da consulta (dono, 29/11/2026; docs/INQUIRY_ORDER.md): quando a
 * decisão de cada item da Consulta está tomada e os aprovados estão
 * cadastrados, a Wellmix confere tudo numa página e cria o pedido, que vai
 * ao Sankhya. Regras puras, sem banco.
 */

export type InquiryItemState =
  /** Ainda sem decisão (aberta ou respondida). */
  | "undecided"
  /** Recusada ou cancelada: fora do pedido. */
  | "declined"
  /** Aprovada e já num pedido de compra. */
  | "ordered"
  /** Aprovada, com "Necessita amostragem" e a amostra ainda não aprovada. */
  | "waiting_sample"
  /** Aprovada, sem produto cadastrado. */
  | "missing_product"
  /** Produto no portal, ainda sem o código do Sankhya (CODPROD). */
  | "missing_code"
  /** Pronta para o pedido. */
  | "ready";

type Row = Pick<
  SupplierRequest,
  | "status"
  | "productId"
  | "orderId"
  | "decidedAt"
  | "updatedAt"
  | "sampling"
  | "samplingNeed"
>;

/**
 * Situação do item para o pedido. `requireCode`: com a execução no Sankhya
 * ligada, o produto só conta como cadastrado com o CODPROD.
 */
export function inquiryItemState(
  row: Row,
  product: { sankhyaCode?: string | null } | null,
  requireCode: boolean,
): InquiryItemState {
  if (row.status === "declined" || row.status === "cancelled")
    return "declined";
  if (row.status !== "approved") return "undecided";
  if (row.orderId) return "ordered";
  if (!samplingApproved(row)) return "waiting_sample";
  if (!row.productId || !product) return "missing_product";
  if (requireCode && !product.sankhyaCode) return "missing_code";
  return "ready";
}

export interface InquiryOrderSummary {
  total: number;
  undecided: number;
  declined: number;
  /** Aprovados (dentro e fora de pedido). */
  approved: number;
  /** Aprovados com o produto cadastrado (prontos ou já em pedido). */
  registered: number;
  ordered: number;
  waitingSample: number;
  missingProduct: number;
  missingCode: number;
  ready: number;
  /**
   * Dá para criar o pedido: todos decididos, nada faltando nos aprovados e
   * algum pronto fora de pedido.
   */
  canOrder: boolean;
}

export function inquiryOrderSummary(
  states: readonly InquiryItemState[],
): InquiryOrderSummary {
  const n = (s: InquiryItemState) => states.filter((x) => x === s).length;
  const ready = n("ready");
  const ordered = n("ordered");
  const waitingSample = n("waiting_sample");
  const missingProduct = n("missing_product");
  const missingCode = n("missing_code");
  const undecided = n("undecided");
  return {
    total: states.length,
    undecided,
    declined: n("declined"),
    approved: ready + ordered + waitingSample + missingProduct + missingCode,
    registered: ready + ordered,
    ordered,
    waitingSample,
    missingProduct,
    missingCode,
    ready,
    canOrder:
      ready > 0 &&
      undecided === 0 &&
      waitingSample + missingProduct + missingCode === 0,
  };
}

/**
 * Chave da programação de compra: as datas das entregas. Um pedido só junta
 * itens com a mesma programação (ou todos sem programação).
 */
export const scheduleKey = (schedule: RequestSchedule | null | undefined) =>
  schedule?.items.length
    ? schedule.items.map((i) => i.expectedAt).join("|")
    : "";

/**
 * Itens que já vêm marcados na página: os prontos com a mesma programação
 * do primeiro, até o limite do pedido. Os outros ficam para outro pedido.
 */
export function defaultPicked(
  ready: ReadonlyArray<{ id: string; scheduleKey: string }>,
  max: number,
): string[] {
  if (!ready.length) return [];
  const key = ready[0].scheduleKey;
  return ready
    .filter((r) => r.scheduleKey === key)
    .slice(0, max)
    .map((r) => r.id);
}

/**
 * Quantidades das entregas ajustadas na página: uma por entrega, inteiras e
 * positivas, na ordem da programação. Nulo: o que veio não serve.
 */
export function adjustedRounds(
  schedule: RequestSchedule,
  quantities: ReadonlyArray<number | null>,
): RequestSchedule | null {
  if (quantities.length !== schedule.items.length) return null;
  const items = schedule.items.map((item, i) => {
    const q = quantities[i];
    return q === null ? item : { ...item, quantity: q };
  });
  if (
    items.some(
      (i) =>
        !Number.isInteger(i.quantity) || i.quantity <= 0 || i.quantity > 1e9,
    )
  )
    return null;
  return { ...schedule, items };
}

/**
 * Moeda do portal → nome da moeda no Sankhya (TSIMOE.NOMEMOEDA): quando a
 * moeda da consulta não é a das Configurações do Sankhya, o código sai da
 * tabela de moedas pelo nome.
 */
const CURRENCY_NAMES: Record<string, RegExp> = {
  USD: /d[oó]lar|usd/i,
  RMB: /yuan|rmb|renminbi|cny/i,
  EUR: /euro|eur/i,
  BRL: /^real|brl/i,
};

/** CODMOEDA da moeda, se a tabela de moedas tem uma só com esse nome. */
export function currencyCodeOf(
  currency: string,
  rows: ReadonlyArray<{ code: number; name: string }>,
): number | null {
  const pattern = CURRENCY_NAMES[currency.toUpperCase()];
  if (!pattern) return null;
  const found = rows.filter((r) => pattern.test(r.name));
  return found.length === 1 ? found[0].code : null;
}

/**
 * Completude do item no Backlog (dono, 30/11/2026): o Backlog só chega a
 * 100% com o item no pedido. Aberta 20%, respondida 40%, aprovada esperando
 * a amostra 55% (amostra enviada 65%), sem produto 75%, sem o CODPROD 85%,
 * pronta para o pedido 90% e no pedido 100%. Recusada ou cancelada: nulo
 * (fora da conta).
 */
export function inquiryItemPercent(
  row: Pick<SupplierRequest, "status" | "sampling">,
  state: InquiryItemState,
): number | null {
  switch (state) {
    case "declined":
      return null;
    case "undecided":
      return row.status === "answered" ? 40 : 20;
    case "waiting_sample":
      return row.sampling?.status === "submitted" ? 65 : 55;
    case "missing_product":
      return 75;
    case "missing_code":
      return 85;
    case "ready":
      return 90;
    case "ordered":
      return 100;
  }
}
