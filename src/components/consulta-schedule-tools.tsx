"use client";

import { editConsultaScheduleAction } from "@/app/app/actions/supplier-requests";
import { SubmitButton } from "./submit-button";
import { cx } from "./ui";

/*
 * Auxiliares para formar os containers (dono, 10/12/2026;
 * docs/SUPPLIER_REQUESTS.md, "Gestão da consulta e ajuste dos containers"):
 * "Data da 1ª programação" e "Intervalo entre programações" de todos os
 * itens da consulta de uma vez, no modal "Containers e programações" da
 * Consulta e na aba "Com Solicitação Aberta" da Seleção de itens. As
 * quantidades não mudam; cada item mudado volta para o fornecedor responder.
 */

export interface ConsultaScheduleLabels {
  firstDate: string;
  interval: string;
  /** "dias" */
  days: string;
  apply: string;
  applying: string;
  hint: string;
}

export function ConsultaScheduleTools({
  anchorId,
  back,
  firstDate,
  intervalDays,
  labels,
  className,
}: {
  /** Um item da consulta (a ação acha os outros pelo lote). */
  anchorId: string;
  /** Para onde voltar (a Seleção); sem ele, a Consulta. */
  back?: string;
  /** Valores de partida: a 1ª data e o intervalo mais comuns da consulta. */
  firstDate: string | null;
  intervalDays: number | null;
  labels: ConsultaScheduleLabels;
  className?: string;
}) {
  const field =
    "rounded-md border border-zinc-300 px-2 py-1 text-sm tabular-nums";
  return (
    <div
      className={cx(
        "flex flex-wrap items-end gap-x-6 gap-y-3 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2.5",
        className,
      )}
      data-consulta-schedule-tools
    >
      <form
        action={editConsultaScheduleAction}
        className="flex items-end gap-2"
        data-consulta-schedule-first
      >
        <input type="hidden" name="id" value={anchorId} />
        {back ? <input type="hidden" name="back" value={back} /> : null}
        <label className="text-xs font-medium text-zinc-700">
          <span className="mb-1 block">{labels.firstDate}</span>
          <input
            type="date"
            name="firstDate"
            required
            defaultValue={firstDate ?? ""}
            className={field}
          />
        </label>
        <SubmitButton pendingText={labels.applying} variant="secondary">
          {labels.apply}
        </SubmitButton>
      </form>
      <form
        action={editConsultaScheduleAction}
        className="flex items-end gap-2"
        data-consulta-schedule-interval
      >
        <input type="hidden" name="id" value={anchorId} />
        {back ? <input type="hidden" name="back" value={back} /> : null}
        <label className="text-xs font-medium text-zinc-700">
          <span className="mb-1 block">{labels.interval}</span>
          <span className="flex items-center gap-1.5">
            <input
              type="number"
              name="intervalDays"
              required
              min={0}
              max={365}
              step={1}
              defaultValue={intervalDays ?? ""}
              className={cx(field, "w-20 text-right")}
            />
            <span className="text-zinc-500">{labels.days}</span>
          </span>
        </label>
        <SubmitButton pendingText={labels.applying} variant="secondary">
          {labels.apply}
        </SubmitButton>
      </form>
      <p className="basis-full text-xs text-zinc-500">{labels.hint}</p>
    </div>
  );
}
