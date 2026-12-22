import type { Translate } from "@/i18n";
import { errorTextFor } from "@/i18n/error-text";
import type { Tone } from "@/components/ui";
import type { Standing } from "@/lib/services/portfolio";
import { brasiliaStamp, formatDate, formatDateTime } from "@/lib/dates";

/** Cor da situação do cliente na carteira. */
export const STANDING_TONE: Record<Standing, Tone> = {
  overdue: "danger",
  never: "warning",
  due_soon: "info",
  ok: "success",
};

/** "1 dia" ou "N dias" sem atendimento. */
export function daysText(t: Translate, n: number): string {
  return n === 1
    ? t("portfolio.customer.dayOne")
    : t("portfolio.customer.days", { n });
}

/** "1 cliente" ou "N clientes" no grupo. */
export function customersText(t: Translate, n: number): string {
  return n === 1
    ? t("portfolio.groups.countOne")
    : t("portfolio.groups.count", { n });
}

/** Texto do erro de uma ação da carteira (?error=<código>). */
export function portfolioError(t: Translate, error: unknown): string | null {
  return typeof error === "string" && error
    ? errorTextFor(t, error.slice(0, 60), [
        "portfolio.error",
        "catalog.error",
        "settings.error",
      ])
    : null;
}

/** Data e hora em Brasília, no idioma da tela. */
export const dateTimeBr = (t: Translate, iso: string | null | undefined) =>
  formatDateTime(iso, t);

/** Data (sem hora) em Brasília, no idioma da tela. */
export const dateBr = (t: Translate, iso: string | null | undefined) =>
  formatDate(iso, t);

/** "AAAA-MM-DDTHH:MM" em Brasília (valor do campo de data e hora). */
export const brasiliaLocal = (d: Date): string =>
  brasiliaStamp(d).replace(" ", "T");

/** O instante atual (fora do render dos componentes). */
export const currentTime = () => new Date();
