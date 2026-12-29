import { describe, expect, it } from "vitest";
import {
  DEFAULT_BROKER_TERMS,
  brokerForProducts,
  buyerCheck,
  exwCharges,
  parseBrokerTerms,
  portFromAnswer,
} from "@/lib/inquiry-order-fixed";

/*
 * Campos fixos do pedido da consulta (dono, 16/12/2026; docs/INQUIRY_ORDER.md,
 * seção 17): despachante pelo nome dos produtos e porto da resposta.
 */
const rule = {
  terms: parseBrokerTerms(DEFAULT_BROKER_TERMS),
  matchCode: "55418",
  defaultCode: "80",
};

describe("despachante pelo nome dos produtos", () => {
  it("os termos de padrão, um por linha", () => {
    expect(rule.terms).toEqual([
      "Cálice de vidro",
      "Cálice de cristal",
      "Espelho",
      "Taça de vidro",
      "Taça de cristal",
    ]);
    expect(parseBrokerTerms(" a ;b\n\n a ")).toEqual(["a", "b"]);
  });

  it("basta um produto com um termo (sem acento nem caixa): 55418", () => {
    const r = brokerForProducts(
      ["Copo long drink", "TACA  DE VIDRO 350ml", null],
      rule,
    );
    expect(r).toEqual({
      code: "55418",
      matched: { product: "TACA  DE VIDRO 350ml", term: "Taça de vidro" },
    });
    expect(brokerForProducts(["Espelho redondo"], rule).code).toBe("55418");
  });

  it("nenhum produto da lista: o padrão, 80", () => {
    expect(brokerForProducts(["Copo de vidro", "Caneca"], rule)).toEqual({
      code: "80",
      matched: null,
    });
    expect(brokerForProducts([], rule).code).toBe("80");
  });
});

describe("porto da resposta na consulta", () => {
  const ports = [
    { code: "62", name: "NINGBO" },
    { code: "70", name: "SHANGHAI" },
  ];
  it("o primeiro respondido, pelo nome da lista do Sankhya", () => {
    expect(portFromAnswer("Ningbo / Shanghai", ports)).toEqual(ports[0]);
    // A grafia da lista do portal (dono, 29/12/2026).
    expect(portFromAnswer("NINGBO, China", ports)).toEqual(ports[0]);
    expect(portFromAnswer("70", ports)).toEqual(ports[1]);
  });
  it("fora da lista ou vazio: nulo", () => {
    expect(portFromAnswer("Xiamen", ports)).toBeNull();
    expect(portFromAnswer(null, ports)).toBeNull();
  });
});

describe("só Analista ou Assistente de compras cria o pedido (dono, 16/12/2026)", () => {
  it("a função de compras; o código de vendedor não é exigido (seção 18.7)", () => {
    expect(buyerCheck({ hasBuyerFunction: true })).toEqual({
      ok: true,
      reason: null,
    });
    expect(buyerCheck({ hasBuyerFunction: false })).toEqual({
      ok: false,
      reason: "not_buyer",
    });
  });
  it("quem cadastrou cria, ou o administrador; outra pessoa não", () => {
    expect(
      buyerCheck({ hasBuyerFunction: true, registrantId: "u1", userId: "u1" }),
    ).toEqual({ ok: true, reason: null });
    expect(
      buyerCheck({ hasBuyerFunction: true, registrantId: "u1", userId: "u2" }),
    ).toEqual({ ok: false, reason: "not_registrant" });
    expect(
      buyerCheck({
        hasBuyerFunction: false,
        registrantId: "u1",
        userId: "adm",
        isAdmin: true,
      }),
    ).toEqual({ ok: true, reason: null });
  });
});

describe("comissão e plus charge do EXW (técnico do Sankhya, 16/12/2026)", () => {
  it("só o pedido EXW leva; os valores do cadastro do fornecedor", () => {
    const row = {
      INCOTERM_PADRAO: "EXW",
      PERC_COMISSAO_FORNECEDOR: 5,
      PLUS_CHARGE_VALOR: 7500,
      PLUS_CHARGE_CODMOEDA: 3,
    };
    expect(exwCharges(row, "FOB")).toBeNull();
    expect(exwCharges(row, "exw")).toEqual({
      commissionPct: 5,
      plusCharge: 7500,
      plusChargeCurrency: 3,
      supplierIncoterm: "EXW",
    });
  });
  it("FOB e EXW: os valores do EXW; sem moeda, RMB", () => {
    expect(
      exwCharges(
        {
          INCOTERM_PADRAO: "FOBEXW",
          PERC_COMISSAO_FORNECEDOR: 0,
          PERC_COMISSAO_EXW: 4,
          PLUS_CHARGE_EXW: "6000",
        },
        "EXW",
      ),
    ).toEqual({
      commissionPct: 4,
      plusCharge: 6000,
      plusChargeCurrency: 3,
      supplierIncoterm: "FOBEXW",
    });
  });
  it("sem nada no cadastro: nada vai (o Sankhya preenche)", () => {
    expect(exwCharges(null, "EXW")).toEqual({
      commissionPct: null,
      plusCharge: null,
      plusChargeCurrency: null,
      supplierIncoterm: null,
    });
  });
});
