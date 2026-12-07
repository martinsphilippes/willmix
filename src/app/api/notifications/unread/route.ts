import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { canOpen } from "@/lib/auth/screens";
import { unreadBellCount } from "@/lib/services/notifications";

export const dynamic = "force-dynamic";

/**
 * Número do sino de quem está logado (dono, 07/12/2026): o sino do cabeçalho
 * confere aqui a cada navegação, ao voltar para a aba e a cada 30 s, porque o
 * layout não é desenhado de novo numa navegação comum. Sem login: 401.
 */
export async function GET() {
  const user = await getCurrentUser();
  const headers = { "Cache-Control": "no-store" };
  if (!user)
    return NextResponse.json({ unread: null }, { status: 401, headers });
  if (!canOpen(user, "notifications"))
    return NextResponse.json({ unread: 0 }, { headers });
  const unread = await unreadBellCount(user).catch(() => null);
  return NextResponse.json({ unread }, { headers });
}
