import { beforeAll, describe, expect, it } from "vitest";
import { withTempStore } from "./setup";

/*
 * Agência de arte (dono, 13/11/2026; pela família desde 03/12/2026, "Regras
 * pela Família"): o pedido herda a agência da família do grupo; ao salvar a
 * agência na família, os pedidos abertos dos grupos dela sem agência a
 * recebem.
 */
withTempStore();

const { getStore } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const la = await import("@/lib/services/line-agency");
const { assignDefaultPartners } = await import("@/lib/services/requests");

let lineId: string;
let familyId: string;
let familyCode: string;
let agencyId: string;

/** Pedido mínimo da linha (o memory store aceita as colunas que faltam). */
const makeOrder = (over: Record<string, unknown>) =>
  getStore().create("orders", {
    number: Math.floor(Math.random() * 1e6),
    requestId: "req-x",
    customerId: "cliente-joao",
    supplierId: "fornecedor-a",
    status: "PACKAGING",
    currentStageId: null,
    agencyId: null,
    brokerId: null,
    ocpId: null,
    ...over,
  } as never);

beforeAll(async () => {
  await seedDemo();
  const store = getStore();
  const line = (await store.get("product_lines", "linha-utilidades"))!;
  lineId = line.id;
  familyCode = line.familyCode!;
  familyId = (
    await store.list("product_families", { filter: { code: familyCode } })
  )[0].id;
  const agency = await store.create("parties", {
    type: "agency",
    name: "Agência da Linha",
    active: true,
  } as never);
  agencyId = agency.id;
});

/*
 * Bolsão das agências (dono, 18/12/2026; docs/AGENCY_POOL.md): a Wellmix
 * não vincula mais a agência ao pedido, nem pela família nem pela única
 * agência ativa. O pedido nasce sem agência e fica no bolsão.
 */
describe("agência da família: não é mais aplicada aos pedidos", () => {
  it("a agência gravada na família não vai para o pedido aberto nem para o novo", async () => {
    const store = getStore();
    const open = await makeOrder({ lineId });
    await store.update("product_families", familyId, { agencyId });
    expect(await la.lineAgencyOf(lineId)).toBeNull();
    expect(await la.applyFamilyAgency(familyCode)).toBe(0);
    expect((await store.get("orders", open.id))!.agencyId).toBeNull();
    const fresh = await makeOrder({ lineId, status: "ORDER_CREATED" });
    await assignDefaultPartners(fresh);
    expect((await store.get("orders", fresh.id))!.agencyId).toBeNull();
  });

  it("os outros parceiros únicos seguem designados sozinhos", async () => {
    const store = getStore();
    const order = await makeOrder({ lineId, status: "ORDER_CREATED" });
    await assignDefaultPartners(order);
    const brokers = await store.list("parties", {
      filter: { type: "broker", active: true },
    });
    if (brokers.length === 1)
      expect((await store.get("orders", order.id))!.brokerId).toBe(
        brokers[0].id,
      );
  });
});
