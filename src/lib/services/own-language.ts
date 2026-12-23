import "server-only";

import { createHash } from "node:crypto";
import type { Locale } from "@/lib/db";
import type { Store } from "@/lib/db/store";
import type { TableName } from "@/lib/db/schema";
import { isTranslatable } from "@/lib/auto-translate";

/*
 * Texto no idioma de quem o escreveu (dono, 21/12/2026; docs/TRANSLATION.md,
 * "Nunca para o idioma de quem escreveu"): nenhum texto inserido por uma
 * pessoa é traduzido para o idioma dela, e nada que vem do Sankhya nos
 * cadastros é traduzido para o português. Ex.: o nome em inglês que a Wellmix
 * dá a um produto fica em inglês para quem vê em português.
 *
 * Cada texto gravado ganha uma marca na tabela das traduções
 * (`text_translations`, `model = "own"`, `same = true`) pela chave
 * `ownTextKey(idioma, texto)`, separada da chave das traduções. A tradução
 * da tela confere a marca antes de tudo: com ela, o texto fica como está
 * para quem vê naquele idioma (os outros idiomas seguem traduzindo).
 */

export const OWN_MODEL = "own";

/** Espaços juntados e pontas aparadas (o mesmo no SQL da carga inicial). */
export const ownTextNormal = (text: string) => text.replace(/\s+/g, " ").trim();

/** Chave da marca: idioma + texto, sem os números trocados nem os nomes. */
export function ownTextKey(locale: Locale, text: string): string {
  return createHash("sha256")
    .update(`own\n${locale}\n${ownTextNormal(text)}`)
    .digest("hex")
    .slice(0, 32);
}

const CJK = /[\u3400-\u9fff\uf900-\ufaff]/;
/** Até quantos textos de uma gravação ganham a marca. */
const MAX_TEXTS_PER_WRITE = 200;
/** Texto maior que isso não aparece inteiro num nó da tela. */
const MAX_TEXT_CHARS = 4000;

/*
 * Tabelas que não são texto de pessoa para a tela: registros internos, o
 * chat (que tem a tradução própria, docs/CHAT_IDENTITY.md), rascunhos e a
 * própria tabela das traduções.
 */
const SKIP_TABLES = new Set<string>([
  "text_translations",
  "users",
  "notifications",
  "audit_log",
  "settings",
  "request_drafts",
  "form_drafts",
  "sankhya_stage_rows",
  "conversation_topics",
  "messages",
  "product_chat_messages",
  "video_watches",
  "process_events",
  "order_summaries",
  "kpi_snapshots",
  "training_progress",
  "step_touches",
]);

/*
 * Palavra solta no formato de situação ou chave interna ("CANCELLED",
 * "approved", "in_progress"): é o sistema que grava, não uma pessoa
 * (21/12/2026). A palavra com a primeira maiúscula ("Vermelho") fica.
 */
export const isInternalWord = (text: string) =>
  /^[a-z][a-z0-9]*(?:[_-][a-z0-9]+)*$/.test(text) ||
  /^[A-Z][A-Z0-9]*(?:[_-][A-Z0-9]+)*$/.test(text);

/** Os textos de uma gravação (também dentro dos campos JSON). */
export function writtenTexts(value: unknown): string[] {
  const out = new Set<string>();
  const walk = (v: unknown, depth: number) => {
    if (out.size >= MAX_TEXTS_PER_WRITE || depth > 6 || v == null) return;
    if (typeof v === "string") {
      const t = ownTextNormal(v);
      if (t.length <= MAX_TEXT_CHARS && isTranslatable(t) && !isInternalWord(t))
        out.add(t);
      return;
    }
    if (Array.isArray(v)) {
      for (const item of v) walk(item, depth + 1);
      return;
    }
    if (typeof v === "object")
      for (const item of Object.values(v as Record<string, unknown>))
        walk(item, depth + 1);
  };
  walk(value, 0);
  return [...out];
}

/**
 * Os textos que levam a marca do idioma: o ideograma não é de quem escreve em
 * português ou inglês (é o texto do fornecedor que a Wellmix copiou de um
 * lugar para outro, e que ela precisa ver traduzido).
 */
export function ownTextsOf(locale: Locale, texts: readonly string[]): string[] {
  return locale === "zh" ? [...texts] : texts.filter((t) => !CJK.test(t));
}

/** As linhas das marcas, para o `upsertMany` da tabela das traduções. */
export function ownRows(locale: Locale, texts: readonly string[]) {
  return ownTextsOf(locale, texts).map((t) => ({
    id: ownTextKey(locale, t),
    target: locale,
    template: t,
    text: null,
    same: true,
    model: OWN_MODEL,
  }));
}

/**
 * O idioma de quem escreve: o da empresa do login pelo país (o primeiro de
 * `allowedLocales`); a equipe da Wellmix e o administrador, português.
 */
async function authorLocale(): Promise<Locale | null> {
  const [{ getSessionUser }, { localesForUser }] = await Promise.all([
    import("@/lib/auth/session"),
    import("@/i18n/server"),
  ]);
  const user = await getSessionUser();
  if (!user) return null;
  if (user.role === "admin" || !user.partyId) return "pt";
  return (await localesForUser(user))[0] ?? null;
}

/**
 * Depois de uma gravação feita por uma pessoa (ação da tela, com login): os
 * textos dela ganham a marca do idioma de quem escreveu, gravada depois da
 * resposta (`after` do Next), sem atrasar a gravação. Fora de uma requisição
 * (job, teste, script) ou numa página aberta (GET), nada. Nunca falha a
 * gravação.
 */
export async function noteOwnLanguageWrite(
  base: Store,
  table: TableName,
  data: unknown,
): Promise<void> {
  if (SKIP_TABLES.has(table) || !base.upsertMany) return;
  let after: (task: () => Promise<void>) => void;
  try {
    const [{ headers }, server] = await Promise.all([
      import("next/headers"),
      import("next/server"),
    ]);
    const method = (
      (await headers()).get("x-wm-method") ?? "GET"
    ).toUpperCase();
    if (method === "GET" || method === "HEAD") return;
    after = server.after;
  } catch {
    return; // Fora de uma requisição.
  }
  try {
    const locale = await authorLocale();
    if (!locale) return;
    const rows = ownRows(locale, writtenTexts(data));
    if (!rows.length) return;
    after(async () => {
      try {
        await base.upsertMany!("text_translations", rows);
      } catch (error) {
        console.error("[own-language]", error);
      }
    });
  } catch (error) {
    console.error("[own-language]", error);
  }
}

/** Dos textos da tela, os que levam a marca do idioma de quem vê. */
export async function ownLanguageTexts(
  store: Store,
  target: Locale,
  texts: readonly string[],
): Promise<Set<string>> {
  const byKey = new Map<string, string[]>();
  for (const text of texts) {
    const key = ownTextKey(target, text);
    byKey.set(key, [...(byKey.get(key) ?? []), text]);
  }
  const hits = new Set<string>();
  const ids = [...byKey.keys()];
  for (let i = 0; i < ids.length; i += 200) {
    const rows = await store.list("text_translations", {
      filter: { id: ids.slice(i, i + 200) },
    });
    for (const row of rows)
      if (row.model === OWN_MODEL)
        for (const text of byKey.get(row.id) ?? []) hits.add(text);
  }
  return hits;
}
