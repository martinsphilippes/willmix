import { LOCALES, type Locale, type User } from "@/lib/db/schema";

/**
 * Idioma do portal pelo país de quem entra (dono, 19/12/2026;
 * docs/ARQUITETURA.md, "Idioma pelo país"):
 *
 * - administrador do portal: os três idiomas, como sempre;
 * - equipe da Wellmix e empresa do Brasil: só português;
 * - empresa da China: chinês de saída, com a troca para o inglês;
 * - empresa de outro país: só inglês.
 *
 * O cadastro sem país conta como Brasil (a mesma leitura de quando o login
 * é gerado). Antes do login não há quem conferir: os três idiomas.
 */

export const isChina = (country: string | null | undefined) =>
  /^(cn|chn|china|中国)$/i.test((country ?? "").trim());

export const isBrazil = (country: string | null | undefined) =>
  /^(br|bra|brasil|brazil)$/i.test((country ?? "").trim());

/** Os idiomas que o login pode usar; o primeiro é o de saída. */
export function allowedLocales(
  user: Pick<User, "role" | "partyId"> | null | undefined,
  country: string | null | undefined,
): readonly Locale[] {
  if (!user || user.role === "admin") return LOCALES;
  // Equipe da Wellmix (login sem empresa): Brasil.
  if (!user.partyId) return ["pt"];
  if (isChina(country)) return ["zh", "en"];
  if (!(country ?? "").trim() || isBrazil(country)) return ["pt"];
  return ["en"];
}

/** O primeiro pedido que a regra aceita; senão, o idioma de saída. */
export function pickLocale(
  allowed: readonly Locale[],
  ...wanted: unknown[]
): Locale {
  for (const w of wanted)
    if (typeof w === "string" && (allowed as readonly string[]).includes(w))
      return w as Locale;
  return allowed[0] ?? "pt";
}
