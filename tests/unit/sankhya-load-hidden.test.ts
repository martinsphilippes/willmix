import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { withTempStore } from "./setup";

/*
 * Pedidos do Sankhya fora do portal (dono, 15/12/2026;
 * docs/SANKHYA_INTEGRACAO.md, seção 9.7): o Sankhya deixou de marcar a etapa
 * pela TOP e ainda não há de-para da situação nova. Os pedidos da carga
 * (`snk-…`) e o que pende deles (resumo, marcos, itens, containers) somem das
 * listas gerais, sem apagar nada; a leitura do próprio pedido continua; a
 * carga dos pedidos não roda.
 */
withTempStore();

const { getStore } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const load = await import("@/lib/services/sankhya-orders-load");
type User = import("@/lib/db").User;

let admin: User;
let portalOrderId: string;

beforeAll(async () => {
  const { users } = await seedDemo();
  admin = users.find((u) => u.email === "admin@wellmix.com")!;
  const store = getStore();
  const base = { status: "IN_PRODUCTION", customerId: "c", supplierId: "s" };
  portalOrderId = (
    await store.create("orders", { ...base, number: 1 } as never)
  ).id;
  await store.create("orders", {
    ...base,
    id: "snk-t999",
    number: 999999,
  } as never);
  await store.create("containers", { id: "snk-35-1", code: "X" } as never);
});

afterEach(() => {
  delete process.env.SANKHYA_LOAD_ORDERS;
});

describe("pedidos da carga do Sankhya ocultos", () => {
  it("somem das listas gerais e voltam com a variável ligada", async () => {
    const store = getStore();
    const ids = (await store.list("orders")).map((o) => o.id);
    expect(ids).toContain(portalOrderId);
    expect(ids).not.toContain("snk-t999");
    const cols = await store.listColumns!("orders", ["status"]);
    expect(cols.map((o) => o.id)).not.toContain("snk-t999");
    expect(cols.every((o) => !("orderId" in o))).toBe(true);
    expect((await store.list("containers")).map((c) => c.id)).not.toContain(
      "snk-35-1",
    );

    process.env.SANKHYA_LOAD_ORDERS = "on";
    expect((await store.list("orders")).map((o) => o.id)).toContain(
      "snk-t999",
    );
  });

  it("a leitura do próprio pedido e a opção da carga continuam vendo", async () => {
    const store = getStore();
    expect(await store.get("orders", "snk-t999")).toBeTruthy();
    expect(
      (await store.list("orders", { filter: { id: ["snk-t999"] } })).length,
    ).toBe(1);
    expect(
      (await store.list("orders", { includeSankhyaLoad: true })).map(
        (o) => o.id,
      ),
    ).toContain("snk-t999");
  });

  it("a carga dos pedidos não roda e diz por quê", async () => {
    const progress = await load.runOrdersLoadStep(admin, { restart: true });
    expect(progress.phase).toBe("done");
    expect(progress.created).toBe(0);
    expect(progress.skipped[0].reason).toBe(load.LOAD_PAUSED_REASON);
  });
});
