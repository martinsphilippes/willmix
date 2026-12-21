"use client";

import { useState } from "react";
import {
  sheetValueProblem,
  type InspectionField,
  type SheetValueProblem,
} from "@/lib/inspection-sheet";
import { QuickDialog } from "./quick-dialog";
import { useBulkSelection } from "./step-bulk-fill";
import { Button, Input } from "./ui";

/*
 * Preenchimento em massa da tabela da Inspeção (dono, 21/12/2026: "a
 * capacidade de selecionar vários e preencher de forma massiva, como
 * acontece na tela de Embalagem"): a mesma caixa de marcar de cada linha
 * (`BulkSelectRow`) e, no alto de cada coluna de dado, o "Preencher", que
 * escreve o valor uma vez em todos os produtos marcados que têm o campo
 * aberto. O valor é conferido antes (a mesma regra do servidor) e cada campo
 * passa pela validação e pelo alerta dos 5% como se fosse digitado; nada é
 * gravado até o "Salvar" ou o "Enviar" da tabela.
 */

const fill = (template: string, n: number) =>
  template.replaceAll("{n}", String(n));

export interface InspectionBulkLabels {
  button: string;
  buttonHint: string;
  /** Com {n}. */
  title: string;
  close: string;
  /** Com {n}. */
  applies: string;
  /** Com {n}: marcados sem o campo aberto. */
  skipped: string;
  none: string;
  value: string;
  /** Com {n}. */
  apply: string;
}

export function InspectionBulkFillButton({
  field,
  fieldLabel,
  fillable,
  labels,
  messages,
}: {
  field: InspectionField;
  fieldLabel: string;
  /** Os itens com o campo aberto para quem vê. */
  fillable: readonly string[];
  labels: InspectionBulkLabels;
  messages: Record<SheetValueProblem, string>;
}) {
  const { selected } = useBulkSelection();
  const ids = fillable.filter((id) => selected.has(id));
  const others = selected.size - ids.length;
  const [value, setValue] = useState("");
  const [problem, setProblem] = useState<SheetValueProblem | null>(null);
  return (
    <QuickDialog
      label={labels.button}
      hint={labels.buttonHint}
      title={`${fieldLabel} · ${fill(labels.title, ids.length)}`}
      closeLabel={labels.close}
      disabled={!ids.length}
      className="mt-1 px-2! py-0.5! font-medium"
      data-inspection-bulk={field}
    >
      <div
        className="space-y-3 text-left text-sm font-normal tracking-normal whitespace-normal normal-case"
        data-inspection-bulk-dialog={field}
      >
        <p className="text-zinc-700">{fill(labels.applies, ids.length)}</p>
        {others > 0 ? (
          <p className="text-xs text-zinc-500">
            {fill(labels.skipped, others)}
          </p>
        ) : null}
        {!ids.length ? (
          <p className="text-xs text-amber-700">{labels.none}</p>
        ) : (
          <div className="flex flex-wrap items-start gap-2">
            <label className="text-xs font-medium text-zinc-700">
              {labels.value}
              <Input
                value={value}
                inputMode="decimal"
                maxLength={20}
                onChange={(e) => {
                  setValue(e.currentTarget.value);
                  if (problem)
                    setProblem(sheetValueProblem(field, e.currentTarget.value));
                }}
                aria-invalid={problem ? "true" : "false"}
                className={`mt-1 w-40 ${problem ? "border-red-500 bg-red-50" : ""}`}
                data-inspection-bulk-value
              />
              {problem ? (
                <span
                  className="mt-1 block max-w-56 text-xs font-medium text-red-700"
                  data-inspection-bulk-error
                >
                  {messages[problem]}
                </span>
              ) : null}
            </label>
            <Button
              type="button"
              className="mt-5"
              disabled={!value.trim()}
              onClick={(e) => {
                const wrong = sheetValueProblem(field, value);
                setProblem(wrong);
                if (wrong) return;
                for (const id of ids) {
                  const input = document.querySelector<HTMLInputElement>(
                    `input[name="${field}_${id}"]`,
                  );
                  if (!input || input.disabled) continue;
                  input.value = value.trim();
                  input.dispatchEvent(new Event("input", { bubbles: true }));
                  input.dispatchEvent(new Event("change", { bubbles: true }));
                }
                setValue("");
                e.currentTarget.closest("dialog")?.close();
              }}
              data-inspection-bulk-apply
            >
              {fill(labels.apply, ids.length)}
            </Button>
          </div>
        )}
      </div>
    </QuickDialog>
  );
}
