import { describe, expect, it } from "vitest";
import {
  INSPECTION_FIELDS,
  INSPECTION_PHOTO_COLUMNS,
  INSPECTION_PHOTO_SLOTS,
  parseSheetValue,
  productPatchOf,
  sheetProgress,
  sheetRow,
  type SheetRowInput,
} from "@/lib/inspection-sheet";

/*
 * Relatório de inspeção por produto (planilha FOR-CI-0001_02;
 * docs/INSPECTION_SHEET.md): as colunas, os grupos de foto e o que falta.
 */

const order = { sankhyaTrackId: "12345", fobCurrency: "USD" };
const item = { quantity: 100, unitPrice: 2.5, variant: null, colors: null };
const product = {
  sku: "WX2020",
  supplierSku: "F-1",
  lengthCm: 10,
  widthCm: 8,
  heightCm: 6,
  ean: "7891234567895",
  masterBoxQty: 24,
  innerBoxQty: null,
  cbm: 0.05,
  grossWeightKg: 0.6,
  netWeightKg: 0.5,
};
const allPhotos = Object.fromEntries(
  INSPECTION_PHOTO_SLOTS.map((s) => [s.key, ["doc"]]),
);
const row = (over: Partial<SheetRowInput> = {}) =>
  sheetRow({ order, item, product, sheet: null, ...over });

