import { beforeAll, describe, expect, it, vi } from "vitest";
import { withTempStore } from "./setup";

/*
 * Uma lista só por passo (dono, 24/12/2026; docs/FLOW_MENU.md): o passo com
 * tela própria (`href` em FLOW_STEPS) não abre mais a lista genérica em
 * /app/flow/<bloco>/<passo>: o endereço antigo leva à tela dele, e a
 * pendência do passo também.
 */
const h = vi.hoisted(() => ({ current: null as unknown }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`redirect:${to}`);
  },
  notFound: () => {
    throw new Error("not_found");
  },
}));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => undefined }),
  headers: async () => new Map(),
}));
vi.mock("@/lib/auth/session", () => ({
  getCurrentUser: async () => h.current,
  getSessionUser: async () => h.current,
}));

withTempStore();

const { seedDemo } = await import("@/lib/seed");
const { FLOW_STEPS, caseHref, stepId } = await import("@/lib/flow");
const { default: FlowStepPage } =
  await import("@/app/app/flow/[block]/[step]/page");
const { default: FlowOrderPage } =
  await import("@/app/app/flow/[block]/[step]/[order]/page");

beforeAll(async () => {
  const { users } = await seedDemo();
  h.current = users.find((u) => u.role === "admin")!;
});

const own = FLOW_STEPS.filter((s) => s.href && !s.badgeOnly);
const goesTo = async (page: Promise<unknown>) =>
  page.then(
    () => "abriu a lista",
    (e: Error) => e.message,
  );

describe("passo com tela própria", () => {
  it("há passos assim, e nenhum aponta para a lista genérica", () => {
    expect(own.length).toBeGreaterThanOrEqual(12);
    for (const s of own)
      expect(s.href, stepId(s)).not.toBe(`/app/flow/${s.block}/${s.key}`);
  });

  it.each(own.map((s) => [stepId(s), s] as const))(
    "%s: o endereço da lista leva à tela do passo",
    async (_id, s) => {
      const to = await goesTo(
        FlowStepPage({
          params: Promise.resolve({ block: s.block, step: s.key }),
          searchParams: Promise.resolve({}),
        } as never),
      );
      expect(to).toBe(`redirect:${s.href}`);
    },
  );

  it("com o pedido no endereço também, menos na Seleção (a tela é do pedido)", async () => {
    for (const s of own) {
      if (stepId(s) === "production/booking-selection") continue;
      const to = await goesTo(
        FlowOrderPage({
          params: Promise.resolve({
            block: s.block,
            step: s.key,
            order: "qualquer",
          }),
          searchParams: Promise.resolve({}),
        } as never),
      );
      expect(to, stepId(s)).toBe(`redirect:${s.href}`);
    }
  });

  it("a pendência que já aponta para a tela do passo vai direto a ela", () => {
    for (const s of own) {
      const link = `${s.href}${s.href!.includes("?") ? "&" : "?"}order=o1`;
      expect(
        caseHref(s, { link, orderId: "o1", kind: "notice" }),
        stepId(s),
      ).toBe(link);
    }
  });
});
