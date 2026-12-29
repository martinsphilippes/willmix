import { NextResponse } from "next/server";
import { cronTokenOk } from "@/lib/integrations/sankhya-load-queue";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/*
 * Book do GP (dono, 18/12/2026; docs/GP_BOOK.md): de hora em hora, fecha o
 * prazo dos convites vencidos (escolhe o Supplier de menor preço) e convida
 * os Suppliers dos books que ganharam a família depois do envio. A mesma
 * passada corre quando as telas do book do GP abrem.
 */
export async function GET(request: Request) {
  const auth = request.headers.get("authorization");
  const bearer = auth?.startsWith("Bearer ") ? auth.slice(7) : null;
  const secret = process.env.CRON_SECRET;
  const ok = (secret && bearer === secret) || (await cronTokenOk(bearer));
  if (!ok) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { sweepGpBooks } = await import("@/lib/services/gp-book");
  return NextResponse.json(await sweepGpBooks());
}
