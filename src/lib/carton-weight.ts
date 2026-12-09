/**
 * Peso da caixa master na Seleção de itens (dono, 09/12/2026;
 * docs/SUPPLIER_REQUESTS.md, "Peso da caixa na Seleção"): o agregado do peso
 * por peça do Book pela quantidade de peças, para a caixa não ficar pesada
 * demais no carregamento. Vale o peso bruto quando o item tem; sem ele, o
 * líquido. O limite e o modo (alerta ou impedimento) vêm das Configurações
 * (`cartonWeightLimitKg`, `cartonWeightLimitMode`); sem limite, nada avisa.
 */

export type WeightKind = "gross" | "net";

export interface PieceWeight {
  /** Peso de uma peça, em kg. */
  kg: number;
  /** De onde veio: o bruto do Book ou, sem ele, o líquido. */
  kind: WeightKind;
}

export const CARTON_WEIGHT_MODES = ["alert", "block"] as const;
export type CartonWeightMode = (typeof CARTON_WEIGHT_MODES)[number];

/** Limite aceito nas Configurações (kg por caixa master). */
export const CARTON_WEIGHT_LIMIT_MAX = 1000;

const positive = (n: number | null | undefined): n is number =>
  typeof n === "number" && Number.isFinite(n) && n > 0;

/** O peso por peça que vale: o bruto quando há, senão o líquido. */
export function pieceWeightOf(item: {
  netWeightPcKg?: number | null;
  grossWeightPcKg?: number | null;
}): PieceWeight | null {
  if (positive(item.grossWeightPcKg))
    return { kg: item.grossWeightPcKg, kind: "gross" };
  if (positive(item.netWeightPcKg))
    return { kg: item.netWeightPcKg, kind: "net" };
  return null;
}

/** Peso de `pieces` peças (uma embalagem, uma caixa, uma programação), em kg. */
export function weightOf(
  piece: PieceWeight | null | undefined,
  pieces: number | null | undefined,
): number | null {
  if (!piece || !positive(pieces)) return null;
  // Sem o resto do ponto flutuante (0,3 × 24 = 7,199999…).
  return Math.round(piece.kg * pieces * 1e6) / 1e6;
}

/** A caixa passa do limite das Configurações? Sem limite ou sem peso, não. */
export function overCartonLimit(
  kg: number | null | undefined,
  limit: number | null | undefined,
): boolean {
  return positive(kg) && positive(limit) && kg > limit + 1e-9;
}
