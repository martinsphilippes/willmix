import { beforeAll, describe, expect, it } from "vitest";
import { withTempStore } from "./setup";
import {
  invoiceValue,
  packingShares,
  packingTotals,
  packingWithoutPrice,
  shareWhole,
} from "@/lib/freight-packing";
import type { FreightPackingRow, Order, User } from "@/lib/db";

/*
 * O packing list da Solicitação de Container e o Preço/kg do despachante
 * (dono, 24/12/2026; docs/FREIGHT_BOOKING.md, seção 9).
 */
withTempStore();

const { getStore } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const svc = await import("@/lib/services/freight-booking");
const prices = await import("@/lib/services/product-price-kg");

const row = (extra: Partial<FreightPackingRow>): FreightPackingRow => ({
  orderId: "o",
  orderCode: "1",
  itemId: "i",
  productId: "p",
  code: "C-1",
  name: "Bola",
  variation: null,
  photoId: null,
  pieces: 10,
  cartons: 1,
  netKg: 5,
  grossKg: 6,
  cbm: 0.1,
  battery: false,
  pricePerKg: 2,
  ...extra,
});

describe("as contas do packing list", () => {
  it("as caixas se repartem sem perder nem sobrar", () => {
    expect(shareWhole(10, [1, 1, 1])).toEqual([4, 3, 3]);
    expect(shareWhole(0, [5, 5])).toEqual([0, 0]);
    expect(shareWhole(3, [0, 0])).toEqual([0, 0]);
  });

  it("cada variação leva a parte dela, e a soma é o total aprovado", () => {
    const parts = packingShares(
      {
        cartons: 10,
        masterQty: 10,
        netUnitKg: 0.5,
        grossUnitKg: 0.6,
        cbmPerCarton: 0.1,
      },
      [75, 25],
    );
    expect(parts.map((p) => p.cartons)).toEqual([8, 2]);
    expect(parts.map((p) => p.netKg)).toEqual([37.5, 12.5]);
    expect(parts.map((p) => p.cbm)).toEqual([0.75, 0.25]);
  });

  it("o valor da invoice é o Preço/kg vezes o peso líquido", () => {
    expect(invoiceValue([row({}), row({ netKg: 2.5 })])).toBe(15);
  });

  it("falta um dado: sem total parcial, e diz de qual produto", () => {
    const rows = [
      row({}),
      row({ productId: "q", code: "C-2", pricePerKg: null }),
    ];
    expect(invoiceValue(rows)).toBeNull();
    expect(packingWithoutPrice(rows)).toEqual(["C-2"]);
    expect(packingTotals([row({}), row({ cbm: null })]).cbm).toBeNull();
  });
});

