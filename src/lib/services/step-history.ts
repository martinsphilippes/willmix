import "server-only";
import { getStore } from "@/lib/db";
import type { Requirement } from "@/lib/db/schema";
import { baseKeyOf, itemIdOf } from "@/lib/purchase-lanes";

/*
 * Histórico do passo (dono, 17/12/2026, passo Embalagem: "acima do chat, na
 * coluna à direita, o histórico de eventos do passo em todos os produtos"):
 * o que aconteceu nos itens do passo que quem vê enxerga, do mais recente ao
 * mais antigo, pela trilha de auditoria (enviado, aprovado, devolvido,
 * arquivo excluído, reaberto, concluído pelo portal). No pedido, todos os
 * produtos; no produto aberto, só os dele (quem chama passa os itens).
 */

/** Ações da trilha que entram no histórico (a chave do texto na tela). */
export const STEP_HISTORY_ACTIONS = {
  "requirement.submit": "submit",
  "requirement.approve": "approve",
  "requirement.reject": "reject",
  "requirement.clear": "clear",
  "requirement.reopen": "reopen",
  "requirement.auto": "auto",
} as const;

export type StepHistoryAction =
  (typeof STEP_HISTORY_ACTIONS)[keyof typeof STEP_HISTORY_ACTIONS];

export interface StepHistoryEntry {
  id: string;
  at: string;
  action: StepHistoryAction;
  requirement: Pick<Requirement, "id" | "key" | "label" | "role" | "type">;
  /** A raia (chave sem o produto) e o item do pedido, quando é por produto. */
  lane: string;
  itemId: string | null;
  /** Quem fez (nulo: o portal). */
  byName: string | null;
  /** O número informado (pedido mínimo, prazo), quando há. */
  value: string | null;
}

/** Teto de eventos lidos (o cartão mostra os mais recentes e "Ver todos"). */
const MAX = 200;

export async function stepHistory(
  requirements: readonly Requirement[],
): Promise<StepHistoryEntry[]> {
  if (!requirements.length) return [];
  const store = getStore();
  const byId = new Map(requirements.map((r) => [r.id, r]));
  const rows = await store
    .list("audit_log", {
      filter: { entity: "requirement", entityId: [...byId.keys()] },
    })
    .catch(() => []);
  const events = rows
    .filter((a) => a.action in STEP_HISTORY_ACTIONS)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, MAX);
  const userIds = [
    ...new Set(events.map((a) => a.userId).filter((x): x is string => !!x)),
  ];
  const names = new Map(
    (userIds.length
      ? await store.list("users", { filter: { id: userIds } }).catch(() => [])
      : []
    ).map((u) => [u.id, u.name]),
  );
  return events.map((a) => {
    const r = byId.get(a.entityId)!;
    const after = (a.after ?? null) as { value?: unknown } | null;
    const value =
      r.type === "number" &&
      a.action === "requirement.submit" &&
      after?.value !== undefined &&
      after?.value !== null
        ? String(after.value)
        : null;
    return {
      id: a.id,
      at: a.createdAt,
      action:
        STEP_HISTORY_ACTIONS[a.action as keyof typeof STEP_HISTORY_ACTIONS],
      requirement: {
        id: r.id,
        key: r.key,
        label: r.label,
        role: r.role,
        type: r.type,
      },
      lane: baseKeyOf(r.key),
      itemId: itemIdOf(r.key),
      byName: a.userId ? (names.get(a.userId) ?? null) : null,
      value,
    };
  });
}
