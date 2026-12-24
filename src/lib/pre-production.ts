import type { Order, ProductionTrack, Requirement } from "@/lib/db/schema";
import { ACTIVITY_DUES } from "@/lib/activity-due";
import { isLeadTimeKey } from "@/lib/purchase-lanes";

/*
 * Pré-produção automática do pedido de compra (dono, 18/12/2026;
 * docs/PRODUCTION.md, seção de mesmo nome). Ninguém digita:
 * - início da produção = dia do pagamento do sinal + 1;
 * - ETD = início + prazo de produção declarado pelo fornecedor na Embalagem
 *   (o maior entre os produtos do pedido);
 * - prazo da inspeção = início + os dias das Configurações (padrão, 7).
 * O Supplier só dá ciência de que a produção começou. Regras puras.
 */

/** Dias do pagamento do sinal até o início da produção. */
export const PRODUCTION_START_AFTER_PAYMENT_DAYS = 1;

/**
 * O pedido segue a Pré-produção automática: pedido de compra que vai para a
 * fábrica (nunca o Master control nem a amostra emergencial).
 */
export const autoPreProduction = (
  order: Pick<Order, "flow" | "purchaseRounds" | "sampleUrgent">,
): boolean =>
  order.flow === "supplier_request" &&
  !order.purchaseRounds?.length &&
  !order.sampleUrgent;

/**
 * O passo Produção (depois da Inspeção) e os acompanhamentos de 5, 15 e 25
 * dias são da Entrega: a amostra, normal ou emergencial, vai do passo Amostra
 * direto à Solicitação de Container (dono, 24/12/2026; docs/SAMPLE_FLOW.md).
 */
export const passesProduction = (order: Pick<Order, "sampleOrder">): boolean =>
  !order.sampleOrder;

/**
 * Prazo de produção do pedido, em dias: o maior entre os declarados pelo
 * fornecedor na Embalagem (`lead_time_confirmed__<item>`). Sem nenhum: nulo.
 */
export function leadTimeDaysOf(
  requirements: readonly Pick<Requirement, "key" | "status" | "value">[],
): number | null {
  let best: number | null = null;
  for (const r of requirements) {
    if (!isLeadTimeKey(r.key) || r.status !== "done") continue;
    const n = Number(String(r.value ?? "").replace(",", "."));
    if (!Number.isFinite(n) || n <= 0) continue;
    if (best === null || n > best) best = n;
  }
  return best === null ? null : Math.ceil(best);
}

/**
 * O que faltou de uma inspeção parcial está na Pré-produção, à espera de o
 * Supplier abrir a nova inspeção (dono, 23/12/2026).
 */
export const restInPreProduction = (
  track: Pick<ProductionTrack, "restAwaitingAt"> | null | undefined,
): boolean => !!track?.restAwaitingAt;

/**
 * A Pré-produção automática está pronta: o Supplier deu ciência do início e
 * nada do pedido voltou para ela depois de uma inspeção parcial. Na amostra
 * normal, a primeira inspeção da entrega também a encerra (dono, 23/12/2026).
 */
export const preProductionDone = (
  track:
    Pick<ProductionTrack, "startAckAt" | "restAwaitingAt"> | null | undefined,
  order: Pick<Order, "sampleReleasedAt">,
): boolean =>
  (!!track?.startAckAt || !!order.sampleReleasedAt) &&
  !restInPreProduction(track);

/** Um dia (ISO, meia-noite UTC) mais N dias. */
export function addDaysIso(iso: string, days: number): string {
  const at = new Date(`${iso.slice(0, 10)}T00:00:00.000Z`);
  at.setUTCDate(at.getUTCDate() + days);
  return at.toISOString();
}

/** ETD automático: início da produção + prazo de produção. */
export const autoEtdOf = (
  startAt: string | null | undefined,
  leadDays: number | null,
): string | null =>
  startAt && leadDays !== null ? addDaysIso(startAt, leadDays) : null;

/** Prazo da inspeção: início da produção + os dias das Configurações. */
export const inspectionDueOf = (
  startAt: string | null | undefined,
  days: number = ACTIVITY_DUES.inspection_due.days,
): string | null => (startAt ? addDaysIso(startAt, days) : null);
