import { z } from "zod";
import {
  TRAINING_COURSE_IDS,
  type TrainingCourseId,
  type TrainingLang,
} from "@/lib/training";

/*
 * Andamento do treinamento por login (dono, 15/12/2026; docs/TRAINING.md,
 * seção 7). O player (servido pelo portal em /app/training/<curso>/…) manda
 * os eventos para /api/training/progress: abriu o módulo, tempo com a tela
 * à vista, até onde o vídeo foi, prática feita, nota do quiz do módulo e
 * cada tentativa do quiz final. Uma linha por login e curso
 * (`training_progress`); este módulo é a regra pura (sem banco), usada pela
 * rota, pela página do curso e pelo painel.
 */

/**
 * Tentativas da prova final (dono, 15/12/2026: "pode fazer 3x e se não passar
 * nas 3 o Well é avisado"; o player também limita a 3).
 */
export const TRAINING_FINAL_ATTEMPTS = 3;
/** Vídeo assistido a partir desta fração conta como visto. */
export const TRAINING_WATCHED_SHARE = 0.9;
/** Tempo máximo contado por sinal do player (o player manda a cada 30 s). */
export const TRAINING_MAX_BEAT_SECONDS = 120;

export interface TrainingOutlineItem {
  id: string;
  title: string;
  final: boolean;
  /** Duração do vídeo (segundos); nula no quiz final. */
  duration: number | null;
  /** Quantas práticas o módulo tem. */
  practices: number;
  /** Nota mínima do quiz (0 a 100). */
  passMark: number;
}

export interface TrainingModuleProgress {
  openedAt: string;
  lastAt: string;
  /** Tempo com o módulo aberto e a tela à vista (segundos). */
  activeSeconds: number;
  /** Ponto mais longe a que o vídeo chegou (segundos). */
  maxPosition: number;
  practices: string[];
  quizScore: number | null;
  quizBest: number | null;
  quizAttempts: number;
  quizPassedAt: string | null;
}

export interface TrainingFinalAttempt {
  n: number;
  score: number;
  correct: number;
  total: number;
  startedAt: string | null;
  finishedAt: string;
}

/** O que a linha de `training_progress` guarda (as colunas de andamento). */
export interface TrainingProgressData {
  lang: TrainingLang;
  startedAt: string;
  lastAt: string;
  activeSeconds: number;
  outline: TrainingOutlineItem[];
  modules: Record<string, TrainingModuleProgress>;
  finalAttempts: TrainingFinalAttempt[];
  finalBest: number | null;
  passedAt: string | null;
}

const moduleId = z
  .union([z.string(), z.number()])
  .transform((v) => String(v))
  .pipe(z.string().min(1).max(20));

const outlineItem = z.object({
  id: moduleId,
  title: z.string().max(200),
  final: z.boolean().optional().default(false),
  duration: z.number().min(0).max(36000).nullable().optional().default(null),
  practices: z.number().int().min(0).max(50).optional().default(0),
  passMark: z.number().min(0).max(100).optional().default(70),
});

/** Um evento do player (corpo do POST). */
export const trainingEventSchema = z.object({
  course: z.enum(TRAINING_COURSE_IDS),
  lang: z.enum(["pt", "zh"]),
  module: moduleId,
  type: z.enum(["open", "beat", "practice", "quiz", "final"]),
  outline: z.array(outlineItem).max(40).optional(),
  activeSeconds: z.number().min(0).max(3600).optional(),
  position: z.number().min(0).max(36000).optional(),
  practice: z.string().max(60).optional(),
  score: z.number().min(0).max(100).optional(),
  passed: z.boolean().optional(),
  attempt: z.number().int().min(1).max(10).optional(),
  correct: z.number().int().min(0).max(100).optional(),
  total: z.number().int().min(0).max(100).optional(),
  startedAt: z.string().max(40).nullable().optional(),
});
export type TrainingEvent = z.infer<typeof trainingEventSchema>;

export function emptyTrainingProgress(
  lang: TrainingLang,
  now: string,
): TrainingProgressData {
  return {
    lang,
    startedAt: now,
    lastAt: now,
    activeSeconds: 0,
    outline: [],
    modules: {},
    finalAttempts: [],
    finalBest: null,
    passedAt: null,
  };
}

