import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/*
 * Erro que leva ao campo e mantém o digitado (dono, 21/12/2026; docs/
 * ARQUITETURA.md, de mesmo nome, padrão P5): o erro de um envio (`?error=`)
 * aparece sempre pelo `ActionError` (src/components/action-error.tsx), que
 * diz qual campo foi recusado e leva até ele. Este teste reprova o erro num
 * `Alert` vermelho comum. O aviso que não é a volta de um envio (excesso de
 * peso, planilha com problema, erro que o componente guarda na tela) entra em
 * ALLOWED com o motivo.
 */

/** `arquivo` → por que o vermelho dele não é a volta de um envio. */
const ALLOWED: Record<string, string> = {
  "src/app/app/team/_components/team-import.tsx":
    "resultado que fica na tela, sem recarregar",
  "src/app/app/team/_components/team-bulk-form.tsx":
    "resultado que fica na tela, sem recarregar",
  "src/app/app/team/_components/function-permissions.tsx":
    "resultado que fica na tela, sem recarregar",
  "src/app/app/purchase-strategy/_components/strategy-queue.tsx":
    "resultado que fica na tela, sem recarregar",
  "src/app/app/purchase-strategy/_components/strategy-block.tsx":
    "resultado que fica na tela, sem recarregar",
  "src/app/app/parties/access/_components/copy-panel.tsx":
    "resultado que fica na tela, sem recarregar",
  "src/components/password-change-form.tsx":
    "resultado que fica na tela, sem recarregar",
  "src/components/summary-rebuild-progress.tsx": "andamento da reconstrução",
  "src/components/fiscal-settings.tsx": "última carga da tabela que falhou",
  "src/app/app/freight/tariff/page.tsx": "tarifário que não abriu",
  "src/app/app/settings/sankhya/_shared.tsx": "resposta do Sankhya",
  "src/app/app/settings/sankhya/_orders.tsx": "resposta do Sankhya",
  "src/app/app/settings/sankhya/_process.tsx": "resposta do Sankhya",
  "src/app/app/settings/sankhya/_integration.tsx": "resposta do Sankhya",
  "src/app/app/partner-dashboards/finance/page.tsx":
    "última leitura do Sankhya que falhou",
  "src/app/app/product-registration/[id]/page.tsx": "resposta do Sankhya",
};

describe("erro de envio pelo ActionError (P5)", () => {
  it("nenhuma tela mostra o erro de um envio num Alert comum", () => {
    const files = execSync(
      `grep -rl '<Alert tone="danger">' src/app/app src/components --include=*.tsx`,
    )
      .toString()
      .split("\n")
      .filter(Boolean);
    const found: string[] = [];
    for (const file of files) {
      if (ALLOWED[file] || file === "src/components/field-errors.tsx") continue;
      const src = readFileSync(file, "utf8");
      for (const m of src.matchAll(/<Alert tone="danger">([\s\S]*?)<\/Alert>/g))
        if (/\b\w*[eE]rror\w*\b/.test(m[1]))
          found.push(`${file}:${src.slice(0, m.index).split("\n").length}`);
    }
    expect(found).toEqual([]);
  });

  it("ALLOWED só lista o que ainda tem o aviso vermelho", () => {
    for (const file of Object.keys(ALLOWED))
      expect(readFileSync(file, "utf8")).toContain('<Alert tone="danger">');
  });

  it("um guardião só, no layout do portal", () => {
    expect(readFileSync("src/app/app/layout.tsx", "utf8")).toMatch(
      /<FormKeeper userId=\{user\.id\} \/>/,
    );
  });
});
