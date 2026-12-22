import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/*
 * Tabelas com as peças padrão (dono, 21/12/2026, padrão P13;
 * docs/ARQUITETURA.md, "Tabelas com as peças padrão"): a tabela é `Table`
 * (ou `TableTools`), o título é `Th`, o filtro da coluna é `FilterTh` e a
 * célula é `Td`. `<table>`, `<th>` e `<td>` à mão só nas peças e nos
 * desenhos próprios abaixo, com o motivo.
 */
const OWN: Record<string, string> = {
  "src/components/ui.tsx": "a peça Table, Th, FilterTh e Td",
  "src/components/table-tools.tsx": "a moldura da tabela com busca e páginas",
  "src/components/guide-chat.tsx":
    "a tabela que a resposta do Guia traz no texto, numa bolha de conversa",
  "src/app/app/orders/[id]/invoice/page.tsx":
    "a invoice e o packing list impressos, no desenho do documento",
};

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory()
      ? files(join(dir, e.name))
      : e.name.endsWith(".tsx")
        ? [join(dir, e.name)]
        : [],
  );
}

/** O código sem comentários (onde "<th>" é só texto). */
const code = (path: string) =>
  readFileSync(path, "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "");

const raw = (source: string) => source.match(/<(table|th|td)\b/g) ?? [];

describe("tabelas com as peças padrão", () => {
  const all = files("src").map((f) => f.replaceAll("\\", "/"));

  it("nenhuma tela desenha tabela, título ou célula à mão", () => {
    const found = all
      .filter((f) => !OWN[f])
      .filter((f) => raw(code(f)).length > 0)
      .map((f) => `${f}: use Table, Th, FilterTh e Td de @/components/ui`);
    expect(found).toEqual([]);
  });

  it("os desenhos próprios da lista ainda existem", () => {
    const stale = Object.keys(OWN).filter(
      (f) => !all.includes(f) || raw(code(f)).length === 0,
    );
    expect(stale).toEqual([]);
  });
});
