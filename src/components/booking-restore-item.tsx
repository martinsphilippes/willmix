"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { restoreBookingItemsAction } from "@/app/app/actions/booking-lots";

/**
 * "Voltar para a seleção" (dono, 08/12/2026; docs/BOOKING.md, seção de mesmo
 * nome): o item recusado (na tela do book ou por não ter sido o escolhido na
 * comparação) deixa de ser recusado e volta para a aba Itens da Seleção,
 * para entrar em outra escolha. Pergunta antes; o erro aparece ao lado.
 */
export function RestoreBookingItemButton({
  itemId,
  lotId = null,
  labels,
}: {
  itemId: string;
  lotId?: string | null;
  labels: { action: string; pending: string; ask: string; offline: string };
}) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      <button
        type="button"
        disabled={busy}
        onClick={() => {
          if (!window.confirm(labels.ask)) return;
          setError(null);
          start(async () => {
            try {
              const result = await restoreBookingItemsAction(lotId, [itemId]);
              if (!result.ok) return setError(result.message);
              router.refresh();
            } catch {
              setError(labels.offline);
            }
          });
        }}
        className="rounded-md border border-zinc-300 bg-white px-2 py-0.5 text-xs font-semibold whitespace-nowrap text-zinc-700 shadow-sm transition hover:bg-zinc-50 disabled:opacity-50"
        aria-busy={busy}
        data-booking-restore={itemId}
      >
        {busy ? labels.pending : labels.action}
      </button>
      {error ? (
        <span className="text-xs text-red-700" role="alert">
          {error}
        </span>
      ) : null}
    </span>
  );
}
