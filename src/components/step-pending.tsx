import type { Translate } from "@/i18n";
import { Badge } from "./ui";
import type { ShippingPending, SplitProgress } from "@/lib/shipping-progress";
import { turnTone, turnWaitingKey, type TurnParty } from "@/lib/turn";

/*
 * O que falta do pedido além dos produtos (dados para o booking, caixas e a
 * validação) e o pedido desmembrado em inspeções, nas listas do passo (dono,
 * 22/12/2026; src/lib/shipping-progress.ts).
 */

/** Com quem está: o fornecedor do tipo Trading aparece como Trading. */
export const shippingParty = (
  p: ShippingPending,
  trading: boolean,
): TurnParty => (p.party === "supplier" && trading ? "trading" : p.party);

/** "Montar as caixas (3 de 15 peças)". */
export function shippingText(t: Translate, p: ShippingPending): string {
  const count =
    p.done === null || p.total === null
      ? ""
      : ` (${t(p.action === "boxes" ? "orderShipping.stage.boxes.count" : "orderShipping.stage.data.count", { done: p.done, total: p.total })})`;
  return `${t(`orderShipping.next.${p.action}`)}${count}`;
}

export function ShippingPendingItem({
  t,
  pending,
  mine,
  trading,
}: {
  t: Translate;
  pending: ShippingPending;
  /** A vez é de quem vê. */
  mine: boolean;
  trading: boolean;
}) {
  const party = shippingParty(pending, trading);
  return (
    <li
      className="flex flex-wrap items-center gap-1"
      data-step-order-shipping={`${mine ? "todo" : "with"}:${pending.action}`}
    >
      <Badge tone={turnTone(party)}>
        {mine ? t("turn.waiting.you") : t(turnWaitingKey(party))}
      </Badge>
      <span className={mine ? "font-semibold text-zinc-900" : "text-zinc-700"}>
        {shippingText(t, pending)}
      </span>
    </li>
  );
}

/** "Parcialmente concluído · 600 de 1.000 peças em 1 inspeção". */
export function SplitProgressNote({
  t,
  split,
}: {
  t: Translate;
  split: SplitProgress | undefined;
}) {
  if (!split) return null;
  return (
    <span
      className="mt-1 block text-xs font-normal text-zinc-600"
      data-split-progress={split.state}
    >
      <Badge tone={split.state === "done" ? "success" : "warning"}>
        {t(`inspectionSplit.progress.${split.state}`)}
      </Badge>
      <span className="mt-0.5 block">
        {t(
          split.parts === 1
            ? "inspectionSplit.progress.one"
            : "inspectionSplit.progress.many",
          {
            pieces: split.pieces.toLocaleString(t.intl),
            total: split.total.toLocaleString(t.intl),
            n: split.parts,
          },
        )}
      </span>
    </span>
  );
}
