import "server-only";

import { randomUUID } from "node:crypto";
import { dataMode, supabaseEnv } from "@/lib/env";
import { LAYOUT_FILE_MAX_BYTES } from "@/lib/sankhya-registry";

/*
 * PDF do layout de embalagem (dono, 01/12/2026; docs/PRODUCT_REGISTRATION.md,
 * "Grupo, Cód. da Linha e Layout: buscar e cadastrar"): o arquivo sobe para
 * o armazenamento do Supabase e o link que vai ao Sankhya (AD_LAYOUTS.LINK)
 * é o próprio endereço do arquivo lá. O Sankhya abre o link sem login do
 * portal; por isso estes PDFs ficam num bucket próprio e público
 * ("layouts"), só de PDF, separado do bucket privado dos documentos. O nome
 * do arquivo leva 32 caracteres ao acaso: só abre quem tem o link.
 *
 * O navegador sobe direto por um link assinado (o PDF passa do limite de
 * corpo da Vercel); o servidor confere o arquivo antes de gravar o link.
 */

export const LAYOUT_BUCKET = "layouts";
const KEY = /^[a-f0-9]{32}-[A-Za-z0-9-]{1,40}\.pdf$/;

export class LayoutFileError extends Error {}

function storage() {
  const env = dataMode() === "supabase" ? supabaseEnv() : null;
  if (!env) throw new LayoutFileError("upload_off");
  const url = env.url.replace(/\/$/, "");
  const headers = (extra: Record<string, string> = {}) => ({
    apikey: env.key,
    Authorization: `Bearer ${env.key}`,
    ...extra,
  });
  return { url, headers };
}

/** "Arte Final (v2).PDF" → "<32 hex>-arte-final-v2.pdf". */
export function layoutFileKey(name: string): string {
  const base =
    name
      .replace(/\.pdf$/i, "")
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^A-Za-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .toLowerCase()
      .slice(0, 40)
      .replace(/-+$/, "") || "layout";
  return `${randomUUID().replace(/-/g, "")}-${base}.pdf`;
}

/** Cria o bucket público dos layouts na primeira vez (já existe: segue). */
async function ensureBucket() {
  const { url, headers } = storage();
  const res = await fetch(`${url}/storage/v1/bucket`, {
    method: "POST",
    headers: headers({ "Content-Type": "application/json" }),
    body: JSON.stringify({
      id: LAYOUT_BUCKET,
      name: LAYOUT_BUCKET,
      public: true,
      file_size_limit: LAYOUT_FILE_MAX_BYTES,
      allowed_mime_types: ["application/pdf"],
    }),
    cache: "no-store",
  });
  if (res.ok) return;
  const text = await res.text();
  if (res.status === 409 || /already exists|duplicate/i.test(text)) return;
  throw new LayoutFileError("upload");
}

/** Link assinado para o navegador subir o PDF direto (PUT). */
export async function signLayoutUpload(
  name: string,
): Promise<{ key: string; url: string }> {
  const { url, headers } = storage();
  const key = layoutFileKey(name);
  const sign = () =>
    fetch(`${url}/storage/v1/object/upload/sign/${LAYOUT_BUCKET}/${key}`, {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: "{}",
      cache: "no-store",
    });
  let res = await sign();
  if (!res.ok) {
    // Primeira vez: o bucket ainda não existe.
    await ensureBucket();
    res = await sign();
  }
  if (!res.ok) throw new LayoutFileError("upload");
  const body = (await res.json()) as { url?: string };
  if (!body.url) throw new LayoutFileError("upload");
  return { key, url: `${url}/storage/v1${body.url}` };
}

/**
 * O endereço do PDF no armazenamento (o que vai ao Sankhya), depois de
 * conferir que o arquivo subiu e é um PDF dentro do tamanho.
 */
export async function layoutFileLink(key: string): Promise<string> {
  if (!KEY.test(key)) throw new LayoutFileError("upload");
  const { url, headers } = storage();
  const res = await fetch(`${url}/storage/v1/object/${LAYOUT_BUCKET}/${key}`, {
    method: "HEAD",
    headers: headers(),
    cache: "no-store",
  });
  if (!res.ok) throw new LayoutFileError("upload");
  const type = res.headers.get("content-type") ?? "";
  const size = Number(res.headers.get("content-length") ?? 0);
  if (!type.startsWith("application/pdf") || size > LAYOUT_FILE_MAX_BYTES)
    throw new LayoutFileError("upload");
  return `${url}/storage/v1/object/public/${LAYOUT_BUCKET}/${key}`;
}
