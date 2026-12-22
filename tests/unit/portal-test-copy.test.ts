import { beforeAll, describe, expect, it, vi } from "vitest";
import { setTestFamily } from "./helpers/book-family";
import { withTempStore } from "./setup";
import { xlsxBytes } from "./xlsx-fixture";
import { brasiliaDay } from "@/lib/dates";

/*
 * Cópia de teste só no portal (dono, 15/12/2026; docs/PRODUCT_REGISTRATION.md,
 * "Cópia de teste só no portal"): do item aprovado da Consulta, um produto e
 * um pedido (pai e entregas) só no portal, sem nenhuma escrita no Sankhya,
 * com o item original intacto e livre para o cadastro de verdade.
 */
withTempStore();

/** Sankhya ligado de mentira: toda escrita fica registrada aqui. */
const writes: string[] = [];
vi.mock("@/lib/integrations/sankhya-settings", async (importOriginal) => {
  const real =
    await importOriginal<
      typeof import("@/lib/integrations/sankhya-settings")
    >();
  return {
    ...real,
    getSankhyaConfigStatus: async () => ({
      ...(await real.getSankhyaConfigStatus()),
      config: { baseUrl: "https://erp.test" } as never,
    }),
    getSankhyaErpSettings: async () => ({
      ...(await real.getSankhyaErpSettings()),
      ordersEnabled: true,
      syncSince: "2000-01-01T00:00:00.000Z",
    }),
  };
});
vi.mock("@/lib/integrations/sankhya-client", async (importOriginal) => {
  const real =
    await importOriginal<typeof import("@/lib/integrations/sankhya-client")>();
  const record = (name: string) => async (): Promise<never> => {
    writes.push(name);
    throw new Error(`${name} não deveria ser chamado`);
  };
  return {
    ...real,
    executeQuery: async () => ({ columns: [], rows: [] }),
    loadRecords: async () => ({ rows: [], hasMore: false }),
    datasetSave: record("datasetSave"),
    datasetRemove: record("datasetRemove"),
    createNote: record("createNote"),
    upsertNoteItems: record("upsertNoteItems"),
    cancelNotes: record("cancelNotes"),
    invoiceNotes: record("invoiceNotes"),
    callService: record("callService"),
  };
});

const { getStore } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const lots = await import("@/lib/services/booking-lots");
const svc = await import("@/lib/services/supplier-requests");
const registration = await import("@/lib/services/product-registration");
const requestProduct = await import("@/lib/services/supplier-request-product");
const inquiry = await import("@/lib/services/inquiry-order");
const { approveSample } = await import("./helpers/sampling");
type User = import("@/lib/db").User;

