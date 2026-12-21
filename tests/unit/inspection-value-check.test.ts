import { describe, expect, it } from "vitest";
import {
  gtinCheckDigitOk,
  parseSheetValue,
  sheetValueProblem,
} from "@/lib/inspection-sheet";
import { orderKindLabel } from "@/lib/order-kind";
import { bulkFillKind } from "@/lib/step-bulk-fill";
import { LANE_KEYS } from "@/lib/purchase-lanes";
import { translator } from "@/i18n";

// Validação na hora e tipo do pedido no cabeçalho (dono, 21/12/2026).
describe("valor do relatório de inspeção", () => {
  it("confere o dígito verificador do EAN e do DUN", () => {
    expect(gtinCheckDigitOk("7891234567895")).toBe(true);
    expect(gtinCheckDigitOk("7891234567896")).toBe(false);
    expect(gtinCheckDigitOk("17891234567892")).toBe(true);
    expect(gtinCheckDigitOk("17891234567893")).toBe(false);
  });

  it("diz por que o valor não vale", () => {
    expect(sheetValueProblem("ean13", "")).toBeNull();
    expect(sheetValueProblem("ean13", "789-1234-567895")).toBeNull();
    expect(sheetValueProblem("ean13", "789123456789")).toBe("eanLength");
    expect(sheetValueProblem("ean13", "7891234567896")).toBe("checkDigit");
    expect(sheetValueProblem("dun14Master", "7891234567895")).toBe("dunLength");
    expect(sheetValueProblem("dun14Master", "17891234567893")).toBe(
      "checkDigit",
    );
    expect(sheetValueProblem("masterQty", "2,5")).toBe("integer");
    expect(sheetValueProblem("masterQty", "abc")).toBe("integer");
    expect(sheetValueProblem("netUnitKg", "0")).toBe("number");
    expect(sheetValueProblem("netUnitKg", "0,35")).toBeNull();
  });

  it("o servidor recusa o EAN com o dígito errado", () => {
    expect(() => parseSheetValue("ean13", "7891234567896")).toThrow();
    expect(parseSheetValue("ean13", "789 1234 567895")).toBe("7891234567895");
    expect(parseSheetValue("netUnitKg", "0,35")).toBe(0.35);
  });
});

describe("tipo do pedido", () => {
  const t = translator("pt");
  it("nomeia filhos e o pai", () => {
    expect(
      orderKindLabel(t, {
        parentOrderId: "p",
        roundIndex: null,
        sampleOrder: true,
        sampleIndex: 6,
        sampleUrgent: true,
        purchaseRounds: null,
      }),
    ).toBe("Amostra emergencial 1");
    expect(
      orderKindLabel(t, {
        parentOrderId: "p",
        roundIndex: 2,
        purchaseRounds: null,
      }),
    ).toBe("Entrega 2");
    expect(
      orderKindLabel(t, {
        parentOrderId: null,
        roundIndex: null,
        purchaseRounds: [{} as never],
      }),
    ).toBe("Master control");
    expect(
      orderKindLabel(t, {
        parentOrderId: null,
        roundIndex: null,
        purchaseRounds: null,
      }),
    ).toBeNull();
  });
});

describe("preenchimento em massa no passo Amostra", () => {
  it("fotos e vídeo da amostra", () => {
    expect(bulkFillKind("production/sample", LANE_KEYS.samplePhotoBox)).toBe(
      "photo",
    );
    expect(bulkFillKind("production/sample", LANE_KEYS.sampleVideo)).toBe(
      "video",
    );
    expect(bulkFillKind("production/sample", LANE_KEYS.sampleReview)).toBe(
      null,
    );
  });
});
