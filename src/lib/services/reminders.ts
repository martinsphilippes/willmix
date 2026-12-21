import "server-only";

import { fromSankhyaLoad } from "@/lib/sankhya-origin";
import { getStore, type Order, type Requirement, type User } from "@/lib/db";
import { isHeld } from "@/lib/db/store";
import { indexBy, listByIds } from "@/lib/db/lookup";
import { getSettings } from "@/lib/settings";
import { ROLE_PARTY_FIELD } from "@/lib/workflow/templates";
import { requirementLabel, type Translate } from "@/i18n";
import {
  legacyGroupOfItem,
  milestoneTitle,
  type MilestoneKey,
} from "@/lib/milestones";
import { isOrderOpen } from "@/lib/order-status";
import { isRoutedLaneKey } from "@/lib/purchase-lanes";
import { wellmixReminderRecipients } from "@/lib/reminder-recipients";
import { brazilDay } from "@/lib/supplier-terms";
import type { TaskItem } from "@/lib/task-owner";
import { readSetting, writeSetting } from "@/lib/integrations/sankhya-settings";
import {
  milestonePendingKey,
  openMilestoneRows,
  pendingByMilestone,
  type MilestoneRow,
} from "./milestone-due";
import {
  requesterTarget,
  notify,
  usersOfTarget,
  type NotifyMessage,
  type NotifyTarget,
} from "./notifications";

/*
 * Pendência + prazo + lembrete. O job diário junta os marcos vencidos, ou a
 * `reminderDaysBeforeDue` dias do vencimento, com item obrigatório pendente,
 * e manda **um aviso por pessoa por dia**, com a lista dos pedidos dela
 * (dono, 02/12/2026). Antes era um aviso por marco para o papel inteiro: com
 * a Wellmix como responsável, todos os logins da equipe recebiam (13.568
 * avisos em cinco minutos em 01/12/2026).
 *
 * Quem recebe: o papel do primeiro item obrigatório aberto do marco (de
 * quem é a vez, docs/TURNS.md). Fornecedor e parceiros: os logins da empresa
 * do pedido; cliente: o solicitante. Wellmix: quem veria o item nas
 * Pendências e o analista dono do pedido (`wellmixReminderRecipients`).
 *
 * Desde a fase 5c (docs/MILESTONES.md) o prazo, o marco e o último envio
 * saem de `order_milestones` (`dueAt`, `reminderSentAt`); as pendências são
 * os itens obrigatórios do marco que já podem ser feitos (milestone-due.ts).
 */

/** Quem já recebeu o resumo do dia (um aviso por pessoa por dia). */
export const REMINDER_DIGEST_KEY = "reminders.digest";
interface DigestState {
  day: string;
  userIds: string[];
}

/** Linhas do resumo: o resto vira "e mais N" (a lista inteira está em Pendências). */
const DIGEST_LINES = 20;

/** Um marco de um pedido no resumo de alguém. */
interface Entry {
  row: MilestoneRow;
  order: Order;
  overdue: boolean;
  /** Os itens pendentes de quem recebe. */
  items: Requirement[];
}

const taskItem = (r: Requirement): TaskItem => ({
  key: r.key,
  role: r.role,
  label: r.label,
  ...(r.step ? { step: r.step } : {}),
});

/**
 * A equipe Wellmix que pode receber (ativa, com o login valendo), com o
 * acesso das funções preso a cada operador: a porta das Pendências
 * (`passesGate`) lê as funções como estão em Funções e acessos.
 */
async function loadTeam() {
  const [
    { loadRoutingContext, receivesLaneTask },
    { accessFromFunctions },
    { attachAccess },
  ] = await Promise.all([
    import("./cert-art-routing"),
    import("@/lib/auth/function-access"),
    import("@/lib/auth/access-cache"),
  ]);
  const ctx = await loadRoutingContext();
  const team = ctx.team.filter((u) => !u.loginSuspended);
  for (const u of team)
    if (u.role === "operator")
      attachAccess(u, accessFromFunctions(u.functions, ctx.defs));
  return { ctx, team, receivesLaneTask };
}

