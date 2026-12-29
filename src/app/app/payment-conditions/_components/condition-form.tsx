"use client";

import { ActionForm } from "@/components/action-form";
import { QuickDialog } from "@/components/quick-dialog";
import { SubmitButton } from "@/components/submit-button";
import { PencilIcon } from "@/components/table-parts";
import { Field, Input, Select } from "@/components/ui";
import { PAYMENT_PLAN_EVENTS } from "@/lib/customer-payment";
import type { PaymentCondition } from "@/lib/db/schema";
import { savePaymentConditionTermsStateAction } from "../../actions/customer-payment";
import type { ConditionFormLabels } from "./condition-form-labels";

/** Linhas de parcela no formulário (as vazias não contam). */
const ROWS = 6;

export interface ConditionFormProps {
  condition: PaymentCondition;
  /** Logins ativos da Wellmix (quem pode responder a alçada). */
  staff: Array<{ id: string; name: string }>;
  labels: ConditionFormLabels;
}

/**
 * A parte do portal de uma condição de pagamento (docs/CUSTOMER_PAYMENT.md,
 * seção 9): um formulário só, na página da condição e na caixa do lápis da
 * lista (`stay`: grava e fica na lista).
 */
export function ConditionForm({
  condition,
  staff,
  labels,
  stay = false,
}: ConditionFormProps & { stay?: boolean }) {
  const installments = condition.installments ?? [];
  const rows = Math.max(ROWS, installments.length);
  return (
    <ActionForm
      action={savePaymentConditionTermsStateAction}
      errors={labels.errors}
      fallbackError={labels.fallbackError}
      data-payment-condition-form={condition.id}
    >
      <div className="space-y-3">
        <input type="hidden" name="id" value={condition.id} />
        {stay ? <input type="hidden" name="stay" value="1" /> : null}
        <label className="flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            name="customerUse"
            defaultChecked={!!condition.customerUse}
            className="mt-0.5"
          />
          <span>
            <span className="font-medium text-zinc-900">
              {labels.customerUse}
            </span>
            <span className="block text-xs text-zinc-500">
              {labels.customerUseHint}
            </span>
          </span>
        </label>
        <div>
          <p className="text-xs font-medium text-zinc-700">
            {labels.installments}
          </p>
          <p className="text-xs text-zinc-500">{labels.installmentsHint}</p>
          <div className="mt-1 space-y-1.5">
            {Array.from({ length: rows }, (_, k) => {
              const row = installments[k];
              return (
                <div
                  key={k}
                  className="grid grid-cols-[3rem_6rem_minmax(0,1fr)_6rem] items-center gap-2"
                >
                  <span className="text-xs text-zinc-500">{k + 1}</span>
                  <Input
                    name={`percent.${k + 1}`}
                    inputMode="decimal"
                    placeholder="%"
                    aria-label={`${labels.percent} ${k + 1}`}
                    defaultValue={row ? String(row.percent) : ""}
                  />
                  <Select
                    name={`event.${k + 1}`}
                    aria-label={`${labels.event} ${k + 1}`}
                    defaultValue={row?.event ?? "order"}
                  >
                    {PAYMENT_PLAN_EVENTS.map((e) => (
                      <option key={e} value={e}>
                        {labels.events[e]}
                      </option>
                    ))}
                  </Select>
                  <Input
                    name={`days.${k + 1}`}
                    type="number"
                    min={0}
                    max={720}
                    placeholder={labels.days}
                    aria-label={`${labels.days} ${k + 1}`}
                    defaultValue={row ? String(row.days) : ""}
                  />
                </div>
              );
            })}
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label={labels.interest} hint={labels.interestHint}>
            <Input
              name="monthlyInterestPercent"
              inputMode="decimal"
              defaultValue={condition.monthlyInterestPercent ?? ""}
            />
          </Field>
          <Field label={labels.approver}>
            <Select
              search
              name="approverUserId"
              defaultValue={condition.approverUserId ?? ""}
            >
              <option value="">—</option>
              {staff.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </Select>
          </Field>
          <div className="flex flex-col justify-end gap-1.5 text-sm">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                name="requiresApproval"
                defaultChecked={!!condition.requiresApproval}
              />
              {labels.requiresApproval}
            </label>
          </div>
        </div>
        <Field label={labels.notes}>
          <Input
            name="notes"
            maxLength={2000}
            defaultValue={condition.notes ?? ""}
          />
        </Field>
        <SubmitButton>{labels.save}</SubmitButton>
      </div>
    </ActionForm>
  );
}

/**
 * O lápis da linha (dono, 22/12/2026): muda os campos da condição sem sair
 * da lista. Gravou, a `key` nova fecha a caixa e a linha mostra o valor novo.
 */
export function ConditionQuickEdit(props: ConditionFormProps) {
  const { condition, labels } = props;
  return (
    <QuickDialog
      key={condition.updatedAt}
      label={<PencilIcon />}
      hint={labels.quickEdit}
      name={`${labels.quickEdit}: ${condition.code}`}
      title={`${condition.code} · ${condition.name}`}
      closeLabel={labels.close}
      size="lg"
      lazy
      closeOnSubmit={false}
      className="h-7 w-7 border-0! p-0! text-zinc-500 hover:text-brand-700"
      data-payment-condition-edit={condition.id}
    >
      <ConditionForm {...props} stay />
    </QuickDialog>
  );
}
