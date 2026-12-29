import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { getT } from "@/i18n/server";
import { withRequestCache } from "@/lib/request-cache";
import { menuBadgesFor, menuLinksFor } from "@/lib/services/menu-badges";

export const dynamic = "force-dynamic";

/**
 * Os balões do menu de quem está logado (dono, 23/12/2026): o menu confere
 * aqui ao navegar, ao voltar para a aba e de tempos em tempos, porque o
 * layout não é desenhado de novo numa navegação comum. Sem login: 401.
 *
 * Com a memória da requisição (src/lib/request-cache.ts): os contadores
 * pedem as mesmas leituras, e cada uma vai ao banco uma vez só.
 */
export async function GET() {
  return withRequestCache(answer);
}

async function answer() {
  const user = await getCurrentUser();
  const headers = { "Cache-Control": "no-store" };
  if (!user)
    return NextResponse.json({ badges: null }, { status: 401, headers });
  try {
    const [t, links] = await Promise.all([getT(), menuLinksFor(user)]);
    const badges = await menuBadgesFor(user, t, links);
    return NextResponse.json({ badges }, { headers });
  } catch (error) {
    console.error("menuBadgesFor failed", error);
    return NextResponse.json({ badges: null }, { headers });
  }
}