const seconds = (from: string, to: string) =>
  Math.max(0, (Date.parse(to) - Date.parse(from)) / 1000);

const passMarkOf = (data: TrainingProgressData, id: string, fallback = 70) =>
  data.outline.find((o) => o.id === id)?.passMark ?? fallback;

/**
 * Aplica um evento do player ao andamento (devolve uma cópia). O tempo de
 * cada sinal não passa do tempo real desde o sinal anterior (mais folga), e
 * o quiz final grava cada tentativa uma vez, até o limite.
 */
export function applyTrainingEvent(
  current: TrainingProgressData,
  event: TrainingEvent,
  now: string,
): TrainingProgressData {
  const data: TrainingProgressData = structuredClone(current);
  data.lang = event.lang;
  const id = event.module;
  const mod: TrainingModuleProgress = data.modules[id] ?? {
    openedAt: now,
    lastAt: now,
    activeSeconds: 0,
    maxPosition: 0,
    practices: [],
    quizScore: null,
    quizBest: null,
    quizAttempts: 0,
    quizPassedAt: null,
  };
  if (event.outline?.length) data.outline = event.outline;

  if (event.activeSeconds) {
    const real = seconds(mod.lastAt, now) + 5;
    const delta = Math.min(
      event.activeSeconds,
      TRAINING_MAX_BEAT_SECONDS,
      Math.max(real, 5),
    );
    mod.activeSeconds = Math.round(mod.activeSeconds + delta);
    data.activeSeconds = Math.round(data.activeSeconds + delta);
  }
  if (event.position != null)
    mod.maxPosition = Math.max(mod.maxPosition, Math.round(event.position));

  if (event.type === "practice" && event.practice) {
    if (!mod.practices.includes(event.practice))
      mod.practices.push(event.practice);
  }
  if (event.type === "quiz" && event.score != null) {
    const score = Math.round(event.score);
    mod.quizScore = score;
    mod.quizBest = Math.max(mod.quizBest ?? 0, score);
    mod.quizAttempts += 1;
    // O quiz do módulo é só para praticar (dono, 15/12/2026): fazer conclui
    // o módulo, com qualquer nota; a nota e a reprovação são só da prova final.
    if (!mod.quizPassedAt) mod.quizPassedAt = now;
  }
  if (event.type === "final" && event.score != null && event.attempt) {
    const n = event.attempt;
    const known = data.finalAttempts.some((a) => a.n === n);
    if (!known && data.finalAttempts.length < TRAINING_FINAL_ATTEMPTS) {
      const score = Math.round(event.score);
      data.finalAttempts.push({
        n,
        score,
        correct: event.correct ?? 0,
        total: event.total ?? 0,
        startedAt: event.startedAt ?? null,
        finishedAt: now,
      });
      data.finalBest = Math.max(data.finalBest ?? 0, score);
      mod.quizBest = data.finalBest;
      mod.quizScore = score;
      mod.quizAttempts = data.finalAttempts.length;
      if (!data.passedAt && score >= passMarkOf(data, id)) {
        data.passedAt = now;
        mod.quizPassedAt = now;
      }
    }
  }
  mod.lastAt = now;
  data.modules[id] = mod;
  data.lastAt = now;
  return data;
}

/**
 * A tentativa que acabou de entrar reprovou de vez: a última das
 * permitidas, sem nenhuma com a nota mínima (é quando o Well é avisado).
 */
export function trainingJustFailed(
  before: TrainingProgressData | null,
  after: TrainingProgressData,
): boolean {
  if (after.passedAt) return false;
  const was = before?.finalAttempts.length ?? 0;
  return (
    was < TRAINING_FINAL_ATTEMPTS &&
    after.finalAttempts.length >= TRAINING_FINAL_ATTEMPTS
  );
}

export type TrainingStatus =
  "not_started" | "in_progress" | "passed" | "failed";

