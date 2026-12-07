"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { SubmitButton } from "@/components/submit-button";
import { startBookingBatchAction } from "../../../actions/booking-batch";

/*
 * A carga roda no servidor (docs/BOOKING.md, "Importar vários books"):
 * "Começar a carga" só liga; o agendador importa um book atrás do outro,
 * com a tela aberta ou não. Aberta, a tela se atualiza sozinha.
 */
export function BatchRunner({
  batchId,
  running,
  canStart,
  labels,
}: {
  batchId: string;
  /** A carga está em andamento no servidor. */
  running: boolean;
  /** Plano pronto, ainda sem começar. */
  canStart: boolean;
  labels: {
    start: string;
    starting: string;
    running: string;
    note: string;
  };
}) {
  const router = useRouter();
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => router.refresh(), 8_000);
    return () => clearInterval(timer);
  }, [running, router]);

  if (!canStart && !running) return null;
  return (
    <div className="space-y-2" data-batch-runner>
      {running ? (
        <div className="flex items-center gap-3 text-sm text-zinc-800">
          <span
            className="h-4 w-4 animate-spin rounded-full border-2 border-brand-600 border-t-transparent"
            aria-hidden
          />
          <span data-batch-running>{labels.running}</span>
        </div>
      ) : (
        <form action={startBookingBatchAction}>
          <input type="hidden" name="batchId" value={batchId} />
          <SubmitButton pendingText={labels.starting} data-batch-start>
            {labels.start}
          </SubmitButton>
        </form>
      )}
      <p className="text-xs text-zinc-600">{labels.note}</p>
    </div>
  );
}
