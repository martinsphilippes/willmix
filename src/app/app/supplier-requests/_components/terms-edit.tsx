"use client";

import { useState } from "react";
import { inputClass } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import {
  RequestScheduleFields,
  type ScheduleLabels,
} from "@/components/request-schedule";
import { editRequestTermsAction } from "@/app/app/actions/supplier-requests";
import { MAX_PURCHASE_ROUNDS } from "@/lib/purchase-rounds";
import type { RequestSchedule } from "@/lib/workflow/request-schedule";

/*
 * "Mudar programação e preço" no item da Consulta (dono, 08/12/2026;
 * docs/SUPPLIER_REQUESTS.md, "Mudar programação e preço na Consulta"): o
 * quadro recolhido abaixo do resumo do item, só para a Wellmix, até o produto
 * entrar no pedido. O preço (na unidade da cotação: peça ou embalagem) só
 * com "Ver preço de compra". Com a resposta do fornecedor já dada, o aviso diz
 * que o item volta para ele responder.
 */
export interface TermsEditLabels {
  title: string;
  hint: string;
  again: string;
  price: string;
  priceHint: string;
  quantity: string;
  save: string;
  saving: string;
}

export function RequestTermsEdit({
  id,
  price,
  currency,
  quantity,
  schedule,
  unit,
  carton,
  seesPrice,
  answered,
  labels,
  scheduleLabels,
}: {
  id: string;
  price: number | null;
  currency: string | null;
  quantity: number;
  schedule: RequestSchedule | null;
  /** "pcs" ou "embalagens": a unidade da quantidade e das entregas. */
  unit: string;
  /** Unidades por caixa master (as entregas em caixas inteiras). */
  carton: number | null;
  seesPrice: boolean;
  /** O fornecedor já respondeu (ou foi aprovado): volta para ele. */
  answered: boolean;
  labels: TermsEditLabels;
  scheduleLabels: ScheduleLabels;
}) {
  const [total, setTotal] = useState(String(quantity));
  const [scheduled, setScheduled] = useState(!!schedule?.items.length);
  return (
    <details
      className="mt-3 rounded-lg border border-zinc-200 bg-white"
      data-request-terms-edit
    >
      <summary className="cursor-pointer select-none px-3 py-2 text-sm font-semibold text-brand-800">
        {labels.title}
      </summary>
      <form action={editRequestTermsAction} className="space-y-3 px-3 pb-3">
        <input type="hidden" name="id" value={id} />
        <p className="text-xs text-zinc-600">{labels.hint}</p>
        {answered ? (
          <p
            className="rounded-md bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-900"
            data-request-terms-again
          >
            {labels.again}
          </p>
        ) : null}
        <div className="flex flex-wrap items-end gap-3">
          {seesPrice ? (
            <label className="block text-xs font-medium text-zinc-700">
              {labels.price}
              {currency ? ` (${currency})` : ""}
              <input
                name="price"
                type="text"
                inputMode="decimal"
                defaultValue={
                  price === null ? "" : String(price).replace(".", ",")
                }
                title={labels.priceHint}
                className={`${inputClass} mt-1 w-32 text-right tabular-nums`}
                data-request-terms-price
              />
            </label>
          ) : null}
          <label className="block text-xs font-medium text-zinc-700">
            {labels.quantity}
            <input
              name={scheduled ? undefined : "quantity"}
              type="text"
              inputMode="numeric"
              value={total}
              readOnly={scheduled}
              onChange={(e) => setTotal(e.target.value)}
              className={`${inputClass} mt-1 w-36 text-right tabular-nums ${scheduled ? "bg-zinc-50 text-zinc-500" : ""}`}
              data-request-terms-quantity
            />
          </label>
        </div>
        <RequestScheduleFields
          prefix=""
          total={total}
          unit={unit}
          onTotalChange={setTotal}
          onToggle={setScheduled}
          labels={scheduleLabels}
          max={MAX_PURCHASE_ROUNDS}
          initial={schedule}
          carton={carton}
        />
        <div className="flex justify-end">
          <SubmitButton pendingText={labels.saving} data-request-terms-save>
            {labels.save}
          </SubmitButton>
        </div>
      </form>
    </details>
  );
}
