import { NextResponse } from "next/server";
import { cronTokenOk } from "@/lib/integrations/sankhya-load-queue";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * Campos do cadastro alterados fora da tela que ainda vão ao Sankhya
 * (docs/PRODUCT_REGISTRATION.md, "Campos alterados fora da tela"): envia só
 * os campos marcados em `registration.pendingFields`. Chamada pela rodada de
 * hora em hora (vercel.json) ou na hora, com CRON_SECRET ou a chave do
 * agendador guardada no banco.
 */
export async function GET(request: Request) {
  const auth = request.headers.get("authorization");
  const bearer = auth?.startsWith("Bearer ") ? auth.slice(7) : null;
  const secret = process.env.CRON_SECRET;
  const ok = (secret && bearer === secret) || (await cronTokenOk(bearer));
  if (!ok) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { pushPendingRegistrationFields } =
    await import("@/lib/services/product-registration");
  const fields = await pushPendingRegistrationFields();
  // Layouts de embalagem que nasceram no portal e o Sankhya ainda não tem.
  const { pushPendingLayouts } =
    await import("@/lib/services/sankhya-registry");
  const layouts = await pushPendingLayouts().catch((error) => {
    console.error("[registration-fields] layouts", error);
    return { error: "layouts_failed" };
  });
  return NextResponse.json({ ...fields, layouts });
}
