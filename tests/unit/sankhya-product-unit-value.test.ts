import { describe, expect, it } from "vitest";
import { unitValue } from "@/lib/sankhya-product-sort";

/*
 * Valor unitário na visão Produto do histórico (dono, 07/12/2026): total ÷
 * quantidade, ao lado do total; só com uma unidade e com valor.
 */
describe("unitValue", () => {
  it("divide o total pela quantidade", () => {
    expect(unitValue({ total: [{ quantity: 60 }], value: 1200 })).toBe(20);
    expect(unitValue({ total: [{ quantity: 3 }], value: 10 })).toBe(3.33);
  });
  it("fica nulo sem valor, sem quantidade ou com duas unidades", () => {
    expect(unitValue({ total: [{ quantity: 60 }], value: null })).toBeNull();
    expect(unitValue({ total: [{ quantity: 0 }], value: 100 })).toBeNull();
    expect(unitValue({ total: [], value: 100 })).toBeNull();
    expect(
      unitValue({ total: [{ quantity: 60 }, { quantity: 2 }], value: 100 }),
    ).toBeNull();
  });
});
