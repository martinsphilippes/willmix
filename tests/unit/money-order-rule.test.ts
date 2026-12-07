import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/*
 * Regra do valor em dinheiro (dono, 07/12/2026; docs/ARQUITETURA.md,
 * "Moeda antes do valor"): em toda tabela, quadro, formulário e texto, a
 * moeda vem primeiro e o valor depois ("RMB 23,68", colunas Moeda | Preço),
 * nunca o contrário ("23,68 RMB").
 *
 * Este teste lê o código (cada arquivo inteiro, com as quebras de linha
 * juntadas, para pegar o JSX escrito em várias linhas) e reprova os jeitos de
 * pôr o valor antes da moeda:
 *   - texto: `${preço} ${moeda}`;
 *   - jsx: `{num(preço)} {x.currency}` (também `{" "}` entre os dois);
 *   - lista: `[preço, moeda].join(" ")`;
 *   - colunas: "price", "currency" numa lista de colunas ou de campos, ou
 *     `key: "price"` antes de `key: "currency"`;
 *   - quadro: `label={…preço…}` e o seguinte `label={…moeda…}`;
 *   - formulário: o campo `name="price"` (ou amount, value…) e logo depois
 *     o `name="currency"`;
 *   - tradução: `{preço} {currency}`, "1 {currency}", "{n} 雷亚尔"…
 *   - cabeçalho de CSV: "Preço;Moeda" (o certo é "Moeda;Preço").
 * O teste do E2E (`tests/e2e/fixtures.ts`) confere o texto das telas.
 * Achou um: ponha a moeda antes ou use `formatMoney`, que já sai
 * "R$ 1.234,56". Exceção de verdade (o valor não é dinheiro): ALLOWED.
 */

/** `arquivo|tipo|trecho` que não é dinheiro, com o motivo. */
const ALLOWED: Record<string, string> = {};

const PRICE_WORD = String.raw`(?:price|Price|amount|Amount|total|Total|value|Value|fob|Fob|exw|Exw|cost|Cost|preco|valor|received|Received|paid|Paid|due|Due)`;
const CUR_WORD = String.raw`(?:currenc|Currenc|moeda|Moeda)`;
const VALUE = String.raw`[^{}\x60]*(?:price|Price|amount|Amount|total|Total|value|Value|num\(|toLocaleString|toFixed|fmt\(|[mM]oney\(|[sS]um\()[^{}\x60]*`;
const CURRENCY = String.raw`[^{}\x60]*${CUR_WORD}[^{}\x60]*`;

const CODE_PATTERNS: Array<[string, RegExp]> = [
  ["texto", new RegExp(String.raw`\$\{${VALUE}\}\s?\$\{${CURRENCY}\}`, "g")],
  [
    "jsx",
    new RegExp(
      String.raw`\{${VALUE}\}(?:\s|\{" "\}|&nbsp;)*\{${CURRENCY}\}`,
      "g",
    ),
  ],
  [
    "lista",
    new RegExp(
      String.raw`\[\s*${VALUE},\s*[\w.?]*${CUR_WORD}\s*\](?:\s*\.filter\([^)]*\))?\s*\.join`,
      "g",
    ),
  ],
  [
    "colunas",
    new RegExp(
      String.raw`["'\x60]\w*${PRICE_WORD}\w*["'\x60]\s*,\s*["'\x60]\w*${CUR_WORD}\w*["'\x60]`,
      "g",
    ),
  ],
  [
    "colunas",
    new RegExp(
      String.raw`\b(?:key|field|id|col|column)\s*:\s*["'\x60]\w*${PRICE_WORD}\w*["'\x60][^{}]*\}\s*,\s*\{[^{}]*?\b(?:key|field|id|col|column)\s*:\s*["'\x60]\w*${CUR_WORD}\w*["'\x60]`,
      "g",
    ),
  ],
  [
    "quadro",
    new RegExp(
      String.raw`label=\{[^{}]*${PRICE_WORD}[^{}]*\}(?:(?!label=)[\s\S]){0,600}?label=\{[^{}]*${CUR_WORD}[^{}]*\}`,
      "g",
    ),
  ],
  [
    "formulário",
    new RegExp(
      String.raw`\sname=\{?["'\x60](?!value["'\x60])\w*${PRICE_WORD}\w*["'\x60]\}?(?:(?!\sname=)[\s\S]){0,800}?\sname=\{?["'\x60]\w*${CUR_WORD}\w*["'\x60]`,
      "g",
    ),
  ],
];

/*
 * Incoterm antes da moeda (dono, 07/12/2026): onde aparecem juntos, a ordem é
 * Incoterm | Moeda | Valor ("FOB USD 1,25"), nunca a moeda ou o preço antes
 * do Incoterm. Os mesmos jeitos de escrever, com o Incoterm depois.
 */
