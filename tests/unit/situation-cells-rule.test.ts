import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { completion } from "@/lib/completion";
import { dueSla } from "@/lib/due";
import { FLOW_STEPS } from "@/lib/flow";
import { requestStagesCompletion } from "@/lib/services/request-list";
import { situationOf, type StepActivity } from "@/lib/step-situation";

/*
 * Completude, com quem está e prazo (dono, 24/12/2026; docs/ORDER_TABLES.md):
 * toda tabela de nível 1 (a que o passo do menu abre), em qualquer visão,
 * mostra quanto das atividades da linha já foi feito, com quem está a
 * atividade pendente e o prazo dela, com o atraso. Passo novo com tela
 * própria entra em `LISTS` ou, sem atividade a contar, em `EXEMPT` com o
 * motivo.
 */

const ROOT = join(__dirname, "..", "..");
const read = (file: string) => readFileSync(join(ROOT, file), "utf8");

/** As tabelas que servem a tela geral dos passos (/app/flow/<bloco>/<passo>). */
const STEP_TABLES = [
  "src/components/step-orders-table.tsx",
  "src/components/flow-all.tsx",
  "src/components/flow-cases.tsx",
  "src/components/contract-desk.tsx",
  "src/components/agency-work.tsx",
  "src/components/all-orders.tsx",
];

/** A tela própria do passo: o arquivo (ou os arquivos) que desenha as linhas. */
const LISTS: Record<string, string[]> = {
  "/app/booking": [
    "src/app/app/booking/_components/booking-lots-table.tsx",
    "src/app/app/booking/_components/gp-book.tsx",
  ],
  "/app/requests": ["src/app/app/requests/_list/requests-list.tsx"],
  "/app/replenishment": ["src/app/app/replenishment/page.tsx"],
  "/app/purchase-strategy": ["src/app/app/purchase-strategy/page.tsx"],
  "/app/supplier-requests": [
    "src/app/app/supplier-requests/page.tsx",
    "src/app/app/supplier-requests/_components/supplier-inquiries.tsx",
  ],
  "/app/product-registration": ["src/app/app/product-registration/page.tsx"],
  "/app/reviews": ["src/app/app/reviews/page.tsx"],
  "/app/production/booking-requests": [
    "src/app/app/production/booking-requests/page.tsx",
  ],
  "/app/portfolio": ["src/app/app/portfolio/page.tsx"],
  "/app/portfolio/plan": ["src/app/app/portfolio/plan/page.tsx"],
};

/** Listas de atividade fora do menu dos passos, com as mesmas colunas. */
const OTHER_LISTS = [
  "src/app/app/purchase-quotes/page.tsx",
  "src/app/app/sales-orders/page.tsx",
  "src/app/app/inventory/counts/page.tsx",
  "src/app/app/supplier-sheets/page.tsx",
];

const EXEMPT: Record<string, string> = {
  "/app/booking/selection":
    "itens a escolher: a linha sai da lista quando é escolhida ou recusada",
  "/app/inventory": "saldo do estoque: a linha não tem atividade",
  "/app/portfolio/panel": "painel do cliente: indicadores, sem atividade",
  "/app/finance": "só conta as pendências; os títulos têm vencimento",
  "/app/products": "só conta as pendências; a lista é o catálogo",
};

