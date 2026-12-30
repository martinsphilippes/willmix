import type { User } from "@/lib/db/schema";
import { getStore } from "@/lib/db";
import type { Translate } from "@/i18n";
import type { DictionaryKey } from "@/i18n/dictionaries";
import { canOpen } from "@/lib/auth/screens";
import { canViewOrder, isWellmix } from "@/lib/auth/permissions";
import { ownsParty } from "@/lib/auth/profile-view";
import { canAccessDocument } from "@/lib/services/documents";
import { recordAck } from "@/lib/services/acknowledgements";
import { acknowledgePaymentAction } from "@/app/app/actions/orders-extra";
import { OrderTitlesCard } from "./order-titles-card";
import { SupplierPaymentCard } from "./supplier-payment-card";
import { SubmitButton } from "./submit-button";
import {
  Alert,
  Badge,
  Card,
  Empty,
  Table,
  Td,
  TextLink,
  Th,
  formatDate,
  formatMoney,
  linkClass,
} from "./ui";

/*
 * Passo Financeiro do bloco Pedido (dono, 18/12/2026; docs/FLOW_MENU.md,
 * "Sinal"): o pagamento do sinal ao fornecedor na tela do passo, para quem
 * age nele. A Wellmix com o Financeiro paga (transferência, pedido ao
 * financeiro ou o registro do pago, com o comprovante) no mesmo quadro da
 * aba Financeiro do pedido; o Supplier do pedido vê a condição, as parcelas,
 * os pagamentos com o comprovante e confirma o recebimento. Pela conta
 * corrente com o fornecedor (sem parcela antes da produção), o sinal fecha
 * sozinho. As ações voltam para esta tela (`returnTo`).
 */
export async function DownPaymentStep({
  user,
  orderId,
  t,
  returnTo,
  notice,
}: {
  user: User;
  orderId: string;
  t: Translate;
  returnTo: string;
  /** Aviso da ação que acabou de voltar (?paid=… ou ?terms=applied). */
  notice: string | null;
}) {
  const store = getStore();
  const order = await store.get("orders", orderId);
  if (!order || !canViewOrder(user, order)) return null;
  const finance = canOpen(user, "finance");
  const supplier =
    user.role === "supplier" && ownsParty(user, order.supplierId);
  // A Wellmix sem o Financeiro acompanha pelo passo (aprovação e itens);
  // pagamento e comprovantes são do Financeiro e do fornecedor do pedido.
  if (!finance && !supplier) {
    return isWellmix(user) ? (
      <div className="mb-4" data-down-payment-step="no-finance">
        <Alert tone="info">{t("downPaymentStep.financeOnly")}</Alert>
      </div>
    ) : null;
  }
  const payments = (
    await store.list("payments", {
      filter: { orderId: order.id, direction: "supplier_out" },
    })
  ).sort((a, b) =>
    String(b.confirmedAt ?? b.createdAt ?? "").localeCompare(
      String(a.confirmedAt ?? a.createdAt ?? ""),
    ),
  );
  // O fornecedor abrindo a tela registra "visualizado", como na conta corrente.
  if (supplier)
    await Promise.all(
      payments.map((p) => recordAck(user, "payment", p.id, "viewed")),
    );
  const proofIds = payments
    .map((p) => p.proofDocumentId)
    .filter((id): id is string => !!id);
  const proofDocs = proofIds.length
    ? await store.list("documents", { filter: { id: proofIds } })
    : [];
  const visibleProof = new Set<string>();
  for (const d of proofDocs)
    if (await canAccessDocument(user, d)) visibleProof.add(d.id);
  const noticeText =
    notice &&
    ["transfer_copied", "finance_email", "finance_whatsapp", "marked"].includes(
      notice,
    )
      ? t(`supplierPay.done.${notice}` as DictionaryKey)
      : notice === "applied"
        ? t("supplierTerms.applied")
        : null;
  return (
    <div className="mb-4 space-y-4" data-down-payment-step={order.id}>
      <SupplierPaymentCard
        order={order}
        t={t}
        wellmix={finance}
        notice={noticeText}
        returnTo={returnTo}
      />
      <OrderTitlesCard user={user} order={order} t={t} />
      <Card>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-zinc-900">
            {t("downPaymentStep.payments")}
          </h2>
          {supplier && canOpen(user, "account") ? (
            <TextLink href="/app/account" className="text-sm">
              {t("downPaymentStep.account")}
            </TextLink>
          ) : null}
        </div>
        {payments.length === 0 ? (
          <Empty>{t("downPaymentStep.none")}</Empty>
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>{t("orderView.col.date")}</Th>
                <Th>{t("common.currency")}</Th>
                <Th className="text-right">{t("orderView.col.amount")}</Th>
                <Th>{t("orderView.col.status")}</Th>
                <Th>{t("orderView.col.note")}</Th>
                <Th>{t("orderView.col.proof")}</Th>
                <Th />
              </tr>
            </thead>
            <tbody>
              {payments.map((p) => (
                <tr key={p.id} data-down-payment-row={p.id}>
                  <Td className="whitespace-nowrap tabular-nums">
                    {formatDate(p.confirmedAt ?? p.createdAt, t)}
                  </Td>
                  <Td className="whitespace-nowrap">{p.currency}</Td>
                  <Td className="whitespace-nowrap text-right font-semibold tabular-nums">
                    {formatMoney(p.amount, p.currency, t)}
                  </Td>
                  <Td className="whitespace-nowrap">
                    <Badge
                      tone={p.status === "pending" ? "warning" : "success"}
                    >
                      {t(`paymentStatus.${p.status}` as DictionaryKey)}
                    </Badge>
                  </Td>
                  <Td>
                    <span
                      className="block max-w-56 truncate"
                      title={p.note ?? undefined}
                    >
                      {p.note ?? "—"}
                    </span>
                  </Td>
                  <Td className="whitespace-nowrap">
                    {p.proofDocumentId &&
                    visibleProof.has(p.proofDocumentId) ? (
                      <a
                        href={`/api/files/${p.proofDocumentId}`}
                        className={`${linkClass} text-xs`}
                        target="_blank"
                        rel="noopener"
                        data-down-payment-proof
                      >
                        {t("requests.payment.proof")}
                      </a>
                    ) : (
                      "—"
                    )}
                  </Td>
                  <Td className="whitespace-nowrap text-right">
                    {/* Confirmar o recebimento: o fornecedor do pedido (a
                        Wellmix também, como na página do pedido). */}
                    {p.status !== "received" ? (
                      <form action={acknowledgePaymentAction}>
                        <input type="hidden" name="paymentId" value={p.id} />
                        <input type="hidden" name="back" value={returnTo} />
                        <SubmitButton variant="secondary">
                          {t("orders.confirmReceipt")}
                        </SubmitButton>
                      </form>
                    ) : null}
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
    </div>
  );
}
