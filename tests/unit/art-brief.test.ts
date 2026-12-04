import { beforeAll, describe, expect, it } from "vitest";
import { withTempStore } from "./setup";

/*
 * Briefing da arte (dono, 04/12/2026, card H05; docs/ARTWORK.md, "Briefing
 * da arte"): a Wellmix escreve o pedido à agência; a agência do pedido lê,
 * com os dados de cada produto; o fornecedor e as outras agências não abrem.
 */
withTempStore();

const { getStore } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const svc = await import("@/lib/services/art-brief");
const { PARTY_EXTRA_DEFAULTS } = await import("@/lib/db/schema");
type User = import("@/lib/db").User;
type Order = import("@/lib/db").Order;

let admin: User;
let operator: User;
let supplier: User;
let agency: User;
let otherAgency: User;
let order: Order;

beforeAll(async () => {
  const { users } = await seedDemo();
  admin = users.find((u) => u.email === "admin@wellmix.com")!;
  operator = users.find((u) => u.email === "operador@wellmix.com")!;
  supplier = users.find((u) => u.email === "supplier.a@china.com")!;
  agency = users.find((u) => u.email === "agencia@design.com")!;
  const store = getStore();
  const other = await store.create("parties", {
    ...PARTY_EXTRA_DEFAULTS,
    type: "agency",
    name: "Outra agência",
    country: "BR",
    email: null,
    phone: null,
    taxId: null,
    notes: null,
    active: true,
  });
  otherAgency = await store.create("users", {
    ...agency,
    id: undefined,
    email: "outra@agencia.com",
    name: "Outra",
    partyId: other.id,
  } as never);
  const product = (await store.list("products"))[0];
  await store.update("products", product.id, {
    widthCm: 10,
    lengthCm: 20,
    heightCm: 5,
    pantone: "186 C",
    ean: "7890000000001",
  });
  order = await store.create("orders", {
    number: 9101,
    requestId: "sem-solicitacao",
    customerId: null,
    supplierId: supplier.partyId,
    lineId: product.lineId,
    status: "PREPARATION",
    currentStageId: null,
    fobTotal: 0,
    fobCurrency: "USD",
    sellPrice: null,
    sellCurrency: "BRL",
    erpSyncStatus: "pending",
    erpNumber: null,
    agencyId: agency.partyId,
    brokerId: null,
    shippingLineId: null,
    carrierId: null,
    closedAt: null,
    notes: null,
    operationMode: null,
    requestedByUserId: null,
  } as never);
  await store.create("order_items", {
    orderId: order.id,
    productId: product.id,
    name: "Jarra",
    quantity: 100,
    unit: "un",
    unitPrice: 1,
  });
});

describe("briefing da arte", () => {
  it("a Wellmix grava; a agência do pedido lê com os dados do produto", async () => {
    await svc.saveArtBrief(
      admin,
      order.id,
      "  Logo no topo, texto em PT e EN.  ",
    );
    const fresh = (await getStore().get("orders", order.id))!;
    expect(fresh.artBrief?.text).toBe("Logo no topo, texto em PT e EN.");
    const view = (await svc.artBriefView(agency, fresh))!;
    expect(view.text).toBe("Logo no topo, texto em PT e EN.");
    expect(view.canEdit).toBe(false);
    expect(view.products).toHaveLength(1);
    expect(view.products[0].pieceCm).toEqual([20, 10, 5]);
    expect(view.products[0].pantones).toEqual(["186 C"]);
    expect(view.products[0].ean).toBe("7890000000001");
    expect((await svc.artBriefView(operator, fresh))!.canEdit).toBe(true);
  });

  it("o fornecedor e outra agência não abrem; quem é de fora não grava", async () => {
    const fresh = (await getStore().get("orders", order.id))!;
    expect(await svc.artBriefView(supplier, fresh)).toBeNull();
    expect(await svc.artBriefView(otherAgency, fresh)).toBeNull();
    await expect(svc.saveArtBrief(agency, order.id, "x")).rejects.toThrow();
    await expect(svc.saveArtBrief(supplier, order.id, "x")).rejects.toThrow();
  });

  it("texto vazio apaga o briefing", async () => {
    await svc.saveArtBrief(admin, order.id, "   ");
    expect((await getStore().get("orders", order.id))!.artBrief).toBeNull();
  });
});
