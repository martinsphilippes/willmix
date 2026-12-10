import { describe, expect, it } from "vitest";
import { overCartonLimit, pieceWeightOf, weightOf } from "@/lib/carton-weight";

/*
 * Peso da caixa master na Seleção de itens (dono, 09/12/2026;
 * docs/SUPPLIER_REQUESTS.md, "Peso da caixa na Seleção").
 */
describe("peso da caixa master", () => {
  it("usa o peso bruto quando o item tem e, sem ele, o líquido", () => {
    expect(
      pieceWeightOf({ netWeightPcKg: 0.3, grossWeightPcKg: 0.35 }),
    ).toEqual({ kg: 0.35, kind: "gross" });
    expect(
      pieceWeightOf({ netWeightPcKg: 0.3, grossWeightPcKg: null }),
    ).toEqual({ kg: 0.3, kind: "net" });
    expect(pieceWeightOf({ netWeightPcKg: 0.3, grossWeightPcKg: 0 })).toEqual({
      kg: 0.3,
      kind: "net",
    });
    expect(pieceWeightOf({ netWeightPcKg: null })).toBeNull();
  });

  it("soma o peso por peça nas peças da caixa, sem resto de ponto flutuante", () => {
    const net = { kg: 0.3, kind: "net" as const };
    expect(weightOf(net, 24)).toBe(7.2);
    expect(weightOf(net, 48)).toBe(14.4);
    expect(weightOf(net, 3)).toBe(0.9);
    expect(weightOf(net, null)).toBeNull();
    expect(weightOf(null, 24)).toBeNull();
  });

  it("sem limite nas Configurações, nenhuma caixa passa", () => {
    expect(overCartonLimit(500, null)).toBe(false);
    expect(overCartonLimit(null, 10)).toBe(false);
    expect(overCartonLimit(10, 10)).toBe(false);
    expect(overCartonLimit(10.01, 10)).toBe(true);
  });
});
