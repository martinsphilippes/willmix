import "server-only";
import type { User } from "@/lib/db";
import type { Translate } from "@/i18n";
import { canOpen } from "@/lib/auth/screens";
import { isWellmix } from "@/lib/auth/permissions";
import { casesInStep, countByStep, findStep } from "@/lib/flow";
import {
  isNavGroup,
  navFooterFor,
  navFor,
  sidebarNav,
  type NavEntry,
  type NavLink,
} from "@/lib/nav";
import { looseCounts, type MenuBadges } from "@/lib/nav-badges";
import { projectManagementNav } from "@/lib/project-management";
import { getSettings } from "@/lib/settings";
import { flowCasesFor, flowTasksFor, type FlowCase } from "./flow";

/*
 * Os balões do menu (docs/FLOW_MENU.md, "Balões do menu"): quantos casos
 * esperam o login em cada item. O layout desenha com eles, e o menu confere
 * de novo em /api/menu/badges, porque o layout não é desenhado de novo numa
 * navegação comum (dono, 23/12/2026: a atividade mudava de passo e o balão
 * só aparecia ao recarregar a página).
 */

export interface MenuLinks {
  nav: NavEntry[];
  footerNav: NavLink[];
}

/** O menu do login: as telas do perfil e o pé. */
export async function menuLinksFor(user: User): Promise<MenuLinks> {
  // Conta corrente no menu do parceiro (dono, 27/11/2026): oculta até as
  // Configurações ligarem.
  const partnerAccount =
    !isWellmix(user) && user.role !== "customer"
      ? await getSettings()
          .then((s) => s.partnerAccountInMenu)
          .catch(() => false)
      : false;
  return {
    // Gestão do projeto (docs/PROJECT_MANAGEMENT.md): só para os logins da
    // lista, no fim do menu; para os outros, o menu não muda.
    nav: [...navFor(user, { partnerAccount }), ...projectManagementNav(user)],
    footerNav: navFooterFor(user),
  };
}

/** Os trabalhos do passo Artwork; nulo para quem não trabalha no bolsão. */
async function artworkCount(
  user: User,
  cases: readonly FlowCase[],
): Promise<number | null> {
  if (user.role !== "agency" && !isWellmix(user)) return null;
  try {
    const { worksInPool } = await import("./agency-lock");
    if (!(await worksInPool(user))) return null;
    const mine = casesInStep(findStep("order", "art")!, [...cases]);
    const { agencyWork, agencyWorkCount, casesOutsideWork } =
      await import("./agency-work");
    const work = await agencyWork(user, mine);
    return agencyWorkCount(work, casesOutsideWork(work, mine));
  } catch (error) {
    console.error("artworkCount failed", error);
    return null;
  }
}

/** O balão de cada item do menu, pelo endereço dele; sem nada, fica de fora. */
export async function menuBadgesFor(
  user: User,
  t: Translate,
  { nav, footerNav }: MenuLinks,
): Promise<MenuBadges> {
  const seesTasks = canOpen(user, "tasks");
  // As leituras saem juntas; cada uma segura a própria falha.
  const flowTasksP = seesTasks
    ? flowTasksFor(user).catch((error: unknown) => {
        console.error("flowTasksFor failed", error);
        return [];
      })
    : Promise.resolve([]);
  const [flowTasks, flowCases, locked, entry] = await Promise.all([
    flowTasksP,
    seesTasks ? flowCasesFor(user).catch(() => flowTasksP) : flowTasksP,
    canOpen(user, "booking")
      ? import("./booking-lots")
          .then((m) => m.lockedPendingItems(user))
          .catch(() => null)
      : Promise.resolve(null),
    // Reposição e Encomendas: as solicitações que esperam a Wellmix (dono,
    // 11/12/2026).
    import("./entry-counts")
      .then((m) => m.entryWaitingCounts(user))
      .catch((error: unknown) => {
        console.error("entryWaitingCounts failed", error);
        return null;
      }),
  ]);
  // O que espera ação do login em cada passo, das mesmas pendências da tela
  // Pendências; vermelho quando alguma já passou do prazo. Os passos contam
  // também os casos fora das Pendências (recebimento no CD); a bolinha de
  // Pendências é o total da tela Pendências.
  const flowCounts = countByStep(flowCases);
  // Seleção de itens (dono, 26/11/2026): os itens não trabalhados dos books
  // travados para o login (vermelho quando a trava passou do prazo).
  if (locked?.count)
    flowCounts.set("new-product/selection", {
      count: locked.count,
      overdue: locked.overdue,
    });
  // Artwork (dono, 23/12/2026): os trabalhos da agência e do Designer da
  // Wellmix, com os do bolsão; o mesmo número da aba Pendências.
  const art = seesTasks ? await artworkCount(user, flowCases) : null;
  if (art !== null) {
    if (art)
      flowCounts.set("order/art", {
        count: art,
        overdue: Math.min(flowCounts.get("order/art")?.overdue ?? 0, art),
      });
    else flowCounts.delete("order/art");
  }
  // Reposição e Encomendas (dono, 11/12/2026): por solicitação, para quem
  // abre as telas (antes, por produto e só para quem não escolhe a
  // estratégia). O atraso continua o das pendências do passo.
  if (entry)
    for (const [step, count] of [
      ["new-product/replenishment", entry.replenishment],
      ["new-product/demands", entry.demands],
    ] as const) {
      const before = flowCounts.get(step);
      if (count > 0)
        flowCounts.set(step, {
          count,
          overdue: Math.min(before?.overdue ?? 0, count),
        });
    }
  const tasksOverdue = flowTasks.filter((x) => x.overdue).length;
  // Itens sem passo (dono, 07/12/2026): o caso que não caiu em nenhum passo
  // à vista no menu conta no item que acende na tela onde ele se resolve
  // (Fretes, Conta corrente, Pedidos, Encomendas do cliente…).
  const leaves = [
    ...sidebarNav(nav).flatMap((e) =>
      (isNavGroup(e) ? e.items : [e]).flatMap((l) => l.children ?? [l]),
    ),
    ...footerNav,
  ];
  const loose = looseCounts(leaves, flowCases);
  const out: MenuBadges = {};
  for (const l of leaves) {
    const c =
      l.badge === "tasks"
        ? { count: flowTasks.length, overdue: tasksOverdue }
        : l.step
          ? flowCounts.get(l.step)
          : l.badge
            ? undefined
            : loose.get(l.href);
    if (!c || c.count <= 0) continue;
    out[l.href] = {
      badge: c.count,
      badgeLabel: c.overdue
        ? t("flow.badge.overdue", { n: c.count, late: c.overdue })
        : t("flow.badge", { n: c.count }),
      ...(c.overdue ? { badgeAlert: true } : {}),
    };
  }
  return out;
}
