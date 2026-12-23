import { isRetiredInspectionItem } from "@/lib/purchase-lanes";
import type { Order, Requirement } from "@/lib/db/schema";
import {
  MILESTONES,
  contractFirst,
  depsOf,
  isOffFlowItem,
  milestoneOfStep,
  milestoneOfStoredItem,
  type MilestoneKey,
  type MilestoneState,
  type MilestoneView,
  type StoredItem,
} from "@/lib/milestones";
import { isOrderOpen } from "@/lib/order-status";
import { isRoundsParent } from "@/lib/purchase-rounds";
import { canCompleteLater } from "@/lib/workflow/templates";

/*
 * Fase 5d (docs/MILESTONES.md): o motor libera os itens pelos marcos. Um
 * item pode ser enviado ou decidido quando o marco dele não está
 * "aguardando" (as dependências do mapa, `MILESTONES[].deps`, concluídas
 * pelas obrigatórias). Fase 5g: sem etapas; o item anda pelo marco gravado.
 *
 * Regra pura: as telas, as Pendências e o servidor usam a mesma.
 */

/** O que a liberação lê: a situação de cada marco (fase 5g: sem etapas). */
export interface MilestoneRelease {
  states: ReadonlyMap<MilestoneKey, MilestoneState>;
}

/** Monta a liberação a partir dos marcos calculados. */
export function releaseOf(
  views: readonly Pick<MilestoneView, "key" | "state">[],
): MilestoneRelease {
  return { states: new Map(views.map((v) => [v.key, v.state])) };
}

/**
 * Pedido pai de uma programação de compra (docs/PURCHASE_SCHEDULE.md): anda
 * só pelos marcos 1 a 4 (pedido novo, certificação, material de arte e
 * arte); contrato em diante é de cada rodada.
 */
export const ROUNDS_PARENT_MILESTONES: readonly MilestoneKey[] = [
  "new-order",
  "certification",
  "art-material",
  "art",
];

/**
 * Marcos que existem no Master control (dono, 23/12/2026): os dele e o
 * contrato (o de uma entrega). Do sinal em diante (produção, inspeção,
 * booking, embarque...), quem anda é cada Entrega e cada Amostra; no Master
 * control a quantidade é só gerencial.
 */
export const PARENT_OWN_MILESTONES: readonly MilestoneKey[] = [
  ...ROUNDS_PARENT_MILESTONES,
  "contract",
];

/**
 * Marcos da inspeção (dono, 23/12/2026; docs/FREIGHT_BOOKING.md, seção 7):
 * cada inspeção de um pedido inspecionado em partes vai à Produção e ao
 * Booking ao mesmo tempo e anda sozinha até o recebimento; o que vem antes é
 * do pedido.
 */
export const INSPECTION_MILESTONES: readonly MilestoneKey[] = [
  "production",
  "booking",
  "loading",
  "shipment",
  "customs",
  "invoice-transport",
  "delivery",
];

/** O que a regra dos passos lê do pedido. */
export type StepOwner = Partial<
  Pick<Order, "purchaseRounds" | "splitOfOrderId" | "splitDoneAt">
>;

/** Esta linha é uma inspeção de um pedido, não um pedido. */
export const isInspection = (order: StepOwner): boolean =>
  !!order.splitOfOrderId;

/**
 * O marco é do pedido? O Master control tem só os dele; a inspeção, da
 * Produção em diante; o pedido todo inspecionado em partes, até as Amostras.
 */
export function orderHasMilestone(
  order: StepOwner,
  key: MilestoneKey,
): boolean {
  if (isInspection(order)) return INSPECTION_MILESTONES.includes(key);
  if (isRoundsParent(order)) return PARENT_OWN_MILESTONES.includes(key);
  return !order.splitDoneAt || !INSPECTION_MILESTONES.includes(key);
}

/** O pedido passa pelo passo? (`orderHasMilestone`; fora dos marcos, sim.) */
export function orderHasStep(order: StepOwner, step: string): boolean {
  const key = milestoneOfStep(step);
  return !key || orderHasMilestone(order, key);
}

/** Marco do item: o gravado (fase 5b); sem ele, pelo passo ou pela chave (fase 5g). */
export const milestoneOfItem = (r: StoredItem): MilestoneKey | null =>
  milestoneOfStoredItem(r);

/**
 * O item está liberado (pode ser enviado, trocado ou decidido agora)?
 *
 * - pedido encerrado ou cancelado: não (a etapa cancelada era a do pedido
 *   cancelado);
 * - item do pagamento antigo ao fornecedor (fora do fluxo,
 *   `isOffFlowItem`): não (a etapa dele concluía na hora; o pagamento vive
 *   em Contas a pagar);
 * - dado do Embarque que ainda dá para completar depois (`canCompleteLater`,
 *   com o marco Embarque concluído): sim, como antes;
 * - pedido pai da programação de compra: só os marcos 1 a 4;
 * - o resto: o marco do item em andamento ou concluído (não "aguardando");
 *   o obrigatório já feito só enquanto nenhum marco que depende do dele
 *   começou.
 */
export function requirementReleased(
  order: Pick<Order, "status"> & StepOwner & Partial<Pick<Order, "flow">>,
  requirement: Pick<Requirement, "key" | "required"> & {
    step?: string | null;
    milestoneKey?: string | null;
    status?: Requirement["status"];
  },
  release: MilestoneRelease,
): boolean {
  if (!isOrderOpen(order.status)) return false;
  if (isOffFlowItem(requirement)) return false;
  // Item antigo da Inspeção substituído pelo relatório por produto.
  if (isRetiredInspectionItem(requirement)) return false;
  if (
    !order.splitDoneAt &&
    canCompleteLater(requirement, release.states.get("shipment"), order)
  )
    return true;
  const key = milestoneOfItem(requirement);
  if (!key || !orderHasMilestone(order, key)) return false;
  if (isRoundsParent(order) && !ROUNDS_PARENT_MILESTONES.includes(key))
    return false;
  const state = release.states.get(key);
  if (state !== "active" && state !== "done") return false;
  // Obrigatório já feito: só se refaz enquanto os marcos que dependem do
  // dele não começaram (como antes, enquanto a etapa estava aberta); depois,
  // só por uma reprovação ou reabertura.
  if (requirement.status === "done" && requirement.required)
    return !MILESTONES.some((d) => {
      if (!depsOf(d.key, contractFirst(order)).includes(key)) return false;
      // A Embalagem segue aberta com o Artwork pronto em andamento (o die cut
      // e a foto em alta ganham fotos a mais; antes de 17/12/2026 a arte não
      // dependia do marco).
      if (key === "art-material" && d.key === "art") return false;
      const next = release.states.get(d.key);
      return next === "active" || next === "done";
    });
  return true;
}
