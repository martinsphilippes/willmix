/*
 * Eventos do passo (dono, 28/12/2026; docs/ARQUITETURA.md, "Histórico e
 * conversa à direita"): o que aconteceu e não é uma ação do passo
 * (`requirement`): a foto que entrou ou saiu, o envio, a rodada de validação
 * com quantos Sim e quantos Não. Fica na auditoria (`audit_log`, entidade
 * "step_event", o id é o do pedido ou o da Solicitação de Container), e o
 * histórico da tela lê daqui. Só a regra, sem banco.
 */

export const STEP_EVENT_ENTITY = "step_event";

export const STEP_EVENT_KINDS = [
  "photoAdd",
  "photoRemove",
  "send",
  "review",
  "fail",
  "open",
  "answer",
  "decline",
  "change",
  "cancel",
  "close",
] as const;
export type StepEventKind = (typeof STEP_EVENT_KINDS)[number];

/** Uma recusa: o que foi recusado (a chave da evidência) e o motivo. */
export interface StepEventRefusal {
  key: string;
  note: string | null;
}

export interface StepEventData {
  /** O passo do menu (`FlowStepId`) em que aconteceu. */
  step: string;
  kind: StepEventKind;
  /** O produto (o item do pedido); nulo no que é do pedido inteiro. */
  itemId?: string | null;
  /** Do que se trata: o grupo de fotos, a parte do passo. */
  subject?: string | null;
  /** Os documentos: também os que saíram (o arquivo continua guardado). */
  files?: string[];
  /** Rodada de validação: quantos Sim e quantos Não foram dados nela. */
  yes?: number;
  no?: number;
  refused?: StepEventRefusal[];
  outcome?: "approved" | "rejected" | "submitted" | null;
  note?: string | null;
}

export interface StepEventSummary {
  rounds: number;
  yes: number;
  no: number;
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);
const str = (v: unknown) => (typeof v === "string" && v ? v : null);
const count = (v: unknown) =>
  typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;

/** O registro da auditoria como evento; o que não se reconhece, nulo. */
export function stepEventData(after: unknown): StepEventData | null {
  if (!isRecord(after)) return null;
  const kind = STEP_EVENT_KINDS.find((k) => k === after.kind);
  const step = str(after.step);
  if (!kind || !step) return null;
  const refused = Array.isArray(after.refused) ? after.refused : [];
  return {
    step,
    kind,
    itemId: str(after.itemId),
    subject: str(after.subject),
    files: (Array.isArray(after.files) ? after.files : [])
      .filter((f): f is string => typeof f === "string")
      .slice(0, 12),
    yes: count(after.yes),
    no: count(after.no),
    refused: refused
      .filter(isRecord)
      .map((r) => ({ key: str(r.key) ?? "", note: str(r.note) }))
      .filter((r) => r.key),
    outcome:
      after.outcome === "approved" ||
      after.outcome === "rejected" ||
      after.outcome === "submitted"
        ? after.outcome
        : null,
    note: str(after.note),
  };
}

type Dated = Pick<StepEventData, "kind" | "itemId" | "subject" | "yes" | "no">;

/**
 * A rodada de cada evento, do mais antigo ao mais novo: cada envio abre uma
 * rodada, de cada produto (ou parte do passo). A validação sem envio
 * registrado (de antes deste histórico) conta como a primeira.
 */
export function stepEventRounds(events: readonly Dated[]): number[] {
  const sent = new Map<string, number>();
  return events.map((e) => {
    const key = `${e.itemId ?? ""}|${e.subject ?? ""}`;
    if (e.kind === "send") sent.set(key, (sent.get(key) ?? 0) + 1);
    else if (e.kind === "review" && !sent.has(key)) sent.set(key, 1);
    return sent.get(key) ?? 0;
  });
}

/** Quantas rodadas de validação, quantos Sim e quantos Não (dono, 28/12/2026). */
export function stepEventSummary(events: readonly Dated[]): StepEventSummary {
  const rounds = new Set<string>();
  let yes = 0;
  let no = 0;
  const numbers = stepEventRounds(events);
  events.forEach((e, i) => {
    if (e.kind !== "review" && e.kind !== "fail") return;
    rounds.add(`${e.itemId ?? ""}|${e.subject ?? ""}|${numbers[i]}`);
    yes += e.yes ?? 0;
    no += e.no ?? 0;
  });
  return { rounds: rounds.size, yes, no };
}
