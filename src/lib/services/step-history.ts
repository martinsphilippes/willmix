import "server-only";
import { getStore } from "@/lib/db";
import type { Requirement, Role } from "@/lib/db/schema";
import {
  stepHistoryKind,
  stepHistoryValues,
  type StepHistoryKind,
} from "@/lib/step-history";

/*
 * Histórico do passo (dono, 17/12/2026; docs/FLOW_MENU.md, "Histórico do
 * passo"): os registros da auditoria das ações do passo que quem vê enxerga
 * (o parceiro, só as dele, a mesma lista da tela), do mais novo ao mais
 * antigo.
 */

export interface StepHistoryEntry {
  id: string;
  at: string;
  kind: StepHistoryKind;
  requirement: Pick<Requirement, "id" | "key" | "label" | "role" | "type">;
  /** Quem fez: nulo quando foi o portal sozinho (item conferido, NCM…). */
  actor: { name: string; role: Role } | null;
  value: string | null;
  previous: string | null;
  files: string[];
}

const CHUNK = 100;

export async function stepHistory(
  requirements: readonly Requirement[],
  limit = 80,
): Promise<StepHistoryEntry[]> {
  if (!requirements.length) return [];
  const store = getStore();
  const byId = new Map(requirements.map((r) => [r.id, r]));
  const ids = [...byId.keys()];
  const rows = (
    await Promise.all(
      Array.from({ length: Math.ceil(ids.length / CHUNK) }, (_, i) =>
        store.list("audit_log", {
          filter: {
            entity: "requirement",
            entityId: ids.slice(i * CHUNK, (i + 1) * CHUNK),
          },
          orderBy: "createdAt",
          direction: "desc",
          limit: 300,
        }),
      ),
    )
  ).flat();
  const entries = rows
    .map((row) => {
      const kind = stepHistoryKind(row.action, row.before);
      const requirement = byId.get(row.entityId);
      return kind && requirement ? { row, kind, requirement } : null;
    })
    .filter((x): x is NonNullable<typeof x> => !!x)
    .sort((a, b) => b.row.createdAt.localeCompare(a.row.createdAt))
    .slice(0, limit);
  const userIds = [
    ...new Set(
      entries.map((e) => e.row.userId).filter((x): x is string => !!x),
    ),
  ];
  const users = new Map(
    (userIds.length
      ? await store.list("users", { filter: { id: userIds } })
      : []
    ).map((u) => [u.id, u]),
  );
  return entries.map(({ row, kind, requirement }) => {
    const user = row.userId ? users.get(row.userId) : null;
    return {
      id: row.id,
      at: row.createdAt,
      kind,
      requirement: {
        id: requirement.id,
        key: requirement.key,
        label: requirement.label,
        role: requirement.role,
        type: requirement.type,
      },
      actor: user ? { name: user.name, role: user.role } : null,
      ...stepHistoryValues(kind, row.before, row.after),
    };
  });
}