describe("relatório de inspeção: colunas e grupos de foto", () => {
  it("tem as colunas da planilha: 30 de dado (com as medidas da master, dono, 11/12/2026, e da inner, 15/12/2026) e 5 de foto divididas em grupos", () => {
    expect(INSPECTION_FIELDS).toHaveLength(30);
    expect(INSPECTION_PHOTO_COLUMNS.map((c) => c.key)).toEqual([
      "packed",
      "unpacked",
      "scale",
      "master",
      "cutout",
    ]);
    // D: frente, verso e laterais; F e G: duas fotos cada.
    expect(INSPECTION_PHOTO_COLUMNS[0].slots.map((s) => s.key)).toEqual([
      "packed_front",
      "packed_back",
      "packed_sides",
    ]);
    expect(INSPECTION_PHOTO_SLOTS).toHaveLength(10);
  });

  it("o portal preenche o que tem e o fornecedor só o que falta", () => {
    const r = row();
    expect(r.cells.trackNumber).toMatchObject({
      value: "12345",
      from: "portal",
    });
    expect(r.cells.wellmixCode.value).toBe("WX2020");
    expect(r.cells.masterQty).toMatchObject({ value: 24, fillable: false });
    expect(r.cells.price).toMatchObject({ value: 2.5, fillable: false });
    expect(r.cells.currency.value).toBe("USD");
    // Contas: 100 peças ÷ 24 por caixa = 5 caixas; 5 × 0,05 = 0,25 m³.
    expect(r.cells.cartons).toMatchObject({ value: 5, from: "calc" });
    expect(r.cells.cbmTotal.value).toBe(0.25);
    // O que o portal não tem: embalagem da peça, medidas e pesos da master.
    expect(r.missingFields).toEqual([
      "packLengthCm",
      "packWidthCm",
      "packHeightCm",
      "masterLengthCm",
      "masterWidthCm",
      "masterHeightCm",
      "grossMasterKg",
      "netMasterKg",
    ]);
    // DUN-14 vem do Sankhya (dono, 15/12/2026): o fornecedor não informa.
    expect(r.cells.dun14Master).toMatchObject({
      fillable: false,
      contestable: false,
    });
    expect(r.cells.dun14Inner.fillable).toBe(false);
    expect(r.missingFields).not.toContain("dun14Master");
    expect(r.complete).toBe(false);
  });

  it("com caixa inner, as medidas dela são exigidas (dono, 15/12/2026)", () => {
    const r = row({ product: { ...product, innerBoxQty: 6 } as never });
    expect(r.missingFields).toEqual(
      expect.arrayContaining([
        "innerLengthCm",
        "innerWidthCm",
        "innerHeightCm",
      ]),
    );
    // Sem inner, não.
    expect(row().missingFields).not.toContain("innerLengthCm");
  });

  it("o que o fornecedor informa não passa por cima do portal", () => {
    const r = row({
      sheet: {
        status: "draft",
        photos: {},
        values: { masterQty: 99, packLengthCm: 12 },
      },
    });
    expect(r.cells.masterQty).toMatchObject({ value: 24, from: "portal" });
    expect(r.cells.packLengthCm).toMatchObject({ value: 12, from: "supplier" });
  });

  it("completa com as fotos obrigatórias e os dados; sortimento pede a foto das variações", () => {
    const values = {
      packLengthCm: 12,
      packWidthCm: 9,
      packHeightCm: 7,
      dun14Master: "17891234567892",
      masterLengthCm: 40,
      masterWidthCm: 30,
      masterHeightCm: 25,
      grossMasterKg: 15,
      netMasterKg: 12,
    };
    const without = (key: string, photos: Record<string, string[]>) =>
      Object.fromEntries(Object.entries(photos).filter(([k]) => k !== key));
    const withoutAssortment = without("assortment", allPhotos);
    const sheet = {
      status: "draft" as const,
      photos: withoutAssortment,
      values,
    };
    expect(row({ sheet }).complete).toBe(true);
    const mixed = row({
      sheet,
      item: {
        ...item,
        colors: [
          { name: "Azul", quantity: 50 },
          { name: "Rosa", quantity: 50 },
        ] as never,
      },
    });
    expect(mixed.assortment).toBe(true);
    expect(mixed.missingSlots).toEqual(["assortment"]);
    // Sem uma foto obrigatória, falta o grupo.
    const noBack = without("packed_back", withoutAssortment);
    expect(row({ sheet: { ...sheet, photos: noBack } }).missingSlots).toEqual([
      "packed_back",
    ]);
  });

  it("medido: só no dado que o portal tem, e só quando é diferente", () => {
    const sheet = {
      status: "draft" as const,
      photos: {},
      values: {},
      measured: { masterQty: 20, netUnitKg: 0.5, price: 9, packLengthCm: 3 },
    };
    const r = row({ sheet });
    expect(r.cells.masterQty).toMatchObject({ value: 24, measured: 20 });
    // Igual ao portal não é divergência; preço não se contesta; o que o
    // portal não tem é campo do fornecedor, não "medido".
    expect(r.cells.netUnitKg.measured).toBeNull();
    expect(r.cells.price).toMatchObject({ contestable: false, measured: null });
    expect(r.cells.packLengthCm.contestable).toBe(false);
    expect(r.divergent).toEqual(["masterQty"]);
  });

  it("validar copia para o cadastro só o que ele não tem; o medido, só a pedido", () => {
    const sheet = {
      status: "submitted" as const,
      photos: allPhotos,
      values: { packLengthCm: 12, dun14Master: "17891234567892", price: 3 },
      measured: { masterQty: 20 },
    };
    const r = row({ sheet });
    // O DUN-14 digitado antes da mudança não vai ao cadastro.
    expect(productPatchOf(r, product, false)).toEqual({
      packLengthCm: 12,
    });
    expect(productPatchOf(r, product, true)).toEqual({
      packLengthCm: 12,
      masterBoxQty: 20,
    });
  });

  it("peso bruto precisa ser maior que o líquido", () => {
    const r = row({
      sheet: {
        status: "draft",
        photos: allPhotos,
        values: {
          packLengthCm: 12,
          packWidthCm: 9,
          packHeightCm: 7,
          dun14Master: "17891234567892",
          grossMasterKg: 12,
          netMasterKg: 12,
        },
      },
    });
    expect(r.weightIssue).toBe(true);
    expect(r.complete).toBe(false);
  });

  it("valores digitados: vírgula, EAN-13 com 13 dígitos, DUN-14 com 14, moeda USD ou RMB", () => {
    expect(parseSheetValue("packLengthCm", "12,5")).toBe(12.5);
    expect(parseSheetValue("packLengthCm", "")).toBeNull();
    expect(parseSheetValue("ean13", "789 1234 567895")).toBe("7891234567895");
    expect(parseSheetValue("currency", "rmb")).toBe("RMB");
    expect(() => parseSheetValue("ean13", "123")).toThrow();
    expect(() => parseSheetValue("dun14Master", "7891234567895")).toThrow();
    expect(() => parseSheetValue("masterQty", "2,5")).toThrow();
    expect(() => parseSheetValue("netUnitKg", "0")).toThrow();
    expect(() => parseSheetValue("currency", "BRL")).toThrow();
  });

  it("situação do relatório: enviado com todas enviadas, validado com todas aprovadas", () => {
    expect(sheetProgress([])).toMatchObject({
      sent: false,
      approvedAll: false,
    });
    expect(sheetProgress(["submitted", "draft"]).sent).toBe(false);
    expect(sheetProgress(["submitted", "approved"])).toMatchObject({
      sent: true,
      approvedAll: false,
    });
    expect(sheetProgress(["approved", "approved"]).approvedAll).toBe(true);
    expect(sheetProgress(["approved", "rejected"]).sent).toBe(false);
  });
});
