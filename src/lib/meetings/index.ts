import type { PmMeetingItem } from "@/lib/db/schema";
import {
  PM_MEETINGS_SEGMENT,
  PROJECT_MANAGEMENT_PATH,
} from "@/lib/project-management";

/*
 * Reuniões com o Well (docs/MEETINGS.md, 07/12/2026): a call do Meet ouvida
 * pelo portal. A IA organiza os pedidos ao vivo; no fim, quem conduz e o Well
 * revisam item a item (Incluir, Não considerar, Depois) e só o que foi
 * incluído entra no quadro da Gestão do projeto.
 */

export const MEETINGS_SEGMENT = PM_MEETINGS_SEGMENT;
export const MEETINGS_PATH = `${PROJECT_MANAGEMENT_PATH}/${MEETINGS_SEGMENT}`;
export const meetingPath = (id: string) => `${MEETINGS_PATH}/${id}`;

export const MEETING_STATUSES = ["live", "review", "done"] as const;
export type MeetingStatus = (typeof MEETING_STATUSES)[number];

export const MEETING_SOURCES = ["live", "paste"] as const;
export type MeetingSource = (typeof MEETING_SOURCES)[number];

/** De onde veio a fala: a aba do Meet (lado Wellmix), o microfone de quem conduz (Belgos) ou texto colado. */
export const SPEAKERS = ["wellmix", "belgos", "text"] as const;
export type Speaker = (typeof SPEAKERS)[number];

/**
 * O que a conversa vira:
 * - story: pedido novo → história nova no quadro (Backlog);
 * - checklist: ajuste de algo que já existe → item no checklist da história;
 * - decision / risk: registros do quadro;
 * - question: dúvida para responder antes de desligar (não vai ao quadro).
 */
export const ITEM_KINDS = [
  "story",
  "checklist",
  "decision",
  "risk",
  "question",
] as const;
export type ItemKind = (typeof ITEM_KINDS)[number];

/**
 * suggested = a IA sugeriu, ninguém decidiu; included = entrou no quadro;
 * rejected = não considerar (com o motivo); later = decidir depois;
 * discarded = apagado durante a call (repetido, conversa à toa).
 */
export const ITEM_STATUSES = [
  "suggested",
  "included",
  "rejected",
  "later",
  "discarded",
] as const;
export type ItemStatus = (typeof ITEM_STATUSES)[number];

/** Decisões da revisão (a de "voltar" devolve para suggested). */
export const DECISIONS = ["included", "rejected", "later", "suggested"] as const;
export type Decision = (typeof DECISIONS)[number];

export const PRIORITIES = ["alta", "media", "baixa"] as const;
export type Priority = (typeof PRIORITIES)[number];

/** As frentes do quadro (FRENTES da plataforma, plataforma.html). */
export const FRENTES = [
  "Book",
  "Pedido",
  "Produção",
  "Entrega",
  "Venda",
  "Financeiro",
  "Cadastro",
  "Integração",
  "IA",
  "Painéis",
  "Segurança",
  "Processo",
  "Gestão",
] as const;

/**
 * Campos padrão do que entra no quadro (dono, 07/12/2026): quem pediu é o
 * Well e quem faz é a Belgos (as pessoas do quadro, coleção `pessoas`);
 * história nova vai para o Backlog, a equipe estima e encaixa depois.
 */
export const BOARD_DEFAULTS = {
  solicitante: "wellington",
  responsavel: "time-portal",
  status: "backlog",
  fase: "f1",
} as const;

/** Quantos segundos de áudio cada pedaço tem (o navegador grava e manda). */
export const CHUNK_SECONDS = 12;
/** A IA reorganiza no máximo a cada tantos segundos durante a call. */
export const EXTRACT_EVERY_SECONDS = 20;

export const isOpenItem = (item: Pick<PmMeetingItem, "status">) =>
  item.status === "suggested" || item.status === "later";

/** "mm:ss" (ou "h:mm:ss") desde o início da reunião. */
export function clock(sec: number | null | undefined): string {
  if (sec == null || !Number.isFinite(sec) || sec < 0) return "";
  const s = Math.floor(sec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${r}` : `${m}:${r}`;
}

/** História do quadro, no resumo que a IA e a tela usam. */
export interface BoardStory {
  id: string;
  n: number | null;
  titulo: string;
  frente: string;
  status: string;
}

/** A ordem das colunas do quadro, para mostrar a história. */
export const BOARD_STATUS_LABEL: Record<string, string> = {
  backlog: "Backlog",
  afazer: "A fazer",
  andamento: "Em andamento",
  cliente: "Aguardando Wellmix",
  validacao: "Em validação",
  concluido: "Concluído",
};
