import "server-only";

import { setRawSetting } from "@/lib/settings";
import {
  AI_CREDENTIALS_KEY,
  aiProviderOfKey,
  type StoredAiCredential,
} from "@/lib/integrations/ai-credential-ref";
import {
  encryptSecret,
  encryptionKey,
} from "@/lib/integrations/sankhya-settings";

/*
 * Grava ou tira a credencial da IA das Configurações (dono, 02/12/2026;
 * docs/TRANSLATION.md, "Credencial e modelo da IA"). Cifrada com AES-256-GCM
 * pela chave do servidor (a mesma das credenciais do Sankhya); a tela só vê o
 * provedor e os 4 últimos caracteres. Só o administrador chega aqui.
 */

export class AiCredentialError extends Error {}

/** `key` nulo: tira a gravada (volta a valer a da Vercel). */
export async function saveAiCredential(key: string | null, userId: string) {
  if (!key) {
    await setRawSetting(AI_CREDENTIALS_KEY, null);
    return;
  }
  const secret = encryptionKey();
  // Sem a chave do servidor não grava em texto aberto.
  if (!secret) throw new AiCredentialError("ai_key_no_encryption");
  const value: StoredAiCredential = {
    provider: aiProviderOfKey(key),
    key: encryptSecret(key.trim(), secret),
    last4: key.trim().slice(-4),
    updatedAt: new Date().toISOString(),
    updatedBy: userId,
  };
  await setRawSetting(AI_CREDENTIALS_KEY, value);
}