export async function runReminders(now: Date = new Date()) {
  // Go-live gradual (docs/GO_LIVE.md): com o pedido fora da fase, ninguém
  // trabalha os marcos no portal, e o lembrete de atraso não sai (nem para o
  // administrador). O `reminderSentAt` não é tocado: liberada a área, os
  // lembretes voltam no dia seguinte.
  const { areaReleased } = await import("./rollout");
  if (!(await areaReleased("order")))
    return { checked: 0, sent: 0, skipped: "rollout" as const };
  const store = getStore();
  const settings = await getSettings();
  const at = now.getTime();
  const today = brazilDay(now) as string;
  const soon = at + settings.reminderDaysBeforeDue * 86_400_000;
  const rows = await openMilestoneRows();

  // Os marcos que podem entrar no resumo de hoje; pedidos e itens pendentes
  // deles lidos de uma vez.
  const due = rows.filter(
    (row) =>
      !!row.dueAt &&
      Date.parse(row.dueAt) <= soon &&
      brazilDay(row.reminderSentAt) !== today,
  );
  const orderIds = due.map((r) => r.orderId);
  const [orders, pending] = due.length
    ? await Promise.all([
        listByIds(store, "orders", orderIds),
        pendingByMilestone(orderIds),
      ])
    : [[], new Map<string, Requirement[]>()];
  const orderById = indexBy(orders, "id");

  // De quem é a vez em cada marco, com os itens dele.
  const work: Array<Entry & { role: Requirement["role"] }> = [];
  for (const row of due) {
    if (!row.dueAt) continue;
    const order = orderById.get(row.orderId);
    // Pedido encerrado ou cancelado: a linha do marco pode ter ficado aberta.
    // Pedido do histórico do Sankhya em espera: sem avisos (docs/SANKHYA.md;
    // o resumo não leva ao pedido, e `notify` não o barraria pelo link).
    if (!order || !isOrderOpen(order.status) || isHeld(order)) continue;
    // Pedido que veio da carga do Sankhya: sem lembrete, a não ser que as
    // Configurações liguem (dono, 02/12/2026; docs/REMINDERS.md, seção 4).
    if (!settings.sankhyaOrderReminders && fromSankhyaLoad(order)) continue;
    const required = (
      pending.get(milestonePendingKey(row.orderId, row.key)) ?? []
    ).filter((r) => r.required);
    if (required.length === 0) continue;
    const role = required[0].role;
    work.push({
      row,
      order,
      role,
      overdue: Date.parse(row.dueAt) < at,
      items: required.filter((r) => r.role === role),
    });
  }

  // Tarefas com dono por login (arte, validação, certificado e arte final do
  // pedido de compra): a rota olha os outros itens do pedido.
  const routedIds = [
    ...new Set(
      work
        .filter((w) => w.items.some((r) => isRoutedLaneKey(r.key)))
        .map((w) => w.order.id),
    ),
  ];
  const siblings = new Map<string, Requirement[]>();
  if (routedIds.length)
    for (const r of await store.list("requirements", {
      filter: { orderId: routedIds },
    }))
      siblings.set(r.orderId, [...(siblings.get(r.orderId) ?? []), r]);
  const needsTeam =
    routedIds.length > 0 || work.some((w) => w.role === "operator");
  const loaded = needsTeam ? await loadTeam() : null;
  const seesItem = (user: User, w: Entry, key: string) =>
    !loaded ||
    !isRoutedLaneKey(key) ||
    loaded.receivesLaneTask(
      user,
      key,
      w.order,
      loaded.ctx,
      siblings.get(w.order.id) ?? [],
    );

  // Fornecedor, parceiros e cliente: os logins do destino de sempre (lidos
  // uma vez por empresa, não por pedido).
  const targets = new Map<string, Promise<User[]>>();
  const usersOf = (key: string, target: NotifyTarget) => {
    let found = targets.get(key);
    if (!found) targets.set(key, (found = usersOfTarget(target)));
    return found;
  };
  const recipientsOf = async (w: (typeof work)[number]): Promise<User[]> => {
    if (w.role === "operator" && loaded) {
      // Wellmix: a regra das Pendências por função, grupo a grupo (o
      // embarque e a entrega são da logística; o resto, de compras).
      const groups = new Map<string, Requirement[]>();
      for (const r of w.items) {
        const key = legacyGroupOfItem(r, w.order) ?? "";
        groups.set(key, [...(groups.get(key) ?? []), r]);
      }
      const out = new Map<string, User>();
      for (const [stageKey, items] of groups)
        for (const u of wellmixReminderRecipients(
          {
            ownerUserId: w.order.ownerUserId,
            stageKey: (stageKey || null) as ReturnType<
              typeof legacyGroupOfItem
            >,
            items: items.map(taskItem),
            link: `/app/orders/${w.order.id}`,
          },
          loaded.team,
          (user, item) =>
            isRoutedLaneKey(item.key) ? seesItem(user, w, item.key) : null,
        ))
          out.set(u.id, u);
      return [...out.values()];
    }
    if (w.role === "customer")
      return usersOf(
        `user:${w.order.requestedByUserId ?? ""}`,
        requesterTarget(w.order.requestedByUserId),
      );
    const partyField = ROLE_PARTY_FIELD[w.role];
    const partyId = partyField ? (w.order[partyField] ?? null) : null;
    const users = await usersOf(`${w.role}:${partyId ?? ""}`, {
      role: w.role,
      partyId,
    });
    // Arte e certificado com dono por login: só o designer ou a
    // certificadora que recebe a tarefa, como nas Pendências.
    return users.filter((u) => w.items.some((r) => seesItem(u, w, r.key)));
  };

  // O resumo de cada pessoa.
  const digests = new Map<string, { user: User; entries: Entry[] }>();
  for (const w of work)
    for (const user of await recipientsOf(w)) {
      const digest = digests.get(user.id) ?? { user, entries: [] };
      digest.entries.push(w);
      digests.set(user.id, digest);
    }

  // Um aviso por pessoa por dia: quem já recebeu o de hoje (job chamado de
  // novo, marco que venceu depois) espera o de amanhã.
  const saved = await readSetting<DigestState>(REMINDER_DIGEST_KEY);
  const already = new Set(saved?.day === today ? saved.userIds : []);
  const reminded = new Map<string, MilestoneRow>();
  let sent = 0;
  let errors = 0;
  try {
    for (const { user, entries } of digests.values()) {
      if (already.has(user.id)) continue;
      try {
        const delivered = await notify(
          { userIds: [user.id] },
          digestMessage(entries),
        );
        if (!delivered) continue;
        already.add(user.id);
        sent++;
        for (const e of entries) reminded.set(e.row.id, e.row);
      } catch (error) {
        // O aviso de uma pessoa não derruba o das outras.
        errors++;
        console.error("[reminders] digest", user.id, error);
      }
    }
  } finally {
    if (sent) {
      await writeSetting(REMINDER_DIGEST_KEY, {
        day: today,
        userIds: [...already],
      } satisfies DigestState);
      // O marco guarda o último lembrete que chegou a alguém.
      const stamp = now.toISOString();
      const ids = [...reminded.keys()];
      for (let i = 0; i < ids.length; i += 20)
        await Promise.all(
          ids
            .slice(i, i + 20)
            .map((id) =>
              store.update("order_milestones", id, { reminderSentAt: stamp }),
            ),
        );
    }
  }
  return {
    checked: rows.length,
    /** Avisos enviados: um por pessoa. */
    sent,
    /** Marcos e pedidos que entraram em algum aviso. */
    milestones: reminded.size,
    orders: new Set([...reminded.values()].map((r) => r.orderId)).size,
    /** Avisos que falharam ao enviar (cada pessoa é isolada das outras). */
    ...(errors ? { errors } : {}),
  };
}

