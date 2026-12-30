import { beforeAll, describe, expect, it } from "vitest";
import { canOpen } from "@/lib/auth/screens";
import {
  accessFromFunctions,
  resolveFunctions,
} from "@/lib/auth/function-access";
import type { User } from "@/lib/db";
import { withTempStore } from "./setup";

/*
 * Manuais de identidade visual (dono, 30/12/2026;
 * docs/PRODUCT_REGISTRATION.md, "Manuais de identidade visual"): o nível
 * acima dos layouts, só do Marketing da Wellmix.
 */
withTempStore();
const manuals = await import("@/lib/services/identity-manuals");
const registry = await import("@/lib/services/sankhya-registry");
const { seedDemo } = await import("@/lib/seed");

let admin: User;
const op = (...functions: string[]) =>
  ({ ...admin, id: "op", role: "operator", functions }) as User;
const pdf = (name = "manual.pdf", type = "application/pdf") =>
  new File([new Uint8Array([37, 80])], name, { type });

beforeAll(async () => {
  admin = (await seedDemo()).users.find((u) => u.role === "admin")!;
});

describe("quem abre Manuais e layouts", () => {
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

describe("cadastro", () => {
  it("cria, altera sem perder o arquivo, e recusa nome repetido e o que não é PDF", async () => {
    const marketing = op("designer");
    const one = await manuals.saveManual(marketing, {
      id: null,
      name: "  Linha   Cozinha ",
      file: pdf(),
    });
    expect(one.name).toBe("Linha Cozinha");
    const renamed = await manuals.saveManual(marketing, {
      id: one.id,
      name: "Cozinha 2027",
      file: null,
    });
    expect(renamed.documentId).toBe(one.documentId);
    const save = (name: string, file: File | null, user = marketing) =>
      manuals.saveManual(user, { id: null, name, file });
    await expect(save("cozinha 2027", null)).rejects.toThrow(
      "identity_name_taken",
    );
    await expect(save(" ", null)).rejects.toThrow("identity_name_required");
    await expect(save("Outro", pdf("a.png", "image/png"))).rejects.toThrow(
      "identity_file_pdf",
    );
    await expect(save("Outro", null, op("buyer"))).rejects.toThrow("forbidden");
  });

  it("um layout fica em um manual só; excluir o manual solta os layouts", async () => {
    const make = (name: string) =>
      manuals.saveManual(admin, { id: null, name, file: null });
    const [a, b] = [await make("A"), await make("B")];
    const codes = async () =>
      Object.fromEntries(
        (await manuals.listManuals()).map((m) => [m.name, m.layoutCodes]),
      );
    await manuals.moveLayout(admin, "3", a.id);
    await manuals.moveLayout(admin, "4", a.id);
    await manuals.moveLayout(admin, "3", b.id);
    expect(await codes()).toMatchObject({ A: ["4"], B: ["3"] });
    await manuals.moveLayout(admin, "4", null);
    expect(await codes()).toMatchObject({ A: [], B: ["3"] });
    await manuals.removeManual(admin, b.id);
    expect(await codes()).not.toHaveProperty("B");
  });
});
