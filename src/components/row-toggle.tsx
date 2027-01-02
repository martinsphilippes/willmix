"use client";

import { useActionState, useOptimistic } from "react";
import { cx } from "./ui";
import {
  FORM_ACTION_INITIAL,
  type FormActionState,
} from "@/lib/form-action-state";

/**
 * Toggle na célula de uma lista (dono, 22/12/2026): grava no clique, sem sair
 * da tela. Recusado, volta ao que era e diz o motivo embaixo. A ação recebe os
 * campos de `fields` e `on` ("1" ou "0").
 */
export function RowToggle({
  action,
  fields,
  on,
  label,
  errors,
  fallbackError,
  ...rest
}: {
  action: (prev: FormActionState, form: FormData) => Promise<FormActionState>;
  fields: Record<string, string>;
  on: boolean;
  /** Nome para o leitor de tela (coluna e item). */
  label: string;
  errors: Record<string, string>;
  fallbackError: string;
} & { [key: `data-${string}`]: string | undefined }) {
  const [shown, setShown] = useOptimistic(on);
  const [state, submit, pending] = useActionState(
    async (prev: FormActionState, form: FormData) => {
      setShown(form.get("on") === "1");
      return action(prev, form);
    },
    FORM_ACTION_INITIAL,
  );
  return (
    <form action={submit}>
      {Object.entries(fields).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <input type="hidden" name="on" value={shown ? "0" : "1"} />
      <button
        type="submit"
        role="switch"
        aria-checked={shown}
        aria-label={label}
        aria-busy={pending || undefined}
        disabled={pending}
        className="inline-flex rounded-full p-1 focus-visible:outline-2 focus-visible:outline-brand-600"
        {...rest}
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
