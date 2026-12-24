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

/*
 * Código do produto em cinza (P17): a célula que escreve o nome de um produto
 * traz o código Wellmix embaixo (`ItemName` com `code`, `ItemCode` ou a
 * linha em cinza). Tabela nova sem ele reprova; quando a
 * tabela já tem a coluna Código, ou o que ela lista ainda não é um produto do
 * cadastro, o arquivo entra em WITHOUT_CODE com o motivo.
 */
const WITHOUT_CODE: Record<string, string> = {
  "src/app/app/_party-accounts/sale-sheet.tsx": "tem a coluna Código",
  "src/app/app/orders/[id]/page.tsx": "tem a coluna Código",
  "src/app/app/orders/[id]/purchase-order/page.tsx": "tem a coluna Código",
  "src/app/app/requests/_details/details-view.tsx": "tem a coluna Código",
  "src/app/app/sales-orders/[id]/page.tsx": "tem a coluna Código",
  "src/app/app/booking/_components/gp-book.tsx": "item do Book, sem produto",
  "src/app/app/supplier-requests/[id]/order/page.tsx":
    "produto que ficou fora do pedido, ainda sem cadastro",
  "src/app/app/products/import/[batchId]/page.tsx":
    "produto que a planilha está criando",
  "src/app/app/commissions/_components/memory.tsx":
    "o cálculo gravado traz só o nome",
  "src/app/app/company-users/page.tsx": "nome de pessoa",
  // Cotação de compra (Backlog): mudança a combinar com o dono antes.
  "src/app/app/purchase-quotes/[id]/page.tsx": "Backlog",
  "src/app/app/purchase-quotes/_components/quote-answer-summary.tsx": "Backlog",
  "src/app/app/purchase-quotes/_components/quote-proposal-form.tsx": "Backlog",
  "src/app/app/purchase-quotes/_components/quote-round.tsx": "Backlog",
};

/** O nome de um produto escrito na célula (`{r.productName}` e parecidos). */
const PRODUCT_TEXT =
  /[>}]\s*\{\s*(?:productNameText\(t,|realName\(|[\w.?]*(?:productName|itemName|\.product|product\??\.name|\b(?:i|l|item)\.name)\b(?!\s*[?.(&]*\s*(?:\?\s*\(|\.\w)))/;
const HAS_CODE = /\b(?:ItemName|ItemCode|sku|code)\b|[a-z]Sku\b|[a-z]Code\b/;

function productCellsWithoutCode(): string[] {
  const files = execSync(
    `grep -rlE "<Td\\b" src/app src/components --include=*.tsx`,
  )
    .toString()
    .split("\n")
    .filter(Boolean);
  const found: string[] = [];
  for (const file of files) {
    const src = readFileSync(file, "utf8");
    for (const m of src.matchAll(/<Td\b[\s\S]*?<\/Td>/g)) {
      const cell = m[0].replace(/<PhotoGallery[\s\S]*?\/>/g, "");
      if (!PRODUCT_TEXT.test(cell) || HAS_CODE.test(cell)) continue;
      const line = src.slice(0, m.index).split("\n").length;
      found.push(`${file}:${line}`);
    }
  }
  return found;
}

describe("código do produto em cinza (P17)", () => {
  const cells = productCellsWithoutCode();
  const fileOf = (cell: string) => cell.replace(/:\d+$/, "");

  it("a célula com o nome do produto traz o código (ou está em WITHOUT_CODE)", () => {
    expect(cells.filter((c) => !WITHOUT_CODE[fileOf(c)])).toEqual([]);
  });

  it("WITHOUT_CODE só lista o que ainda existe", () => {
    const files = new Set(cells.map(fileOf));
    expect(Object.keys(WITHOUT_CODE).filter((f) => !files.has(f))).toEqual([]);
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
