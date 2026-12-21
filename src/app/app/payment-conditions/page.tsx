import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { requireScreen } from "@/lib/auth/guard";
import { getT } from "@/i18n/server";
import type { DictionaryKey } from "@/i18n/dictionaries";
import { getStore } from "@/lib/db";
import { planPercent } from "@/lib/customer-payment";
import { PAYMENT_CONDITIONS_PATH } from "@/lib/nav";
import {
  anyCustomerMarked,
  isCustomerCondition,
  listPaymentConditions,
} from "@/lib/services/customer-payment";
import {
  Alert,
  Badge,
  OpenLink,
  PageHeader,
  Table,
  Td,
  Th,
  cx,
} from "@/components/ui";
import { ActionsTd, ActionsTh, ItemName } from "@/components/table-parts";

/**
 * Cadastros → Condições de pagamento (dono, 03/12/2026;
 * docs/CUSTOMER_PAYMENT.md, seção 9): uma fonte só, as condições do Sankhya
 * (`payment_conditions`, TGFTPV, trazidas pela carga diária), no lugar das
 * Formas de pagamento do portal. A lista é só leitura do que é do Sankhya
 * (código, descrição, situação); cada condição abre a parte do portal
 * (parcelas, alçada, juros e "Usada para cliente") em /<id>. Não se inclui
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
  const [conditions, users] = await Promise.all([
    listPaymentConditions(),
    getStore().list("users", { filter: { active: true } }),
  ]);
  const nameOf = (id: string | null | undefined) =>
    (id && users.find((u) => u.id === id)?.name) || "—";
  const marked = anyCustomerMarked(conditions);
  const offered = (c: (typeof conditions)[number]) =>
    isCustomerCondition(c, marked);
  const forCustomer = conditions.filter(offered).length;
  const event = (e: string) => t(`customerPayment.event.${e}` as DictionaryKey);

  return (
    <>
      <PageHeader t={t} title={t("paymentConditions.title")} />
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
                    <Td>
                      {c.active ? t("sankhyaInt.yes") : t("sankhyaInt.no")}
                    </Td>
                    <Td>
                      {c.customerUse ? (
                        <Badge tone={offered(c) ? "success" : "warning"}>
                          {t("sankhyaInt.yes")}
                        </Badge>
                      ) : (
                        t("sankhyaInt.no")
                      )}
                    </Td>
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
                      <OpenLink
                        href={href}
                        label={t("paymentConditions.edit")}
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
