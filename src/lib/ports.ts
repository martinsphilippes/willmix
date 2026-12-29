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

/** Siglas do porto de chegada do pedido (`orders.arrivalPort`). */
const PORT_CODES: Record<string, string> = {
  NVT: "NAVEGANTES",
  ITJ: "ITAJAI",
  IOA: "ITAPOA",
  SSZ: "SANTOS",
  PNG: "PARANAGUA",
  SFS: "SAO FRANCISCO DO SUL",
  RIG: "RIO GRANDE",
  IBB: "IMBITUBA",
};

const COUNTRIES = new Set(Object.values(ALIASES));

/** "NINGBO, China": o nome e o país escrito depois da última vírgula. */
function splitCountry(name: string): { name: string; country: string | null } {
  const at = name.lastIndexOf(",");
  const country = at > 0 ? countryKey(name.slice(at + 1)) : "";
  return COUNTRIES.has(country)
    ? { name: name.slice(0, at), country }
    : { name, country: null };
}

/**
 * O mesmo porto em outra grafia: "SANTOS", "SSZ" e "Porto de Santos, Brazil"
 * dão a mesma chave, assim como "NINGBO" e "NINGBO, China". Os pedidos
 * antigos têm o nome curto do Sankhya e não são reescritos.
 */
export function portKey(value: string | null | undefined): string {
  const key = foldCountry(splitCountry(value ?? "").name)
    .replace(/\([^)]*\)/g, " ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/^(?:AEROPORTO|PORTO|PORT) (?:DE|DO|DA|OF) /, "");
  return PORT_CODES[key] ?? key;
}

/** O nome da lista para o porto gravado; fora dela, o que está gravado. */
export function listedPort<T extends string | null>(
  value: T,
  list: readonly string[],
): T | string {
  const key = portKey(value);
  return (key && list.find((p) => portKey(p) === key)) || value;
}

/**
 * A lista de portos das Configurações: um por linha, na grafia digitada, sem
 * repetir o mesmo porto, em ordem alfabética.
 */
export function parsePortList(text: string | null | undefined): string[] {
  const seen = new Map<string, string>();
  for (const line of (text ?? "").split(/\r?\n/)) {
    const name = line
      .replace(/\s*,\s*/g, ", ")
      .replace(/\s+/g, " ")
      .replace(/^[\s,]+|[\s,]+$/g, "")
      .slice(0, 120);
    const key = portKey(name);
    if (key && !seen.has(key)) seen.set(key, name);
  }
  return [...seen.values()].sort((a, b) => a.localeCompare(b));
}

/** Da lista de embarque, os portos do país (o nome depois da vírgula). */
export function listedPortsOf(
  list: readonly string[],
  country: string | null | undefined,
): string[] {
  const key = countryKey(country);
  return key ? list.filter((p) => splitCountry(p).country === key) : [];
}
