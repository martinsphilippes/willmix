import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/*
 * Obrigatório vazio em amarelo (dono, 24/12/2026; docs/ARQUITETURA.md, seção
 * de mesmo nome): a cor é uma regra só, em src/app/globals.css. O campo com
 * `required` não precisa de nada; o que o navegador não sabe que é
 * obrigatório leva `field-missing` ou `field-missing-frame`. Vermelho é só
 * para erro. Este teste reprova a marca feita à mão.
 */

const css = readFileSync("src/app/globals.css", "utf8");
const files = execSync("git ls-files 'src/*.tsx'")
  .toString()
  .split("\n")
  .filter(Boolean);

/** "Falta preencher" em vermelho: `lacks(…) ? "border-red-…"` e parecidos. */
const RED_MISSING =
  /(?:lack\w*|missing|blank|required[^?;{}]{0,40})(?:\([^)]*\))?\s*(?:\?|&&)\s*"[^"]*(?:border|ring|bg)-red-/g;
/** O amarelo da época em que cada tela tinha o seu. */
const OWN_YELLOW =
  /(?:lack\w*|missing|blank|required[^?;{}]{0,40})(?:\([^)]*\))?\s*(?:\?|&&)\s*"[^"]*(?:border|ring|bg)-amber-/g;

const found = (pattern: RegExp) =>
  files.flatMap((file) =>
    [...readFileSync(file, "utf8").matchAll(pattern)].map(
      (match) => `${file}: ${match[0].replace(/\s+/g, " ")}`,
    ),
  );

describe("obrigatório vazio em amarelo", () => {
  it("a regra está no CSS do portal, para todo campo com `required`", () => {
    expect(css).toContain(":is(input, select, textarea):required:invalid");
    expect(css).toContain("--field-missing-bg: var(--color-amber-50)");
    expect(css).toContain("--field-missing-line: var(--color-amber-400)");
    expect(css).toMatch(
      /\[data-search-select\]:has\(> select:required:invalid\)/,
    );
    expect(css).toMatch(/\[data-field-box\]:has\(> :required:invalid/);
  });

  it("nenhuma tela marca o que falta em vermelho", () => {
    expect(found(RED_MISSING)).toEqual([]);
  });

  it("nenhuma tela tem um amarelo próprio para o que falta", () => {
    expect(found(OWN_YELLOW)).toEqual([]);
  });

  it("as peças com moldura avisam a regra onde está o campo", () => {
    for (const file of [
      "src/components/money-input.tsx",
      "src/components/photo-input.tsx",
    ]) {
      const text = readFileSync(file, "utf8");
      expect(text, file).toContain("data-field-box");
      expect(text, file).toContain("data-field-inner");
    }
  });
});
