import { foldText } from "@/lib/db/store";
import type { TrainingCourseId } from "@/lib/training";
import type {
  TrainingProgressData,
  TrainingStatus,
  TrainingSummary,
} from "@/lib/training-progress";
import { TRAINING_WATCHED_SHARE } from "@/lib/training-progress";

/*
 * Painel de acompanhamento do treinamento (dono, 15/12/2026; docs/TRAINING.md,
 * seção 7.2): filtros, números do alto e o detalhe por módulo. Puro, para a
 * página, o CSV e os testes.
 */

/** O mínimo de uma linha do painel que os cálculos usam. */
export interface TrainingPanelLine {
  name: string;
  email: string;
  role: string;
  company: string | null;
  course: TrainingCourseId;
  summary: TrainingSummary;
  progress: TrainingProgressData | null;
}

export interface TrainingPanelFilter {
  course?: string | null;
  status?: string | null;
  /** "team" (equipe Wellmix) ou "external" (parceiros e clientes). */
  kind?: string | null;
  q?: string | null;
}

const TEAM_ROLES = new Set(["admin", "operator"]);

export function filterTrainingPanel<L extends TrainingPanelLine>(
  rows: readonly L[],
  filter: TrainingPanelFilter,
): L[] {
  const words = filter.q ? foldText(filter.q).split(/\s+/).filter(Boolean) : [];
  return rows.filter((r) => {
    if (filter.course && r.course !== filter.course) return false;
    if (filter.status && r.summary.status !== filter.status) return false;
    if (filter.kind === "team" && !TEAM_ROLES.has(r.role)) return false;
    if (filter.kind === "external" && TEAM_ROLES.has(r.role)) return false;
    if (words.length) {
      const hay = foldText(`${r.name} ${r.email} ${r.company ?? ""}`);
      if (!words.every((w) => hay.includes(w))) return false;
    }
    return true;
  });
}

export interface TrainingPanelStats {
  people: number;
  rows: number;
  byStatus: Record<TrainingStatus, number>;
  /** Média da melhor nota na prova final de quem fez. */
  avgFinal: number | null;
  /** Média dos dias até concluir, de quem concluiu. */
  avgDays: number | null;
  /** Média do tempo ativo de quem começou (segundos). */
  avgSeconds: number | null;
}

const mean = (list: number[]) =>
  list.length
    ? Math.round((list.reduce((a, b) => a + b, 0) / list.length) * 10) / 10
    : null;

export function trainingPanelStats(
  rows: readonly TrainingPanelLine[],
): TrainingPanelStats {
  const byStatus: Record<TrainingStatus, number> = {
    not_started: 0,
    in_progress: 0,
    passed: 0,
    failed: 0,
  };
  for (const r of rows) byStatus[r.summary.status] += 1;
  const finals = rows
    .map((r) => r.summary.finalBest)
    .filter((v): v is number => v != null);
  const days = rows
    .map((r) => r.summary.daysToPass)
    .filter((v): v is number => v != null);
  const seconds = rows
    .filter((r) => r.summary.status !== "not_started")
    .map((r) => r.summary.activeSeconds);
  return {
    people: new Set(rows.map((r) => r.email)).size,
    rows: rows.length,
    byStatus,
    avgFinal: mean(finals),
    avgDays: mean(days),
    avgSeconds: seconds.length ? Math.round(mean(seconds)!) : null,
  };
}

export interface TrainingModuleLine {
  id: string;
  title: string;
  final: boolean;
  /** Parte do vídeo vista (0 a 100), quando o vídeo tem duração. */
  watched: number | null;
  practicesDone: number;
  practices: number;
  quizBest: number | null;
  passedAt: string | null;
  activeSeconds: number;
}

/** O curso módulo a módulo (o detalhe da linha no painel). */
export function trainingModuleLines(
  data: TrainingProgressData | null,
): TrainingModuleLine[] {
  if (!data) return [];
  return data.outline.map((o) => {
    const m = data.modules[o.id];
    const watched =
      o.duration && m
        ? Math.min(100, Math.round((m.maxPosition / o.duration) * 100))
        : null;
    return {
      id: o.id,
      title: o.title,
      final: o.final,
      watched,
      practicesDone: m?.practices.length ?? 0,
      practices: o.practices,
      quizBest: m?.quizBest ?? null,
      passedAt: o.final ? data.passedAt : (m?.quizPassedAt ?? null),
      activeSeconds: m?.activeSeconds ?? 0,
    };
  });
}

/** O vídeo do módulo conta como visto a partir desta parte (para a legenda). */
export const TRAINING_WATCHED_PERCENT = Math.round(
  TRAINING_WATCHED_SHARE * 100,
);
