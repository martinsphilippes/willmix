import type { Translate } from "@/i18n";
import { canViewOrder } from "@/lib/auth/permissions";
import { getStore, type Order, type User } from "@/lib/db";
import {
  MILESTONE_KEYS,
  milestoneTitle,
  orderMilestoneText,
  type MilestoneKey,
} from "@/lib/milestones";
import { inspectionNumber, inspectionTag } from "@/lib/order-kind";
import { splitsOf } from "@/lib/services/inspection-split";
import { Badge, Card, Table, Td, TextLink, Th } from "./ui";

/*
 * As inspeções do pedido (N×1; dono, 23/12/2026; docs/FREIGHT_BOOKING.md,
 * seção 7): quanto cada uma levou e onde está, da Produção ao recebimento, e
 * o que ainda falta inspecionar. Na tela de uma inspeção, a dela fica
 * marcada. Sem inspeção parcial: nada.
 */
export async function OrderInspectionsCard({
  user,
  order,
  t,
}: {
  user: User;
  order: Order;
  t: Translate;
}) {
  const ownerId = order.splitOfOrderId ?? order.id;
  const parts = (await splitsOf(ownerId))
    .filter((o) => o.status !== "CANCELLED" && canViewOrder(user, o))
    .sort((a, b) => inspectionNumber(a) - inspectionNumber(b));
  if (!parts.length) return null;
  const items = await getStore().list("order_items", {
    filter: { orderId: [ownerId, ...parts.map((p) => p.id)] },
  });
  const pieces = (id: string) =>
    items.filter((i) => i.orderId === id).reduce((n, i) => n + i.quantity, 0);
  const num = (n: number) => n.toLocaleString(t.intl);
  const total = pieces(ownerId);
  const left = total - parts.reduce((n, p) => n + pieces(p.id), 0);
  const situation = (o: Order) =>
    o.status !== "CLOSED" &&
    (MILESTONE_KEYS as readonly string[]).includes(o.milestoneKey ?? "")
      ? milestoneTitle(t, o.milestoneKey as MilestoneKey)
      : orderMilestoneText(t, o.status);
  return (
    <Card title={t("inspectionSplit.list.title")}>
      <div className="space-y-2" data-order-inspections={parts.length}>
        <p className="text-sm text-zinc-600">
          {t("inspectionSplit.list.hint")}
        </p>
        <Table dense>
          <thead>
            <tr>
              <Th>{t("inspectionSplit.list.col")}</Th>
              <Th className="text-right">{t("inspectionSplit.list.pieces")}</Th>
              <Th>{t("masterStep.situation")}</Th>
            </tr>
          </thead>
          <tbody>
            {parts.map((p) => {
              const label = t("inspectionSplit.kindAlone", {
                part: inspectionTag(p),
              });
              return (
                <tr key={p.id} data-order-inspection={p.inspectionPart}>
                  <Td className="whitespace-nowrap font-medium">
                    {p.id === order.id ? (
                      label
                    ) : (
                      <TextLink href={`/app/orders/${p.id}`}>{label}</TextLink>
                    )}
                  </Td>
                  <Td className="text-right tabular-nums">
                    {num(pieces(p.id))}
                  </Td>
                  <Td>{situation(p)}</Td>
                </tr>
              );
            })}
            {left > 0 ? (
              <tr data-order-inspection-rest={left}>
                <Td className="whitespace-nowrap">
                  {order.id === ownerId ? (
                    t("inspectionSplit.rest")
                  ) : (
                    <TextLink href={`/app/orders/${ownerId}`}>
                      {t("inspectionSplit.rest")}
                    </TextLink>
                  )}
                </Td>
                <Td className="text-right tabular-nums">{num(left)}</Td>
                <Td>
                  <Badge tone="warning">
                    {t("inspectionSplit.list.inOrder")}
                  </Badge>
                </Td>
              </tr>
            ) : null}
          </tbody>
        </Table>
      </div>
    </Card>
  );
}
