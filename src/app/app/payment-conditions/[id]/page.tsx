import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { requireScreen } from "@/lib/auth/guard";
import { isWellmix } from "@/lib/auth/permissions";
import { getT } from "@/i18n/server";
import { getStore } from "@/lib/db";
import { planPercent } from "@/lib/customer-payment";
import {
  isCustomerCondition,
  paymentTermsOptional,
} from "@/lib/services/customer-payment";
import { Badge, Card, PageHeader } from "@/components/ui";
import { ConditionForm } from "../_components/condition-form";
import { conditionFormLabels } from "../_components/condition-form-labels";

/**
 * Cadastros → Condições de pagamento → uma condição (dono, 03/12/2026;
 * docs/CUSTOMER_PAYMENT.md, seção 9): a parte do portal, o mesmo editor das
 * antigas Formas de pagamento (parcelas pelos marcos do pedido, alçada com
 * quem aprova, juros compostos ao mês depois da entrega), a observação e a
 * marca "Venda TS". Código, descrição e situação são do Sankhya e
 * só aparecem. Só o administrador.
 */
export default async function PaymentConditionPage({
  params,
}: PageProps<"/app/payment-conditions/[id]">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  requireScreen(user, "settings");
  if (user.role !== "admin") redirect("/app");
  const t = await getT();
  const { id } = await params;
  const store = getStore();
  const [condition, users, termsOptional] = await Promise.all([
    store.get("payment_conditions", id),
    store.list("users", { filter: { active: true } }),
    paymentTermsOptional(),
  ]);
  if (!condition) notFound();
  const staff = users
    .filter((u) => isWellmix(u))
    .map((u) => ({ id: u.id, name: u.name }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const installments = condition.installments ?? [];

  return (
    <>
      <PageHeader
        title={`${condition.code} · ${condition.name}`}
        subtitle={t("paymentConditions.title")}
      />
      <Card>
        <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
          <Badge tone="info">{t("paymentConditions.sankhyaBadge")}</Badge>
          <span className="font-mono text-xs">
            {t("paymentConditions.sankhyaCode", { code: condition.code })}
          </span>
          {condition.active ? null : (
            <Badge tone="warning">{t("paymentConditions.inactiveHint")}</Badge>
          )}
          {condition.customerUse &&
          isCustomerCondition(condition, true, termsOptional) ? (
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
        <ConditionForm
          condition={condition}
          staff={staff}
          labels={conditionFormLabels(t)}
        />
      </Card>
    </>
  );
}
