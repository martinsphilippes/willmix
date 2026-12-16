import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { guideCourseHref } from "@/lib/guide";
import {
  buildGuideIndex,
  type GuideChunk,
  type GuideIndex,
} from "@/lib/guide/search";

/*
 * Base do Guia Wellmix no servidor (docs/GUIDE.md, "Chat do balão"): os
 * mesmos arquivos que o Guia completo baixa (src/lib/guide/knowledge, levados
 * para a função pelo next.config.ts), lidos uma vez por instância e com o
 * índice da busca pronto na memória.
 */

interface RawDoc {
  id: string;
  fonte: string;
  titulo: string;
  tipo: string;
  texto: string;
  url?: string;
}
interface RawTraining {
  id: string;
  fonte: string;
  papel: string;
  tipo: string;
  url?: string;
  curso?: string | null;
  lingua?: string | null;
  atual?: boolean;
  texto: string;
}

export interface GuideKnowledge {
  index: GuideIndex;
  /** Data em que a base foi gerada. */
  generatedAt: string | null;
}

const DIR = join(process.cwd(), "src/lib/guide/knowledge");

async function readGz<T>(file: string): Promise<T | null> {
  const buf = await readFile(join(DIR, `${file}.gz`)).catch(() => null);
  if (!buf) return null;
  try {
    return JSON.parse(gunzipSync(buf).toString("utf8")) as T;
  } catch {
    return null;
  }
}

async function load(): Promise<GuideKnowledge> {
  const [docs, training, platform] = await Promise.all([
    readGz<{ geradoEm?: string; chunks: RawDoc[] }>("docs.json"),
    readGz<{ chunks: RawTraining[] }>("treinamentos.json"),
    readGz<{ chunks: RawDoc[] }>("plataforma.json"),
  ]);
  const chunks: GuideChunk[] = [];
  for (const c of docs?.chunks ?? []) chunks.push({ ...c, url: c.url ?? null });
  for (const c of training?.chunks ?? []) {
    const atual = c.atual !== false;
    const slug = c.curso ? `${c.curso}${c.lingua === "zh" ? "-zh" : ""}` : null;
    chunks.push({
      id: c.id,
      fonte: `${atual ? "Curso" : "Treinamento antigo"} ${c.papel}`,
      titulo: c.fonte,
      tipo: "treinamento",
      sub: c.tipo,
      texto: c.texto,
      url: atual && slug ? guideCourseHref(slug) : null,
      curso: c.curso ?? null,
      lingua: c.lingua ?? null,
      atual,
    });
  }
  for (const c of platform?.chunks ?? [])
    chunks.push({ ...c, tipo: "plataforma", url: c.url ?? null });
  return {
    index: buildGuideIndex(chunks),
    generatedAt: docs?.geradoEm ?? null,
  };
}

let cached: Promise<GuideKnowledge> | null = null;

/** A base com o índice (uma leitura por instância; a falha tenta de novo). */
export function guideKnowledge(): Promise<GuideKnowledge> {
  if (!cached)
    cached = load().catch((error: unknown) => {
      cached = null;
      throw error;
    });
  return cached;
}
