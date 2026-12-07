import "server-only";
import { getStore } from "@/lib/db";
import type {
  BaseRow,
  PmMeeting,
  PmMeetingItem,
  PmMeetingSegment,
  User,
} from "@/lib/db/schema";
import { getSettings } from "@/lib/settings";
import { aiErrorCode, getAiAdapter } from "@/lib/integrations/ai";
import {
  transcribeAudio,
  transcriptionMode,
} from "@/lib/integrations/transcription";
import { projectDocRowId } from "@/lib/project-management";
import {
  type BoardStory,
  type Decision,
  type ItemKind,
  type Speaker,
} from "@/lib/meetings";
import {
  extractionPrompt,
  mockExtraction,
  parseExtraction,
  planExtraction,
  type NewItemFields,
} from "@/lib/meetings/extraction";
import {
  boardStories,
  currentPhase,
  nextActivityKey,
  registroDoc,
  storyDoc,
  withChecklistItem,
  type BoardContext,
} from "@/lib/meetings/board";
import { meetingSummary } from "@/lib/meetings/summary";

/*
 * Reuniões com o Well (docs/MEETINGS.md): gravação dos trechos, organização
 * pela IA, decisões da revisão e a escrita no quadro da Gestão do projeto.
 * Quem chama (actions/meetings.ts) já conferiu o acesso.
 */

/** AAAA-MM-DD no horário de Brasília. */
export const todayBr = (now = new Date()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(
    now,
  );

/** Trechos que a transcrição inventa no silêncio (não viram fala). */
const NOISE = [
  /^(obrigad[oa]( por assistir)?|legendas? (pela|por) .*|tchau)[.!]?$/i,
  /^[\s.,!?…-]*$/,
];
export const isNoise = (text: string) =>
  NOISE.some((r) => r.test(text.trim()));

const MAX_PROMPT_CHARS = 14_000;
const CONTEXT_SEGMENTS = 4;
const LOCK_MS = 120_000;

async function activities() {
  const rows = await getStore().list("project_docs", {
    filter: { collection: "atividades" },
  });
  return rows.map((r) => ({ id: r.docId, rowId: r.id, data: r.data ?? {} }));
}

export async function listMeetings(): Promise<PmMeeting[]> {
  const rows = await getStore().list("pm_meetings", {
    orderBy: "createdAt",
    direction: "desc",
    limit: 200,
  });
  return rows;
}

export async function meetingItems(meetingId: string) {
  const rows = await getStore().list("pm_meeting_items", {
    filter: { meetingId },
  });
  return rows.sort(
    (a, b) =>
      (a.position ?? 0) - (b.position ?? 0) ||
      a.createdAt.localeCompare(b.createdAt),
  );
}

export async function meetingSegments(meetingId: string, afterSeq = -1) {
  const rows = await getStore().list("pm_meeting_segments", {
    filter: { meetingId },
  });
  return rows.filter((s) => s.seq > afterSeq).sort((a, b) => a.seq - b.seq);
}

/** O que a tela da reunião precisa de uma vez (a releitura manda só os trechos novos). */
export async function meetingState(meetingId: string, afterSeq = -1) {
  const store = getStore();
  const meeting = await store.get("pm_meetings", meetingId);
  if (!meeting) return null;
  const [items, segments] = await Promise.all([
    meetingItems(meetingId),
    meetingSegments(meetingId, afterSeq),
  ]);
  return { meeting, items, segments };
}

export async function storiesForMeetings(): Promise<BoardStory[]> {
  return boardStories(await activities());
}

export async function createMeeting(
  user: User,
  input: { title: string; source: "live" | "paste" },
): Promise<PmMeeting> {
  const now = new Date().toISOString();
  return getStore().create("pm_meetings", {
    title: input.title,
    status: input.source === "paste" ? "review" : "live",
    source: input.source,
    startedBy: user.id,
    startedAt: now,
    endedAt: input.source === "paste" ? now : null,
    extractedSeq: -1,
    extractLockUntil: null,
    lastExtractAt: null,
    lastError: null,
    summary: null,
  });
}

/** Grava um trecho com o próximo número livre (dois pedaços chegam juntos: o Meet e o microfone). */
export async function appendSegment(
  meeting: PmMeeting,
  input: { speaker: Speaker; text: string; atSec: number | null },
): Promise<PmMeetingSegment | null> {
  const text = input.text.trim();
  if (!text || isNoise(text)) return null;
  const store = getStore();
  const started = Date.parse(meeting.startedAt ?? meeting.createdAt);
  let seq = Math.max(0, Date.now() - started);
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      return await store.create("pm_meeting_segments", {
        meetingId: meeting.id,
        seq,
        speaker: input.speaker,
        text: text.slice(0, 20_000),
        atSec: input.atSec,
      });
    } catch (error) {
      // Número já usado por outro pedaço no mesmo milissegundo: o seguinte.
      if (attempt === 4) throw error;
      seq += 1 + attempt;
    }
  }
  return null;
}

