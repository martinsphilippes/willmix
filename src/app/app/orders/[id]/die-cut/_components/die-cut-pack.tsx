"use client";

import { useActionState, useId, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import type { DieCutPackState } from "@/app/app/actions/die-cut-step";
import { SubmitButton } from "@/components/submit-button";
import { Button, Field, Input } from "@/components/ui";

type PackAction = (
  prev: DieCutPackState,
  form: FormData,
) => Promise<DieCutPackState>;

type PackField = "heightCm" | "widthCm" | "lengthCm";

export interface DieCutPackLabels {
  hint: string;
  heightCm: string;
  widthCm: string;
  lengthCm: string;
  submit: string;
  edit: string;
  cancel: string;
}

const NO_ERROR: DieCutPackState = { error: null, message: null, field: null };
const FIELDS: PackField[] = ["heightCm", "widthCm", "lengthCm"];

/*
 * Medidas da embalagem individual de um produto no quadro Die Cut (dono,
 * 15/12/2026: saíram do Cadastrar produto). O mesmo jeito do pedido mínimo e
 * do prazo: informado, mostra o resumo com "Editar" enquanto a etapa deixa
 * corrigir; sem informar, o formulário já vem aberto. A página remonta o
 * bloco quando o registro salvo muda (`key`).
 */
export function DieCutPack({
  action,
  orderId,
  itemId,
  confirmed,
  canEdit,
  summary,
  initial,
  labels,
}: {
  action: PackAction;
  orderId: string;
  itemId: string;
  confirmed: boolean;
  canEdit: boolean;
  summary: ReactNode;
  initial: Record<PackField, string>;
  labels: DieCutPackLabels;
}) {
  const [editing, setEditing] = useState(!confirmed);
  if (canEdit && editing)
    return (
      <PackForm
        action={action}
        orderId={orderId}
        itemId={itemId}
        initial={initial}
        labels={labels}
        onCancel={
          confirmed ? () => flushSync(() => setEditing(false)) : undefined
        }
      />
    );
  if (!confirmed) return null;
  return (
    <div
      className="flex flex-wrap items-center gap-x-3 gap-y-1"
      data-die-cut-pack-summary
    >
      {summary}
      {canEdit ? (
        <Button
          type="button"
          variant="secondary"
          className="px-2.5 py-1 text-xs"
          onClick={() => setEditing(true)}
          data-die-cut-pack-edit
        >
          {labels.edit}
        </Button>
      ) : null}
    </div>
  );
}

function PackForm({
  action,
  orderId,
  itemId,
  initial,
  labels,
  onCancel,
}: {
  action: PackAction;
  orderId: string;
  itemId: string;
  initial: Record<PackField, string>;
  labels: DieCutPackLabels;
  onCancel?: () => void;
}) {
  const [state, dispatch, pending] = useActionState(action, NO_ERROR);
  const [values, setValues] = useState(initial);
  const errorId = useId();
  return (
    <form action={dispatch} className="space-y-2" data-die-cut-pack>
      <input type="hidden" name="orderId" value={orderId} />
      <input type="hidden" name="itemId" value={itemId} />
      <p className="text-xs text-zinc-600">{labels.hint}</p>
      <div className="flex flex-wrap items-end gap-2">
        {FIELDS.map((name) => (
          <Field key={name} label={labels[name]}>
            <Input
              name={name}
              inputMode="decimal"
              required
              value={values[name]}
              onChange={(event) =>
                setValues((v) => ({ ...v, [name]: event.target.value }))
              }
              aria-invalid={
                state.error && (state.field === name || !state.field)
                  ? true
                  : undefined
              }
              aria-describedby={state.error ? errorId : undefined}
              className="w-28 aria-[invalid=true]:border-red-500 aria-[invalid=true]:focus:ring-red-100"
            />
          </Field>
        ))}
        <SubmitButton pendingText="...">{labels.submit}</SubmitButton>
        {onCancel ? (
          <Button
            type="button"
            variant="secondary"
            disabled={pending}
            onClick={onCancel}
          >
            {labels.cancel}
          </Button>
        ) : null}
      </div>
      {state.error ? (
        <p
          id={errorId}
          role="alert"
          className="text-xs font-medium text-red-700"
          data-die-cut-pack-error={state.error}
        >
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
