import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { canOpen } from "@/lib/auth/screens";
import { isWellmix } from "@/lib/auth/permissions";
import {
  getOrderSignatureView,
  renderOrderDocumentXlsx,
} from "@/lib/services/order-signature";

export const dynamic = "force-dynamic";

/**
 * Folha do pedido em Excel (docs/ORDER_SIGNATURE.md, seção 2f): os mesmos
 * dados do PDF do contrato. Só a Wellmix baixa (o fornecedor assina o PDF).
 */
export async function GET(
  request: Request,
  context: RouteContext<"/api/orders/[id]/purchase-order/xlsx">,
) {
  const user = await getCurrentUser();
  if (!user)
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await context.params;
  const view =
    isWellmix(user) &&
    canOpen(user, "orders") &&
    /^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/.test(id)
      ? await getOrderSignatureView(user, id)
      : null;
  if (!view) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const bytes = await renderOrderDocumentXlsx(view, {
    printedBy: user.name,
    origin: new URL(request.url).origin,
  });
  return new NextResponse(bytes as unknown as BodyInit, {
    status: 200,
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="purchase-order-${view.order.number}.xlsx"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
