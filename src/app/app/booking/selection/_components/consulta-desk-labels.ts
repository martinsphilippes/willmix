import type { Translate } from "@/i18n";
import type { DictionaryKey } from "@/i18n/dictionaries";
import {
  DESK_COLUMNS,
  type ConsultaDeskLabels,
  type DeskColumn,
} from "./consulta-desk-columns";

/** Textos da tabela de gestão da consulta (no servidor). */
export function consultaDeskLabels(t: Translate): ConsultaDeskLabels {
  return {
    col: Object.fromEntries(
      DESK_COLUMNS.map((c) => [c, t(`consultaDesk.col.${c}` as DictionaryKey)]),
    ) as Record<DeskColumn, string>,
    filter: t("consultaDesk.filter"),
    all: t("consultaDesk.all"),
    consultaN: t("consultaDesk.consultaN", { n: "{n}" }),
    columns: t("consultaDesk.columns"),
    summary: t("consultaDesk.summary", {
      n: "{n}",
      cartons: "{cartons}",
      cbm: "{cbm}",
    }),
    byDate: t("consultaDesk.byDate"),
    single: t("consultaContainers.single"),
    containersOf: t("consultaContainers.containers", {
      n: "{n}",
      code: "{code}",
    }),
    open: t("consultaDesk.open"),
    review: t("supplierRequests.selection.blocks.reopen"),
    pickToAdjust: t("consultaDesk.pickToAdjust"),
    days: t("consultaSchedule.days"),
    empty: t("consultaDesk.empty"),
    intl: t.intl,
  };
}
