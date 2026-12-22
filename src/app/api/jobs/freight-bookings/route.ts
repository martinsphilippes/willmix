import { NextResponse } from "next/server";
import { cronTokenOk } from "@/lib/integrations/sankhya-load-queue";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/*
 * Fechamento automático da Solicitação de Booking (dono, 22/12/2026;
 * docs/FREIGHT_BOOKING.md): de hora em hora, vence as perguntas sem resposta
 * aos Suppliers, fecha e envia o que a regra manda. A mesma passada corre
 * logo depois de uma inspeção aprovada ou de uma resposta do Supplier.
 */
export async function GET(request: Request) {
  const auth = request.headers.get("authorization");
  const bearer = auth?.startsWith("Bearer ") ? auth.slice(7) : null;
  const secret = process.env.CRON_SECRET;
  const ok = (secret && bearer === secret) || (await cronTokenOk(bearer));
  if (!ok) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { sweepFreightClosing } =
    await import("@/lib/services/freight-closing");
  const { notifyLateAnswers } = await import("@/lib/services/freight-booking");
  const closing = await sweepFreightClosing({ settleMs: 1_500 });
  // O agente que passou do prazo da resposta: um aviso, a ele e à Wellmix.
  return NextResponse.json({ ...closing, late: await notifyLateAnswers() });
}
