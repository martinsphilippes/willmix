import { beforeEach, describe, expect, it, vi } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import type { User } from "@/lib/db";

/*
 * Quem só consulta não grava (dono, 02/01/2027; docs/EQUIPE_ACESSOS.md,
 * seção 15): toda ação passa por `requireUser`, que recusa antes de começar.
 */
let current: Partial<User> | null = null;
let referer = "";
vi.mock("@/lib/auth/session", () => ({ getCurrentUser: async () => current }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ referer }),
}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`redirect:${to}`);
  },
}));
const { requireUser } = await import("@/app/app/actions/helpers");

describe("quem só consulta", () => {
  beforeEach(() => {
    referer = "https://portal.test/app/orders/o1?tab=2";
  });

  it("volta à tela com o motivo, sem gravar", async () => {
    current = { id: "u1", role: "supplier", viewOnly: true };
    await expect(requireUser()).rejects.toThrow(
      "redirect:/app/orders/o1?tab=2&error=view_only",
    );
    referer = "https://outro.test/fora";
    await expect(requireUser()).rejects.toThrow(
      "redirect:/app?error=view_only",
    );
  });

  it("lê a conversa e troca a própria senha; quem faz, faz tudo", async () => {
    current = { id: "u1", role: "supplier", viewOnly: true };
    await expect(requireUser({ consult: true })).resolves.toBe(current);
    current = { id: "u2", role: "supplier" };
    await expect(requireUser()).resolves.toBe(current);
  });

  it("só estas ações valem para quem só consulta", () => {
    const dir = "src/app/app/actions";
    const files = [
      "src/app/app/actions.ts",
      ...readdirSync(dir).map((f) => `${dir}/${f}`),
    ].filter((f) => readFileSync(f, "utf8").includes("consult: true"));
    expect(files.map((f) => f.split("/").pop()).sort()).toEqual([
      "actions.ts",
      "chat.ts",
      "messages.ts",
      "notifications.ts",
      "password.ts",
      "product-chat.ts",
      "video-watch.ts",
    ]);
  });
});
