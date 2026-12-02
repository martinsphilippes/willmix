import "server-only";

/*
 * Credencial da IA gravada nas Configurações (dono, 02/12/2026;
 * docs/TRANSLATION.md, "Credencial e modelo da IA"). Fica cifrada na linha
 * `ai.credentials` da tabela `settings`, fora de DEFAULT_SETTINGS: as
 * Configurações que vão para a tela nunca a levam. `getSettings` só a prende
 * ao objeto das configurações por um WeakMap (não é propriedade, não vai
 * para o navegador), e o adaptador da IA a decifra na hora da chamada.
 *
 * Módulo sem dependências, para `settings.ts` e `ai.ts` usarem sem ciclo.
 */

/** Chave da linha em `settings`. */
export const AI_CREDENTIALS_KEY = "ai.credentials";

export type AiCredentialProvider = "anthropic" | "gateway";

/** Como fica na tabela `settings` (a chave cifrada, nunca o texto). */
export interface StoredAiCredential {
  provider: AiCredentialProvider;
  /** "v1:iv:tag:dados" (encryptSecret). */
  key: string;
  /** Os 4 últimos caracteres, para a tela mostrar qual está gravada. */
  last4: string;
  updatedAt: string;
  updatedBy: string | null;
}

const refs = new WeakMap<object, StoredAiCredential>();

/** O valor gravado é uma credencial válida? */
export function storedAiCredentialFrom(
  value: unknown,
): StoredAiCredential | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const v = value as Partial<StoredAiCredential>;
  if (v.provider !== "anthropic" && v.provider !== "gateway") return null;
  if (typeof v.key !== "string" || !v.key.startsWith("v1:")) return null;
  return {
    provider: v.provider,
    key: v.key,
    last4: typeof v.last4 === "string" ? v.last4 : "",
    updatedAt: typeof v.updatedAt === "string" ? v.updatedAt : "",
    updatedBy: typeof v.updatedBy === "string" ? v.updatedBy : null,
  };
}

/** Prende a credencial gravada ao objeto das configurações (só no servidor). */
export function attachAiCredential(settings: object, value: unknown) {
  const credential = storedAiCredentialFrom(value);
  if (credential) refs.set(settings, credential);
}

/** A credencial gravada, presa por `getSettings`; nula sem nenhuma. */
export function aiCredentialOf(settings: object): StoredAiCredential | null {
  return refs.get(settings) ?? null;
}

/**
 * De onde é a chave colada na tela: "sk-ant-…" é da Anthropic; o resto
 * (a chave do AI Gateway da Vercel, "vck_…") vai pelo gateway.
 */
export function aiProviderOfKey(key: string): AiCredentialProvider {
  return key.trim().startsWith("sk-ant-") ? "anthropic" : "gateway";
}
