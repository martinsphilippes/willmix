import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/*
 * Padrão P11 (dono, 21/12/2026; docs/ARQUITETURA.md, "Modal e painel lateral
 * num modelo só"): caixa por cima da tela é o `DialogBox` (`QuickDialog` pelo
 * botão, `LinkDialog` pelo endereço) e painel à direita é o `SidePanel`.
 */

/** Camada própria, com o motivo. */
const OWN_OVERLAY: Record<string, string> = {
  "src/components/dialog-box.tsx": "a própria caixa",
  "src/components/side-panel.tsx": "o próprio painel",
  "src/components/app-nav.tsx": "o menu do celular, embaixo da barra vermelha",
  "src/components/suggestion-mode.tsx":
    "a cobertura transparente do Modo Sugestão; a caixa dela é o DialogBox",
};

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    return e.isDirectory() ? walk(p) : p.endsWith(".tsx") ? [p] : [];
  });
}
/** Sem os comentários (que citam as tags). */
const code = (f: string) =>
  readFileSync(f, "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "");
const files = walk("src");

describe("modal e painel lateral num modelo só (P11)", () => {
  it("nenhuma tela monta a sua caixa ou o seu painel", () => {
    const own = files.filter((f) =>
      /<dialog\b|\.showModal\(|aria-modal="true"|"[^"]*\bfixed inset-0\b/.test(
        code(f),
      ),
    );
    expect(own.filter((f) => !(f in OWN_OVERLAY))).toEqual([]);
  });

  it("a página de baixo para de rolar por um lugar só", () => {
    const own = [...files, "src/components/overlay-stack.ts"].filter((f) =>
      /body\.style\.overflow/.test(code(f)),
    );
    expect(own).toEqual(["src/components/overlay-stack.ts"]);
  });
});
