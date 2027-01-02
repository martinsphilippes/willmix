import "server-only";

import { getStore, type User } from "@/lib/db";
import { LAYOUT_FILE_MAX_BYTES } from "@/lib/sankhya-registry";

/*
 * PDF do layout de embalagem (dono, 02/12/2026; docs/PRODUCT_REGISTRATION.md,
 * "PDF do layout"): o arquivo fica no armazenamento privado do portal, como
 * os outros documentos, e o link que vai ao Sankhya (AD_LAYOUTS.LINK) é o
 * endereço do portal que abre o arquivo com o login (`/api/files/<id>`).
 * Sem login, o portal pede a entrada e depois abre o PDF. Nada fica público
 * (a primeira versão, de 01/12/2026, usava um bucket público; o dono trocou).
 *
 * O navegador sobe direto por um link assinado (o PDF passa do limite de
 * corpo da Vercel); o servidor confere o arquivo e registra o documento
 * antes de gravar o link.
 */

/** Chave do envio (o formato dos ids do armazenamento). */
export const LAYOUT_FILE_KEY = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;

export class LayoutFileError extends Error {}

/** Link assinado para o navegador subir o PDF direto (PUT). */
export async function signLayoutUpload(
  name: string,
): Promise<{ key: string; url: string }> {
  const sign = getStore().createSignedUpload;
  // Sem o armazenamento do Supabase (modo memória): sem envio direto.
  if (!sign) throw new LayoutFileError("upload_off");
  try {
    return await sign(name.replace(/\.pdf$/i, "") + ".pdf");
  } catch {
    throw new LayoutFileError("upload");
  }
}

/**
 * Registra o PDF que subiu como documento interno e devolve o endereço do
 * portal que o abre (o que vai ao Sankhya). Arquivo que não é PDF ou passa
 * do tamanho é apagado.
 */
export async function layoutFileLink(
  user: User,
  key: string,
  origin: string,
): Promise<string> {
  if (!LAYOUT_FILE_KEY.test(key) || !/^https?:\/\/[^/\s]+$/.test(origin))
    throw new LayoutFileError("upload");
  const store = getStore();
  const stored = await store.statFile(key).catch(() => null);
  if (!stored) throw new LayoutFileError("upload");
  if (
    !(stored.mime ?? "").toLowerCase().startsWith("application/pdf") ||
    stored.size > LAYOUT_FILE_MAX_BYTES
  ) {
    const { fileKeyTaken } = await import("./documents");
    if (!(await fileKeyTaken(key))) await store.removeFile(key).catch(() => {});
    throw new LayoutFileError("upload");
  }
  const { registerUploadedDocument } = await import("./documents");
  try {
    const doc = await registerUploadedDocument(user, key, {
      type: "art",
      visibility: "internal",
    });
    return `${origin}/api/files/${doc.id}`;
  } catch {
    throw new LayoutFileError("upload");
  }
}

/** O PDF trocado pelo lápis da linha; devolve o endereço que vai ao Sankhya. */
export async function saveLayoutFile(
  user: User,
  file: File,
  origin: string,
): Promise<string> {
  if (!/^https?:\/\/[^/\s]+$/.test(origin)) throw new LayoutFileError("upload");
  if (
    !file.type.toLowerCase().startsWith("application/pdf") &&
    !/\.pdf$/i.test(file.name)
  )
    throw new LayoutFileError("pdf");
  const { uploadDocument } = await import("./documents");
  const doc = await uploadDocument(user, file, {
    type: "art",
    visibility: "internal",
  });
  return `${origin}/api/files/${doc.id}`;
}
