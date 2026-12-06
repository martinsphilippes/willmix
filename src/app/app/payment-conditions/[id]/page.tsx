import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { requireScreen } from "@/lib/auth/guard";
import { isWellmix } from "@/lib/auth/permissions";
import { getT } from "@/i18n/server";
import type { DictionaryKey } from "@/i18n/dictionaries";
import { getStore } from "@/lib/db";
import { PAYMENT_PLAN_EVENTS, planPercent } from "@/lib/customer-payment";
import { PAYMENT_CONDITIONS_PATH } from "@/lib/nav";
import { isCustomerCondition } from "@/lib/services/customer-payment";
import {
  Alert,
  Badge,
  Card,
  Field,
  Input,
  PageHeader,
  Select,
} from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { savePaymentConditionTermsAction } from "../../actions/customer-payment";

/** Linhas de parcela no formulário (as vazias não contam). */
const ROWS = 6;

/**
 * Cadastros → Condições de pagamento → uma condição (dono, 03/12/2026;
 * docs/CUSTOMER_PAYMENT.md, seção 9): a parte do portal, o mesmo editor das
 * antigas Formas de pagamento (parcelas pelos marcos do pedido, alçada com
 * quem aprova, juros compostos ao mês depois da entrega), a observação e a
 * marca "Usada para cliente". Código, descrição e situação são do Sankhya e
 * só aparecem. Só o administrador.
 */
export default async function PaymentConditionPage({
  params,
  searchParams,
}: PageProps<"/app/payment-conditions/[id]">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  requireScreen(user, "settings");
  if (user.role !== "admin") redirect("/app");
  const t = await getT();
  const { id } = await params;
  const sp = await searchParams;
  const error = Array.isArray(sp.error) ? sp.error[0] : sp.error;
  const store = getStore();
  const [condition, users] = await Promise.all([
    store.get("payment_conditions", id),
    store.list("users", { filter: { active: true } }),
  ]);
  if (!condition) notFound();
  const staff = users
    .filter((u) => isWellmix(u))
    .sort((a, b) => a.name.localeCompare(b.name));
  const errorKey = `customerPayment.error.${error ?? ""}` as DictionaryKey;
  const installments = condition.installments ?? [];

  return (
    <>
      <PageHeader
        t={t}
        title={`${condition.code} · ${condition.name}`}
        subtitle={t("paymentConditions.title")}
      />
      <p className="mb-3 text-sm">
        <Link
          href={PAYMENT_CONDITIONS_PATH}
          className="text-brand-700 underline"
        >
          {t("paymentConditions.back")}
        </Link>
      </p>
      {error ? (
        <Alert tone="danger">
          {t(errorKey) !== errorKey ? t(errorKey) : t("common.error")}
        </Alert>
      ) : null}
      <Card>
        <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
          <Badge tone="info">{t("paymentConditions.sankhyaBadge")}</Badge>
          <span className="font-mono text-xs">
            {t("paymentConditions.sankhyaCode", { code: condition.code })}
          </span>
          {condition.active ? null : (
            <Badge tone="warning">{t("paymentConditions.inactiveHint")}</Badge>
          )}
          {condition.customerUse && isCustomerCondition(condition) ? (
            <Badge tone="success">{t("paymentConditions.customerUse")}</Badge>
          ) : null}
          {installments.length ? (
            <span className="text-xs text-zinc-500">
              {planPercent(installments).toLocaleString(t.intl)}%
            </span>
          ) : null}
        </div>
        <p className="mb-3 text-xs text-zinc-500">
          {t("paymentConditions.sankhyaOwns")}
        </p>
        <form
          action={savePaymentConditionTermsAction}
          className="space-y-3"
          data-payment-condition-form={condition.id}
        >
          <input type="hidden" name="id" value={condition.id} />
          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              name="customerUse"
              defaultChecked={!!condition.customerUse}
              className="mt-0.5"
            />
            <span>
              <span className="font-medium text-zinc-900">
                {t("paymentConditions.customerUse")}
              </span>
              <span className="block text-xs text-zinc-500">
                {t("paymentConditions.customerUseHint")}
              </span>
            </span>
          </label>
          <div>
            <p className="text-xs font-medium text-zinc-700">
              {t("paymentPlans.installments")}
            </p>
            <p className="text-xs text-zinc-500">
              {t("paymentPlans.installmentsHint")}
            </p>
            <div className="mt-1 space-y-1.5">
              {Array.from({ length: ROWS }, (_, k) => {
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
                      aria-label={`${t("paymentPlans.percent")} ${k + 1}`}
                      defaultValue={row ? String(row.percent) : ""}
                    />
                    <Select
                      name={`event.${k + 1}`}
                      aria-label={`${t("paymentPlans.event")} ${k + 1}`}
                      defaultValue={row?.event ?? "order"}
                    >
                      {PAYMENT_PLAN_EVENTS.map((e) => (
                        <option key={e} value={e}>
                          {t(`customerPayment.event.${e}` as DictionaryKey)}
                        </option>
                      ))}
                    </Select>
                    <Input
                      name={`days.${k + 1}`}
                      type="number"
                      min={0}
                      max={720}
                      placeholder={t("paymentPlans.days")}
                      aria-label={`${t("paymentPlans.days")} ${k + 1}`}
                      defaultValue={row ? String(row.days) : ""}
                    />
                  </div>
                );
              })}
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field
              label={t("paymentPlans.interest")}
              hint={t("paymentPlans.interestHint")}
            >
              <Input
                name="monthlyInterestPercent"
                inputMode="decimal"
                defaultValue={condition.monthlyInterestPercent ?? ""}
              />
            </Field>
            <Field label={t("paymentPlans.approver")}>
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
                {t("paymentPlans.requiresApproval")}
              </label>
            </div>
          </div>
          <Field label={t("paymentConditions.notes")}>
            <Input
              name="notes"
              maxLength={2000}
              defaultValue={condition.notes ?? ""}
            />
          </Field>
          <SubmitButton>{t("common.save")}</SubmitButton>
        </form>
      </Card>
    </>
  );
}
