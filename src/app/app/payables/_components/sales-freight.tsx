import type { getT } from "@/i18n/server";
import type { User } from "@/lib/db";
import {
  canPayFreight,
  listFreightPayables,
} from "@/lib/services/sales-orders";
import {
  Alert,
  Badge,
  Card,
  Empty,
  Input,
  Table,
  Td,
  Th,
  formatDate,
  linkClass,
} from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { QuickDialog } from "@/components/quick-dialog";
import { payFreightAction } from "../../actions/sales-orders";

/*
 * Fretes de venda (docs/SALES_ORDERS.md; dono, 15/11/2026): o frete da
 * ordem de venda expedida é uma conta a pagar à transportadora; vence na
 * saída + o prazo; o financeiro marca como pago com o comprovante.
 */
export async function SalesFreight({
  user,
  t,
  paid,
}: {
  user: User;
  t: Awaited<ReturnType<typeof getT>>;
  paid: boolean;
}) {
  if (!canPayFreight(user)) return null;
  const rows = await listFreightPayables(user);
  const money = (n: number) =>
    n.toLocaleString(t.intl, { minimumFractionDigits: 2 });
  const day = (d: string | null) => (d ? formatDate(`${d}T12:00:00Z`, t) : "—");
  return (
    <Card title={t("salesFreight.title")}>
      <div data-sales-freight={rows.length}>
        {paid ? <Alert tone="success">{t("salesFreight.done")}</Alert> : null}
        <p className="mb-2 text-sm text-zinc-600">{t("salesFreight.hint")}</p>
        {rows.length === 0 ? (
          <Empty>{t("salesFreight.empty")}</Empty>
        ) : (
          <Table tools={false}>
            <thead>
              <tr>
                <Th>{t("salesFreight.order")}</Th>
                <Th>{t("salesFreight.customer")}</Th>
                <Th>{t("salesFreight.carrier")}</Th>
                <Th className="text-right">{t("salesFreight.value")}</Th>
                <Th>{t("salesFreight.due")}</Th>
                <Th>{t("salesFreight.status")}</Th>
                <Th>{t("salesFreight.paidAt")}</Th>
                <Th>{t("salesFreight.proof")}</Th>
                <Th className="text-right">{t("salesFreight.action")}</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} data-sales-freight-row={r.number}>
                  <Td>
                    <a href={`/app/sales-orders/${r.id}`} className={linkClass}>
                      #{r.number}
                    </a>
                  </Td>
                  <Td>{r.customerName}</Td>
                  <Td>{r.carrierName}</Td>
                  <Td className="text-right tabular-nums">{money(r.value)}</Td>
                  <Td className="whitespace-nowrap">{day(r.dueDate)}</Td>
                  <Td className="whitespace-nowrap">
                    <Badge
                      tone={
                        r.paidAt ? "success" : r.overdue ? "danger" : "warning"
                      }
                    >
                      {t(
                        r.paidAt
                          ? "salesFreight.paidStatus"
                          : r.overdue
                            ? "salesFreight.overdue"
                            : "salesFreight.open",
                      )}
                    </Badge>
                  </Td>
                  <Td className="whitespace-nowrap">
                    {r.paidAt ? formatDate(r.paidAt, t) : "—"}
                  </Td>
                  <Td className="whitespace-nowrap">
                    {r.proofDocumentId ? (
                      <a
                        href={`/api/files/${r.proofDocumentId}`}
                        className={linkClass}
                      >
                        {t("salesFreight.proof")}
                      </a>
                    ) : (
                      "—"
                    )}
                  </Td>
                  <Td className="whitespace-nowrap text-right">
                    {r.paidAt ? (
                      "—"
                    ) : (
                      <QuickDialog
                        label={t("salesFreight.pay")}
                        title={`${t("salesFreight.pay")} · #${r.number}`}
                        closeLabel={t("salesFreight.close")}
                        data-sales-freight-pay={r.number}
                      >
                        <form
                          action={payFreightAction}
                          className="flex flex-wrap items-end gap-2"
                        >
                          <input type="hidden" name="id" value={r.id} />
                          <Input
                            type="file"
                            name="proofFile"
                            required
                            aria-label={t("salesFreight.proof")}
                          />
                          <SubmitButton variant="secondary">
                            {t("salesFreight.pay")}
                          </SubmitButton>
                        </form>
                      </QuickDialog>
                    )}
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </div>
    </Card>
  );
}
