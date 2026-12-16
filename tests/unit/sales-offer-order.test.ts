import { beforeAll, describe, expect, it } from "vitest";
import { withTempStore } from "./setup";

/*
 * Vendas, segunda rodada das decisões do dono (08/12/2026; docs/FLOW_MENU.md,
 * "Decisões do dono sobre os passos parados"): a oferta do produto ligada ao
 * pedido e ao produto (`sales_offers.orderId`) conta o "faltam N" de cada
 * pedido em Vendas → Ofertas (a antiga, sem pedido, vale para o produto em
 * todos), a Venda conta as ordens de venda a agendar e o agendamento não
 * troca o preço que já está na ordem.
 */
withTempStore();

const { getStore } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const so = await import("@/lib/services/sales-orders");
const { salesPendingByOrder } = await import("@/lib/services/flow-closed");
type User = import("@/lib/db").User;

let admin: User;
let customerId: string;
const AT = "2026-12-01T12:00:00.000Z";

beforeAll(async () => {
  const { users } = await seedDemo();
  admin = users.find((u) => u.email === "admin@wellmix.com")!;
  customerId = users.find((u) => u.email === "joao@lojista.com")!.partyId!;
});

/** Um pedido com um produto de venda ativada (foto real aprovada). */
async function orderWithApproved(number: number, productId: string) {
  const store = getStore();
  const order = await store.create("orders", {
    number,
    status: "INSPECTION",
    flow: "supplier_request",
    supplierId: "s-offer",
    customerId,
    held: false,
  } as never);
  const item = await store.create("order_items", {
    orderId: order.id,
    productId,
    name: `Produto ${productId}`,
    quantity: 10,
    unit: "UN",
  } as never);
  await store.create("real_media", {
    orderId: order.id,
    orderItemId: item.id,
    productId,
    status: "approved",
    decidedAt: AT,
  } as never);
  return order;
}

const offer = (productId: string, orderId: string | null) =>
  getStore().create("sales_offers", {
    kind: "product",
    orderId,
    productId,
    offeredTo: "Loja Exemplo",
    customerId: null,
    note: null,
    offeredByUserId: admin.id,
    offeredAt: new Date().toISOString(),
  });

describe("Ofertas pelo pedido", () => {
  it("a pendência é do produto: oferecido em qualquer pedido, sai de todos (dono, 09/12/2026)", async () => {
    const a = await orderWithApproved(990001, "prod-panela");
    const b = await orderWithApproved(990002, "prod-panela");
    const c = await orderWithApproved(990003, "prod-jarra");
    const d = await orderWithApproved(990004, "prod-jarra");
    let pending = await salesPendingByOrder();
    for (const o of [a, b, c, d])
      expect(pending.get(o.id)?.offers?.count).toBe(1);
    // Oferecido no pedido A: o produto está oferecido, sai de A e de B.
    const linked = await offer("prod-panela", a.id);
    // Oferta antiga, sem pedido: vale para o produto em C e D.
    await offer("prod-jarra", null);
    pending = await salesPendingByOrder();
    for (const o of [a, b, c, d])
      expect(pending.get(o.id)?.offers).toBeUndefined();
    // A oferta segue ligada ao pedido em que foi gravada.
    expect(linked.orderId).toBe(a.id);
  });
});

describe("Venda: ordens de venda a agendar", () => {
  it("conta as ordens de venda e o agendamento mantém o preço que já existe", async () => {
    const order = await orderWithApproved(990010, "prod-copo-venda");
    const draft = async (
      lines: { productId: string; price: number | null }[],
    ) => {
      const x = await so.openSalesOrder(admin, customerId);
      await so.updateSalesOrder(admin, x.id, {
        lines: lines.map((l) => ({
          productId: l.productId,
          quantity: 5,
          unitPrice: l.price,
        })),
        paymentConditionId: null,
        currency: "BRL",
        deliveryDate: null,
        deliveryWindow: null,
        note: null,
        purchaseOrderId: order.id,
      });
      return x;
    };
    const first = await draft([
      { productId: "prod-panela", price: 25 },
      { productId: "prod-jarra", price: null },
    ]);
    await draft([{ productId: "prod-panela", price: 20 }]);
    const pending = await salesPendingByOrder();
    // Duas ordens de venda, com dois produtos: a contagem é das ordens.
    expect(pending.get(order.id)?.sale?.count).toBe(2);
    expect(pending.get(order.id)?.sale?.products).toHaveLength(2);
    // O preço digitado para quem já tem preço não vale; o que falta, sim.
    await so.scheduleSalesOrderDelivery(admin, first.id, {
      deliveryDate: "2099-02-10",
      deliveryWindow: null,
      prices: { "prod-panela": 99, "prod-jarra": 31 },
    });
    const done = (await getStore().get("sales_orders", first.id))!;
    expect(done.status).toBe("confirmed");
    expect(done.lines.map((l) => [l.productId, l.unitPrice])).toEqual([
      ["prod-panela", 25],
      ["prod-jarra", 31],
    ]);
    expect((await salesPendingByOrder()).get(order.id)?.sale?.count).toBe(1);
  });
});
