import type { Translate } from "@/i18n";
import { DateRangePicker } from "./date-range-picker";

/*
 * O filtro de período do portal (padrão P12, dono, 21/12/2026;
 * docs/ARQUITETURA.md, "Datas iguais, no horário de Brasília"): um campo só,
 * com o calendário e os atalhos, no lugar de dois campos de data soltos;
 * "Aplicar" envia o formulário com os outros filtros.
 */
export function PeriodField({
  t,
  from,
  to,
}: {
  t: Translate;
  /** AAAA-MM-DD; vazio, sem filtro. */
  from?: string | null;
  to?: string | null;
}) {
  return (
    <DateRangePicker
      from={from || null}
      to={to || null}
      locale={t.intl}
      labels={{
        placeholder: t("period.any"),
        apply: t("period.apply"),
        clear: t("period.clear"),
        last7: t("period.last7"),
        last30: t("period.last30"),
        thisMonth: t("period.thisMonth"),
        lastMonth: t("period.lastMonth"),
        previous: t("period.previous"),
        next: t("period.next"),
      }}
    />
  );
}
