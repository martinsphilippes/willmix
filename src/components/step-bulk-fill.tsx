"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { bulkFillStepAction } from "@/app/app/actions/step-bulk-fill";
import type { BulkFillKind } from "@/lib/step-bulk-fill";
import { FileAutoInput } from "./file-auto-input";
import { PhotoInput } from "./photo-input";
import { QuickDialog } from "./quick-dialog";
import { SubmitButton } from "./submit-button";
import { Input } from "./ui";

/*
 * Preenchimento em massa da tabela de produtos do passo (dono, 17/12/2026,
 * passo Embalagem; docs/FLOW_MENU.md, "Preenchimento em massa"): uma caixa
 * de marcar em cada linha e, no alto de cada coluna que quem vê tem a fazer,
 * o botão "Preencher", que abre a caixa com o número ou a foto. O envio
 * leva os produtos marcados que ainda têm a coluna a fazer (os já feitos
 * ficam como estão).
 */

interface Selection {
  selected: ReadonlySet<string>;
  set: (ids: readonly string[], on: boolean) => void;
}

const SelectionContext = createContext<Selection | null>(null);

const fill = (template: string, n: number) =>
  template.replaceAll("{n}", String(n));

const BOX =
  "h-4 w-4 cursor-pointer rounded border-zinc-300 text-brand-600 accent-brand-600 focus-visible:outline-2 focus-visible:outline-brand-600";

/** Guarda os produtos marcados da tabela. */
export function BulkFillScope({ children }: { children: ReactNode }) {
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const value = useMemo<Selection>(
    () => ({
      selected,
      set: (ids, on) =>
        setSelected((prev) => {
          const next = new Set(prev);
          for (const id of ids) {
            if (on) next.add(id);
            else next.delete(id);
          }
          return next;
        }),
    }),
    [selected],
  );
  return (
    <SelectionContext.Provider value={value}>
      {children}
    </SelectionContext.Provider>
  );
}

export function useBulkSelection(): Selection {
  const s = useContext(SelectionContext);
  if (!s) throw new Error("BulkFillScope missing");
  return s;
}

/** Marca ou desmarca todas as linhas (no cabeçalho da coluna das caixas). */
export function BulkSelectAll({
  ids,
  label,
}: {
  ids: readonly string[];
  label: string;
}) {
  const { selected, set } = useBulkSelection();
  const marked = ids.filter((id) => selected.has(id)).length;
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (ref.current)
      ref.current.indeterminate = marked > 0 && marked < ids.length;
  }, [marked, ids.length]);
  return (
    <input
      ref={ref}
      type="checkbox"
      className={BOX}
      aria-label={label}
      title={label}
      checked={ids.length > 0 && marked === ids.length}
      onChange={(e) => set(ids, e.currentTarget.checked)}
      data-bulk-select-all
    />
  );
}

/** A caixa de marcar de uma linha. */
export function BulkSelectRow({ id, label }: { id: string; label: string }) {
  const { selected, set } = useBulkSelection();
  return (
    <input
      type="checkbox"
      className={BOX}
      aria-label={label}
      checked={selected.has(id)}
      onChange={(e) => set([id], e.currentTarget.checked)}
      data-bulk-select={id}
    />
  );
}

/** Quantos produtos estão marcados, com o "Desmarcar todos". */
export function BulkSelectionBar({
  labels,
}: {
  labels: { selected: string; clear: string; hint: string };
}) {
  const { selected, set } = useBulkSelection();
  const n = selected.size;
  return (
    <p
      className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-600"
      data-bulk-selection={n}
    >
      {n ? (
        <>
          <span className="font-semibold text-zinc-900">
            {fill(labels.selected, n)}
          </span>
          <button
            type="button"
            className="font-medium text-brand-700 hover:underline"
            onClick={() => set([...selected], false)}
            data-bulk-clear
          >
            {labels.clear}
          </button>
        </>
      ) : (
        <span>{labels.hint}</span>
      )}
    </p>
  );
}

export interface BulkFillLabels {
  button: string;
  buttonHint: string;
  /** Com {n}. */
  title: string;
  close: string;
  /** Com {n}. */
  applies: string;
  /** Com {n}: marcados que já têm a coluna feita (ou não são de quem vê). */
  skipped: string;
  none: string;
  /** Com {n}. */
  apply: string;
  sending: string;
  number: string;
  photo: string;
  file: string;
  uploading: string;
  failed: string;
  fileUploading: string;
  fileTooBig: string;
  fileServerOnly: string;
  fileFailed: string;
}

/**
 * O botão no alto da coluna e a caixa: o número (pedido mínimo, prazo) ou o
 * arquivo (foto em alta; faca em foto ou arquivo), para os marcados que têm
 * a coluna a fazer.
 */
