import { NextResponse } from "next/server";
import { cronTokenOk } from "@/lib/integrations/sankhya-load-queue";

export const dynamic = "force-dynamic";
// Um book grande (até o teto das Configurações) leva até uns 2 minutos.
export const maxDuration = 300;

/**
 * Importar vários books no servidor (docs/BOOKING.md, "Importar vários
 * books"): uma rodada das cargas em andamento. Chamada a cada 30 segundos
 * pelo agendador do Supabase (pg_cron `wellmix-booking-batch`, só com uma
 * carga em andamento, com a chave do agendador guardada no banco) ou com
 * CRON_SECRET. A trava deixa uma rodada só por vez.
 */
export async function GET(request: Request) {
  const auth = request.headers.get("authorization");
  const bearer = auth?.startsWith("Bearer ") ? auth.slice(7) : null;
  const secret = process.env.CRON_SECRET;
  const ok = (secret && bearer === secret) || (await cronTokenOk(bearer));
  if (!ok) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { runBookingBatchTick } = await import("@/lib/services/booking-batch");
  return NextResponse.json(await runBookingBatchTick());
}
