import type { StageKey, User } from "@/lib/db/schema";
import { tasksForFunctions, type TaskItem } from "@/lib/task-owner";

/*
 * Quem da Wellmix recebe o lembrete de prazo de um pedido (dono,
 * 02/12/2026; docs/ACCESS.md, "Pendências por função"). Antes ia para todos
 * os logins da equipe (58 operadores e 3 administradores): 13.568 avisos em
 * cinco minutos em 01/12/2026.
 *
 * A regra é a das Pendências, sem outra escrita aqui: recebe o operador que
 * veria o item na lista dele (`tasksForFunctions`: a função ou a tela que
 * faz o item; a tarefa com dono por login, só o login dela). Junto, quem
 * responde pelo pedido: o analista dono (`orders.ownerUserId`). O
 * administrador entra quando falta um dos dois: pedido sem analista, ou item
 * que nenhum operador faz (financeiro, certificado sem despachante).
 */

/** Login da equipe Wellmix, com o acesso das funções já preso ao objeto. */
export type ReminderTeamUser = Pick<User, "id" | "role"> &
  Partial<Pick<User, "functions" | "screens">>;

/** Itens da Wellmix pendentes num pedido, pelo grupo em que nasceram. */
export interface ReminderWork {
  ownerUserId: string | null | undefined;
  /** Grupo antigo dos itens (o embarque e a entrega são da logística). */
  stageKey: StageKey | null;
  items: readonly TaskItem[];
  /** Para onde a pendência leva (o pedido). */
  link: string;
}

/**
 * Os logins da Wellmix que recebem o lembrete destes itens. `team`: só os
 * logins ativos da equipe. `routed`: a tarefa com dono por login (arte,
 * validação, certificado e arte final do pedido de compra) é deste login?
 * Sem ela, nenhum item tem dono por login.
 */
export function wellmixReminderRecipients<U extends ReminderTeamUser>(
  work: ReminderWork,
  team: readonly U[],
  routed?: (user: U, item: TaskItem) => boolean | null,
): U[] {
  const sees = (user: U) => {
    // Item com dono por login: só para o dono, e a função não filtra de
    // novo (a mesma marca das Pendências, `routeLaneTasks`).
    const items = work.items.flatMap((item) => {
      const mine = routed ? routed(user, item) : null;
      if (mine === null) return [item];
      return mine ? [{ ...item, routed: true }] : [];
    });
    if (!items.length) return false;
    return (
      tasksForFunctions(user, [
        {
          kind: "requirement",
          detail: "",
          ...(work.stageKey ? { stageKey: work.stageKey } : {}),
          items,
          ownerUserId: work.ownerUserId ?? null,
          link: work.link,
        },
      ]).length > 0
    );
  };
  const holders = team.filter((u) => u.role === "operator" && sees(u));
  const owner = work.ownerUserId
    ? (team.find((u) => u.id === work.ownerUserId) ?? null)
    : null;
  const out = new Map<string, U>(holders.map((u) => [u.id, u]));
  if (owner) out.set(owner.id, owner);
  if (!owner || !holders.length)
    for (const u of team) if (u.role === "admin") out.set(u.id, u);
  return [...out.values()];
}
