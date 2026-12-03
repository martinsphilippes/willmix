import { describe, expect, it } from "vitest";
import { sameSankhyaLink } from "@/lib/integrations/sankhya-import";

/* Carga produto × fornecedor: ligação sem mudança não é regravada (03/12/2026). */
describe("sameSankhyaLink", () => {
  const sankhya = {
    sankhyaPorts: [{ portCode: 1, port: "Ningbo", lastPrice: 1.5 }],
    sankhyaPreferential: true,
    sankhyaValidated: false,
    sankhyaLastPurchaseAt: "2026-11-20T00:00:00.000Z",
    sankhyaListed: true,
    sankhyaSyncedAt: "2026-12-03T02:00:00.000Z",
  };

  it("igual, com a data em outro formato e chaves em outra ordem", () => {
    expect(
      sameSankhyaLink(
        {
          sankhyaPorts: [{ lastPrice: 1.5, port: "Ningbo", portCode: 1 }],
          sankhyaPreferential: true,
          sankhyaValidated: false,
          sankhyaLastPurchaseAt: "2026-11-20T00:00:00+00:00",
          sankhyaListed: true,
          sankhyaSyncedAt: "2026-12-01T02:00:00.000Z",
        },
        sankhya,
      ),
    ).toBe(true);
  });

  it("porto, preço, preferencial ou volta para a view mudam", () => {
    const base = { ...sankhya, sankhyaSyncedAt: null };
    expect(
      sameSankhyaLink(
        {
          ...base,
          sankhyaPorts: [{ portCode: 1, port: "Ningbo", lastPrice: 2 }],
        },
        sankhya,
      ),
    ).toBe(false);
    expect(
      sameSankhyaLink({ ...base, sankhyaPreferential: false }, sankhya),
    ).toBe(false);
    expect(sameSankhyaLink({ ...base, sankhyaListed: false }, sankhya)).toBe(
      false,
    );
    expect(
      sameSankhyaLink({ ...base, sankhyaLastPurchaseAt: null }, sankhya),
    ).toBe(false);
  });
});
