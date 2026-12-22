import { redirect } from "next/navigation";
import { orderMilestoneText } from "@/lib/milestones";
import { fallbackError } from "@/i18n/error-text";
import { getCurrentUser } from "@/lib/auth/session";
import { requireScreen } from "@/lib/auth/guard";
import { isWellmix } from "@/lib/auth/permissions";
import { getStore, type Document } from "@/lib/db";
import {
  ackTrails,
  recordAck,
  type AckSummary,
} from "@/lib/services/acknowledgements";
import { getT } from "@/i18n/server";
import type { Translate } from "@/i18n";
import type { DictionaryKey } from "@/i18n/dictionaries";
import {
  Badge,
  Card,
  Empty,
  PageHeader,
  Stat,
  Table,
  Td,
  TextLink,
  Th,
  cx,
  formatDate,
  formatMoney,
  linkClass,
} from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { acknowledgePaymentAction } from "../actions/orders-extra";
import { listCertifications } from "@/lib/services/compliance";
import { listPayables, payableRows } from "@/lib/services/supplier-terms";
import { parseTerms } from "@/lib/supplier-terms";
import {
  INSTALLMENT_TONE,
  describeTerms,
  formatDay,
  termWhen,
} from "@/components/supplier-terms-text";
import { CertificationsSection } from "../products/_components/certifications-section";
import { ChatOpenButton } from "@/components/chat-open-button";
import { ActionsTd, ActionsTh } from "@/components/table-parts";

