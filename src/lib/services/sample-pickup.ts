import "server-only";
import { getStore } from "@/lib/db";
import type { Order, User } from "@/lib/db/schema";
import {
  LANE_KEYS,
  baseKeyOf,
  isRetiredSampleItem,
  laneKey,
} from "@/lib/purchase-lanes";
import { titleWithName } from "@/lib/placeholder-name";

/*
 * Passo Amostra do pedido de amostras (docs/SAMPLE_FLOW.md, "Passo Amostra em
 * três blocos", dono, 22/12/2026): cada produto tem as fotos e o vídeo que o
 * fornecedor carrega (`sampleMediaSpecs`) e a aprovação da Wellmix ou do GP
 * do book; a data da retirada é uma por pedido, nos dados do pedido para o
 * booking (`order_shipping.pickupDate`); só o produto aprovado entra nas
 * caixas. Com todos aprovados e os dados e as caixas aprovados, o passo
 * "Retirada das amostras" do pedido (`samples_picked`) fecha sozinho com a
 * data informada.
 */

const STEP = "production/sample";
const MILESTONE = "samples";

/** Um item por produto: a chave, o rótulo, o tipo, o dono e se é obrigatório. */
interface LaneSpec {
  base: string;
  label: string;
  type: "photo" | "file" | "approval";
  role: "supplier" | "operator";
  required: boolean;
}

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
 * houver, para validar os ml) e o vídeo; a amostra de sempre pede as mesmas
 * e a foto da embalagem. As fotos das caixas vêm da Montagem de caixas
 * (dono, 22/12/2026).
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
      base: LANE_KEYS.sampleVideo,
      label: "Vídeo do produto",
      type: "file",
      role: "supplier",
      required: true,
    },
  ];
  if (order.sampleUrgent) return urgent;
  return [
    ...urgent.slice(0, 2),
    {
      base: LANE_KEYS.samplePhotoPackage,
      label: "Foto da embalagem",
      type: "photo",
      role: "supplier",
      required: true,
    },
    ...urgent.slice(2),
  ];
}

const closed = (order: Order) =>
  order.status === "CANCELLED" || order.status === "CLOSED";

/** O pedido tem as fotos e a aprovação por produto? Só o de amostras. */
export const hasSamplePickup = (order: Pick<Order, "sampleOrder" | "flow">) =>
  !!order.sampleOrder && order.flow === "supplier_request";

/**
 * O pedido de amostras ganha as fotos e a aprovação de cada produto que
 * ainda não as tem (os já abertos, ao abrir o passo; os novos, quando
 * nascem). Nunca derruba a tela.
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
      const specs = picked?.value ? [] : [...sampleMediaSpecs(order), REVIEW];
      // O que deixou de ser pedido por produto (as fotos das caixas e a data
      // da retirada): no pedido aberto, o que não foi enviado vira não
      // obrigatório e some (`isRetiredSampleItem`).
      let retired = 0;
      if (!picked?.value)
        for (const r of requirements)
          if (isRetiredSampleItem(r) && r.required !== false) {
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
 * Todos os pedidos de amostras abertos (a lista do passo e o job diário): o
 * que falta de cada produto entra sem esperar alguém abrir o pedido, e o
 * balão do menu conta (dono, 23/12/2026).
 */
export async function adoptAllSamplePickupLanes(): Promise<number> {
  const orders = await getStore().list("orders", {
    filter: { sampleOrder: true },
  });
  return adoptSamplePickupLanesFor(
    orders.filter((o) => !closed(o)).map((o) => o.id),
  );
}

/**
 * Os pedidos de amostras (e as inspeções deles) cuja amostra ainda não foi
 * validada: sem a retirada (`samples_picked`), que só fecha com os produtos,
 * os dados e as caixas aprovados. Não entram no Booking nem na Seleção de
 * Booking (dono, 24/12/2026; docs/SAMPLE_FLOW.md).
 */
export async function samplesToValidate(
  orders: readonly Pick<
    Order,
    "id" | "sampleOrder" | "flow" | "splitOfOrderId"
  >[],
): Promise<Set<string>> {
  const samples = orders.filter(hasSamplePickup);
  if (!samples.length) return new Set();
  const rootOf = (o: (typeof samples)[number]) => o.splitOfOrderId ?? o.id;
  const [{ importStepDone }, steps] = await Promise.all([
    import("./import-flow"),
    getStore().list("import_steps", {
      filter: {
        orderId: [...new Set(samples.map(rootOf))],
        key: "samples_picked",
      },
    }),
  ]);
  const validated = new Set(
    steps.filter((s) => importStepDone(s)).map((s) => s.orderId),
  );
  return new Set(
    samples.filter((o) => !validated.has(rootOf(o))).map((o) => o.id),
  );
}

/**
 * Fecha a retirada das amostras (`samples_picked`) com a data informada nos
 * dados do pedido para o booking, quando a amostra de todo produto está
 * aprovada e os dados e as caixas do pedido também (docs/INSPECTION_SHEET.md,
 * seção 11). O que o passo ainda não aceita fica para depois; nunca derruba
 * a aprovação que chamou.
 */
export async function closeSamplePickupIfReady(
  user: User,
  order: Order,
): Promise<void> {
  if (!hasSamplePickup(order)) return;
  try {
    const store = getStore();
    const reviews = (
      await store.list("requirements", { filter: { orderId: order.id } })
    ).filter((r) => baseKeyOf(r.key) === LANE_KEYS.sampleReview);
    if (!reviews.length || reviews.some((r) => r.status !== "done")) return;
    const { orderShippingOf } = await import("./order-shipping");
    const shipping = await orderShippingOf(order.id);
    if (shipping?.status !== "approved" || !shipping.pickupDate) return;
    const [current] = await store.list("import_steps", {
      filter: { orderId: order.id, key: "samples_picked" },
      limit: 1,
    });
    if (current?.value === shipping.pickupDate) return;
    const { submitStep } = await import("./import-flow");
    await submitStep(user, order.id, "samples_picked", {
      value: shipping.pickupDate,
      fromPartner: true,
    });
    // Validada, entra no Booking: a emergencial vai direto ao agente.
    const { syncMilestones } = await import("./order-milestones");
    await syncMilestones(order.id, { user });
    if (order.sampleUrgent) {
      const { ensureAirBookings } = await import("./freight-booking");
      await ensureAirBookings();
    }
  } catch (error) {
    console.error("closeSamplePickupIfReady", order.id, error);
  }
}
