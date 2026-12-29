import { NextResponse, type NextRequest } from "next/server";

const SESSION_COOKIE = "wm_session";

/**
 * Checagem otimista: rotas em /app exigem algum cookie de sessão.
 * A validação real acontece no servidor (getCurrentUser) em cada página e ação.
 */
export function proxy(request: NextRequest) {
  if (!request.cookies.has(SESSION_COOKIE)) {
    const url = new URL("/login", request.url);
    url.searchParams.set("next", request.nextUrl.pathname);
    return NextResponse.redirect(url);
  }
  // O endereço pedido segue para o servidor: a guarda das páginas confere
  // a fase do go-live gradual por ele (docs/GO_LIVE.md). O método também:
  // na visão por perfil, as ações (POST) não gravam (docs/PROFILE_VIEW.md).
  // Os valores vêm sempre daqui, nunca do navegador.
  const headers = new Headers(request.headers);
  headers.set("x-wm-path", request.nextUrl.pathname);
  headers.set("x-wm-method", request.method);
  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: ["/app/:path*"],
};
