"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { getStore } from "@/lib/db";
import type { PmMeeting, PmMeetingItem } from "@/lib/db/schema";
import { canSeeProjectManagement } from "@/lib/project-management";
import {
  DECISIONS,
  FRENTES,
  ITEM_KINDS,
  meetingPath,
  PRIORITIES,
  SPEAKERS,
} from "@/lib/meetings";
import {
  addManualItem,
  appendSegment,
  closeMeeting,
  createMeeting,
  decideItem,
  editItem,
  endMeeting,
  importTranscript,
  meetingState,
  refreshSummary,
  renameMeeting,
  reopenLive,
  runExtraction,
  transcribeChunk,
} from "@/lib/services/meetings";
import { requireUser } from "./helpers";

/*
 * Reuniões com o Well (docs/MEETINGS.md). Mesmo acesso da Gestão do projeto:
 * administradores e os e-mails de PROJECT_MANAGEMENT_EMAILS (o Well).
 * A tela chama estas ações direto (captura, releitura e decisões).
 */

export type MeetingResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: string };

async function allowed() {
  const user = await requireUser();
  if (!canSeeProjectManagement(user)) throw new Error("forbidden");
  return user;
}

async function guarded<T>(fn: () => Promise<T>): Promise<MeetingResult<T>> {
  try {
    return { ok: true, value: await fn() };
  } catch (error) {
    if (error instanceof z.ZodError) return { ok: false, error: "invalid" };
    // O redirect do login passa adiante.
    if (error && typeof error === "object" && "digest" in error) throw error;
    const message = error instanceof Error ? error.message : "failed";
    if (message !== "forbidden" && message !== "already_on_board")
      console.error("meeting action failed", error);
    return { ok: false, error: message };
  }
}

const meetingId = z.string().min(1).max(64);

async function loadMeeting(id: string): Promise<PmMeeting> {
  const meeting = await getStore().get("pm_meetings", meetingId.parse(id));
  if (!meeting) throw new Error("not_found");
  return meeting;
}

async function loadItem(id: string): Promise<PmMeetingItem> {
  const item = await getStore().get("pm_meeting_items", meetingId.parse(id));
  if (!item) throw new Error("not_found");
  return item;
}

const title = z.string().trim().min(1).max(200);

/** Nova reunião (ao vivo ou pela transcrição colada) e abre a tela dela. */
export async function startMeetingAction(form: FormData) {
  const user = await allowed();
  const source = form.get("source") === "paste" ? "paste" : "live";
  const name =
    title.safeParse(form.get("title")).data ??
    `Reunião ${new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit" }).format(new Date())}`;
  const transcript = String(form.get("transcript") ?? "").trim();
  if (source === "paste" && transcript.length < 20)
    redirect(`/app/project-management/reunioes?error=transcript`);
  const meeting = await createMeeting(user, { title: name, source });
  if (source === "paste") {
    await importTranscript(meeting, transcript.slice(0, 400_000));
    // Organiza o que der agora; o resto a tela termina ao abrir.
    const until = Date.now() + 200_000;
    for (let i = 0; i < 12 && Date.now() < until; i++) {
      const r = await runExtraction(meeting.id);
      if (!r.ran || r.pending === 0) break;
    }
  }
  redirect(meetingPath(meeting.id));
}

/** Releitura da tela: a reunião, os itens e os trechos depois de `afterSeq`. */
export async function meetingStateAction(input: {
  id: string;
  afterSeq: number;
}) {
  return guarded(async () => {
    await allowed();
    const state = await meetingState(
      meetingId.parse(input.id),
      z.number().int().min(-1).parse(input.afterSeq),
    );
    if (!state) throw new Error("not_found");
    // Nomes de quem decidiu ou editou (a tela mostra "por Fulano").
    const store = getStore();
    const names: Record<string, string> = {};
    const ids = new Set(
      state.items.flatMap((i) => [i.decidedBy, i.editedBy]).filter(Boolean),
    ) as Set<string>;
    for (const uid of ids) {
      const u = await store.get("users", uid).catch(() => null);
      if (u) names[uid] = u.name;
    }
    return { ...state, names };
  });
}

const chunkSchema = z.object({
  id: meetingId,
  speaker: z.enum(SPEAKERS),
  atSec: z.coerce.number().int().min(0).max(86_400),
});

/** Um pedaço de áudio (~12 s) da aba do Meet ou do microfone. */
export async function transcribeChunkAction(form: FormData) {
  return guarded(async () => {
    await allowed();
    const input = chunkSchema.parse({
      id: form.get("id"),
      speaker: form.get("speaker"),
      atSec: form.get("atSec"),
    });
    const audio = form.get("audio");
    if (!(audio instanceof Blob) || audio.size < 1) throw new Error("invalid");
    if (audio.size > 4_000_000) throw new Error("too_large");
    const meeting = await loadMeeting(input.id);
    if (meeting.status !== "live") throw new Error("not_live");
    const bytes = new Uint8Array(await audio.arrayBuffer());
    const result = await transcribeChunk(meeting, {
      speaker: input.speaker,
      atSec: input.atSec,
      bytes,
      mime: audio.type || "audio/webm",
    });
    if (result.error) throw new Error(result.error);
    return { segment: result.segment };
  });
}

