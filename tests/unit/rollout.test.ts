import { readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  ROLLOUT_ALWAYS,
  ROLLOUT_AREAS,
  ROLLOUT_PHASE_ONE,
  areaOfPath,
  isPathReleased,
  rolloutFrom,
} from "@/lib/rollout";
import { attachRollout } from "@/lib/auth/access-cache";
import { accessStamp } from "@/lib/auth/access-stamp";
import { flattenNav, navFooterFor, navFor, phaseStartPath } from "@/lib/nav";
import { tasksForFunctions } from "@/lib/task-owner";
import { linkInPhase } from "@/lib/auth/phase";

/*
 * Go-live gradual (dono, 02/12/2026; docs/GO_LIVE.md): com a fase ligada,
 * quem não é administrador só vê as áreas liberadas, no menu, no endereço,
 * nas Pendências e nos avisos. Fase 1: do book à criação do pedido.
 */
const PHASE_ONE = new Set<string>(ROLLOUT_PHASE_ONE);
const inPhase = <T extends object>(user: T, areas = PHASE_ONE): T => {
  attachRollout(user, { areas, path: null });
  return user;
};
const hrefs = (user: Parameters<typeof navFor>[0]) =>
  flattenNav([...navFor(user), ...navFooterFor(user)]).map((l) => l.href);

describe("áreas", () => {
  it("toda tela do portal está numa área ou é sempre aberta", () => {
    const dirs = readdirSync(join(process.cwd(), "src/app/app"), {
      withFileTypes: true,
    })
      .filter((d) => d.isDirectory())
      .map((d) => d.name)
      .filter((n) => !n.startsWith("_") && n !== "actions");
    const loose = dirs.filter((dir) => {
      const path = `/app/${dir}`;
      if (ROLLOUT_ALWAYS.includes(path)) return false;
      // O fluxo é dividido pelos blocos; dashboards, pelos painéis.
      if (dir === "flow") return false;
      return areaOfPath(path) === null;
    });
    expect(loose).toEqual([]);
  });

  it("o prefixo mais longo decide a área", () => {
    expect(areaOfPath("/app/dashboards/cashflow")).toBe("finance");
    expect(areaOfPath("/app/dashboards/operations")).toBe("panels");
    expect(areaOfPath("/app/flow/new-product/registration")).toBe(
      "backlogOverview",
    );
    expect(areaOfPath("/app/supplier-requests/abc/order")).toBe("inquiry");
    // Condições de pagamento é de Cadastros (dono, 03/12/2026), e o endereço
    // antigo das Formas de pagamento (que leva para lá) também; o resto de
    // /app/settings (o Sankhya também) segue na gestão.
    expect(areaOfPath("/app/payment-conditions")).toBe("registry");
    expect(areaOfPath("/app/payment-conditions/abc")).toBe("registry");
    expect(areaOfPath("/app/settings/payment-plans")).toBe("registry");
    expect(areaOfPath("/app/settings")).toBe("management");
    expect(areaOfPath("/app/settings/sankhya")).toBe("management");
    expect(areaOfPath("/app/bookingx")).toBeNull();
  });

  it("nenhum prefixo se repete entre as áreas", () => {
    const all = ROLLOUT_AREAS.flatMap((a) => [...a.paths]);
    expect(new Set(all).size).toBe(all.length);
  });

  it("o valor gravado só vale ligado e com chaves conhecidas", () => {
    expect(rolloutFrom(null)).toBeNull();
    expect(rolloutFrom({ active: false, areas: ["books"] })).toBeNull();
    expect(rolloutFrom({ active: true, areas: ["books", "x", 3] })).toEqual({
      active: true,
      areas: ["books"],
    });
  });
});

describe("fase 1: do book à criação do pedido", () => {
  const supplier = { role: "supplier" as const };
  const operator = { role: "operator" as const };

  it("libera o caminho do book e o dia a dia", () => {
    for (const path of [
      "/app/booking",
      "/app/booking/selection",
      "/app/supplier-requests/abc",
      "/app/supplier-requests/abc/order?created=1",
      "/app/product-registration/abc",
      "/app/ncm-items",
      "/app/tasks",
      "/app/messages?c=1",
      "/app/notifications",
      "/app/training",
      "/app/password",
      "/app/company-users",
    ])
      expect(isPathReleased(PHASE_ONE, operator, path), path).toBe(true);
  });

  it("fecha o que passa do pedido criado", () => {
    for (const path of [
      "/app/orders",
      "/app/orders/abc?item=1",
      "/app/flow/order/contract",
      "/app/flow/production/inspection/abc",
      "/app/purchase-quotes",
      "/app/purchase-strategy",
      "/app/requests",
      "/app/account",
      "/app/products",
      "/app/sla",
      "/app/settings",
      "/app/qualquer-tela-nova",
    ])
      expect(isPathReleased(PHASE_ONE, supplier, path), path).toBe(false);
  });

  it("o início é das Pendências para quem é de fora e do Control Tower para a equipe", () => {
    expect(isPathReleased(PHASE_ONE, supplier, "/app")).toBe(true);
    expect(isPathReleased(PHASE_ONE, operator, "/app")).toBe(false);
    expect(
      isPathReleased(new Set([...PHASE_ONE, "controlTower"]), operator, "/app"),
    ).toBe(true);
  });

  it("links de fora do portal não são barrados", () => {
    expect(isPathReleased(PHASE_ONE, supplier, "/atendimento/abc")).toBe(true);
    expect(isPathReleased(PHASE_ONE, supplier, "https://x.y/app/orders")).toBe(
      true,
    );
  });
});

