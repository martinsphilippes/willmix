import { brasiliaDay } from "@/lib/dates";

/*
 * Prazo (SLA) de uma atividade contado em dias do calendário de Brasília: a
 * que vence hoje "vence hoje"; só fica atrasada no dia seguinte. Prazos sem
 * hora (AAAA-MM-DD) e com hora (ISO) são comparados pelo dia. Uma regra só
 * para as Pendências, o Painel de SLA e as tabelas dos passos. Regra pura.
 */

/** Dias (civis) até o prazo: 0 = hoje, negativo = atrasada, nulo = sem prazo. */
export function daysUntil(
  dueAt: string | null | undefined,
  now = new Date(),
): number | null {
  const day = dueAt ? brasiliaDay(dueAt) : "";
  if (!day) return null;
  const utc = (d: string) =>
    Date.UTC(
      Number(d.slice(0, 4)),
      Number(d.slice(5, 7)) - 1,
      Number(d.slice(8, 10)),
    );
  return Math.round((utc(day) - utc(brasiliaDay(now))) / 86_400_000);
}

/** Atrasada, vence hoje, no prazo ou sem prazo definido. */
export type SlaState = "late" | "today" | "ok" | "none";

export interface Sla {
  state: SlaState;
  /** Dias até o prazo (no prazo) ou de atraso; zero hoje ou sem prazo. */
  days: number;
}

/**
 * O prazo de uma atividade. `exact`: os prazos em horas (resposta do
 * fornecedor, cotação) ficam atrasados na hora em que vencem, com zero dia.
 */
export function dueSla(
  dueAt: string | null | undefined,
  now = new Date(),
  exact = false,
): Sla {
  const left = daysUntil(dueAt, now);
  if (left === null) return { state: "none", days: 0 };
  if (exact && Date.parse(dueAt!) <= now.getTime())
    return { state: "late", days: Math.max(0, -left) };
  if (left < 0) return { state: "late", days: -left };
  return left === 0 ? { state: "today", days: 0 } : { state: "ok", days: left };
}

/** Situação da pendência em relação ao prazo (dia civil em Brasília). */
export type TaskDue = "overdue" | "today" | "week" | "later" | "none";

/** A faixa do prazo nos filtros das Pendências e do Painel de SLA. */
export function dueBucket(daysLeft: number | null): TaskDue {
  if (daysLeft === null) return "none";
  if (daysLeft < 0) return "overdue";
  if (daysLeft === 0) return "today";
  if (daysLeft <= 7) return "week";
  return "later";
}