const INCO = String.raw`(?:incoterm|Incoterm|INCOTERM)`;
const MONEY_WORD = String.raw`(?:${CUR_WORD}|price|Price|preco|valor)`;
const STR = String.raw`["'\x60]\w*["'\x60]`;
const INCOTERM_PATTERNS: Array<[string, RegExp]> = [
  [
    "incoterm-texto",
    new RegExp(
      String.raw`\$\{${CURRENCY}\}[^\x60]{0,80}?\$\{[^{}\x60]*${INCO}[^{}\x60]*\}`,
      "g",
    ),
  ],
  [
    "incoterm-colunas",
    new RegExp(
      String.raw`["'\x60]\w*${MONEY_WORD}\w*["'\x60](?:\s*,\s*${STR}){0,4}\s*,\s*["'\x60]\w*${INCO}\w*["'\x60]`,
      "g",
    ),
  ],
  [
    "incoterm-quadro",
    new RegExp(
      String.raw`label=\{[^{}]*${MONEY_WORD}[^{}]*\}(?:(?!label=\{[^{}]*${INCO})(?!</(?:form|table|dl)>)[\s\S]){0,1500}?label=\{[^{}]*${INCO}[^{}]*\}`,
      "g",
    ),
  ],
  [
    "incoterm-formulário",
    new RegExp(
      String.raw`\sname=\{?["'\x60](?:currency|price)["'\x60]\}?(?:(?!</form>)(?!name=\{?["'\x60]incoterm)[\s\S]){0,2500}?\sname=\{?["'\x60]incoterm["'\x60]`,
      "g",
    ),
  ],
];

const I18N_INCOTERM_PATTERNS: Array<[string, RegExp]> = [
  [
    "incoterm-tradução",
    /\{(?:currency|cur|ccy|price|value|amount|total)\}[^"\n{]{0,20}\{incoterm\}/g,
  ],
  [
    "incoterm-cabeçalho",
    /(?:Moeda|Currency|币种|货币|Preço|Price|价格|单价)[^;"\n]{0,30};(?:[^;"\n]{0,30};){0,3}(?:Incoterm|INCOTERM|贸易术语)/g,
  ],
];

const I18N_PATTERNS: Array<[string, RegExp]> = [
  [
    "cabeçalho",
    /(?:Preço|Valor|Price|Amount|Value|FOB|价格|单价|金额|采购价|总金额)[^;"\n]{0,30};(?:Moeda|Currency|币种|货币)/g,
  ],
  [
    "tradução",
    /\{(?:price|amount|value|total|sum|due|paid|open|fob|sell|cost|v|p|max|min|from|to|target|rate|fx|base)\}\s*\{(?:currency|cur|ccy|code)\}/g,
  ],
  ["tradução", /(?:^|[^\w{])1\s?\{currency\}/g],
  [
    "tradução",
    /(?:\}|\d)\s*(?:USD|RMB|BRL|CNY|EUR|R\$|US\$|reais|dólares|dollars|雷亚尔|美元|人民币|欧元)(?![\w$])(?!\s*[-+]?[\d{])/g,
  ],
];

/** Juntar as quebras de linha mantendo a posição (para dar a linha certa). */
const flat = (src: string) =>
  src.replace(/\n\s*/g, (m) => " ".repeat(m.length));

function scan(files: string[], patterns: Array<[string, RegExp]>) {
  const found: string[] = [];
  for (const file of files) {
    const src = readFileSync(file, "utf8");
    const text = flat(src);
    for (const [kind, re] of patterns) {
      re.lastIndex = 0;
      for (const m of text.matchAll(re)) {
        const snippet = m[0].replace(/\s+/g, " ").slice(0, 120);
        const line = src.slice(0, m.index).split("\n").length;
        const key = `${file}|${kind}|${snippet}`;
        if (!(key in ALLOWED))
          found.push(`${file}:${line} (${kind}) ${snippet}`);
      }
    }
  }
  return found;
}

const list = (cmd: string) =>
  execSync(cmd).toString().trim().split("\n").filter(Boolean);

describe("moeda antes do valor", () => {
  it("o código das telas e dos serviços não escreve o valor antes da moeda", () => {
    const files = list(
      `grep -rlE "currency|Currency|moeda|Moeda" src --include=*.ts --include=*.tsx`,
    ).filter((f) => !f.startsWith("src/i18n/"));
    expect(scan(files, CODE_PATTERNS)).toEqual([]);
  });

  it("o código das telas e dos serviços não põe a moeda ou o preço antes do Incoterm", () => {
    const files = list(
      `grep -rlE "incoterm|Incoterm" src --include=*.ts --include=*.tsx`,
    ).filter((f) => !f.startsWith("src/i18n/"));
    expect(scan(files, INCOTERM_PATTERNS)).toEqual([]);
  });

  it("os textos traduzidos não põem a moeda ou o preço antes do Incoterm", () => {
    const files = list(`find src/i18n -name "*.ts"`);
    expect(scan(files, I18N_INCOTERM_PATTERNS)).toEqual([]);
  });

  it("os textos traduzidos (pt, en, zh) não escrevem o valor antes da moeda", () => {
    const files = list(`find src/i18n -name "*.ts"`);
    expect(scan(files, I18N_PATTERNS)).toEqual([]);
  });
});
