import { z } from "zod";
import type { PmMeetingItem, PmMeetingSegment } from "@/lib/db/schema";
import {
  clock,
  FRENTES,
  ITEM_KINDS,
  PRIORITIES,
  type BoardStory,
  type ItemKind,
} from "./index";

/*
 * A IA organiza a conversa (docs/MEETINGS.md, "Como a IA organiza"): recebe
 * os trechos novos, a lista atual da reunião e as histórias do quadro, e
 * devolve operações (criar, atualizar, juntar, descartar, responder). A
 * lista cresce sem repetir: "aquele relatório, na verdade semanal" atualiza o
 * item que já existe. Item editado à mão ou já decidido a IA não mexe.
 */

const kind = z.enum(ITEM_KINDS);
const text = (max: number) => z.string().trim().max(max);
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((v) => (v ? v : null));

const fields = {
  kind: kind.optional(),
  title: text(300).optional(),
  detail: optionalText(4000),
  quote: optionalText(2000),
  atSec: z.number().int().min(0).nullish(),
  frente: z.string().nullish(),
  priority: z.string().nullish(),
  dueDate: z.string().nullish(),
  targetActivityId: z.string().nullish(),
};

export const extractionOp = z.discriminatedUnion("op", [
  z.object({ op: z.literal("create"), ...fields, kind, title: text(300) }),
  z.object({ op: z.literal("update"), id: z.string(), ...fields }),
  z.object({ op: z.literal("merge"), id: z.string(), into: z.string() }),
  z.object({
    op: z.literal("drop"),
    id: z.string(),
    reason: optionalText(300),
  }),
  z.object({ op: z.literal("answer"), id: z.string(), answer: text(2000) }),
]);
export type ExtractionOp = z.infer<typeof extractionOp>;

/** Lê a resposta da IA; operação inválida é ignorada, não derruba as outras. */
export function parseExtraction(json: Record<string, unknown> | null): {
  ops: ExtractionOp[];
  invalid: number;
} {
  const raw = Array.isArray(json?.ops) ? (json.ops as unknown[]) : [];
  const ops: ExtractionOp[] = [];
  let invalid = 0;
  for (const value of raw) {
    const parsed = extractionOp.safeParse(value);
    if (parsed.success) ops.push(parsed.data);
    else invalid++;
  }
  return { ops, invalid };
}

/** Item novo que a operação cria (sem os campos da reunião). */
export type NewItemFields = Pick<
  PmMeetingItem,
  | "kind"
  | "title"
  | "detail"
  | "quote"
  | "atSec"
  | "frente"
  | "priority"
  | "dueDate"
  | "targetActivityId"
>;

export interface ExtractionPlan {
  creates: NewItemFields[];
  updates: Array<{ id: string; patch: Partial<PmMeetingItem> }>;
}

const FRENTE_SET = new Set<string>(FRENTES);
const frenteOf = (v: string | null | undefined) =>
  v && FRENTE_SET.has(v) ? v : null;
const priorityOf = (v: string | null | undefined) =>
  v && (PRIORITIES as readonly string[]).includes(v) ? v : null;
const dateOf = (v: string | null | undefined) =>
  v && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v))
    ? v
    : null;

/**
 * O que as operações fazem na lista, já conferido: ids que existem, campos
 * dentro das listas do quadro e a história de destino que existe (sem ela, o
 * ajuste vira pedido novo). Só mexe em item sugerido e não editado à mão;
 * a resposta de uma dúvida vale mesmo em item editado.
 */