const PIECES: Record<string, RegExp> = {
  completude: /Completion(Td|Bar)\b/,
  // As telas que já diziam com quem está seguem com a peça delas.
  "com quem está":
    /Turn(Td|Badge)\b|turnTone\(|respCell\(|waitingWellmix|col\.(who|withWhom|responsible)"|ownerName/,
  prazo: /Sla(Td|Text)\b|data-registration-sla|bookClock/,
};

describe("tabelas de nível 1: completude, com quem está e prazo", () => {
  it("todo passo com tela própria está em LISTS ou em EXEMPT", () => {
    const missing = FLOW_STEPS.flatMap((s) => (s.href ? [s.href] : [])).filter(
      (href) => !(href in LISTS) && !(href in EXEMPT),
    );
    expect(missing).toEqual([]);
  });

  it("cada lista usa as três peças de situation-cells", () => {
    const files = [...STEP_TABLES, ...Object.values(LISTS).flat()].concat(
      OTHER_LISTS,
    );
    const wrong = files.flatMap((file) => {
      if (!existsSync(join(ROOT, file))) return [`${file}: não existe`];
      const text = read(file);
      return Object.entries(PIECES)
        .filter(([, piece]) => !piece.test(text))
        .map(([name]) => `${file}: falta ${name}`);
    });
    expect(wrong).toEqual([]);
  });

  it("quem usa os títulos padrão tem a célula da Completude", () => {
    const wrong: string[] = [];
    const walk = (dir: string) => {
      for (const entry of readdirSync(dir)) {
        const full = join(dir, entry);
        if (statSync(full).isDirectory()) walk(full);
        else if (entry.endsWith(".tsx")) {
          const text = readFileSync(full, "utf8");
          if (
            /<OrderStandardHeads\b/.test(text) &&
            !/<CompletionTd\b/.test(text) &&
            !/"completion"/.test(text)
          )
            wrong.push(relative(ROOT, full));
        }
      }
    };
    walk(join(ROOT, "src"));
    expect(wrong).toEqual([]);
  });
});

describe("situação da linha", () => {
  const act = (a: Partial<StepActivity>): StepActivity => ({
    key: "a",
    done: false,
    party: "supplier",
    dueAt: null,
    ...a,
  });

  it("conta só as obrigatórias e fica com a mais atrasada na ordem", () => {
    const s = situationOf([
      act({ done: true, stage: 0 }),
      act({ stage: 1, party: "agency", dueAt: "2026-12-30" }),
      act({ stage: 2, party: "wellmix", dueAt: "2026-12-20" }),
      act({ stage: 3, optional: true }),
    ]);
    expect(s.completion).toEqual({ done: 1, total: 3, percent: 33 });
    expect(s.party).toBe("agency");
    // O prazo é o de quem está com a vez, não o de quem vem depois.
    expect(s.dueAt).toBe("2026-12-30");
  });

  it("na mesma altura, primeiro quem vê e por último a que espera", () => {
    const list = [
      act({ party: "wellmix" }),
      act({ party: "supplier" }),
      act({ party: "agency", waiting: true }),
    ];
    expect(situationOf(list).party).toBe("wellmix");
    expect(situationOf(list, "supplier").party).toBe("supplier");
    expect(situationOf(list, "agency").party).toBe("wellmix");
  });

  it("tudo feito é 100% sem ninguém; sem atividade, nada a mostrar", () => {
    expect(situationOf([act({ done: true })])).toEqual({
      completion: completion(1, 1),
      party: null,
      dueAt: null,
    });
    expect(situationOf([act({ optional: true })]).completion).toBeNull();
  });
});

describe("prazo", () => {
  const now = new Date("2026-12-24T15:00:00Z");

  it("no dia vence hoje; no dia seguinte está atrasada", () => {
    expect(dueSla("2026-12-24", now).state).toBe("today");
    expect(dueSla("2026-12-22", now)).toEqual({ state: "late", days: 2 });
    expect(dueSla("2026-12-26", now)).toEqual({ state: "ok", days: 2 });
    expect(dueSla(null, now).state).toBe("none");
  });

  it("o prazo em horas atrasa na hora em que vence", () => {
    const at = "2026-12-24T14:00:00Z";
    expect(dueSla(at, now).state).toBe("today");
    expect(dueSla(at, now, true)).toEqual({ state: "late", days: 0 });
    expect(dueSla("2026-12-24T16:00:00Z", now, true).state).toBe("today");
  });
});

describe("completude da solicitação", () => {
  it("soma as etapas dos produtos e deixa a cancelada de fora", () => {
    expect(
      requestStagesCompletion([
        { key: "order", who: "supplier" },
        { key: "confirm", who: "customer" },
        { key: "none", who: null },
      ]),
    ).toEqual({ done: 4, total: 8, percent: 50 });
    expect(requestStagesCompletion([{ key: "none", who: null }])).toBeNull();
  });
});
