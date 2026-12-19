import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/*
 * Regra das listas de seleção (dono, 05/12/2026; docs/ARQUITETURA.md,
 * "Listas de seleção com busca"): lista que vem do banco ou de uma API é
 * `<Select search>` (ou `<SearchSelect>`), que vira a lista com busca, em
 * ordem alfabética e que rola com as setas quando tem mais de 5 opções.
 *
 * Este teste procura todo <Select>/<select> sem `search` cujas opções saem
 * de um `.map(` sobre dados (não sobre uma constante em MAIÚSCULAS nem sobre
 * uma lista escrita ali). Lista nova assim reprova o teste: ponha `search`
 * nela ou, se for uma lista fixa do código (situações, sim/não, moedas,
 * anos), acrescente-a em FIXED_LISTS com o motivo.
 */

/** `arquivo|expressão do .map` das listas fixas, com o motivo. */
const FIXED_LISTS: Record<string, string> = {
  "src/components/demo-switcher.tsx|accounts": "contas de demonstração fixas",
  "src/components/payment-terms-editor.tsx|bases": "bases do prazo (código)",
  "src/components/orders-table.tsx|options": "filtros fixos da tabela",
  "src/components/orders-table.tsx|phaseGroups(phases | options | options":
    "fases do fluxo (código)",
  "src/components/partner-login-fix.tsx|Object.entries(texts.localeNames":
    "idiomas",
  "src/components/company-user-form.tsx|Object.entries(texts.localeNames":
    "idiomas",
  "src/components/booking-row-fields.tsx|options":
    "SaveSelect: listas curtas fixas do book (o SaveCombobox busca)",
  "src/components/booking-bulk-fill.tsx|options": "listas fixas do book",
  "src/components/import-flow-card.tsx|tpl.choices": "escolhas do modelo",
  "src/components/sankhya-purchase-history.tsx|sorts": "ordens da lista",
  "src/app/app/commissions/agreements/[id]/page.tsx|events":
    "eventos do pedido (código)",
  "src/app/app/purchase-quotes/_components/quote-answer-form.tsx|incoterms":
    "incoterms",
  "src/app/app/purchase-quotes/_components/quote-answer-form.tsx|currencyOptions":
    "moedas",
  "src/app/app/team/_components/team-access-editor.tsx|options.levels":
    "níveis (Analista a Diretor)",
  "src/app/app/team/_components/team-access-editor.tsx|options.divisions":
    "divisões (código)",
  "src/app/app/parties/_record/party-record.tsx|roles": "papéis do login",
  'src/app/app/orders/[id]/page.tsx|(["IOA", "ITJ", "NVT", "OTHER"] as const':
    "portos de chegada",
  "src/app/app/parties/page.tsx|options.statuses": "situações",
  "src/app/app/parties/page.tsx|options.logins": "contagem de logins",
  "src/app/app/parties/access/_components/screen-view.tsx|g.screens":
    "telas do portal (código)",
  "src/app/app/booking/lots/[id]/page.tsx|bookingLotMoves(lot.status":
    "situações do book",
  "src/app/app/portfolio/plan/[id]/page.tsx|statuses": "situações da ação",
  "src/app/app/portfolio/panel/_components/tabs.tsx|data.years": "anos",
  "src/app/app/portfolio/panel/page.tsx|data.years": "anos",
  "src/app/app/supplier-requests/_components/proposal-fields.tsx|currencies":
    "moedas",
  "src/app/app/supplier-requests/_components/proposal-fields.tsx|incoterms":
    "incoterms",
  "src/app/app/import/[batchId]/page.tsx|fields": "colunas da importação",
  'src/app/app/sourcing/_components/item-form.tsx|"promoted"':
    "situações do item",
};

/** Arquivos que definem o próprio campo (não são uso). */
const SKIP = new Set([
  "src/components/ui.tsx",
  "src/components/search-select.tsx",
]);

function dataListsWithoutSearch() {
  const files = execSync(`grep -rlE "<(Select|select)\\b" src --include=*.tsx`)
    .toString()
    .trim()
    .split("\n")
    .filter((f) => f && !SKIP.has(f));
  const found: string[] = [];
  for (const file of files) {
    const src = readFileSync(file, "utf8");
    const re = /<(Select|select)\b/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(src))) {
      const end = src.indexOf(`</${m[1]}>`, m.index);
      if (end < 0) continue;
      const block = src.slice(m.index, end);
      const openTag = block.slice(0, block.indexOf(">") + 1);
      if (/(^|\s)search(\s|=|\/?>|$)/.test(openTag)) continue;
      const maps = [
        ...block.matchAll(/([\w.?[\]()"' ,]+?)\s*\)?\s*\.map\(/g),
      ].map((x) => x[1].trim().slice(-50));
      const fromData = maps.filter(
        (x) =>
          !/(^|\.)[A-Z][A-Z0-9_]+$/.test(x.replace(/[?()]/g, "")) &&
          !/\]$/.test(x),
      );
      if (!fromData.length) continue;
      const key = `${file}|${fromData.join(" | ")}`;
      if (!(key in FIXED_LISTS)) {
        const line = src.slice(0, m.index).split("\n").length;
        found.push(`${file}:${line} (${fromData.join(" | ")})`);
      }
    }
  }
  return found;
}

describe("listas de seleção do banco ou de API", () => {
  it("usam <Select search> (ou estão em FIXED_LISTS, se forem fixas)", () => {
    expect(dataListsWithoutSearch()).toEqual([]);
  });
});

/*
 * O <datalist> do navegador (dono, 04/12/2026 e 16/12/2026) também está fora
 * do padrão: código escolhido de uma lista vai no `<Select search>` com
 * "Código - Nome"; texto aberto com sugestões vai no `SuggestInput`.
 */
function browserDataLists() {
  const files = execSync(
    `grep -rlE "<datalist|\\blist=" src --include=*.tsx || true`,
  )
    .toString()
    .trim()
    .split("\n")
    .filter(Boolean);
  const found: string[] = [];
  for (const file of files) {
    // Sem os comentários (o SuggestInput explica o <datalist> no dele).
    const src = readFileSync(file, "utf8").replace(
      /\/\*[\s\S]*?\*\/|\/\/.*$/gm,
      (c) => c.replace(/[^\n]/g, " "),
    );
    // `list=` de atributo HTML (não `list={list}` de componente, nem
    // `data-…-list=`): só nas tags de <input>/<Input>.
    for (const m of src.matchAll(
      /<datalist\b|<(input|Input)\b[^>]*?\slist=/g,
    )) {
      const line = src.slice(0, m.index).split("\n").length;
      found.push(`${file}:${line}`);
    }
  }
  return found;
}

describe("sem a lista do navegador (<datalist>)", () => {
  it("usa <Select search> (código) ou SuggestInput (texto aberto)", () => {
    expect(browserDataLists()).toEqual([]);
  });
});
