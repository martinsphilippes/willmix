import "server-only";
import { getStore, type Order } from "@/lib/db";
import { isOrderOpen } from "@/lib/order-status";
import { getSettings } from "@/lib/settings";
import {
  artLaneRequirements,
  itemIdOf,
  baseKeyOf,
  LANE_KEYS,
  RETIRED_ART_KEYS,
} from "@/lib/purchase-lanes";

/*
 * Um processo só para a arte (dono, 05/12/2026: "como pode fazer um processo
 * novo, tela nova e ainda existir um processo antigo?! A empresa é uma só";
 * docs/ARTWORK.md, "Um processo só"). O pedido aberto que ainda tem a arte do
 * pedido inteiro por fazer (o clássico e os vindos do Sankhya) ganha a arte
 * por produto: o fornecedor manda o die cut e a foto em alta, quem faz a arte
 * envia a de cada produto e a Wellmix aprova. A arte do pedido inteiro e a
 * aprovação do fornecedor pendentes deixam de ser obrigatórias e saem das
 * telas (`isRetiredInspectionItem`); o concluído fica como histórico. A
 * aprovação do material de arte pelo Comprador, pendente, também sai.
 * Nunca derruba a tela.
 */
export async function adoptArtLanes(order: Order): Promise<boolean> {
  try {
    if (!isOrderOpen(order.status)) return false;
    const store = getStore();
    const requirements = await store.list("requirements", {
      filter: { orderId: order.id },
    });
    const retire = requirements.filter(
      (r) =>
        RETIRED_ART_KEYS.includes(r.key) &&
        r.status !== "done" &&
        r.required !== false,
    );
    const wholeArt = requirements.find((r) => r.key === "art");
    // Só o pedido com a arte do pedido inteiro ainda por fazer ganha a arte
    // por produto; o resto só aposenta o que sobrou pendente.
    let created = 0;
    if (wholeArt && wholeArt.status !== "done") {
      const items = (
        await store.list("order_items", { filter: { orderId: order.id } })
      ).sort((a, b) => (a.createdAt ?? "").localeCompare(b.createdAt ?? ""));
      // Sem produtos: fica a arte do pedido (a mesma de antes, sem a
      // aprovação do fornecedor) até eles chegarem.
      if (!items.length)
        return await retireOnly(
          retire.filter((r) => r.key !== "art"),
          order.id,
        );
      const hasLanes = requirements.some(
        (r) => itemIdOf(r.key) && baseKeyOf(r.key) === LANE_KEYS.art,
      );
      if (!hasLanes) {
        const settings = await getSettings();
        const { artRole } = await import("@/lib/workflow/templates");
        const { requirementFlowFields } = await import("@/lib/milestones");
        // A agência do pedido; sem ela, a Wellmix (dono, 05/12/2026).
        const role = artRole(order, settings.agencyValidationEnabled);
        for (const t of artLaneRequirements(
          items.map((i) => ({ id: i.id, name: i.name })),
          role,
        )) {
          await store.create("requirements", {
            orderId: order.id,
            stageId: null,
            key: t.key,
            label: t.label,
            type: t.type,
            required: true,
            role: t.role,
            status: "pending",
            value: null,
            documentId: null,
            submittedByUserId: null,
            submittedAt: null,
            note: null,
            held: order.held === true ? true : null,
            ...requirementFlowFields("PACKAGING", t.key),
          });
          created++;
        }
      }
    }
    return (await retireOnly(retire, order.id)) || created > 0;
  } catch (error) {
    console.error("adoptArtLanes", order.id, error);
    return false;
  }
}

async function retireOnly(
  retire: { id: string }[],
  orderId: string,
): Promise<boolean> {
  const store = getStore();
  for (const r of retire)
    await store.update("requirements", r.id, {
      required: false,
      note: "Substituído pela arte por produto (um processo só, 05/12/2026)",
    });
  const { syncMilestones } = await import("./order-milestones");
  await syncMilestones(orderId);
  return retire.length > 0;
}

/** Os pedidos de uma lista que ainda têm a arte do pedido inteiro ou uma aprovação antiga pendente. */
export async function adoptArtLanesFor(orderIds: readonly string[]) {
  const ids = [...new Set(orderIds.filter(Boolean))];
  if (!ids.length) return 0;
  const store = getStore();
  const stale = await store
    .list("requirements", {
      filter: { orderId: ids, key: [...RETIRED_ART_KEYS] },
    })
    .catch(() => []);
  const pending = [
    ...new Set(
      stale
        .filter((r) => r.status !== "done" && r.required !== false)
        .map((r) => r.orderId),
    ),
  ];
  if (!pending.length) return 0;
  const orders = await store.list("orders", { filter: { id: pending } });
  let n = 0;
  for (const order of orders) if (await adoptArtLanes(order)) n++;
  return n;
}

/**
 * Todos os pedidos com a arte do pedido inteiro ou uma aprovação antiga
 * pendente (job diário dos lembretes): a conversão não espera alguém abrir
 * a tela.
 */
export async function adoptAllArtLanes() {
  const store = getStore();
  const stale = await store.list("requirements", {
    filter: { key: [...RETIRED_ART_KEYS] },
  });
  return adoptArtLanesFor(
    stale
      .filter((r) => r.status !== "done" && r.required !== false)
      .map((r) => r.orderId),
  );
}
