import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/*
 * Regra das ações da linha (dono, 21/12/2026; docs/ARQUITETURA.md, "Tabelas:
 * ações à direita, nome que leva ao item e código em cinza", padrão P15 de
 * docs/LIMPEZA_GO_LIVE.md): os ícones de uma linha de tabela (abrir o item,
 * abrir o chat do produto ou do item) ficam na última coluna, presa à
 * direita, a `ActionsTd` de `src/components/table-parts.tsx`, para quem vê
 * não precisar rolar até o fim das colunas.
 *
 * Este teste procura todo ícone da linha (`<OpenLink>`, `<ChatOpenButton>`,
 * `<ProductChatButton>`) dentro de uma `<Td>`/`<td>` comum. Tabela nova assim
 * reprova: ponha os ícones numa `ActionsTd` (cabeçalho `ActionsTh`) ou, se o
 * ícone estiver numa célula que não é a das ações da linha (um quadro dentro
 * da célula, uma lista aninhada), acrescente-o em OUTSIDE_ROW com o motivo.
 */

/** `arquivo|ícone` das células que não são as ações da linha, com o motivo. */
const OUTSIDE_ROW: Record<string, string> = {};

const ICON = /<(OpenLink|ChatOpenButton|ProductChatButton)\b/g;

function iconsInPlainCells(): string[] {
  const files = execSync(
    `grep -rlE "<(OpenLink|ChatOpenButton|ProductChatButton)\\b" src --include=*.tsx`,
  )
    .toString()
    .split("\n")
    .filter(Boolean);
  const found: string[] = [];
  for (const file of files) {
    const src = readFileSync(file, "utf8");
    for (const m of src.matchAll(ICON)) {
      const before = src.slice(0, m.index);
      const open = Math.max(
        before.lastIndexOf("<Td"),
        before.lastIndexOf("<td"),
      );
      const actions = before.lastIndexOf("<ActionsTd");
      const close = Math.max(
        before.lastIndexOf("</Td>"),
        before.lastIndexOf("</td>"),
      );
      // Dentro de uma célula comum: a última célula aberta antes do ícone
      // não foi fechada e não é a das ações.
      if (open > close && open > actions) {
        const key = `${file}|${m[1]}`;
        if (OUTSIDE_ROW[key]) continue;
        found.push(`${file}:${before.split("\n").length} ${m[1]}`);
      }
    }
  }
  return found;
}

describe("ações da linha presas à direita (P15)", () => {
  it("os ícones da linha ficam na ActionsTd (ou estão em OUTSIDE_ROW)", () => {
    expect(iconsInPlainCells()).toEqual([]);
  });

  it("OUTSIDE_ROW só lista o que ainda existe", () => {
    for (const key of Object.keys(OUTSIDE_ROW)) {
      const [file, icon] = key.split("|");
      expect(readFileSync(file, "utf8")).toContain(`<${icon}`);
    }
  });
});

describe("peças da tabela", () => {
  it("a coluna de ações é presa à direita e o código do produto fica em cinza", () => {
    const parts = readFileSync("src/components/table-parts.tsx", "utf8");
    expect(parts).toContain("sticky right-0");
    expect(parts).toContain("data-row-actions");
    expect(parts).toContain("data-item-code");
    // O realce da linha chega à célula presa (fundo opaco).
    expect(readFileSync("src/components/ui.tsx", "utf8")).toMatch(
      /export const rowClass = "group\/row /,
    );
  });
});
