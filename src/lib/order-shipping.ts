import type {
  InspectionEvidenceReview,
  OrderShippingStatus,
  ShippingBox,
} from "@/lib/db/schema";

/*
 * Dados do pedido para o booking (dono, 21/12/2026; docs/INSPECTION_SHEET.md,
 * seção 11). Só a regra, sem banco:
 *
 * - Pedido de compra (no passo Inspeção): local de envio do container, o
 *   contato do Supplier, carga perigosa (Sim ou Não), porto de origem, porto de destino (do pedido), caixas de cada produto e os
 *   totais que o portal calcula (peso líquido, peso bruto e CBM).
 * - Pedido de amostras (no passo Amostra; dono, 22/12/2026): os mesmos local
 *   e portos, a data da retirada das amostras (uma por pedido) e as caixas
 *   montadas com os produtos aprovados do pedido (foto, medidas, cubagem e
 *   etiqueta de cada uma).
 *
 * A Wellmix (ou o GP do book) diz Sim ou Não a cada dado, como na inspeção
 * dos produtos.
 */

export type ShippingKind = "purchase" | "sample";

/** O que a Wellmix confere no pedido de compra, na ordem do mapa. */
export const PURCHASE_SHIPPING_KEYS = [
  "address",
  "contact",
  "originPort",
  "destinationPort",
  "cartons",
  "netTotal",
  "grossTotal",
  "cbmTotal",
  "dangerousGoods",
] as const;

/** No pedido de amostras: local, portos, data da retirada e cada caixa. */
export const SAMPLE_SHIPPING_BASE_KEYS = [
  "address",
  "originPort",
  "destinationPort",
  "pickupDate",
] as const;

/** Os dados do pedido de amostras que o Supplier informa (bloco 1). */
export const SAMPLE_SUPPLIER_FIELDS = [
  "address",
  "originPort",
  "pickupDate",
] as const;

/** Dia ISO que existe (AAAA-MM-DD); nulo se não for. */
export function parseShippingDay(raw: string): string | null {
  const day = raw.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  const at = new Date(`${day}T00:00:00Z`);
  return !Number.isNaN(at.getTime()) && at.toISOString().slice(0, 10) === day
    ? day
    : null;
}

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

/** O contato do Supplier para o agente de carga (dono, 22/12/2026). */
export interface ShippingContact {
  name: string | null;
  email: string | null;
  phone: string | null;
}

export const contactComplete = (c: ShippingContact | null | undefined) =>
  !!(c?.name?.trim() && c.email?.trim() && c.phone?.trim());

/** Contato igual, sem caixa nem espaços a mais: não repetir na lista. */
export const contactKey = (c: ShippingContact) =>
  [c.name, c.email, c.phone]
    .map((v) => (v ?? "").trim().toLowerCase().replace(/\s+/g, " "))
    .join("|");

/** O que falta para o Supplier enviar. */
export function shippingMissing(input: {
  kind: ShippingKind;
  address: string | null;
  originPort: string | null;
  /** Pedido de compra: o contato do Supplier (nome, e-mail e telefone). */
  contact?: ShippingContact | null;
  cartons: Record<string, number> | null;
  cartonKeys: readonly string[];
  boxes: readonly ShippingBox[] | null;
  remaining: number;
  /** Inspeção parcial: a nova data de inspeção do que falta é obrigatória. */
  partial?: boolean;
  nextInspectionAt?: string | null;
  /** Na parcial, falta informar as peças de cada cor de algum item. */
  colorsMissing?: boolean;
  /** Pedido de amostras: a data da retirada. */
  pickupDate?: string | null;
  /** Pedido de amostras: há produto sem a aprovação da Wellmix (ou do GP). */
  unapproved?: boolean;
}): string[] {
  const missing: string[] = [];
  if (!input.address?.trim()) missing.push("address");
  if (!input.originPort?.trim()) missing.push("originPort");
  if (input.kind === "purchase") {
    if (!contactComplete(input.contact)) missing.push("contact");
    if (input.cartonKeys.some((k) => !(Number(input.cartons?.[k]) > 0)))
      missing.push("cartons");
    if (input.partial && !input.nextInspectionAt)
      missing.push("nextInspection");
    if (input.partial && input.colorsMissing) missing.push("colors");
  } else {
    if (!input.pickupDate) missing.push("pickupDate");
    if (input.unapproved) missing.push("approval");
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

/**
 * Endereço sem acento, caixa ou espaços repetidos: para não repetir (e o
 * chinês conta como letra).
 */
export const addressKey = (address: string) =>
  address
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .slice(0, 255);
