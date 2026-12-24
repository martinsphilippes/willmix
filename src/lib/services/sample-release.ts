import "server-only";
import { getStore } from "@/lib/db";
import type { Order, Requirement, User } from "@/lib/db/schema";
import { requirementFlowFields } from "@/lib/milestones";
import { milestoneOfItem } from "@/lib/milestone-release";
import { SAMPLE_ORDER_KEY } from "@/lib/purchase-lanes";
import {
  sampleDestination,
  sampleOrderHash,
  type SampleLine,
  type SampleOrderDoc,
} from "@/lib/sample-order";
import { audit } from "./audit";

/*
 * Passo Amostra dos pedidos de amostras normais (dono, 23/12/2026;
 * docs/SAMPLE_FLOW.md, "A primeira inspeção abre a Amostra"): com a primeira
 * inspeção aprovada de uma entrega, as amostras 1 a 5 do mesmo Master control
 * entram no passo Amostra, e a Pré-produção e a Inspeção delas encerram, como
 * na emergencial. A entrega não entra.
 */

/**
 * O registro do que foi pedido na amostra, com o destino dela: abre os passos
 * da etapa Amostras desse destino. Já feito e não obrigatório.
 */
export async function recordOwnSample(
  user: User | null,
  order: Order,
  variantsOf: ReadonlyMap<string, number>,
): Promise<void> {
  const store = getStore();
  const [existing] = await store.list("requirements", {
    filter: { orderId: order.id, key: SAMPLE_ORDER_KEY },
    limit: 1,
  });
  if (existing) return;
  const destination = sampleDestination(order.sampleIndex);
  const items = await store.list("order_items", {
    filter: { orderId: order.id },
  });
  const lines: SampleLine[] = items
    .filter((i) => i.quantity > 0)
    .map((i) => ({
      itemId: i.id,
      productId: i.productId ?? null,
      name: i.name,
      variants: variantsOf.get(i.productId ?? "") ?? 1,
      quantity: i.quantity,
      // O pedido de amostras único, de antes dos cinco, vai aos dois lugares.
      ...(order.sampleIndex ? { destination } : {}),
    }));
  const at = new Date().toISOString();
  const doc: SampleOrderDoc = {
    status: "ordered",
    lines,
    note: `Amostra ${order.sampleUrgent ? "emergencial " : ""}${order.sampleIndex ?? ""} (${destination === "china" ? "agência na China" : "show room no Brasil"})`,
    at,
    userId: user?.id ?? "system",
    userName: user?.name ?? "Portal",
    hash: sampleOrderHash(order.id, "ordered", lines),
  };
  await store.create("requirements", {
    orderId: order.id,
    stageId: null,
    key: SAMPLE_ORDER_KEY,
    label: "Pedido de amostras definido (show room e agência na China)",
    type: "confirm",
    required: false,
    role: "operator",
    status: "done",
    value: JSON.stringify(doc),
    documentId: null,
    submittedByUserId: user?.id ?? null,
    submittedAt: at,
    note: null,
    ...(order.held && !order.sampleUrgent ? { held: true } : {}),
    ...requirementFlowFields("PACKAGING", SAMPLE_ORDER_KEY),
  });
}

const CLOSED_NOTE =
  "Encerrado pela primeira inspeção aprovada da entrega do mesmo Master control";

/** Marcos da amostra que a inspeção da entrega encerra (dono, 23/12/2026). */
const CLOSED_MILESTONES: readonly string[] = ["pre-production", "inspection"];

/**
 * Encerra o que falta da Pré-produção e da Inspeção da amostra liberada. A
 * que já inspecionou uma parte por conta própria termina a inspeção dela.
 * Devolve quantos itens fechou.
 */
export async function closeReleasedSample(
  user: User | null,
  order: Order,
  requirements: readonly Requirement[],
): Promise<number> {
  const open = requirements.filter((r) => {
    const key = milestoneOfItem(r);
    return r.status !== "done" && !!key && CLOSED_MILESTONES.includes(key);
  });
  if (!open.length) return 0;
  const store = getStore();
  const own = await store.list("orders", {
    filter: { splitOfOrderId: order.id },
    limit: 1,
  });
  if (own.length) return 0;
  const at = new Date().toISOString();
  await Promise.all(
    open.map((r) =>
      store.update("requirements", r.id, {
        status: "done",
        note: CLOSED_NOTE,
        submittedByUserId: user?.id ?? null,
        submittedAt: at,
      }),
    ),
  );
  await audit(
    user,
    "order.sample_closed_by_delivery",
    "order",
    order.id,
    `Pedido #${order.number}: Pré-produção e Inspeção encerradas pela inspeção da entrega`,
  );
  return open.length;
}

/**
 * Libera o passo Amostra das amostras normais que ainda não foram liberadas,
 * uma vez por pedido. A inspeção de uma amostra libera só ela mesma; a da
 * entrega (ou de uma inspeção parcial dela), todas.
 */
export async function releaseSampleOrders(
  inspected: Order,
  options: { shadow?: boolean; user?: User | null } = {},
): Promise<number> {
  const store = getStore();
  const samples = (
    await store.list("orders", {
      filter: { parentOrderId: inspected.parentOrderId!, sampleOrder: true },
    })
  ).filter(
    (o) =>
      !o.sampleUrgent &&
      !o.sampleReleasedAt &&
      o.status !== "CANCELLED" &&
      o.status !== "CLOSED" &&
      (!inspected.sampleOrder || o.id === inspected.id),
  );
  if (!samples.length) return 0;
  const { sampleProposal } = await import("./sample-order");
  const variants = new Map(
    (await sampleProposal(inspected.parentOrderId!)).map((l) => [
      l.productId ?? "",
      l.variants,
    ]),
  );
  const { adoptSamplePickupLanesFor } = await import("./sample-pickup");
  const { syncMilestones } = await import("./order-milestones");
  for (const sample of samples) {
    await recordOwnSample(options.user ?? null, sample, variants);
    // Gravada por último: se algo acima falhar, a próxima sincronização refaz.
    await store.update("orders", sample.id, {
      sampleReleasedAt: new Date().toISOString(),
    });
    await adoptSamplePickupLanesFor([sample.id]);
    await syncMilestones(sample.id, {
      shadow: options.shadow || !!sample.held,
      user: options.user,
    });
  }
  await audit(
    options.user ?? null,
    "order.samples_released",
    "order",
    inspected.parentOrderId!,
    `Pedido #${inspected.number} inspecionado: ${samples.map((o) => `#${o.number}`).join(", ")} no passo Amostra`,
  );
  return samples.length;
}

/**
 * As amostras liberadas que ainda estão no passo Produção, aberto pela regra
 * até 24/12/2026, saem dele (rodada de hora em hora; docs/SAMPLE_FLOW.md).
 */
export async function leaveSampleProduction(): Promise<number> {
  const store = getStore();
  const rows = await store.list("order_milestones", {
    filter: { key: "production", status: "active" },
  });
  if (!rows.length) return 0;
  const orders = (
    await store.list("orders", {
      filter: { id: [...new Set(rows.map((r) => r.orderId))] },
    })
  ).filter((o) => o.sampleOrder && o.sampleReleasedAt);
  const { syncMilestones } = await import("./order-milestones");
  for (const o of orders) await syncMilestones(o.id, { shadow: true });
  return orders.length;
}
