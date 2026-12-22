import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, normalize } from "node:path";
import { describe, expect, it } from "vitest";

/*
 * Padrão P10 (dono, 21/12/2026; docs/ARQUITETURA.md, "Cabeçalho padrão em toda
 * tela"): o título de toda tela do portal sai do `PageHeader`.
 */

/** Título próprio, com o motivo. */
const OWN_HEADERS: Record<string, string> = {
  "src/components/explore-ui.tsx": "vitrine do cliente, com desenho próprio",
  "src/app/app/explore/[id]/page.tsx": "página do produto na vitrine",
  "src/app/app/explore/cart/page.tsx": "carrinho da vitrine",
  "src/app/app/error.tsx": "tela de erro, centralizada",
  "src/components/not-found-view.tsx": "página não encontrada, centralizada",
  "src/components/ui.tsx": "o próprio PageHeader",
};

/** Tela sem título, com o motivo. */
const NO_HEADER: Record<string, string> = {
  "src/app/app/project-management/mapa/page.tsx":
    "a Plataforma num iframe, que tem o título dela",
};

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    return e.isDirectory() ? walk(p) : p.endsWith(".tsx") ? [p] : [];
  });
}
const files = [...walk("src/app/app"), ...walk("src/components")];
const code = (f: string) => readFileSync(f, "utf8");

function resolve(from: string, spec: string): string | null {
  const base = spec.startsWith("@/")
    ? join("src", spec.slice(2))
    : spec.startsWith(".")
      ? normalize(join(dirname(from), spec))
      : null;
  if (!base) return null;
  return (
    [`${base}.tsx`, join(base, "index.tsx")].find((p) => existsSync(p)) ?? null
  );
}

/** A tela, ou uma peça que ela usa, põe o cabeçalho. */
function hasHeader(file: string, seen = new Set<string>()): boolean {
  if (seen.has(file) || file === "src/components/ui.tsx") return false;
  seen.add(file);
  const text = code(file);
  if (/<(PageHeader|h1)\b/.test(text)) return true;
  return [...text.matchAll(/from "([^"]+)"/g)].some((m) => {
    const next = resolve(file, m[1]!);
    return next ? hasHeader(next, seen) : false;
  });
}

describe("cabeçalho padrão em toda tela (P10)", () => {
  it("nenhuma tela escreve o seu h1", () => {
    const own = files.filter((f) => /<h1\b/.test(code(f)));
    expect(own.filter((f) => !(f in OWN_HEADERS))).toEqual([]);
    expect(Object.keys(OWN_HEADERS).filter((f) => !own.includes(f))).toEqual(
      [],
    );
  });

  it("toda tela tem o cabeçalho", () => {
    const missing = files
      .filter((f) => f.endsWith("/page.tsx"))
      // Endereço antigo que só leva para a tela nova.
      .filter((f) => /return \(|return </.test(code(f)))
      .filter((f) => !(f in NO_HEADER) && !hasHeader(f));
    expect(missing).toEqual([]);
  });
});
