"use client";

import { useActionState, useOptimistic } from "react";
import { cx } from "@/components/ui";
import { FORM_ACTION_INITIAL } from "@/lib/form-action-state";
import type { ConditionToggle as Column } from "@/lib/services/customer-payment";
import { togglePaymentConditionStateAction } from "../../actions/customer-payment";

/**
 * Toggle da célula "Ativa" ou "Venda TS" (dono, 22/12/2026): grava no clique,
 * sem sair da lista. Recusado, volta ao que era e diz o motivo embaixo.
 */
export function ConditionToggle({
  id,
  column,
  on,
  label,
  errors,
  fallbackError,
}: {
  id: string;
  column: Column;
  on: boolean;
  /** Nome para o leitor de tela (coluna e condição). */
  label: string;
  errors: Record<string, string>;
  fallbackError: string;
}) {
  const [shown, setShown] = useOptimistic(on);
  const [state, action, pending] = useActionState(
    async (prev: typeof FORM_ACTION_INITIAL, form: FormData) => {
      setShown(form.get("on") === "1");
      return togglePaymentConditionStateAction(prev, form);
    },
    FORM_ACTION_INITIAL,
  );
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="column" value={column} />
      <input type="hidden" name="on" value={shown ? "0" : "1"} />
      <button
        type="submit"
        role="switch"
        aria-checked={shown}
        aria-label={label}
        aria-busy={pending || undefined}
        disabled={pending}
        className="inline-flex rounded-full p-1 focus-visible:outline-2 focus-visible:outline-brand-600"
        data-condition-toggle={column}
      >
        <span
          aria-hidden
          className={cx(
            "relative inline-flex h-5 w-9 shrink-0 rounded-full transition",
            shown ? "bg-brand-600" : "bg-zinc-300",
          )}
        >
          <span
            className={cx(
              "absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all",
              shown ? "left-[18px]" : "left-0.5",
            )}
          />
        </span>
      </button>
      {state.error && !pending ? (
        <p
          role="alert"
          className="max-w-44 whitespace-normal text-xs text-red-700"
        >
          {errors[state.error] ?? fallbackError}
        </p>
      ) : null}
    </form>
  );
}
