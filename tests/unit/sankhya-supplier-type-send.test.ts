import { describe, expect, it } from "vitest";
import {
  sankhyaSupplierTypeToSend,
  sankhyaSupplierTypeWord,
} from "@/lib/sankhya-supplier";
import { SYNC_PARTY_TYPES } from "@/lib/sankhya-pending";

/*
 * Tipo do fornecedor ao Sankhya (técnico e dono, 03/12/2026): o portal
 * classifica e grava o AD_TIPOFORN (FABRICA, TRADING ou SUPPLIER).
 */
describe("tipo do fornecedor para o Sankhya", () => {
  it("palavra de cada tipo do portal", () => {
    expect(sankhyaSupplierTypeWord("factory")).toBe("FABRICA");
    expect(sankhyaSupplierTypeWord("trading")).toBe("TRADING");
    expect(sankhyaSupplierTypeWord("supplier_partner")).toBe("TRADING");
    // O SUPPLIER que o Sankhya já tem fica (é o mesmo tipo no portal).
    expect(sankhyaSupplierTypeWord("trading", "SUPPLIER")).toBe("SUPPLIER");
    expect(sankhyaSupplierTypeWord("supplier")).toBeNull();
    expect(sankhyaSupplierTypeWord("customer")).toBeNull();
  });

  it("só envia quando muda; na inclusão, sempre", () => {
    expect(sankhyaSupplierTypeToSend("factory", null, false)).toBe("FABRICA");
    expect(
      sankhyaSupplierTypeToSend(
        "factory",
        { COD_TIPO_FORNECEDOR: "FABRICA" },
        false,
      ),
    ).toBeNull();
    expect(
      sankhyaSupplierTypeToSend(
        "factory",
        { COD_TIPO_FORNECEDOR: "FABRICA" },
        true,
      ),
    ).toBe("FABRICA");
    expect(
      sankhyaSupplierTypeToSend(
        "trading",
        { COD_TIPO_FORNECEDOR: "SUPPLIER" },
        false,
      ),
    ).toBeNull();
    expect(
      sankhyaSupplierTypeToSend(
        "trading",
        { COD_TIPO_FORNECEDOR: "FABRICA" },
        false,
      ),
    ).toBe("TRADING");
    expect(
      sankhyaSupplierTypeToSend(
        "supplier",
        { COD_TIPO_FORNECEDOR: null },
        true,
      ),
    ).toBeNull();
  });

  it("Supplier/Trading e Factory vão ao Sankhya", () => {
    for (const t of ["supplier", "customer", "trading", "factory"] as const)
      expect(SYNC_PARTY_TYPES.has(t)).toBe(true);
  });
});