export function BulkFillButton({
  stepId,
  orderId,
  returnTo,
  lane,
  laneLabel,
  kind,
  fillable,
  labels,
}: {
  stepId: string;
  orderId: string;
  /** A tela do passo (o quadro Die Cut volta sozinho para ele). */
  returnTo: string | null;
  lane: string;
  laneLabel: string;
  kind: BulkFillKind;
  /** Os produtos com a coluna a fazer por quem vê. */
  fillable: readonly string[];
  labels: BulkFillLabels;
}) {
  const { selected } = useBulkSelection();
  const ids = fillable.filter((id) => selected.has(id));
  const others = selected.size - ids.length;
  const hidden = (
    <>
      <input type="hidden" name="stepId" value={stepId} />
      <input type="hidden" name="orderId" value={orderId} />
      <input type="hidden" name="lane" value={lane} />
      {returnTo ? (
        <input type="hidden" name="returnTo" value={returnTo} />
      ) : null}
      {ids.map((id) => (
        <input key={id} type="hidden" name="itemId" value={id} />
      ))}
    </>
  );
  return (
    <QuickDialog
      label={labels.button}
      hint={labels.buttonHint}
      title={`${laneLabel} · ${fill(labels.title, ids.length)}`}
      closeLabel={labels.close}
      disabled={!ids.length}
      className="mt-1 px-2! py-0.5! font-medium"
      data-bulk-fill={lane}
    >
      {/* A caixa fica dentro do cabeçalho da coluna: sem herdar o
          "não quebrar linha" nem o negrito dele. */}
      <div
        className="space-y-3 text-left text-sm font-normal tracking-normal whitespace-normal normal-case"
        data-bulk-fill-dialog={lane}
      >
        <p className="text-zinc-700">{fill(labels.applies, ids.length)}</p>
        {others > 0 ? (
          <p className="text-xs text-zinc-500" data-bulk-fill-skipped={others}>
            {fill(labels.skipped, others)}
          </p>
        ) : null}
        {!ids.length ? (
          <p className="text-xs text-amber-700">{labels.none}</p>
        ) : kind === "date" ? (
          <form
            action={bulkFillStepAction}
            className="flex flex-wrap items-end gap-2"
          >
            {hidden}
            <label className="text-xs font-medium text-zinc-700">
              {labels.number}
              <Input
                name="value"
                type="date"
                required
                className="mt-1 w-44"
                data-bulk-fill-value
              />
            </label>
            <SubmitButton pendingText={labels.sending} data-bulk-fill-apply>
              {fill(labels.apply, ids.length)}
            </SubmitButton>
          </form>
        ) : kind === "number" ? (
          <form
            action={bulkFillStepAction}
            className="flex flex-wrap items-end gap-2"
          >
            {hidden}
            <label className="text-xs font-medium text-zinc-700">
              {labels.number}
              <Input
                name="value"
                type="number"
                inputMode="numeric"
                min={1}
                step={1}
                required
                className="mt-1 w-36"
                data-bulk-fill-value
              />
            </label>
            <SubmitButton pendingText={labels.sending} data-bulk-fill-apply>
              {fill(labels.apply, ids.length)}
            </SubmitButton>
          </form>
        ) : kind === "video" ? (
          <form action={bulkFillStepAction}>
            {hidden}
            <FileAutoInput
              name="file"
              accept="video/*"
              label={labels.file}
              pendingLabel={labels.sending}
              uploadingLabel={labels.fileUploading}
              tooBigLabel={labels.fileTooBig}
              serverOnlyLabel={labels.fileServerOnly}
              failedLabel={labels.fileFailed}
            />
          </form>
        ) : (
          <div className="flex flex-wrap items-start gap-2">
            <form action={bulkFillStepAction}>
              {hidden}
              <PhotoInput
                name="file"
                multiple={false}
                capture={false}
                maxDimension={kind === "file" ? 2400 : 1600}
                quality={kind === "file" ? 0.88 : 0.82}
                autoSubmit
                compact
                direct
                label={labels.photo}
                pendingLabel={labels.sending}
                uploadingLabel={labels.uploading}
                failedLabel={labels.failed}
              />
            </form>
            {kind === "file" ? (
              <form action={bulkFillStepAction}>
                {hidden}
                <FileAutoInput
                  name="file"
                  label={labels.file}
                  pendingLabel={labels.sending}
                  uploadingLabel={labels.fileUploading}
                  tooBigLabel={labels.fileTooBig}
                  serverOnlyLabel={labels.fileServerOnly}
                  failedLabel={labels.fileFailed}
                />
              </form>
            ) : null}
          </div>
        )}
      </div>
    </QuickDialog>
  );
}

/**
 * O campo de data na própria linha (dono, 18/12/2026, passo Amostra: "nesta
 * mesma tabela já deve ter um campo onde o fornecedor vai colocar a data da
 * Retirada das amostras"): grava a data só daquele produto, pelo mesmo envio
 * do preenchimento em massa. Com a data já informada, o campo vem com ela e
 * o envio a altera.
 */
export function LaneDateField({
  stepId,
  orderId,
  returnTo,
  lane,
  itemId,
  value,
  labels,
}: {
  stepId: string;
  orderId: string;
  returnTo: string | null;
  lane: string;
  itemId: string;
  /** A data já gravada (AAAA-MM-DD), se houver. */
  value: string | null;
  labels: { field: string; save: string; sending: string };
}) {
  return (
    <form
      action={bulkFillStepAction}
      className="mt-1 flex items-center gap-1"
      data-lane-date={`${lane}:${itemId}`}
    >
      <input type="hidden" name="stepId" value={stepId} />
      <input type="hidden" name="orderId" value={orderId} />
      <input type="hidden" name="lane" value={lane} />
      <input type="hidden" name="itemId" value={itemId} />
      {returnTo ? (
        <input type="hidden" name="returnTo" value={returnTo} />
      ) : null}
      <Input
        name="value"
        type="date"
        required
        defaultValue={value ?? undefined}
        aria-label={labels.field}
        title={labels.field}
        className="w-40 px-2! py-1! text-xs"
        data-lane-date-value
      />
      <SubmitButton
        pendingText={labels.sending}
        className="px-2! py-1! text-xs"
        data-lane-date-save
      >
        {labels.save}
      </SubmitButton>
    </form>
  );
}
