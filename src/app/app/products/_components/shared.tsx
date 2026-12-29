import type { Translate } from "@/i18n";
import { fallbackError } from "@/i18n/error-text";
import type { DictionaryKey } from "@/i18n/dictionaries";

/*
 * Peças compartilhadas do catálogo (ficha do produto, página de NCM, parceiro
 * e linhas): mensagem de erro traduzida e nome de usuário por id.
 */

/** Mensagem de ?error=: traduzida quando o código é do módulo; senão a genérica com o código. */
export function catalogError(
  t: Translate,
  code: string | string[] | undefined,
): string | null {
  if (typeof code !== "string" || !code) return null;
  const key = `catalog.error.${code}` as DictionaryKey;
  const text = t(key);
  if (text !== key) return text;
  // Pedido de nova foto comercial (aba Fotos e medições).
  const photoKey = `photoRequest.error.${code}` as DictionaryKey;
  const photoText = t(photoKey);
  return photoText === photoKey ? fallbackError(t, code) : photoText;
}

/** Nome do usuário por id (listas de "validado por", "registrado por"). */
export function userNameFor(users: Array<{ id: string; name: string }>) {
  return (uid: string | null | undefined) =>
    uid ? (users.find((u) => u.id === uid)?.name ?? "—") : "—";
}