export function planExtraction(
  ops: readonly ExtractionOp[],
  items: readonly PmMeetingItem[],
  stories: readonly BoardStory[],
): ExtractionPlan {
  const byId = new Map(items.map((i) => [i.id, i]));
  const storyIds = new Set(stories.map((s) => s.id));
  const touched = new Map<string, Partial<PmMeetingItem>>();
  const creates: NewItemFields[] = [];
  const free = (id: string) => {
    const item = byId.get(id);
    return item && item.status === "suggested" && !item.editedBy ? item : null;
  };
  const patchOf = (id: string) => {
    const p = touched.get(id) ?? {};
    touched.set(id, p);
    return p;
  };
  const target = (k: ItemKind, id: string | null | undefined) =>
    k === "checklist" && id && storyIds.has(id) ? id : null;
  const kindWithTarget = (k: ItemKind, id: string | null | undefined) =>
    k === "checklist" && !target(k, id) ? "story" : k;

  for (const op of ops) {
    if (op.op === "create") {
      if (!op.title) continue;
      const k = kindWithTarget(op.kind, op.targetActivityId);
      creates.push({
        kind: k,
        title: op.title,
        detail: op.detail,
        quote: op.quote,
        atSec: op.atSec ?? null,
        frente: frenteOf(op.frente),
        priority: priorityOf(op.priority),
        dueDate: dateOf(op.dueDate),
        targetActivityId: target(k, op.targetActivityId),
      });
      continue;
    }
    if (op.op === "answer") {
      const item = byId.get(op.id);
      if (item && item.kind === "question" && item.status === "suggested")
        patchOf(op.id).answer = op.answer;
      continue;
    }
    const item = free(op.id);
    if (!item) continue;
    if (op.op === "drop") {
      Object.assign(patchOf(op.id), {
        status: "discarded",
        rejectReason: op.reason ?? null,
      });
      continue;
    }
    if (op.op === "merge") {
      const into = byId.get(op.into);
      if (!into || into.id === item.id) continue;
      Object.assign(patchOf(op.id), {
        status: "discarded",
        rejectReason: `merged:${into.id}`,
      });
      continue;
    }
    // update
    const p = patchOf(op.id);
    if (op.title) p.title = op.title;
    if (op.detail !== null && op.detail !== undefined) p.detail = op.detail;
    if (op.quote) p.quote = op.quote;
    if (op.atSec != null) p.atSec = op.atSec;
    if (op.frente !== undefined) p.frente = frenteOf(op.frente) ?? item.frente;
    if (op.priority !== undefined)
      p.priority = priorityOf(op.priority) ?? item.priority;
    if (op.dueDate !== undefined) p.dueDate = dateOf(op.dueDate) ?? item.dueDate;
    const nextKind = op.kind ?? (item.kind as ItemKind);
    const nextTarget =
      op.targetActivityId !== undefined
        ? op.targetActivityId
        : item.targetActivityId;
    if (op.kind || op.targetActivityId !== undefined) {
      const k = kindWithTarget(nextKind, nextTarget);
      p.kind = k;
      p.targetActivityId = target(k, nextTarget);
    }
  }
  const updates = [...touched.entries()]
    .filter(([, patch]) => Object.keys(patch).length)
    .map(([id, patch]) => ({ id, patch }));
  return { creates, updates };
}

const speakerLabel: Record<string, string> = {
  wellmix: "MEET (lado Wellmix)",
  belgos: "BELGOS (quem conduz)",
  text: "TRANSCRIÇÃO",
};

const line = (s: Pick<PmMeetingSegment, "speaker" | "text" | "atSec">) =>
  `[${clock(s.atSec) || "--:--"}] ${speakerLabel[s.speaker] ?? s.speaker}: ${s.text}`;

/** Item da lista no formato que a IA lê (só o que ela precisa). */
const itemForPrompt = (i: PmMeetingItem) => ({
  id: i.id,
  kind: i.kind,
  status: i.status,
  locked: i.status !== "suggested" || !!i.editedBy,
  title: i.title,
  detail: i.detail,
  frente: i.frente,
  priority: i.priority,
  dueDate: i.dueDate,
  targetActivityId: i.targetActivityId,
  answer: i.answer,
});

