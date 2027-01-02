import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { requireScreen } from "@/lib/auth/guard";
import { isWellmix } from "@/lib/auth/permissions";
import { getT } from "@/i18n/server";
import type { DictionaryKey } from "@/i18n/dictionaries";
import { getStore } from "@/lib/db";
import { planPercent } from "@/lib/customer-payment";
import { PAYMENT_CONDITIONS_PATH } from "@/lib/nav";
import {
  anyCustomerMarked,
  isCustomerCondition,
  paymentTermsOptional,
  listPaymentConditions,
} from "@/lib/services/customer-payment";
import {
  Alert,
  OpenLink,
  PageHeader,
  Table,
  Td,
  Th,
  cx,
} from "@/components/ui";
import { ActionsTd, ActionsTh, ItemName } from "@/components/table-parts";
import { ConditionQuickEdit } from "./_components/condition-form";
import { RowToggle } from "@/components/row-toggle";
import { togglePaymentConditionStateAction } from "../actions/customer-payment";
import { conditionFormLabels } from "./_components/condition-form-labels";

/**
 * Cadastros → Condições de pagamento (dono, 03/12/2026;
 * docs/CUSTOMER_PAYMENT.md, seção 9): uma fonte só, as condições do Sankhya
 * (`payment_conditions`, TGFTPV, trazidas pela carga diária), no lugar das
 * Formas de pagamento do portal. A lista é só leitura do que é do Sankhya
 * (código, descrição, situação); cada condição abre a parte do portal
 * (parcelas, alçada, juros e "Venda TS") em /<id>, e o lápis da
 * linha abre os mesmos campos numa caixa, sem sair da lista (22/12/2026).
 * "Ativa" e "Venda TS" mudam por toggle na própria célula. Não se inclui
 * condição aqui. Só o administrador.
 */
