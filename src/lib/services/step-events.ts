import "server-only";

import { getStore, type Document, type Role, type User } from "@/lib/db";
import {
  STEP_EVENT_ENTITY,
  stepEventData,
  stepEventRounds,
  type StepEventData,
} from "@/lib/step-events";
import { audit } from "./audit";

/*
 * Eventos do passo no histórico da coluna da direita (dono, 28/12/2026;
 * docs/ARQUITETURA.md, "Histórico e conversa à direita").
 */

export interface StepEventEntry extends StepEventData {
  id: string;
  at: string;
  actor: { name: string; role: Role } | null;
  /** A rodada de validação do produto (ou da parte) naquele momento. */
  round: number;
  documents: Array<Pick<Document, "id" | "name" | "mime">>;
}

/** Grava o evento. O histórico nunca derruba a ação que o gerou. */
export async function recordStepEvent(
  user: User | null,
  /** O pedido ou a Solicitação de Container. */
  subjectId: string,
  data: StepEventData,
  summary: string,
): Promise<void> {
  try {
    await audit(
      user,
      `step.${data.kind}`,
      STEP_EVENT_ENTITY,
      subjectId,
      summary,
      null,
      data,
    );
  } catch (error) {
    console.error("recordStepEvent", subjectId, data.kind, error);
  }
}

/**
 * Os eventos de um pedido (ou de uma Solicitação de Container) no passo, do
 * mais antigo ao mais novo; com `itemId`, só os do produto aberto.
 */
export async function stepEvents(
  subjectId: string,
  options: { step?: string; itemId?: string | null } = {},
): Promise<StepEventEntry[]> {
  const store = getStore();
  const rows = await store.list("audit_log", {
    filter: { entity: STEP_EVENT_ENTITY, entityId: subjectId },
    orderBy: "createdAt",
    direction: "desc",
    limit: 400,
  });
  const events = rows
    .map((row) => ({ row, data: stepEventData(row.after) }))
    .filter((x): x is { row: (typeof rows)[number]; data: StepEventData } => {
      if (!x.data) return false;
      if (options.step && x.data.step !== options.step) return false;
      return !options.itemId || x.data.itemId === options.itemId;
    })
    .sort((a, b) => a.row.createdAt.localeCompare(b.row.createdAt));
  if (!events.length) return [];
  const userIds = [
    ...new Set(events.map((e) => e.row.userId).filter((x): x is string => !!x)),
  ];
  const fileIds = [...new Set(events.flatMap((e) => e.data.files ?? []))];
  const [users, documents] = await Promise.all([
    userIds.length ? store.list("users", { filter: { id: userIds } }) : [],
    fileIds.length ? store.list("documents", { filter: { id: fileIds } }) : [],
  ]);
  const userById = new Map(users.map((u) => [u.id, u]));
  const docById = new Map(documents.map((d) => [d.id, d]));
  const rounds = stepEventRounds(events.map((e) => e.data));
  return events.map(({ row, data }, i) => {
    const user = row.userId ? userById.get(row.userId) : null;
    return {
      ...data,
      id: row.id,
      at: row.createdAt,
      actor: user ? { name: user.name, role: user.role } : null,
      round: rounds[i],
      documents: (data.files ?? [])
        .map((id) => docById.get(id))
        .filter((d): d is Document => !!d)
        .map((d) => ({ id: d.id, name: d.name, mime: d.mime })),
    };
  });
}
