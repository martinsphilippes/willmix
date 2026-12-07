import "server-only";

import { supabaseEnv } from "@/lib/env";
import { TRAINING_BUCKET } from "@/lib/training";

/**
 * Arquivo de um treinamento no Supabase Storage (bucket privado `training`;
 * docs/TRAINING.md, seção 5), com a chave service_role, só no servidor.
 * Repassa o pedaço pedido (Range) para o vídeo andar sem baixar tudo.
 * Sem o Supabase (modo memória dos testes), não há arquivo: null.
 */
export async function fetchTrainingFile(
  path: string,
  range: string | null,
): Promise<{
  status: number;
  body: ReadableStream<Uint8Array>;
  headers: Record<string, string>;
} | null> {
  const env = supabaseEnv();
  if (!env) return null;
  const url = `${env.url}/storage/v1/object/${TRAINING_BUCKET}/${path
    .split("/")
    .map(encodeURIComponent)
    .join("/")}`;
  const res = await fetch(url, {
    headers: {
      apikey: env.key,
      Authorization: `Bearer ${env.key}`,
      ...(range ? { Range: range } : {}),
    },
    cache: "no-store",
  });
  if (res.status === 400 || res.status === 404) return null;
  if (!res.ok || !res.body) throw new Error(`training file ${res.status}`);
  const headers: Record<string, string> = {};
  for (const name of ["content-length", "content-range", "accept-ranges"]) {
    const value = res.headers.get(name);
    if (value) headers[name] = value;
  }
  return { status: res.status, body: res.body, headers };
}
