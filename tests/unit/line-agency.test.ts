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

describe("agência da família", () => {
  it("sem agência na família: nada muda", async () => {
    expect(await la.lineAgencyOf(lineId)).toBeNull();
    expect(await la.applyFamilyAgency(familyCode)).toBe(0);
  });

  it("pedidos abertos da família sem agência a recebem; os outros ficam como estão", async () => {
    const store = getStore();
    const open = await makeOrder({ lineId });
    const other = await makeOrder({ lineId, agencyId: "outra-agencia" });
    const closed = await makeOrder({ lineId, status: "CLOSED" });
    // A agência antiga da linha não vale mais: só a da família.
    await store.update("product_lines", lineId, { agencyId: "outra" });
    expect(await la.lineAgencyOf(lineId)).toBeNull();
    await store.update("product_families", familyId, { agencyId });
    expect(await la.lineAgencyOf(lineId)).toBe(agencyId);
    expect(await la.applyFamilyAgency(familyCode)).toBeGreaterThanOrEqual(1);
    expect((await store.get("orders", open.id))!.agencyId).toBe(agencyId);
    expect((await store.get("orders", other.id))!.agencyId).toBe(
      "outra-agencia",
    );
    expect((await store.get("orders", closed.id))!.agencyId).toBeNull();
  });

  it("pedido novo herda a agência da família antes da regra da única agência ativa", async () => {
    const store = getStore();
    const order = await makeOrder({ lineId, status: "ORDER_CREATED" });
    await assignDefaultPartners(order);
    expect((await store.get("orders", order.id))!.agencyId).toBe(agencyId);
  });

  it("agência inativa não vale", async () => {
    await getStore().update("parties", agencyId, { active: false });
    expect(await la.lineAgencyOf(lineId)).toBeNull();
    await getStore().update("parties", agencyId, { active: true });
  });
});
