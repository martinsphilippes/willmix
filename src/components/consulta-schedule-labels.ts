import type { Translate } from "@/i18n";
import type { ConsultaScheduleLabels } from "./consulta-schedule-tools";

/** Textos dos auxiliares de data e intervalo da consulta (no servidor). */
export function consultaScheduleLabels(t: Translate): ConsultaScheduleLabels {
  return {
    firstDate: t("consultaSchedule.firstDate"),
    interval: t("consultaSchedule.interval"),
    days: t("consultaSchedule.days"),
    apply: t("consultaSchedule.apply"),
    applying: t("consultaSchedule.applying"),
    hint: t("consultaSchedule.hint"),
  };
}
