import { describe, expect, it } from "vitest";
import { withTempStore } from "./setup";

/*
 * Cliente no pedido (dono, 06/12/2026): das ações de outra empresa, só a
 * situação. O arquivo que o despachante enviou (documentos aduaneiros) não
 * abre para ele nem pelo endereço; o arquivo da ação dele abre.
 */
withTempStore();

const { getStore, DOCUMENT_EXTRA_DEFAULTS } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const { orderFromRequest } = await import("./helpers/order");
const { createRequest } = await import("@/lib/services/requests");
const { canAccessDocument } = await import("@/lib/services/documents");

describe("arquivo das ações do pedido para o cliente", () => {
  it("abre só o da ação do próprio cliente", async () => {
    const { users } = await seedDemo();
    const customer = users.find(
      (u) => u.role === "customer" && u.partyId === "cliente-joao",
    )!;
    const operator = users.find((u) => u.role === "operator")!;
    const request = await createRequest(customer, {
      customerId: "cliente-joao",
      productId: "prod-jarra",
      productName: "Jarra de vidro 1,5 L",
      description: "Jarra",
      quantity: 100,
      unit: "un",
    });
    const order = await orderFromRequest(operator, request);
    const store = getStore();
    const reqs = await store.list("requirements", {
      filter: { orderId: order.id },
    });
    const broker = reqs.find((r) => r.key === "customs_docs")!;
    const mine = reqs.find((r) => r.key === "receipt_confirmed")!;
    const docFor = (requirementId: string) =>
      store.create("documents", {
        ...DOCUMENT_EXTRA_DEFAULTS,
        orderId: order.id,
        requestId: null,
        requirementId,
        type: "photo",
        name: "x.png",
        mime: "image/png",
        size: 1,
        storageKey: "x",
        version: 1,
        previousDocumentId: null,
        uploadedByUserId: operator.id,
        visibility: "all",
      });
    expect(await canAccessDocument(customer, await docFor(broker.id))).toBe(
      false,
    );
    expect(await canAccessDocument(customer, await docFor(mine.id))).toBe(
      true,
    );
    expect(await canAccessDocument(operator, await docFor(broker.id))).toBe(
      true,
    );
  });
});
