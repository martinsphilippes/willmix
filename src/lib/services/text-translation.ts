import "server-only";

import { createHash } from "node:crypto";
import { z } from "zod";
import { getStore, type Locale } from "@/lib/db";
import { listColumns } from "@/lib/db/lookup";
import { getSettings, setRawSetting } from "@/lib/settings";
import { getAiAdapter, type AiAdapter } from "@/lib/integrations/ai";
import { screenTranslationPrompt } from "@/lib/ai/prompts";
import { isSchemaMissing } from "@/lib/db/errors";
import { dictionaries } from "@/i18n/dictionaries";
import {
  buildNameIndex,
  cacheKeyInput,
  fillTemplate,
  isOnlyNames,
  isTranslatable,
  protectNames,
  restoreNames,
  textTemplate,
  type NameIndex,
} from "@/lib/auto-translate";
import { ownLanguageTexts } from "@/lib/services/own-language";

/*
 * Tradução automática da tela (dono, 02/12/2026; docs/TRANSLATION.md). O
 * navegador manda os textos da tela; aqui cada um vira um molde (números
 * trocados por marcas), procurado no banco (`text_translations`); o que falta
 * vai à IA em lotes e fica guardado. Da segunda vez em diante, ninguém espera
 * a IA. Só com a IA de verdade (modo api): no modo mock ou manual, nada é
 * traduzido (tradução de exemplo não aparece como real).
 */

/** Textos novos (sem tradução guardada) que vão à IA por chamada da rota. */
const MAX_NEW_PER_REQUEST = 120;
/** Por chamada à IA: textos e tamanho somado. */
const AI_BATCH_ITEMS = 40;
const AI_BATCH_CHARS = 6000;
/** Chamadas à IA ao mesmo tempo, numa chamada da rota. */
const AI_PARALLEL = 3;

const aiSchema = z.object({
  items: z
    .array(
      z.object({
        i: z.number().int().nonnegative(),
        t: z.string().nullable().optional(),
      }),
    )
    .default([]),
});

/** Moldes indo à IA neste servidor (duas telas pedindo o mesmo, uma chamada). */
const inFlight = new Set<string>();

const keyOf = (target: Locale, template: string) =>
  createHash("sha256")
    .update(cacheKeyInput(target, template))
    .digest("hex")
    .slice(0, 32);

/*
 * Texto da própria interface (o dicionário do idioma de quem vê) já está no
 * idioma certo: não vai à IA nem ao banco. Igual a um valor do dicionário, ou
 * a um valor com {valores} preenchidos.
 */
const uiKnown = new Map<Locale, { exact: Set<string>; patterns: RegExp[] }>();
function uiTexts(target: Locale) {
  let known = uiKnown.get(target);
  if (known) return known;
  const exact = new Set<string>();
  const patterns: RegExp[] = [];
  for (const value of Object.values(dictionaries[target] ?? {})) {
    if (typeof value !== "string") continue;
    const v = value.replace(/\s+/g, " ").trim();
    if (!v.includes("{")) {
      exact.add(v);
      continue;
    }
    const parts = v.split(/\{[^}]*\}/);
    // Só o valor com texto fixo bastante (não "{n} {unit}").
    if (parts.join("").replace(/[^\p{L}]/gu, "").length < 4) continue;
    patterns.push(
      new RegExp(
        `^${parts.map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("[\\s\\S]*?")}$`,
        "u",
      ),
    );
  }
  known = { exact, patterns };
  uiKnown.set(target, known);
  return known;
}

/** O texto é da interface do portal, no idioma de destino? */
export function isUiText(target: Locale, text: string): boolean {
  const t = text.replace(/\s+/g, " ").trim();
  const { exact, patterns } = uiTexts(target);
  return exact.has(t) || patterns.some((re) => re.test(t));
}

