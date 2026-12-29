import "server-only";

import { cookies } from "next/headers";
import { cache } from "@/lib/request-cache";
import { getSessionUser } from "@/lib/auth/session";
import { LOCALES, type Locale, type User } from "@/lib/db/schema";
import { allowedLocales, pickLocale } from "@/lib/locale-policy";
import { translator } from "./index";

export const LOCALE_COOKIE = "wm_locale";

/** Os idiomas que a regra do país dá a este login (src/lib/locale-policy.ts). */
export async function localesForUser(
  user: User | null,
): Promise<readonly Locale[]> {
  if (!user || user.role === "admin" || !user.partyId)
    return allowedLocales(user, null);
  try {
    const { getStore } = await import("@/lib/db");
    const party = await getStore().get("parties", user.partyId);
    return allowedLocales(user, party?.country);
  } catch (error) {
    // Banco fora do ar: fica o idioma gravado no login, sem troca.
    console.error("localesForUser", error);
    return [pickLocale(LOCALES, user.locale)];
  }
}

/**
 * Os idiomas de quem está na sessão. Pelo login de verdade: o administrador
 * na visão por perfil segue com os três (docs/PROFILE_VIEW.md).
 */
export const getLocaleChoices = cache(async (): Promise<readonly Locale[]> =>
  localesForUser(await getSessionUser()),
);

/** Idioma: dentro do que a regra do país permite, cookie (troca manual) > preferência do usuário > o de saída. */
export const getLocale = cache(async (): Promise<Locale> => {
  const [jar, user, allowed] = await Promise.all([
    cookies(),
    getSessionUser(),
    getLocaleChoices(),
  ]);
  return pickLocale(allowed, jar.get(LOCALE_COOKIE)?.value, user?.locale);
});

export async function getT() {
  return translator(await getLocale());
}
