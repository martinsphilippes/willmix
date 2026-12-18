import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { getStore } from "@/lib/db";
import { canViewOrder } from "@/lib/auth/permissions";
import { canOpen } from "@/lib/auth/screens";
import { certMemorialCsv } from "@/lib/services/cert-memorial";
import { recordStepDownloadLater } from "@/lib/services/step-touch";

export const dynamic = "force-dynamic";

/**
 * Memorial de certificação do pedido (dono, 06/12/2026): a planilha nas
 * colunas da MEMORIAL_CERTIFICAÇÃO, uma linha por produto, para a Wellmix e
 * a certificadora do pedido.
 */
export async function GET(
  request: Request,
  context: RouteContext<"/api/orders/[id]/cert-memorial">,
) {
  const user = await getCurrentUser();
  if (!user)
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await context.params;
  const order = await getStore().get("orders", id);
  if (!order || !canOpen(user, "orders") || !canViewOrder(user, order))
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  const file = await certMemorialCsv(user, order);
  if (!file) return NextResponse.json({ error: "not_found" }, { status: 404 });
  // 1º download do passo (docs/STEP_TOUCHES.md): sem a tela de origem, na
  // Certificação.
  recordStepDownloadLater({
    user,
    request,
    target: `cert-memorial.csv:${order.id}`,
    label: file.name,
    fallback: {
      stepId: "order/certification",
      subject: "order",
      subjectId: order.id,
      itemId: null,
      screen: "step",
    },
  });
  return new NextResponse(file.body, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${file.name}"`,
      "cache-control": "no-store",
    },
  });
}
