import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

/*
 * Regra dos links (limpeza do go-live, 21/12/2026): todo endereço do portal
 * escrito no código ("/app/…" ou "/api/…", também com `${…}`) leva a uma
 * tela ou rota que existe. Antes desta regra, o "Abrir" dos books em
 * rascunho no Overview do Backlog levava a /app/booking/<id>, que não
 * existe (o certo é /app/booking/lots/<id>), e dava "não encontrado".
 *
 * Um link novo para tela que não existe reprova o teste. Prefixo usado
 * para comparar endereços (áreas do go-live, telas do acesso) não é link:
 * entra em PREFIXES, com o motivo. Arquivos gerados entram em SKIP_FILES.
 */

/** Endereços que são prefixo de comparação, não link. */
const PREFIXES: Record<string, string> = {
  "/app/new-request": "área do go-live (as telas TS e Venda moram embaixo)",
  "/app/registry": "área e tela de Cadastros (as telas moram embaixo)",
  "/app/partner-dashboards":
    "área do go-live e das telas do acesso (as telas moram embaixo)",
  "/app/guide": "Guia: prefixo das telas e da ponte",
  "/api/files": "prefixo das rotas de arquivo",
  "/api/guide": "prefixo das rotas do Guia",
  "/app/:path*": "padrão de endereços do proxy",
};

/** Arquivos gerados (HTML embutido de outro sistema). */
const SKIP_FILES = new Set(["src/lib/project-management/plataforma-html.ts"]);

const ROOT = process.cwd();

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, out);
    else out.push(path);
  }
  return out;
}

/** Os segmentos de cada tela e rota (page.tsx e route.ts de src/app). */
function routeSegments(): string[][] {
  const app = join(ROOT, "src/app");
  return walk(app)
    .filter((f) => /\/(page\.tsx|route\.ts)$/.test(f))
    .map((f) =>
      relative(app, f)
        .split("/")
        .slice(0, -1)
        .filter((s) => !(s.startsWith("(") && s.endsWith(")"))),
    );
}

function matches(route: string[], path: string[]): boolean {
  for (let i = 0; i < route.length; i++) {
    const seg = route[i];
    if (seg.startsWith("[...")) return path.length >= i + 1;
    if (i >= path.length) return false;
    if (seg.startsWith("[")) continue;
    if (path[i] === "*") return false;
    if (seg !== path[i]) return false;
  }
  return route.length === path.length;
}

describe("links do portal", () => {
  it("todo endereço /app/… e /api/… do código leva a uma tela que existe", () => {
    const routes = routeSegments();
    const literal = /(["'`])(\/(?:app|api)\/[^"'`\s]*)\1/g;
    const broken: string[] = [];
    for (const file of walk(join(ROOT, "src"))) {
      if (!/\.(ts|tsx)$/.test(file)) continue;
      const rel = relative(ROOT, file);
      if (SKIP_FILES.has(rel)) continue;
      const lines = readFileSync(file, "utf8").split("\n");
      lines.forEach((line, i) => {
        for (const m of line.matchAll(literal)) {
          const raw = m[2];
          const path = raw
            // `${…}` colado ao texto do segmento é o "?…" montado à parte
            // ("/app/inventory${query}"); sozinho, é um segmento (o id).
            .replace(/([\w-])\$\{(?:[^{}]|\{[^{}]*\})*\}/g, "$1")
            .replace(/\$\{(?:[^{}]|\{[^{}]*\})*\}/g, "*")
            .split(/[?#]/)[0];
          // Prefixo montado aos pedaços ("/app/orders/" + id): não é link inteiro.
          if (path.endsWith("/")) continue;
          if (PREFIXES[path]) continue;
          const segs = path
            .split("/")
            .filter(Boolean)
            .map((s) => (s.includes("*") ? "*" : s));
          if (!routes.some((r) => matches(r, segs)))
            broken.push(`${rel}:${i + 1} ${raw}`);
        }
      });
    }
    expect(broken).toEqual([]);
  });
});
