import { completion, type Completion } from "@/lib/completion";
import type { TurnParty } from "@/lib/turn";

/*
 * Situação de uma linha das tabelas de nível 1 no passo dela (dono,
 * 24/12/2026; docs/ORDER_TABLES.md, "Completude, com quem está e prazo"):
 * quanto das atividades do passo já foi feito, com quem está a atividade
 * pendente e o prazo (SLA) dela. A mesma conta para a Wellmix e para os
 * parceiros, em qualquer aba. Regra pura; quem lê o banco é
 * src/lib/services/step-situation.ts.
 */

/** Uma atividade do pedido no passo. */
export interface StepActivity {
  key: string;
  done: boolean;
  /** Opcional: não conta na completude nem segura a linha. */
  optional?: boolean;
  /** Com quem está: quem faz a atividade ou, na espera, quem faz a anterior. */
  party: TurnParty | null;
  /** Prazo da atividade (na espera, o da anterior). */
  dueAt: string | null;
  /** Espera uma atividade anterior. */
  waiting?: boolean;
  /**
   * A atividade feita aos poucos (as fotos e os dados de cada produto na
   * Inspeção) conta por partes na completude (dono, 28/12/2026).
   */
  parts?: { done: number; total: number };
  /** Lugar na ordem do passo; a linha está na atividade mais atrasada. */
  stage?: number;
}

export interface StepSituation {
  /** Nulo quando a linha não tem atividade no passo. */
  completion: Completion | null;
  /** Com quem está a atividade pendente; nulo com tudo feito. */
  party: TurnParty | null;
  /** Prazo da atividade pendente de quem está com a vez. */
  dueAt: string | null;
}

export const EMPTY_SITUATION: StepSituation = {
  completion: null,
  party: null,
  dueAt: null,
};

/** O prazo mais próximo; nulo sem nenhum. */
export const earliestDue = (
  dates: readonly (string | null | undefined)[],
): string | null =>
  dates
    .filter((d): d is string => !!d && Number.isFinite(Date.parse(d)))
    .sort((a, b) => Date.parse(a) - Date.parse(b))[0] ?? null;

/**
 * A linha está com quem faz a atividade mais atrasada na ordem do passo; na
 * mesma altura, primeiro a de quem vê, depois a que já pode ser feita e por
 * último a que espera outra. O prazo é o mais próximo de quem está com a vez.
 */
export function situationOf(
  activities: readonly StepActivity[],
  viewer: TurnParty | null = null,
): StepSituation {
  const counted = activities.filter((a) => !a.optional);
  if (!counted.length) return EMPTY_SITUATION;
  const open = counted.filter((a) => !a.done);
  const rank = (a: StepActivity) =>
    a.waiting ? 2 : viewer && a.party === viewer ? 0 : 1;
  const head = [...open].sort(
    (a, b) => (a.stage ?? 0) - (b.stage ?? 0) || rank(a) - rank(b),
  )[0];
  // Por fazer, a atividade em partes nunca conta como inteira.
  const done = counted.reduce((n, a) => {
    if (!a.parts?.total) return n + (a.done ? 1 : 0);
    return (
      n + (a.done ? a.parts.total : Math.min(a.parts.done, a.parts.total - 1))
    );
  }, 0);
  const total = counted.reduce((n, a) => n + (a.parts?.total || 1), 0);
  return {
    completion: completion(done, total),
    party: head?.party ?? null,
    dueAt: head
      ? earliestDue(
          open.filter((a) => a.party === head.party).map((a) => a.dueAt),
        )
      : null,
  };
}
