import { afterEach, describe, expect, it, vi } from "vitest";
import { withTempStore } from "./setup";

/*
 * Mapeamento Sankhya → portal e amostra da carga: conversões, SQL da amostra
 * (só leitura, listas de inteiros), colunas que faltam e a cadeia
 * notas → parceiros/itens/financeiro → produtos → grupos/estoque, com um
 * Sankhya falso.
 */
withTempStore();

const m = await import("@/lib/integrations/sankhya-mapping");
const sk = await import("@/lib/integrations/sankhya-client");

afterEach(() => vi.unstubAllGlobals());

describe("conversões", () => {
  it("datas, S/N, dígitos, metros e números", () => {
    expect(m.sankhyaDate("10/11/2026")).toBe("2026-11-10");
    expect(m.sankhyaDate("10112026 00:00:00")).toBe("2026-11-10");
    expect(m.sankhyaDate("2026-11-10T00:00:00")).toBe("2026-11-10");
    expect(m.sankhyaDate("")).toBeNull();
    expect(m.convert("sn", "S", {})).toBe(true);
    expect(m.convert("sn", "n", {})).toBe(false);
    expect(m.convert("digits", "12.345.678/0001-90", {})).toBe(
      "12345678000190",
    );
    expect(m.convert("metersToCm", 0.082, {})).toBe(8.2);
    expect(m.convert("number", "1,5", {})).toBe(1.5);
    expect(m.convert("int", "33", {})).toBe(33);
    expect(m.convert("text", "  ", {})).toBeNull();
  });

  it("tipo do parceiro, direção e situação do financeiro", () => {
    expect(m.convert("partyType", "S", { CLIENTE: "N" })).toBe("supplier");
    expect(m.convert("partyType", "S", { CLIENTE: "S" })).toBe(
      "supplier + customer",
    );
    expect(m.convert("partyType", "N", { CLIENTE: "N" })).toBeNull();
    expect(m.convert("recDesp", -1, {})).toBe("supplier_out");
    expect(m.convert("recDesp", "1", {})).toBe("customer_in");
    expect(m.convert("paidAt", null, { RECDESP: -1 })).toBe("pending");
    expect(m.convert("paidAt", "01/10/2026", { RECDESP: -1 })).toBe(
      "confirmed",
    );
    expect(m.convert("paidAt", "01/10/2026", { RECDESP: 1 })).toBe("received");
  });

  it("mapRow só traz campos com destino no portal", () => {
    const mapped = m.mapRow("products", {
      CODPROD: 50,
      DESCRPROD: "CANECA CERAMICA 300ML",
      REFFORN: "WX7588",
      ALTURA: 0.082,
      ATIVO: "S",
    });
    const byPortal = Object.fromEntries(mapped.map((v) => [v.portal, v.value]));
    expect(byPortal).toMatchObject({
      name: "CANECA CERAMICA 300ML",
      sku: "WX7588",
      heightCm: 8.2,
      active: true,
    });
    // O código vira o vínculo; coluna sem destino (CODVOL) não aparece.
    expect(byPortal.sankhyaCode).toBe("50");
    expect(mapped.some((v) => v.sankhya === "CODVOL")).toBe(false);
  });
});

describe("SQL da amostra", () => {
  it("só SELECT, listas de inteiros e nada de texto vindo de fora", () => {
    for (const entity of m.SANKHYA_ENTITIES) {
      const sql = m.sampleSql(entity, [1, "2", "3; DROP TABLE X", null]);
      expect(() => sk.assertReadOnlySql(sql)).not.toThrow();
      expect(sql).not.toContain("DROP");
    }
    expect(m.sampleSql("partners", [7, 7, 9])).toContain("IN (7, 9)");
    expect(m.sampleSql("partners", [])).toContain("IN (-1)");
    expect(m.sampleSql("orders")).toContain("IN (33, 1101,");
    expect(m.sampleSql("orderItems", [1])).toContain("P.DESCRPROD");
    expect(m.sampleSql("products", [1], true)).toMatch(/^SELECT P\.\* FROM/);
  });

  it("aponta as colunas do mapeamento que o ERP não tem", () => {
    expect(
      m.missingColumns("productGroups", ["CODGRUPOPROD", "DESCRGRUPOPROD"]),
    ).toEqual(["ATIVO"]);
  });
});
