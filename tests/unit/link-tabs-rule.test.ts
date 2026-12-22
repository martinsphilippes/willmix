import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/*
 * Regra das abas num desenho só (dono, 21/12/2026; padrão P1 de
 * docs/LIMPEZA_GO_LIVE.md): os links que trocam o estágio, a lista ou a
 * parte à vista de uma mesma tela são sempre a `LinkTabs`
 * (`src/components/link-tabs.tsx`), o desenho da lista de Pre-orders: a linha
 * embaixo, a aba aberta em vermelho e em negrito e a quantidade entre
 * parênteses.
 *
 * Este teste procura todo link (`<Link>` ou `<a>`) com cara de aba feito à
 * mão: `aria-current` que liga "page", ou a classe que muda conforme o
 * escolhido para a pílula vermelha (`bg-brand-600 text-white`) ou para a
 * linha embaixo (`border-b-2`). Tela nova assim reprova: use a `LinkTabs`
 * ou, se não for aba (filtro, menu, paginação, seletor da vista, item de uma
 * lista), acrescente em ALLOWED com o motivo.
 */

/**
 * `arquivo|marca` dos links que não são abas, com o motivo. A marca é um
 * trecho do próprio link (o atributo dele, a classe ou o endereço).
 */
const ALLOWED: Record<string, string> = {
  // Menu.
  "src/components/app-nav.tsx|onNavigate": "menu lateral",
  // Seletor da vista (a mesma lista em outro formato) e do idioma.
  "src/components/orders-view-toggle.tsx|data-orders-view-option":
    "vista Lista ou Calendário",
  "src/app/app/purchase-strategy/_components/strategy-view.tsx|bg-brand-600":
    "vista Cards ou Tabela",
  "src/app/app/training/page.tsx|data-training-lang": "idioma do vídeo",
  "src/app/app/team/_components/screens-panel.tsx|data-team-screens-option":
    "seletor do registro a consultar, dentro do painel lateral",
  // Filtros (somam com a aba, a busca ou os outros filtros da tela).
  "src/app/app/flow/[block]/[step]/page.tsx|data-flow-filter":
    "filtro do prazo, dentro da aba Pendências",
  "src/app/app/tasks/desk/page.tsx|data-desk-filter":
    "filtro do prazo, dentro da mesa aberta",
  "src/app/app/orders/calendar/page.tsx|data-calendar-kind":
    "filtro do tipo de data no calendário",
  "src/app/app/requests/_list/requests-list.tsx|data-turn=":
    "filtro Com quem está, somado aos outros da lista",
  "src/app/app/_party-accounts/list.tsx|chipClass(status === s)":
    "filtro da situação, dentro do formulário da busca",
  "src/app/app/explore/page.tsx|scroll={false}":
    "filtro da categoria na vitrine, somado à busca e à ordem",
  "src/app/app/sourcing/page.tsx|chipClass(":
    "filtro da situação, dentro da aba aberta",
  "src/components/task-list.tsx|data-task-filter":
    "filtro das Pendências, somado ao do prazo",
  // Item de uma lista ou de uma sequência.
  "src/app/app/messages/page.tsx|data-conversation=":
    "conversa na lista de conversas",
  "src/app/app/messages/page.tsx|data-topic=": "assunto na árvore da conversa",
  "src/components/flow-overview.tsx|data-flow-general-block":
    "bloco do processo na linha do tempo geral",
};

/** Abertura do link, do `<` ao `>` dela (os `{…}` dentro não a fecham). */
function openingTag(src: string, start: number): string {
  let depth = 0;
  for (let i = start; i < src.length; i++) {
    const c = src[i];
    if (c === "{") depth++;
    else if (c === "}") depth--;
    else if (c === ">" && depth === 0) return src.slice(start, i + 1);
  }
  return src.slice(start);
}

/** O link tem cara de aba: marca a escolhida como página ou muda de roupa. */
function looksLikeTab(tag: string): boolean {
  if (/aria-current=\{[^}]*\?\s*"page"\s*:\s*undefined\s*\}/.test(tag))
    return true;
  const conditional = /className=\{[\s\S]*\?[\s\S]*:/.test(tag);
  return (
    conditional &&
    (/\bborder-b-2\b/.test(tag) ||
      (/\bbg-brand-600\b/.test(tag) && /\btext-white\b/.test(tag)))
  );
}

function tabLikeLinks(): { file: string; line: number; tag: string }[] {
  const files = execSync(
    `grep -rlE "<(Link|a)\\b" src/app/app src/components --include=*.tsx`,
  )
    .toString()
    .split("\n")
    .filter(
      (f) =>
        f &&
        f !== "src/components/link-tabs.tsx" &&
        // Gestão do projeto: desenho próprio (docs/PROJECT_MANAGEMENT.md).
        !f.startsWith("src/app/app/project-management/"),
    );
  const found: { file: string; line: number; tag: string }[] = [];
  for (const file of files) {
    const src = readFileSync(file, "utf8");
    for (const m of src.matchAll(/<(?:Link|a)(?=[\s>])/g)) {
      const tag = openingTag(src, m.index);
      if (looksLikeTab(tag))
        found.push({
          file,
          line: src.slice(0, m.index).split("\n").length,
          tag,
        });
    }
  }
  return found;
}

const allowedKey = (file: string, tag: string) =>
  Object.keys(ALLOWED).find((key) => {
    const [f, mark] = key.split("|");
    return f === file && tag.includes(mark);
  });

describe("abas num desenho só (P1)", () => {
  const links = tabLikeLinks();

  it("link com cara de aba é a LinkTabs (ou está em ALLOWED)", () => {
    expect(
      links
        .filter((l) => !allowedKey(l.file, l.tag))
        .map((l) => `${l.file}:${l.line}`),
    ).toEqual([]);
  });

  it("ALLOWED só lista o que ainda existe", () => {
    const used = new Set(links.map((l) => allowedKey(l.file, l.tag)));
    expect(Object.keys(ALLOWED).filter((key) => !used.has(key))).toEqual([]);
  });

  it("a conferência pega as abas feitas à mão e deixa passar o link comum", () => {
    expect(
      looksLikeTab('<Link href="/a" aria-current={on ? "page" : undefined}>'),
    ).toBe(true);
    expect(
      looksLikeTab(
        '<a href="/a" className={cx("px-3", on ? "bg-brand-600 text-white" : "bg-white")}>',
      ),
    ).toBe(true);
    expect(
      looksLikeTab(
        '<Link href="/a" className={`border-b-2 ${on ? "border-brand-600" : "border-transparent"}`}>',
      ),
    ).toBe(true);
    expect(
      looksLikeTab('<Link href="/a" className="bg-brand-600 text-white">'),
    ).toBe(false);
  });
});

describe("a peça das abas", () => {
  it("LinkTabs tem o desenho da lista de Pre-orders, o mesmo da TabBar", () => {
    const parts = readFileSync("src/components/link-tabs.tsx", "utf8");
    expect(parts).toContain("border-b-2");
    expect(parts).toContain("border-brand-600 font-semibold text-brand-700");
    expect(parts).toContain("` (${tab.count})`");
    expect(readFileSync("src/components/tab-panels.tsx", "utf8")).toContain(
      "tabClass(active === tab.id)",
    );
  });
});