describe("menu", () => {
  it("fornecedor: só Pendências, Books e Consultas", () => {
    const before = hrefs({ role: "supplier" });
    expect(before.some((h) => h.startsWith("/app/flow/"))).toBe(true);
    const after = hrefs(inPhase({ role: "supplier" as const }));
    expect(after).toEqual([
      "/app",
      "/app/messages",
      "/app/notifications",
      "/app/supplier-requests",
    ]);
  });

  it("equipe: o caminho do book, sem Control Tower, pedidos nem rodapé", () => {
    const user = inPhase({
      role: "operator" as const,
      functions: ["purchasing_director" as const],
    });
    const after = hrefs(user);
    expect(after).toContain("/app/tasks");
    expect(after).toContain("/app/booking");
    expect(after).toContain("/app/booking/selection");
    expect(after).toContain("/app/supplier-requests");
    expect(after).not.toContain("/app");
    for (const h of after)
      expect(isPathReleased(PHASE_ONE, user, h), h).toBe(true);
    expect(phaseStartPath(user)).toBe("/app/tasks");
  });

  it("cliente: sem área liberada, fica com o dia a dia", () => {
    const after = hrefs(inPhase({ role: "customer" as const }));
    expect(after).toEqual([
      "/app/tasks",
      "/app/messages",
      "/app/notifications",
    ]);
  });

  it("administrador e fase desligada: o menu de sempre", () => {
    const admin = { role: "admin" as const };
    expect(hrefs(admin)).toContain("/app/orders".replace("/orders", ""));
    expect(hrefs(admin).length).toBeGreaterThan(20);
    const plain = hrefs({ role: "supplier" });
    expect(plain.length).toBeGreaterThan(4);
  });

  it("liberar uma área devolve as telas dela", () => {
    const user = inPhase(
      { role: "supplier" as const },
      new Set([...PHASE_ONE, "order"]),
    );
    expect(hrefs(user).some((h) => h.startsWith("/app/flow/order"))).toBe(true);
    expect(hrefs(user).some((h) => h.startsWith("/app/flow/production"))).toBe(
      false,
    );
  });

  it("mudar a fase muda o carimbo do acesso (menu das sessões abertas)", () => {
    const plain = accessStamp({ role: "supplier" });
    const one = accessStamp(inPhase({ role: "supplier" as const }));
    const two = accessStamp(
      inPhase({ role: "supplier" as const }, new Set([...PHASE_ONE, "order"])),
    );
    expect(new Set([plain, one, two]).size).toBe(3);
  });
});

describe("pendências e avisos", () => {
  const tasks = [
    { kind: "supplier_request", detail: "", link: "/app/supplier-requests/a" },
    { kind: "requirement", detail: "", link: "/app/orders/b" },
    { kind: "booking", detail: "", link: "/app/booking/c" },
  ];

  it("a pendência de área fechada não aparece", () => {
    const supplier = inPhase({ role: "supplier" as const, id: "s" });
    expect(tasksForFunctions(supplier, tasks).map((x) => x.link)).toEqual([
      "/app/supplier-requests/a",
      "/app/booking/c",
    ]);
  });

  it("sem fase, a lista vem como veio", () => {
    const supplier = { role: "supplier" as const, id: "s" };
    expect(tasksForFunctions(supplier, tasks)).toHaveLength(3);
  });

  it("o aviso antigo de área fechada some do sino", () => {
    const supplier = inPhase({ role: "supplier" as const });
    expect(linkInPhase(supplier, "/app/orders/b")).toBe(false);
    expect(linkInPhase(supplier, "/app/booking/c")).toBe(true);
    expect(linkInPhase(supplier, null)).toBe(true);
    expect(linkInPhase({ role: "admin" }, "/app/orders/b")).toBe(true);
  });
});
