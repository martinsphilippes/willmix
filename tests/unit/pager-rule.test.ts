import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  DEFAULT_PAGE_SIZE,
  PAGE_SIZES,
  parsePageSize,
} from "@/lib/table-tools";

/*
 * Paginação igual em toda tabela (dono, 21/12/2026; docs/ARQUITETURA.md, de
 * mesmo nome, padrão P2 de docs/LIMPEZA_GO_LIVE.md): o rodapé é um só, o
 * `Pager` (src/components/pager.tsx), pela `TableTools` (tabela no
 * navegador), pelo `ServerPager` (lista do servidor) ou direto na tela que
 * filtra sozinha. Este teste procura rodapé feito à mão (as setas ‹ › ou
 * "Página X de Y") e lista do servidor sem as linhas por página escolhidas.
 */

/** A marca do rodapé feito à mão: a seta de voltar a página ou "Página X de Y". */
const MARK = /‹|\bpageOf\b|page\.of"/;

/** Arquivos com a marca que não são o rodapé de uma tabela. */
const ALLOWED: Record<string, string> = {
  "src/components/pager.tsx": "a peça",
  "src/components/date-range-picker.tsx": "troca o mês do calendário",
  "src/components/product-browser.tsx":
    "produtos em cards no seletor pela lupa, não é tabela",
  "src/app/app/orders/calendar/page.tsx": "troca o mês do calendário",
};

const list = (command: string) =>
  execSync(command).toString().split("\n").filter(Boolean);

/** O código sem os comentários (a seta citada num comentário não conta). */
const code = (file: string) =>
  readFileSync(file, "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "");

describe("paginação igual em toda tabela (P2)", () => {
  it("nenhuma tela faz o rodapé de página à mão", () => {
    const files = list(
      `grep -rlE "‹|pageOf|page[.]of" src/app/app src/components --include=*.tsx`,
    );
    expect(files.filter((f) => !ALLOWED[f] && MARK.test(code(f)))).toEqual([]);
  });

  it("ALLOWED só lista o que ainda existe", () => {
    for (const f of Object.keys(ALLOWED)) expect(code(f)).toMatch(MARK);
  });

  it("a lista do servidor lê as linhas por página escolhidas no aparelho", () => {
    const pagers = list(
      `grep -rl "<ServerPager" src/app/app src/components --include=*.tsx`,
    );
    const without = pagers.filter(
      (f) =>
        // Catálogo do cliente em cards: sem linhas por página.
        f !== "src/app/app/explore/page.tsx" &&
        !readFileSync(f, "utf8").includes("currentPageSize()"),
    );
    expect(without).toEqual([]);
  });

  it("a escolha é 15, 25 ou 50; outro valor vira o padrão", () => {
    for (const size of PAGE_SIZES)
      expect(parsePageSize(String(size))).toBe(size);
    for (const bad of [undefined, null, "", "10", "abc", "5000", "-15"])
      expect(parsePageSize(bad)).toBe(DEFAULT_PAGE_SIZE);
  });
});