/*
 * Nomes de pessoas, logins e empresas (dono, 10/12/2026): o nome e o e-mail
 * de cada login e os nomes de cada cadastro (fantasia, razão social, contato
 * e grupo econômico), lidos do banco e guardados por alguns minutos nesta
 * instância.
 */
const NAMES_TTL_MS = 10 * 60 * 1000;
let namesCache: { at: number; index: NameIndex } | null = null;
/*
 * Desempenho (21/12/2026): a leitura dos nomes traz todos os cadastros
 * (~33 mil, 2 a 4 s). Uma leitura só por vez nesta instância (as traduções
 * que chegam juntas esperam a mesma) e, vencido o prazo, a tela segue com os
 * nomes guardados enquanto a leitura nova corre por trás.
 */
let namesLoading: Promise<NameIndex | null> | null = null;

/**
 * O índice dos nomes; null quando a leitura falhou e não há nomes guardados
 * nesta instância (a tradução espera, para não traduzir um nome).
 */
function nameIndex(): Promise<NameIndex | null> {
  if (namesCache && Date.now() - namesCache.at < NAMES_TTL_MS)
    return Promise.resolve(namesCache.index);
  if (!namesLoading)
    namesLoading = loadNameIndex().finally(() => {
      namesLoading = null;
    });
  return namesCache ? Promise.resolve(namesCache.index) : namesLoading;
}

/*
 * Os nomes dos cadastros ficam guardados prontos no banco (desempenho,
 * 21/12/2026): `settings`, chave `translation.partyNames`, com a contagem dos
 * cadastros. A instância nova lê essa linha (um cadastro novo muda a contagem
 * e refaz a lista); refeita também a cada 6 h. Os logins, poucos, são lidos
 * sempre.
 */
const STORED_NAMES_KEY = "translation.partyNames";
const STORED_NAMES_TTL_MS = 6 * 60 * 60 * 1000;

async function partyNames(): Promise<string[]> {
  const store = getStore();
  const [[row], count] = await Promise.all([
    store.list("settings", { filter: { key: STORED_NAMES_KEY }, limit: 1 }),
    store.count
      ? store.count("parties", {})
      : store.list("parties", {}).then((r) => r.length),
  ]);
  const stored = row?.value as
    { at?: number; count?: number; names?: string[] } | undefined;
  if (
    stored?.names &&
    stored.count === count &&
    typeof stored.at === "number" &&
    Date.now() - stored.at < STORED_NAMES_TTL_MS
  )
    return stored.names;
  const parties = await listColumns(store, "parties", [
    "name",
    "legalName",
    "contactName",
    "economicGroupName",
  ]);
  const names = [
    ...new Set(
      parties
        .flatMap((p) => [
          p.name,
          p.legalName,
          p.contactName,
          p.economicGroupName,
        ])
        .filter((n): n is string => !!n?.trim()),
    ),
  ];
  await setRawSetting(STORED_NAMES_KEY, {
    at: Date.now(),
    count,
    names,
  }).catch((error: unknown) =>
    console.error("[text-translation] guardar nomes", error),
  );
  return names;
}

/*
 * Queda de conexão no meio da leitura (21/12/2026: "terminated", "other side
 * closed"): até 3 tentativas. Sem nenhuma e sem nomes guardados, null.
 */
const NAMES_ATTEMPTS = 3;

async function loadNameIndex(): Promise<NameIndex | null> {
  for (let attempt = 1; attempt <= NAMES_ATTEMPTS; attempt++) {
    try {
      const [users, parties] = await Promise.all([
        listColumns(getStore(), "users", ["name", "email"]),
        partyNames(),
      ]);
      const index = buildNameIndex([
        ...users.flatMap((u) => [u.name, u.email]),
        ...parties,
      ]);
      namesCache = { at: Date.now(), index };
      return index;
    } catch (error) {
      console.error(
        `[text-translation] nomes (tentativa ${attempt}/${NAMES_ATTEMPTS})`,
        error,
      );
      if (attempt < NAMES_ATTEMPTS)
        await new Promise((r) => setTimeout(r, 300 * attempt));
    }
  }
  return namesCache?.index ?? null;
}

