/*
 * Cores e formatos dos dashboards do parceiro (docs/PARTNER_DASHBOARDS.md):
 * a paleta validada do dashidata (`theme/palette.json`, modo claro). A cor
 * segue o que o dado é, nunca a posição na lista; texto usa sempre a tinta.
 */
export const INK = "#0b0b0b";
export const INK_2 = "#52514e";
export const INK_3 = "#6f6e68";
export const GRID = "#e1e0d9";
export const MUTED = "#c3c2b7";
export const SURFACE = "#fcfcfb";
/** Barras de uma dimensão só. */
export const PRIMARY = "#2a78d6";
export const SERIES = {
  paid: "#2a78d6",
  due: "#1baf7a",
  overdue: "#d03b3b",
  forecast: "#eda100",
  done: "#2a78d6",
  planned: "#eda100",
} as const;
export const GOOD = "#006300";
export const BAD = "#b42318";

export type Texts = Record<string, string>;
export type Tx = (
  key: string,
  vars?: Record<string, string | number>,
) => string;

export const txOf =
  (texts: Texts): Tx =>
  (key, vars) =>
    Object.entries(vars ?? {}).reduce(
      (s, [k, v]) => s.replaceAll(`{${k}}`, String(v)),
      texts[key] ?? key,
    );

/** Dinheiro curto ("R$ 1,5 mi") para rótulo de gráfico. */
export function shortMoney(value: number, currency: string, locale: string) {
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      notation: "compact",
      // Sem o mínimo, o servidor e o navegador escrevem diferente ("5,0 mi").
      minimumFractionDigits: 0,
      maximumFractionDigits: 1,
    }).format(value);
  } catch {
    return `${currency} ${Math.round(value)}`;
  }
}

/** "jan. de 27" a partir de AAAA-MM. */
export const monthLabel = (month: string, locale: string) =>
  formatDate(`${month}-15`, locale, MONTH_SHORT).replace(/ de /, " ");

/** Topo "redondo" da escala. */
export function niceMax(value: number): number {
  if (value <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(value));
  const n = value / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
}

import { MONTH_SHORT, formatDate } from "@/lib/dates";
