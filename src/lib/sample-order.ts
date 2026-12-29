import { createHash } from "node:crypto";

/*
 * Pedido de amostras (contrato secundário do pedido de compra; mapa do
 * processo, passos P10 e P17; docs/SAMPLE_ORDER.md). Regras puras.
 *
 * Decisão do dono (13/11/2026): a quantidade de amostras de cada produto do
 * pedido é 5 × 3 × Nm, onde Nm é o número de variantes do produto (sem
 * variantes cadastradas, conta 1). Documento à parte do contrato, aceito pelo
 * fornecedor. Antes de assinar o contrato a Wellmix sempre decide: gera o
 * pedido de amostras ou marca "sem amostras".
 */

/** 5 × 3 peças por variante. */
export const SAMPLES_PER_VARIANT = 5 * 3;

/**
 * Pedidos de amostra filhos do pai (dono, 17/12/2026; vale por cima do
 * pedido de amostras único): só no pedido de origem book, sempre cinco
 * pedidos, cada um com 3 peças de cada variação; as amostras emergenciais
 * são mais cinco iguais, com o ETD de hoje + `urgentSampleEtdDays`.
 */
export const SAMPLE_ORDER_COUNT = 5;
export const SAMPLE_PIECES_PER_VARIANT = 3;

/** Peças de cada pedido de amostra de um produto com `variants` variações. */
export function sampleChildQuantity(variants: number): number {
  const n = Number.isFinite(variants) ? Math.max(1, Math.floor(variants)) : 1;
  return SAMPLE_PIECES_PER_VARIANT * n;
}

export interface SampleLine {
  /** Item do pedido de compra. */
  itemId: string;
  productId: string | null;
  name: string;
  /** Variantes ativas do produto (mínimo 1). */
  variants: number;
  /** Peças de amostra: 5 × 3 × variantes. */
  quantity: number;
  /**
   * Pedido de amostra numerado: todas as peças vão a um destino só, o show
   * room no Brasil ou a agência na China. Sem: a divisão 4 × 3 Brasil e 1 × 3
   * China do pedido único.
   */
  destination?: SampleDestination | null;
}

export type SampleDestination = "brazil" | "china";

/**
 * Destino do pedido de amostra pelo nº dele (dono, 18/12/2026 e 23/12/2026):
 * em cada cinco, os quatro primeiros (1 a 4; emergenciais 6 a 9) vão ao show
 * room no Brasil e o quinto (5; emergencial 10) à agência na China, como os
 * 4 × 3 e 1 × 3 por variação.
 */
export const sampleDestination = (
  index: number | null | undefined,
): SampleDestination =>
  index && index % SAMPLE_ORDER_COUNT === 0 ? "china" : "brazil";

/**
 * As amostras andam neste pedido? Com as amostras em pedidos próprios
 * (`samplesApart`), só nos pedidos de amostras: a entrega e as inspeções dela
 * não passam pelo passo Amostra (dono, 23/12/2026). O pedido de antes de
 * 17/12/2026 leva as amostras dentro dele.
 */
export const carriesSamples = (order: {
  samplesApart?: boolean | null;
  sampleOrder?: boolean | null;
}): boolean => !!order.sampleOrder || !order.samplesApart;

/** Passos da etapa Amostras de cada destino (os outros não se aplicam). */
const CHINA_SAMPLE_STEPS = new Set([
  "samples_china",
  "samples_china_received",
  "samples_returned",
]);
const BRAZIL_SAMPLE_STEPS = new Set([
  "samples_brazil",
  "samples_brazil_received",
]);

/**
 * Envio com rastreio (dono, 18/12/2026; docs/SAMPLE_FLOW.md, "Sem o envio
 * com rastreio no pedido de amostras"): o pedido de amostras é um pedido
 * próprio, que segue pelo Booking do operador logístico e pelo embarque
 * aéreo ou marítimo; os dois passos de envio com rastreio e comprovante do
 * fornecedor não valem nele. Depois da retirada vêm os recebimentos.
 */
const SAMPLE_SHIPMENT_STEPS = new Set(["samples_brazil", "samples_china"]);

type SampleStepOrder = {
  sampleOrder?: boolean | null;
  sampleUrgent?: boolean | null;
  sampleIndex?: number | null;
};