/** Só nos testes: lê os nomes de novo na próxima tradução. */
export function resetNameIndex(): void {
  namesCache = null;
  namesLoading = null;
}

export interface ScreenTranslation {
  /** Texto → tradução (null: já está no idioma de quem vê, fica como está). */
  results: Record<string, string | null>;
  /** Textos ainda sem tradução (a IA não respondeu a tempo): a tela pede de novo depois. */
  pending: string[];
}

/** A tradução da tela está ligada (chave nas Configurações e IA de verdade)? */
export async function screenTranslationOn(): Promise<boolean> {
  const settings = await getSettings();
  // Modo mock também liga a tela (testes e demonstração), mas a rota só
  // traduz com a IA de verdade.
  return (
    settings.autoTranslateScreens && getAiAdapter(settings).mode !== "manual"
  );
}

/**
 * Traduz os textos para o idioma de destino, pelo cache e pela IA. `adapter`
 * só nos testes.
 */
export async function translateScreenTexts(
  target: Locale,
  texts: readonly string[],
  { adapter: given }: { adapter?: AiAdapter } = {},
): Promise<ScreenTranslation> {
  const out: ScreenTranslation = { results: {}, pending: [] };
  const settings = await getSettings();
  const adapter = given ?? getAiAdapter(settings, "translation");
  if (!given && (!settings.autoTranslateScreens || adapter.mode !== "api"))
    return out;

  // Os textos e os moldes deles.
  // Nome de pessoa ou login fica como está; dentro do texto, vira marca.
  // Texto com a marca do idioma de quem vê (escrito por alguém desse idioma,
  // ou cadastro do Sankhya para o português) também fica como está.
  const candidates = [...new Set(texts)].filter(
    (t) => isTranslatable(t) && !isUiText(target, t),
  );
  const [names, own] = await Promise.all([
    nameIndex(),
    ownLanguageTexts(getStore(), target, candidates).catch((error: unknown) => {
      if (!isSchemaMissing(error))
        console.error("[text-translation] idioma de quem escreveu", error);
      return new Set<string>();
    }),
  ]);
  // Sem os nomes, nada é traduzido agora: a tela pede de novo depois.
  if (!names) {
    for (const text of candidates) out.pending.push(text);
    for (const text of new Set(texts))
      if (!candidates.includes(text)) out.results[text] = null;
    return out;
  }
  const byKey = new Map<
    string,
    {
      template: string;
      texts: { text: string; numbers: string[]; names: string[] }[];
    }
  >();
  for (const text of new Set(texts)) {
    if (
      !isTranslatable(text) ||
      isUiText(target, text) ||
      own.has(text) ||
      isOnlyNames(text, names)
    ) {
      out.results[text] = null;
      continue;
    }
    const safe = protectNames(text, names);
    const { template, numbers } = textTemplate(safe.text);
    const key = keyOf(target, template);
    const entry = byKey.get(key) ?? { template, texts: [] };
    entry.texts.push({ text, numbers, names: safe.names });
    byKey.set(key, entry);
  }
  if (!byKey.size) return out;

  const store = getStore();
  const apply = (key: string, translated: string | null) => {
    for (const { text, numbers, names: kept } of byKey.get(key)?.texts ?? []) {
      const filled =
        translated === null ? null : fillTemplate(translated, numbers);
      out.results[text] = filled === null ? null : restoreNames(filled, kept);
    }
  };

  // 1. O que já está guardado.
  let cached: { id: string; text: string | null }[] = [];
  try {
    const ids = [...byKey.keys()];
    for (let i = 0; i < ids.length; i += 200)
      cached.push(
        ...(await store.list("text_translations", {
          filter: { id: ids.slice(i, i + 200) },
        })),
      );
  } catch (error) {
    // Tabela ainda não publicada: segue sem cache (não grava).
    if (!isSchemaMissing(error)) throw error;
    cached = [];
  }
  for (const row of cached) apply(row.id, row.text ?? null);
  const done = new Set(cached.map((r) => r.id));

  // 2. O que falta, à IA (um tanto por vez; o resto volta como pendente).
  const missing = [...byKey.keys()].filter((k) => !done.has(k));
  const now = missing
    .filter((k) => !inFlight.has(k))
    .slice(0, MAX_NEW_PER_REQUEST);
  const later = missing.filter((k) => !now.includes(k));
  for (const k of later)
    out.pending.push(...(byKey.get(k)?.texts.map((t) => t.text) ?? []));
  if (!now.length) return out;

  const batches: string[][] = [];
  let batch: string[] = [];
  let chars = 0;
  for (const k of now) {
    const size = byKey.get(k)!.template.length;
    if (
      batch.length &&
      (batch.length >= AI_BATCH_ITEMS || chars + size > AI_BATCH_CHARS)
    ) {
      batches.push(batch);
      batch = [];
      chars = 0;
    }
    batch.push(k);
    chars += size;
  }
  if (batch.length) batches.push(batch);

  now.forEach((k) => inFlight.add(k));
  try {
    for (let i = 0; i < batches.length; i += AI_PARALLEL)
      await Promise.all(
        batches.slice(i, i + AI_PARALLEL).map(async (keys) => {
          const ok = await translateBatch(target, keys, byKey, adapter);
          for (const k of keys) {
            if (ok.has(k)) apply(k, ok.get(k)!);
            else
              out.pending.push(
                ...(byKey.get(k)?.texts.map((t) => t.text) ?? []),
              );
          }
        }),
      );
  } finally {
    now.forEach((k) => inFlight.delete(k));
  }
  return out;
}

