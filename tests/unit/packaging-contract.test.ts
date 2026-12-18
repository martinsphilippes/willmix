import { beforeAll, describe, expect, it, vi } from "vitest";

/*
 * "Baixar o contrato" no passo Embalagem (dono, 17/12/2026): o PDF e o Excel
 * do contrato do pedido para a Wellmix e o fornecedor do pedido; outro
 * fornecedor não baixa.
 */
const h = vi.hoisted(() => ({ current: null as unknown }));
vi.mock("@/lib/auth/session", () => ({
  getCurrentUser: async () => h.current,
}));
import { setTestFamily } from "./helpers/book-family";
import { withTempStore } from "./setup";
import { xlsxBytes } from "./xlsx-fixture";

withTempStore();
const { approveSample } = await import("./helpers/sampling");

const { getStore } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const lots = await import("@/lib/services/booking-lots");
const svc = await import("@/lib/services/supplier-requests");
const product = await import("@/lib/services/supplier-request-product");
const po = await import("@/lib/services/purchase-order");
type User = import("@/lib/db").User;

let admin: User;
let supplierA: User;

const HEADER = [
  "FUNCTION/BATTERY/110/220",
  "SUPPLIER NAME",
  "DATE",
  "SKU",
  "DESCRIPTION",
  "FOB/EXW",
  "CONI US $/RMB",
  "PRICE",
  "QTY/BOX",
  "QTY/INNER",
  "N.W./PC",
  "G.W./PC",
  "CBM",
  "SIZE(CM) LENGTH",
  "SIZE(CM) WIDTH",
  "SIZE(CM) HEIGHT",
  "CAPACITY(ML)",
  "PACKAGE",
  "MATERIAL",
  "MOQ",
  "PURCHASE QTY IN PCS",
];
const row = (sku: string, desc: string) => [
  "USB",
  "Shenzhen Supplier A",
  "2026.10.13",
  sku,
  desc,
  "FOB",
  "USD",
  "1.25",
  "48",
  "12",
  "0.3",
  "0.35",
  "0.12",
  "10",
  "8",
  "20",
  "350",
  "color box",
  "glass",
  "1000",
  "3000",
];
const sheet = (rows: string[][]) =>
  new File(
    [xlsxBytes([{ name: "BOOKING", cells: [HEADER, ...rows] }])],
    "po.xlsx",
    {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    },
  );

beforeAll(async () => {
  const { users } = await seedDemo();
  admin = users.find((u) => u.email === "admin@wellmix.com")!;
  supplierA = users.find((u) => u.email === "supplier.a@china.com")!;
  // O pedido mínimo e o prazo ficam com o fornecedor (reconferência ligada);
  // sem ela, o portal os fecha com a resposta da consulta.
  const { setSetting } = await import("@/lib/settings");
  await setSetting("orderRecheckMoqLeadTime", true);
});

/** Solicitações aprovadas do fornecedor A (com produto), cada uma com a sua programação. */
async function approvedWith(
  codes: string[],
  schedules: Array<import("@/lib/db").RequestSchedule | null>,
) {
  const store = getStore();
  const lot = await lots.createBookingLotFromSheet(
    admin,
    sheet(codes.map((c, i) => row(c, `Scheduled item ${c} ${i}`))),
  );
  const { setBookingItemsNcm } = await import("@/lib/services/booking-ncm");
  const items = await store.list("booking_items", {
    filter: { lotId: lot.id },
  });
  await setBookingItemsNcm(
    admin,
    items.map((i) => i.id),
    "7013.37.00",
  );
  await setTestFamily(lot.id);
  await lots.closeBookingLot(admin, lot.id);
  const lineId = (await store.list("product_lines"))[0].id;
  const out = [];
  for (const [i, item] of items.entries()) {
    const request = await svc.openSupplierRequest(admin, {
      itemId: item.id,
      alternativeIds: [],
      quantity: null,
      needs: null,
      searchQuery: null,
      schedule: schedules[i] ?? null,
    });
    await svc.answerSupplierRequest(supplierA, request.id, {
      canDo: "yes",
      price: 2,
      currency: "USD",
      moq: 1000,
      leadTimeDays: 30,
      note: null,
    });
    await svc.decideSupplierRequest(admin, request.id, "approved", null);
    await approveSample(admin, request.id);
    await product.createProductFromRequest(admin, request.id, {
      name: `Produto rodada ${codes[i]}`,
      lineId,
      itemIds: [item.id],
    });
    out.push((await store.get("supplier_requests", request.id))!);
  }
  return { lot, items, requests: out };
}

const xlsx = await import("@/app/api/orders/[id]/purchase-order/xlsx/route");
const pdfRoute = await import("@/app/api/orders/[id]/purchase-order/route");

describe("passo Embalagem: baixar o contrato", () => {
  it("PDF e Excel para a Wellmix e o fornecedor do pedido; outro fornecedor não", async () => {
    const { requests } = await approvedWith(["PKC-1"], [null]);
    const order = await po.createPurchaseOrder(admin, [
      { requestId: requests[0].id, quantity: null },
    ]);
    const [supplierB] = await getStore().list("users", {
      filter: { email: "supplier.b@china.com" },
    });
    const get = async (
      route: { GET: (r: Request, c: never) => Promise<Response> },
      user: User,
    ) => {
      h.current = user;
      const res = await route.GET(
        new Request(`http://x/api/orders/${order.id}/purchase-order`),
        { params: Promise.resolve({ id: order.id }) } as never,
      );
      return res.status;
    };
    expect(await get(xlsx, admin)).toBe(200);
    expect(await get(xlsx, supplierA)).toBe(200);
    expect(await get(xlsx, supplierB)).toBe(404);
    expect(await get(pdfRoute, supplierA)).toBe(200);
    expect(await get(pdfRoute, supplierB)).toBe(404);
  });
});
