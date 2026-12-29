import type { Translate } from "@/i18n";
import { SlaText } from "@/components/situation-cells";
import type { BookingLotRow } from "@/lib/booking-lots";
import { dueSla } from "@/lib/due";

/**
 * O prazo da atividade do book na lista (dono, 24/12/2026;
 * docs/SLA_PANEL.md), desenhado no servidor: a tabela é do navegador.
 */
export function bookDue(
  t: Translate,
  dueAt: string | null | undefined,
): BookingLotRow["due"] {
  return dueAt
    ? { state: dueSla(dueAt).state, node: <SlaText t={t} dueAt={dueAt} /> }
    : null;
}