export function extractionPrompt(input: {
  items: readonly PmMeetingItem[];
  stories: readonly BoardStory[];
  context: readonly PmMeetingSegment[];
  fresh: readonly PmMeetingSegment[];
  today: string;
  final?: boolean;
}): string {
  const items = input.items
    .filter((i) => i.status !== "discarded")
    .map(itemForPrompt);
  const stories = input.stories.map((s) => ({
    id: s.id,
    titulo: s.titulo,
    frente: s.frente,
    status: s.status,
  }));
  return `Você organiza, em tempo real, os pedidos de uma reunião de acompanhamento do projeto "Portal Wellmix" (sistema de compras e importação da Wellmix, desenvolvido pela Belgos). Na reunião estão o Well (Wellington, dono da Wellmix, quem pede), às vezes outras pessoas da Wellmix, e a equipe da Belgos (quem desenvolve).

A fala chega em trechos transcritos automaticamente (pode ter erros de transcrição: corrija o sentido, não invente). "MEET (lado Wellmix)" é o áudio da chamada (normalmente o Well); "BELGOS" é quem conduz pelo microfone.

Sua tarefa: manter uma LISTA limpa e sem repetição do que a reunião produziu, para a equipe revisar no fim, item a item.

Tipos de item (campo kind):
- "story": pedido NOVO do Well, algo que ainda não existe no quadro (vira uma história nova).
- "checklist": ajuste, complemento ou correção de algo que JÁ EXISTE numa história do quadro (lista HISTÓRIAS abaixo). Preencha targetActivityId com o id da história. Se não tiver certeza de qual, use "story".
- "decision": algo decidido ("vamos fazer assim", "pode tirar isso").
- "risk": preocupação, dependência ou bloqueio ("se o Sankhya não liberar, trava").
- "question": dúvida que ficou em aberto ou ambígua e precisa ser perguntada ao Well ANTES de desligar. Se a resposta aparecer na conversa, use a operação "answer".

Regras:
1. Um item = uma coisa que o Well quer. Título curto e acionável, no imperativo ou como entrega ("Relatório semanal de embarques por fornecedor"). Em detail, explique o pedido em 1 a 4 frases claras, com os detalhes que ele deu (telas, campos, regras, exemplos).
2. quote: o trecho exato (ou quase) da fala que originou o item, curto. atSec: os segundos do trecho (o [mm:ss] do início da linha convertido em segundos).
3. NÃO repita: se a fala nova complementa, corrige ou muda um item da lista, use "update" nesse item (ex.: "na verdade quero semanal" atualiza o item do relatório). Se dois itens da lista são a mesma coisa, use "merge" (id = o que some, into = o que fica).
4. Se o Well desistir de algo ("esquece isso", "deixa pra depois não precisa"), use "drop" com o motivo.
5. Itens com locked=true não podem ser alterados (já foram editados ou decididos por alguém): não gere operações para eles; se a fala nova muda um item travado, crie um item novo explicando a mudança.
6. priority: "alta" só se ele disse que é urgente/importante/prioridade; "baixa" se disse que pode esperar; senão "media". dueDate (AAAA-MM-DD) só se ele citou uma data ou prazo concreto (hoje é ${input.today}); nunca invente prazo.
7. frente: uma destas: ${FRENTES.join(", ")}. Escolha a mais próxima do assunto.
8. Ignore conversa social, explicações da Belgos sem pedido, e repetições. Fala da Belgos só vira item se for um compromisso combinado (decision) ou uma dúvida da Belgos que o Well precisa responder (question).
9. Escreva em português do Brasil.${input.final ? "\n10. Esta é a última passada (a call acabou): revise a lista inteira, junte o que estiver repetido e deixe os títulos claros." : ""}

HISTÓRIAS DO QUADRO (id, título, frente, status):
${JSON.stringify(stories)}

LISTA ATUAL DA REUNIÃO:
${JSON.stringify(items)}

${input.context.length ? `CONTEXTO (trechos anteriores, já organizados):\n${input.context.map(line).join("\n")}\n\n` : ""}TRECHOS NOVOS:
${input.fresh.map(line).join("\n") || "(nenhum)"}

Responda APENAS com um JSON neste formato (ops pode ser vazio):
{"ops":[
 {"op":"create","kind":"story","title":"...","detail":"...","quote":"...","atSec":0,"frente":"Pedido","priority":"media","dueDate":null,"targetActivityId":null},
 {"op":"update","id":"<id da lista>","title":"...","detail":"..."},
 {"op":"merge","id":"<id que some>","into":"<id que fica>"},
 {"op":"drop","id":"<id>","reason":"..."},
 {"op":"answer","id":"<id da dúvida>","answer":"..."}
]}`;
}

/**
 * Modo mock (sem IA): cada trecho novo vira um pedido rotulado "exemplo
 * mock", para a tela e os testes funcionarem sem credencial. Nunca passa
 * por dado real apresentado como análise.
 */
export function mockExtraction(fresh: readonly PmMeetingSegment[]): {
  ops: ExtractionOp[];
} {
  return {
    ops: fresh
      .filter((s) => s.text.trim().length > 3)
      .map((s) => ({
        op: "create" as const,
        kind: "story" as const,
        title: `(exemplo mock) ${s.text.trim().slice(0, 80)}`,
        detail: "Modo mock: a IA não está ligada; nada foi analisado.",
        quote: s.text.trim().slice(0, 300),
        atSec: s.atSec ?? null,
        frente: null,
        priority: "media",
        dueDate: null,
        targetActivityId: null,
      })),
  };
}
