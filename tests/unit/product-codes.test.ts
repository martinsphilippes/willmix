import { beforeAll, describe, expect, it } from "vitest";
import { withTempStore } from "./setup";

/*
 * O código Wellmix em cinza embaixo do nome (P17; dono, 24/12/2026: as
 * tabelas cujas linhas só traziam o nome do produto).
 */
withTempStore();

const { getStore } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const codes = await import("@/lib/services/product-codes");
const { loadDesk } = await import("@/lib/services/desks");
type User = import("@/lib/db").User;

let admin: User;
let withCode: string;
let withoutCode: string;

beforeAll(async () => {
  admin = (await seedDemo()).users.find((u) => u.role === "admin")!;
  const store = getStore();
  const [a, b] = await store.list("products");
  await store.update("products", a.id, { sku: "WM-0001" });
  await store.update("products", b.id, { sku: null });
  withCode = a.id;
  withoutCode = b.id;
  const base = (await store.list("order_items"))[0];
  const item = (
    id: string,
    orderId: string,
    productId: string | null,
    n: number,
  ) =>
    store.create("order_items", {
      ...base,
      id,
      orderId,
      productId,
      createdAt: `2026-12-24T10:00:0${n}.000Z`,
    } as never);
  await item("i1", "o1", withCode, 1);
  await item("i2", "o1", withoutCode, 2);
  await item("i3", "o2", withoutCode, 3);
  await item("i4", "o3", null, 4);
});

describe("código do produto para as tabelas", () => {
  it("por produto: só quem tem código, sem consultar lista vazia", async () => {
    const map = await codes.productCodes([withCode, withoutCode, null]);
    expect([...map]).toEqual([[withCode, "WM-0001"]]);
    expect((await codes.productCodes([null, undefined])).size).toBe(0);
  });

  it("por pedido: o do primeiro item, de onde sai o nome da linha", async () => {
    const map = await codes.orderProductCodes(["o1", "o2", "o3", null]);
    expect([...map]).toEqual([["o1", "WM-0001"]]);
    expect((await codes.orderProductCodes([])).size).toBe(0);
  });

  it("por item do pedido", async () => {
    expect([...(await codes.orderItemCodes(["o1"]))]).toEqual([
      ["i1", "WM-0001"],
    ]);
  });

  it("na Torre: o do pedido, e o do produto na certificação e na solicitação", async () => {
    const row = (over: object) =>
      ({ stageKey: null, requestStatus: null, ...over }) as never;
    const map = await codes.towerRowCodes([
      row({ id: "o1", kind: "order", stageKey: "ART" }),
      row({ id: "c1", kind: "cert", productId: withCode }),
      row({ id: "s1", kind: "supplier_request", productId: null }),
      row({ id: "b1", kind: "booking" }),
    ]);
    expect(Object.fromEntries(map)).toEqual({ o1: "WM-0001", c1: "WM-0001" });
  });

  it("nas mesas: a linha do produto traz o código", async () => {
    const { hiddenBookingProductIds } =
      await import("@/lib/services/booking-visibility");
    const hidden = new Set(await hiddenBookingProductIds());
    const showcase = (await loadDesk(admin, "mkt")).find(
      (q) => q.key === "showcase",
    )!;
    for (const r of showcase.rows) {
      expect(hidden.has(r.productId!)).toBe(true);
      const product = await getStore().get("products", r.productId!);
      expect(r.code).toBe(product?.sku ?? null);
    }
  });
});
