import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { pt } from "@/i18n/dictionaries";

/*
 * Um Voltar só por tela (dono, 21/12/2026; docs/ARQUITETURA.md, "Um Voltar
 * só por tela", padrão P4 de docs/LIMPEZA_GO_LIVE.md): o único Voltar é o
 * do portal (`BackButton`, no alto de toda tela, `src/app/app/layout.tsx`),
 * que volta à tela anterior como ela estava ou, sem histórico, à tela mãe do
 * menu. Nenhuma tela tem um "Voltar…" próprio, nem num bloco no meio.
 *
 * Este teste procura nas telas do portal (`src/app/app`, `src/components`)
 * todo texto que começa com "Voltar" ou "←" (pela chave em pt) e o
 * `common.back` fora do layout. O botão que não é navegação (passo de um
 * formulário, ação que devolve algo) diz o que faz em vez de "Voltar"; o
 * que precisar ficar entra em ALLOWED com o motivo.
 */

/** `arquivo|chave` que pode ficar, com o motivo. */
const ALLOWED: Record<string, string> = {
  "src/app/app/layout.tsx|common.back": "o Voltar do portal",
  "src/components/inspection-product-card.tsx|inspectionSheet.product.prev":
    "anterior e próximo produto da inspeção (passa de um produto a outro, não volta)",
};

const backKeys = new Set(
  Object.entries(pt)
    .filter(([, text]) => /^\s*(Voltar|←)/.test(String(text)))
    .map(([key]) => key),
);
backKeys.add("common.back");

function backLinks(): string[] {
  const files = execSync(
    `grep -rl "t(" src/app/app src/components --include=*.tsx`,
  )
    .toString()
    .split("\n")
    .filter(Boolean);
  const found: string[] = [];
  for (const file of files) {
    const src = readFileSync(file, "utf8");
    for (const m of src.matchAll(/["'`]([a-zA-Z][\w.]*)["'`]/g)) {
      const key = m[1];
      if (!backKeys.has(key)) continue;
      if (ALLOWED[`${file}|${key}`]) continue;
      found.push(`${file}:${src.slice(0, m.index).split("\n").length} ${key}`);
    }
  }
  return [...new Set(found)];
}

describe("um Voltar só por tela (P4)", () => {
  it("as telas não têm um Voltar próprio (o do portal fica no layout)", () => {
    expect(backLinks()).toEqual([]);
  });

  it("o Voltar do portal está no layout", () => {
    expect(readFileSync("src/app/app/layout.tsx", "utf8")).toMatch(
      /<BackButton[\s\S]*?common\.back/,
    );
  });

  it("o Voltar chega junto com a tela, sem empurrá-la depois", () => {
    // Num <Suspense> à parte, em página grande o React o entregava depois do
    // resto: a tela inteira descia 48 px e o clique dado nessa hora se perdia.
    const layout = readFileSync("src/app/app/layout.tsx", "utf8");
    const before = layout.slice(0, layout.indexOf("<BackButton"));
    expect(before.match(/<Suspense[\s>]/g)?.length ?? 0).toBe(
      before.match(/<\/Suspense>/g)?.length ?? 0,
    );
  });

  it("ALLOWED só lista o que ainda existe", () => {
    for (const key of Object.keys(ALLOWED)) {
      const [file, text] = key.split("|");
      expect(readFileSync(file, "utf8")).toContain(text);
    }
  });
});
