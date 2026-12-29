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
  /** "1A", "1B": a inspeção dividida entre solicitações de container. */
  inspectionLabel?: string | null;
};

type Inspected = Pick<Kinded, "inspectionPart" | "inspectionLabel">;

/**
 * O nome da inspeção: "1", "2"… e, dividida entre duas solicitações de
 * booking (dono, 23/12/2026; docs/FREIGHT_BOOKING.md, seção 8), "1A" e "1B".
 */
export const inspectionTag = (o: Inspected): string =>
  o.inspectionLabel || String(o.inspectionPart ?? "");

/** O número da inspeção, sem a letra: as partes 1A e 1B são a inspeção 1. */
export const inspectionNumber = (o: Inspected): number =>
  Number.parseInt(inspectionTag(o), 10) || 0;

/** Quantas inspeções são, com as divididas contadas uma vez. */
export const countInspections = (list: readonly Inspected[]): number =>
  new Set(list.map(inspectionNumber)).size;

/** Ordem dos filhos: as entregas, depois as amostras pelo nº. */
export const childSortKey = (o: Kinded): number =>
  (o.sampleOrder ? 1e6 + (o.sampleIndex ?? 1) : (o.roundIndex ?? 0)) +
  inspectionNumber(o) / 1000 +
  (o.inspectionPart ?? 0) / 1e6;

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
        part: inspectionTag(o),
      })
    : t("inspectionSplit.kindAlone", { part: inspectionTag(o) });
}

/**
 * O número para mostrar onde não cabe o tipo (solicitação de container):
 * "10000024" e, na inspeção parcial, "10000024-1".
 */
export const orderCode = (o: { number: number } & Inspected): string =>
  o.inspectionPart ? `${o.number}-${inspectionTag(o)}` : String(o.number);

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
  children: readonly Inspected[],
  key: "flow.all.children" | "flow.list.children",
): string {
  const own = children.filter((c) => !c.inspectionPart).length;
  return own
    ? t(key, { n: own })
    : t("inspectionSplit.count", { n: countInspections(children) });
}
