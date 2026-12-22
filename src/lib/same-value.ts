/**
 * O valor sem a ordem das chaves nem as vazias (undefined e null contam como
 * ausentes). O banco devolve o JSON com as chaves em outra ordem, e comparar o
 * texto cru dava "embalagem ou variação" sem nada mudar: o item aprovado
 * voltava ao fornecedor (10/12/2026).
 */
export function canonical(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(canonical);
  if (v && typeof v === "object")
    return Object.fromEntries(
      Object.entries(v as Record<string, unknown>)
        .filter(([, x]) => x !== undefined && x !== null)
        .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
        .map(([k, x]) => [k, canonical(x)]),
    );
  return v;
}

/** Os dois valores têm o mesmo conteúdo? */
export function sameValue(a: unknown, b: unknown): boolean {
  return (
    JSON.stringify(canonical(a ?? null)) ===
    JSON.stringify(canonical(b ?? null))
  );
}
