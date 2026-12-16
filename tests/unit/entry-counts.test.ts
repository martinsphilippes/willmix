import { beforeAll, describe, expect, it } from "vitest";
import { withTempStore } from "./setup";

/*
 * Balões da Entrada (dono, 11/12/2026; docs/FLOW_MENU.md): Reposição e
 * Encomendas contam as solicitações (o lote) Solicitadas e sem estratégia.
 */
withTempStore();

const { getStore } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const { entryWaitingCounts } = await import("@/lib/services/entry-counts");
type User = import("@/lib/db").User;

let admin: User;

beforeAll(async () => {
  const { users } = await seedDemo();
  admin = users.find((u) => u.email === "admin@wellmix.com")!;
  const store = getStore();
  const base = {
    productName: "X",
    quantity: 1,
    unit: "UN",
    status: "REQUESTED",
  };
  // Uma reposição com 3 produtos (um lote) e outra com um só.
  for (const n of [1, 2, 3])
    await store.create("requests", {
      ...base,
      id: `rep-a-${n}`,
      groupId: "rep-a",
      origin: "replenishment",
      customerId: "wellmix-estoque",
    } as never);
  await store.create("requests", {
    ...base,
    id: "rep-b",
    origin: "replenishment",
    customerId: "wellmix-estoque",
  } as never);
  // Já numa estratégia: não conta.
  await store.create("requests", {
    ...base,
    id: "rep-c",
    origin: "replenishment",
    customerId: "wellmix-estoque",
    purchaseDecisionId: "dec-1",
  } as never);
  // Encomenda de cliente e uma compra para o estoque (fora de Encomendas).
  await store.create("requests", {
    ...base,
    id: "enc-a",
    origin: "manual",
    customerId: "cliente-1",
  } as never);
  await store.create("requests", {
    ...base,
    id: "enc-stock",
    origin: "manual",
    customerId: "wellmix-estoque",
  } as never);
});

describe("balões da Entrada", () => {
  it("conta por solicitação, sem as que já estão numa estratégia", async () => {
    const before = await entryWaitingCounts(admin);
    expect(before.replenishment).toBeGreaterThanOrEqual(2);
    const store = getStore();
    await store.update("requests", "rep-b", {
      purchaseDecisionId: "dec-2",
    } as never);
    const after = await entryWaitingCounts(admin);
    expect(before.replenishment - after.replenishment).toBe(1);
    expect(after.demands).toBeGreaterThanOrEqual(1);
  });

  it("quem é de fora não tem esses balões", async () => {
    const supplier = (await getStore().list("users")).find(
      (u) => u.role === "supplier",
    )!;
    expect(await entryWaitingCounts(supplier)).toEqual({
      replenishment: 0,
      demands: 0,
    });
  });
});
