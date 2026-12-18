import { beforeAll, describe, expect, it } from "vitest";
import { withTempStore } from "./setup";

/*
 * Venda ao cliente e Pagamento do cliente só no pedido que vem de uma venda
 * (dono, 17/12/2026; docs/FLOW_MENU.md, "Pedidos: pai e filhos, e a página
 * do pedido"): o pedido da Consulta tem a solicitação interna
 * (`supplier_request`, cliente = Wellmix); a venda está nas encomendas
 * (`demandIds`) do pedido ou dos itens da Consulta.
 */
withTempStore();

const { getStore } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const { REQUEST_EXTRA_DEFAULTS } = await import("@/lib/db/schema");
const { orderFromRequest } = await import("./helpers/order");
const { orderFromSale } = await import("@/lib/services/order-origin");
const { STOCK_PARTY_ID, ensureStockParty } =
  await import("@/lib/services/stock-party");
type User = import("@/lib/db").User;
type Request = import("@/lib/db").Request;

let admin: User;

beforeAll(async () => {
  const { users } = await seedDemo();
  admin = users.find((u) => u.email === "admin@wellmix.com")!;
  await ensureStockParty(admin);
});

async function request(
  origin: Request["origin"],
  customerId = "cliente-joao",
): Promise<Request> {
  return getStore().create("requests", {
    ...REQUEST_EXTRA_DEFAULTS,
    customerId,
    createdByUserId: admin.id,
    productId: null,
    productName: "Produto de teste",
    description: "teste",
    specification: null,
    quantity: 100,
    unit: "pcs",
    deadline: null,
    status: "ORDERED",
    orderId: null,
    sellPrice: null,
    sellCurrency: null,
    downPaymentAmount: null,
    notes: null,
    origin,
  });
}

/** Pedido da Consulta: solicitação interna e as encomendas de origem. */
async function consultaOrder(demands: Request[]) {
  const order = await orderFromRequest(
    admin,
    await request("supplier_request"),
  );
  return getStore().update("orders", order.id, {
    demandIds: demands.map((d) => d.id),
  });
}

describe("pedido que vem de venda", () => {
  it("pedido direto da venda do cliente: sim", async () => {
    const order = await orderFromRequest(admin, await request("manual"));
    expect(await orderFromSale(order)).toBe(true);
  });

  it("pedido do book pela Consulta, sem encomenda: não", async () => {
    expect(await orderFromSale(await consultaOrder([]))).toBe(false);
  });

  it("pedido da Consulta com encomenda de cliente (TS/Venda): sim", async () => {
    const order = await consultaOrder([await request("manual")]);
    expect(await orderFromSale(order)).toBe(true);
  });

  it("reposição e compra para estoque: não", async () => {
    const replenishment = await consultaOrder([await request("replenishment")]);
    expect(await orderFromSale(replenishment)).toBe(false);
    const stock = await consultaOrder([
      await request("manual", STOCK_PARTY_ID),
    ]);
    expect(await orderFromSale(stock)).toBe(false);
  });

  it("o filho da programação segue o pai", async () => {
    const store = getStore();
    const parent = await consultaOrder([await request("cart")]);
    const child = await orderFromRequest(
      admin,
      await request("supplier_request"),
    );
    const linked = await store.update("orders", child.id, {
      parentOrderId: parent.id,
      roundIndex: 1,
    });
    expect(await orderFromSale(linked)).toBe(true);
    const bookParent = await consultaOrder([]);
    const bookChild = await store.update("orders", child.id, {
      parentOrderId: bookParent.id,
    });
    expect(await orderFromSale(bookChild)).toBe(false);
  });
});
