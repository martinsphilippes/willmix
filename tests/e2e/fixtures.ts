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
 * Incoterm antes da moeda (dono, 07/12/2026): "FOB USD 1,25", nunca
 * "USD 1,25 FOB" nem "USD FOB"; o observador anota também a moeda (com ou
 * sem o valor) seguida de um Incoterm.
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

const INCOTERMS = "EXW|FOB|FCA|CIF|CFR|CPT|CIP|DAP|DPU|DDP|FAS";

/*
 * O Incoterm que abre um rótulo ("FOB do pedido", "FOB: US$ 37.390") ou vem
 * com a moeda logo depois ("FOB USD 1,25") está na ordem certa, mesmo com o
 * valor do campo vizinho antes dele.
 */
const LABEL_AHEAD = `(?!\\s*(?:do|da|dos|das|de|of|:)(?![\\w$]))(?!\\s*(?:${CURRENCY}))`;

/** Moeda (com ou sem o valor) seguida de um Incoterm. */
export const CURRENCY_BEFORE_INCOTERM = new RegExp(
  `(?<![\\w$])(?:${CURRENCY})(?:\\s*[-+]?\\d[\\d.,]*)?[\\s·|]*(?:${INCOTERMS})\\b${LABEL_AHEAD}`,
  "u",
);

function observer([currencyPattern, incotermPattern]: readonly [
  string,
  string,
]) {
  const res = [
    new RegExp(
      `(?<![\\w.,#/$¥€])\\d[\\d.,]*\\s*(?:${currencyPattern})(?![\\w$])(?!\\s*[-+]?\\d)`,
      "gu",
    ),
    new RegExp(
      `(?<![\\w$])(?:${currencyPattern})(?:\\s*[-+]?\\d[\\d.,]*)?[\\s·|]*(?:${incotermPattern})\\b(?!\\s*(?:do|da|dos|das|de|of|:)(?![\\w$]))(?!\\s*(?:${currencyPattern}))`,
      "gu",
    ),
  ];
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
    for (const m of res.flatMap((re) => [...text.matchAll(re)])) {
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

/*
 * Uma busca só por tela (dono, 21/12/2026; docs/LIMPEZA_GO_LIVE.md, P3): a
 * busca da tela (o campo `q` ou o campo de busca de um filtro por endereço)
 * não aparece junto com outra busca da tela nem com a busca de uma tabela
 * (`[data-table-search]`). Várias tabelas, cada uma com a sua busca e sem a
 * busca da tela (a página do pedido), não contam. Fica de fora o que estiver
 * dentro de `[data-no-search-check]` (com o motivo no código).
 */
function searchObserver() {
  const seen = new Set<string>();
  const visible = (el: Element) => {
    const box = (el as HTMLElement).getBoundingClientRect();
    return (
      box.width > 0 &&
      box.height > 0 &&
      getComputedStyle(el as HTMLElement).visibility !== "hidden"
    );
  };
  const check = () => {
    if (!document.body) return;
    const boxes = Array.from(
      document.querySelectorAll(
        '[data-table-search], input[name="q"], form[method="get"] input[type="search"]',
      ),
    ).filter(
      (el, i, all) =>
        all.indexOf(el) === i &&
        !el.closest("[data-no-search-check], dialog, [role=dialog]") &&
        visible(el),
    );
    const tables = boxes.filter((el) => el.hasAttribute("data-table-search"));
    const pageSearches = boxes.length - tables.length;
    if (!pageSearches || boxes.length < 2) return;
    const key = `${location.pathname}${location.search}`;
    if (seen.has(key)) return;
    seen.add(key);
    const names = boxes
      .map(
        (el) =>
          el.getAttribute("name") ||
          (el.hasAttribute("data-table-search") ? "tabela" : el.tagName),
      )
      .join(", ");
    (
      window as unknown as { __wmTwoSearches?: (v: string) => void }
    ).__wmTwoSearches?.(`${key}: ${boxes.length} buscas (${names})`);
  };
  let timer: ReturnType<typeof setTimeout> | undefined;
  const later = () => {
    clearTimeout(timer);
    timer = setTimeout(check, 400);
  };
  const start = () => {
    new MutationObserver(later).observe(document.documentElement, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["class", "hidden", "style"],
    });
    later();
  };
  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", start);
  else start();
}

export const test = base.extend<{ moneyOrder: void; oneSearch: void }>({
  oneSearch: [
    async ({ context }, use) => {
      const found: string[] = [];
      await context.exposeFunction("__wmTwoSearches", (v: string) => {
        if (!found.includes(v)) found.push(v);
      });
      await context.addInitScript(searchObserver);
      await use();
      expect(
        found,
        "mais de uma busca na mesma tela (uma busca só por tela, P3)",
      ).toEqual([]);
    },
    { auto: true },
  ],
  moneyOrder: [
    async ({ context }, use) => {
      const found: string[] = [];
      await context.exposeFunction("__wmMoneyOrder", (v: string) => {
        if (!found.includes(v)) found.push(v);
      });
      await context.addInitScript(observer, [CURRENCY, INCOTERMS] as const);
      await use();
      expect(
        found,
        "valor antes da moeda ou moeda antes do Incoterm na tela (Incoterm, moeda e valor, nessa ordem)",
      ).toEqual([]);
    },
    { auto: true },
  ],
});
