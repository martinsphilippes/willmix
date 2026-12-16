import "server-only";
import type { User } from "@/lib/db/schema";
import type { Translate } from "@/i18n";
import { canOpen } from "@/lib/auth/screens";
import { flattenNav, navFooterFor, navFor } from "@/lib/nav";
import { flowTasksFor } from "@/lib/services/flow";
import type { Task } from "@/lib/services/tasks";

/*
 * O que o chat do Guia sabe de quem pergunta (docs/GUIDE.md, "Chat do
 * balão"), para responder as dúvidas do dia a dia: o nome e o papel, a tela
 * aberta agora, os itens do menu que o login vê (com o endereço) e as
 * Pendências dele. Só leitura, com o login que a pessoa vê na tela (na visão
 * por perfil, o perfil escolhido).
 */

const ROLE_LABEL: Record<string, string> = {
  admin: "administrador do portal",
  operator: "equipe Wellmix",
  supplier: "fornecedor (Supplier, Trading ou Factory)",
  broker: "despachante",
  customer: "cliente",
};

export interface GuideScreen {
  href: string;
  label: string;
}

/** O item do menu da tela aberta: o endereço mais comprido que a contém. */
export function currentScreen(
  menu: GuideScreen[],
  path: string,
): GuideScreen | null {
  let best: GuideScreen | null = null;
  for (const s of menu) {
    const hit =
      path === s.href || (s.href !== "/app" && path.startsWith(`${s.href}/`));
    if (hit && (!best || s.href.length > best.href.length)) best = s;
  }
  return best;
}

const fmtDate = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("pt-BR") : "sem prazo";

/** Uma linha por pendência, as atrasadas e as mais urgentes primeiro. */
export function taskLines(tasks: Task[], max = 12): string[] {
  const sorted = [...tasks].sort((a, b) => {
    if (a.overdue !== b.overdue) return a.overdue ? -1 : 1;
    return (a.daysLeft ?? 9999) - (b.daysLeft ?? 9999);
  });
  return sorted.slice(0, max).map((task) => {
    const due = task.overdue
      ? `ATRASADA (prazo ${fmtDate(task.dueAt)})`
      : `prazo ${fmtDate(task.dueAt)}`;
    const detail = task.detail ? ` — ${task.detail}` : "";
    return `- ${task.title}${detail} · ${due} · abrir: ${task.link}`;
  });
}

export async function guideContextFor(
  user: User,
  t: Translate,
  page: { path: string; title: string },
): Promise<{ text: string; firstName: string }> {
  const menu: GuideScreen[] = flattenNav([
    ...navFor(user),
    ...navFooterFor(user),
  ]).map((l) => ({ href: l.href, label: t(l.key) }));
  const seen = new Set<string>();
  const uniqueMenu = menu.filter(
    (m) => !seen.has(m.href) && (seen.add(m.href), true),
  );
  const here = currentScreen(uniqueMenu, page.path);
  const firstName = (user.name ?? "").trim().split(/\s+/)[0] ?? "";

  let tasksText = "O login não tem a tela Pendências.";
  if (canOpen(user, "tasks")) {
    const tasks = await flowTasksFor(user).catch(() => null);
    if (!tasks) tasksText = "Não consegui ler as Pendências agora.";
    else if (!tasks.length) tasksText = "Nenhuma pendência aberta agora.";
    else {
      const late = tasks.filter((x) => x.overdue).length;
      tasksText = `${tasks.length} pendência(s) aberta(s), ${late} atrasada(s). As mais urgentes:\n${taskLines(tasks).join("\n")}${tasks.length > 12 ? `\n(… e mais ${tasks.length - 12}; a lista completa está em Pendências, /app/tasks)` : ""}`;
    }
  }

  const text = `Contexto de quem pergunta (dados reais do portal, lidos agora):
- Nome: ${user.name || "não informado"}; papel: ${ROLE_LABEL[user.role] ?? user.role}.
- Tela aberta agora: ${here ? `${here.label} (${page.path})` : page.path || "não informada"}${page.title ? `; título da aba: "${page.title}"` : ""}.
- Hoje: ${new Date().toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}.
- Itens do menu que este login vê (nome → endereço):
${uniqueMenu.map((m) => `  - ${m.label} → ${m.href}`).join("\n") || "  (nenhum)"}
- Pendências do login: ${tasksText}`;
  return { text, firstName };
}
