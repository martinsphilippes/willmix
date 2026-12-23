import { describe, expect, it } from "vitest";
import {
  championsOf,
  comparablePrice,
  piecesPerContainer,
  priceInTerms,
  proposalFullyAccepted,
  splitByLowest,
} from "@/lib/quote-champion";

/*
 * Preço campeão da Pre-order de compra (dono, 23/12/2026;
 * docs/PURCHASE_DEMAND.md, "Preço campeão e contraproposta automática"): a
 * conta do container cheio, a volta à condição do fornecedor e o
 * desmembramento.
 */
const FOB = { currency: "USD", incoterm: "FOB", plusCharge: null };
const EXW = { currency: "USD", incoterm: "EXW", plusCharge: 1360 };
const offer = (
  responseId: string,
  prices: Record<string, number | null>,
  answeredAt = "2026-12-23T10:00:00.000Z",
) => ({ responseId, supplierId: `s-${responseId}`, answeredAt, prices });

describe("preço comparável", () => {
  it("o EXW recebe o plus charge do container dividido pelas peças dele", () => {
    // 68 m³ ÷ 0,1 m³ por caixa = 680 caixas de 20 peças.
    const pieces = piecesPerContainer(
      { piecesPerCarton: 20, cbmPerCarton: 0.1 },
      68,
    );
    expect(pieces).toBe(13_600);
    expect(comparablePrice(1, EXW, pieces, "USD", {})).toBeCloseTo(1.1, 8);
    expect(comparablePrice(1, FOB, pieces, "USD", {})).toBe(1);
  });

  it("sem plus charge ou sem a caixa, o EXW não se compara; plus zero, sim", () => {
    expect(
      comparablePrice(1, { ...EXW, plusCharge: null }, 100, "USD", {}),
    ).toBeNull();
    expect(comparablePrice(1, EXW, null, "USD", {})).toBeNull();
    expect(comparablePrice(1, { ...EXW, plusCharge: 0 }, null, "USD", {})).toBe(
      1,
    );
  });

  it("de volta à condição dele: tira o plus charge e arredonda para baixo", () => {
    expect(priceInTerms(1.1, EXW, 13_600, "USD", {})).toBeCloseTo(1, 6);
    expect(priceInTerms(1.23456, FOB, null, "USD", {})).toBe(1.2345);
    // O plus charge sozinho passa do campeão: não há preço a propor.
    expect(priceInTerms(0.05, EXW, 13_600, "USD", {})).toBeNull();
  });
});

describe("campeão e desmembramento", () => {
  it("o menor preço de cada produto; no empate, quem ofereceu primeiro", () => {
    const list = championsOf(
      ["p1", "p2", "p3"],
      [
        offer("a", { p1: 2, p2: 5, p3: null }, "2026-12-23T12:00:00.000Z"),
        offer("b", { p1: 2, p2: 4, p3: null }, "2026-12-23T11:00:00.000Z"),
      ],
    );
    expect(list.map((c) => [c.productId, c.responseId, c.price])).toEqual([
      ["p1", "b", 2],
      ["p2", "b", 4],
    ]);
  });

  it("empate no desmembramento: fica com quem leva mais produtos", () => {
    const split = splitByLowest(
      ["p1", "p2", "p3", "p4"],
      [
        offer("a", { p1: 1, p2: 3, p3: 3, p4: 2 }),
        offer("b", { p1: 2, p2: 2, p3: 2, p4: 2 }),
      ],
    );
    expect(Object.fromEntries(split)).toEqual({
      p1: "a",
      p2: "b",
      p3: "b",
      p4: "b",
    });
  });

  it("aceite integral: tudo aceito, ou novo preço até o proposto", () => {
    const item = {
      productId: "p1",
      offered: 2,
      unitPrice: 1.5,
      decision: "counter" as const,
      counterPrice: 1.5,
    };
    const proposal = (counterPrice: number) => ({
      sentAt: "x",
      items: [{ ...item, counterPrice }],
      answeredAt: "x",
      answeredByUserId: null,
    });
    expect(proposalFullyAccepted(proposal(1.5))).toBe(true);
    expect(proposalFullyAccepted(proposal(1.6))).toBe(false);
    expect(proposalFullyAccepted(null)).toBe(false);
  });
});
