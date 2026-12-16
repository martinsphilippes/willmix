import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/*
 * Setas entre os campos em todo formulário (dono, 08/12/2026; docs/ARQUITETURA.md,
 * "Setas entre os campos"). A regra vale sozinha para todo campo, também os que
 * vão nascer, porque um ouvinte só (`ArrowNav`) fica no layout raiz. Este teste
 * garante que nada novo a desligue sem passar por aqui:
 *   - o layout raiz monta o `ArrowNav` e não há outro layout raiz (`<html>`);
 *   - `data-no-arrow-nav` (campo fora da regra) só com o motivo em OPT_OUTS;
 *   - quem trata as setas no próprio campo (listas com busca, a tabela do
 *     book) está em ARROW_HANDLERS, com o motivo: um componente novo que pegar
 *     as setas para si reprova até ser revisto;
 *   - nenhum tratador de teclado corta o caminho do evento das setas
 *     (`stopPropagation` junto com uma seta), o que esconderia a seta do ouvinte.
 * O E2E (`tests/e2e/arrow-nav.spec.ts`) confere o comportamento nas telas.
 */

/** Arquivo → por que fica fora da regra das setas. */
const OPT_OUTS: Record<string, string> = {};

/** Arquivo → por que trata as setas no próprio campo. */
const ARROW_HANDLERS: Record<string, string> = {
  "src/components/arrow-nav.tsx": "o próprio ouvinte das setas",
  "src/lib/arrow-nav.ts": "as regras do ouvinte",
  "src/components/search-select.tsx":
    "lista com busca: ↑ ↓ andam nas opções (← → saem pelo ouvinte)",
  "src/components/search-picker.tsx":
    "busca com opções: ↑ ↓ andam nas opções (← → saem pelo ouvinte)",
  "src/components/suggest-input.tsx":
    "campo com sugestões: ↑ ↓ andam nas sugestões (← → saem pelo ouvinte)",
  "src/components/filter-combobox.tsx":
    "filtro com opções: ↑ ↓ andam nas opções (← → saem pelo ouvinte)",
  "src/components/booking-row-fields.tsx":
    "busca da célula do book: ↑ ↓ andam nas opções",
  "src/components/booking-bulk-fill.tsx":
    "tabela do book: ↑ ↓ vão para a mesma coluna na linha vizinha, como planilha (23/11/2026)",
  "src/app/app/purchase-quotes/_components/material-picker.tsx":
    "materiais da cotação: ↑ ↓ andam nas opções",
  "src/lib/project-management/plataforma-html.ts":
    "Gestão do projeto: página própria num iframe (outro documento, gerado por scripts/project-management-html.mjs)",
};

const list = (cmd: string) =>
  execSync(cmd).toString().trim().split("\n").filter(Boolean);

describe("setas entre os campos", () => {
  it("o layout raiz monta o ouvinte das setas, e é o único layout raiz", () => {
    const root = readFileSync("src/app/layout.tsx", "utf8");
    expect(root).toMatch(
      /import \{ ArrowNav \} from "@\/components\/arrow-nav"/,
    );
    expect(root).toMatch(/<ArrowNav\s*\/>/);
    const roots = list(
      `grep -rlE "^\\s*<html(\\s|>|$)" src/app --include=*.tsx`,
    );
    expect(roots).toEqual(["src/app/layout.tsx"]);
  });

  it("nenhum campo fica fora da regra sem o motivo (data-no-arrow-nav)", () => {
    const files = list(
      `grep -rl "data-no-arrow-nav" src --include=*.tsx --include=*.ts || true`,
    ).filter((f) => f !== "src/components/arrow-nav.tsx");
    expect(files.filter((f) => !(f in OPT_OUTS))).toEqual([]);
  });

  it("quem trata as setas no próprio campo está na lista, com o motivo", () => {
    const files = list(
      `grep -rlE "Arrow(Up|Down|Left|Right)" src --include=*.tsx --include=*.ts`,
    );
    expect(files.filter((f) => !(f in ARROW_HANDLERS))).toEqual([]);
  });

  it("nenhum tratador de teclado esconde as setas do ouvinte (stopPropagation)", () => {
    const files = list(
      `grep -rlE "stopPropagation" src --include=*.tsx --include=*.ts`,
    );
    const found: string[] = [];
    for (const file of files) {
      const src = readFileSync(file, "utf8");
      // Cada stopPropagation com uma seta ou um teclado inteiro ("onKeyDown"
      // que corta tudo, sem olhar a tecla) num raio de 12 linhas antes.
      const lines = src.split("\n");
      lines.forEach((line, i) => {
        if (!line.includes("stopPropagation")) return;
        const before = lines.slice(Math.max(0, i - 12), i).join("\n");
        const keyboard = /onKeyDown|keydown/.test(before);
        if (!keyboard) return;
        const arrows = /Arrow(Up|Down|Left|Right)/.test(before);
        const keyChecked = /\.key\s*===?\s*["']/.test(before);
        if (arrows || !keyChecked) found.push(`${file}:${i + 1}`);
      });
    }
    expect(found).toEqual([]);
  });
});
