import { beforeAll, describe, expect, it } from "vitest";
import { withTempStore } from "./setup";

/*
 * Material do trabalho no pedido no passo e a lista de pedidos dos parceiros
 * (dono, 23/12/2026; docs/FLOW_MENU.md).
 */

withTempStore();

const { getStore } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const { stepMaterial } = await import("@/lib/services/step-material");
type Order = import("@/lib/db").Order;
type User = import("@/lib/db").User;

let order: Order;
let itemId: string;
const as = (email: string) =>
  getStore()
    .list("users", { filter: { email } })
    .then(([u]) => u as User);

const file = (name: string) =>
  getStore().create("documents", {
    orderId: order.id,
    requestId: null,
    requirementId: null,
    productId: null,
    type: "attachment",
    name,
    mime: "application/pdf",
    size: 3,
    storageKey: `k-${name}`,
    version: 1,
    previousDocumentId: null,
    uploadedByUserId: "alguem",
    visibility: "supplier",
  } as never);

beforeAll(async () => {
  await seedDemo();
  const store = getStore();
  const party = async (email: string) => (await as(email)).partyId;
  order = await store.create("orders", {
    number: 900,
    requestId: "req-x",
    customerId: "cliente-joao",
    supplierId: await party("supplier.a@china.com"),
    brokerId: await party("despachante@comex.com"),
    comexId: await party("comex@assessoria.com"),
    shippingLineId: await party("armador@maritima.com"),
    status: "SHIPPING",
    flow: "supplier_request",
  } as never);
  await store.update("products", "prod-panela", {
    masterBoxQty: 10,
    cbm: null,
    boxLengthCm: 50,
    boxWidthCm: 40,
    boxHeightCm: 50,
    netWeightKg: 0.5,
    grossWeightKg: 0.6,
    ncm: "7323.93.00",
  } as never);
  itemId = (
    await store.create("order_items", {
      orderId: order.id,
      productId: "prod-panela",
      name: "Panela",
      quantity: 95,
      unitPrice: 1.25,
    } as never)
  ).id;
});

describe("material do trabalho no passo", () => {
  it("sem packing list, a carga é a conta do cadastro, sem preço", async () => {
    const m = await stepMaterial(await as("comex@assessoria.com"), order);
    expect(m.fromPackingList).toBe(false);
    expect(m.lines).toMatchObject([
      { pieces: 95, cartons: 10, cbm: 1, netKg: 47.5, grossKg: 57 },
    ]);
    expect(JSON.stringify(m)).not.toContain("1.25");
    expect(m.shippingDocsHref).toBeNull();
  });

  it("com os documentos, vale o packing list; a invoice só para quem vê o preço", async () => {
    const store = getStore();
    for (const kind of ["packing_list", "invoice"] as const)
      await store.create("shipping_docs", {
        orderId: order.id,
        kind,
        status: "accepted",
        documentId: (await file(`${kind}.pdf`)).id,
        submittedAt: "2026-12-20T12:00:00.000Z",
        lines: [
          {
            itemId,
            name: "Panela",
            cartons: 11,
            pieces: 96,
            netKg: 48,
            grossKg: 60,
          },
        ],
      } as never);
    const keys = async (email: string) =>
      (await stepMaterial(await as(email), order)).files.map((f) => f.key);
    const m = await stepMaterial(await as("armador@maritima.com"), order);
    expect(m.fromPackingList).toBe(true);
    expect(m.lines).toMatchObject([{ pieces: 96, cartons: 11, netKg: 48 }]);
    expect(m.shippingDocsHref).toBe(`/app/orders/${order.id}/shipping-docs`);
    expect(await keys("comex@assessoria.com")).toEqual(["packing_list"]);
    expect(await keys("despachante@comex.com")).toEqual([
      "packing_list",
      "invoice",
    ]);
  });

  it("o BL a fazer da companhia marítima está no passo dela", async () => {
    const { flowPartnerAllFor } = await import("@/lib/services/flow");
    const { stepId, partnerStepsOf } = await import("@/lib/flow");
    const user = await as("armador@maritima.com");
    expect(partnerStepsOf(user.role).map(stepId)).toContain(
      "production/cargo-docs",
    );
    const all = await flowPartnerAllFor(user);
    expect(all.get("production/cargo-docs")?.map((e) => e.order.id)).toEqual([
      order.id,
    ]);
  });
});

describe("lista de pedidos dos parceiros", () => {
  it("é a aba do passo; cliente e jurídico seguem com a tela", async () => {
    const { ordersTabStep, stepId } = await import("@/lib/flow");
    const at = (role: string) => {
      const s = ordersTabStep(role);
      return s && stepId(s);
    };
    expect(at("broker")).toBe("production/cargo-docs");
    expect(at("logistics")).not.toBe("production/booking");
    for (const role of ["customer", "legal", "supplier", "agency"])
      expect(at(role)).toBeNull();
  });
});
