import type { getT } from "@/i18n/server";
import type { DictionaryKey } from "@/i18n/dictionaries";
import { PAYMENT_PLAN_EVENTS } from "@/lib/customer-payment";

type T = Awaited<ReturnType<typeof getT>>;

/** Recusas do formulário da condição. */
const ERRORS = [
  "plan_installments",
  "plan_event",
  "plan_percent",
  "plan_days",
  "plan_total",
  "plan_interest",
  "plan_approver",
] as const;

/** Textos do formulário da condição, no idioma de quem vê. */
export function conditionFormLabels(t: T) {
  const texts = <K extends string>(prefix: string, keys: readonly K[]) =>
    Object.fromEntries(
      keys.map((k) => [k, t(`${prefix}.${k}` as DictionaryKey)]),
    ) as Record<K, string>;
  return {
    customerUse: t("paymentConditions.customerUse"),
    customerUseHint: t("paymentConditions.customerUseHint"),
    notes: t("paymentConditions.notes"),
    quickEdit: t("paymentConditions.edit"),
    installments: t("paymentPlans.installments"),
    installmentsHint: t("paymentPlans.installmentsHint"),
    percent: t("paymentPlans.percent"),
    event: t("paymentPlans.event"),
    days: t("paymentPlans.days"),
    interest: t("paymentPlans.interest"),
    interestHint: t("paymentPlans.interestHint"),
    approver: t("paymentPlans.approver"),
    requiresApproval: t("paymentPlans.requiresApproval"),
    save: t("common.save"),
    close: t("photoTap.close"),
    fallbackError: t("common.error"),
    events: texts("customerPayment.event", PAYMENT_PLAN_EVENTS),
    errors: texts("customerPayment.error", ERRORS) as Record<string, string>,
  };
}

export type ConditionFormLabels = ReturnType<typeof conditionFormLabels>;