/** O passo das amostras vale no pedido? O de amostra só tem os do destino dele. */
export function sampleStepApplies(
  order: SampleStepOrder,
  key: string,
): boolean {
  if (order.sampleOrder && SAMPLE_SHIPMENT_STEPS.has(key)) return false;
  // O pedido de amostras único, de antes dos cinco, não tem número: leva tudo.
  if (!order.sampleUrgent && !(order.sampleOrder && order.sampleIndex))
    return true;
  const to = sampleDestination(order.sampleIndex);
  return to === "brazil"
    ? !CHINA_SAMPLE_STEPS.has(key)
    : !BRAZIL_SAMPLE_STEPS.has(key);
}

export interface SampleOrderDoc {
  /** "ordered": pedido de amostras gerado; "none": a Wellmix decidiu sem amostras. */
  status: "ordered" | "none";
  lines: SampleLine[];
  /** Motivo de "sem amostras" (opcional). */
  note: string | null;
  at: string;
  userId: string;
  userName: string;
  /** Versão do documento (o fornecedor aceita esta). */
  hash: string;
}

export interface SampleAcceptance {
  name: string;
  userId: string;
  userName: string;
  at: string;
  hash: string;
}

/** Peças de amostra de um produto com `variants` variantes. */
export function sampleQuantity(variants: number): number {
  const n = Number.isFinite(variants) ? Math.max(1, Math.floor(variants)) : 1;
  return SAMPLES_PER_VARIANT * n;
}

/** Linhas do pedido de amostras, na ordem dos itens do pedido. */
export function sampleLines(
  items: Array<{
    id: string;
    productId: string | null;
    name: string;
    variants: number;
  }>,
): SampleLine[] {
  return items.map((i) => {
    const variants = Math.max(1, Math.floor(i.variants || 0));
    return {
      itemId: i.id,
      productId: i.productId,
      name: i.name,
      variants,
      quantity: sampleQuantity(variants),
    };
  });
}

/** Versão do documento: muda quando muda o que foi pedido. */
export function sampleOrderHash(
  orderId: string,
  status: SampleOrderDoc["status"],
  lines: SampleLine[],
): string {
  return createHash("sha256")
    .update(
      JSON.stringify({
        orderId,
        status,
        lines: lines.map((l) => [l.itemId, l.variants, l.quantity]),
      }),
    )
    .digest("hex");
}

export const sampleTotal = (lines: SampleLine[]) =>
  lines.reduce((sum, l) => sum + l.quantity, 0);

function parse<T>(value: string | null | undefined): T | null {
  if (!value) return null;
  try {
    return JSON.parse(value) as T;
  } catch {
    return null;
  }
}

export const parseSampleOrder = (value: string | null | undefined) =>
  parse<SampleOrderDoc>(value);
export const parseSampleAcceptance = (value: string | null | undefined) =>
  parse<SampleAcceptance>(value);

/*
 * Divisão das amostras depois da inspeção (mapa R13/R14; dono, 14/11/2026):
 * de cada 5, 4 vão ao show room no Brasil e 1 à agência de marketing na
 * China (4 × 3 × Nm e 1 × 3 × Nm).
 */
export const SAMPLES_TO_BRAZIL_PER_VARIANT = 4 * 3;
export const SAMPLES_TO_CHINA_PER_VARIANT = 1 * 3;

export interface SampleSplit {
  itemId: string;
  productId: string | null;
  name: string;
  variants: number;
  brazil: number;
  china: number;
  total: number;
}

export const sampleSplit = (line: SampleLine): SampleSplit => {
  const variants = Math.max(1, line.variants);
  return {
    itemId: line.itemId,
    productId: line.productId,
    name: line.name,
    variants,
    brazil:
      line.destination === "brazil"
        ? line.quantity
        : line.destination === "china"
          ? 0
          : SAMPLES_TO_BRAZIL_PER_VARIANT * variants,
    china:
      line.destination === "china"
        ? line.quantity
        : line.destination === "brazil"
          ? 0
          : SAMPLES_TO_CHINA_PER_VARIANT * variants,
    total: line.quantity,
  };
};

/**
 * O passo que libera a conferência no show room do Brasil: o envio ao
 * Brasil; no pedido de amostras (sem o envio com rastreio), a retirada das
 * amostras. Nulo quando o pedido não tem o recebimento no Brasil.
 */
export function brazilSendStep(
  order: SampleStepOrder,
): "samples_brazil" | "samples_picked" | null {
  if (!sampleStepApplies(order, "samples_brazil_received")) return null;
  return order.sampleOrder ? "samples_picked" : "samples_brazil";
}