/** Um lote à IA; grava o que voltou certo. Devolve molde → tradução (null = igual). */
async function translateBatch(
  target: Locale,
  keys: string[],
  byKey: Map<string, { template: string }>,
  adapter: AiAdapter,
): Promise<Map<string, string | null>> {
  const got = new Map<string, string | null>();
  const templates = keys.map((k) => byKey.get(k)!.template);
  let json: Record<string, unknown> | null = null;
  try {
    const result = await adapter.complete(
      screenTranslationPrompt(target as "pt" | "en" | "zh", templates),
      null,
      { maxTokens: 8000 },
    );
    json = result?.json ?? null;
  } catch (error) {
    console.error("[text-translation] IA", error);
    return got;
  }
  const parsed = aiSchema.safeParse(json ?? {});
  if (!parsed.success) return got;
  const rows: {
    id: string;
    target: string;
    template: string;
    text: string | null;
    same: boolean;
    model: string | null;
  }[] = [];
  for (const item of parsed.data.items) {
    const key = keys[item.i];
    if (!key || got.has(key)) continue;
    const template = templates[item.i];
    const t = typeof item.t === "string" ? item.t.trim() : null;
    const same = !t || t === template;
    // A tradução precisa manter todas as marcas dos números.
    const marks = template.match(/⟦\d+⟧|⟪\d+⟫/g) ?? [];
    if (!same && marks.some((m) => !t!.includes(m))) continue;
    const text = same ? null : t!.slice(0, 8000);
    got.set(key, text);
    rows.push({
      id: key,
      target,
      template,
      text,
      same,
      model: adapter.model,
    });
  }
  if (rows.length) {
    const store = getStore();
    try {
      // Os dois bancos (Supabase e memória) gravam pela chave; sem isso, só
      // não guarda (a tradução vale para esta tela).
      if (store.upsertMany) await store.upsertMany("text_translations", rows);
    } catch (error) {
      if (!isSchemaMissing(error))
        console.error("[text-translation] grava", error);
    }
  }
  return got;
}
