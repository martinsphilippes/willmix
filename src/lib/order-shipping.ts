import type {
  InspectionEvidenceReview,
  OrderShippingStatus,
  ShippingBox,
} from "@/lib/db/schema";

/*
 * Dados do pedido para o booking (dono, 21/12/2026; docs/INSPECTION_SHEET.md,
 * seção 11). Só a regra, sem banco:
 *
 * - Pedido de compra (no passo Inspeção): local de envio do container, porto
 *   de origem, porto de destino (do pedido), caixas de cada produto e os
 *   totais que o portal calcula (peso líquido, peso bruto e CBM).
 * - Pedido de amostras (no passo Amostra): os mesmos local e portos e as
 *   caixas montadas com os produtos e variações do pedido (foto, medidas,
 *   cubagem e etiqueta de cada uma).
 *
 * A Wellmix (ou o GP do book) diz Sim ou Não a cada dado, como na inspeção
 * dos produtos.
 */

export type ShippingKind = "purchase" | "sample";

/** O que a Wellmix confere no pedido de compra, na ordem do mapa. */
export const PURCHASE_SHIPPING_KEYS = [
  "address",
  "originPort",
  "destinationPort",
  "cartons",
  "netTotal",
  "grossTotal",
  "cbmTotal",
] as const;

/** No pedido de amostras: local, portos e cada caixa. */
export const SAMPLE_SHIPPING_BASE_KEYS = [
  "address",
  "originPort",
  "destinationPort",
] as const;

export const boxKey = (id: string) => `box.${id}`;

/**
 * Inspeção parcial (dono, 21/12/2026; docs/FREIGHT_BOOKING.md): a Wellmix
 * autoriza a parcial junto com a validação dos dados.
 */
export const PARTIAL_KEY = "partial";

export function shippingEvidence(
  kind: ShippingKind,
  boxes: readonly Pick<ShippingBox, "id">[] | null,
  partial = false,
): string[] {
  return kind === "purchase"
    ? [...PURCHASE_SHIPPING_KEYS, ...(partial ? [PARTIAL_KEY] : [])]
    : [...SAMPLE_SHIPPING_BASE_KEYS, ...(boxes ?? []).map((b) => boxKey(b.id))];
}

const round = (n: number, places: number) => {
  const f = 10 ** places;
  return Math.round(n * f) / f;
};

/** Um produto do pedido de compra para os totais. */
export interface CartonLine {
  key: string;
  cartons: number | null;
  masterQty: number | null;
  netUnitKg: number | null;
  grossUnitKg: number | null;
  cbmPerCarton: number | null;
}

/** Caixas sugeridas: as peças do produto no pedido ÷ peças na caixa, para cima. */
export const suggestedCartons = (pieces: number, masterQty: number | null) =>
  masterQty && masterQty > 0 && pieces > 0
    ? Math.ceil(pieces / masterQty)
    : null;

/**
 * Os totais do pedido de compra pelas caixas de cada produto: peso líquido
 * e bruto (caixas × peças na caixa × peso da peça) e CBM (caixas × CBM da
 * caixa). Falta um dado de um produto: o total fica nulo (não chuta).
 */
export function cartonTotals(lines: readonly CartonLine[]) {
  let cartons = 0;
  let net: number | null = 0;
  let gross: number | null = 0;
  let cbm: number | null = 0;
  for (const l of lines) {
    const c = l.cartons ?? 0;
    cartons += c;
    if (!c) continue;
    net =
      net !== null && l.masterQty && l.netUnitKg
        ? net + c * l.masterQty * l.netUnitKg
        : null;
    gross =
      gross !== null && l.masterQty && l.grossUnitKg
        ? gross + c * l.masterQty * l.grossUnitKg
        : null;
    cbm = cbm !== null && l.cbmPerCarton ? cbm + c * l.cbmPerCarton : null;
  }
  return {
    cartons,
    netKg: net === null ? null : round(net, 3),
    grossKg: gross === null ? null : round(gross, 3),
    cbm: cbm === null ? null : round(cbm, 4),
  };
}

