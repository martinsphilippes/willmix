import { beforeAll, describe, expect, it } from "vitest";
import { withTempStore } from "./setup";
import type { User } from "@/lib/db";

/*
 * A Pre-order confirmada vira pedido na hora (dono, 28/12/2026;
 * docs/INQUIRY_ORDER.md, seção 20), pelas regras da tela "Criar pedido".
 */
withTempStore();

const { getStore } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const auto = await import("@/lib/services/inquiry-auto-order");

let buyer: User;
let number = 7000;

/** Uma Pre-order com um aprovado cadastrado; a caixa tem 1 m³ e 10 peças. */
async function preOrder(
  quantity: number,
  extra: Record<string, unknown> = {},
  second: Record<string, unknown> | null = null,
) {
  const store = getStore();
  const batchId = `lote-${++number}`;
  const base = {
    number,
    batchId,
    bookingLotId: "",
    bookingItemId: "",
    supplierId: "fornecedor-a",
    requestedByUserId: buyer.id,
    status: "approved",
    decidedAt: "2026-12-28T10:00:00.000Z",
    decidedByUserId: buyer.id,
    quantity,
    supplierPrice: 2,
    supplierCurrency: "USD",
    alternativeItemIds: [],
    demandIds: [],
    item: { name: "Garrafa", price: 2, currency: "USD" },
  };
  const create = async (over: Record<string, unknown>) => {
    const product = await store.create("products", {
      name: `Garrafa ${number}`,
      sku: `AUTO-${number}`,
      supplierId: "fornecedor-a",
      lineId: "linha-utilidades",
      active: true,
      masterBoxQty: 10,
      boxLengthCm: 100,
      boxWidthCm: 100,
      boxHeightCm: 100,
      cbm: 1,
      specs: {},
      photoDocumentIds: [],
    } as never);
    return store.create("supplier_requests", {
      ...base,
      productId: product.id,
      registration: { savedByUserId: buyer.id, savedAt: base.decidedAt },
      item: { ...base.item, masterCartonQty: 10, cbmPerCarton: 1 },
      ...over,
    } as never);
  };
  const first = await create(extra);
  if (second) await create(second);
  return first;
}
const orderIdOf = async (id: string) =>
  (await getStore().get("supplier_requests", id))!.orderId ?? null;
const noticesOf = async (n: number) =>
  (
    await getStore().list("notifications", { filter: { userId: buyer.id } })
  ).filter((x) => x.subject.includes(String(n))).length;

beforeAll(async () => {
  const { users } = await seedDemo();
  buyer = users.find((u) => u.email === "operador@wellmix.com")!;
});

describe("a Pre-order confirmada vira pedido", () => {
  it("container cheio: o pedido nasce sozinho, uma vez só", async () => {
    const r = await preOrder(680);
    const [a, b] = await Promise.all([
      auto.autoOrderInquiry(r.id),
      auto.autoOrderInquiry(r.id),
    ]);
    const made = [a, b].filter((x) => x.kind === "created");
    expect(made).toHaveLength(1);
    const orderId = await orderIdOf(r.id);
    expect(orderId).toBeTruthy();
    expect((await getStore().get("orders", orderId!))?.supplierId).toBe(
      "fornecedor-a",
    );
    expect(await auto.autoOrderInquiry(r.id)).toEqual({ kind: "none" });
  });

  it("container incompleto: não força; avisa quem cadastrou, uma vez", async () => {
    const r = await preOrder(100);
    expect(await auto.autoOrderInquiry(r.id)).toEqual({
      kind: "manual",
      error: "container_occupancy",
    });
    expect(await orderIdOf(r.id)).toBeNull();
    expect(await noticesOf(r.number)).toBe(1);
    // A passada do agendamento não insiste nem repete o aviso.
    await auto.autoOrderWaiting();
    expect(await noticesOf(r.number)).toBe(1);
  });

  it("espera a decisão e o cadastro de todos, e respeita o rascunho", async () => {
    const waiting = await preOrder(680, {}, { status: "answered" });
    expect(await auto.autoOrderInquiry(waiting.id)).toEqual({ kind: "none" });
    const missing = await preOrder(680, {}, { productId: null });
    expect(await auto.autoOrderInquiry(missing.id)).toEqual({ kind: "none" });
    const drafted = await preOrder(680, { orderDraft: { picked: [] } });
    expect(await auto.autoOrderInquiry(drafted.id)).toEqual({ kind: "none" });
  });

  it("o agendamento cria a que ficou para trás", async () => {
    const r = await preOrder(680);
    expect(await auto.autoOrderWaiting()).toBe(1);
    expect(await orderIdOf(r.id)).toBeTruthy();
  });
});
