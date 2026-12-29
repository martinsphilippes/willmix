import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { dictionaries } from "@/i18n/dictionaries";
import { ITEM_HISTORY_ACTIONS } from "@/lib/item-history";

/*
 * A tela de último nível, a de um item com atividades a fazer, tem à direita
 * o histórico e a conversa (dono, 28/12/2026; docs/ARQUITETURA.md, "Histórico
 * e conversa à direita"). Este teste olha todas as telas de um item (as com
 * `[…]` no endereço): ou têm a coluna, ou estão na lista abaixo com o motivo.
 */

const pages = execSync("find src/app/app -name page.tsx")
  .toString()
  .split("\n")
  .filter((f) => f.includes("["))
  .map((f) => f.replace("src/app/app/", "").replace("/page.tsx", ""));

const MOVED = "endereço antigo, só leva a outra tela";
const REGISTRY = "cadastro ou configuração, não uma atividade";
const PARKED = "tela fora do menu até o Mapa chegar nela (docs/GO_LIVE.md)";

const NO_SIDE: Record<string, string> = {
  "flow/[block]": "Overview do bloco",
  "flow/[block]/[step]": "lista do passo",
  "flow/[block]/[step]/[order]":
    "a coluna está em src/components/flow-order-step.tsx",
  "orders/[id]": "só acompanha o pedido: o trabalho fica nas telas dos passos",
  "orders/[id]/invoice": "documento para imprimir",
  "orders/[id]/die-cut": MOVED,
  "orders/[id]/purchase-sheet": MOVED,
  "booking/invite/[itemId]": MOVED,
  "supplier-requests/invites/[id]": MOVED,
  "suppliers/[id]/orders/[orderId]": MOVED,
  "suppliers/[id]": MOVED,
  "import/[batchId]": MOVED,
  "replenishment/product/[id]": "a mesma tela de requests/[id]",
  "replenishment/batch/[groupId]": "a mesma tela de requests/batch/[groupId]",
  "booking/gp/[id]": "acompanhamento do GP depois do envio, sem atividade",
  "booking/batch/[id]": "andamento de uma carga de vários books",
  "products/import/[batchId]": "resultado de uma importação",
  "products/[id]": REGISTRY,
  "products/[id]/tax": REGISTRY,
  "parties/[id]": REGISTRY,
  "team/[id]": REGISTRY,
  "customers/[id]": REGISTRY,
  "customers/[id]/edit": REGISTRY,
  "customers/[id]/orders/[orderId]": "consulta de uma venda do Sankhya",
  "payment-conditions/[id]": REGISTRY,
  "commissions/agreements/[id]": REGISTRY,
  "portfolio/groups/[id]": REGISTRY,
  "registry/[kind]": REGISTRY,
  "registry/family/[code]": REGISTRY,
  "project-management/[tab]": "abas da Gestão do projeto",
  "explore/[id]": "vitrine do cliente",
  "marketing/[id]": PARKED,
  "sourcing/items/[id]": PARKED,
  "sourcing/visits/[id]": PARKED,
};

/** Só o histórico: a tela é interna ou fala com vários de uma vez. */
const NO_CHAT: Record<string, string> = {
  "inventory/counts/[id]": "contagem interna da Wellmix",
  "purchase-strategy/sends/[id]":
    "vai a vários fornecedores: a conversa fica em cada Pre-order",
};

const read = (page: string) =>
  readFileSync(`src/app/app/${page}/page.tsx`, "utf8");

describe("histórico e conversa à direita", () => {
  it("toda tela de item tem a coluna da direita, ou o motivo de não ter", () => {
    const missing = pages.filter(
      (p) => !NO_SIDE[p] && !/<ItemLayout|data-item-side|<aside/.test(read(p)),
    );
    // A encomenda monta a coluna na peça das telas de detalhe.
    expect(missing.filter((p) => !/\bside=\{/.test(read(p)))).toEqual([]);
  });

  it("a coluna traz o histórico e a conversa", () => {
    const wrong = pages.filter((p) => {
      if (NO_SIDE[p]) return false;
      const text = read(p);
      const history = /History|Timeline|orderItemSide/.test(text);
      const chat = /[cC]hat|orderItemSide/.test(text);
      return !history || (!chat && !NO_CHAT[p]);
    });
    expect(wrong).toEqual([]);
  });

  it("as listas de exceção só citam telas que existem", () => {
    for (const p of [...Object.keys(NO_SIDE), ...Object.keys(NO_CHAT)])
      expect(pages, p).toContain(p);
  });

  it("o passo do pedido segue com a coluna", () => {
    const step = readFileSync("src/components/flow-order-step.tsx", "utf8");
    expect(step).toContain("data-flow-order-side");
    expect(step).toContain("{historyCard}");
    expect(step).toContain("{chatCards}");
  });

  it("toda ação do histórico tem texto nas três línguas", () => {
    for (const action of Object.values(ITEM_HISTORY_ACTIONS).flat())
      for (const dictionary of Object.values(dictionaries))
        expect(dictionary, action).toHaveProperty([
          `itemHistory.action.${action}`,
        ]);
  });
});
