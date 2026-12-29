import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { SupplierRequest } from "@/lib/db/schema";

/*
 * Tabela dos produtos da solicitação (dono, 26/11/2026): a programação vira
 * sublinhas do produto (<nº>.<programação>, a mesma informação do item com a
 * quantidade da programação) e o item com embalagem modificada conta sets,
 * com a coluna "Peças por set".
 */
const { translator } = await import("@/i18n");
const { SupplierRequestTable } =
  await import("@/app/app/supplier-requests/_components/supplier-table");

const request = (over: Partial<SupplierRequest> = {}): SupplierRequest =>
  ({
    id: "sr-6",
    createdAt: "2026-11-26T14:19:35.336Z",
    updatedAt: "2026-11-26T14:19:35.336Z",
    number: 6,
    status: "open",
    supplierId: "sup-1",
    bookingItemId: "bi-1",
    bookingLotId: "lot-1",
    alternativeItemIds: null,
    item: {
      itemNumber: null,
      factoryItemCode: null,
      productName: null,
      description: "ESPELHO",
      incoterm: "EXW",
      currency: "RMB",
      price: 7.2,
      masterCartonQty: 24,
      innerQty: null,
      netWeightPcKg: 0.328,
      grossWeightPcKg: 0.351,
      cbmPerCarton: 0.08,
      lengthCm: 23,
      widthCm: 7,
      heightCm: 19.5,
      capacityMl: 1,
      packageType: "COLOUR BOX",
      material: "PP + GLASS",
      colorAssortment: "ESPELHO VERMELHO",
      powerDetail: "N",
      moq: 500,
      photoDocumentId: null,
    },
    quantity: 1800,
    unit: "pcs",
    needs: null,
    searchQuery: null,
    supplierCanDo: null,
    supplierPrice: null,
    supplierCurrency: null,
    supplierMoq: null,
    supplierLeadTimeDays: null,
    supplierNote: null,
    respondedAt: null,
    respondedByUserId: null,
    decidedAt: null,
    decidedByUserId: null,
    decisionNote: null,
    createdByUserId: "u-1",
    negotiation: [],
    batchId: "b-6",
    schedule: {
      intervalDays: 30,
      firstDate: "2027-01-10",
      items: [
        { index: 1, quantity: 600, expectedAt: "2027-01-10" },
        { index: 2, quantity: 600, expectedAt: "2027-02-09" },
        { index: 3, quantity: 600, expectedAt: "2027-03-11" },
      ],
    },
    variant: {
      key: "ESPELHO VERMELHO|2",
      variation: "ESPELHO VERMELHO",
      units: 2,
      pieceCarton: 48,
      mix: false,
      artDocumentId: null,
      selectionGroupId: "g-1",
    },
    ...over,
  }) as SupplierRequest;

/**
 * Sem o invólucro de uma linha das células de texto (dono, 16/12/2026;
 * `Td` em src/components/ui.tsx): as conferências leem o valor da célula.
 */
const flat = (html: string) =>
  html.replace(
    /<span class="[^"]*" (?:title="[^"]*" )?data-cell-text="">([^<]*)<\/span>/g,
    "$1",
  );

const render = (rows: SupplierRequest[]) =>
  flat(
    renderToStaticMarkup(
      createElement(SupplierRequestTable, {
        rows,
        currentId: rows[0].id,
        slaMinutes: 1440,
        wellmix: false,
        legacy: new Map(),
        t: translator("pt"),
      }),
    ),
  );

