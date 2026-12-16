import { describe, expect, it } from "vitest";
import {
  DEFAULT_BROKER_TERMS,
  brokerForProducts,
  buyerCheck,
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
    expect(portFromAnswer("70", ports)).toEqual(ports[1]);
  });
  it("fora da lista ou vazio: nulo", () => {
    expect(portFromAnswer("Xiamen", ports)).toBeNull();
    expect(portFromAnswer(null, ports)).toBeNull();
  });
});

describe("só Analista ou Assistente de compras cria o pedido (dono, 16/12/2026)", () => {
  it("a função de compras e, com o Sankhya ligado, o código de vendedor", () => {
    expect(
      buyerCheck({
        sellerCode: "650",
        hasBuyerFunction: true,
        codeRequired: true,
      }),
    ).toEqual({ ok: true, reason: null });
    expect(
      buyerCheck({
        sellerCode: null,
        hasBuyerFunction: true,
        codeRequired: true,
      }),
    ).toEqual({ ok: false, reason: "no_code" });
    expect(
      buyerCheck({
        sellerCode: "4",
        hasBuyerFunction: false,
        codeRequired: true,
      }),
    ).toEqual({ ok: false, reason: "not_buyer" });
  });
  it("sem o Sankhya ligado, basta a função", () => {
    expect(
      buyerCheck({
        sellerCode: null,
        hasBuyerFunction: true,
        codeRequired: false,
      }),
    ).toEqual({ ok: true, reason: null });
  });
});
