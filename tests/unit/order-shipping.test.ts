import { describe, expect, it } from "vitest";
import {
  addressKey,
  boxCbm,
  canEditShipping,
  destinationPortOf,
  cartonTotals,
  parseShippingDay,
  sampleRemaining,
  shippingEvidence,
  shippingMissing,
  suggestedCartons,
} from "@/lib/order-shipping";

/*
 * Dados do pedido para o booking (dono, 21/12/2026; docs/INSPECTION_SHEET.md,
 * seção 11).
 */

describe("pedido de compra: caixas por produto e os totais", () => {
  it("sugere as caixas pelas peças e calcula pesos e CBM", () => {
    expect(suggestedCartons(100, 24)).toBe(5);
    expect(suggestedCartons(100, null)).toBeNull();
    expect(
      cartonTotals([
        {
          key: "a",
          cartons: 5,
          masterQty: 24,
          netUnitKg: 0.5,
          grossUnitKg: 0.6,
          cbmPerCarton: 0.05,
        },
        {
          key: "b",
          cartons: 2,
          masterQty: 10,
          netUnitKg: 1,
          grossUnitKg: 1.2,
          cbmPerCarton: 0.1,
        },
      ]),
    ).toEqual({ cartons: 7, netKg: 80, grossKg: 96, cbm: 0.45 });
    // Falta um dado de um produto: o total não chuta.
    expect(
      cartonTotals([
        {
          key: "a",
          cartons: 5,
          masterQty: 24,
          netUnitKg: null,
          grossUnitKg: 0.6,
          cbmPerCarton: 0.05,
        },
      ]).netKg,
    ).toBeNull();
  });

  it("o porto de destino da Wellmix vale no pedido de compra", () => {
    const set = { destinationPort: "ITAJAI" };
    expect(destinationPortOf({ arrivalPort: "SANTOS" }, set)).toBe("ITAJAI");
    expect(destinationPortOf({ arrivalPort: "SANTOS" }, null)).toBe("SANTOS");
    expect(
      destinationPortOf({ arrivalPort: "SANTOS", sampleOrder: true }, set),
    ).toBe("SANTOS");
    expect(destinationPortOf({}, null)).toBeNull();
  });

  it("o que a Wellmix confere, na ordem do mapa", () => {
    // Pedido de compra (dono, 23/12/2026): só as caixas de cada produto.
    expect(shippingEvidence("purchase", null, ["a", "b"])).toEqual([
      "line.a",
      "line.b",
    ]);
    expect(shippingEvidence("sample", [{ id: "x" }])).toEqual([
      "address",
      "originPort",
      "destinationPort",
      "pickupDate",
      "box.x",
    ]);
  });
});

describe("pedido de amostras: caixas", () => {
  const units = [
    { orderItemId: "i1", name: "Bola", variation: "Azul", ordered: 15 },
    { orderItemId: "i1", name: "Bola", variation: "Rosa", ordered: 15 },
  ];
  const box = (qty: number) => ({
    id: "b1",
    items: [{ orderItemId: "i1", variation: "Azul", qty }],
    closedAt: "x",
    photoDocumentId: "p",
    lengthCm: 40,
    widthCm: 30,
    heightCm: 20,
    label: "CX-1",
  });

  it("falta = pedido menos o que está nas caixas, por variação", () => {
    expect(sampleRemaining(units, [box(10)]).map((u) => u.remaining)).toEqual([
      5, 15,
    ]);
    expect(boxCbm(box(1))).toBe(0.024);
  });

  it("a data da retirada é um dia que existe", () => {
    expect(parseShippingDay(" 2026-12-22 ")).toBe("2026-12-22");
    expect(parseShippingDay("31/12/2026")).toBeNull();
    expect(parseShippingDay("2026-02-30")).toBeNull();
  });

  it("só envia com os dados, os produtos aprovados e tudo nas caixas", () => {
    expect(
      shippingMissing({
        kind: "sample",
        address: "Rua 1",
        originPort: "NINGBO",
        cartons: null,
        cartonKeys: [],
        boxes: [],
        remaining: 30,
        pickupDate: null,
        unapproved: true,
      }),
    ).toEqual(["pickupDate", "approval", "boxes", "unboxed"]);
    expect(
      shippingMissing({
        kind: "sample",
        address: "Rua 1",
        originPort: "NINGBO",
        cartons: null,
        cartonKeys: [],
        boxes: [box(10)],
        remaining: 20,
        pickupDate: "2026-12-22",
      }),
    ).toEqual(["unboxed"]);
    expect(
      shippingMissing({
        kind: "purchase",
        address: "",
        originPort: null,
        cartons: { a: 5 },
        cartonKeys: ["a", "b"],
        boxes: null,
        remaining: 0,
      }),
    ).toEqual(["address", "originPort", "contact", "cartons"]);
  });
});

describe("devolvido: só o recusado reabre", () => {
  it("o Supplier mexe só no que teve Não", () => {
    const review = { originPort: { ok: false }, address: { ok: true } };
    expect(canEditShipping("rejected", review, "originPort")).toBe(true);
    expect(canEditShipping("rejected", review, "address")).toBe(false);
    expect(
      canEditShipping("rejected", { "line.a": { ok: false } }, "line.a"),
    ).toBe(true);
    expect(
      canEditShipping("rejected", { "line.a": { ok: false } }, "line.b"),
    ).toBe(false);
    expect(
      canEditShipping("rejected", { "box.x": { ok: false } }, "boxes"),
    ).toBe(true);
    expect(canEditShipping("submitted", {}, "address")).toBe(false);
  });

  it("endereço igual sem acento, caixa ou pontuação não repete", () => {
    expect(addressKey("Rua São João, 10 - Ningbo")).toBe(
      addressKey("rua sao joao 10 ningbo"),
    );
  });
});
