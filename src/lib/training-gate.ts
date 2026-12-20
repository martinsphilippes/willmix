import type { Role } from "@/lib/db/schema";
import { pathOnly, ROLLOUT_ALWAYS } from "@/lib/rollout";
import type { TrainingCourseId } from "@/lib/training";

/*
 * Telas liberadas pelo treinamento (dono, 20/12/2026; docs/TRAINING.md,
 * seção 8): com a chave ligada nas Configurações (`trainingGate`, junto com
 * `trainingReleased`), quem não é administrador só abre as telas do menu
 * depois de concluir o curso delas (aprovado na prova final; no curso sem
 * prova, todos os módulos feitos). Antes disso, o item do menu aparece com
 * o cadeado e leva ao curso que falta, e o endereço direto vai para lá.
 *
 * É uma lente por endereço, por cima das permissões e da fase do go-live:
 * nada gravado muda, e desligar a chave devolve tudo como estava.
 *
 * Módulo puro (sem banco): o menu, a guarda das páginas e os testes usam.
 */

/** Chave das Configurações (`settings`). */
export const TRAINING_GATE_KEY = "trainingGate";

/**
 * As telas de cada curso (prefixos de endereço). As boas-vindas são a base:
 * toda tela do portal pede as boas-vindas concluídas, e a tela que tem curso
 * próprio pede também o dele. O curso do fornecedor cobre todas as telas do
 * fornecedor. Vale só o curso que o login recebe pelo papel (o liberado a
 * mais é para aprender, não trava nada).
 */
export const TRAINING_GATE_PATHS: Record<TrainingCourseId, readonly string[]> =
  {
    "boas-vindas": ["/app"],
    "usuarios-empresa": ["/app/company-users"],
    // Do Book à Consulta (com a Seleção de itens e o Overview do Backlog).
    equipe: ["/app/booking", "/app/supplier-requests", "/app/flow/new-product"],
    cadastro: ["/app/product-registration"],
    fornecedor: ["/app"],
    despachante: ["/app/ncm-items"],
  };

/** O curso base, pedido em toda tela travada. */
export const TRAINING_GATE_BASE: TrainingCourseId = "boas-vindas";

/**
 * Sempre abertas, com ou sem treinamento: o início (que explica), o próprio
 * Treinamento, a troca de senha, as Pendências, as mensagens e os avisos (as
 * mesmas do go-live, menos os Usuários da empresa, que têm curso próprio).
 */
export const TRAINING_GATE_ALWAYS: readonly string[] = ROLLOUT_ALWAYS.filter(
  (p) => !TRAINING_GATE_PATHS["usuarios-empresa"].includes(p),
);

/** A lente do login nesta requisição (src/lib/auth/access-cache.ts). */
export interface TrainingGateLens {
  /** Os cursos do papel do login (`trainingRoleCourses`). */
  courses: readonly TrainingCourseId[];
  /** Os concluídos (aprovado na prova final ou todos os módulos feitos). */
  done: ReadonlySet<string>;
  /** Endereço da página pedida (o proxy informa); nulo fora de página. */
  path: string | null;
}

const under = (path: string, prefix: string) =>
  path === prefix || path.startsWith(`${prefix}/`);

/** A chave vale para o login? Administrador nunca é travado. */
export function trainingGateApplies(
  user: { role: Role },
  released: boolean,
  gate: boolean,
): boolean {
  return released && gate && user.role !== "admin";
}

/**
 * Os cursos que a tela pede ao login, na ordem de fazer: as boas-vindas e o
 * curso próprio da tela (o prefixo mais longo entre os cursos do login).
 * Vazio para a tela sempre aberta e fora do portal.
 */
export function trainingCoursesForPath(
  courses: readonly TrainingCourseId[],
  link: string,
): TrainingCourseId[] {
  const path = pathOnly(link).replace(/\/+$/, "") || "/";
  if (!under(path, "/app") || path === "/app") return [];
  if (TRAINING_GATE_ALWAYS.some((p) => under(path, p))) return [];
  let best: { course: TrainingCourseId; size: number } | null = null;
  for (const course of courses) {
    if (course === TRAINING_GATE_BASE) continue;
    for (const prefix of TRAINING_GATE_PATHS[course])
      if (under(path, prefix) && (!best || prefix.length > best.size))
        best = { course, size: prefix.length };
  }
  return best ? [TRAINING_GATE_BASE, best.course] : [TRAINING_GATE_BASE];
}

/**
 * O curso que falta para abrir o endereço (o primeiro da ordem), ou nulo com
 * a tela liberada.
 */
export function trainingLockFor(
  lens: Pick<TrainingGateLens, "courses" | "done">,
  link: string,
): TrainingCourseId | null {
  return (
    trainingCoursesForPath(lens.courses, link).find((c) => !lens.done.has(c)) ??
    null
  );
}
