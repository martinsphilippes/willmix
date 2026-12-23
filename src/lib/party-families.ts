import type { PartyType } from "@/lib/db/schema";

/*
 * Famílias do parceiro e a árvore de grupos do Sankhya (dono, 18/11/2026;
 * docs/PARTNER_FAMILIES.md): regras puras. A Categoria do grupo é o 1º nível
 * da árvore (TGFGRU); a Família do portal agrega as categorias
 * (src/lib/families.ts) e o parceiro marca as que atende.
 */

/**
 * Tipos de parceiro com a seção "Famílias de produto" e que entram na
 * cotação de compra: Fornecedor, Trading, Supplier e Factory (dono,
 * 18/11/2026; antes, só o Fornecedor entrava).
 */
export const FAMILY_PARTY_TYPES = [
  "supplier",
  "trading",
  "supplier_partner",
  "factory",
] as const satisfies readonly PartyType[];

export const servesFamilies = (type: string | null | undefined) =>
  !!type && (FAMILY_PARTY_TYPES as readonly string[]).includes(type);

/** Nó da árvore de grupos do Sankhya: nome e grupo pai (nulo no topo). */
export interface GroupNode {
  name: string;
  parent: string | null;
}

/** Código do Sankhya sem zeros à esquerda; nulo se não for um código. */
export function groupCode(value: unknown): string | null {
  const n = Number(value);
  return Number.isSafeInteger(n) && n > 0 ? String(n) : null;
}

/**
 * Categoria de um grupo: sobe a árvore até o topo (o 1º nível). O grupo que já
 * é do topo é a própria categoria. Grupo fora da árvore: nulo. Resistente a
 * ciclo (cadastro corrompido).
 */
export function familyCodeOf(
  code: string | null | undefined,
  groups: ReadonlyMap<string, GroupNode>,
): string | null {
  const start = groupCode(code);
  if (!start || !groups.has(start)) return null;
  let at = start;
  const seen = new Set<string>([at]);
  for (let step = 0; step < 20; step++) {
    const parent = groups.get(at)?.parent ?? null;
    if (!parent || !groups.has(parent) || seen.has(parent)) return at;
    seen.add(parent);
    at = parent;
  }
  return at;
}

/** As categorias da árvore: os grupos do topo, por nome e código. */
export function familiesOfTree(
  groups: ReadonlyMap<string, GroupNode>,
): Array<{ code: string; name: string }> {
  const out: Array<{ code: string; name: string }> = [];
  for (const [code, node] of groups)
    if (!node.parent || !groups.has(node.parent))
      out.push({ code, name: node.name.trim() || code });
  return out.sort(byNameAndCode);
}

/** Texto sem acento e sem caixa, para comparar e buscar. */
export function plain(text: string | null | undefined): string {
  return (text ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function byNameAndCode(
  a: { name: string; code: string },
  b: { name: string; code: string },
): number {
  return (
    a.name.localeCompare(b.name, "pt", { sensitivity: "base" }) ||
    Number(a.code) - Number(b.code) ||
    a.code.localeCompare(b.code)
  );
}

/** A família bate com a busca: pelo nome dela ou de uma categoria dela. */
export function familyMatches(
  family: { name: string; categories: string },
  query: string,
): boolean {
  return plain(`${family.name} ${family.categories}`).includes(plain(query));
}