/** Transcreve o pedaço de áudio e grava o trecho. */
export async function transcribeChunk(
  meeting: PmMeeting,
  input: { speaker: Speaker; atSec: number; bytes: Uint8Array; mime: string },
) {
  const settings = await getSettings();
  try {
    const result = await transcribeAudio(settings, input.bytes, input.mime);
    if (!result) return { segment: null, error: "transcription_off" };
    const segment = await appendSegment(meeting, {
      speaker: input.speaker,
      text: result.text,
      atSec: input.atSec,
    });
    return { segment, error: null };
  } catch (error) {
    const code = `ai_${aiErrorCode(error)}`;
    await getStore()
      .update("pm_meetings", meeting.id, { lastError: code })
      .catch(() => null);
    return { segment: null, error: code };
  }
}

export async function meetingCapabilities() {
  const settings = await getSettings();
  return {
    transcription: transcriptionMode(settings),
    ai: getAiAdapter(settings).mode,
  };
}

/** Grava os itens novos e as mudanças que a IA pediu. */
async function applyPlan(
  meetingId: string,
  plan: ReturnType<typeof planExtraction>,
  nextPosition: number,
) {
  const store = getStore();
  let position = nextPosition;
  for (const fields of plan.creates)
    await store.create("pm_meeting_items", {
      ...emptyItem(meetingId),
      ...fields,
      position: position++,
    });
  for (const { id, patch } of plan.updates)
    await store.update("pm_meeting_items", id, patch);
}

const emptyItem = (meetingId: string): Omit<PmMeetingItem, keyof BaseRow> => ({
  meetingId,
  kind: "story",
  title: "",
  detail: null,
  quote: null,
  atSec: null,
  frente: null,
  priority: null,
  dueDate: null,
  targetActivityId: null,
  status: "suggested",
  decidedBy: null,
  decidedAt: null,
  rejectReason: null,
  answer: null,
  boardRef: null,
  editedBy: null,
  position: null,
});

/**
 * Uma passada da IA nos trechos ainda não organizados (no máximo ~14 mil
 * caracteres por vez). Uma por reunião de cada vez (trava de 2 min). Devolve
 * quantos trechos faltam, para o colar rodar até o fim.
 */
