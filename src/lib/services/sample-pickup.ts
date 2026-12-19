import "server-only";
import { getStore } from "@/lib/db";
import type { Order, User } from "@/lib/db/schema";
import { LANE_KEYS, baseKeyOf, itemIdOf, laneKey } from "@/lib/purchase-lanes";
import { titleWithName } from "@/lib/placeholder-name";

/*
 * Retirada das amostras por produto (dono, 18/12/2026; docs/SAMPLE_FLOW.md,
 * "Retirada por produto"): no pedido de amostras, cada produto tem a data da
 * retirada, que o fornecedor informa na tabela de produtos do passo Amostra
 * (`sample_pickup__<item do pedido>`, um item do marco Amostras). Com todas
 * as datas informadas, o passo "Retirada das amostras" do pedido
 * (`samples_picked`) fecha sozinho com a data mais tarde, e os envios ao
 * Brasil e à China abrem como sempre.
 */

const STEP = "production/sample";
const MILESTONE = "samples";
const LABEL = "Data da retirada das amostras";

const closed = (order: Order) =>
  order.status === "CANCELLED" || order.status === "CLOSED";

/** O pedido tem a retirada por produto? Só o pedido de amostras. */
export const hasSamplePickup = (order: Pick<Order, "sampleOrder" | "flow">) =>
  !!order.sampleOrder && order.flow === "supplier_request";

/**
 * O pedido de amostras ganha o item da retirada de cada produto que ainda
 * não tem (os já abertos, ao abrir o passo; os novos, quando nascem). Nunca
 * derruba a tela.
 */
export async function adoptSamplePickupLanesFor(
  orderIds: readonly string[],
): Promise<number> {
  const ids = [...new Set(orderIds.filter(Boolean))];
  if (!ids.length) return 0;
  try {
    const store = getStore();
    const orders = (await store.list("orders", { filter: { id: ids } })).filter(
      (o) => hasSamplePickup(o) && !closed(o),
    );
    let created = 0;
    for (const order of orders) {
      const [items, requirements] = await Promise.all([
        store.list("order_items", { filter: { orderId: order.id } }),
        store.list("requirements", { filter: { orderId: order.id } }),
      ]);
      const keys = new Set(requirements.map((r) => r.key));
      const missing = items.filter(
        (i) => !keys.has(laneKey(LANE_KEYS.samplePickup, i.id)),
      );
      if (!missing.length) continue;
      const stageId = requirements.find((r) => r.stageId)?.stageId ?? null;
      for (const item of missing) {
        await store.create("requirements", {
          orderId: order.id,
          stageId,
          key: laneKey(LANE_KEYS.samplePickup, item.id),
          label: titleWithName(LABEL, item.name),
          type: "date",
          required: true,
          role: "supplier",
          status: "pending",
          value: null,
          documentId: null,
          submittedByUserId: null,
          submittedAt: null,
          note: null,
          held: order.held ? true : null,
          step: STEP,
          milestoneKey: MILESTONE,
        } as never);
        created++;
      }
      const { syncMilestones } = await import("./order-milestones");
      await syncMilestones(order.id, { shadow: !!order.held }).catch(
        () => undefined,
      );
    }
    return created;
  } catch (error) {
    console.error("adoptSamplePickupLanesFor", error);
    return 0;
  }
}

/**
 * Uma data da retirada foi informada: com a de todos os produtos, o passo
 * "Retirada das amostras" do pedido é enviado com a data mais tarde (ou
 * atualizado, se uma data mudou). O que o passo ainda não aceita (amostras
 * fechadas, outro anterior) fica para depois; nunca derruba o envio da data.
 */
export async function afterSamplePickup(
  user: User,
  order: Order,
  key: string,
): Promise<void> {
  if (baseKeyOf(key) !== LANE_KEYS.samplePickup || !itemIdOf(key)) return;
  try {
    const store = getStore();
    const lanes = (
      await store.list("requirements", { filter: { orderId: order.id } })
    ).filter((r) => baseKeyOf(r.key) === LANE_KEYS.samplePickup);
    if (!lanes.length || lanes.some((r) => r.status !== "done" || !r.value))
      return;
    const last = lanes
      .map((r) => String(r.value).slice(0, 10))
      .sort()
      .at(-1)!;
    const [current] = await store.list("import_steps", {
      filter: { orderId: order.id, key: "samples_picked" },
      limit: 1,
    });
    if (current?.value === last) return;
    const { submitStep } = await import("./import-flow");
    await submitStep(user, order.id, "samples_picked", { value: last });
  } catch (error) {
    console.error("afterSamplePickup", order.id, error);
  }
}
