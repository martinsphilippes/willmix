import { type Translate } from "@/i18n";
import { canViewOrder } from "@/lib/auth/permissions";
import { getStore, type Order, type User } from "@/lib/db";
import { orderInStepHref, type FlowStep } from "@/lib/flow";
import {
  MILESTONE_KEYS,
  milestoneTitle,
  orderMilestoneText,
  type MilestoneKey,
} from "@/lib/milestones";
import { childKey, orderKindLabel, childSortKey } from "@/lib/order-kind";
import { Alert, Badge, Card, Empty, Table, Td, TextLink, Th } from "./ui";

/*
 * O passo aberto no Master control (dono, 23/12/2026; docs/FLOW_MENU.md,
 * "Master control nos passos da Produção"): do sinal em diante, quem passa
 * pelo passo é cada Entrega e cada Amostra. A tela diz isso e leva a elas,
 * no mesmo passo; nada se preenche nem se aprova no Master control.
 */
export async function MasterStepCard({
  user,
  order,
  step,
  t,
}: {
  user: User;
  order: Order;
  step: FlowStep;
  t: Translate;
}) {
  // De quem é o passo: das Entregas e Amostras (Master control), das
  // inspeções (pedido inspecionado em partes) ou do pedido (inspeção).
  const kind = order.splitOfOrderId
    ? "order"
    : order.splitDoneAt
      ? "inspections"
      : "master";
  const children = (
    await getStore().list("orders", {
      filter:
        kind === "order"
          ? { id: order.splitOfOrderId! }
          : kind === "inspections"
            ? { splitOfOrderId: order.id }
            : { parentOrderId: order.id },
    })
  )
    .filter((o) => o.status !== "CANCELLED" && canViewOrder(user, o))
    .sort((a, b) => childSortKey(a) - childSortKey(b));
  const situation = (o: Order) =>
    (MILESTONE_KEYS as readonly string[]).includes(o.milestoneKey ?? "")
      ? milestoneTitle(t, o.milestoneKey as MilestoneKey)
      : orderMilestoneText(t, o.status);
  return (
    <Card
      title={t(
        kind === "master" ? "masterStep.title" : `masterStep.${kind}.title`,
      )}
    >
      <div className="space-y-3" data-master-step={order.id}>
        <Alert tone="info">
          {t(
            kind === "master" ? "masterStep.text" : `masterStep.${kind}.text`,
            {
              n: order.number,
            },
          )}
        </Alert>
        {children.length ? (
          <Table dense>
            <thead>
              <tr>
                <Th>{t("purchaseRounds.col.order")}</Th>
                <Th>{t("masterStep.kind")}</Th>
                <Th>{t("masterStep.situation")}</Th>
              </tr>
            </thead>
            <tbody>
              {children.map((o) => (
                <tr key={o.id} data-master-step-child={childKey(o)}>
                  <Td className="whitespace-nowrap">
                    <TextLink href={orderInStepHref(step, o.id)}>
                      #{o.number}
                    </TextLink>
                  </Td>
                  <Td>{orderKindLabel(t, o) ?? t("masterStep.kind.order")}</Td>
                  <Td>
                    {o.held ? (
                      <Badge>{t("masterStep.held")}</Badge>
                    ) : (
                      situation(o)
                    )}
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <Empty>{t("flow.cases.empty")}</Empty>
        )}
      </div>
    </Card>
  );
}
