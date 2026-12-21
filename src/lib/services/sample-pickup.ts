import "server-only";
import { getStore } from "@/lib/db";
import type { Order, User } from "@/lib/db/schema";
import {
  LANE_KEYS,
  RETIRED_SAMPLE_PHOTO_KEYS,
  baseKeyOf,
  itemIdOf,
  laneKey,
} from "@/lib/purchase-lanes";
import { titleWithName } from "@/lib/placeholder-name";

/*
 * Retirada das amostras por produto (dono, 18/12/2026; docs/SAMPLE_FLOW.md,
 * "Retirada por produto"): no pedido de amostras, cada produto tem a data da
 * retirada, que o fornecedor informa na tabela de produtos do passo Amostra
 * (`sample_pickup__<item do pedido>`, um item do marco Amostras). Com todas
 * as datas informadas, o passo "Retirada das amostras" do pedido
 * (`samples_picked`) fecha sozinho com a data mais tarde, e os envios ao
 * Brasil e à China abrem como sempre.
 *
 * Fotos da amostra e aprovação (dono, 20/12/2026; docs/SAMPLE_FLOW.md,
 * "Fotos da amostra e aprovação"): além da data, cada produto tem as fotos
 * que o fornecedor carrega (`sampleMediaSpecs`) e a aprovação da Wellmix
 * ou do GP do book. O passo "Retirada das amostras" só fecha com as datas e
 * a aprovação de todos os produtos: sem ela, o passo seguinte não abre.
 */

const STEP = "production/sample";
const MILESTONE = "samples";
const LABEL = "Data da retirada das amostras";

/** Um item por produto: a chave, o rótulo, o tipo, o dono e se é obrigatório. */
interface LaneSpec {
  base: string;
  label: string;
  type: "date" | "photo" | "file" | "approval";
  role: "supplier" | "operator";
  required: boolean;
}

const PICKUP: LaneSpec = {
  base: LANE_KEYS.samplePickup,
  label: LABEL,
  type: "date",
  role: "supplier",
  required: true,
};
const REVIEW: LaneSpec = {
  base: LANE_KEYS.sampleReview,
  label: "Aprovação da amostra",
  type: "approval",
  role: "operator",
  required: true,
};

/**
 * As fotos (e o vídeo) da amostra de cada produto (dono, 20/12/2026, "Fotos
 * pedidas na amostra"): a emergencial pede a balança, a balança com água (se
 * houver, para validar os ml), as caixas com os itens dentro, numeradas, e o
 * vídeo; a amostra de sempre pede as mesmas e a foto da embalagem. A foto da
 * caixa e a de fora da caixa (o pedido de antes) deixam de ser pedidas
 * também no pedido aberto (dono, 21/12/2026): a enviada fica à vista.
 */
export function sampleMediaSpecs(
  order: Pick<Order, "sampleUrgent">,
): LaneSpec[] {
  const urgent: LaneSpec[] = [
    {
      base: LANE_KEYS.samplePhotoScale,
      label: "Foto do produto na balança",
      type: "photo",
      role: "supplier",
      required: true,
    },
    {
      base: LANE_KEYS.samplePhotoWater,
      label: "Foto na balança com água, se houver (para validar os ml)",
      type: "photo",
      role: "supplier",
      required: false,
    },
    {
      base: LANE_KEYS.samplePhotoNumbered,
      label: "Foto das caixas com os itens dentro, numeradas",
      type: "photo",
      role: "supplier",
      required: true,
    },
    {
      base: LANE_KEYS.sampleVideo,
      label: "Vídeo do produto",
      type: "file",
      role: "supplier",
      required: true,
    },
  ];
  if (order.sampleUrgent) return urgent;
  return [
    ...urgent.slice(0, 3),
    {
      base: LANE_KEYS.samplePhotoPackage,
      label: "Foto da embalagem",
      type: "photo",
      role: "supplier",
      required: true,
    },
    ...urgent.slice(3),
  ];
}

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
      // As fotos e a aprovação só entram enquanto a retirada não fechou (o
      // pedido que já passou dela não volta a esperar).
      const [picked] = await store.list("import_steps", {
        filter: { orderId: order.id, key: "samples_picked" },
        limit: 1,
      });
      const specs = [
        PICKUP,
        ...(picked?.value ? [] : [...sampleMediaSpecs(order), REVIEW]),
      ];
      // A foto da caixa e a de fora da caixa (as de antes) deixam de ser
      // pedidas (dono, 21/12/2026): no pedido aberto, a que não foi enviada
      // vira não obrigatória e some (`isRetiredSamplePhoto`).
      let retired = 0;
      if (!picked?.value)
        for (const r of requirements)
          if (
            RETIRED_SAMPLE_PHOTO_KEYS.includes(baseKeyOf(r.key)) &&
            itemIdOf(r.key) &&
            r.status !== "done" &&
            r.required !== false
          ) {
            await store.update("requirements", r.id, {
              required: false,
            } as never);
            retired++;
          }
      const missing = items.flatMap((item) =>
        specs
          .filter((spec) => !keys.has(laneKey(spec.base, item.id)))
          .map((spec) => ({ item, spec })),
      );
      if (!missing.length && !retired) continue;
      const stageId = requirements.find((r) => r.stageId)?.stageId ?? null;
      for (const { item, spec } of missing) {
        await store.create("requirements", {
          orderId: order.id,
          stageId,
          key: laneKey(spec.base, item.id),
          label: titleWithName(spec.label, item.name),
          type: spec.type,
          required: spec.required,
          role: spec.role,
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
 * Uma data da retirada foi informada (ou uma amostra aprovada): com a data
 * e a aprovação de todos os produtos, o passo
 * "Retirada das amostras" do pedido é enviado com a data mais tarde (ou
 * atualizado, se uma data mudou). O que o passo ainda não aceita (amostras
 * fechadas, outro anterior) fica para depois; nunca derruba o envio da data.
 */
export async function afterSamplePickup(
  user: User,
  order: Order,
  key: string,
): Promise<void> {
  const base = baseKeyOf(key);
  if (
    (base !== LANE_KEYS.samplePickup && base !== LANE_KEYS.sampleReview) ||
    !itemIdOf(key)
  )
    return;
  await closeSamplePickupIfReady(user, order);
}

/**
 * Fecha a retirada das amostras (`samples_picked`) com a data mais tarde,
 * quando todo produto tem a data e a aprovação das fotos e, desde
 * 21/12/2026 (docs/INSPECTION_SHEET.md, seção 11), as caixas e os dados de
 * envio do pedido estão aprovados.
 */
export async function closeSamplePickupIfReady(
  user: User,
  order: Order,
): Promise<void> {
  try {
    const store = getStore();
    const all = await store.list("requirements", {
      filter: { orderId: order.id },
    });
    const lanes = all.filter(
      (r) => baseKeyOf(r.key) === LANE_KEYS.samplePickup,
    );
    if (!lanes.length || lanes.some((r) => r.status !== "done" || !r.value))
      return;
    // A amostra de cada produto aprovada (dono, 20/12/2026): sem isso, o
    // passo seguinte não abre.
    if (
      all.some(
        (r) =>
          baseKeyOf(r.key) === LANE_KEYS.sampleReview && r.status !== "done",
      )
    )
      return;
    // As caixas e os dados de envio aprovados (dono, 21/12/2026).
    const { orderShippingStatus } = await import("./order-shipping");
    if ((await orderShippingStatus(order.id)) !== "approved") return;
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
    console.error("closeSamplePickupIfReady", order.id, error);
  }
}