export default async function PaymentConditionsPage({
  searchParams,
}: PageProps<"/app/payment-conditions">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  requireScreen(user, "settings");
  if (user.role !== "admin") redirect("/app");
  const t = await getT();
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) =>
    Array.isArray(v) ? v[0] : v;
  const saved = one(sp.saved);
  const [conditions, users, termsOptional] = await Promise.all([
    listPaymentConditions(),
    getStore().list("users", { filter: { active: true } }),
    paymentTermsOptional(),
  ]);
  const nameOf = (id: string | null | undefined) =>
    (id && users.find((u) => u.id === id)?.name) || "—";
  const staff = users
    .filter((u) => isWellmix(u))
    .map((u) => ({ id: u.id, name: u.name }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const labels = conditionFormLabels(t);
  // Venda TS sem as parcelas certas: o toggle diz onde preencher.
  const needsTerms = t("paymentConditions.toggleNeedsTerms");
  const toggleErrors = {
    ...labels.errors,
    plan_installments: needsTerms,
    plan_total: needsTerms,
  };
  const marked = anyCustomerMarked(conditions);
  const offered = (c: (typeof conditions)[number]) =>
    isCustomerCondition(c, marked, termsOptional);
  const forCustomer = conditions.filter(offered).length;
  const event = (e: string) => t(`customerPayment.event.${e}` as DictionaryKey);

  return (
    <>
      <PageHeader title={t("paymentConditions.title")} />
      <p className="mb-3 text-sm text-zinc-600">
        {t("paymentConditions.intro")}
      </p>
      {saved ? (
        <Alert tone="success">
          {t("paymentConditions.termsSaved", { code: saved })}
        </Alert>
      ) : null}
      {!marked && conditions.length ? (
        <Alert tone="info">{t("paymentConditions.noneForCustomer")}</Alert>
      ) : null}
      {conditions.length ? (
        <>
          <p className="mb-2 text-xs text-zinc-500" data-customer-conditions>
            {t("paymentConditions.customerCount", { n: forCustomer })}
          </p>
          <Table alwaysSearch>
            <thead>
              <tr>
                <Th>{t("paymentConditions.code")}</Th>
                <Th>{t("paymentConditions.name")}</Th>
                <Th>{t("paymentConditions.active")}</Th>
                <Th>{t("paymentConditions.customerUse")}</Th>
                <Th>{t("paymentConditions.installmentsCol")}</Th>
                <Th className="text-right">
                  {t("paymentConditions.totalCol")}
                </Th>
                <Th className="text-right">
                  {t("paymentConditions.interestCol")}
                </Th>
                <Th>{t("paymentConditions.approval")}</Th>
                <Th>{t("paymentConditions.notes")}</Th>
                <ActionsTh label={t("tableParts.actions")} />
              </tr>
            </thead>
            <tbody>
              {conditions.map((c) => {
                const installments = c.installments ?? [];
                const href = `${PAYMENT_CONDITIONS_PATH}/${encodeURIComponent(c.id)}`;
                return (
                  <tr key={c.id} data-payment-condition={c.id}>
                    {/* O código leva à condição, como o ícone de abrir (P16). */}
                    <Td className="font-mono text-xs">
                      <ItemName name={c.code} href={href} />
                    </Td>
                    <Td>{c.name}</Td>
                    {(["active", "customerUse"] as const).map((column) => (
                      <Td
                        key={column}
                        data-sort={
                          c[column] ? t("sankhyaInt.yes") : t("sankhyaInt.no")
                        }
                      >
                        <RowToggle
                          action={togglePaymentConditionStateAction}
                          fields={{ id: c.id, column }}
                          data-condition-toggle={column}
                          on={!!c[column]}
                          label={`${t(`paymentConditions.${column}`)}: ${c.code}`}
                          errors={toggleErrors}
                          fallbackError={labels.fallbackError}
                        />
                        {/* Marcada que não é oferecida: diz o que falta. */}
                        {column === "customerUse" &&
                        c.active &&
                        c.customerUse &&
                        !offered(c) ? (
                          <p
                            className="max-w-44 whitespace-normal text-xs text-amber-700"
                            data-condition-not-offered
                          >
                            {needsTerms}
                          </p>
                        ) : null}
                      </Td>
                    ))}
                    {/* Uma informação por coluna (dono, 06/12/2026):
                        parcelas, o total delas e os juros. */}
                    <Td className="text-xs">
                      {installments.length ? (
                        installments
                          .map(
                            (i) =>
                              `${i.percent.toLocaleString(t.intl)}% ${event(i.event)}${i.days ? ` +${i.days}d` : ""}`,
                          )
                          .join("; ")
                      ) : (
                        <span className="text-zinc-400">
                          {t("paymentConditions.noTerms")}
                        </span>
                      )}
                    </Td>
                    <Td
                      className={cx(
                        "whitespace-nowrap text-right text-xs tabular-nums",
                        installments.length > 0 &&
                          Math.abs(planPercent(installments) - 100) > 0.001 &&
                          "font-semibold text-rose-700",
                      )}
                    >
                      {installments.length
                        ? `${planPercent(installments).toLocaleString(t.intl)}%`
                        : "—"}
                    </Td>
                    <Td className="whitespace-nowrap text-right text-xs tabular-nums">
                      {c.monthlyInterestPercent
                        ? `${c.monthlyInterestPercent.toLocaleString(t.intl)}%`
                        : "—"}
                    </Td>
                    <Td className="text-xs">
                      {c.requiresApproval ? nameOf(c.approverUserId) : "—"}
                    </Td>
                    <Td className="text-xs">{c.notes || "—"}</Td>
                    <ActionsTd>
                      <ConditionQuickEdit
                        condition={c}
                        staff={staff}
                        labels={labels}
                      />
                      <OpenLink
                        href={href}
                        label={t("paymentConditions.open")}
                      />
                    </ActionsTd>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        </>
      ) : (
        <p className="text-sm text-zinc-500">
          {t("paymentConditions.emptyList")}
        </p>
      )}
    </>
  );
}
