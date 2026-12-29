import { describe, expect, it } from "vitest";
import {
  buildImportNote,
  defaultTerms,
  deliveryFromDue,
  deliveryFromEtd,
  mergeTerms,
  missingTerms,
  portalNoteDocOf,
  portalNoteKey,
  portalNoteKeyPrefix,
  sampleNoteDoc,
} from "@/lib/inquiry-order-terms";

/*
 * Dados do pedido de importação (docs/INQUIRY_ORDER.md, seção 7): o padrão
 * da tela, o rascunho por cima, o que falta para o Sankhya e o documento
 * como o técnico testou (pai e filho).
 */
const RULES = { deadlineDays: 120, transitDays: 45, marginDays: 3 };
const base = () =>
  defaultTerms({
    preOrderAt: "2026-12-01",
    rules: RULES,
    roundDates: ["2027-01-20", "2027-02-19"],
    originCurrency: "RMB",
    orderCurrency: "USD",
    fxRate: 5.25,
    originRate: 0.1389,
    incoterm: "FOB",
    replenishment: false,
    buyerCode: "572",
    paymentCode: "192",
    last: { brokerCode: "80", portCode: "62" },
  });

describe("dados do pedido de importação", () => {
  it("padrão: uma entrega por data; ETA = Prazo de entrega, ETD − 48 dias, Wellmix + 10", () => {
    const t = base();
    expect(t.deliveries).toEqual([
      {
        dueAt: "2027-01-20",
        etd: "2026-12-03",
        eta: "2027-01-20",
        wellmixAt: "2027-01-30",
      },
      deliveryFromDue("2027-02-19", RULES),
    ]);
    expect(t).toMatchObject({
      buyerCode: "572",
      paymentCode: "192",
      brokerCode: "80",
      portCode: "62",
      currency: "USD",
      fxRate: "5.25",
      originCurrency: "RMB",
      originRate: "0.1389",
      incoterm: "FOB",
    });
    expect(missingTerms(t)).toEqual([]);
  });

  it("sem programação: uma entrega, Pre-order + 120 dias; mesma moeda, taxa de origem 1", () => {
    const t = defaultTerms({
      preOrderAt: "2026-12-01",
      rules: RULES,
      roundDates: [],
      originCurrency: "USD",
      orderCurrency: "USD",
      fxRate: null,
      originRate: null,
      incoterm: null,
      replenishment: true,
      buyerCode: null,
      paymentCode: null,
    });
    expect(t.deliveries.map((d) => [d.dueAt, d.etd])).toEqual([
      ["2027-03-31", "2027-02-11"],
    ]);
    // A amostra emergencial parte do ETD dela.
    expect(deliveryFromEtd("2026-12-04", RULES).eta).toBe("2027-01-21");
    expect(t.originRate).toBe("1");
    expect(t.replenishment).toBe(true);
    // Reposição e book: normal; encomenda de Vendas TS: trading encomenda
    // (dono, 16/12/2026).
    expect(t.importType).toBe("N");
    expect(base().importType).toBe("N");
    expect(
      defaultTerms({
        preOrderAt: "2026-12-01",
        rules: RULES,
        roundDates: [],
        originCurrency: "USD",
        orderCurrency: "USD",
        fxRate: 5,
        originRate: 1,
        incoterm: "FOB",
        replenishment: false,
        customerOrder: true,
        buyerCode: "1",
        paymentCode: "1",
      }).importType,
    ).toBe("T");
    // Sem código de vendedor, o pedido vai sem vendedor (seção 18.7).
    expect(missingTerms(t)).toEqual(["paymentCode", "fxRate", "incoterm"]);
    expect(missingTerms({ ...base(), buyerCode: "abc" })).toEqual([
      "buyerCode",
    ]);
    // Despachante e porto não são obrigatórios, mas têm de ser código.
    expect(missingTerms({ ...t, brokerCode: "abc" })).toContain("brokerCode");
    // Incoterm: só os que o Sankhya aceita (EXW, FOB, FCA).
    expect(missingTerms({ ...base(), incoterm: "CIF" })).toEqual(["incoterm"]);
    expect(missingTerms({ ...base(), incoterm: "FCA" })).toEqual([]);
  });

  it("rascunho por cima: o digitado vale; as entregas seguem as de hoje", () => {
    const t = mergeTerms(base(), {
      brokerCode: "90",
      note: "urgente",
      originCurrency: "EUR",
      deliveries: [
        { etd: "2027-01-25", eta: "2027-03-16", wellmixAt: "2027-03-26" },
        { etd: "x", eta: "", wellmixAt: "" },
        { etd: "2027-05-01", eta: "2027-06-20", wellmixAt: "2027-06-30" },
      ],
    });
    expect(t.brokerCode).toBe("90");
    expect(t.note).toBe("urgente");
    // A moeda de origem é a do preço negociado, nunca a do rascunho.
    expect(t.originCurrency).toBe("RMB");
    expect(t.deliveries).toHaveLength(2);
    expect(t.deliveries[0].etd).toBe("2027-01-25");
    expect(t.deliveries[1]).toEqual(deliveryFromDue("2027-02-19", RULES));
  });

  it("datas fora de ordem faltam", () => {
    const t = base();
    t.deliveries[0].eta = "2026-12-01";
    expect(missingTerms(t)).toEqual(["deliveries"]);
  });

  it("documento: o pai sem AD_NUNOTAPAI, o filho com ele, preço na moeda de origem", () => {
    const terms = base();
    const input = {
      terms,
      delivery: terms.deliveries[0],
      supplierCode: "64658",
      currencyCode: 1,
      originCurrencyCode: 5,
      today: "01/12/2026",
      items: [{ code: "17943", quantity: 4000, price: 2.9 }],
      observation: "Portal Wellmix: pedido #10",
    };
    const parent = buildImportNote({ ...input, parentNunota: null });
    expect(parent.header).toMatchObject({
      CODTIPOPER: 1100,
      CODEMP: 3,
      CODEMPNEGOC: 503,
      CODPARC: "64658",
      CODVEND: "572",
      CODTIPVENDA: "192",
      TIPMOV: "O",
      CIF_FOB: "F",
      CODMOEDA: 1,
      VLRMOEDA: 5.25,
      AD_CODMOEDAORIG: 5,
      AD_VLRMOEDAORIG: 0.1389,
      AD_CODDESPACHANTE: "80",
      AD_PORTOEMBARQUE: "62",
      AD_INCOTERM: "FOB",
      AD_DTETD: "03/12/2026",
      AD_DTETA: "20/01/2027",
      DTPREVENT: "30/01/2027",
      AD_DTPREVWELLMIX: "30/01/2027",
      AD_REPOSICAO: "N",
    });
    expect(parent.header).not.toHaveProperty("AD_NUNOTAPAI");
    expect(parent.header).not.toHaveProperty("AD_TRACKID");
    // Sem código de vendedor, vai sem CODVEND (seção 18.7).
    expect(
      buildImportNote({
        ...input,
        terms: { ...terms, buyerCode: "" },
        parentNunota: null,
      }).header,
    ).not.toHaveProperty("CODVEND");
    // Plus charge e comissão só no EXW (técnico do Sankhya, 16/12/2026).
    expect(parent.header).not.toHaveProperty("AD_PLUSCHARGE");
    const exw = buildImportNote({
      ...input,
      terms: {
        ...terms,
        incoterm: "EXW",
        commissionPct: "5",
        plusCharge: "7500",
        plusChargeCurrency: "3",
      },
      parentNunota: null,
    });
    expect(exw.header).toMatchObject({
      AD_INCOTERM: "EXW",
      AD_PERCCOMISSAO: 5,
      AD_PLUSCHARGE: 7500,
      AD_CODMOEDAPLUSCHARGE: 3,
    });
    expect(
      buildImportNote({
        ...input,
        terms: { ...terms, plusCharge: "7500", plusChargeCurrency: "3" },
        parentNunota: null,
      }).header,
    ).not.toHaveProperty("AD_PLUSCHARGE");
    expect(parent.informPrice).toBe(false);
    expect(parent.items[0]).toMatchObject({
      CODPROD: "17943",
      QTDNEG: 4000,
      AD_VLRUNITMOEORIG: 2.9,
      VLRUNIT: 0,
      VLRTOT: 0,
      CODLOCALORIG: 10101,
      CODVOL: "UN",
    });
    const child = buildImportNote({
      ...input,
      delivery: terms.deliveries[1],
      parentNunota: "1555237",
    });
    expect(child.header.AD_NUNOTAPAI).toBe("1555237");
    expect(child.header.AD_DTETD).toBe("02/01/2027");
    // Tipo de importação: o da tela no pedido; amostra na mesma TOP, tipo A
    // (técnico do Sankhya, 17/12/2026: a 1003 não é mais usada).
    expect(parent.header.AD_TIPOIMPORTACAO).toBe("N");
    expect(
      buildImportNote({
        ...input,
        terms: { ...terms, importType: "E" },
        parentNunota: null,
      }).header.AD_TIPOIMPORTACAO,
    ).toBe("E");
    const sample = buildImportNote({
      ...input,
      parentNunota: "1555237",
      sample: true,
    });
    expect(sample.header).toMatchObject({
      CODTIPOPER: 1100,
      AD_TIPOIMPORTACAO: "A",
      AD_NUNOTAPAI: "1555237",
    });
    // Comissão: em branco não vai; preenchida, vai o número.
    expect(parent.header).not.toHaveProperty("AD_PERCCOMISSAO");
    expect(parent.header).not.toHaveProperty("AD_VLRCOMISSAO");
    const paid = buildImportNote({
      ...input,
      terms: { ...terms, commissionPct: "2,5", commissionValue: "100" },
      parentNunota: null,
    });
    expect(paid.header).toMatchObject({
      AD_PERCCOMISSAO: 2.5,
      AD_VLRCOMISSAO: 100,
    });
    expect(missingTerms({ ...terms, commissionPct: "abc" })).toEqual([
      "commission",
    ]);
    // Sem despachante nem porto, os campos não vão.
    const bare = buildImportNote({
      ...input,
      terms: { ...terms, brokerCode: "", portCode: "" },
      parentNunota: null,
    });
    expect(bare.header).not.toHaveProperty("AD_CODDESPACHANTE");
    expect(bare.header).not.toHaveProperty("AD_PORTOEMBARQUE");
  });
});

