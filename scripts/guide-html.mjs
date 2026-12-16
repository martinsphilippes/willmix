/**
 * Gera src/lib/guide/guia-html.ts a partir de src/lib/guide/guia.html (o
 * Guia Wellmix, docs/GUIDE.md). O .html é a mesma página do artifact do
 * claude.ai; depois de mudá-la lá (ou aqui), rodar:
 *   node scripts/guide-html.mjs [caminho do index.html do artifact]
 * Com um caminho, copia esse HTML para o .html antes.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const dir = resolve(import.meta.dirname, "..", "src/lib/guide");
const source = resolve(dir, "guia.html");
if (process.argv[2])
  writeFileSync(source, readFileSync(resolve(process.argv[2]), "utf8"));
const html = readFileSync(source, "utf8");
const out = resolve(dir, "guia-html.ts");
writeFileSync(
  out,
  `// Gerado de guia.html por scripts/guide-html.mjs: não editar à mão.\n// Guia Wellmix (docs/GUIDE.md).\nexport const GUIA_HTML: string = ${JSON.stringify(html)};\n`,
);
console.log(`✓ ${out} (${html.length} caracteres)`);
