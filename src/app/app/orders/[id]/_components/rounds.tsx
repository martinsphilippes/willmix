import Link from "next/link";
import type { Translate } from "@/i18n";
import type { Order } from "@/lib/db/schema";
import { getStore } from "@/lib/db";
import { isRoundsParent } from "@/lib/purchase-rounds";
import { todayIso } from "@/lib/workflow/request-schedule";
import { OrderRoundsCard } from "@/components/purchase-rounds";
import { Alert, Card } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import {
  adoptSampleOrderAction,
  spawnRoundsAction,
} from "../../../actions/purchase-rounds";

/*
 * Programação de compra no pedido (docs/PURCHASE_SCHEDULE.md): no pai, as
 * rodadas com o pedido filho de cada uma; no filho, de que rodada ele é e o
 * link para o pai. Nada nos pedidos sem programação.
 */
export async function OrderRoundsSection({
  order,
  wellmix,
  spawned,
  t,
}: {
  order: Order;
  wellmix: boolean;
  /** Retorno do botão "Gerar as rodadas do dia" (?rounds=N). */
  spawned: number | null;
  t: Translate;
}) {
  const store = getStore();
  if (order.parentOrderId) {
    const parent = await store.get("orders", order.parentOrderId);
    if (!parent) return null;
    return (
      <div className="mb-3" data-order-round-of={parent.id}>
        <Alert tone="info">
          {order.sampleOrder
            ? t("purchaseRounds.order.sampleOf")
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
  const [children, products, prep, sampleChild] = await Promise.all([
    childIds.length
      ? store.list("orders", { filter: { id: childIds } })
      : Promise.resolve([] as Order[]),
    store.list("products", { filter: { id: productIds } }),
    // Fase 5g: a Preparação do pai pelos marcos 1 a 4 (sem etapas).
    import("@/lib/services/milestones").then((m) => m.milestonesOf(order)),
    // O pedido de amostras filho do pai (dono, 17/12/2026).
    order.samplesApart
      ? import("@/lib/services/purchase-rounds").then((m) =>
          m.sampleOrderOf(order.id),
        )
      : Promise.resolve(null),
  ]);
  const today = todayIso();
  const preparationDone = prep
    .slice(0, 4)
    .every((v) => v.state === "done" || v.state === "na");
  const due = rounds.some((r) => !r.orderId && r.expectedAt <= today);
  return (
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
        today={today}
        preparationDone={preparationDone}
        t={t}
        action={
          wellmix && due && preparationDone && order.status !== "CANCELLED" ? (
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
        <p className="mt-3 text-sm text-zinc-700" data-order-sample-child>
          {sampleChild ? (
            <>
              {t("purchaseRounds.order.sampleChild")}{" "}
              <Link
                href={`/app/orders/${sampleChild.id}`}
                className="font-medium underline underline-offset-2"
                data-order-sample-child-link={sampleChild.id}
              >
                #{sampleChild.number}
              </Link>
              {order.sankhyaCode && !sampleChild.sankhyaCode ? (
                <span className="block text-xs text-amber-700">
                  {t("purchaseRounds.order.sampleNotInErp")}
                </span>
              ) : null}
            </>
          ) : (
            t("purchaseRounds.order.sampleNone")
          )}
        </p>
      ) : null}
    </Card>
  );
}