export interface TrainingSummary {
  status: TrainingStatus;
  /** Módulos com vídeo (sem o quiz final). */
  modules: number;
  /** Módulos concluídos (o quiz do módulo, só de prática, feito). */
  modulesPassed: number;
  /** Módulos com o vídeo visto (90% ou mais). */
  modulesWatched: number;
  /** Andamento (0 a 100): módulos concluídos e a prova final aprovada. */
  percent: number;
  finalBest: number | null;
  finalAttempts: number;
  /** Média das notas dos quizzes dos módulos (melhor nota de cada um). */
  quizAverage: number | null;
  activeSeconds: number;
  startedAt: string | null;
  lastAt: string | null;
  passedAt: string | null;
  /** Dias entre começar e ser aprovado no quiz final. */
  daysToPass: number | null;
}

/**
 * Resumo do andamento. `expectedModules` é o do catálogo, para o curso que o
 * login ainda não abriu (sem o `outline` do player).
 */
export function summarizeTraining(
  data: TrainingProgressData | null,
  expectedModules: number,
): TrainingSummary {
  if (!data)
    return {
      status: "not_started",
      modules: expectedModules,
      modulesPassed: 0,
      modulesWatched: 0,
      percent: 0,
      finalBest: null,
      finalAttempts: 0,
      quizAverage: null,
      activeSeconds: 0,
      startedAt: null,
      lastAt: null,
      passedAt: null,
      daysToPass: null,
    };
  const videos = data.outline.filter((o) => !o.final);
  const total = videos.length || expectedModules;
  let passed = 0;
  let watched = 0;
  const scores: number[] = [];
  for (const o of videos) {
    const m = data.modules[o.id];
    if (!m) continue;
    if (m.quizPassedAt) passed += 1;
    if (m.quizBest != null) scores.push(m.quizBest);
    if (o.duration && m.maxPosition >= o.duration * TRAINING_WATCHED_SHARE)
      watched += 1;
  }
  // Curso sem prova final (as boas-vindas, de um módulo só): conclui com
  // todos os módulos feitos.
  const hasFinal = !data.outline.length || data.outline.some((o) => o.final);
  const finalPassed = hasFinal ? !!data.passedAt : passed >= total;
  const percent = Math.round(
    hasFinal
      ? ((passed + (finalPassed ? 1 : 0)) / (total + 1)) * 100
      : (passed / Math.max(total, 1)) * 100,
  );
  const doneAt = hasFinal
    ? data.passedAt
    : finalPassed
      ? lastQuizAt(data)
      : null;
  const status: TrainingStatus = finalPassed
    ? "passed"
    : data.finalAttempts.length >= TRAINING_FINAL_ATTEMPTS
      ? "failed"
      : "in_progress";
  return {
    status,
    modules: total,
    modulesPassed: passed,
    modulesWatched: watched,
    percent,
    finalBest: data.finalBest,
    finalAttempts: data.finalAttempts.length,
    quizAverage: scores.length
      ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
      : null,
    activeSeconds: data.activeSeconds,
    startedAt: data.startedAt,
    lastAt: data.lastAt,
    passedAt: doneAt,
    daysToPass: doneAt
      ? Math.max(0, Math.round(seconds(data.startedAt, doneAt) / 86400))
      : null,
  };
}

/** Quando o último quiz de módulo foi feito (conclusão de curso sem prova). */
function lastQuizAt(data: TrainingProgressData): string | null {
  const dates = Object.values(data.modules)
    .map((m) => m.quizPassedAt)
    .filter((d): d is string => !!d)
    .sort();
  return dates.at(-1) ?? null;
}

/** O que o player recebe ao abrir (para não dar mais tentativas noutro navegador). */
export function trainingPlayerState(data: TrainingProgressData | null) {
  return {
    final: {
      attempts: (data?.finalAttempts ?? []).map((a) => ({
        n: a.n,
        score: a.score,
        correct: a.correct,
        total: a.total,
      })),
      max: TRAINING_FINAL_ATTEMPTS,
    },
    modules: Object.fromEntries(
      Object.entries(data?.modules ?? {}).map(([id, m]) => [
        id,
        { quizBest: m.quizBest, practices: m.practices },
      ]),
    ),
  };
}

/** Tempo em "1 h 05 min" ou "12 min". */
export function formatTrainingTime(totalSeconds: number): string {
  const min = Math.round(totalSeconds / 60);
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  return `${h} h ${String(min % 60).padStart(2, "0")} min`;
}

export type { TrainingCourseId };
