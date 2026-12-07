import type { PmMeetingItem } from "@/lib/db/schema";
import { BOARD_DEFAULTS, clock, type BoardStory } from "./index";

/*
 * O que o item incluído grava no quadro da Gestão do projeto
 * (docs/PROJECT_MANAGEMENT.md), no mesmo formato da plataforma:
 * - story → história nova (coleção `atividades`, id PW-<n>) no Backlog;
 * - checklist → item novo em `etapas` da história; se ela estava em
 *   validação ou concluída, volta para Em andamento (como o "pedir ajuste");
 * - decision / risk → coleção `registros`.
 * Tudo com a linha no histórico dizendo de qual reunião veio.
 */

export interface BoardContext {
  /** Login do portal que incluiu (autor do histórico). */
  userId: string;
  nowIso: string;
  /** AAAA-MM-DD */
  today: string;
  meetingId: string;
  meetingTitle: string;
}

const origin = (ctx: BoardContext) => `Reunião: ${ctx.meetingTitle}`;

/** Descrição com o pedido, a fala que o originou e de onde veio. */
export function itemDescription(item: PmMeetingItem, ctx: BoardContext) {
  const parts = [item.detail?.trim() || item.title];
  if (item.quote?.trim())
    parts.push(
      `Fala na reunião${item.atSec != null ? ` (${clock(item.atSec)})` : ""}: “${item.quote.trim()}”`,
    );
  parts.push(`${origin(ctx)} (${ctx.today}).`);
  return parts.join("\n\n");
}

const hist = (ctx: BoardContext, texto: string) => ({
  em: ctx.nowIso,
  autor: ctx.userId,
  tipo: "registro",
  texto,
  origem: origin(ctx),
});

/** Próximo número e id de história, como o "nextId" da plataforma. */
export function nextActivityKey(
  activities: ReadonlyArray<{ id: string; data: Record<string, unknown> }>,
) {
  const n =
    activities.reduce((m, a) => Math.max(m, Number(a.data.n) || 0), 0) + 1;
  const taken = new Set(activities.map((a) => a.id));
  let k = n;
  while (taken.has(`PW-${String(k).padStart(3, "0")}`)) k++;
  return { id: `PW-${String(k).padStart(3, "0")}`, n: k };
}

/** A fase em uso: a mais comum entre as histórias abertas (padrão f1). */
export function currentPhase(
  activities: ReadonlyArray<{ data: Record<string, unknown> }>,
): string {
  const count = new Map<string, number>();
  for (const { data } of activities) {
    if (data.status === "concluido" || typeof data.fase !== "string") continue;
    count.set(data.fase, (count.get(data.fase) ?? 0) + 1);
  }
  let best: string = BOARD_DEFAULTS.fase;
  let max = 0;
  for (const [fase, n] of count)
    if (n > max || (n === max && fase < best)) [best, max] = [fase, n];
  return best;
}

/** A história nova do pedido incluído. */
export function storyDoc(
  item: PmMeetingItem,
  key: { id: string; n: number },
  fase: string,
  ctx: BoardContext,
): Record<string, unknown> {
  return {
    id: key.id,
    n: key.n,
    titulo: item.title,
    frente: item.frente || "Gestão",
    status: BOARD_DEFAULTS.status,
    prioridade: item.priority || "media",
    responsavel: BOARD_DEFAULTS.responsavel,
    solicitante: BOARD_DEFAULTS.solicitante,
    abertura: ctx.today,
    prazo: item.dueDate || "",
    conclusao: "",
    tags: [`reunião ${ctx.today.slice(8, 10)}/${ctx.today.slice(5, 7)}`],
    horasEst: null,
    horasReal: null,
    proximo: "A Belgos estima e encaixa no planejamento.",
    descricao: itemDescription(item, ctx),
    fase,
    tela: "",
    passo: "",
    etapas: [],
    anexos: [],
    link: "",
    tipo: "tarefa",
    ajustes: 0,
    criadoEm: ctx.nowIso,
    statusDesde: ctx.nowIso,
    atualizadoEm: ctx.nowIso,
    historico: [hist(ctx, "História criada a partir da reunião")],
  };
}

const REOPEN = new Set(["validacao", "concluido"]);

/** A história com o ajuste como item novo do checklist. */
export function withChecklistItem(
  data: Record<string, unknown>,
  item: PmMeetingItem,
  itemId: string,
  ctx: BoardContext,
): Record<string, unknown> {
  const etapas = Array.isArray(data.etapas) ? [...data.etapas] : [];
  etapas.push({
    id: itemId,
    t: item.title,
    ok: false,
    descricao: itemDescription(item, ctx),
    responsavel: BOARD_DEFAULTS.responsavel,
    prazo: item.dueDate || "",
    historico: [hist(ctx, "Item criado a partir da reunião")],
  });
  const historico = Array.isArray(data.historico) ? [...data.historico] : [];
  historico.push(hist(ctx, `Item novo do checklist: ${item.title}`));
  const next: Record<string, unknown> = {
    ...data,
    etapas,
    historico,
    atualizadoEm: ctx.nowIso,
  };
  if (typeof data.status === "string" && REOPEN.has(data.status)) {
    next.status = "andamento";
    next.statusDesde = ctx.nowIso;
    next.conclusao = "";
    next.ajustes = (Number(data.ajustes) || 0) + 1;
    historico.push(
      hist(ctx, "Voltou para Em andamento: ajuste pedido na reunião"),
    );
  }
  return next;
}

/** Decisão ou risco como registro do quadro. */
export function registroDoc(
  item: PmMeetingItem,
  ctx: BoardContext,
): { id: string; data: Record<string, unknown> } {
  const tipo = item.kind === "risk" ? "risco" : "decisao";
  const id = `${tipo}-${item.id.replace(/[^A-Za-z0-9]/g, "").slice(-12)}`;
  const detalhe = [item.detail?.trim(), origin(ctx)].filter(Boolean).join(" · ");
  const base = {
    tipo,
    texto: item.title,
    detalhe,
    criadoEm: ctx.nowIso,
    atualizadoEm: ctx.nowIso,
    autor: ctx.userId,
  };
  return {
    id,
    data:
      tipo === "risco"
        ? {
            ...base,
            impacto: item.priority === "alta" ? "alto" : item.priority === "baixa" ? "baixo" : "medio",
            responsavel: BOARD_DEFAULTS.responsavel,
            prazo: item.dueDate || "",
            status: "aberto",
          }
        : {
            ...base,
            responsavel: BOARD_DEFAULTS.solicitante,
            data: ctx.today,
          },
  };
}

/** As histórias do quadro no resumo da IA e da tela (sem as concluídas há tempo). */
export function boardStories(
  activities: ReadonlyArray<{ id: string; data: Record<string, unknown> }>,
): BoardStory[] {
  return activities
    .map(({ id, data }) => ({
      id,
      n: typeof data.n === "number" ? data.n : null,
      titulo: String(data.titulo ?? ""),
      frente: String(data.frente ?? ""),
      status: String(data.status ?? ""),
    }))
    .filter((s) => s.titulo)
    .sort((a, b) => (a.n ?? 0) - (b.n ?? 0));
}
