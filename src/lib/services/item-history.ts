import "server-only";
import { isWellmix } from "@/lib/auth/permissions";
import { ownsParty } from "@/lib/auth/profile-view";
import { getStore } from "@/lib/db";
import type { Role, User } from "@/lib/db/schema";
import { listByIds } from "@/lib/db/lookup";
import {
  ITEM_HISTORY_ACTIONS,
  type ItemHistoryAction,
  type ItemHistoryScreen,
} from "@/lib/item-history";

export interface ItemHistoryEntry {
  id: string;
  at: string;
  action: ItemHistoryAction;
  actor: { name: string; role: Role } | null;
}

/**
 * O que aconteceu com o item de uma tela, do mais novo ao mais antigo, pela
 * auditoria. Quem é de fora vê o que a empresa dele, a Wellmix e o portal
 * fizeram, nunca o de outro parceiro (a regra do histórico do passo).
 */
export async function itemHistory(
  user: User,
  screen: ItemHistoryScreen,
  entity: string,
  entityIds: readonly string[],
  /** Só desde então (ex.: o pedido de foto, que divide o produto). */
  since?: string | null,
): Promise<ItemHistoryEntry[]> {
  const actions: readonly string[] = ITEM_HISTORY_ACTIONS[screen];
  if (!entityIds.length || !actions.length) return [];
  const store = getStore();
  const rows = (
    await store.list("audit_log", {
      filter: {
        entity,
        entityId: [...entityIds],
        action: [...actions],
      },
      orderBy: "createdAt",
      direction: "desc",
      limit: 80,
    })
  ).filter((r) => !since || r.createdAt >= since);
  const users = new Map(
    (
      await listByIds(store, "users", [
        ...new Set(rows.map((r) => r.userId).filter((x): x is string => !!x)),
      ])
    ).map((u) => [u.id, u]),
  );
  const wellmix = isWellmix(user);
  return rows.flatMap((r) => {
    const actor = r.userId ? users.get(r.userId) : null;
    if (
      !wellmix &&
      r.userId &&
      !(actor && (isWellmix(actor) || ownsParty(user, actor.partyId)))
    )
      return [];
    return [
      {
        id: r.id,
        at: r.createdAt,
        action: r.action as ItemHistoryAction,
        actor: actor ? { name: actor.name, role: actor.role } : null,
      },
    ];
  });
}
