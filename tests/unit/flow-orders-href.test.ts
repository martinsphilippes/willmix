import { describe, expect, it } from "vitest";
import { FLOW_ORDERS_HREF, usesFlowOrders } from "@/lib/flow";

/*
 * A lista de pedidos de cada login (dono, 17/12/2026): a Wellmix e o
 * fornecedor veem os pedidos em Pedido → Pedidos; a lista antiga
 * (/app/orders) fica só para quem não tem o passo, como o cliente.
 */
describe("usesFlowOrders", () => {
  it("Wellmix e fornecedor usam Pedido → Pedidos", () => {
    expect(FLOW_ORDERS_HREF).toBe("/app/flow/order/orders");
    expect(usesFlowOrders({ role: "admin" }, true)).toBe(true);
    expect(usesFlowOrders({ role: "supplier" }, false)).toBe(true);
  });
  it("cliente e parceiros sem o passo seguem na lista antiga", () => {
    expect(usesFlowOrders({ role: "customer" }, false)).toBe(false);
    expect(usesFlowOrders({ role: "broker" }, false)).toBe(false);
  });
});
