import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { attachRollout } from "@/lib/auth/access-cache";
import {
  canOpenLink,
  phaseHref,
  purchaseQuotesInPhase,
} from "@/lib/auth/phase";
import { canOpen } from "@/lib/auth/screens";
import {
  ROLLOUT_AREAS,
  ROLLOUT_PHASE_ONE,
  isPathReleased,
} from "@/lib/rollout";
import { entityLinkAccess } from "@/lib/services/entity-links";

/*
 * Links entre telas na fase do go-live (dono, 21/12/2026, D13a e D13b de
 * docs/LIMPEZA_GO_LIVE.md): dentro das telas liberadas, o link para uma área
 * ainda fechada some (fica o texto), como o menu; a cotação de compra some
 * das listas das Pre-orders enquanto a área dela estiver fechada. O
 * administrador vê tudo.
 */
const PHASE_ONE = new Set<string>(ROLLOUT_PHASE_ONE);
const inPhase = <T extends object>(user: T, areas = PHASE_ONE): T => {
  attachRollout(user, { areas, path: null });
  return user;
};
const director = () => ({
  id: "u-dir",
  role: "operator" as const,
  functions: ["purchasing_director" as const],
});

describe("phaseHref e canOpenLink", () => {
  it("o link para a área fechada vira nulo; o da área liberada fica", () => {
    const user = inPhase(director());
    expect(phaseHref(user, "/app/orders/o1")).toBeNull();
    expect(phaseHref(user, "/app/products/p1")).toBeNull();
    expect(phaseHref(user, "/app/parties/x")).toBeNull();
    expect(phaseHref(user, "/app/booking/lots/l1")).toBe(
      "/app/booking/lots/l1",
    );
    expect(phaseHref(user, "/app/supplier-requests/s1?view=item")).toBe(
      "/app/supplier-requests/s1?view=item",
    );
    // As sempre abertas e o que é de fora do portal.
    expect(phaseHref(user, "/app/tasks")).toBe("/app/tasks");
    expect(phaseHref(user, "/api/files/d1")).toBe("/api/files/d1");
    expect(phaseHref(user, null)).toBeNull();
  });

  it("sem fase ligada e o administrador: todo link fica", () => {
    expect(phaseHref(director(), "/app/orders/o1")).toBe("/app/orders/o1");
    // O administrador não recebe a lente (getCurrentUser).
    expect(phaseHref({ role: "admin" }, "/app/orders/o1")).toBe(
      "/app/orders/o1",
    );
  });

  it("canOpenLink: a tela que o login abre e a área liberada", () => {
    const plain = director();
    const user = inPhase(director());
    for (const screen of ["orders", "products", "purchaseStrategy"] as const) {
      expect(canOpen(plain, screen), screen).toBe(true);
      expect(canOpenLink(plain, screen), screen).toBe(true);
      expect(canOpenLink(user, screen), screen).toBe(false);
    }
    expect(canOpenLink(user, "booking")).toBe(true);
    // "quotes" abre a Consulta (fase 1) e a cotação de compra (fechada).
    expect(canOpenLink(user, "quotes", "/app/supplier-requests")).toBe(true);
    expect(canOpenLink(user, "quotes", "/app/purchase-quotes")).toBe(false);
    // Quem não abre a tela não ganha o link, com ou sem fase.
    expect(canOpen({ role: "customer" }, "settings")).toBe(false);
    expect(canOpenLink({ role: "customer" }, "settings")).toBe(false);
  });

  it("liberar a área devolve o link", () => {
    const user = inPhase(director(), new Set([...PHASE_ONE, "order"]));
    expect(phaseHref(user, "/app/orders/o1")).toBe("/app/orders/o1");
    expect(canOpenLink(user, "orders")).toBe(true);
    expect(canOpenLink(user, "products")).toBe(false);
  });

  it("as ligações entre book, consulta, produto e pedido seguem a fase", () => {
    expect(entityLinkAccess(director() as never)).toEqual({
      book: true,
      supplierRequests: true,
      products: true,
      orders: true,
    });
    expect(entityLinkAccess(inPhase(director()) as never)).toEqual({
      book: true,
      supplierRequests: true,
      products: false,
      orders: false,
    });
  });
});

