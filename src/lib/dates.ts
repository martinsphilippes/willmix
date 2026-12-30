/*
 * Datas e horas do portal, num lugar só (padrão P12, dono, 21/12/2026;
 * docs/ARQUITETURA.md, "Datas iguais, no horário de Brasília"): sempre no
 * horário de Brasília, seja qual for o relógio do servidor ou do aparelho, no
 * formato do idioma de quem vê.
 *
 * Um dia do calendário (AAAA-MM-DD, ou meia-noite UTC em ponto, como as datas
 * sem hora são gravadas) não é um instante: sai o mesmo dia gravado, sem o
 * desconto do fuso.
 */

export const BRASILIA = "America/Sao_Paulo";

type Locale = string | { intl: string } | null | undefined;
type Value = string | Date | null | undefined;
type Options = Intl.DateTimeFormatOptions;

/** dd/mm/aaaa */
const FULL: Options = { day: "2-digit", month: "2-digit", year: "numeric" };
/** dd/mm */
export const DAY_MONTH: Options = { day: "2-digit", month: "2-digit" };
/** dezembro de 2026 */
export const MONTH_YEAR: Options = { month: "long", year: "numeric" };
/** dez. de 26 */
export const MONTH_SHORT: Options = { month: "short", year: "2-digit" };
const TIME: Options = { hour: "2-digit", minute: "2-digit" };

const CALENDAR_DAY =
  /^(\d{4}-\d{2}-\d{2})(?:T00:00:00(?:\.0+)?(?:Z|\+00(?::?00)?))?$/;

/** O idioma de t (o de quem vê) ou de uma tag direta; sem nada, português. */
export const intlOf = (locale?: Locale) =>
  !locale ? "pt-BR" : typeof locale === "string" ? locale : locale.intl;

/** Criar um formatador é caro, e uma tabela usa o mesmo centenas de vezes. */
const formats = new Map<string, Intl.DateTimeFormat>();
function format(intl: string, options: Options): Intl.DateTimeFormat {
  const key = `${intl}|${JSON.stringify(options)}`;
  let f = formats.get(key);
  if (!f) formats.set(key, (f = new Intl.DateTimeFormat(intl, options)));
  return f;
}

function write(value: Value, locale: Locale, options: Options, zone: string) {
  if (!value) return "—";
  const day = typeof value === "string" ? CALENDAR_DAY.exec(value) : null;
  const at = day ? new Date(`${day[1]}T12:00:00Z`) : new Date(value);
  if (Number.isNaN(at.getTime())) return String(value);
  return format(intlOf(locale), {
    ...options,
    timeZone: day ? "UTC" : zone,
  }).format(at);
}

/** "22/12/2026". Outro recorte da data (dia e mês, mês e ano) em `options`. */
export const formatDate = (
  value: Value,
  locale?: Locale,
  options: Options = FULL,
) => write(value, locale, options, BRASILIA);

/** "22/12/2026, 04:48"; sem o ano onde o lugar é curto (`year: false`). */
export const formatDateTime = (
  value: Value,
  locale?: Locale,
  { year = true, zone = BRASILIA }: { year?: boolean; zone?: string } = {},
) => write(value, locale, { ...(year ? FULL : DAY_MONTH), ...TIME }, zone);

/** "04:48" */
export const formatTime = (value: Value, locale?: Locale) =>
  write(value, locale, TIME, BRASILIA);

/** O dia (AAAA-MM-DD) em Brasília; sem valor, hoje. Vazio se não é data. */
export function brasiliaDay(value: string | Date = new Date()): string {
  const day = typeof value === "string" ? CALENDAR_DAY.exec(value) : null;
  if (day) return day[1]!;
  const at = new Date(value);
  return Number.isNaN(at.getTime())
    ? ""
    : format("en-CA", { ...FULL, timeZone: BRASILIA }).format(at);
}

/** Data e hora em Brasília que se ordena como texto ("2026-12-22 04:48"). */
export function brasiliaStamp(value: string | Date): string {
  const at = new Date(value);
  return Number.isNaN(at.getTime())
    ? ""
    : format("sv-SE", { ...FULL, ...TIME, timeZone: BRASILIA }).format(at);
}
