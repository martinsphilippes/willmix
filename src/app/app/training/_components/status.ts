import type { Tone } from "@/components/ui";
import type { TrainingStatus } from "@/lib/training-progress";

/** Cor do selo de situação do curso (página e painel). */
export const TRAINING_STATUS_TONE: Record<TrainingStatus, Tone> = {
  not_started: "neutral",
  in_progress: "info",
  passed: "success",
  failed: "danger",
};
