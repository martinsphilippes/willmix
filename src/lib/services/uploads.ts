import "server-only";

import type { User } from "@/lib/db";
import { dataMode } from "@/lib/env";
import { MAX_DOCUMENT_BYTES } from "./documents";

/*
 * Envio direto do navegador ao armazenamento (arquivos grandes).
 * A Server Action na Vercel aceita ~4 MB por requisição; a arte da embalagem
 * passa disso. O navegador recebe um link assinado do Supabase Storage por
 * arquivo e sobe nele; depois a Server Action só registra o documento
 * (`registerUploadedDocument`). A leitura continua pelo servidor
 * (/api/files).
 */

/** Teto do corpo da requisição na Vercel: acima disso o envio é direto. */
export const SERVER_UPLOAD_BYTES = 4 * 1024 * 1024;
export type UploadToken =
  /** O navegador pede um link assinado por arquivo e sobe nele. */
  { mode: "signed"; maxBytes: number } | { mode: "server"; maxBytes: number };

/** Como o usuário logado sobe um arquivo grande: direto ou, no modo memória, pelo servidor. */
export async function createUploadToken(user: User): Promise<UploadToken> {
  void user; // quem chama já conferiu a sessão (requireUser)
  return dataMode() === "supabase"
    ? { mode: "signed", maxBytes: MAX_DOCUMENT_BYTES }
    : { mode: "server", maxBytes: SERVER_UPLOAD_BYTES };
}

/** Link assinado (Supabase) para o usuário logado subir um arquivo direto. */
export async function createSignedUpload(user: User, name: string) {
  void user; // quem chama já conferiu a sessão (requireUser)
  const { getStore } = await import("@/lib/db");
  const sign = getStore().createSignedUpload;
  if (!sign) throw new Error("signed_upload_unavailable");
  return sign(name);
}
