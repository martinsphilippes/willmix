import type { Translate } from "@/i18n";
import type { DictionaryKey } from "@/i18n/dictionaries";

/*
 * Textos da tela de contas de Clientes ("cust.*"). A tela de Fornecedores,
 * que usava a mesma tela com os textos "supp.*", saiu em 21/12/2026 (D7a de
 * docs/LIMPEZA_GO_LIVE.md): a ficha do fornecedor é a de Parceiros.
 */
export function accountLabels(t: Translate) {
  return (key: string, vars?: Record<string, string | number>) =>
    t(`cust.${key}` as DictionaryKey, vars);
}

/** Endereço base da tela de Clientes. */
export const ACCOUNT_BASE = "/app/customers";