describe("cotação de compra nas Pre-orders (D13b)", () => {
  it("some com a área Estratégia e cotação de compra fechada", () => {
    expect(purchaseQuotesInPhase(inPhase(director()))).toBe(false);
    expect(purchaseQuotesInPhase(inPhase({ role: "supplier" as const }))).toBe(
      false,
    );
  });

  it("volta com a área liberada, sem fase e para o administrador", () => {
    expect(
      purchaseQuotesInPhase(
        inPhase(director(), new Set([...PHASE_ONE, "purchaseStrategy"])),
      ),
    ).toBe(true);
    expect(purchaseQuotesInPhase(director())).toBe(true);
    expect(purchaseQuotesInPhase({ role: "admin" })).toBe(true);
  });
});

/*
 * Regra: nas telas da fase 1 (book, Consulta, Cadastrar produto e NCM), um
 * `href` escrito para outra área precisa estar guardado pela fase: dentro de
 * um `<PhaseLink>` ou logo abaixo de uma condição da fase (`canOpenLink`,
 * `phaseHref`, `linkInPhase` ou a bandeira que a página calculou com eles).
 * Assim um link novo para área fechada não escapa (o menu já esconde).
 */
const PHASE_DIRS = ROLLOUT_AREAS.filter((a) =>
  (ROLLOUT_PHASE_ONE as readonly string[]).includes(a.key),
).flatMap((a) => a.paths.map((p) => join("src/app", p)));

/** Condições que a página resolve pela fase (nome → de onde vem). */
const GUARDS = [
  "PhaseLink",
  "canOpenLink",
  "phaseHref",
  "linkInPhase",
  // Bandeiras calculadas pela fase na página (o nome diz o que guardam).
  "ordersOpen",
  "canOpenOrders",
  "canOpenStrategy",
  "showProducts",
  "showProduct",
  // Ligações da Wellmix (`entityLinkAccess`, já pela fase).
  "access.",
  "linkAccess.",
];

/** Exceções conhecidas, cada uma com o motivo. */
const ALLOWED: Record<string, string> = {
  // A linha da cotação de compra só existe com `purchaseQuotesInPhase`
  // (D13b): a lista nem lê as cotações com a área fechada.
  "src/app/app/supplier-requests/page.tsx:/app/purchase-quotes/":
    "linha da cotação de compra, só com purchaseQuotesInPhase",
};

const files = (dir: string): string[] =>
  readdirSync(join(process.cwd(), dir), { withFileTypes: true }).flatMap((d) =>
    d.isDirectory()
      ? files(join(dir, d.name))
      : d.name.endsWith(".tsx")
        ? [join(dir, d.name)]
        : [],
  );

describe("regra: links das telas da fase 1 para outras áreas", () => {
  it("todo href para área fora da fase 1 passa pela fase", () => {
    const loose: string[] = [];
    for (const file of PHASE_DIRS.flatMap(files)) {
      const lines = readFileSync(join(process.cwd(), file), "utf8").split("\n");
      lines.forEach((line, i) => {
        for (const m of line.matchAll(/href=\{?["`](\/app\/[^"`$?#]*)/g)) {
          const target = m[1];
          if (isPathReleased(PHASE_ONE, { role: "operator" }, target)) continue;
          const rel = relative(process.cwd(), file);
          const key = `${rel}:${target}`;
          if (Object.keys(ALLOWED).some((k) => key.startsWith(k))) continue;
          const around = lines.slice(Math.max(0, i - 6), i + 1).join("\n");
          if (GUARDS.some((g) => around.includes(g))) continue;
          loose.push(`${rel}:${i + 1} ${target}`);
        }
      });
    }
    expect(loose).toEqual([]);
  });
});
