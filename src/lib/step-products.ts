import { LANE_KEYS, baseKeyOf, itemIdOf } from "./purchase-lanes";

/*
 * Pedido, depois produto (dono, 05/12/2026: "não estamos respeitando os
 * padrões de visão no nível de pedido e depois produto para resolver produto
 * a produto"; docs/FLOW_MENU.md, seção de mesmo nome). Nos passos Material
 * de arte, Arte e Certificação, cada produto do pedido tem os seus itens (as
 * raias `<item>__<item do pedido>`): a lista do passo mostra uma linha por
 * pedido, o pedido mostra uma linha por produto com cada item numa coluna, e
 * o produto abre só o dele, como em Consulta.
 */

/** Os itens de cada produto, na ordem do passo. */
export const STEP_PRODUCT_LANES: Readonly<Record<string, readonly string[]>> = {
  "order/art-material": [
    LANE_KEYS.dieCut,
    LANE_KEYS.hdPhoto,
    LANE_KEYS.moq,
    LANE_KEYS.leadTime,
  ],
  "order/art": [LANE_KEYS.art, LANE_KEYS.artReview, LANE_KEYS.artFinal],
  "order/certification": [LANE_KEYS.certificate],
};

/** Os itens por produto do passo; nulo nos passos sem produto. */
export const stepProductLanes = (stepId: string): readonly string[] | null =>
  STEP_PRODUCT_LANES[stepId] ?? null;

/**
 * Situação de um item do produto para quem vê: feito, devolvido, a fazer (é
 * dele e já pode), esperando outro item, pendente (de outra pessoa) ou sem o
 * item.
 */
export type LaneState =
  "done" | "rejected" | "todo" | "pending" | "waiting" | "none";

export function laneState(
  r: { status: string } | null | undefined,
  options: { mine: boolean; waiting: boolean },
): LaneState {
  if (!r) return "none";
  if (r.status === "done") return "done";
  if (options.waiting) return "waiting";
  if (r.status === "rejected") return options.mine ? "todo" : "rejected";
  return options.mine ? "todo" : "pending";
}

export const LANE_TONE: Record<
  LaneState,
  "success" | "danger" | "warning" | "info" | "neutral"
> = {
  done: "success",
  rejected: "danger",
  todo: "warning",
  pending: "info",
  waiting: "neutral",
  none: "neutral",
};

/** Os itens por produto do passo nos itens do pedido (chave da raia → item). */
export function laneRequirements<T extends { key: string }>(
  stepId: string,
  requirements: readonly T[],
): Map<string, Map<string, T>> {
  const lanes = stepProductLanes(stepId) ?? [];
  const out = new Map<string, Map<string, T>>();
  for (const r of requirements) {
    const item = itemIdOf(r.key);
    const base = baseKeyOf(r.key);
    if (!item || !lanes.includes(base)) continue;
    const row = out.get(item) ?? new Map<string, T>();
    row.set(base, r);
    out.set(item, row);
  }
  return out;
}

/** Quantos itens de cada raia estão feitos no pedido (para a lista do passo). */
export function laneProgress(
  stepId: string,
  requirements: readonly { key: string; status: string }[],
): { lane: string; done: number; total: number }[] {
  const byItem = laneRequirements(stepId, requirements);
  return (stepProductLanes(stepId) ?? []).flatMap((lane) => {
    let done = 0;
    let total = 0;
    for (const row of byItem.values()) {
      const r = row.get(lane);
      if (!r) continue;
      total++;
      if (r.status === "done") done++;
    }
    return total ? [{ lane, done, total }] : [];
  });
}
