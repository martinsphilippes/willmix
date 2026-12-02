/*
 * Passos de um job em fila (dono, 02/12/2026): cada passo roda isolado. O
 * que falha fica registrado e os seguintes rodam do mesmo jeito. Antes, um
 * erro num dos primeiros passos do job de lembretes derrubava a
 * sincronização com o Sankhya, os pedidos filhos e os boletos, que vinham
 * depois.
 */

export interface JobStep {
  /** Nome do passo no JSON da resposta. */
  name: string;
  run: () => Promise<unknown> | unknown;
}

export interface JobReport {
  /** O que cada passo devolveu; nulo no que falhou. */
  results: Record<string, unknown>;
  /** Os passos que falharam, com o erro. */
  failed: Array<{ step: string; error: string }>;
  /** Quanto cada passo levou, em milissegundos. */
  ms: Record<string, number>;
}

const errorText = (error: unknown) =>
  (error instanceof Error ? error.message : String(error)).slice(0, 500);

/** Roda os passos em ordem; um erro fica no relatório e não para a fila. */
export async function runJobSteps(
  job: string,
  steps: readonly JobStep[],
): Promise<JobReport> {
  const report: JobReport = { results: {}, failed: [], ms: {} };
  for (const step of steps) {
    const started = Date.now();
    try {
      report.results[step.name] = (await step.run()) ?? null;
    } catch (error) {
      console.error(`[${job}] ${step.name}`, error);
      report.results[step.name] = null;
      report.failed.push({ step: step.name, error: errorText(error) });
    }
    report.ms[step.name] = Date.now() - started;
  }
  return report;
}
