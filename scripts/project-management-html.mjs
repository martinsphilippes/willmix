/**
 * Gera src/lib/project-management/plataforma-html.ts a partir de
 * src/lib/project-management/plataforma.html (docs/PROJECT_MANAGEMENT.md,
 * "Mudar a plataforma"). Desde 01/12/2026 o portal é a fonte da plataforma:
 * editar o .html e rodar `node scripts/project-management-html.mjs`.
 * Com um caminho, copia esse HTML para o .html antes (a carga inicial veio
 * do artifact do claude.ai).
 */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const dir = resolve(import.meta.dirname, "..", "src/lib/project-management");
const source = resolve(dir, "plataforma.html");
if (process.argv[2])
  writeFileSync(source, readFileSync(resolve(process.argv[2]), "utf8"));
const html = readFileSync(source, "utf8");
const out = resolve(dir, "plataforma-html.ts");
writeFileSync(
  out,
  `// Gerado de plataforma.html por scripts/project-management-html.mjs: não editar à mão.\n// Plataforma Wellmix v2 (docs/PROJECT_MANAGEMENT.md).\nexport const PLATAFORMA_HTML: string = ${JSON.stringify(html)};\n`,
);
console.log(`✓ ${out} (${html.length} caracteres)`);
