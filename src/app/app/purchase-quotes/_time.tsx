import type { Translate } from "@/i18n";
import { formatDateTime } from "@/lib/dates";

/*
 * Prazo da cotação de compra (docs/PURCHASE_DEMAND.md): o que falta e a hora
 * exata em Brasília e na China (o prazo é gravado em UTC).
 */
/** O prazo em Brasília e na China (dia, mês, hora e minuto). */
export function dueTimes(t: Pick<Translate, "intl">, dueAt: string) {
  const at = (zone?: string) => formatDateTime(dueAt, t, { year: false, zone });
  return { br: at(), cn: at("Asia/Shanghai") };
}

export function QuoteDeadline({
  t,
  dueAt,
  now,
}: {
  t: Translate;
  dueAt: string;
  now: Date;
}) {
  const left = Date.parse(dueAt) - now.getTime();
  const hours = Math.floor(Math.max(0, left) / 3_600_000);
  const minutes = Math.floor((Math.max(0, left) % 3_600_000) / 60_000);
  return (
    <span className="text-xs" data-quote-deadline={dueAt}>
      <span
        className={
          left > 0
            ? "font-semibold text-zinc-900"
            : "font-semibold text-red-700"
        }
        data-quote-left={left > 0 ? `${hours}h${minutes}` : "expired"}
      >
        {left > 0
          ? t("quote.left", { h: hours, m: minutes })
          : t("quote.expired")}
      </span>
      <span className="block text-zinc-500">
        {t("quote.dueAt", dueTimes(t, dueAt))}
      </span>
    </span>
  );
}
