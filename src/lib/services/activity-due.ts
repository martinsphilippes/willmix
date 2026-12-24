import "server-only";

import {
  DUE_RULES,
  activityDaysOf,
  activityDueAt,
  followupDaysOf,
  plusDays,
  type ActivityDays,
} from "@/lib/activity-due";
import { getStore } from "@/lib/db";
import type { StageKey } from "@/lib/db/schema";
import { daysUntil, dueBucket, type TaskDue } from "@/lib/due";
import { flowStepsOf, stepId } from "@/lib/flow";
import { milestoneOfStep, type MilestoneKey } from "@/lib/milestones";
import { getSettings, milestoneDueDaysOf } from "@/lib/settings";
import type { FlowCase } from "./flow";

/*
 * O prazo de toda atividade e pendência (dono, 24/12/2026; docs/SLA_PANEL.md,
 * "Toda atividade tem prazo configurável"): a que chega sem prazo ganha o das
 * Configurações, pela regra do tipo dela (`DUE_RULES`). É o único lugar que
 * completa o prazo das Pendências e dos casos do menu.
 */

/** Os dias de cada atividade, pelas Configurações (as listas de nível 1). */
export async function activityDays(): Promise<ActivityDays> {
  return activityDaysOf(await getSettings());
}

/** Os dias dos três acompanhamentos da produção. */
export const followupDays = async () => followupDaysOf(await activityDays());

/**
 * Os dias dos acompanhamentos mudaram nas Configurações: refaz o resumo dos
 * pedidos em produção, que guarda a data de cada um (docs/RESUMOS.md).
 */
export async function refreshFollowups(): Promise<void> {
  const store = getStore();
  const tracks = (await store.list("production_tracks").catch(() => [])).filter(
    (t) => !!t.productionStartAt && (t.followups?.length ?? 0) < 3,
  );
  if (!tracks.length) return;
  const { isOrderOpen } = await import("@/lib/order-status");
  const { listByIds } = await import("@/lib/db/lookup");
  const orders = await listByIds(
    store,
    "orders",
    tracks.map((t) => t.orderId),
  );
  const { recomputeOrderSummaries } = await import("./order-summary");
  await recomputeOrderSummaries(
    orders.filter((o) => isOrderOpen(o.status)).map((o) => o.id),
  );
}

type DueTask = Pick<FlowCase, "kind" | "dueAt" | "sinceAt" | "loadedAt"> &
  Partial<
    Pick<
      FlowCase,
      "orderId" | "stepKey" | "items" | "milestone" | "daysLeft" | "overdue"
    >
  > & { stageKey?: StageKey; due?: TaskDue };

/** O marco do pedido em que a pendência está: o do passo dela no menu. */
function milestoneOfTask(task: DueTask): MilestoneKey | null {
  for (const step of flowStepsOf(task)) {
    const key = milestoneOfStep(stepId(step));
    if (key) return key;
  }
  return task.milestone ?? null;
}

/** Completa o prazo de quem está sem ele; quem já tem fica como está. */
export async function withActivityDue<T extends DueTask>(
  tasks: readonly T[],
  now = new Date(),
): Promise<T[]> {
  if (tasks.every((t) => t.dueAt)) return [...tasks];
  const settings = await getSettings();
  const days = activityDaysOf(settings);
  const milestoneDays = milestoneDueDaysOf(settings);
  const milestones = new Map<T, MilestoneKey | null>();
  for (const task of tasks)
    if (!task.dueAt && "milestone" in DUE_RULES[task.kind])
      milestones.set(task, milestoneOfTask(task));
  const orderIds = [
    ...new Set(
      [...milestones.keys()]
        .map((t) => t.orderId)
        .filter((id): id is string => !!id),
    ),
  ];
  const rows = orderIds.length
    ? await getStore()
        .list("order_milestones", {
          filter: { orderId: orderIds, status: ["active", "blocked"] },
        })
        .catch(() => [])
    : [];
  const rowOf = new Map(rows.map((r) => [`${r.orderId}|${r.key}`, r]));
  const runningDue = new Map<string, string>();
  for (const r of rows) {
    const at =
      r.dueAt ??
      plusDays(r.startedAt, milestoneDays[r.key as MilestoneKey] ?? 0);
    const prev = runningDue.get(r.orderId);
    if (at && (!prev || Date.parse(at) < Date.parse(prev)))
      runningDue.set(r.orderId, at);
  }
  const dueOf = (task: T): string | null => {
    const rule = DUE_RULES[task.kind];
    // Quem não sabe desde quando espera conta do carregamento no sistema.
    const since = task.sinceAt ?? task.loadedAt ?? null;
    if ("activity" in rule) return activityDueAt(rule.activity, since, days);
    if ("days" in rule) return plusDays(since, settings[rule.days]);
    if ("milestone" in rule) {
      const key = milestones.get(task) ?? null;
      const row = rowOf.get(`${task.orderId}|${key}`);
      return (
        row?.dueAt ??
        plusDays(row?.startedAt ?? since, (key && milestoneDays[key]) || 0) ??
        // O marco dela ainda não começou: o do marco em andamento.
        runningDue.get(task.orderId ?? "") ??
        null
      );
    }
    return null;
  };
  return tasks.map((task) => {
    if (task.dueAt) return task;
    const dueAt = dueOf(task);
    if (!dueAt) return task;
    const daysLeft = daysUntil(dueAt, now);
    const due = dueBucket(daysLeft);
    return { ...task, dueAt, daysLeft, due, overdue: due === "overdue" };
  });
}
