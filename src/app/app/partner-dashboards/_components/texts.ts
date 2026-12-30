import type { Translate } from "@/i18n";
import type { DictionaryKey } from "@/i18n/dictionaries";
import { pt } from "@/i18n/modules/partner-dashboards";

/** Os textos dos dashboards no idioma de quem vê, para a parte do navegador. */
export const dashTexts = (t: Translate): Record<string, string> =>
  Object.fromEntries(
    Object.keys(pt)
      .filter((k) => k.startsWith("pdash."))
      .map((k) => [k.slice(6), t(k as DictionaryKey)]),
  );