export async function runExtraction(
  meetingId: string,
  options: { final?: boolean } = {},
): Promise<{ ran: boolean; pending: number; error: string | null }> {
  const store = getStore();
  const meeting = await store.get("pm_meetings", meetingId);
  if (!meeting) return { ran: false, pending: 0, error: "not_found" };
  const now = Date.now();
  if (
    meeting.extractLockUntil &&
    Date.parse(meeting.extractLockUntil) > now
  )
    return { ran: false, pending: 0, error: "busy" };
  const done = meeting.extractedSeq ?? -1;
  const all = await meetingSegments(meetingId);
  const freshAll = all.filter((s) => s.seq > done);
  if (!freshAll.length && !options.final)
    return { ran: false, pending: 0, error: null };
  await store.update("pm_meetings", meetingId, {
    extractLockUntil: new Date(now + LOCK_MS).toISOString(),
  });
  try {
    const fresh: PmMeetingSegment[] = [];
    let size = 0;
    for (const s of freshAll) {
      if (fresh.length && size + s.text.length > MAX_PROMPT_CHARS) break;
      fresh.push(s);
      size += s.text.length;
    }
    const context = all.filter((s) => s.seq <= done).slice(-CONTEXT_SEGMENTS);
    const [items, acts] = await Promise.all([
      meetingItems(meetingId),
      activities(),
    ]);
    const stories = boardStories(acts);
    const settings = await getSettings();
    const adapter = getAiAdapter(settings);
    let json: Record<string, unknown> | null = null;
    if (adapter.mode === "mock") json = mockExtraction(fresh);
    else if (adapter.mode === "api") {
      const result = await adapter.complete(
        extractionPrompt({
          items,
          stories,
          context,
          fresh,
          today: todayBr(),
          final: options.final && fresh.length === freshAll.length,
        }),
        null,
        { maxTokens: 6000 },
      );
      json = result?.json ?? null;
      if (!json) throw new Error("ai_bad_answer");
    } else {
      throw new Error("ai_manual");
    }
    const { ops } = parseExtraction(json);
    const plan = planExtraction(ops, items, stories);
    const nextPosition =
      items.reduce((m, i) => Math.max(m, i.position ?? 0), 0) + 1;
    await applyPlan(meetingId, plan, nextPosition);
    const last = fresh.at(-1)?.seq ?? done;
    await store.update("pm_meetings", meetingId, {
      extractedSeq: last,
      extractLockUntil: null,
      lastExtractAt: new Date().toISOString(),
      lastError: null,
    });
    return {
      ran: true,
      pending: freshAll.length - fresh.length,
      error: null,
    };
  } catch (error) {
    const code =
      error instanceof Error && error.message === "ai_manual"
        ? "ai_manual"
        : error instanceof Error && error.message === "ai_bad_answer"
          ? "ai_bad_answer"
          : `ai_${aiErrorCode(error)}`;
    console.error("meeting extraction failed", meetingId, code, error);
    await store.update("pm_meetings", meetingId, {
      extractLockUntil: null,
      lastError: code,
    });
    return { ran: false, pending: freshAll.length, error: code };
  }
}

/** Transcrição colada: vira trechos (um por parágrafo) e a IA organiza tudo. */
export async function importTranscript(meeting: PmMeeting, text: string) {
  const blocks = text
    .replace(/\r/g, "")
    .split(/\n\s*\n|\n(?=\S.{0,40}:\s)/)
    .map((b) => b.trim())
    .filter(Boolean);
  // Junta parágrafos curtos para não virar centenas de trechos.
  const chunks: string[] = [];
  for (const b of blocks) {
    const lastChunk = chunks.at(-1);
    if (lastChunk && lastChunk.length + b.length < 1500)
      chunks[chunks.length - 1] = `${lastChunk}\n${b}`;
    else chunks.push(b);
  }
  const store = getStore();
  let seq = 0;
  for (const chunk of chunks)
    await store.create("pm_meeting_segments", {
      meetingId: meeting.id,
      seq: seq++,
      speaker: "text",
      text: chunk.slice(0, 20_000),
      atSec: null,
    });
}

/** Item escrito à mão (o que a IA deixou passar). */
export async function addManualItem(
  user: User,
  meetingId: string,
  fields: NewItemFields,
) {
  const items = await meetingItems(meetingId);
  return getStore().create("pm_meeting_items", {
    ...emptyItem(meetingId),
    ...fields,
    editedBy: user.id,
    position: items.reduce((m, i) => Math.max(m, i.position ?? 0), 0) + 1,
  });
}

export async function editItem(
  user: User,
  item: PmMeetingItem,
  patch: Partial<
    Pick<
      PmMeetingItem,
      | "kind"
      | "title"
      | "detail"
      | "frente"
      | "priority"
      | "dueDate"
      | "targetActivityId"
      | "answer"
    >
  >,
) {
  if (item.status === "included") throw new Error("already_on_board");
  const next = { ...patch };
  if (next.kind && next.kind !== "checklist") next.targetActivityId = null;
  return getStore().update("pm_meeting_items", item.id, {
    ...next,
    editedBy: user.id,
  });
}

