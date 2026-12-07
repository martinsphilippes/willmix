import type { pt } from "@/i18n/modules/meetings";

/** Os textos da tela da reunião, já no idioma de quem vê. */
export type MeetingLabels = Record<keyof typeof pt, string>;
export type LabelKey = keyof typeof pt;

/** Texto com {nome} trocado. */
export function fmt(
  text: string,
  params?: Record<string, string | number>,
): string {
  if (!params) return text;
  let out = text;
  for (const [k, v] of Object.entries(params))
    out = out.replaceAll(`{${k}}`, String(v));
  return out;
}
