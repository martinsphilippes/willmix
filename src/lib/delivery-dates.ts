import type { Order } from "@/lib/db/schema";
import { brasiliaDay } from "@/lib/dates";
import { addDays, type DeliveryRules } from "@/lib/inquiry-order-terms";

/*
 * Prazo de entrega, ETD e ETA do pedido de compra (dono, 22/12/2026;
 * docs/PRODUCTION.md, seção de mesmo nome):
 * - Prazo de entrega: a data prometida, que não muda (a da programação ou,
 *   sem ela, a Pre-order + 120 dias);
 * - ETD: antes do sinal, previsto (Prazo de entrega − trânsito − margem);
 *   depois, o da Pré-produção automática;
 * - ETA: antes do sinal, o Prazo de entrega; depois, ETD + trânsito + margem,
 *   e acompanha o ETD.
 * Regras puras. Os dias vêm das Configurações (`deliveryRulesOf`).
 */

type DatedOrder = Pick<
  Order,
  "createdAt" | "importTerms" | "purchaseRounds" | "roundIndex"
>;

export interface OrderDates {
  /** Todas AAAA-MM-DD. */
  dueAt: string;
  etd: string;
  eta: string;
  /** Verdadeiro com o ETD real (depois do sinal pago). */
  actual: boolean;
}

/** Os dias da regra, das Configurações. */
export const deliveryRulesOf = (s: {
  deliveryDeadlineDays: number;
  freightTransitDays: number;
  etaMarginDays: number;
}): DeliveryRules => ({
  deadlineDays: s.deliveryDeadlineDays,
  transitDays: s.freightTransitDays,
  marginDays: s.etaMarginDays,
});

/**
 * As datas de um pedido. `parent` é o Master control de uma entrega (guarda a
 * programação e os dados do pedido); `actualEtd`, o ETD da produção.
 */
export function orderDates(
  order: DatedOrder,
  parent: DatedOrder | null | undefined,
  actualEtd: string | null | undefined,
  rules: DeliveryRules,
): OrderDates {
  const holder =
    order.importTerms || order.purchaseRounds?.length
      ? order
      : (parent ?? order);
  return deliveryDates(
    holder,
    Math.max(0, (order.roundIndex ?? 1) - 1),
    actualEtd,
    rules,
  );
}

/** As datas da entrega `index` (a partir de 0) do pedido que a guarda. */
export function deliveryDates(
  holder: DatedOrder,
  index: number,
  actualEtd: string | null | undefined,
  rules: DeliveryRules,
): OrderDates {
  const stored = holder.importTerms?.deliveries?.[index];
  const rounds = holder.purchaseRounds ?? [];
  // Pedido criado antes de 22/12/2026 (sem `dueAt`): a data da programação.
  // Com uma entrega só, a "programação" é o dia da criação, e não o prazo.
  const dueAt =
    stored?.dueAt ||
    (rounds.length > 1 ? rounds[index]?.expectedAt?.slice(0, 10) : null) ||
    addDays(brasiliaDay(holder.createdAt), rules.deadlineDays);
  const travel = rules.transitDays + rules.marginDays;
  if (actualEtd) {
    const etd = actualEtd.slice(0, 10);
    return { dueAt, etd, eta: addDays(etd, travel), actual: true };
  }
  return {
    dueAt,
    etd: stored?.dueAt && stored.etd ? stored.etd : addDays(dueAt, -travel),
    eta: dueAt,
    actual: false,
  };
}