/** Trecho digitado (a call sem áudio ou o que a transcrição perdeu). */
export async function addNoteAction(input: { id: string; text: string }) {
  return guarded(async () => {
    await allowed();
    const meeting = await loadMeeting(input.id);
    const text = z.string().trim().min(1).max(5000).parse(input.text);
    const started = Date.parse(meeting.startedAt ?? meeting.createdAt);
    return appendSegment(meeting, {
      speaker: "text",
      text,
      atSec: Math.max(0, Math.round((Date.now() - started) / 1000)),
    });
  });
}

/** Uma passada da IA nos trechos novos (a tela chama a cada ~20 s). */
export async function extractAction(input: { id: string; final?: boolean }) {
  return guarded(async () => {
    await allowed();
    await loadMeeting(input.id);
    return runExtraction(input.id, { final: !!input.final });
  });
}

const fieldsSchema = z.object({
  kind: z.enum(ITEM_KINDS).optional(),
  title: z.string().trim().min(1).max(300).optional(),
  detail: z.string().trim().max(4000).nullish(),
  frente: z.enum(FRENTES).nullish(),
  priority: z.enum(PRIORITIES).nullish(),
  dueDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullish()
    .or(z.literal("").transform(() => null)),
  targetActivityId: z.string().max(80).nullish(),
  answer: z.string().trim().max(2000).nullish(),
});

/** O que a tela manda; o zod confere os valores aqui no servidor. */
type FieldsInput = { [K in keyof z.input<typeof fieldsSchema>]?: string | null };

export async function editItemAction(input: {
  id: string;
  patch: FieldsInput;
}) {
  return guarded(async () => {
    const user = await allowed();
    const item = await loadItem(input.id);
    const patch = fieldsSchema.parse(input.patch);
    return editItem(user, item, patch);
  });
}

export async function addItemAction(input: {
  id: string;
  fields: FieldsInput;
}) {
  return guarded(async () => {
    const user = await allowed();
    const meeting = await loadMeeting(input.id);
    const f = fieldsSchema.parse(input.fields);
    if (!f.title) throw new Error("invalid");
    const kind = f.kind ?? "story";
    return addManualItem(user, meeting.id, {
      kind,
      title: f.title,
      detail: f.detail ?? null,
      quote: null,
      atSec: null,
      frente: f.frente ?? null,
      priority: f.priority ?? "media",
      dueDate: f.dueDate ?? null,
      targetActivityId: kind === "checklist" ? (f.targetActivityId ?? null) : null,
    });
  });
}

/** Descartar durante a call (repetido, conversa à toa) ou trazer de volta. */
export async function discardItemAction(input: { id: string; undo?: boolean }) {
  return guarded(async () => {
    const user = await allowed();
    const item = await loadItem(input.id);
    if (item.status === "included") throw new Error("already_on_board");
    return getStore().update("pm_meeting_items", item.id, {
      status: input.undo ? "suggested" : "discarded",
      rejectReason: input.undo ? null : item.rejectReason,
      editedBy: user.id,
    });
  });
}

export async function decideItemAction(input: {
  id: string;
  decision: string;
  reason?: string | null;
}) {
  return guarded(async () => {
    const user = await allowed();
    const item = await loadItem(input.id);
    const meeting = await loadMeeting(item.meetingId);
    const decision = z.enum(DECISIONS).parse(input.decision);
    const reason = z
      .string()
      .trim()
      .max(500)
      .nullish()
      .parse(input.reason ?? null);
    const updated = await decideItem(user, meeting, item, decision, reason || null);
    // Reunião já concluída: o resumo acompanha a decisão tardia.
    if (meeting.status === "done") await refreshSummary(meeting);
    return updated;
  });
}

export async function endMeetingAction(input: { id: string }) {
  return guarded(async () => {
    await allowed();
    return endMeeting(await loadMeeting(input.id));
  });
}

export async function reopenMeetingAction(input: { id: string }) {
  return guarded(async () => {
    await allowed();
    return reopenLive(await loadMeeting(input.id));
  });
}

export async function closeMeetingAction(input: { id: string }) {
  return guarded(async () => {
    const user = await allowed();
    return closeMeeting(user, await loadMeeting(input.id));
  });
}

export async function renameMeetingAction(input: { id: string; title: string }) {
  return guarded(async () => {
    await allowed();
    return renameMeeting(await loadMeeting(input.id), title.parse(input.title));
  });
}