/** Grava o item incluído no quadro; devolve a referência (idempotente). */
async function writeToBoard(
  user: User,
  meeting: PmMeeting,
  item: PmMeetingItem,
): Promise<string | null> {
  if (item.boardRef) return item.boardRef;
  const store = getStore();
  const ctx: BoardContext = {
    userId: user.id,
    nowIso: new Date().toISOString(),
    today: todayBr(),
    meetingId: meeting.id,
    meetingTitle: meeting.title,
  };
  const kind = item.kind as ItemKind;
  if (kind === "question") return null;
  if (kind === "decision" || kind === "risk") {
    const { id, data } = registroDoc(item, ctx);
    await store.create("project_docs", {
      id: projectDocRowId("registros", id),
      collection: "registros",
      docId: id,
      data,
    });
    return `registros:${id}`;
  }
  const acts = await activities();
  if (kind === "checklist" && item.targetActivityId) {
    const target = acts.find((a) => a.id === item.targetActivityId);
    if (target) {
      const itemId = `it-${item.id.replace(/[^A-Za-z0-9]/g, "").slice(-10)}`;
      await store.update("project_docs", target.rowId, {
        data: withChecklistItem(target.data, item, itemId, ctx),
      });
      return `atividades:${target.id}#${itemId}`;
    }
  }
  const key = nextActivityKey(acts);
  await store.create("project_docs", {
    id: projectDocRowId("atividades", key.id),
    collection: "atividades",
    docId: key.id,
    data: storyDoc(item, key, currentPhase(acts), ctx),
  });
  return `atividades:${key.id}`;
}

/**
 * Decisão da revisão (dono, 07/12/2026: a Belgos e o Well decidem, um clique
 * vale pela decisão conjunta, com quem e quando). Incluir grava no quadro
 * na hora e não volta; Não considerar e Depois podem mudar.
 */
export async function decideItem(
  user: User,
  meeting: PmMeeting,
  item: PmMeetingItem,
  decision: Decision,
  reason: string | null,
) {
  if (item.status === "included") throw new Error("already_on_board");
  const store = getStore();
  const stamp = {
    decidedBy: decision === "suggested" ? null : user.id,
    decidedAt: decision === "suggested" ? null : new Date().toISOString(),
  };
  if (decision !== "included")
    return store.update("pm_meeting_items", item.id, {
      status: decision,
      rejectReason: decision === "rejected" ? reason : null,
      ...stamp,
    });
  if (item.kind === "question") throw new Error("question_not_board");
  // Marca antes de gravar no quadro: dois cliques juntos não criam dois cartões.
  const fresh = await store.get("pm_meeting_items", item.id);
  if (!fresh || fresh.status === "included") throw new Error("already_on_board");
  await store.update("pm_meeting_items", item.id, {
    status: "included",
    ...stamp,
  });
  try {
    const boardRef = await writeToBoard(user, meeting, fresh);
    return store.update("pm_meeting_items", item.id, {
      boardRef,
      rejectReason: null,
    });
  } catch (error) {
    await store.update("pm_meeting_items", item.id, {
      status: item.status,
      decidedBy: item.decidedBy,
      decidedAt: item.decidedAt,
    });
    throw error;
  }
}

/** Fim da call: para de captar e abre a revisão. */
export async function endMeeting(meeting: PmMeeting) {
  if (meeting.status !== "live") return meeting;
  return getStore().update("pm_meetings", meeting.id, {
    status: "review",
    endedAt: new Date().toISOString(),
  });
}

/** Volta a captar (encerrou sem querer). */
export async function reopenLive(meeting: PmMeeting) {
  return getStore().update("pm_meetings", meeting.id, {
    status: "live",
    endedAt: null,
  });
}

/**
 * Concluir: o que ninguém decidiu fica para "decidir depois" e o resumo é
 * gravado. Dá para concluir de novo depois (decisões tardias): o resumo é
 * refeito.
 */
export async function closeMeeting(user: User, meeting: PmMeeting) {
  const store = getStore();
  const items = await meetingItems(meeting.id);
  for (const item of items)
    if (item.status === "suggested" && item.kind !== "question")
      await store.update("pm_meeting_items", item.id, {
        status: "later",
        decidedBy: user.id,
        decidedAt: new Date().toISOString(),
      });
  return refreshSummary(meeting, "done");
}

export async function refreshSummary(meeting: PmMeeting, status?: string) {
  const [items, stories] = await Promise.all([
    meetingItems(meeting.id),
    storiesForMeetings(),
  ]);
  return getStore().update("pm_meetings", meeting.id, {
    summary: meetingSummary(meeting, items, stories),
    ...(status ? { status } : {}),
  });
}

export async function renameMeeting(meeting: PmMeeting, title: string) {
  return getStore().update("pm_meetings", meeting.id, { title });
}
