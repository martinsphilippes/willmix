import { existsSync, readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * O CLAUDE.md é lido inteiro em toda sessão: guarda as regras fixas, os nomes
 * e o mapa dos documentos (dono, 21/12/2026). A decisão nova vai para "A
 * regra que vale hoje" do documento do assunto, não para cá.
 */
const MAX_BYTES = 24_000;
const claude = readFileSync("CLAUDE.md", "utf8");
const cited = (text: string) => [
  ...new Set(
    [...text.matchAll(/docs\/[\w./-]+?\.md/g)].map((match) => match[0]),
  ),
];

describe("mapa dos documentos", () => {
  it("o CLAUDE.md continua enxuto", () => {
    expect(Buffer.byteLength(claude)).toBeLessThan(MAX_BYTES);
  });

  it("todo documento citado no CLAUDE.md e no README existe", () => {
    const missing = cited(claude + readFileSync("README.md", "utf8")).filter(
      (path) => !existsSync(path),
    );
    expect(missing).toEqual([]);
  });

  it("todo documento de docs/ está no mapa (ou foi para docs/historico)", () => {
    const map = new Set(cited(claude));
    const outside = readdirSync("docs")
      .filter((name) => name.endsWith(".md"))
      .map((name) => `docs/${name}`)
      .filter((path) => !map.has(path));
    expect(outside).toEqual([]);
  });

  it("os documentos citados no código existem", () => {
    const missing: string[] = [];
    for (const entry of readdirSync("src", { recursive: true })) {
      const file = `src/${entry}`;
      if (!/\.tsx?$/.test(file) || /guia-html|plataforma-html/.test(file))
        continue;
      for (const path of cited(readFileSync(file, "utf8")))
        if (!existsSync(path)) missing.push(`${file}: ${path}`);
    }
    expect(missing).toEqual([]);
  });

  it("os documentos históricos avisam no alto", () => {
    const silent = readdirSync("docs/historico").filter(
      (name) =>
        !readFileSync(`docs/historico/${name}`, "utf8")
          .slice(0, 400)
          .includes("**Histórico: não descreve o portal de hoje.**"),
    );
    expect(silent).toEqual([]);
  });
});