/** Dia do prazo no idioma de quem lê (Brasília). */
const dueDate = (t: Translate, dueAt: string) =>
  new Intl.DateTimeFormat(t.intl, {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(dueAt));

/**
 * O aviso de uma pessoa. Um marco só: o aviso de sempre, que abre o pedido.
 * Vários: o resumo, com os atrasados primeiro (o mais antigo no alto), que
 * abre as Pendências.
 */
function digestMessage(entries: readonly Entry[]): NotifyMessage {
  const list = [...entries].sort(
    (a, b) =>
      Number(b.overdue) - Number(a.overdue) ||
      Date.parse(a.row.dueAt as string) - Date.parse(b.row.dueAt as string) ||
      a.order.number - b.order.number,
  );
  const late = list.filter((e) => e.overdue);
  const kind = late.length ? "alert" : "action";
  if (list.length === 1) {
    const [{ order, row, overdue, items }] = list;
    return {
      kind,
      actor: "recipient",
      link: `/app/orders/${order.id}`,
      text: (t) => ({
        subject: t(overdue ? "notif.overdue.subject" : "notif.due.subject", {
          n: order.number,
          stage: milestoneTitle(t, row.key as MilestoneKey),
        }),
        body: t("notif.stage.body", {
          items: items.map((r) => requirementLabel(t, r)).join(", "),
        }),
      }),
    };
  }
  const count = (some: readonly Entry[]) =>
    new Set(some.map((e) => e.order.id)).size;
  const lateOrders = count(late);
  const soonOrders = count(list.filter((e) => !e.overdue));
  return {
    kind,
    actor: "recipient",
    link: late.length ? "/app/tasks?due=overdue" : "/app/tasks",
    text: (t) => ({
      subject:
        lateOrders && soonOrders
          ? t("notif.remind.mixed", { late: lateOrders, soon: soonOrders })
          : lateOrders
            ? t("notif.remind.overdue", { n: lateOrders })
            : t("notif.remind.due", { n: soonOrders }),
      body: [
        ...list.slice(0, DIGEST_LINES).map((e) =>
          t(e.overdue ? "notif.remind.line.overdue" : "notif.remind.line.due", {
            n: e.order.number,
            stage: milestoneTitle(t, e.row.key as MilestoneKey),
            date: dueDate(t, e.row.dueAt as string),
          }),
        ),
        ...(list.length > DIGEST_LINES
          ? [t("notif.remind.more", { n: list.length - DIGEST_LINES })]
          : []),
      ].join("\n"),
    }),
  };
}