/** Conta corrente do fornecedor: pedidos, valores, pagamentos, saldo. */
export default async function AccountPage({
  searchParams,
}: PageProps<"/app/account">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  requireScreen(user, "account");
  const { supplier, error } = await searchParams;
  const supplierId =
    user.role === "supplier"
      ? user.partyId
      : isWellmix(user) && typeof supplier === "string"
        ? supplier
        : null;
  if (!supplierId) redirect("/app");
  const t = await getT();
  const store = getStore();
  const wellmix = isWellmix(user);
  const [orders, payments, party, payables] = await Promise.all([
    store.list("orders", {
      filter: { supplierId },
      orderBy: "number",
      direction: "desc",
    }),
    store.list("payments", { filter: { direction: "supplier_out" } }),
    store.get("parties", supplierId),
    listPayables({ supplierId }),
  ]);
  /* Previsão: parcelas ainda não recebidas (inclui as pagas que faltam
     confirmar), pela data de vencimento. */
  const forecast = payableRows(payables)
    .filter(
      (r) =>
        r.installment.status !== "received" &&
        r.installment.status !== "cancelled",
    )
    .sort((a, b) =>
      (a.installment.dueDate ?? "9999").localeCompare(
        b.installment.dueDate ?? "9999",
      ),
    );
  const terms = parseTerms(party?.paymentTerms ?? null);
  const mine = payments.filter((p) => orders.some((o) => o.id === p.orderId));
  /* Pedido cancelado não soma ao total nem ao saldo (o acerto é livre); os
     pagamentos já feitos continuam listados e no "Recebido". */
  const live = orders.filter((o) => o.status !== "CANCELLED");
  const totalOrders = live.reduce((s, o) => s + (o.fobTotal ?? 0), 0);
  const totalReceived = mine
    .filter((p) => p.status === "received")
    .reduce((s, p) => s + p.amount, 0);
  const livePaid = mine
    .filter(
      (p) =>
        (p.status === "received" || p.status === "confirmed") &&
        live.some((o) => o.id === p.orderId),
    )
    .reduce((s, p) => s + p.amount, 0);
  const currency = orders[0]?.fobCurrency ?? "USD";

  /* Trilha: listar os pagamentos para o fornecedor registra "visualizado"
     (uma vez por usuário); confirmar continua sendo o ato explícito do botão. */
  if (user.role === "supplier") {
    for (const p of mine) await recordAck(user, "payment", p.id, "viewed");
  }
  const proofIds = mine
    .map((p) => p.proofDocumentId)
    .filter((id): id is string => !!id);
  const [proofDocs, users, history] = await Promise.all([
    proofIds.length
      ? store.list("documents", { filter: { id: proofIds } })
      : Promise.resolve([] as Document[]),
    store.list("users"),
    mine.length
      ? store.list("audit_log", {
          filter: { entity: "payment", entityId: mine.map((p) => p.id) },
          orderBy: "createdAt",
          direction: "desc",
        })
      : Promise.resolve([]),
  ]);
  const [paymentTrails, proofTrails] = await Promise.all([
    ackTrails("payment", mine, (p) => p.registeredByUserId),
    ackTrails("document", proofDocs, (d) => d.uploadedByUserId),
  ]);
  const userName = (uid: string | null) =>
    users.find((u) => u.id === uid)?.name ?? "—";
  /* Segunda Onda: o fornecedor registra as próprias certificações aqui (entram
     pendentes; a Wellmix valida em /app/parties/[id]). */
  const certifications =
    user.role === "supplier"
      ? await listCertifications("party", supplierId)
      : [];
  /* Rótulo traduzido da ação de auditoria; cai no código técnico se não houver chave. */
  const actionLabel = (action: string) => {
    const key = `orders.account.action.${action}` as DictionaryKey;
    const translated = t(key);
    return translated === key ? action : translated;
  };

  return (
    <>
      <PageHeader
        help={{ body: "help.account.body" }}
        t={t}
        title={t("account.title")}
        subtitle={party?.name}
      />
      {error ? (
        <div className="mb-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {fallbackError(t, String(error))}
        </div>
      ) : null}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Stat
          label={t("common.total")}
          value={formatMoney(totalOrders, currency, t)}
        />
        <Stat
          label={t("account.received")}
          value={formatMoney(totalReceived, currency, t)}
        />
        <Stat
          label={t("account.balance")}
          value={formatMoney(totalOrders - livePaid, currency, t)}
        />
      </div>
      {orders.length > 0 ? (
        <Card
          title={
            <span id="forecast" className="scroll-mt-24">
              {t("account.forecast.title")}
            </span>
          }
          className="mt-4"
        >
          <p className="mb-2 text-xs leading-relaxed text-zinc-500">
            {t("account.forecast.hint")}
          </p>
          <p className="mb-3 text-sm text-zinc-700" data-forecast-terms>
            {terms
              ? t("account.forecast.terms", { terms: describeTerms(t, terms) })
              : t("account.forecast.missing")}
            {terms && party?.paymentTermsNote ? (
              <span className="block text-xs text-zinc-500">
                {party.paymentTermsNote}
              </span>
            ) : null}
            {terms ? (
              <span className="block text-xs text-zinc-500">
                {t("account.forecast.currentHint")}
              </span>
            ) : null}
          </p>
          {forecast.length === 0 ? (
            <Empty>{t("account.forecast.empty")}</Empty>
          ) : (
            <Table>
              <thead>
                <tr>
                  <Th>{t("account.order")}</Th>
                  <Th>{t("supplierTerms.col.installment")}</Th>
                  <Th>{t("supplierTerms.col.due")}</Th>
                  <Th className="text-right">
                    {t("supplierTerms.col.amount")}
                  </Th>
                  <Th>{t("supplierTerms.col.status")}</Th>
                  <ActionsTh label={t("tableParts.actions")} />
                </tr>
              </thead>
              <tbody>
                {forecast.map(({ payable, installment: i }) => (
                  <tr
                    key={`${payable.order.id}-${i.index}`}
                    data-forecast-row={`${payable.order.number}-${i.index}`}
                  >
                    <Td>
                      <TextLink href={`/app/orders/${payable.order.id}`}>
                        #{payable.order.number}
                      </TextLink>
                    </Td>
                    <Td className="whitespace-nowrap">
                      {i.index}/{i.count}{" "}
                      <span className="text-xs text-zinc-500">
                        {i.percent.toLocaleString(t.intl, {
                          maximumFractionDigits: 2,
                        })}
                        %
                      </span>
                    </Td>
                    <Td>
                      {i.dueDate ? (
                        <>
                          <span className="whitespace-nowrap tabular-nums">
                            {formatDay(i.dueDate, t)}
                          </span>
                          <span className="block text-xs text-zinc-500">
                            {termWhen(t, i.base, i.days)}
                          </span>
                        </>
                      ) : (
                        <span className="text-xs text-zinc-600">
                          {t("supplierTerms.waiting", {
                            when: termWhen(t, i.base, i.days),
                          })}
                        </span>
                      )}
                    </Td>
                    <Td className="whitespace-nowrap text-right tabular-nums">
                      <span className="font-semibold">
                        {formatMoney(i.amount, payable.schedule.currency, t)}
                      </span>
                      {i.paid > 0 && i.paid < i.amount - 0.005 ? (
                        <span className="block text-xs text-zinc-500">
                          {t("supplierTerms.partial", {
                            paid: formatMoney(
                              i.paid,
                              payable.schedule.currency,
                              t,
                            ),
                          })}
                        </span>
                      ) : null}
                    </Td>
                    <Td className="whitespace-nowrap">
                      <Badge tone={INSTALLMENT_TONE[i.status]}>
                        {t(`supplierTerms.status.${i.status}` as DictionaryKey)}
                      </Badge>
                    </Td>
                    <ActionsTd>
                      <ChatOpenButton
                        target={{ orderId: payable.order.id }}
                        label={t("chat.open")}
                      />
                    </ActionsTd>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </Card>
      ) : null}
      <div className="mt-4">
        {mine.length === 0 && orders.length === 0 ? (
          <Empty>{t("common.none")}</Empty>
        ) : (
          <Table>
            <thead>
              <tr>
                <Th className="whitespace-nowrap">{t("account.order")}</Th>
                <Th>{t("common.date")}</Th>
                <Th>{t("orders.value")}</Th>
                <Th>{t("finance.fx")}</Th>
                <Th>{t("common.status")}</Th>
                <Th>{t("orders.account.proof")}</Th>
                <Th>{t("orders.account.trail")}</Th>
                <ActionsTh label={t("tableParts.actions")} />
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id} className="bg-zinc-50/80">
                  <Td>
                    <TextLink href={`/app/orders/${o.id}`}>
                      #{o.number}
                    </TextLink>
                  </Td>
                  <Td className="whitespace-nowrap">
                    {formatDate(o.createdAt, t)}
                  </Td>
                  <Td className="whitespace-nowrap font-semibold text-zinc-900">
                    {formatMoney(o.fobTotal, o.fobCurrency, t)}
                  </Td>
                  <Td>—</Td>
                  <Td className="whitespace-nowrap">
                    <Badge
                      tone={
                        o.status === "CLOSED"
                          ? "success"
                          : o.status === "CANCELLED"
                            ? "danger"
                            : "neutral"
                      }
                    >
                      {orderMilestoneText(t, o.status)}
                    </Badge>
                  </Td>
                  <Td />
                  <Td />
                  {/* Fundo da linha do pedido também na coluna presa. */}
                  <ActionsTd className="bg-zinc-50">
                    <ChatOpenButton
                      target={{ orderId: o.id }}
                      label={t("chat.open")}
                    />
                  </ActionsTd>
                </tr>
              ))}
              {mine.map((p) => {
                const order = orders.find((o) => o.id === p.orderId);
                const proof = p.proofDocumentId
                  ? (proofTrails[p.proofDocumentId] ?? null)
                  : null;
                return (
                  <tr key={p.id}>
                    <Td className="pl-6">
                      <span className="text-zinc-500">#{order?.number}</span>
                    </Td>
                    <Td className="whitespace-nowrap">
                      {formatDate(p.createdAt, t)}
                    </Td>
                    <Td className="whitespace-nowrap font-medium">
                      <span className="text-emerald-700">
                        − {formatMoney(p.amount, p.currency, t)}
                      </span>
                    </Td>
                    <Td>{p.fxRate ?? "—"}</Td>
                    <Td className="whitespace-nowrap">
                      <Badge
                        tone={p.status === "received" ? "success" : "warning"}
                      >
                        {t(`paymentStatus.${p.status}`)}
                      </Badge>
                    </Td>
                    <Td className="whitespace-nowrap">
                      {p.proofDocumentId ? (
                        <>
                          <a
                            href={`/api/files/${p.proofDocumentId}`}
                            className={`${linkClass} text-xs`}
                            target="_blank"
                          >
                            {t("requests.payment.proof")}
                          </a>
                          {proof?.viewedAt ? (
                            <span className="block text-[11px] text-zinc-500">
                              {t("orders.account.viewedAt")}{" "}
                              {formatDateTime(proof.viewedAt, t.intl)}
                            </span>
                          ) : null}
                        </>
                      ) : (
                        "—"
                      )}
                    </Td>
                    <Td>
                      <Trail
                        t={t}
                        summary={paymentTrails[p.id]}
                        showNames={wellmix}
                      />
                    </Td>
                    <ActionsTd>
                      <span className="flex items-center gap-2">
                        {p.status !== "received" ? (
                          <form action={acknowledgePaymentAction}>
                            <input
                              type="hidden"
                              name="paymentId"
                              value={p.id}
                            />
                            <input
                              type="hidden"
                              name="back"
                              value="/app/account"
                            />
                            <SubmitButton variant="secondary">
                              {t("account.confirm")}
                            </SubmitButton>
                          </form>
                        ) : null}
                        {order ? (
                          <ChatOpenButton
                            target={{ orderId: order.id }}
                            label={t("chat.open")}
                          />
                        ) : null}
                      </span>
                    </ActionsTd>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        )}
      </div>

      {orders.length > 0 ? (
        <div className="mt-4 grid items-start gap-4 lg:grid-cols-2">
          <Card title={t("orders.account.summary")}>
            <Table>
              <thead>
                <tr>
                  <Th>{t("account.order")}</Th>
                  <Th className="text-right">
                    {t("orders.account.contracted")}
                  </Th>
                  <Th className="text-right">{t("orders.account.paid")}</Th>
                  <Th className="text-right">
                    {t("orders.account.pendingConfirm")}
                  </Th>
                  <Th className="text-right">{t("account.balance")}</Th>
                  <ActionsTh label={t("tableParts.actions")} />
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => {
                  const rows = mine.filter((p) => p.orderId === o.id);
                  const paid = rows
                    .filter((p) => p.status === "received")
                    .reduce((s, p) => s + p.amount, 0);
                  const pending = rows
                    .filter((p) => p.status === "confirmed")
                    .reduce((s, p) => s + p.amount, 0);
                  // Cancelado: nada mais a pagar pelo sistema (saldo 0).
                  const cancelled = o.status === "CANCELLED";
                  const balance = cancelled
                    ? 0
                    : (o.fobTotal ?? 0) - paid - pending;
                  return (
                    <tr key={o.id}>
                      <Td>
                        <TextLink href={`/app/orders/${o.id}`}>
                          #{o.number}
                        </TextLink>
                        {cancelled ? (
                          <span className="ml-2">
                            <Badge tone="danger">{t("stage.CANCELLED")}</Badge>
                          </span>
                        ) : null}
                      </Td>
                      <Td className="text-right whitespace-nowrap tabular-nums">
                        {formatMoney(o.fobTotal, o.fobCurrency, t)}
                      </Td>
                      <Td className="text-right whitespace-nowrap tabular-nums text-emerald-700">
                        {formatMoney(paid, o.fobCurrency, t)}
                      </Td>
                      <Td className="text-right whitespace-nowrap tabular-nums text-amber-700">
                        {formatMoney(pending, o.fobCurrency, t)}
                      </Td>
                      <Td
                        className={cx(
                          "text-right whitespace-nowrap font-semibold tabular-nums",
                          balance > 0 ? "text-zinc-900" : "text-emerald-700",
                        )}
                      >
                        {formatMoney(balance, o.fobCurrency, t)}
                      </Td>
                      <ActionsTd>
                        <ChatOpenButton
                          target={{ orderId: o.id }}
                          label={t("chat.open")}
                        />
                      </ActionsTd>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          </Card>

          <Card title={t("orders.account.history")}>
            <p className="mb-3 text-xs leading-relaxed text-zinc-500">
              {t("orders.account.historyHint")}
            </p>
            {history.length === 0 ? (
              <Empty>{t("orders.account.historyEmpty")}</Empty>
            ) : (
              <ul className="divide-y divide-zinc-100 text-sm">
                {history.map((h) => {
                  const payment = mine.find((p) => p.id === h.entityId);
                  const order = orders.find((o) => o.id === payment?.orderId);
                  return (
                    <li
                      key={h.id}
                      className="flex flex-col gap-1 py-2 sm:flex-row sm:items-start sm:justify-between"
                    >
                      <div className="min-w-0">
                        <span className="mr-2">
                          <Badge
                            tone={
                              h.action === "payment.received"
                                ? "success"
                                : "neutral"
                            }
                          >
                            {actionLabel(h.action)}
                          </Badge>
                        </span>
                        <span className="text-zinc-800">{h.summary}</span>
                      </div>
                      <span className="shrink-0 text-xs text-zinc-500">
                        {order ? `#${order.number} · ` : ""}
                        {userName(h.userId)} ·{" "}
                        {formatDateTime(h.createdAt, t.intl)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </div>
      ) : null}

      {user.role === "supplier" ? (
        <div className="mt-4">
          <Card title={t("catalog.cert.party.title")}>
            <CertificationsSection
              entity="party"
              entityId={supplierId}
              certs={certifications}
              users={users}
              user={user}
              t={t}
              back="account"
            />
          </Card>
        </div>
      ) : null}
    </>
  );
}

function formatDateTime(value: string | null | undefined, intl = "pt-BR") {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString(intl, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Visualizado / confirmado, um por linha (nomes só para a Wellmix). */
function Trail({
  t,
  summary,
  showNames,
}: {
  t: Translate;
  summary: AckSummary | undefined;
  showNames: boolean;
}) {
  if (!summary) return <span className="text-zinc-400">—</span>;
  const who = (name: string | null) =>
    showNames && name ? `${t("orders.ack.by")} ${name} ` : "";
  return (
    <span className="block text-[11px] leading-relaxed">
      <span
        className={cx(
          "block whitespace-nowrap",
          summary.viewedAt ? "text-zinc-700" : "text-zinc-400",
        )}
      >
        {summary.viewedAt
          ? `${t("orders.ack.viewed")}: ${who(summary.viewedBy)}${formatDateTime(summary.viewedAt, t.intl)}`
          : t("orders.ack.notViewedField")}
      </span>
      <span
        className={cx(
          "block whitespace-nowrap",
          summary.confirmedAt ? "text-emerald-700" : "text-zinc-400",
        )}
      >
        {summary.confirmedAt
          ? `${t("orders.ack.confirmed")}: ${who(summary.confirmedBy)}${formatDateTime(summary.confirmedAt, t.intl)}`
          : t("orders.ack.notConfirmedField")}
      </span>
    </span>
  );
}