/** Um produto (e variação) do pedido de amostras. */
export interface SampleUnit {
  orderItemId: string;
  name: string;
  variation: string | null;
  ordered: number;
}

/**
 * O que ainda falta pôr nas caixas (dono, 21/12/2026): a quantidade do
 * pedido de cada produto e variação menos o que já está nas caixas.
 */
export function sampleRemaining(
  units: readonly SampleUnit[],
  boxes: readonly ShippingBox[] | null,
) {
  return units.map((u) => {
    const boxed = (boxes ?? [])
      .flatMap((b) => b.items)
      .filter(
        (i) =>
          i.orderItemId === u.orderItemId &&
          (i.variation ?? null) === (u.variation ?? null),
      )
      .reduce((sum, i) => sum + i.qty, 0);
    return { ...u, boxed, remaining: Math.max(0, u.ordered - boxed) };
  });
}

/** Cubagem da caixa (m³) pelas medidas em cm. */
export const boxCbm = (
  b: Pick<ShippingBox, "lengthCm" | "widthCm" | "heightCm">,
) =>
  b.lengthCm && b.widthCm && b.heightCm
    ? round((b.lengthCm * b.widthCm * b.heightCm) / 1_000_000, 4)
    : null;

/** O que falta para o Supplier enviar. */
export function shippingMissing(input: {
  kind: ShippingKind;
  address: string | null;
  originPort: string | null;
  cartons: Record<string, number> | null;
  cartonKeys: readonly string[];
  boxes: readonly ShippingBox[] | null;
  remaining: number;
  /** Inspeção parcial: a nova data de inspeção do que falta é obrigatória. */
  partial?: boolean;
  nextInspectionAt?: string | null;
  /** Na parcial, falta informar as peças de cada cor de algum item. */
  colorsMissing?: boolean;
}): string[] {
  const missing: string[] = [];
  if (!input.address?.trim()) missing.push("address");
  if (!input.originPort?.trim()) missing.push("originPort");
  if (input.kind === "purchase") {
    if (input.cartonKeys.some((k) => !(Number(input.cartons?.[k]) > 0)))
      missing.push("cartons");
    if (input.partial && !input.nextInspectionAt)
      missing.push("nextInspection");
    if (input.partial && input.colorsMissing) missing.push("colors");
  } else {
    if (!input.boxes?.length) missing.push("boxes");
    if (input.remaining > 0) missing.push("unboxed");
  }
  return missing;
}

/** O Supplier pode mexer: rascunho ou devolvido. */
export const shippingEditable = (status: OrderShippingStatus) =>
  status === "draft" || status === "rejected";

/** Pode mexer neste dado agora (devolvido: só o que teve Não). */
export function canEditShipping(
  status: OrderShippingStatus,
  review: Record<string, Pick<InspectionEvidenceReview, "ok">> | null,
  key: string,
): boolean {
  if (status === "draft") return true;
  if (status !== "rejected") return false;
  const refused = Object.entries(review ?? {}).filter(
    ([, r]) => r?.ok === false,
  );
  if (!refused.length) return true;
  // As caixas: recusar uma caixa reabre a montagem das caixas.
  if (key.startsWith("box") || key === "boxes")
    return refused.some(([k]) => k.startsWith("box."));
  // Caixas do pedido de compra: os totais e a parcial saem delas.
  if (key === "cartons")
    return refused.some(([k]) =>
      ["cartons", "netTotal", "grossTotal", "cbmTotal", PARTIAL_KEY].includes(
        k,
      ),
    );
  // A nova data de inspeção e as cores vão com a parcial.
  if (key === "nextInspectionAt" || key === "colors")
    return refused.some(([k]) => k === PARTIAL_KEY || k === "cartons");
  return refused.some(([k]) => k === key);
}

/** Endereço sem acento, caixa ou espaços repetidos: para não repetir. */
export const addressKey = (address: string) =>
  address
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .slice(0, 255);
