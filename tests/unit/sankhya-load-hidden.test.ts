import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { withTempStore } from "./setup";

/*
 * Pedidos do Sankhya fora do portal (dono, 15/12/2026;
 * docs/SANKHYA_INTEGRACAO.md, seção 9.7): o Sankhya deixou de marcar a etapa
 * pela TOP e ainda não há de-para da situação nova. Os pedidos da carga
 * (`snk-…`) e o que pende deles (resumo, marcos, itens, containers) somem das
 * leituras, sem apagar nada; a carga dos pedidos não roda. Desde 24/12/2026
 * (dono) somem também pelo endereço: a leitura por id responde "não existe",
 * e com ela a tela, o arquivo e as ações do pedido.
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
  await store.create("order_items", {
    id: "snk-t999-1-1",
    orderId: "snk-t999",
    name: "Produto do Sankhya",
    quantity: 1,
  } as never);
  await store.create("order_summaries", {
    id: "snk-t999",
    orderId: "snk-t999",
    status: "IN_PRODUCTION",
    version: 1,
    facts: {},
    computedAt: "2026-12-01T00:00:00.000Z",
  } as never);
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
    expect((await store.list("orders")).map((o) => o.id)).toContain("snk-t999");
  });

  it("também não abrem pelo endereço: por id, pelos itens e na contagem", async () => {
    const store = getStore();
    expect(await store.get("orders", "snk-t999")).toBeNull();
    expect(await store.get("containers", "snk-35-1")).toBeNull();
    expect(await store.get("order_items", "snk-t999-1-1")).toBeNull();
    expect(
      await store.list("orders", {
        filter: { id: [portalOrderId, "snk-t999"] },
      }),
    ).toHaveLength(1);
    expect(
      await store.list("order_items", { filter: { orderId: "snk-t999" } }),
    ).toEqual([]);
    expect(await store.count!("orders", { status: "IN_PRODUCTION" })).toBe(1);

    process.env.SANKHYA_LOAD_ORDERS = "on";
    expect(await store.get("orders", "snk-t999")).toBeTruthy();
    expect(await store.count!("orders", { status: "IN_PRODUCTION" })).toBe(2);
  });

  it("o arquivo e a tela do pedido oculto não abrem para o parceiro dele", async () => {
    const { users } = await seedDemo();
    const supplier = users.find((u) => u.role === "supplier" && u.partyId)!;
    const { canAccessDocument } = await import("@/lib/services/documents");
    const doc = await getStore().create("documents", {
      orderId: "snk-t999",
      type: "other",
      fileName: "a.pdf",
      mime: "application/pdf",
      size: 1,
      storageKey: "k",
      uploadedByUserId: admin.id,
    } as never);
    expect(await canAccessDocument(supplier, doc)).toBe(false);
  });

  it("a carga e a limpeza seguem vendo tudo", async () => {
    expect(
      (await getStore().list("orders", { includeSankhyaLoad: true })).map(
        (o) => o.id,
      ),
    ).toContain("snk-t999");
  });

  it("esconder não apaga: o resumo do pedido oculto fica no banco", async () => {
    const summary = await import("@/lib/services/order-summary");
    await summary.recomputeOrderSummaries(["snk-t999", portalOrderId]);
    await summary.rebuildOrderSummaries();
    const ids = (
      await getStore().list("order_summaries", { includeSankhyaLoad: true })
    ).map((r) => r.id);
    expect(ids).toContain("snk-t999");
    expect(ids).toContain(portalOrderId);
  });

  it("a carga dos pedidos não roda e diz por quê", async () => {
    const progress = await load.runOrdersLoadStep(admin, { restart: true });
    expect(progress.phase).toBe("done");
    expect(progress.created).toBe(0);
    expect(progress.skipped[0].reason).toBe(load.LOAD_PAUSED_REASON);
  });
});
