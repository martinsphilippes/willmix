import type { Translate } from "@/i18n";
import { acknowledgeProductionStartAction } from "@/app/app/actions/production";
import type {
  PreProductionCell,
  PurchaseOrderCell,
} from "@/lib/services/pre-production-cells";
import { Badge, Button, Td, Th, formatDate } from "./ui";

/*
 * Colunas da Pré-produção (dono, 18/12/2026; docs/PRODUCTION.md,
 * "Pré-produção automática"), iguais nas Pendências e no "Todos no passo".
 * O Supplier dá ciência na própria linha; a Wellmix só acompanha.
 */

const nowrap = "whitespace-nowrap";

/** Dia gravado à meia-noite UTC: o mesmo dia em qualquer fuso. */
const dayText = (iso: string | null, t: Translate) =>
  formatDate(iso?.slice(0, 10), t);

export function PreProductionHeads({ t }: { t: Translate }) {
  const head = (
    key: "paid" | "start" | "ack" | "etd" | "inspection" | "due" | "eta",
  ) => (
    <Th className={nowrap} data-pre-production-head={key}>
      <span title={t(`preProduction.col.${key}.hint`)}>
        {t(`preProduction.col.${key}`)}
      </span>
    </Th>
  );
  return (
    <>
      {head("paid")}
      {head("start")}
      {head("ack")}
      {head("etd")}
      {head("inspection")}
      {head("due")}
      {head("eta")}
    </>
  );
}

export function PreProductionTds({
  t,
  orderId,
  cell,
  returnTo,
}: {
  t: Translate;
  orderId: string;
  cell: PreProductionCell | null | undefined;
  /** Tela do passo, para onde a ciência volta. */
  returnTo: string;
}) {
  const c = cell ?? null;
  const late =
    !!c?.startAt && !!c.ackAt && c.ackAt.slice(0, 10) > c.startAt.slice(0, 10);
  return (
    <>
      <Td className={nowrap} data-pre-production="paid">
        {c?.paidAt ? formatDate(c.paidAt, t) : "—"}
      </Td>
      <Td className={nowrap} data-pre-production="start">
        {dayText(c?.startAt ?? null, t)}
      </Td>
      <Td className={nowrap} data-pre-production="ack">
        {c?.ackAt ? (
          <span className={late ? "font-medium text-amber-700" : undefined}>
            {formatDate(c.ackAt, t)}
            {late ? ` · ${t("preProduction.ack.late")}` : ""}
            {c.rest ? (
              <span className="mt-1 block" data-pre-production-rest>
                <Badge tone="warning">
                  {t("inspectionSplit.rest.waiting")}
                </Badge>
              </span>
            ) : null}
          </span>
        ) : c?.closedByDelivery ? (
          <span data-pre-production-closed>
            {t("preProduction.ack.byDelivery")}
          </span>
        ) : c?.canAck ? (
          <form action={acknowledgeProductionStartAction}>
            <input type="hidden" name="orderId" value={orderId} />
            <input type="hidden" name="returnTo" value={returnTo} />
            <Button type="submit" variant="primary" data-pre-production-ack="">
              {t("preProduction.ack.button")}
            </Button>
          </form>
        ) : c?.auto && c.startAt ? (
          <Badge tone="warning">{t("preProduction.ack.waiting")}</Badge>
        ) : (
          "—"
        )}
      </Td>
      <Td className={nowrap} data-pre-production="etd">
        {dayText(c?.etd ?? null, t)}
      </Td>
      <Td className={nowrap} data-pre-production="inspection">
        {dayText(c?.inspectionDueAt ?? null, t)}
      </Td>
      <Td className={nowrap} data-pre-production="due">
        {dayText(c?.dueAt ?? null, t)}
      </Td>
      <Td className={nowrap} data-pre-production="eta">
        {dayText(c?.eta ?? null, t)}
      </Td>
    </>
  );
}

/** Valor de compra do pedido: a moeda antes do valor. */
export function purchaseValueText(
  t: Translate,
  cell: PurchaseOrderCell | null | undefined,
): string | null {
  const v = cell?.value;
  return v
    ? `${v.currency} ${v.amount.toLocaleString(t.intl, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`
    : null;
}
