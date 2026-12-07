import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/*
 * Regra do valor em dinheiro (dono, 07/12/2026; docs/ARQUITETURA.md,
 * "Moeda antes do valor"): em toda tabela, quadro, formulário e texto, a
 * moeda vem primeiro e o valor depois ("RMB 23,68", colunas Moeda | Preço),
 * nunca o contrário ("23,68 RMB").
 *
 * Este teste procura, no código das telas e dos serviços, os jeitos de
 * escrever o valor antes da moeda que já apareceram no portal: o texto
 * montado (`${preço} ${moeda}`), o JSX (`{num(preço)} {x.currency}`) e a
 * lista que se junta (`[preço, moeda].join(" ")`). Achou um: ponha a moeda
 * antes (`${moeda} ${preço}`) ou use `formatMoney`, que já sai "R$ 1.234,56".
 */

const VALUE = String.raw`[^{}\x60]*(?:price|Price|amount|Amount|total|Total|value|Value|num\(|toLocaleString|toFixed|fmt\()[^{}\x60]*`;
const CURRENCY = String.raw`[^{}\x60]*(?:currency|Currency|moeda|Moeda)[^{}\x60]*`;

const PATTERNS: Array<[string, RegExp]> = [
  ["texto", new RegExp(String.raw`\$\{${VALUE}\}\s?\$\{${CURRENCY}\}`)],
  ["jsx", new RegExp(String.raw`\{${VALUE}\}\s\{${CURRENCY}\}`)],
  [
    "lista",
    new RegExp(String.raw`\[\s*${VALUE},\s*[\w.?]*(?:currency|Currency)\s*\]`),
  ],
];

function valueBeforeCurrency() {
  const files = execSync(
    `grep -rlE "currency|Currency|moeda" src --include=*.ts --include=*.tsx`,
  )
    .toString()
    .trim()
    .split("\n")
    .filter((f) => f && !f.startsWith("src/i18n/"));
  const found: string[] = [];
  for (const file of files) {
    readFileSync(file, "utf8")
      .split("\n")
      .forEach((line, i) => {
        for (const [kind, re] of PATTERNS)
          if (re.test(line)) found.push(`${file}:${i + 1} (${kind})`);
      });
  }
  return found;
}

describe("moeda antes do valor", () => {
  it("nenhum texto, JSX ou lista escreve o valor antes da moeda", () => {
    expect(valueBeforeCurrency()).toEqual([]);
  });
});
