import { NextResponse } from "next/server";
import { cronTokenOk } from "@/lib/integrations/sankhya-load-queue";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/*
 * Carga de teste (docs/CARGA_TESTE.md): de 2 em 2 horas apaga o que é de
 * teste e recoloca o retrato. Com a carga desligada, não faz nada.
 */
export async function GET(request: Request) {
  const auth = request.headers.get("authorization");
  const bearer = auth?.startsWith("Bearer ") ? auth.slice(7) : null;
  const secret = process.env.CRON_SECRET;
  const ok = (secret && bearer === secret) || (await cronTokenOk(bearer));
  if (!ok) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { sweepTestSeed } = await import("@/lib/services/test-seed");
  const result = await sweepTestSeed();
  return NextResponse.json(result, {
    status: "ok" in result && !result.ok ? 500 : 200,
  });
}
