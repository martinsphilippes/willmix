import { beforeAll, describe, expect, it } from "vitest";
import { withTempStore } from "./setup";

/*
 * Envio do pedido da consulta ao Sankhya (docs/INQUIRY_ORDER.md, respostas
 * do dono de 01/12/2026): o pedido pai e um pedido filho por entrega vão na
 * confirmação; o pedido da entrega que nasce depois no portal recebe o
 * documento que já foi incluído.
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
  it("sem credencial: o pedido fica só no portal, com o registro", async () => {
    const single = await order({});
    expect(await svc.sendOrderToSankhya(admin, single.id)).toEqual({
      status: "off",
    });
    expect((await events(single.id)).map((e) => e.status)).toEqual([
      "simulated",
    ]);
  });

  it("o pedido de uma entrega vai junto com o pai", async () => {
    const parent = await order({ purchaseRounds: rounds });
    const child = await order({ parentOrderId: parent.id, roundIndex: 1 });
    expect(await svc.sendOrderToSankhya(admin, child.id)).toEqual({
      status: "off",
    });
    // O registro é do pai: é ele que tem os dados do pedido.
    expect(await events(child.id)).toEqual([]);
    expect((await events(parent.id)).length).toBe(1);
  });

  it("a entrega incluída na confirmação passa o NUNOTA e o track ao pedido filho que nasce", async () => {
    const parent = await order({
      sankhyaCode: "1000",
      purchaseRounds: [
        { ...rounds[0], sankhyaCode: "1001", sankhyaTrackId: "T77" },
      ],
    });
    const child = await order({ parentOrderId: parent.id, roundIndex: 1 });
    await svc.sendRoundOrderToSankhya(null, child);
    expect(await getStore().get("orders", child.id)).toMatchObject({
      sankhyaCode: "1001",
      sankhyaTrackId: "T77",
      erpSyncStatus: "synced",
    });
    // Sem o documento da entrega, o filho nasce sem nota (fica o "Enviar de novo").
    const other = await order({ purchaseRounds: rounds });
    const orphan = await order({ parentOrderId: other.id, roundIndex: 1 });
    await svc.sendRoundOrderToSankhya(null, orphan);
    expect(
      (await getStore().get("orders", orphan.id))?.sankhyaCode ?? null,
    ).toBeNull();
  });

  it("com o pai e todas as entregas no Sankhya, nada vai de novo", async () => {
    const sent = await order({
      sankhyaCode: "555",
      purchaseRounds: [{ ...rounds[0], sankhyaCode: "556" }],
    });
    expect(await svc.sendOrderToSankhya(admin, sent.id)).toEqual({
      status: "done",
      nunota: "555",
    });
    expect(await events(sent.id)).toEqual([]);
  });
});
