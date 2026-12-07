import { test as base, expect } from "@playwright/test";

export * from "@playwright/test";

/*
 * Moeda antes do valor (dono, 07/12/2026; docs/ARQUITETURA.md, "Moeda antes
 * do valor"): em toda tela, "RMB 23,68", nunca "23,68 RMB". Todo teste de
 * ponta a ponta importa `test` daqui; um observador em cada página lê o
 * texto à vista (também o que muda depois de carregar) e anota todo número
 * seguido de uma moeda que não vem seguida de outro número. Assim pega o
 * texto corrido ("1,25 USD") e as colunas vizinhas na ordem errada
 * ("Preço | Moeda" vira "1,25 USD" no texto da linha), sem pegar a ordem
 * certa ("MOQ | Moeda | Preço" vira "1.000 USD 1,25"). No fim do teste, a
 * lista tem de estar vazia.
 *
 * Fora da conferência: o que a pessoa digita (campos e listas de seleção) e
 * o que estiver dentro de `[data-no-money-check]`.
 */

const CURRENCY =
  "USD|RMB|BRL|CNY|EUR|US\\$|R\\$|CN¥|¥|€|reais|dólares|dollars|雷亚尔|美元|人民币|欧元";

/** Número seguido de moeda, sem número logo depois da moeda. */
export const VALUE_BEFORE_CURRENCY = new RegExp(
  `(?<![\\w.,#/$¥€])\\d[\\d.,]*\\s*(?:${CURRENCY})(?![\\w$])(?!\\s*[-+]?\\d)`,
  "u",
);

function observer(currencyPattern: string) {
  const re = new RegExp(
    `(?<![\\w.,#/$¥€])\\d[\\d.,]*\\s*(?:${currencyPattern})(?![\\w$])(?!\\s*[-+]?\\d)`,
    "gu",
  );
  const skip = new Set([
    "SCRIPT",
    "STYLE",
    "SELECT",
    "OPTION",
    "TEXTAREA",
    "NOSCRIPT",
  ]);
  const seen = new Set<string>();
  const check = () => {
    if (!document.body) return;
    const parts: string[] = [];
    const walker = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_TEXT,
      {
        acceptNode(node) {
          for (let el = node.parentElement; el; el = el.parentElement) {
            if (skip.has(el.tagName) || el.hasAttribute("data-no-money-check"))
              return NodeFilter.FILTER_REJECT;
          }
          return node.textContent?.trim()
            ? NodeFilter.FILTER_ACCEPT
            : NodeFilter.FILTER_REJECT;
        },
      },
    );
    for (let n = walker.nextNode(); n; n = walker.nextNode())
      parts.push(n.textContent!.trim());
    const text = parts.join(" ");
    for (const m of text.matchAll(re)) {
      const at = m.index ?? 0;
      const snippet = text.slice(Math.max(0, at - 40), at + m[0].length + 20);
      const key = `${location.pathname}|${snippet}`;
      if (seen.has(key)) continue;
      seen.add(key);
      (
        window as unknown as { __wmMoneyOrder?: (v: string) => void }
      ).__wmMoneyOrder?.(
        `${location.pathname}${location.search}: …${snippet}…`,
      );
    }
  };
  let timer: ReturnType<typeof setTimeout> | undefined;
  const later = () => {
    clearTimeout(timer);
    timer = setTimeout(check, 250);
  };
  const start = () => {
    new MutationObserver(later).observe(document.documentElement, {
      subtree: true,
      childList: true,
      characterData: true,
    });
    later();
  };
  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", start);
  else start();
}

export const test = base.extend<{ moneyOrder: void }>({
  moneyOrder: [
    async ({ context }, use) => {
      const found: string[] = [];
      await context.exposeFunction("__wmMoneyOrder", (v: string) => {
        if (!found.includes(v)) found.push(v);
      });
      await context.addInitScript(observer, CURRENCY);
      await use();
      expect(
        found,
        "valor antes da moeda na tela (use moeda antes do valor)",
      ).toEqual([]);
    },
    { auto: true },
  ],
});