describe("tabela da solicitação: programação em sublinhas", () => {
  it("uma sublinha por programação, numerada <nº>.<programação>", () => {
    const html = render([request()]);
    expect(html.match(/data-supplier-table-round="/g)).toHaveLength(3);
    for (const n of ["6.1", "6.2", "6.3"]) expect(html).toContain(`>${n}<`);
    // O produto e as programações num grupo próprio (abrem com os Detalhes).
    expect(html).toContain('data-supplier-table-group="sr-6"');
    expect(html).toContain('data-supplier-table-details="sr-6"');
    // Cada sublinha com a quantidade da programação.
    expect(
      html.match(/data-supplier-table-round-quantity="true">600</g),
    ).toHaveLength(3);
  });

  it("sem programação: um tbody só, sem sublinhas", () => {
    const html = render([request({ schedule: null, variant: null })]);
    expect(html).not.toContain("data-supplier-table-round=");
    expect(html).not.toContain("data-supplier-table-group=");
  });
});

describe("tabela da solicitação: embalagem modificada conta sets", () => {
  it("títulos em sets, a coluna Peças por set e o MOQ em sets", () => {
    const html = render([request()]);
    expect(html).toContain("Total de sets");
    expect(html).toContain("Sets por programação");
    expect(html).toContain("Sets/caixa master");
    expect(html).toContain("Peças por set");
    expect(html).toContain('data-supplier-table-pieces-per-set="sr-6">2<');
    expect(html).toContain("500 sets");
    // Sem a linha cinza com o total de peças.
    expect(html).not.toContain("3.600 peças");
  });

  it("sem embalagem modificada: peças, como sempre", () => {
    const html = render([request({ variant: null, schedule: null })]);
    expect(html).toContain("Total de peças");
    expect(html).not.toContain("Peças por set");
    expect(html).not.toContain("Total de sets");
  });
});

describe("tabela da solicitação: Foto Marketing", () => {
  it("a arte da Wellmix na segunda coluna, também nas sublinhas", () => {
    const html = render([
      request({
        variant: {
          key: "ESPELHO VERMELHO|2",
          variation: "ESPELHO VERMELHO",
          units: 2,
          pieceCarton: 48,
          mix: false,
          artDocumentId: "art-6",
          selectionGroupId: "g-1",
        },
      }),
    ]);
    expect(html).toContain("Foto Marketing");
    expect(html).toContain('data-supplier-table-marketing="sr-6"');
    // A arte: na linha do produto e em cada uma das 3 programações.
    expect(html.match(/\/api\/files\/art-6/g)?.length).toBeGreaterThanOrEqual(
      4,
    );
    // A ordem: Foto e, logo depois, Foto Marketing.
    expect(html.indexOf("Foto Marketing")).toBeGreaterThan(
      html.indexOf(">Foto<"),
    );
  });

  it("sem variação × embalagem, sem a coluna", () => {
    const html = render([request({ variant: null, schedule: null })]);
    expect(html).not.toContain("Foto Marketing");
    expect(html).not.toContain("data-supplier-table-marketing");
  });
});

/*
 * Colunas da consulta (dono, 07/12/2026): "Preço do book" logo depois da
 * "Moeda" e "Prazo de entrega" (a data de cada programação) no lugar de "Programações".
 */
describe("tabela da solicitação: Moeda, Preço do book e Prazo de entrega", () => {
  const renderPrice = (rows: SupplierRequest[]) =>
    flat(
      renderToStaticMarkup(
        createElement(SupplierRequestTable, {
          rows,
          currentId: rows[0].id,
          slaMinutes: 1440,
          wellmix: false,
          legacy: new Map(),
          showPrice: true,
          t: translator("pt"),
        }),
      ),
    );

  it("Preço do book logo depois da Moeda", () => {
    const html = renderPrice([request({ variant: null })]);
    const head = html.slice(0, html.indexOf("</thead>"));
    const moeda = head.indexOf(">Moeda<");
    const price = head.indexOf(">Preço do book<");
    expect(moeda).toBeGreaterThan(-1);
    expect(price).toBeGreaterThan(moeda);
    // Nada entre as duas colunas.
    expect(head.slice(moeda, price).match(/<th/g)).toHaveLength(1);
  });

  it("Prazo de entrega com a data de cada programação, sem o título Programações", () => {
    const html = render([request({ variant: null })]);
    const head = html.slice(0, html.indexOf("</thead>"));
    expect(head).toContain(">Prazo de entrega<");
    expect(head).not.toContain(">Programações<");
    const cell = html.match(
      /data-supplier-table-etd="sr-6"[^>]*><span[^>]*>([^<]*)</,
    );
    expect(cell?.[1]).toBe("10/01/2027 / 09/02/2027 / 11/03/2027");
  });

  it("sem programação, Prazo de entrega em branco (—)", () => {
    const html = render([request({ variant: null, schedule: null })]);
    const cell = html.match(
      /data-supplier-table-etd="sr-6"[^>]*><span[^>]*>([^<]*)</,
    );
    expect(cell?.[1]).toBe("—");
  });
});

describe("programação da consulta: caixas, cubagem e peso bruto", () => {
  it("caixas × CBM da caixa e peças × peso bruto da peça", async () => {
    const { requestRoundLoads } = await import("@/lib/supplier-request-specs");
    const { rounds, totals } = requestRoundLoads(request({ variant: null }));
    // 600 peças ÷ 24 = 25 caixas; 25 × 0,08 = 2 m³; 600 × 0,351 = 210,6 kg.
    expect(rounds.map((r) => r.cartons)).toEqual([25, 25, 25]);
    expect(rounds.map((r) => r.cbm)).toEqual([2, 2, 2]);
    expect(rounds.map((r) => r.grossKg)).toEqual([210.6, 210.6, 210.6]);
    expect(totals).toEqual({ cartons: 75, cbm: 6, grossKg: 631.8 });
  });

  it("sem peso bruto: nulo, nunca zero", async () => {
    const { requestRoundLoads } = await import("@/lib/supplier-request-specs");
    const base = request({ variant: null });
    const { rounds, totals } = requestRoundLoads({
      ...base,
      item: { ...base.item, grossWeightPcKg: null },
    });
    expect(rounds.every((r) => r.grossKg === null)).toBe(true);
    expect(totals.grossKg).toBeNull();
  });

  it("a tabela da seção 3 com Prazo de entrega, Cubagem e Peso bruto", async () => {
    const { PurchaseScheduleTable } =
      await import("@/components/purchase-rounds");
    const r = request({ variant: null });
    const html = flat(
      renderToStaticMarkup(
        createElement(PurchaseScheduleTable, {
          schedule: r.schedule,
          request: r,
          t: translator("pt"),
        }),
      ),
    );
    expect(html).toContain(">Prazo de entrega<");
    expect(html).not.toContain(">Pedido em<");
    const head = html.slice(0, html.indexOf("</thead>"));
    expect(head.indexOf("Cubagem (m³)")).toBeGreaterThan(
      head.indexOf("Caixas master"),
    );
    expect(head.indexOf("Peso bruto (kg)")).toBeGreaterThan(
      head.indexOf("Cubagem (m³)"),
    );
    expect(html.match(/data-round-cbm="true">2</g)).toHaveLength(3);
    expect(html).toContain('data-round-total-gross-weight="true">631,8<');
  });
});
