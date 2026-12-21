import { describe, expect, it } from "vitest";
import {
  ADMIN_ONLY,
  FUNCTION_SCREENS,
  SCREENS,
  SCREEN_GROUPS,
  WELLMIX_BASE,
  assertScreen,
  canOpen,
  functionScreensFor,
  hasCustomScreens,
  hasNoFunction,
  screenOfPath,
  screensFor,
  validScreens,
} from "@/lib/auth/screens";
import { ROLES, WELLMIX_FUNCTIONS } from "@/lib/db/schema";

/*
 * Telas por papel e por função (docs/ACCESS.md): admin abre tudo; operador
 * abre o básico mais as telas das funções; financeiro é só do admin; cliente,
 * fornecedor e parceiros têm a lista fixa do papel.
 */
describe("telas por papel e por função", () => {
  it("admin abre todas as telas", () => {
    expect([...screensFor({ role: "admin" })].sort()).toEqual(
      [...SCREENS].sort(),
    );
  });

  it("operador sem função vê só o básico (e o aviso)", () => {
    const op = { role: "operator" as const, functions: null };
    expect([...screensFor(op)].sort()).toEqual([...WELLMIX_BASE].sort());
    expect(hasNoFunction(op)).toBe(true);
    expect(hasNoFunction({ role: "admin" })).toBe(false);
    expect(canOpen(op, "orders")).toBe(false);
    expect(() => assertScreen(op, "requests")).toThrow();
  });

  it("função libera as suas telas; várias funções somam", () => {
    const buyer = { role: "operator" as const, functions: ["buyer" as const] };
    expect(canOpen(buyer, "requests")).toBe(true);
    expect(canOpen(buyer, "orders")).toBe(true);
    expect(canOpen(buyer, "lines")).toBe(false);
    const both = {
      role: "operator" as const,
      functions: ["buyer" as const, "catalog" as const],
    };
    expect(canOpen(both, "lines")).toBe(true);
    expect(canOpen(both, "explore")).toBe(true);
    expect(() => assertScreen(both, "lines")).not.toThrow();
  });

  it("financeiro, conta corrente, configurações e equipe: só o admin, com qualquer função", () => {
    const everything = {
      role: "operator" as const,
      functions: [...WELLMIX_FUNCTIONS],
    };
    for (const screen of ADMIN_ONLY) {
      expect(canOpen(everything, screen)).toBe(false);
      expect(canOpen({ role: "admin" }, screen)).toBe(true);
    }
    // A função "financeiro" abre só o pedido (numerário), nunca o Financeiro.
    expect(FUNCTION_SCREENS.finance).toEqual(["orders"]);
    expect(
      canOpen({ role: "operator", functions: ["finance"] }, "finance"),
    ).toBe(false);
  });

  it("diretorias abrem tudo que não é só do admin; auditoria e painéis inclusos", () => {
    const director = {
      role: "operator" as const,
      functions: ["purchasing_director" as const],
    };
    expect(canOpen(director, "audit")).toBe(true);
    expect(canOpen(director, "dashboards")).toBe(true);
    expect(canOpen(director, "finance")).toBe(false);
    expect(canOpen(director, "settings")).toBe(false);
  });

  it("cliente, fornecedor e parceiros: a lista fixa do papel (nada removido)", () => {
    const has = (
      role: (typeof ROLES)[number],
      screen: Parameters<typeof canOpen>[1],
    ) => canOpen({ role }, screen);
    expect(has("customer", "explore")).toBe(true);
    expect(has("customer", "requests")).toBe(true);
    expect(has("customer", "history")).toBe(true);
    expect(has("customer", "parties")).toBe(false);
    expect(has("supplier", "quotes")).toBe(true);
    expect(has("supplier", "account")).toBe(true);
    expect(has("supplier", "requests")).toBe(false);
    expect(has("shipping_line", "freightTariff")).toBe(true);
    expect(has("legal", "penalties")).toBe(true);
    for (const role of [
      "broker",
      "carrier",
      "comex",
      "logistics",
      "ocp",
    ] as const) {
      expect(has(role, "orders")).toBe(true);
      expect(has(role, "finance")).toBe(false);
      expect(has(role, "requests")).toBe(false);
    }
    // Toda função conhecida tem uma lista (nenhuma esquecida).
    for (const fn of WELLMIX_FUNCTIONS)
      expect(FUNCTION_SCREENS[fn]).toBeDefined();
  });

  it("telas marcadas uma a uma vencem o padrão das funções; o básico fica sempre", () => {
    const buyer = { role: "operator" as const, functions: ["buyer" as const] };
    // Sem lista: padrão das funções.
    expect(hasCustomScreens(buyer)).toBe(false);
    expect(canOpen(buyer, "finance")).toBe(false);
    // Lista explícita: só o que foi marcado (mais o básico), inclusive Financeiro.
    const custom = { ...buyer, screens: ["finance", "orders", "lixo"] };
    expect(hasCustomScreens(custom)).toBe(true);
    expect(canOpen(custom, "finance")).toBe(true);
    expect(canOpen(custom, "orders")).toBe(true);
    expect(canOpen(custom, "requests")).toBe(false);
    for (const screen of WELLMIX_BASE)
      expect(canOpen(custom, screen)).toBe(true);
    expect(validScreens(["finance", "x", 3])).toEqual(["finance"]);
    // Lista vazia: só o básico (e o aviso de login sem acesso).
    const none = { ...buyer, screens: [] };
    expect(hasNoFunction(none)).toBe(true);
    expect([...screensFor(none)].sort()).toEqual([...WELLMIX_BASE].sort());
    // O padrão das funções continua disponível para "Voltar ao padrão".
    expect(functionScreensFor(custom).has("requests")).toBe(true);
    // Nula: volta ao padrão.
    expect(canOpen({ ...buyer, screens: null }, "requests")).toBe(true);
    // Admin ignora a lista.
    expect(canOpen({ role: "admin", screens: [] }, "finance")).toBe(true);
    // Os grupos do menu cobrem todas as telas, sem repetir.
    const grouped = SCREEN_GROUPS.flatMap((g) => [...g.screens]);
    expect([...grouped].sort()).toEqual([...SCREENS].sort());
  });

  it("rota → tela (a mais específica primeiro)", () => {
    expect(screenOfPath("/app")).toBe("home");
    expect(screenOfPath("/app/orders/abc")).toBe("orders");
    expect(screenOfPath("/app/freight/tariff")).toBe("freightTariff");
    expect(screenOfPath("/app/freight/x1")).toBe("freight");
    expect(screenOfPath("/app/products/p1/tax")).toBe("products");
    expect(screenOfPath("/app/after-sales")).toBe("afterSales");
    expect(screenOfPath("/app/production")).toBe("production");
    expect(screenOfPath("/login")).toBeNull();
  });

  it("Produção (13/11/2026): tela própria, em Telas e links logo depois de Pedidos", () => {
    // Na tela de acessos, no grupo dos pedidos, logo depois de Pedidos.
    const orders = SCREEN_GROUPS.find((g) => g.screens.includes("orders"));
    const list = [...(orders?.screens ?? [])];
    expect(list[list.indexOf("orders") + 1]).toBe("production");
    // Padrão: comprador e planner (quem acompanha produção, ETD e follow),
    // as diretorias e o admin; as outras funções só se o admin marcar.
    expect(FUNCTION_SCREENS.buyer).toContain("production");
    expect(FUNCTION_SCREENS.planner).toContain("production");
    for (const fn of ["purchasing_director", "executive_director"] as const)
      expect(canOpen({ role: "operator", functions: [fn] }, "production")).toBe(
        true,
      );
    for (const fn of [
      "product_manager",
      "catalog",
      "finance",
      "designer",
    ] as const)
      expect(canOpen({ role: "operator", functions: [fn] }, "production")).toBe(
        false,
      );
    expect(canOpen({ role: "admin" }, "production")).toBe(true);
    expect(ADMIN_ONLY).not.toContain("production");
    // Marcada uma a uma pelo administrador: abre mesmo sem a função.
    expect(
      canOpen(
        { role: "operator", functions: ["designer"], screens: ["production"] },
        "production",
      ),
    ).toBe(true);
    // Sem a tela, a Server Action e o endereço recusam.
    expect(() =>
      assertScreen({ role: "operator", functions: ["designer"] }, "production"),
    ).toThrow();
    // Ninguém de fora abre (tela interna da Wellmix).
    for (const role of ROLES.filter((r) => r !== "admin" && r !== "operator"))
      expect(canOpen({ role }, "production")).toBe(false);
  });
});
