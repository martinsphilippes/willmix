import { ActionError } from "./action-error";
import type { Translate } from "@/i18n";
import type { FreightQuote, User } from "@/lib/db";
import { getStore } from "@/lib/db";
import { freightForOrder } from "@/lib/services/freight";
import { requestOrderFreightAction } from "@/app/app/actions/freight";
import {
  Alert,
  Badge,
  Card,
  LinkButton,
  Table,
  Td,
  Th,
  TextLink,
  formatDate,
  formatMoney,
  rowClass,
} from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { StepActionBlock, StepActions } from "@/components/step-actions";

/** Erros do pedido de frete que este cartão explica. */
const FREIGHT_ERRORS = ["no_carriers", "no_cargo"] as const;

/**
 * Frete marítimo do pedido (só a Wellmix), no padrão das telas de passo
 * (dono, 05/12/2026; docs/FLOW_MENU.md, "Tabelas dos passos"), na ordem do
 * Mapa: R17 (a Wellmix pede o frete às companhias marítimas ativas com a
 * carga do pedido) e R18 (cada companhia informa o valor; a Wellmix pode
 * registrar no lugar dela pelo pedido de frete). Os pedidos de frete ficam
 * numa tabela embaixo, uma informação por coluna.
 */
export async function FreightOrderCard({
  t,
  user,
  orderId,
  notice,
  count,
  error,
  returnTo,
}: {
  t: Translate;
  user: User;
  orderId: string;
  notice: string | null;
  count: number;
  error: string | null;
  /** Tela do passo do menu (docs/FLOW_MENU.md): o pedido de frete volta para ela. */
  returnTo?: string;
}) {
  const rows = await freightForOrder(user, orderId);
  const carriers = rows.length
    ? await getStore().list("parties", {
        filter: { id: [...new Set(rows.map((r) => r.carrierId))] },
      })
    : [];
  const carrierName = (id: string) =>
    carriers.find((c) => c.id === id)?.name ?? "—";
  const live = rows.some((r) => r.status !== "cancelled");
  const errorKey = FREIGHT_ERRORS.find((k) => k === error);
  const num = (v: number | null | undefined, digits = 0) =>
    v == null
      ? "—"
      : v.toLocaleString(t.intl, { maximumFractionDigits: digits });
  const date = (v: string | null | undefined) => (v ? formatDate(v, t) : "—");
  const cargo = (f: FreightQuote) =>
    t("freight.cargo.cartonsSummary", {
      cartons: f.cartons?.toLocaleString(t.intl) ?? "?",
      cbm:
        f.totalCbm?.toLocaleString(t.intl, { maximumFractionDigits: 3 }) ?? "?",
      kg:
        f.grossWeightKg?.toLocaleString(t.intl, {
          maximumFractionDigits: 1,
        }) ?? "?",
    });

  // R17: pedir o frete (de novo, com a carga atualizada, quando já pediu).
  const requestBlock = (
    <StepActionBlock
      key="request"
      t={t}
      title={live ? t("freight.order.again") : t("freight.order.request")}
      by={t("role.operator")}
      optional={live}
      facts={t("freight.order.hint")}
      data={{ "data-order-freight-action": "request" }}
    >
      <form action={requestOrderFreightAction}>
        <input type="hidden" name="orderId" value={orderId} />
        {returnTo ? (
          <input type="hidden" name="returnTo" value={returnTo} />
        ) : null}
        <SubmitButton
          variant={live ? "secondary" : "primary"}
          data-order-freight-request
        >
          {live ? t("freight.order.again") : t("freight.order.request")}
        </SubmitButton>
      </form>
    </StepActionBlock>
  );

  // R18: cada companhia convidada informa o valor (só depois do pedido).
  const waiting = rows.filter((r) => r.status === "invited");
  const answerBlocks = waiting.map((f) => (
    <StepActionBlock
      key={f.id}
      t={t}
      title={t("freight.order.answer", { carrier: carrierName(f.carrierId) })}
      by={t("role.shipping_line")}
      onBehalf
      facts={
        <dl className="grid gap-x-4 gap-y-0.5 sm:grid-cols-[auto_1fr]">
          <dt className="text-zinc-500">{t("freight.col.cargo")}</dt>
          <dd className="tabular-nums">{cargo(f)}</dd>
          <dt className="text-zinc-500">{t("freight.col.requestedAt")}</dt>
          <dd>{date(f.createdAt)}</dd>
        </dl>
      }
      data={{ "data-order-freight-action": "answer" }}
    >
      <LinkButton href={`/app/freight/${f.id}`} variant="secondary">
        {t("freight.formTitle")}
      </LinkButton>
    </StepActionBlock>
  ));

  const table = rows.length ? (
    <div data-order-freight-history>
      <h3 className="mb-1 text-sm font-semibold text-zinc-700">
        {t("freight.order.history")}
      </h3>
      <Table tools={false}>
        <thead>
          <tr>
            <Th>{t("freight.col.carrier")}</Th>
            <Th>{t("freight.col.status")}</Th>
            <Th className="text-right">{t("freight.cargo.cartons")}</Th>
            <Th className="text-right">{t("freight.cargo.cbm")}</Th>
            <Th className="text-right">{t("freight.col.grossKg")}</Th>
            <Th className="text-right">{t("freight.col.value")}</Th>
            <Th className="text-right">{t("freight.col.transitDays")}</Th>
            <Th>{t("freight.form.validUntil")}</Th>
            <Th>{t("freight.col.requestedAt")}</Th>
            <Th>{t("freight.col.answeredAt")}</Th>
          </tr>
        </thead>
        <tbody>
          {rows.map((f) => {
            const answered = f.status === "answered";
            return (
              <tr
                key={f.id}
                className={rowClass}
                data-order-freight-row={f.status}
              >
                <Td>
                  <TextLink href={`/app/freight/${f.id}`}>
                    {carrierName(f.carrierId)}
                  </TextLink>
                </Td>
                <Td>
                  <Badge
                    tone={
                      answered
                        ? "success"
                        : f.status === "cancelled"
                          ? "neutral"
                          : "warning"
                    }
                  >
                    {t(`freight.status.${f.status}`)}
                  </Badge>
                </Td>
                <Td className="text-right tabular-nums">{num(f.cartons)}</Td>
                <Td className="text-right tabular-nums">
                  {num(f.totalCbm, 3)}
                </Td>
                <Td className="text-right tabular-nums">
                  {num(f.grossWeightKg, 1)}
                </Td>
                <Td className="text-right tabular-nums">
                  {answered ? formatMoney(f.amount, f.currency, t) : "—"}
                </Td>
                <Td className="text-right tabular-nums">
                  {answered ? num(f.transitDays) : "—"}
                </Td>
                <Td className="whitespace-nowrap">
                  {answered ? date(f.validUntil) : "—"}
                </Td>
                <Td className="whitespace-nowrap">{date(f.createdAt)}</Td>
                <Td className="whitespace-nowrap">
                  {answered ? date(f.answeredAt) : "—"}
                </Td>
              </tr>
            );
          })}
        </tbody>
      </Table>
    </div>
  ) : null;

  return (
    <div id="freight" className="scroll-mt-24" data-order-freight>
      <Card title={t("freight.order.title")}>
        {notice === "sent" ? (
          <div className="mb-3">
            <Alert tone="success">
              {t("freight.order.sent", { n: count })}
            </Alert>
          </div>
        ) : notice === "unchanged" ? (
          <div className="mb-3">
            <Alert tone="info">{t("freight.order.unchanged")}</Alert>
          </div>
        ) : null}
        {errorKey ? (
          <div className="mb-3">
            <ActionError t={t}>{t(`freight.error.${errorKey}`)}</ActionError>
          </div>
        ) : null}
        <StepActions
          t={t}
          open={[requestBlock, ...answerBlocks]}
          // O valor das companhias só é pedido depois do pedido de frete.
          later={rows.length ? 0 : 1}
          done={table}
        />
      </Card>
    </div>
  );
}
