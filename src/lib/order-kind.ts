import type { Translate } from "@/i18n";
import type { Order } from "@/lib/db/schema";

/*
 * Nome do tipo do pedido (dono, 17/12/2026): com pedidos filhos, o pai é o
 * "Master control"; o filho de uma programação é a "Entrega N" e o de uma
 * amostra, a "Amostra N" (as emergenciais, "Amostra emergencial N").
 */

type Kinded = Pick<Order, "roundIndex"> & {
  sampleOrder?: boolean | null;
  sampleIndex?: number | null;
  sampleUrgent?: boolean | null;
  /** Inspeção parcial (docs/FREIGHT_BOOKING.md): a vez da parte. */
  inspectionPart?: number | null;
};

/** Ordem dos filhos: as entregas, depois as amostras pelo nº. */
export const childSortKey = (o: Kinded): number =>
  (o.sampleOrder ? 1e6 + (o.sampleIndex ?? 1) : (o.roundIndex ?? 0)) +
  (o.inspectionPart ?? 0) / 1000;

/** Chave do filho para listas (única entre os filhos do pai). */
export const childKey = (o: Kinded): string =>
  (o.sampleOrder
    ? `sample-${o.sampleIndex ?? 1}`
    : String(o.roundIndex ?? "")) +
  (o.inspectionPart ? `.i${o.inspectionPart}` : "");

/** "Entrega 2", "Amostra 3", "Amostra emergencial 1". */
export function childKindLabel(t: Translate, o: Kinded): string {
  if (!o.inspectionPart) return baseKindLabel(t, o);
  // O pedido sem programação não é "Entrega N": só a inspeção.
  return o.sampleOrder || o.roundIndex
    ? t("inspectionSplit.kind", {
        kind: baseKindLabel(t, o),
        part: o.inspectionPart,
      })
    : t("inspectionSplit.kindAlone", { part: o.inspectionPart });
}

/**
 * O número para mostrar onde não cabe o tipo (solicitação de booking):
 * "10000024" e, na inspeção parcial, "10000024-1".
 */
export const orderCode = (o: {
  number: number;
  inspectionPart?: number | null;
}): string =>
  o.inspectionPart ? `${o.number}-${o.inspectionPart}` : String(o.number);

function baseKindLabel(t: Translate, o: Kinded): string {
  if (o.sampleOrder) {
    const index = o.sampleIndex ?? 1;
    return o.sampleUrgent
      ? t("orderKind.sampleUrgent", { n: index > 5 ? index - 5 : index })
      : t("orderKind.sample", { n: index });
  }
  return t("orderKind.delivery", { n: o.roundIndex ?? "—" });
}

/**
 * O tipo do pedido para o cabeçalho das telas do passo (dono, 21/12/2026:
 * "no cabeçalho da página colocar o tipo de pedido, ex.: amostra
 * emergencial"): o filho pelo nome dele ("Amostra emergencial 2", "Entrega
 * 1"), o pai com filhos "Master control"; nulo no pedido sem filhos.
 */
export function orderKindLabel(
  t: Translate,
  o: Kinded & Pick<Order, "parentOrderId" | "purchaseRounds">,
): string | null {
  if (o.sampleOrder || o.inspectionPart || (o.parentOrderId && o.roundIndex))
    return childKindLabel(t, o);
  if (!o.parentOrderId && o.purchaseRounds?.length)
    return t("orderKind.master");
  return null;
}

/**
 * Quantos ficam embaixo do pedido na lista: as entregas, sem contar as
 * inspeções delas; só com inspeções embaixo, quantas são (dono, 23/12/2026).
 */
export function childrenCountLabel(
  t: Translate,
  children: readonly { inspectionPart?: number | null }[],
  key: "flow.all.children" | "flow.list.children",
): string {
  const own = children.filter((c) => !c.inspectionPart).length;
  return own
    ? t(key, { n: own })
    : t("inspectionSplit.count", { n: children.length });
}
