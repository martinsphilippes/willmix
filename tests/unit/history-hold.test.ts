import { beforeAll, describe, expect, it } from "vitest";
import { withTempStore } from "./setup";

/*
 * Histórico do Sankhya em espera até o go-live (docs/SANKHYA.md): etapas e
 * pendências com `held` saem das listas gerais (Pendências, lembretes), mas
 * a leitura do próprio pedido continua vendo tudo.
 */
withTempStore();

const { getStore } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const { orderFromRequest } = await import("./helpers/order");
const r = await import("@/lib/services/requests");
const { runReminders } = await import("@/lib/services/reminders");
const { hidesHeld } = await import("@/lib/db/store");
const { pendingTasksFor } = await import("@/lib/services/tasks");
const goLive = await import("@/lib/services/go-live");
type User = import("@/lib/db").User;

let admin: User;
let joao: User;

beforeAll(async () => {
  const { users } = await seedDemo();
  admin = users.find((u) => u.email === "admin@wellmix.com")!;
  joao = users.find((u) => u.email === "joao@lojista.com")!;
});

async function heldOrder() {
  const request = await r.createRequest(joao, {
    customerId: "cliente-joao",
    productId: null,
    productName: "Histórico",
    description: "Pedido do histórico",
    specification: null,
    quantity: 10,
    unit: "un",
    deadline: null,
    notes: null,
  });
  const order = await orderFromRequest(admin, request);
  const store = getStore();
  // Fase 5g: sem etapas; os marcos do pedido em espera ficam marcados como
  // ele (a carga do Sankhya grava assim), um deles vencido.
  const stages = await store.list("order_milestones", {
    filter: { orderId: order.id },
  });
  const reqs = await store.list("requirements", {
    filter: { orderId: order.id },
  });
  const overdue = new Date(Date.now() - 3 * 86_400_000).toISOString();
  for (const s of stages)
    await store.update("order_milestones", s.id, {
      held: true,
      ...(s.status === "active"
        ? { dueAt: overdue, reminderSentAt: null }
        : {}),
    });
  for (const q of reqs)
    await store.update("requirements", q.id, { held: true });
  await store.update("orders", order.id, { held: true });
  return { order, stages, reqs };
}

describe("histórico em espera", () => {
  it("só as listas gerais escondem; pedido, etapa e id veem tudo", () => {
    expect(hidesHeld("requirements", { filter: { status: "pending" } })).toBe(
      true,
    );
    expect(hidesHeld("stages", {})).toBe(true);
    for (const filter of [
      { orderId: "o" },
      { stageId: "s" },
      { id: ["x"] },
      { held: true },
    ])
      expect(hidesHeld("requirements", { filter })).toBe(false);
    expect(hidesHeld("payments", {})).toBe(false);
  });

  it("some das listas gerais e não gera lembrete; o pedido continua inteiro", async () => {
    const { order, stages, reqs } = await heldOrder();
    const store = getStore();
    const active = await store.list("order_milestones", {
      filter: { status: ["active", "blocked"] },
    });
    expect(active.some((s) => s.orderId === order.id)).toBe(false);
    const pending = await store.list("requirements", {
      filter: { status: ["pending", "rejected"] },
    });
    expect(pending.some((q) => q.orderId === order.id)).toBe(false);
    // O pedido, por ele mesmo, segue igual.
    expect(
      await store.list("order_milestones", { filter: { orderId: order.id } }),
    ).toHaveLength(stages.length);
    expect(
      await store.list("requirements", { filter: { orderId: order.id } }),
    ).toHaveLength(reqs.length);
    const before = await store.list("notifications", {});
    await runReminders();
    const after = await store.list("notifications", {});
    expect(
      after
        .filter((n) => !before.some((b) => b.id === n.id))
        .some((n) => n.link === `/app/orders/${order.id}`),
    ).toBe(false);
  });
});

describe("go-live", () => {
  it("com os pedidos da carga ocultos, nada sai da espera", async () => {
    delete process.env.SANKHYA_LOAD_ORDERS;
    expect(goLive.historyReleaseLocked()).toBe(true);
    await expect(
      goLive.releaseHistoryStep({ budgetMs: 10_000, userId: admin.id }),
    ).rejects.toThrow("history_hidden");
  });

  it("solta só o histórico do Sankhya; a entrega em espera continua esperando", async () => {
    process.env.SANKHYA_LOAD_ORDERS = "on";
    try {
      // Pedido do portal em espera (a entrega que espera o dia dela).
      const { order } = await heldOrder();
      const mine = async () =>
        (await pendingTasksFor(admin)).filter(
          (t) => t.orderNumber === order.number,
        );
      expect(await mine()).toHaveLength(0);
      // Pedido da carga do Sankhya em espera (o histórico).
      const store = getStore();
      await store.create("orders", {
        id: "snk-h1",
        number: 999_001,
        status: "IN_PRODUCTION",
        customerId: "cliente-joao",
        supplierId: "s",
        held: true,
      } as never);
      const req = await store.create("requirements", {
        orderId: "snk-h1",
        key: "x",
        label: "x",
        status: "pending",
        held: true,
      } as never);
      expect(await goLive.historyHoldActive()).toBe(true);
      const before = await goLive.goLiveStatus();
      expect(before.orders).toBeGreaterThan(1);

      let step = await goLive.releaseHistoryStep({
        budgetMs: 10_000,
        userId: admin.id,
      });
      for (let i = 0; step.state === "running" && i < 20; i++)
        step = await goLive.releaseHistoryStep({
          budgetMs: 10_000,
          userId: admin.id,
        });
      expect(step.state).toBe("done");
      // O histórico saiu da espera.
      expect((await store.get("orders", "snk-h1"))?.held ?? null).toBeNull();
      expect(
        (await store.get("requirements", req.id))?.held ?? null,
      ).toBeNull();
      // A entrega do portal continua em espera, sem pendência.
      expect((await store.get("orders", order.id))?.held).toBe(true);
      expect(await mine()).toHaveLength(0);
      const after = await goLive.goLiveStatus();
      expect(after.released).toBe(true);
      expect(after.doneAt).toBeTruthy();
      // A carga seguinte não marca mais.
      expect(await goLive.historyHoldActive()).toBe(false);
    } finally {
      delete process.env.SANKHYA_LOAD_ORDERS;
    }
  });
});
