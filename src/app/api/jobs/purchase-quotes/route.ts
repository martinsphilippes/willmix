import { NextResponse } from "next/server";
import { cronTokenOk } from "@/lib/integrations/sankhya-load-queue";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/*
 * Pre-order de compra (dono, 23/12/2026; docs/PURCHASE_DEMAND.md, "Preço
 * campeão e contraproposta automática"): a cada 15 minutos, lembra quem está
 * para vencer, abre e encerra as rodadas do preço campeão e cria os pedidos
 * que ficaram para trás. A mesma passada corre quando o fornecedor responde.
 */
export async function GET(request: Request) {
  const auth = request.headers.get("authorization");
  const bearer = auth?.startsWith("Bearer ") ? auth.slice(7) : null;
  const secret = process.env.CRON_SECRET;
  const ok = (secret && bearer === secret) || (await cronTokenOk(bearer));
  if (!ok) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { sweepQuotes } = await import("@/lib/services/purchase-quote");
  const { placeWaitingQuotes } = await import("@/lib/services/quote-round");
  const swept = await sweepQuotes();
  return NextResponse.json({ ...swept, placing: await placeWaitingQuotes() });
}
