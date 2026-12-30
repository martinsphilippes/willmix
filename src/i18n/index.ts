import { LOCALES, type Locale } from "@/lib/db/schema";
import { dictionaries, type DictionaryKey } from "./dictionaries";
import {
  nameOfLabel,
  realName,
  titleWithName,
  withoutPlaceholder,
} from "@/lib/placeholder-name";

export type Translate = ((
  key: DictionaryKey,
  params?: Record<string, string | number>,
) => string) & {
  /** Idioma em uso. */
  locale: Locale;
  /** Tag para Intl (datas e números): pt-BR, en-US, zh-CN. */
  intl: string;
};

export const INTL_TAG: Record<Locale, string> = {
  pt: "pt-BR",
  en: "en-US",
  zh: "zh-CN",
};

export function isLocale(value: unknown): value is Locale {
  return (
    typeof value === "string" && (LOCALES as readonly string[]).includes(value)
  );
}

export function translator(locale: Locale): Translate {
  const dict = dictionaries[locale] ?? dictionaries.pt;
  const t = (key: DictionaryKey, params?: Record<string, string | number>) => {
    let text = dict[key] ?? dictionaries.pt[key] ?? key;
    if (params) {
      for (const [name, value] of Object.entries(params)) {
        text = text.replaceAll(`{${name}}`, String(value));
      }
    }
    return text;
  };
  return Object.assign(t, { locale, intl: INTL_TAG[locale] ?? "pt-BR" });
}

/** Rótulo de requisito traduzido quando a chave é conhecida; senão o rótulo salvo. */
export function requirementLabel(
  t: Translate,
  requirement: { key: string; label: string; role?: string },
) {
  // Rótulo por papel quando o mesmo item mudou de dono (ex.: aprovação da
  // arte, que era da agência nos pedidos antigos e hoje é do fornecedor).
  if (requirement.role) {
    const byRole =
      `req.${requirement.key}.${requirement.role}` as DictionaryKey;
    const text = t(byRole);
    if (text !== byRole) return text;
  }
  const key = `req.${requirement.key}` as DictionaryKey;
  const translated = t(key);
  // O arquivo que a agência envia no Artwork, com o produto no rótulo: o nome
  // de hoje também no que já foi gravado como "Arte · …" ou "Artwork · …"
  // (dono, 30/12/2026).
  if (translated === key && requirement.key.startsWith("art__"))
    return titleWithName(t("req.art"), nameOfLabel(requirement.label));
  // Rótulo gravado com nome de exemplo ("… · Produto novo XPTO"): só o título.
  return translated === key
    ? withoutPlaceholder(requirement.label)
    : translated;
}

/**
 * Nome do produto para a tela: o real, ou "Produto sem nome" quando está
 * vazio ou é o nome de exemplo ("Produto novo XPTO").
 */
export const productNameText = (
  t: Translate,
  name: string | null | undefined,
) => realName(name) ?? t("productName.unnamed");

export const LOCALE_NAMES: Record<Locale, string> = {
  pt: "Português",
  en: "English",
  zh: "中文",
};
