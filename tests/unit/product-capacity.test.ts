import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { withTempStore } from "./setup";

/*
 * Capacidade num campo só (dono, 23/12/2026; docs/PRODUCT_REGISTRATION.md,
 * "Características na ficha do produto"): a de Características vai ao Sankhya
 * e, pelo mesmo "Salvar ficha", à ficha mestre e à especificação.
 */
const h = vi.hoisted(() => ({
  current: null as unknown,
  redirects: [] as string[],
  sent: [] as Array<Record<string, string>>,
  fail: false,
}));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    h.redirects.push(to);
  },
  notFound: () => {
    throw new Error("not_found");
  },
}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/lib/auth/session", () => ({
  getCurrentUser: async () => h.current,
}));
vi.mock("@/lib/services/product-features", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/services/product-features")>()),
  saveProductFeatures: async (
    _user: unknown,
    _product: unknown,
    _base: unknown,
    next: Record<string, string>,
  ) => {
    if (h.fail) throw new Error("product_features_failed");
    h.sent.push(next);
  },
}));

withTempStore();

const { getStore } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const { capacityMlOf, featureCapacity } =
  await import("@/lib/product-features");
const pss = await import("@/lib/services/product-sheet");
const catalog = await import("@/app/app/actions/catalog");
type User = import("@/lib/db").User;

const ID = "prod-panela";
let admin: User;

beforeAll(async () => {
  const { users } = await seedDemo();
  admin = users.find((u) => u.email === "admin@wellmix.com")!;
  h.current = admin;
});
beforeEach(() => {
  h.redirects = [];
  h.sent = [];
  h.fail = false;
});

async function save(base: string, capacity: string) {
  const p = (await getStore().get("products", ID))!;
  const f = new FormData();
  const v = (x: unknown) => (x === null || x === undefined ? "" : String(x));
  for (const key of [
    "id",
    "name",
    "lineId",
    "sku",
    "category",
    "supplierId",
    "supplierSku",
    "price",
    "currency",
    "moq",
    "lengthCm",
    "widthCm",
    "heightCm",
    "netWeightKg",
    "grossWeightKg",
    "masterBoxQty",
    "innerBoxQty",
    "boxLengthCm",
    "boxWidthCm",
    "boxHeightCm",
    "cbm",
    "notes",
  ] as const)
    f.set(key, v(p[key]));
  f.set("specification", v(p.specification));
  f.set("specificationAuto", "1");
  f.append("active", "off");
  f.append("active", "on");
  f.set("features.on", "1");
  f.set("features.base", JSON.stringify({ capacity: base }));
  f.set("f.capacity", capacity);
  await catalog.updateProductSheetAction(f);
  return {
    ml: (await pss.getProductSheet(ID))?.capacityMl ?? null,
    spec: (await getStore().get("products", ID))!.specification ?? "",
  };
}

describe("Capacidade: a leitura do texto", () => {
  it("mililitros e litros; outra unidade não é volume", () => {
    expect(
      ["80ML", "80 ml", "80", "1.000ML", "0,8ML", "1,8L", "1.8 l"].map(
        capacityMlOf,
      ),
    ).toEqual([80, 80, 80, 1000, 0.8, 1800, 1800]);
    expect(["500G", "8X10", "", null].map(capacityMlOf)).toEqual([
      null,
      null,
      null,
      null,
    ]);
  });

  it("trocada vale a nova; sem mexer só completa a ficha vazia", () => {
    expect(
      featureCapacity({ capacity: "0,8ML" }, { capacity: "80ML" }, 0.8),
    ).toBe(80);
    expect(
      featureCapacity({ capacity: "80ML" }, { capacity: "" }, 80),
    ).toBeNull();
    expect(
      featureCapacity({ capacity: "80ML" }, { capacity: "500G" }, 80),
    ).toBeNull();
    // O Sankhya ainda errado não desfaz a ficha certa.
    expect(
      featureCapacity({ capacity: "0,8ML" }, { capacity: "0,8ML" }, 80),
    ).toBeUndefined();
    expect(
      featureCapacity({ capacity: "80ML" }, { capacity: "80ML" }, null),
    ).toBe(80);
    expect(featureCapacity({}, {}, 80)).toBeUndefined();
  });
});

describe("Salvar ficha", () => {
  it("manda ao Sankhya e leva à ficha mestre e à especificação", async () => {
    const out = await save("", "80ML");
    expect(h.redirects.at(-1)).toContain("saved=1");
    expect(h.sent.at(-1)?.capacity).toBe("80ML");
    expect(out.ml).toBe(80);
    expect(out.spec).toContain("80 ml");

    const cleared = await save("80ML", "");
    expect(cleared.ml).toBeNull();
    expect(cleared.spec).not.toContain("80 ml");
  });

  it("o Sankhya recusou: a ficha fica como estava", async () => {
    await save("", "80ML");
    h.fail = true;
    const out = await save("80ML", "90ML");
    expect(h.redirects.at(-1)).toContain("error=");
    expect(out.ml).toBe(80);
  });
});
