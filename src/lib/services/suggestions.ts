import "server-only";

import {
  getStore,
  type Suggestion,
  type SuggestionTriage,
  type User,
} from "@/lib/db";
import { assertRole } from "@/lib/auth/permissions";
import { audit } from "./audit";

/*
 * Modo Sugestão (dono, 25/12/2026; docs/SUGESTOES.md): a equipe Wellmix clica
 * numa parte da tela e diz o que melhorar. As fotos e a voz ficam no
 * armazenamento, com a chave na própria linha, e só o administrador as abre.
 */

export interface NewSuggestion {
  body: string;
  path: string;
  pageTitle: string;
  selector: string;
  elementTag: string;
  elementText: string;
  viewport: string;
  viewProfile: string | null;
  elementPhoto: File | null;
  pagePhoto: File | null;
  audio: File | null;
}

/** Voz aceita, pelo que o navegador grava, e a extensão no armazenamento. */
const AUDIO: Record<string, string> = {
  "audio/webm": "webm",
  "audio/mp4": "mp4",
};
const baseMime = (mime: string) => mime.toLowerCase().split(";")[0].trim();

async function savePhoto(file: File | null, name: string) {
  if (!file) return null;
  const bytes = new Uint8Array(await file.arrayBuffer());
  // JPEG de verdade: a foto que o próprio modo tira.
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff)
    throw new Error("suggestion_photo_invalid");
  return (await getStore().putFile(bytes, `${name}.jpg`, "image/jpeg")).key;
}

/** Grava a sugestão no nome de quem está logado de verdade. */
export async function createSuggestion(
  author: User,
  input: NewSuggestion,
): Promise<Suggestion> {
  assertRole(author, ["admin", "operator"]);
  if (!input.body && !input.audio) throw new Error("suggestion_empty");
  const audioMime = input.audio ? baseMime(input.audio.type) : null;
  if (audioMime && !AUDIO[audioMime])
    throw new Error("suggestion_audio_invalid");
  const [elementPhotoKey, pagePhotoKey, audioKey] = await Promise.all([
    savePhoto(input.elementPhoto, "sugestao-parte"),
    savePhoto(input.pagePhoto, "sugestao-tela"),
    input.audio && audioMime
      ? getStore()
          .putFile(
            new Uint8Array(await input.audio.arrayBuffer()),
            `sugestao-voz.${AUDIO[audioMime]}`,
            audioMime,
          )
          .then((f) => f.key)
      : null,
  ]);
  return getStore().create("suggestions", {
    userId: author.id,
    userName: author.name,
    viewProfile: input.viewProfile,
    body: input.body || null,
    audioKey,
    audioMime,
    path: input.path,
    pageTitle: input.pageTitle || null,
    selector: input.selector,
    elementTag: input.elementTag || null,
    elementText: input.elementText || null,
    elementPhotoKey,
    pagePhotoKey,
    viewport: input.viewport || null,
  });
}

/** Em análise, descartada, ou de volta a nova (`null`). */
export async function triageSuggestion(
  user: User,
  id: string,
  triage: SuggestionTriage | null,
): Promise<void> {
  assertRole(user, ["admin"]);
  const store = getStore();
  const row = await store.get("suggestions", id);
  if (!row) throw new Error("not_found");
  await store.update("suggestions", id, {
    triage,
    triagedAt: new Date().toISOString(),
    triagedByUserId: user.id,
  });
  await audit(
    user,
    "settings.suggestion",
    "suggestion",
    id,
    `Sugestão de ${row.userName}: ${triage === "analyzing" ? "em análise" : triage === "discarded" ? "descartada" : "de volta às novas"}`,
    { triage: row.triage ?? null },
    { triage },
  );
}

/**
 * O administrador ajusta o texto (dono, 29/12/2026). Só o texto: quem fez, as
 * fotos e a voz ficam como chegaram, e o texto anterior fica na Auditoria.
 */
export async function editSuggestion(
  user: User,
  id: string,
  body: string,
): Promise<void> {
  assertRole(user, ["admin"]);
  const store = getStore();
  const row = await store.get("suggestions", id);
  if (!row) throw new Error("not_found");
  if (!body && !row.audioKey) throw new Error("suggestion_empty");
  const before = row.body ?? null;
  const after = body || null;
  await store.update("suggestions", id, { body: after });
  if (before === after) return;
  await audit(
    user,
    "settings.suggestion",
    "suggestion",
    id,
    `Sugestão de ${row.userName}: texto editado`,
    { body: before },
    { body: after },
  );
}

export const SUGGESTION_TABS = ["open", "done", "discarded", "all"] as const;
export type SuggestionTab = (typeof SUGGESTION_TABS)[number];

/** A aba de cada sugestão: o resultado vence a marca do administrador. */
export function suggestionTab(s: Suggestion): Exclude<SuggestionTab, "all"> {
  if (s.resolved || s.resolution) return "done";
  return s.triage === "discarded" ? "discarded" : "open";
}

export const listSuggestions = () =>
  getStore().list("suggestions", { orderBy: "createdAt", direction: "desc" });
