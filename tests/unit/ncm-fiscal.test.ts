import { describe, expect, it } from "vitest";
import {
  NCM_FISCAL_COLUMNS,
  ncmDigits,
  ncmFiscalFrom,
  ncmFiscalNote,
  ncmFiscalQuery,
} from "@/lib/ncm-fiscal";

/*
 * Campos fiscais pelo NCM (dono, 27/11/2026; docs/PRODUCT_REGISTRATION.md,
 * seção "Campos fiscais pelo NCM"): por coluna, o valor da maioria dos
 * produtos do Sankhya com o mesmo NCM (empate: o mais recente), os ativos
 * primeiro. Técnico do Sankhya (28/11/2026): os 10 mais recentes de revenda
 * com Marca Wellmix.
 */
describe("campos fiscais pelo NCM", () => {
  it("o NCM só com os 8 dígitos", () => {
    expect(ncmDigits("7009.92.00")).toBe("70099200");
    expect(ncmDigits("70099200")).toBe("70099200");
    expect(ncmDigits("7009.92")).toBeNull();
    expect(ncmDigits(null)).toBeNull();
  });

  it("a consulta só leva o NCM limpo e as colunas da lista", () => {
    const sql = ncmFiscalQuery("7009.92.00", ["CSTIPIENT", "DROP TABLE X"]);
    expect(sql).toBe(
      "SELECT TOP 300 CODPROD, ATIVO, USOPROD, AD_CODMARCAWELL, CSTIPIENT FROM TGFPRO WHERE NCM IN ('70099200', '7009.92.00') ORDER BY CODPROD DESC",
    );
    expect(() => ncmFiscalQuery("7009'; --")).toThrow();
    expect(() => ncmFiscalQuery("70099200", ["XPTO"])).toThrow();
    // Os que o técnico mandou não enviar ficam de fora.
    expect(NCM_FISCAL_COLUMNS).toContain("CSTIPIENT");
    expect(NCM_FISCAL_COLUMNS).toContain("TEMIPICOMPRA");
    for (const never of [
      "CODENQIPIENT",
      "GRUPOICMS",
      "NATEFDCONTM410M810",
      "PERCCMTNAC",
      "CODEXNCM",
    ])
      expect(NCM_FISCAL_COLUMNS).not.toContain(never);
  });

  it("por coluna, a maioria; empate, o mais recente; vazio não conta", () => {
    const fiscal = ncmFiscalFrom(
      "70099200",
      [
        {
          codprod: 10,
          ativo: "S",
          cstipient: 0,
          grupopis: "A",
          perccmtnac: 13.45,
        },
        {
          CODPROD: 30,
          ATIVO: "S",
          CSTIPIENT: 0,
          GRUPOPIS: "B",
          PERCCMTNAC: " ",
        },
        { CODPROD: 20, ATIVO: "S", CSTIPIENT: 49, GRUPOPIS: null },
        { CODPROD: 40, ATIVO: "N", CSTIPIENT: 3, GRUPOPIS: "C" },
      ],
      ["CSTIPIENT", "GRUPOPIS", "PERCCMTNAC", "CSTIPISAI"],
    );
    expect(fiscal).toEqual({
      ncm: "70099200",
      products: 3,
      inactiveOnly: false,
      values: { CSTIPIENT: "0", GRUPOPIS: "B", PERCCMTNAC: "13.45" },
      counts: { CSTIPIENT: 2, GRUPOPIS: 1, PERCCMTNAC: 1 },
    });
  });

  it("valem os 10 mais recentes de revenda com Marca Wellmix (técnico, 28/11/2026)", () => {
    const resale = (codprod: number, cst: number) => ({
      CODPROD: codprod,
      ATIVO: "S",
      USOPROD: "R",
      AD_CODMARCAWELL: 6,
      CSTIPIENT: cst,
    });
    const fiscal = ncmFiscalFrom(
      "70099200",
      [
        // 12 de revenda: só os 10 mais recentes (CODPROD 3 a 12) contam.
        ...Array.from({ length: 12 }, (_, i) => resale(i + 1, i < 2 ? 3 : 0)),
        // Consumo e sem Marca Wellmix: fora, mesmo mais recentes.
        {
          CODPROD: 90,
          ATIVO: "S",
          USOPROD: "C",
          AD_CODMARCAWELL: 6,
          CSTIPIENT: 49,
        },
        {
          CODPROD: 91,
          ATIVO: "S",
          USOPROD: "R",
          AD_CODMARCAWELL: null,
          CSTIPIENT: 49,
        },
      ],
      ["CSTIPIENT"],
    );
    expect(fiscal).toMatchObject({
      products: 10,
      values: { CSTIPIENT: "0" },
      counts: { CSTIPIENT: 10 },
    });
  });

  it("sem ativo, valem os inativos; sem nenhum, nada vai", () => {
    const inactive = ncmFiscalFrom("70099200", [
      { CODPROD: 5, ATIVO: "N", CSTIPIENT: 3 },
    ]);
    expect(inactive).toMatchObject({
      products: 1,
      inactiveOnly: true,
      values: { CSTIPIENT: "3" },
    });
    const none = ncmFiscalFrom("70099200", []);
    expect(none).toMatchObject({ products: 0, values: {} });
    expect(ncmFiscalNote(none, "70099200")).toBe(
      "nenhum produto com o NCM 70099200 no Sankhya: campos fiscais só pelos valores fixos",
    );
    expect(ncmFiscalNote(inactive, "70099200")).toBe(
      "fiscal do NCM 70099200 (1 produto(s), só inativos): CSTIPIENT=3",
    );
    expect(ncmFiscalNote(null, null)).toContain("sem NCM");
  });
});