describe("a solicitação com produtos de verdade", () => {
  let admin: User;
  let broker: User;
  let order: Order;
  let productId: string;
  let bookingId: string;

  beforeAll(async () => {
    const seeded = await seedDemo();
    const store = getStore();
    admin = seeded.users.find((u) => u.role === "admin")!;
    broker = seeded.users.find((u) => u.role === "broker")!;
    productId = (
      await store.create("products", {
        name: "Carrinho com pilha",
        sku: "CAR-1",
        netWeightKg: 1,
        grossWeightKg: 1.2,
        masterBoxQty: 10,
        cbm: 0.68,
        active: true,
        ncm: "9503.00.99",
      } as never)
    ).id;
    // A pilha ou bateria é a do Cadastrar produto.
    await store.create("supplier_requests", {
      productId,
      status: "converted",
      registration: { batteryQty: 2, batteryType: "AA" },
    } as never);
    order = await store.create("orders", {
      number: await store.nextNumber("order_number"),
      requestId: null,
      customerId: "cliente-joao",
      supplierId: "fornecedor-a",
      status: "INSPECTION",
      currentStageId: null,
      flow: "supplier_request",
    } as never);
    const item = await store.create("order_items", {
      orderId: order.id,
      productId,
      name: "Carrinho com pilha",
      quantity: 990,
      unit: "UN",
    } as never);
    bookingId = (
      await store.create("freight_bookings", {
        number: 501,
        mode: "sea",
        status: "draft",
        supplierId: "fornecedor-a",
        logisticsId: null,
        category: "",
        originPort: "NINGBO",
        destinationPort: "SANTOS",
        containerCode: "40HC",
        containers: 1,
        totalCbm: 67,
        orderIds: [order.id],
        lines: [
          {
            orderId: order.id,
            orderNumber: order.number,
            itemId: item.id,
            name: "Carrinho com pilha",
            cartons: 99,
            cbm: 67.32,
          },
        ],
        shares: null,
        notes: null,
        createdByUserId: admin.id,
        sentAt: null,
        sentByUserId: null,
        cancelledAt: null,
        cancelledByUserId: null,
      } as never)
    ).id;
  });

  it("a linha traz código, peças, caixas e pesos; a pilha faz a carga perigosa", async () => {
    const detail = (await svc.bookingDetail(admin, bookingId))!;
    expect(detail.packing).toHaveLength(1);
    expect(detail.packing[0]).toMatchObject({
      code: "CAR-1",
      pieces: 990,
      cartons: 99,
      netKg: 990,
      battery: true,
      pricePerKg: null,
    });
    expect(detail.sheet.dangerousGoods).toBe(true);
    expect(invoiceValue(detail.packing)).toBeNull();
  });

  it("falta o Preço/kg do NCM: pendência do despachante, que preenche", async () => {
    const { pendingTasksFor } = await import("@/lib/services/tasks");
    const product = (await getStore().get("products", productId))!;
    const ncm = product.ncm!.replace(/\D/g, "");
    const key = `ncm:${ncm}`;
    const waiting = async () =>
      (await pendingTasksFor(broker)).filter((t) => t.link.endsWith("#price"));
    expect(await waiting()).toHaveLength(1);
    expect(
      (await prices.missingPricesPerKg(broker)).map((r) => r.key),
    ).toContain(key);
    await expect(
      prices.savePricesPerKg(broker, new Map([[key, 0]])),
    ).rejects.toThrow("price_kg_invalid");
    await expect(
      prices.savePricesPerKg(broker, new Map([["outro", 2]])),
    ).rejects.toThrow("not_found");
    expect(await prices.savePricesPerKg(broker, new Map([[key, 2.5]]))).toBe(1);
    expect(
      (await prices.missingPricesPerKg(broker)).map((r) => r.key),
    ).not.toContain(key);
    const detail = (await svc.bookingDetail(admin, bookingId))!;
    expect(invoiceValue(detail.packing)).toBe(2475);
  });

  it("o valor do NCM vale para outro produto dele; o do produto vem na frente", async () => {
    const { ncm } = (await getStore().get("products", productId))!;
    const got = await prices.productPricesPerKg([
      { id: "a", ncm },
      { id: "b", ncm, pricePerKg: 9 },
      { id: "c", ncm: null },
    ]);
    expect([...got.values()]).toEqual([2.5, 9, null]);
  });

  it("NCM digitado no book sem Preço/kg: aviso na hora, uma vez, e pendência", async () => {
    const store = getStore();
    const { setBookingItemsNcm } = await import("@/lib/services/booking-ncm");
    const lot = await store.create("booking_lots", {
      number: 900,
      status: "draft",
      supplierId: "fornecedor-a",
    } as never);
    const item = await store.create("booking_items", {
      lotId: lot.id,
      productId: null,
      description: "STAINLESS BOTTLE",
    } as never);
    const sent = async () =>
      (
        await store.list("notifications", { filter: { userId: broker.id } })
      ).filter((n) => n.link?.endsWith("#price")).length;
    const before = await sent();
    await setBookingItemsNcm(admin, [item.id], "7323.93.00");
    await setBookingItemsNcm(admin, [item.id], "7323.93.00");
    expect(await sent()).toBe(before + 1);
    const keys = async () =>
      (await prices.missingPricesPerKg(broker)).map((r) => r.key);
    expect(await keys()).toContain("ncm:73239300");
    // Informado junto com o NCM: vale para o NCM inteiro.
    await setBookingItemsNcm(broker, [item.id], "73239300", undefined, 3);
    expect(await keys()).not.toContain("ncm:73239300");
    expect(
      (await prices.ncmPrices(["73239300"])).get("73239300"),
    ).toMatchObject({ pricePerKg: 3, pricedByUserId: broker.id });
  });

  it("fornecedor não informa Preço/kg", async () => {
    const supplier = (await getStore().list("users")).find(
      (u) => u.role === "supplier",
    )!;
    await expect(
      prices.savePricesPerKg(supplier, new Map([["ncm:95066200", 1]])),
    ).rejects.toThrow("forbidden");
  });

  it("exporta um Excel", async () => {
    const { renderPackingList } = await import("@/lib/freight-packing-xlsx");
    const detail = (await svc.bookingDetail(admin, bookingId))!;
    const bytes = renderPackingList({
      number: 501,
      mode: "sea",
      sheet: detail.sheet,
      rows: detail.packing,
      bookingNumber: null,
      photos: new Map(),
    });
    expect(String.fromCharCode(...bytes.slice(0, 2))).toBe("PK");
    const text = Buffer.from(bytes).toString("latin1");
    expect(text.length).toBeGreaterThan(1000);
  });
});
