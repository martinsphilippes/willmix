import { brasiliaDay } from "@/lib/dates";

/**
 * SLA de resposta da encomenda (antes "da cotação"): a Wellmix define em Configurações quantos dias
 * úteis tem para responder uma solicitação; o prazo vira o `deadline` da
 * solicitação (tarefa da Wellmix, Control Tower). Dias úteis = segunda a sexta,
 * contados a partir de hoje no horário de Brasília (sem calendário de feriados).
 */

export const QUOTE_SLA_MIN_DAYS = 1;
export const QUOTE_SLA_MAX_DAYS = 60;

/** Soma dias úteis (seg–sex) a uma data AAAA-MM-DD. */
export function addBusinessDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T12:00:00Z`);
  let left = Math.max(0, Math.floor(days));
  while (left > 0) {
    d.setUTCDate(d.getUTCDate() + 1);
    const weekday = d.getUTCDay();
    if (weekday !== 0 && weekday !== 6) left--;
  }
  return d.toISOString().slice(0, 10);
}

/** Prazo de resposta de uma solicitação criada agora. */
export function quoteSlaDeadline(days: number, now = new Date()): string {
  return addBusinessDays(brasiliaDay(now), days);
}

/**
 * Prazo de resposta de uma mensagem (Controladoria de mensagens): dias
 * úteis contados do instante da última mensagem, pulando sábado e domingo
 * (Brasília). Sexta 15h + 1 dia útil = segunda 15h.
 */
export const MESSAGE_SLA_BUSINESS_DAYS = 1;

function isWeekendInBrazil(ms: number): boolean {
  const weekday = new Date(
    `${brasiliaDay(new Date(ms))}T12:00:00Z`,
  ).getUTCDay();
  return weekday === 0 || weekday === 6;
}

/** Instante (ISO) `days` dias úteis depois de `fromIso`; nulo se a data é inválida. */
export function businessDeadline(fromIso: string, days: number): string | null {
  let ms = Date.parse(fromIso);
  if (Number.isNaN(ms)) return null;
  for (let left = Math.max(0, Math.floor(days)); left > 0; left--) {
    ms += 86_400_000;
    while (isWeekendInBrazil(ms)) ms += 86_400_000;
  }
  return new Date(ms).toISOString();
}