let admin: User;
let operator: User;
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
const ROW = [
  "USB",
  "Shenzhen Supplier A",
  "2026.10.13",
  "SY1011231",
  "PORTA CONDIMENTO DE VIDRO",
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

beforeAll(async () => {
  const { users } = await seedDemo();
  admin = users.find((u) => u.email === "admin@wellmix.com")!;
  operator = users.find((u) => u.email === "operador@wellmix.com")!;
  supplierA = users.find((u) => u.email === "supplier.a@china.com")!;
});

describe("cópia de teste só no portal", () => {
  it("cria produto e pedido no portal, sem Sankhya, e não mexe no original", async () => {
    const store = getStore();
    const lot = await lots.createBookingLotFromSheet(
      admin,
      new File(
        [xlsxBytes([{ name: "BOOKING", cells: [HEADER, ROW] }])],
        "po.xlsx",
        {
          type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        },
      ),
    );
    const [item] = await store.list("booking_items", {
      filter: { lotId: lot.id },
    });
    const { setBookingItemsNcm } = await import("@/lib/services/booking-ncm");
    await setBookingItemsNcm(admin, [item.id], "7013.37.00");
    await setTestFamily(lot.id);
    await lots.closeBookingLot(admin, lot.id);
    const { buildSchedule, addDaysIso } =
      await import("@/lib/workflow/request-schedule");
    const opened = await svc.openSupplierRequest(admin, {
      itemId: item.id,
      alternativeIds: [],
      quantity: null,
      needs: null,
      searchQuery: null,
      schedule: buildSchedule({
        quantities: [1536, 1536],
        firstDate: addDaysIso(brasiliaDay(), 30),
        intervalDays: 30,
      }),
    });
    await svc.answerSupplierRequest(supplierA, opened.id, {
      canDo: "yes",
      price: 2,
      currency: "USD",
      moq: 1000,
      leadTimeDays: 30,
      note: null,
    });
    await svc.decideSupplierRequest(admin, opened.id, "approved", null);
    await approveSample(admin, opened.id);
    const original = (await store.get("supplier_requests", opened.id))!;
    expect(original.productId ?? null).toBeNull();

    const { setSetting } = await import("@/lib/settings");
    await setSetting("orderRecheckNcm", true);
    await setSetting("orderRecheckMoqLeadTime", true);
    // Só o administrador (decisão D3 do dono, 21/12/2026): a equipe da
    // Wellmix e o fornecedor são recusados, sem gravar nada.
    const counts = async () =>
      Promise.all(
        (["supplier_requests", "products", "orders"] as const).map(
          async (table) => (await store.list(table)).length,
        ),
      );
    const rowsBefore = await counts();
    for (const who of [operator, supplierA])
      await expect(
        registration.createPortalTestCopy(who, original.id),
      ).rejects.toThrow("forbidden");
    expect(await counts()).toEqual(rowsBefore);
    const copy = await registration.createPortalTestCopy(admin, original.id);

    // O original fica como estava: sem produto, sem pedido, mesma consulta.
    const after = (await store.get("supplier_requests", original.id))!;
    expect(after.productId ?? null).toBeNull();
    expect(after.orderId ?? null).toBeNull();
    expect(after.batchId).toBe(original.batchId);
    expect(after.portalOnly ?? null).toBeNull();
    expect(
      (await store.get("booking_items", item.id))!.productId ?? null,
    ).toBeNull();

    // A cópia: consulta, produto e pedido marcados, nada no Sankhya.
    const clone = (await store.get("supplier_requests", copy.requestId))!;
    expect(clone.portalOnly).toBe(true);
    expect(clone.number).not.toBe(original.number);
    expect(clone.batchId).not.toBe(original.batchId);
    expect(clone.productId).toBe(copy.productId);
    expect(clone.orderId).toBe(copy.orderId);
    const product = (await store.get("products", copy.productId))!;
    expect(product.portalOnly).toBe(true);
    expect(product.name.startsWith("[TESTE]")).toBe(true);
    expect(product.sankhyaCode ?? null).toBeNull();
    const order = (await store.get("orders", copy.orderId))!;
    expect(order.portalOnly).toBe(true);
    expect(order.importTerms).toBeTruthy();
    expect(order.sankhyaCode ?? null).toBeNull();
    const children = await store.list("orders", {
      filter: { parentOrderId: order.id },
    });
    expect(children.length).toBe(2);
    expect(children.every((c) => c.portalOnly)).toBe(true);
    const items = await store.list("order_items", {
      filter: { orderId: order.id },
    });
    expect(items.map((i) => i.productId)).toEqual([product.id]);

    // Reconferência no pedido desligada (o padrão, dono, 15/12/2026): o NCM
    // do book e o MOQ e o prazo da consulta fecham sozinhos no pedido.
    const { refreshPurchaseGates } =
      await import("@/lib/services/purchase-gates");
    // Ligada (o pedido nasceu assim), o fornecedor confirma de novo e o NCM
    // espera a tela fiscal: nada fechou sozinho.
    const before = await store.list("requirements", {
      filter: { orderId: order.id },
    });
    expect(
      before
        .filter((r) =>
          /^(ncm_validated|moq_confirmed|lead_time_confirmed)__/.test(r.key),
        )
        .map((r) => r.status),
    ).not.toContain("done");
    await setSetting("orderRecheckNcm", false);
    await setSetting("orderRecheckMoqLeadTime", false);
    // O contrato antes da Embalagem (dono, 17/12/2026): o de uma entrega
    // (o pai da programação) ou o do próprio pedido.
    const { signPurchaseContract } = await import("./helpers/contract");
    const [delivery] = (
      await store.list("orders", { filter: { parentOrderId: order.id } })
    )
      .filter((o) => !o.sampleOrder)
      .sort((a, b) => (a.roundIndex ?? 99) - (b.roundIndex ?? 99));
    await signPurchaseContract(admin, delivery?.id ?? order.id);
    await refreshPurchaseGates(order.id);
    const reqs = await store.list("requirements", {
      filter: { orderId: order.id },
    });
    const req = (base: string) =>
      reqs.find((r) => r.key === `${base}__${items[0].id}`)!;
    expect(req("ncm_validated")).toMatchObject({
      status: "done",
      value: "7013.37.00",
    });
    // O pedido mínimo saiu da Embalagem (dono, 17/12/2026).
    expect(req("moq_confirmed")).toBeUndefined();
    expect(req("lead_time_confirmed")).toMatchObject({
      status: "done",
      value: "30",
    });

    // O "Enviar ao Sankhya de novo" não envia a cópia.
    const sent = await inquiry.sendOrderToSankhya(admin, order.id);
    expect(sent.status).toBe("off");
    expect(writes).toEqual([]);

    // Cópia da cópia: recusada.
    await expect(
      registration.createPortalTestCopy(admin, clone.id),
    ).rejects.toThrow("portal_test_of_test");

    // O original segue pelo caminho normal: o item do book está livre.
    const lineId = (await store.list("product_lines"))[0].id;
    const real = await requestProduct.createProductFromRequest(
      admin,
      original.id,
      { name: "Produto de verdade", lineId, itemIds: [] },
    );
    expect(real.portalOnly ?? null).toBeNull();
    expect((await store.get("booking_items", item.id))!.productId).toBe(
      real.id,
    );
  });
});
