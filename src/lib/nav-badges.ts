import {
  flowStepsOf,
  stepId,
  type FlowCount,
  type FlowTaskLike,
} from "@/lib/flow";
import { isActiveLink, type NavLink } from "@/lib/nav";

/*
 * Balões do menu (dono, 07/12/2026; docs/FLOW_MENU.md, "Balões do menu: o
 * que espera cada login"): todo item do menu que leva a uma tela onde o
 * login tem algo a fazer mostra quantos itens esperam por ele, pela mesma
 * regra das Pendências (de quem é a vez). Regra pura, sem banco.
 *
 * 1. O item com passo do fluxo (`step`) conta os casos do passo
 *    (`countByStep`, no layout), como antes.
 * 2. O item sem passo (as telas próprias dos parceiros e do cliente: Fretes,
 *    Conta corrente, Pedidos, Encomendas, NCM dos itens…) conta os casos que
 *    não caíram em nenhum passo à vista no menu, pelo lugar onde se
 *    resolvem: o caso vai para o item que acende na tela do atalho dele
 *    (`isActiveLink`), o primeiro na ordem do menu. Assim nenhum caso fica
 *    sem balão por falta de passo no menu do login, e nenhum conta duas
 *    vezes.
 *
 * Mensagens e Notificações têm o contador próprio (não lidas) e ficam de
 * fora; a mensagem a responder não cai em passo nenhum e também não conta
 * aqui (fica nas Mensagens).
 */

type Case = FlowTaskLike & { overdue: boolean; link?: string | null };

/** O balão de um item do menu, como a tela o mostra. */
export interface MenuBadge {
  badge: number;
  /** Para leitores de tela ("3 esperando ação"). */
  badgeLabel: string;
  /** Alguma já passou do prazo: vermelho. */
  badgeAlert?: boolean;
}

/** Os balões do menu, pelo endereço do item. */
export type MenuBadges = Record<string, MenuBadge>;

/** O caminho do atalho, sem a busca e a âncora. */
export const pathOfLink = (link: string) => link.split(/[?#]/)[0] ?? link;

/**
 * Contagem dos itens do menu sem passo (`href` → contagem): os casos que
 * não caíram em nenhum passo à vista no menu e se resolvem na tela do item.
 * `links` na ordem do menu (as folhas: `flattenNav` mais o rodapé). Os
 * itens com passo seguem com `countByStep` (o layout).
 */
export function looseCounts(
  links: readonly Pick<NavLink, "href" | "step" | "badge" | "match">[],
  cases: readonly Case[],
): Map<string, FlowCount> {
  const out = new Map<string, FlowCount>();
  // Itens sem passo: o "/app" (Pendências e Control Tower) e os de contador
  // próprio ficam de fora.
  const loose = links.filter((l) => !l.step && !l.badge && l.href !== "/app");
  if (!loose.length) return out;
  const steps = new Set(
    links.map((l) => l.step).filter((x): x is string => !!x),
  );
  for (const c of cases) {
    if (c.kind === "message_reply" || !c.link) continue;
    if (flowStepsOf(c).some((s) => steps.has(stepId(s)))) continue;
    const path = pathOfLink(c.link);
    const link = loose.find((l) => isActiveLink(l, path));
    if (!link) continue;
    const n = out.get(link.href) ?? { count: 0, overdue: 0 };
    n.count += 1;
    if (c.overdue) n.overdue += 1;
    out.set(link.href, n);
  }
  return out;
}
