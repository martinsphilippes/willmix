import { beforeAll, describe, expect, it } from "vitest";
import { withTempStore } from "./setup";

/*
 * Envio do pedido da consulta ao Sankhya (docs/INQUIRY_ORDER.md, respostas
 * do dono de 29/11/2026): o pedido pai de uma programação não é um documento
 * do Sankhya; cada entrega é um pedido próprio, que vai quando nasce.
 */
withTempStore();
const { getStore, ORDER_EXTRA_DEFAULTS } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const svc = await import("@/lib/services/inquiry-order");
type User = import("@/lib/db").User;
type Order = import("@/lib/db").Order;

let admin: User;
let customerId: string;
let supplierId: string;

beforeAll(async () => {
  const { users } = await seedDemo();
  admin = users.find((u) => u.email === "admin@wellmix.com")!;
  const parties = await getStore().list("parties");
  customerId = parties.find((p) => p.type === "customer")!.id;
  supplierId = parties.find((p) => p.type === "supplier")!.id;
});

let n = 9000;
/** Pedido de compra mínimo (os campos do pedido de uma entrega). */
const order = (over: Partial<Order>) =>
  getStore().create("orders", {
    ...ORDER_EXTRA_DEFAULTS,
    number: n++,
    requestId: null,
    customerId,
    supplierId,
    lineId: null,
    status: "ORDER_CREATED",
    currentStageId: null,
    fobTotal: 100,
    fobCurrency: "USD",
    sellPrice: null,
    sellCurrency: null,
    erpSyncStatus: "pending",
    erpNumber: null,
    agencyId: null,
    brokerId: null,
    shippingLineId: null,
    carrierId: null,
    closedAt: null,
    notes: null,
    ownerUserId: admin.id,
    flow: "supplier_request",
    ...over,
  });

const events = (orderId: string) =>
  getStore().list("process_events", {
    filter: { orderId, event: svc.INQUIRY_ORDER_EVENT },
  });

const rounds = [
  {
    index: 1,
    expectedAt: "2027-01-10",
    items: [{ productId: "p1", quantity: 100 }],
    orderId: null,
    createdAt: null,
  },
];

describe("envio do pedido da consulta ao Sankhya", () => {
  it("pedido sem programação e sem credencial: fica só no portal, com o registro", async () => {
    const single = await order({});
    expect(await svc.sendOrderToSankhya(admin, single.id)).toEqual({
      status: "off",
    });
    expect((await events(single.id)).map((e) => e.status)).toEqual([
      "simulated",
    ]);
  });

  it("pedido pai não vai: fica marcado, e a entrega dele vai quando nasce", async () => {
    const parent = await order({ purchaseRounds: rounds });
    expect(await svc.sendOrderToSankhya(admin, parent.id)).toEqual({
      status: "rounds",
    });
    expect((await events(parent.id)).map((e) => e.status)).toEqual(["skipped"]);
    const child = await order({ parentOrderId: parent.id, roundIndex: 1 });
    await svc.sendRoundOrderToSankhya(null, child);
    // Sem credencial no teste: o envio da entrega fica registrado como
    // "só no portal"; com a execução ligada, é a inclusão da nota.
    expect((await events(child.id)).map((e) => e.status)).toEqual([
      "simulated",
    ]);
  });

  it("entrega de um pai que não veio da conferência: nada é enviado", async () => {
    const parent = await order({ purchaseRounds: rounds });
    const child = await order({ parentOrderId: parent.id, roundIndex: 1 });
    await svc.sendRoundOrderToSankhya(null, child);
    expect(await events(child.id)).toEqual([]);
  });

  it("com o NUNOTA gravado, nada vai de novo", async () => {
    const sent = await order({ sankhyaCode: "555" });
    expect(await svc.sendOrderToSankhya(admin, sent.id)).toEqual({
      status: "done",
      nunota: "555",
    });
    expect(await events(sent.id)).toEqual([]);
  });
});
