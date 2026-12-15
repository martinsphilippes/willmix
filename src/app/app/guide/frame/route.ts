import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { canUseGuide, guideProfileOf, isGuideOwner } from "@/lib/guide";
import { GUIA_HTML } from "@/lib/guide/guia-html";
import { withGuideBridge } from "@/lib/guide/shim";

export const dynamic = "force-dynamic";

/**
 * O Guia Wellmix que o balão e o Treinamento abrem (docs/GUIDE.md), com a
 * ponte para a IA e o banco do portal. Só para quem usa o Guia (o login de
 * verdade, também na visão por perfil); os outros veem "não encontrado".
 */
export async function GET() {
  const user = await getSessionUser();
  if (!user || !canUseGuide(user))
    return new NextResponse("Not found", { status: 404 });
  const html = withGuideBridge(GUIA_HTML, {
    userId: user.id,
    owner: isGuideOwner(user),
    perfil: guideProfileOf(user),
  });
  return new NextResponse(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "private, no-cache",
      "Content-Security-Policy": "frame-ancestors 'self'",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
