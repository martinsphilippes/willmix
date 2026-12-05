import type { Translate } from "@/i18n";
import { dictionaries, type DictionaryKey } from "@/i18n/dictionaries";
import { fallbackError } from "@/i18n/error-text";

/** Texto do erro da carga: os da carga, os do book e os da leitura da planilha. */
export function batchErrorText(
  t: Translate,
  code: string | null | undefined,
  maxItems: number,
): string | null {
  if (!code) return null;
  const known = [
    `bookingBatch.error.${code}`,
    `bookingLots.error.${code}`,
    `sheetImport.error.${code}`,
    `common.${code}`,
  ].find((k) => k in dictionaries.pt) as DictionaryKey | undefined;
  return known ? t(known, { n: maxItems }) : fallbackError(t, code);
}
