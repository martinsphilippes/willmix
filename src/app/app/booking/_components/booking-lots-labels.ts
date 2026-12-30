import type { Translate } from "@/i18n";
import type { DictionaryKey } from "@/i18n/dictionaries";
import {
  BOOKING_LOT_SORT_KEYS,
  type BookingLotSortKey,
} from "@/lib/booking-lots";
import type { BookingLotsTableLabels } from "./booking-lots-table";

/*
 * Textos da tabela dos books (`BookingLotsTable`), os mesmos para a lista da
 * Wellmix e a do fornecedor (dono, 07/12/2026: a visão do Supplier no mesmo
 * padrão). Fora do componente do navegador: o servidor monta e passa pronto.
 */
export function bookingLotsTableLabels(
  t: Translate,
  slaHours = 0,
): BookingLotsTableLabels {
  const cols = Object.fromEntries(
    BOOKING_LOT_SORT_KEYS.map((k) => [
      k,
      t(`bookingLots.col.${k}` as DictionaryKey),
    ]),
  ) as Record<BookingLotSortKey, string>;
  // Os sinais da previsão, um por coluna: o título é o nome do sinal.
  cols.viable = t("booking.signal.viable");
  cols.below = t("booking.signal.below");
  cols.loss = t("booking.signal.loss");
  cols.missing = t("booking.signal.missing");
  // A coluna padrão das tabelas de nível 1 (docs/ORDER_TABLES.md).
  cols.workedPct = t("orderTable.head.completion");
  // 1º acesso e 1º download do passo (dono, 17/12/2026; docs/STEP_TOUCHES.md).
  cols.firstAccess = t("stepTouch.col.access");
  cols.firstDownload = t("stepTouch.col.download");
  return {
    touchHints: {
      firstAccess: t("stepTouch.col.access.hint"),
      firstDownload: t("stepTouch.col.download.hint"),
    },
    lock: t("bookWork.lock"),
    unlock: t("bookWork.unlock"),
    free: t("bookWork.lock.free"),
    slaOk: t("bookWork.sla.ok", { h: slaHours }),
    slaLate: t("bookWork.sla.late", { h: slaHours }),
    // Com os {marcadores}: a tela preenche com a hora de agora.
    clock: {
      left: t("bookWork.clock.left"),
      late: t("bookWork.clock.late"),
      done: t("bookWork.clock.done"),
      doneNow: t("bookWork.clock.doneNow"),
      until: t("bookWork.clock.until"),
      due: t("bookWork.clock.due"),
      doneAt: t("bookWork.clock.doneAt"),
      heldBy: t("bookWork.lock.heldBy"),
      doneHint: t("bookWork.clock.doneHint"),
    },
    search: t("bookingLots.search"),
    searchPlaceholder: t("bookingLots.searchPlaceholder"),
    count: t("bookingLots.count"),
    noMatch: t("bookingLots.noMatch"),
    folders: {
      root: t("bookingLots.folders.root"),
      hint: t("bookingLots.folders.hint"),
      all: t("bookingLots.folders.all"),
      allTitle: t("bookingLots.folders.allTitle"),
      none: t("bookingLots.folders.none"),
      count: t("bookingLots.folders.count"),
      one: t("bookingLots.folders.one"),
      items: t("bookingLots.folders.items"),
      drafts: t("bookingLots.folders.drafts"),
      last: t("bookingLots.folders.last"),
    },
    sortBy: t("bookingLots.sortBy"),
    more: t("requestSheet.more"),
    less: t("requestSheet.less"),
    open: t("tasks.open"),
    signal: {
      viable: t("booking.signal.viable"),
      below: t("booking.signal.below"),
      loss: t("booking.signal.loss"),
      missing: t("booking.signal.missing"),
    },
    cols,
    heldDue: t("bookingLots.col.heldDue"),
    actions: t("bookingLots.col.actions"),
  };
}
