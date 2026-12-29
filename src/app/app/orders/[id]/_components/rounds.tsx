import Link from "next/link";
import type { Translate } from "@/i18n";
import type { Order } from "@/lib/db/schema";
import { getStore } from "@/lib/db";
import { isRoundsParent } from "@/lib/purchase-rounds";
import {} from "@/lib/workflow/request-schedule";
import { OrderRoundsCard } from "@/components/purchase-rounds";
import { Alert, Card } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import {
  adoptSampleOrderAction,
  spawnRoundsAction,
  spawnUrgentSamplesAction,
  splitSampleOrderAction,
} from "../../../actions/purchase-rounds";
import { childKindLabel, inspectionTag } from "@/lib/order-kind";
import { MasterOverview } from "./master-overview";
import { brasiliaDay } from "@/lib/dates";

/*
 * Programação de compra no pedido (docs/PURCHASE_SCHEDULE.md): no pai, as
 * rodadas com o pedido filho de cada uma; no filho, de que rodada ele é e o
 * link para o pai. Nada nos pedidos sem programação.
 */
export async function OrderRoundsSection({
  order,
  wellmix,
  canGenerate = false,
  showPrice = false,
  spawned,
  t,
}: {
  order: Order;
  wellmix: boolean;
  /** Gera pedido de compra (`purchaseOrder.generate`): amostras emergenciais e divisão. */
  canGenerate?: boolean;
  /** Preço de compra do pedido (`canSeeOrderPurchasePrice`): na visão geral. */
  showPrice?: boolean;
  /** Retorno do botão "Gerar as rodadas do dia" (?rounds=N). */
  spawned: number | null;
  t: Translate;
}) {
  const store = getStore();
  // A inspeção leva ao pedido dela, não ao Master control.
  if (order.splitOfOrderId) {
    return (
      <div className="mb-3" data-order-inspection-of={order.splitOfOrderId}>
        <Alert tone="info">
          <Link
            href={`/app/orders/${order.splitOfOrderId}`}
            className="font-medium underline underline-offset-2"
          >
            {t("inspectionSplit.partOf", {
              part: inspectionTag(order),
              n: order.number,
            })}
          </Link>
        </Alert>
      </div>
    );
  }
  if (order.parentOrderId) {
    const parent = await store.get("orders", order.parentOrderId);
    if (!parent) return null;
    return (
      <div className="mb-3" data-order-round-of={parent.id}>
        <Alert tone="info">
          {order.sampleOrder
            ? t("purchaseRounds.order.sampleOf", {
                kind: childKindLabel(t, order),
              })
            : t("purchaseRounds.order.childOf", {
                n: order.roundIndex ?? "—",
                rounds: parent.purchaseRounds?.length ?? "—",
              })}
          {" · "}
          <Link
            href={`/app/orders/${parent.id}`}
            className="font-medium underline underline-offset-2"
          >
            {t("purchaseRounds.order.parentLink", { n: parent.number })}
          </Link>
        </Alert>
      </div>
    );
  }
  if (!isRoundsParent(order)) return null;
  const rounds = order.purchaseRounds!;
  const childIds = rounds.map((r) => r.orderId).filter((x): x is string => !!x);
  const productIds = [
    ...new Set(rounds.flatMap((r) => r.items.map((i) => i.productId))),
  ];
  const [children, products, prep, sampleChildren, settings, starts] =
    await Promise.all([
      childIds.length
        ? store.list("orders", { filter: { id: childIds } })
        : Promise.resolve([] as Order[]),
      store.list("products", { filter: { id: productIds } }),
      // Fase 5g: a Preparação do pai pelos marcos 1 a 4 (sem etapas).
      import("@/lib/services/milestones").then((m) => m.milestonesOf(order)),
      // Os pedidos de amostra filhos do pai (dono, 17/12/2026: cinco, e mais
      // cinco emergenciais).
      order.samplesApart
        ? import("@/lib/services/purchase-rounds").then((m) =>
            m.sampleOrdersOf(order.id),
          )
        : Promise.resolve([] as Order[]),
      import("@/lib/settings").then((m) => m.getSettings()),
      import("@/lib/services/purchase-rounds").then((m) =>
        m.roundStarts(order),
      ),
    ]);
  const urgentDone = sampleChildren.some((o) => o.sampleUrgent);
  const canUrgent =
    canGenerate &&
    order.status !== "CANCELLED" &&
    sampleChildren.length > 0 &&
    !urgentDone;
  const today = brasiliaDay();
  const preparationDone = prep
    .slice(0, 4)
    .every((v) => v.state === "done" || v.state === "na");
  const due = rounds.some(
    (r) => !r.orderId && (starts.get(r.index) ?? r.expectedAt) <= today,
  );
  return (
    <>
      {/* Visão geral do Master control (dono, 18/12/2026): todos os filhos
      juntos, para a Wellmix e o fornecedor. */}
      <div className="mb-4">
        <MasterOverview
          order={order}
          deliveries={children.filter((c) => !c.sampleOrder)}
          samples={sampleChildren}
          showPrice={showPrice}
          t={t}
        />
      </div>
      <Card title={t("purchaseRounds.order.parentTitle")}>
        {spawned !== null ? (
          <div className="mb-2">
            <Alert tone={spawned > 0 ? "success" : "info"}>
              {spawned > 0
                ? t("purchaseRounds.order.spawned", { n: spawned })
                : t("purchaseRounds.order.none")}
            </Alert>
          </div>
        ) : null}
        <OrderRoundsCard
          rounds={rounds}
          childOrders={
            new Map(
              children.map((c) => [c.id, { number: c.number, held: !!c.held }]),
            )
          }
          products={new Map(products.map((p) => [p.id, p.name]))}
          starts={starts}
          today={today}
          preparationDone={preparationDone}
          t={t}
          action={
            wellmix &&
            due &&
            preparationDone &&
            order.status !== "CANCELLED" ? (
              <form action={spawnRoundsAction}>
                <input type="hidden" name="orderId" value={order.id} />
                <SubmitButton
                  pendingText={t("purchaseRounds.order.spawnPending")}
                  data-order-rounds-spawn
                >
                  {t("purchaseRounds.order.spawn")}
                </SubmitButton>
              </form>
            ) : null
          }
        />
        {/* Pedido criado antes de 17/12/2026: gerar o pedido de amostras
        filho do pai, como na criação nova (dono, 17/12/2026). */}
        {!order.samplesApart &&
        wellmix &&
        order.importTerms &&
        order.status !== "CANCELLED" &&
        order.status !== "CLOSED" ? (
          <form
            action={adoptSampleOrderAction}
            className="mt-3 flex flex-wrap items-center gap-3"
            data-order-sample-adopt
          >
            <input type="hidden" name="orderId" value={order.id} />
            <SubmitButton
              variant="secondary"
              pendingText={t("purchaseRounds.order.spawnPending")}
            >
              {t("purchaseRounds.order.sampleAdopt")}
            </SubmitButton>
            <span className="text-xs text-zinc-500">
              {t("purchaseRounds.order.sampleAdoptHint")}
            </span>
          </form>
        ) : null}
        {order.samplesApart ? (
          <div className="mt-3 text-sm text-zinc-700" data-order-sample-child>
            {sampleChildren.length ? (
              <>
                <p className="font-medium text-zinc-900">
                  {t("purchaseRounds.order.samplesTitle")}
                </p>
                <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
                  {sampleChildren.map((child) => (
                    <li key={child.id}>
                      {childKindLabel(t, child)}:{" "}
                      <Link
                        href={`/app/orders/${child.id}`}
                        className="font-medium underline underline-offset-2"
                        data-order-sample-child-link={child.id}
                      >
                        #{child.number}
                      </Link>
                      {child.sampleEtd ? (
                        <span className="text-xs text-zinc-500">
                          {" "}
                          · ETD {child.sampleEtd}
                        </span>
                      ) : null}
                      {order.sankhyaCode && !child.sankhyaCode ? (
                        <span className="text-xs text-amber-700"> · ERP</span>
                      ) : null}
                    </li>
                  ))}
                </ul>
                {order.sankhyaCode &&
                sampleChildren.some((c) => !c.sankhyaCode) ? (
                  <span className="block text-xs text-amber-700">
                    {t("purchaseRounds.order.sampleNotInErp")}
                  </span>
                ) : null}
              </>
            ) : (
              t("purchaseRounds.order.sampleNone")
            )}
            {/* Pedido de amostras antigo, único: dividir em cinco (dono,
            17/12/2026). */}
            {canGenerate &&
            order.status !== "CANCELLED" &&
            sampleChildren.length === 1 &&
            !sampleChildren[0].sampleIndex ? (
              <form
                action={splitSampleOrderAction}
                className="mt-3 flex flex-wrap items-center gap-3"
                data-order-split-samples
              >
                <input type="hidden" name="orderId" value={order.id} />
                <SubmitButton
                  variant="secondary"
                  pendingText={t("purchaseRounds.order.spawnPending")}
                >
                  {t("purchaseRounds.order.split")}
                </SubmitButton>
                <span className="text-xs text-zinc-500">
                  {t("purchaseRounds.order.splitHint")}
                </span>
              </form>
            ) : null}
            {/* Amostras emergenciais (dono, 17/12/2026). */}
            {canUrgent ? (
              <form
                action={spawnUrgentSamplesAction}
                className="mt-3 flex flex-wrap items-center gap-3"
                data-order-urgent-samples
              >
                <input type="hidden" name="orderId" value={order.id} />
                <SubmitButton
                  variant="secondary"
                  pendingText={t("purchaseRounds.order.spawnPending")}
                >
                  {t("purchaseRounds.order.urgent")}
                </SubmitButton>
                <span className="text-xs text-zinc-500">
                  {t("purchaseRounds.order.urgentHint", {
                    days: settings.urgentSampleEtdDays ?? 3,
                  })}
                </span>
              </form>
            ) : null}
          </div>
        ) : null}
      </Card>
    </>
  );
}
