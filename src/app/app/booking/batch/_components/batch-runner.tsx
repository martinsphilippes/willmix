"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui";
import { runBookingBatchStepAction } from "../../../actions/booking-batch";

/*
 * Roda a carga um book por vez (docs/BOOKING.md, "Importar vários books"):
 * cada chamada importa um book no servidor e a tela atualiza a tabela. Com
 * `autoStart` (carga em andamento ou "Tentar de novo"), começa sozinha.
 */
export function BatchRunner({
  batchId,
  autoStart,
  labels,
  canStart,
}: {
  batchId: string;
  autoStart: boolean;
  canStart: boolean;
  labels: {
    start: string;
    resume: string;
    pause: string;
    progress: string;
    note: string;
    failed: string;
  };
}) {
  const router = useRouter();
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState<{
    done: number;
    total: number;
  } | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const stop = useRef(false);
  const started = useRef(false);

  async function loop() {
    stop.current = false;
    setRunning(true);
    setFailed(null);
    try {
      for (;;) {
        if (stop.current) break;
        let result;
        try {
          result = await runBookingBatchStepAction(batchId);
        } catch {
          setFailed(labels.failed);
          break;
        }
        router.refresh();
        if (!result.ok) {
          setFailed(`${labels.failed} (${result.error ?? "unexpected"})`);
          break;
        }
        setProgress({ done: result.done, total: result.total });
        if (!result.more) break;
      }
    } finally {
      setRunning(false);
      router.refresh();
    }
  }

  useEffect(() => {
    if (autoStart && !started.current) {
      started.current = true;
      void loop();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStart]);

  if (!canStart && !running) return null;
  return (
    <div className="space-y-2" data-batch-runner>
      <div className="flex flex-wrap items-center gap-3">
        {running ? (
          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              stop.current = true;
            }}
            data-batch-pause
          >
            {labels.pause}
          </Button>
        ) : (
          <Button type="button" onClick={() => void loop()} data-batch-start>
            {autoStart || progress ? labels.resume : labels.start}
          </Button>
        )}
        {progress ? (
          <span className="text-sm text-zinc-700" data-batch-progress>
            {labels.progress
              .replace("{done}", String(progress.done))
              .replace("{total}", String(progress.total))}
          </span>
        ) : null}
        {running ? (
          <span
            className="h-4 w-4 animate-spin rounded-full border-2 border-brand-600 border-t-transparent"
            aria-hidden
          />
        ) : null}
      </div>
      <p className="text-xs text-zinc-600">{labels.note}</p>
      {failed ? (
        <p className="text-sm text-red-700" role="alert">
          {failed}
        </p>
      ) : null}
    </div>
  );
}
