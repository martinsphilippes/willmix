import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/*
 * A barra de Salvar fixa no pé é uma só (dono, 21/12/2026; docs/
 * ARQUITETURA.md, "Barra de Salvar fixa no pé", padrão P6): a `SaveBar`
 * (src/components/save-bar.tsx). Este teste reprova a barra feita à mão
 * (`sticky bottom-0`) e o formulário comprido de uma tela com o botão solto
 * no fim da página.
 */

const files = (pattern: string) => {
  try {
    return execSync(
      `grep -rlE '${pattern}' src/app/app src/components --include=*.tsx`,
    )
      .toString()
      .split("\n")
      .filter(Boolean);
  } catch {
    return [];
  }
};

/** Preso no pé sem ser barra de Salvar. */
const NOT_SAVE_BAR: Record<string, string> = {
  "src/components/save-bar.tsx": "a peça",
  "src/components/economic-group-ui.tsx": "o total da tabela das empresas",
};

/** Formulário com muitos campos que não é a ficha de uma tela. */
const LONG_ELSEWHERE: Record<string, string> = {
  "src/app/app/sales-orders/[id]/page.tsx":
    "tabela dos itens com Salvar e Confirmar em blocos próprios",
  "src/app/app/team/page.tsx": "criar o login, num quadro da tela",
  "src/app/app/products/_components/certifications-section.tsx":
    "um registro por vez, dentro da ficha",
  "src/app/app/commissions/page.tsx": "simulador, não grava",
  "src/app/app/settings/sankhya/_integration.tsx":
    "um quadro entre vários da tela",
};

describe("barra de Salvar fixa no pé (P6)", () => {
  it("nenhuma tela faz a barra à mão", () => {
    expect(files("sticky bottom-0").filter((f) => !NOT_SAVE_BAR[f])).toEqual(
      [],
    );
  });

  it("o formulário comprido tem a SaveBar", () => {
    const missing: string[] = [];
    for (const file of files("<(form|ActionForm)\\b")) {
      const src = readFileSync(file, "utf8");
      if (src.includes("<SaveBar") || LONG_ELSEWHERE[file]) continue;
      for (const m of src.matchAll(/<(form|ActionForm)\b/g)) {
        const end = src.indexOf(`</${m[1]}>`, m.index);
        const body = end < 0 ? "" : src.slice(m.index, end);
        const fields = body.match(
          /<(Field|Input|Select|Textarea|MoneyInput|SearchPicker)\b/g,
        );
        if ((fields?.length ?? 0) >= 14)
          missing.push(`${file}:${src.slice(0, m.index).split("\n").length}`);
      }
    }
    expect(missing).toEqual([]);
  });
});