describe("chave do portal na nota (docs/INQUIRY_ORDER.md, seção 13)", () => {
  const id = "0b0d6a52-9f0e-4c0a-8a51-2f5f3a1c7d10";
  it("uma chave por documento do pedido, lida de volta da observação", () => {
    expect(portalNoteKey(id, "parent")).toBe(`WMX-${id}-P`);
    expect(portalNoteKey(id, 3)).toBe(`WMX-${id}-R3`);
    expect(portalNoteKey(id, "sample")).toBe(`WMX-${id}-S`);
    const obs = (doc: Parameters<typeof portalNoteKey>[1]) =>
      `Portal Wellmix: pedido #10000007 (${portalNoteKey(id, doc)}) · consulta nº 3`;
    // Cinco amostras e as emergenciais (dono, 17/12/2026): S, S2…S10.
    expect(portalNoteKey(id, sampleNoteDoc(1))).toBe(`WMX-${id}-S`);
    expect(portalNoteKey(id, sampleNoteDoc(7))).toBe(`WMX-${id}-S7`);
    expect(portalNoteDocOf(id, `x (WMX-${id}-S7) y`)).toBe("sample:7");
    expect(portalNoteDocOf(id, `x (WMX-${id}-S) y`)).toBe("sample");
    expect(portalNoteDocOf(id, obs("parent"))).toBe("parent");
    expect(portalNoteDocOf(id, obs(1))).toBe(1);
    expect(portalNoteDocOf(id, obs(12))).toBe(12);
    expect(portalNoteDocOf(id, obs("sample"))).toBe("sample");
  });

  it("observação de outro pedido, sem chave ou mexida no Sankhya não serve", () => {
    const other = "11111111-2222-4333-8444-555555555555";
    expect(
      portalNoteDocOf(
        id,
        `Portal Wellmix: (${portalNoteKey(other, "parent")})`,
      ),
    ).toBeNull();
    expect(portalNoteDocOf(id, "Portal Wellmix: pedido #10000007")).toBeNull();
    expect(portalNoteDocOf(id, null)).toBeNull();
    expect(portalNoteDocOf(id, `WMX-${id}-X`)).toBeNull();
    expect(portalNoteDocOf(id, `WMX-${id}-PX`)).toBeNull();
  });

  it("id fora do padrão não vira consulta no Sankhya", () => {
    expect(portalNoteKeyPrefix(id)).toBe(`WMX-${id}-`);
    expect(portalNoteKeyPrefix("a' OR 1=1 --")).toBeNull();
    expect(portalNoteKeyPrefix("50%_")).toBeNull();
    expect(portalNoteDocOf("50%_", "WMX-50%_-P")).toBeNull();
  });
});
