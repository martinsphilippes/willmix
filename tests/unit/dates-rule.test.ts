import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/*
 * Padrão P12 (dono, 21/12/2026; docs/ARQUITETURA.md, "Datas iguais, no
 * horário de Brasília"): toda data sai de `src/lib/dates.ts` e todo período é
 * o `PeriodField`.
 */

const DATES = "src/lib/dates.ts";
/** HTML gerado (Gestão do projeto e Guia), com o código deles dentro. */
const GENERATED = new Set([
  "src/lib/project-management/plataforma-html.ts",
  "src/lib/guide/guia-html.ts",
]);

/** Início e fim que não são o recorte de uma lista, com o motivo. */
const OWN_PERIOD: Record<string, string> = {
  "src/app/app/commissions/agreements/[id]/page.tsx":
    "a vigência do acordo, que pode ficar sem o fim",
  "src/app/app/partner-dashboards/prices/page.tsx":
    "a vigência do preço, que pode ficar sem o fim",
};

/**
 * Data escrita direto na tela ("2026-12-22"), sem passar por `formatDate`.
 * Fora: as que já chegam escritas, com o motivo.
 */
const RAW_DATE =
  />\s*\{(?!labels\.|texts\.)[\w?.]*(?:At|Date|Etd|Eta|\.date)(?: \?\? "—")?\}\s*</;
const WRITTEN_BEFORE: Record<string, string> = {
  "src/app/app/purchase-strategy/_components/strategy-queue.tsx":
    "a página escreve a data antes de mandar",
  "src/app/app/requests/_details/details-view.tsx":
    "quem abre a ficha já manda a data escrita",
  "src/components/import-flow-card.tsx": "escrita ao montar a linha",
  "src/components/customer-purchase-history.tsx":
    "o serviço do histórico já escreve a data",
  "src/components/freight-tariff-sheet.tsx":
    "a linha igual à do arquivo do Sankhya",
};

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    return e.isDirectory() ? walk(p) : /\.tsx?$/.test(p) ? [p] : [];
  });
}
/** Sem os comentários. */
const code = (f: string) =>
  readFileSync(f, "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "");
const files = walk("src").filter((f) => !GENERATED.has(f));

describe("datas iguais, no horário de Brasília (P12)", () => {
  it("nenhuma tela mostra a data crua, como no banco", () => {
    const raw = files.filter((f) => RAW_DATE.test(code(f)));
    expect(raw.sort()).toEqual(Object.keys(WRITTEN_BEFORE).sort());
  });

  it("nenhuma tela ou serviço formata a data por conta própria", () => {
    const own = files.filter((f) =>
      /\.toLocale(Date|Time)String\(|DateTimeFormat|America\/Sao_Paulo|split\("-"\)\s*\.reverse\(\)/.test(
        code(f),
      ),
    );
    expect(own).toEqual([DATES]);
  });

  it("o dia de hoje é o de Brasília, não o do relógio do servidor", () => {
    const own = files.filter((f) =>
      /new Date\(\)\s*\.toISOString\(\)\s*\.slice\(0, 10\)/.test(code(f)),
    );
    expect(own).toEqual([]);
  });

  it("o período é um campo só (PeriodField)", () => {
    const pair = (s: string) => {
      const names = [...s.matchAll(/<Input\b[^>]*?>/g)]
        .filter(([tag]) => tag.includes('type="date"'))
        .map(([tag]) => /name="(\w+)"/.exec(tag)?.[1] ?? "");
      return (
        names.some((n) => /^from$|From$/.test(n)) &&
        names.some((n) => /^to$|To$/.test(n))
      );
    };
    expect(files.filter((f) => pair(code(f)) && !(f in OWN_PERIOD))).toEqual(
      [],
    );
  });
});
