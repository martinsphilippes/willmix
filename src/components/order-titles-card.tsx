import type { Order, User } from "@/lib/db";
import type { Translate } from "@/i18n";
import type { DictionaryKey } from "@/i18n/dictionaries";
import { canOpen } from "@/lib/auth/screens";
import { isWellmix } from "@/lib/auth/permissions";
import { ownsParty } from "@/lib/auth/profile-view";
import { brasiliaDay, formatDate, formatDateTime } from "@/lib/dates";
import { titleFacts } from "@/lib/partner-finance";
import { orderTitles } from "@/lib/services/supplier-titles";
import { Badge, Card, Table, Td, TextLink, Th, formatMoney } from "./ui";

const TONE = {
  paid: "success",
  overdue: "danger",
  due: "info",
  forecast: "warning",
  owed: "neutral",
} as const;

/**
 * Situação do pedido no financeiro do Sankhya (dono, 30/12/2026;
 * docs/PARTNER_DASHBOARDS.md): os títulos do Supplier ligados ao pedido pela
 * NUNOTA ou pelo TRACK_ID. Vê quem abre o financeiro e o Supplier do pedido,
 * este só com o Financeiro aberto aos parceiros (Configurações).
 * Sem título na cópia, o bloco não aparece.
 */
export async function OrderTitlesCard({
  user,
  order,
  t,
}: {
  user: User;
  order: Order;
  t: Translate;
}) {
  const wellmix = isWellmix(user);
  const allowed = wellmix
    ? canOpen(user, "finance")
    : user.role === "supplier" &&
      canOpen(user, "partnerFinance") &&
      ownsParty(user, order.supplierId);
  if (!allowed) return null;
  const titles = await orderTitles(order);
  if (!titles.length) return null;
  const today = brasiliaDay(new Date());
  const facts = titles.flatMap((x) => titleFacts(x, today));
  const sum = (test: (flow: string) => boolean) =>
    facts.reduce((n, f) => (test(f.flow) ? n + f.brl : n), 0);
  const money = (n: number | null) => formatMoney(n, "BRL", t.intl);
  return (
    <Card title={t("pdash.order.title")}>
      <div data-order-titles="" className="space-y-3">
        <p className="text-sm text-zinc-700">
          {t("pdash.order.summary", {
            paid: money(sum((f) => f === "paid")),
            due: money(sum((f) => f === "due" || f === "overdue")),
            forecast: money(sum((f) => f === "forecast")),
          })}
        </p>
        <Table dense>
          <thead>
            <tr>
              <Th>{t("pdash.col.title")}</Th>
              <Th>{t("pdash.col.due")}</Th>
              <Th>{t("pdash.col.state")}</Th>
              <Th className="text-right">{t("pdash.col.amount")}</Th>
              <Th className="text-right">{t("pdash.col.amountCurrency")}</Th>
              <Th className="text-right">{t("pdash.col.paid")}</Th>
              <Th className="text-right">{t("pdash.col.open")}</Th>
            </tr>
          </thead>
          <tbody>
            {titles.map((x) => {
              const flows = titleFacts(x, today).map((f) => f.flow);
              const state = flows.find((f) => f !== "paid") ?? "paid";
              return (
                <tr key={x.id} data-order-title={x.nufin}>
                  <Td>{x.nufin}</Td>
                  <Td>{formatDate(x.dueDate, t.intl)}</Td>
                  <Td className="whitespace-nowrap">
                    <Badge tone={TONE[state]}>
                      {t(`pdash.flow.${state}` as DictionaryKey)}
                    </Badge>
                  </Td>
                  <Td className="text-right">{money(x.amountBrl)}</Td>
                  <Td className="text-right">
                    {x.currency && x.currency !== "BRL"
                      ? formatMoney(x.amountCurrency, x.currency, t.intl)
                      : "—"}
                  </Td>
                  <Td className="text-right">{money(x.paidBrl)}</Td>
                  <Td className="text-right">{money(x.openBrl)}</Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
        <p className="flex flex-wrap justify-between gap-2 text-xs text-zinc-500">
          <span>
            {t("pdash.fresh", {
              when: formatDateTime(titles[0]!.loadedAt, t.intl),
            })}
          </span>
          {canOpen(user, "partnerFinance") ? (
            <TextLink
              href={`/app/partner-dashboards/finance${wellmix ? `?party=${encodeURIComponent(order.supplierId)}` : ""}`}
            >
              {t("nav.partnerFinance")}
            </TextLink>
          ) : null}
        </p>
      </div>
    </Card>
  );
}
