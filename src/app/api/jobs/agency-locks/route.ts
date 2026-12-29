import { NextResponse } from "next/server";
import { cronTokenOk } from "@/lib/integrations/sankhya-load-queue";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/*
 * Bolsão das agências (dono, 18/12/2026; docs/AGENCY_POOL.md): a cada meia
 * hora, vence a trava da agência que passou do prazo (o pedido volta ao
 * bolsão) e fecha a do pedido com a arte toda feita. A mesma passada corre
 * quando o bolsão abre e a cada ação nele.
 */
export async function GET(request: Request) {
  const auth = request.headers.get("authorization");
  const bearer = auth?.startsWith("Bearer ") ? auth.slice(7) : null;
  const secret = process.env.CRON_SECRET;
  const ok = (secret && bearer === secret) || (await cronTokenOk(bearer));
  if (!ok) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { sweepAgencyLocks } = await import("@/lib/services/agency-lock");
  const { sendPendingPhotos, sweepPhotoRequests } =
    await import("@/lib/services/commercial-photo-request");
  const locks = await sweepAgencyLocks();
  // Foto comercial sem pedido (dono, 22/12/2026): o mesmo prazo, e a foto
  // aprovada que ainda não chegou ao Sankhya tenta de novo.
  const photos = {
    expired: await sweepPhotoRequests(),
    sankhya: await sendPendingPhotos(),
  };
  return NextResponse.json({ ...locks, photos });
}
