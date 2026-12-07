import { describe, expect, it } from "vitest";
import { carrierFlag, sankhyaPartnerType } from "@/lib/sankhya-supplier";
import { partnerValues } from "@/lib/integrations/sankhya-sync";
import type { Party } from "@/lib/db/schema";

describe("Transportadora pelo Sankhya (dono, 07/12/2026)", () => {
  it("lê a marca da view ou da TGFPAR", () => {
    expect(carrierFlag({ E_TRANSPORTADORA: "S" })).toBe(true);
    expect(carrierFlag({ TRANSPORTADORA: "n" })).toBe(false);
    expect(carrierFlag({})).toBeNull();
  });

  it("o Fornecedor comum com a marca vira Transportadora", () => {
    const row = { E_TRANSPORTADORA: "S", TIPO_FORNECEDOR: null };
    expect(sankhyaPartnerType(row, "supplier")).toBe("carrier");
    expect(sankhyaPartnerType(row, null)).toBe("carrier");
    expect(sankhyaPartnerType(row, "carrier")).toBe("carrier");
  });

  it("Trading e Factory do Sankhya ou do portal ficam como estão", () => {
    expect(
      sankhyaPartnerType(
        { E_TRANSPORTADORA: "S", TIPO_FORNECEDOR: "Trading" },
        "trading",
      ),
    ).toBe("trading");
    expect(sankhyaPartnerType({ E_TRANSPORTADORA: "S" }, "broker")).toBeNull();
    expect(sankhyaPartnerType({ E_TRANSPORTADORA: "S" }, "factory")).toBeNull();
  });

  it("a Transportadora sem a marca volta a ser Fornecedor", () => {
    expect(sankhyaPartnerType({ E_TRANSPORTADORA: "N" }, "carrier")).toBe(
      "supplier",
    );
    expect(
      sankhyaPartnerType({ E_TRANSPORTADORA: "N" }, "supplier"),
    ).toBeNull();
  });

  it("a Transportadora vai ao Sankhya com TRANSPORTADORA = S, não como cliente", () => {
    const party = {
      type: "carrier",
      name: "X",
      taxId: null,
      email: null,
      phone: null,
      active: true,
    } as unknown as Party;
    const v = partnerValues(party, {} as never, "update");
    expect(v.TRANSPORTADORA).toBe("S");
    expect(v.CLIENTE).toBeUndefined();
  });
});
