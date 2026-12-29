import { describe, expect, it, vi } from "vitest";
import { attachAccess, attachRequestPath } from "@/lib/auth/access-cache";
import {
  accessFromFunctions,
  resolveFunctions,
} from "@/lib/auth/function-access";
import { requireScreen } from "@/lib/auth/guard";
import {
  MENU_LINKS,
  SPLIT_LINKS,
  isLinkOff,
  linkMarksOf,
  linkOfPath,
  linksOffOf,
  markExceptionsOf,
  packExceptions,
  splitMarks,
} from "@/lib/auth/menu-links";
import { SCREENS, SCREEN_PARENT, canOpen } from "@/lib/auth/screens";
import { functionMarks, linkAccessOf } from "@/lib/auth/screen-origin";
import { functionImpact } from "@/lib/access-impact";
import { flattenNav, navFooterFor, navFor } from "@/lib/nav";
import { tasksForFunctions } from "@/lib/task-owner";
import type { User } from "@/lib/db/schema";
import { withTempStore } from "./setup";

/*
 * Funções e acessos → Telas e links (dono, 23/12/2026;
 * docs/EQUIPE_ACESSOS.md, seção 17): uma caixa por link do menu.
 */
withTempStore();
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT ${to}`);
  },
}));

const menu = (user: User) =>
  flattenNav([...navFor(user), ...navFooterFor(user)]);
const operator = (functions: string[]) =>
  ({ id: "op", name: "Op", role: "operator", functions }) as unknown as User;

function login(functions: string[], stored: unknown) {
  const user = operator(functions);
  attachAccess(user, accessFromFunctions(functions, resolveFunctions(stored)));
  return user;
}
const planner = (linksOff: string[]) => ({
  functions: [
    { key: "planner", screens: ["orders", "containers"], linksOff },
    { key: "comex_internal", screens: ["orders", "containers"] },
  ],
});

describe("catálogo de links do menu", () => {
  it("todo link do menu da Wellmix tem a caixa dele, com o mesmo nome", () => {
    const admin = { role: "admin" } as User;
    // Só o administrador abre: aparecem na lista, travados.
    const locked = MENU_LINKS.filter((l) => l.locked).map((l) => l.label);
    for (const item of menu(admin)) {
      if (locked.includes(item.key)) continue;
      const split = linkOfPath(item.href);
      if (split) {
        // A área Equipe e Parceiros é um link só, com nome próprio.
        if (item.key !== "nav.teamAccess")
          expect(split.label, item.href).toBe(item.key);
        continue;
      }
      // "Equipe Acessos e Parceiros" abre pela tela Equipe.
      const label = item.key === "nav.teamAccess" ? "nav.team" : item.key;
      expect(
        MENU_LINKS.some((l) => l.label === label && l.key === l.screen),
        `${item.href} (${item.key}) sem caixa em Funções e acessos`,
      ).toBe(true);
    }
  });

  it("toda tela tem ao menos uma caixa, e nenhuma chave se repete", () => {
    for (const s of SCREENS)
      expect(
        MENU_LINKS.some((l) => l.screen === s && !l.locked),
        s,
      ).toBe(true);
    const keys = MENU_LINKS.map((l) => l.key);
    expect(new Set(keys).size).toBe(keys.length);
    // Tela que segue outra (SCREEN_PARENT) continua sendo uma caixa só.
    for (const s of Object.keys(SCREEN_PARENT))
      expect(SPLIT_LINKS.some((l) => l.screen === s)).toBe(false);
  });

  it("marcar e gravar não muda nada em nenhuma função", () => {
    for (const def of resolveFunctions(null)) {
      const { screens, linksOff } = splitMarks(linkMarksOf(def));
      expect(linksOff).toEqual([]);
      expect(new Set(screens.filter((s) => def.screens.includes(s)))).toEqual(
        new Set(def.screens),
      );
    }
  });
});

describe("link desmarcado", () => {
  it("some do menu e das Pendências, e o endereço recusa", () => {
    const user = login(["planner"], planner(["orders/contract"]));
    const hrefs = menu(user).map((l) => l.href);
    expect(hrefs).toContain("/app/flow/order/orders");
    expect(hrefs).not.toContain("/app/flow/order/contract");
    expect(isLinkOff(user, "/app/flow/order/contract/p1?x=1")).toBe(true);
    expect(isLinkOff(user, "/app/orders/p1")).toBe(false);

    attachRequestPath(user, "/app/flow/order/contract/p1");
    expect(() => requireScreen(user, "orders")).toThrow("denied=orders");
    attachRequestPath(user, "/app/orders/p1");
    expect(() => requireScreen(user, "orders")).not.toThrow();

    const task = (link: string) => ({ kind: "x", detail: "", link });
    const seen = tasksForFunctions(user, [
      task("/app/flow/order/contract/p1"),
      task("/app/flow/order/orders/p1"),
    ]).map((t) => t.link);
    expect(seen).not.toContain("/app/flow/order/contract/p1");
  });

  it("outra função que abre o link basta", () => {
    const user = login(
      ["planner", "comex_internal"],
      planner(["orders/contract"]),
    );
    expect(isLinkOff(user, "/app/flow/order/contract")).toBe(false);
  });

  it("sem nenhum link da tela, a tela sai da função", () => {
    const def = resolveFunctions(planner([])).find((d) => d.key === "planner")!;
    const marks = linkMarksOf(def).filter((k) => !k.startsWith("orders/"));
    expect(splitMarks(marks).screens).not.toContain("orders");
    expect(splitMarks(marks).linksOff).toEqual([]);
  });

  it("a prévia de impacto diz o link que a pessoa perde", () => {
    const defs = resolveFunctions(planner([]));
    const def = defs.find((d) => d.key === "planner")!;
    const marks = linkMarksOf(def).filter((k) => k !== "orders/contract");
    const impact = functionImpact([operator(["planner"])], defs, "planner", {
      ...splitMarks(marks),
      actions: def.actions,
    });
    expect(impact.rows[0]).toMatchObject({
      lostScreens: [],
      lostLinks: ["orders/contract"],
      gainedLinks: [],
    });
  });
});

describe("Personalizado por link do menu (dono, 29/12/2026)", () => {
  const defs = resolveFunctions(planner(["orders/art"]));
  const person = (added: string[], removed: string[]) => {
    const user = {
      ...operator(["planner"]),
      screenExceptions: { added, removed },
    } as User;
    attachAccess(user, accessFromFunctions(["planner"], defs));
    return user;
  };

  it("desmarcar um link fecha só ele; marcar abre o que a função fechou", () => {
    const user = person(["orders/art"], ["orders/contract"]);
    expect(linksOffOf(user)).toEqual(["orders/contract"]);
    const hrefs = menu(user).map((l) => l.href);
    expect(hrefs).toContain("/app/flow/order/art");
    expect(hrefs).not.toContain("/app/flow/order/contract");
  });

  it("um link marcado de uma tela que as funções não abrem: só ele abre", () => {
    const user = person(["finance/cashflow"], []);
    expect(canOpen(user, "finance")).toBe(true);
    expect(isLinkOff(user, "/app/finance")).toBe(true);
    expect(isLinkOff(user, "/app/dashboards/cashflow")).toBe(false);
    // O que a função fechou continua fechado.
    expect(isLinkOff(user, "/app/flow/order/art")).toBe(true);
  });

  it("a tela da pessoa mostra o mesmo que o menu, link a link", () => {
    const user = person(["finance/cashflow"], ["orders/contract"]);
    const rows = linkAccessOf(user, defs);
    const of = (key: string) => rows.find((r) => r.link.key === key)!;
    expect(of("finance/cashflow")).toMatchObject({
      opens: true,
      origin: { kind: "added" },
    });
    expect(of("finance/finance").opens).toBe(false);
    expect(of("orders/contract")).toMatchObject({
      opens: false,
      origin: { kind: "removed" },
    });
    expect(of("orders/orders").origin).toEqual({
      kind: "functions",
      keys: ["planner"],
    });
    for (const r of rows)
      expect(r.opens, r.link.key).toBe(
        canOpen(user, r.link.screen) && !linksOffOf(user).includes(r.link.key),
      );
  });

  it("todos os links da tela gravam a tela inteira; sem nenhum aberto, ela sai", () => {
    const inherited = functionMarks(["planner"], defs);
    const all = (s: string) =>
      SPLIT_LINKS.filter((l) => l.screen === s).map((l) => l.key);
    expect(
      packExceptions({ added: all("finance"), removed: [] }, inherited),
    ).toEqual({ added: ["finance"], removed: [] });
    const open = all("orders").filter((k) => inherited.has(k));
    const packed = packExceptions({ added: [], removed: open }, inherited);
    expect(packed).toEqual({ added: [], removed: ["orders"] });
    const user = person(packed.added, packed.removed);
    expect(canOpen(user, "orders")).toBe(false);
    expect(markExceptionsOf(user)!.removed).toEqual(all("orders"));
  });
});

describe("Assistente de compras copia o Analista", () => {
  it("salvar outra função não congela a cópia; salvar a própria, sim", async () => {
    const { getStore } = await import("@/lib/db");
    const { seedDemo } = await import("@/lib/seed");
    await seedDemo();
    const fns = await import("@/lib/services/team-functions");
    const admin = (await getStore().list("users", {})).find(
      (u) => u.role === "admin",
    )!;
    const stored = async () =>
      resolveFunctions(
        (
          await getStore().list("settings", {
            filter: { key: fns.TEAM_FUNCTIONS_KEY },
          })
        )[0]?.value,
      );
    const of = async (key: string) =>
      (await stored()).find((d) => d.key === key)!;

    await fns.setFunctionPermissions(
      admin,
      "buyer",
      ["home", "orders"],
      [],
      ["orders/contract"],
    );
    let assistant = await of("purchasing_assistant");
    expect(assistant.follows).toBe("buyer");
    expect(assistant.screens).toEqual(["orders"]);
    expect(assistant.linksOff).toEqual(["orders/contract"]);

    await fns.setFunctionPermissions(
      admin,
      "purchasing_assistant",
      ["home", "booking"],
      [],
    );
    await fns.setFunctionPermissions(admin, "buyer", ["home"], []);
    assistant = await of("purchasing_assistant");
    expect(assistant.follows).toBeUndefined();
    expect(assistant.screens).toEqual(["booking"]);
  });
});
