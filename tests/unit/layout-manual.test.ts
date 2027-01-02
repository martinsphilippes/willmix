import { beforeAll, describe, expect, it } from "vitest";
import { canOpen } from "@/lib/auth/screens";
import {
  accessFromFunctions,
  resolveFunctions,
} from "@/lib/auth/function-access";
import type { User } from "@/lib/db";
import { withTempStore } from "./setup";

/*
 * Layouts de embalagem (dono, 30/12/2026 e 02/01/2027;
 * docs/PRODUCT_REGISTRATION.md, "Layouts de embalagem"): a tela é só do
 * Marketing da Wellmix; o arquivo do layout é o Manual de identidade visual.
 */
withTempStore();
const registry = await import("@/lib/services/sankhya-registry");
const { seedDemo } = await import("@/lib/seed");

let admin: User;
const op = (...functions: string[]) =>
  ({ ...admin, id: "op", role: "operator", functions }) as User;

beforeAll(async () => {
  admin = (await seedDemo()).users.find((u) => u.role === "admin")!;
});

describe("quem abre Layouts de embalagem", () => {
  it("só o Marketing (Designer) e o administrador, nem as diretorias", () => {
    expect(canOpen(admin, "visualIdentity")).toBe(true);
    expect(canOpen(op("designer"), "visualIdentity")).toBe(true);
    for (const fn of [
      "buyer",
      "catalog",
      "product_manager",
      "purchasing_director",
      "executive_director",
    ])
      expect(canOpen(op(fn), "visualIdentity"), fn).toBe(false);
  });

  it("função gravada antes da tela: o Designer ganha, as outras não", () => {
    const stored = {
      functions: ["designer", "buyer"].map((key) => ({
        key,
        screens: ["orders", "products"],
        knownScreens: ["orders", "products"],
      })),
    };
    const defs = resolveFunctions(stored);
    const screens = (fn: string) => accessFromFunctions([fn], defs).screens;
    expect(screens("designer")).toContain("visualIdentity");
    expect(screens("buyer")).not.toContain("visualIdentity");
  });

  it("criar layout é do Marketing; grupo e linha seguem com quem cadastra", () => {
    expect(registry.canCreateLayout(op("designer"))).toBe(true);
    expect(registry.canCreateLayout(op("buyer"))).toBe(false);
    expect(registry.canCreateRegistry(op("buyer"))).toBe(true);
  });
});
