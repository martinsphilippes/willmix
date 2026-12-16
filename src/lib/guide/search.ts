/*
 * Busca do Guia Wellmix no servidor (docs/GUIDE.md, "Chat do balão"): a mesma
 * busca BM25 do Guia completo (src/lib/guide/guia.html, `buscarNaBase`),
 * feita aqui para o chat do balão, que pergunta pela rota /api/guide/chat.
 * Regra pura, sem banco nem arquivo.
 */

export interface GuideChunk {
  id: string;
  fonte: string;
  titulo: string;
  /** doc, plataforma, treinamento, roteiro, codigo, historico. */
  tipo: string;
  texto: string;
  url?: string | null;
  /** Treinamento: curso, língua, módulo/quiz/guia/catalogo e se é o atual. */
  curso?: string | null;
  lingua?: string | null;
  sub?: string | null;
  atual?: boolean;
}

export interface GuideIndex {
  chunks: GuideChunk[];
  byId: Map<string, number>;
  norms: string[];
  post: Map<string, number[]>;
  len: Float32Array;
  mean: number;
}

const STOP = new Set(
  "a o as os de da do das dos e em no na nos nas um uma uns umas para pra por com que se ao aos ou como mais mas nao sem sobre entre quando qual quais quem onde ser sao foi tem ter ha isso esse essa este esta isto pelo pela pelos pelas seu sua seus suas lhe ja tambem cada me eu voce ele ela eles elas nos vai vou fica ficam the of and to is in it".split(
    " ",
  ),
);

export const normText = (s: string) =>
  String(s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");

function stem(t: string): string {
  if (t.length <= 3 || /^\d/.test(t)) return t;
  if (t.endsWith("coes")) return t.slice(0, -4) + "cao";
  if (t.endsWith("oes") || t.endsWith("aes")) return t.slice(0, -3) + "ao";
  if (t.endsWith("ais") && t.length > 5) return t.slice(0, -3) + "al";
  if (t.endsWith("eis") && t.length > 5) return t.slice(0, -3) + "el";
  if (t.endsWith("ns")) return t.slice(0, -2) + "m";
  if (t.endsWith("res") || t.endsWith("zes") || t.endsWith("ses"))
    return t.slice(0, -2);
  if (t.endsWith("s") && t.length > 4) return t.slice(0, -1);
  return t;
}

/** Termos da busca (português sem acento; chinês em pares de caracteres). */
export function terms(s: string): string[] {
  const n = normText(s);
  const out = n
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length > 1 && !STOP.has(t))
    .map(stem);
  for (const r of n.match(/[㐀-鿿]+/g) ?? []) {
    if (r.length === 1) out.push(r);
    for (let i = 0; i + 1 < r.length; i++) out.push(r.slice(i, i + 2));
  }
  return out;
}

const WEIGHT: Record<string, number> = {
  doc: 1,
  plataforma: 1.05,
  treinamento: 1,
  codigo: 0.85,
  historico: 0.8,
  roteiro: 0.7,
};

/** Pergunta sobre treinamento, curso, aula, quiz ou prova: os cursos sobem. */
export const ABOUT_TRAINING =
  /(treinament|curso|m[oó]dulo|quiz|prova|v[ií]deo|aula|aprend|capelo|guia r[aá]pido|pr[aá]tica|培训|课程|单元|测验|视频)/i;

export function buildGuideIndex(chunks: GuideChunk[]): GuideIndex {
  const post = new Map<string, number[]>();
  const len = new Float32Array(chunks.length);
  const norms: string[] = [];
  let total = 0;
  chunks.forEach((c, i) => {
    norms.push(normText(c.texto));
    const toks = terms(`${c.titulo} ${c.titulo} ${c.texto}`);
    len[i] = toks.length;
    total += toks.length;
    const tf = new Map<string, number>();
    for (const t of toks) tf.set(t, (tf.get(t) ?? 0) + 1);
    for (const [t, n] of tf) {
      let a = post.get(t);
      if (!a) post.set(t, (a = []));
      a.push(i, n);
    }
  });
  return {
    chunks,
    byId: new Map(chunks.map((c, i) => [c.id, i])),
    norms,
    post,
    len,
    mean: total / Math.max(1, chunks.length),
  };
}

export interface SearchOptions {
  k?: number;
  /** Curso do papel de quem pergunta (os trechos dele sobem). */
  course?: string | null;
  /** Só um tipo de fonte. */
  tipo?: string | null;
}

/** Os trechos mais relevantes para a consulta (índices em `chunks`). */
export function searchGuide(
  index: GuideIndex,
  query: string,
  options: SearchOptions = {},
): number[] {
  const k = options.k ?? 6;
  const qt = [...new Set(terms(query))];
  if (!qt.length) return [];
  const score = new Map<number, number>();
  const cover = new Map<number, number>();
  const N = index.chunks.length;
  for (const t of qt) {
    const a = index.post.get(t);
    if (!a) continue;
    const df = a.length / 2;
    const idf = Math.log(1 + (N - df + 0.5) / (df + 0.5));
    for (let j = 0; j < a.length; j += 2) {
      const i = a[j];
      const n = a[j + 1];
      const s =
        (idf * (n * 2.2)) /
        (n + 1.2 * (0.25 + (0.75 * index.len[i]) / index.mean));
      score.set(i, (score.get(i) ?? 0) + s);
      cover.set(i, (cover.get(i) ?? 0) + 1);
    }
  }
  const phrase = normText(query).replace(/\s+/g, " ").trim();
  const training = ABOUT_TRAINING.test(query);
  const out: Array<{ i: number; v: number }> = [];
  for (const [i, s] of score) {
    const c = index.chunks[i];
    if (options.tipo && c.tipo !== options.tipo) continue;
    let v =
      s *
      (WEIGHT[c.tipo] ?? 1) *
      (0.45 + (0.55 * (cover.get(i) ?? 0)) / qt.length);
    if (c.tipo === "treinamento") {
      if (c.atual === false) v *= 0.35;
      else {
        if (c.sub === "catalogo") v *= 1.15;
        else if (c.sub === "quiz") v *= 0.85;
        if (training) v *= 1.35;
        if (options.course && c.curso === options.course) v *= 1.3;
        if (c.lingua === "zh") v *= 0.8;
      }
    }
    if (phrase.length > 6 && index.norms[i].includes(phrase)) v *= 1.4;
    out.push({ i, v });
  }
  out.sort((a, b) => b.v - a.v);
  return out.slice(0, k).map((x) => x.i);
}

/** Um pedaço do trecho em volta do primeiro termo da consulta. */
export function snippetOf(c: GuideChunk, query: string, size = 300): string {
  const n = normText(c.texto);
  let pos = -1;
  for (const t of terms(query).filter((x) => x.length >= 4)) {
    const p = n.indexOf(t);
    if (p >= 0 && (pos < 0 || p < pos)) pos = p;
  }
  const start = Math.max(0, (pos < 0 ? 0 : pos) - 100);
  const s = c.texto
    .slice(start, start + size)
    .replace(/\s+/g, " ")
    .trim();
  return (
    (start > 0 ? "…" : "") + s + (start + size < c.texto.length ? "…" : "")
  );
}

/** Nome legível da fonte ("DELIVERY.md › Canal e pausa", "Curso Fornecedor · Módulo 2"). */
export function sourceLabel(c: GuideChunk): string {
  return c.titulo || c.fonte;
}
