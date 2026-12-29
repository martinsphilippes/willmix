import type { SankhyaProductSupplierPort } from "@/lib/db/schema";

/*
 * Portos de embarque por país (dono, 23/11/2026): a lista vem do que o
 * cadastro já tem, os portos do par produto × fornecedor da carga do Sankhya
 * (`product_suppliers.sankhyaPorts`). Regra pura: sem banco, sem tela.
 */

/** Sem acento, em maiúsculas e sem espaços sobrando. */
export const foldCountry = (value: string | null | undefined) =>
  (value ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toUpperCase();

/** Siglas e nomes em outro idioma que aparecem no cadastro dos parceiros. */
const ALIASES: Record<string, string> = {
  CN: "CHINA",
  CHN: "CHINA",
  IN: "INDIA",
  IND: "INDIA",
  EG: "EGITO",
  EGYPT: "EGITO",
  PK: "PAQUISTAO",
  PAKISTAN: "PAQUISTAO",
  TR: "TURQUIA",
  TURKEY: "TURQUIA",
  VN: "VIETNA",
  VIETNAM: "VIETNA",
  BR: "BRASIL",
  BRAZIL: "BRASIL",
};

export const countryKey = (value: string | null | undefined) => {
  const folded = foldCountry(value);
  return ALIASES[folded] ?? folded;
};

/**
 * Os portos do país, sem repetir, do mais usado para o menos usado (empate:
 * ordem alfabética). País vazio ou sem porto cadastrado: lista vazia.
 */
export function portsOfCountry(
  rows: ReadonlyArray<{
    sankhyaPorts?: readonly SankhyaProductSupplierPort[] | null;
  }>,
  country: string | null | undefined,
): string[] {
  const key = countryKey(country);
  if (!key) return [];
  const count = new Map<string, number>();
  for (const row of rows)
    for (const port of row.sankhyaPorts ?? []) {
      const name = port.port?.trim();
      if (!name || countryKey(port.country) !== key) continue;
      count.set(name, (count.get(name) ?? 0) + 1);
    }
  return [...count.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([name]) => name);
}

/**
 * Os portos de todos os países de uma vez (desempenho, 21/12/2026): país →
 * portos na ordem de `portsOfCountry`. Pequeno, para guardar no lugar das
 * ~140 mil linhas do vínculo produto × fornecedor.
 */
export function portsByCountry(
  rows: ReadonlyArray<{
    sankhyaPorts?: readonly SankhyaProductSupplierPort[] | null;
  }>,
): Record<string, string[]> {
  const counts = new Map<string, Map<string, number>>();
  for (const row of rows)
    for (const port of row.sankhyaPorts ?? []) {
      const name = port.port?.trim();
      const key = countryKey(port.country);
      if (!name || !key) continue;
      const count = counts.get(key) ?? new Map<string, number>();
      count.set(name, (count.get(name) ?? 0) + 1);
      counts.set(key, count);
    }
  const out: Record<string, string[]> = {};
  for (const [key, count] of counts)
    out[key] = [...count.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([name]) => name);
  return out;
}

/**
 * A lista de portos das Configurações: um por linha, em maiúsculas, sem
 * repetir (a grafia igual faz a carga de dois pedidos se juntar).
 */
export function parsePortList(text: string | null | undefined): string[] {
  const seen = new Map<string, string>();
  for (const line of (text ?? "").split(/\r?\n/)) {
    const name = line.replace(/\s+/g, " ").trim().slice(0, 120).toUpperCase();
    if (name && !seen.has(foldCountry(name))) seen.set(foldCountry(name), name);
  }
  return [...seen.values()].sort((a, b) => a.localeCompare(b));
}
