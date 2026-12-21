import { describe, expect, it } from "vitest";
import {
  exhausts,
  isPartial,
  linePieces,
  splitQuantities,
} from "@/lib/inspection-split";

/*
 * Inspeção parcial (dono, 21/12/2026; docs/FREIGHT_BOOKING.md): as caixas
 * informadas na inspeção dizem quanto foi inspecionado; menos do que falta é
 * parcial, e a parte se reparte entre as variações pelo que falta de cada uma.
 */

describe("inspeção parcial", () => {
  const line = (cartons: number | null, taken = [0, 0]) => ({
    items: [
      { id: "azul", quantity: 600, taken: taken[0] },
      { id: "rosa", quantity: 400, taken: taken[1] },
    ],
    cartons,
    masterQty: 10,
  });

  it("caixas que cobrem tudo o que falta: inteira", () => {
    expect(linePieces(line(100))).toBe(1000);
    expect(isPartial([line(100)])).toBe(false);
    // Sem caixas informadas, nada a dividir.
    expect(isPartial([line(null)])).toBe(false);
  });

  it("caixas que cobrem menos: parcial, repartida pelas variações", () => {
    expect(isPartial([line(50)])).toBe(true);
    const q = splitQuantities([line(50)]);
    expect(q.get("azul")).toBe(300);
    expect(q.get("rosa")).toBe(200);
    expect(exhausts(line(50).items, q)).toBe(false);
  });

  it("o que as inspeções anteriores levaram sai do que falta", () => {
    const rest = line(50, [300, 200]);
    expect(linePieces(rest)).toBe(500);
    expect(isPartial([rest])).toBe(false);
    const q = splitQuantities([rest]);
    expect(exhausts(rest.items, q)).toBe(true);
  });

  it("o resto da divisão vai para a primeira variação com espaço", () => {
    const odd = {
      items: [
        { id: "a", quantity: 5, taken: 0 },
        { id: "b", quantity: 5, taken: 0 },
      ],
      cartons: 7,
      masterQty: 1,
    };
    const q = splitQuantities([odd]);
    expect((q.get("a") ?? 0) + (q.get("b") ?? 0)).toBe(7);
    expect(q.get("a")).toBe(4);
  });
});

describe("cores na parcial", () => {
  it("o que falta de cada cor e a conferência do que o Supplier informou", async () => {
    const { remainingColors, needsColors, colorsValid } =
      await import("@/lib/inspection-split");
    const left = remainingColors(
      [
        { color: "Azul", quantity: 300 },
        { color: "Rosa", quantity: 300 },
      ],
      new Map([["Azul", 100]]),
    );
    expect(left).toEqual([
      { color: "Azul", quantity: 200 },
      { color: "Rosa", quantity: 300 },
    ]);
    expect(needsColors(left, 250, 500)).toBe(true);
    expect(needsColors(left, 500, 500)).toBe(false);
    expect(colorsValid({ Azul: 100, Rosa: 150 }, left, 250)).toBe(true);
    // A soma não bate, ou passa do que falta da cor.
    expect(colorsValid({ Azul: 100, Rosa: 100 }, left, 250)).toBe(false);
    expect(colorsValid({ Azul: 250, Rosa: 0 }, left, 250)).toBe(false);
  });
});
