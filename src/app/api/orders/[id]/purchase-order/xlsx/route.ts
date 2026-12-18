import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { canOpen } from "@/lib/auth/screens";
import { contractDocumentReady } from "@/lib/purchase-rounds";
import { isWellmix } from "@/lib/auth/permissions";
import {
  getOrderSignatureView,
  isOrderSupplier,
  renderOrderDocumentXlsx,
} from "@/lib/services/order-signature";
import { recordStepDownloadLater } from "@/lib/services/step-touch";

export const dynamic = "force-dynamic";

/**
 * Folha do pedido em Excel (docs/ORDER_SIGNATURE.md, seção 2f): os mesmos
 * dados do PDF do contrato. A Wellmix e, desde 17/12/2026, o fornecedor do
 * pedido (o "Baixar o contrato" do passo Embalagem tem o PDF e o Excel para
 * quem abre a tela; dono). O despachante, que abre o PDF, não.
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
    canOpen(user, "orders") && /^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/.test(id)
      ? await getOrderSignatureView(user, id)
      : null;
  if (!view || !(isWellmix(user) || isOrderSupplier(user, view.order)))
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  // Só o documento dos pedidos que vão para a produção: nunca o do pai da
  // programação (dono, 17/12/2026; `contractDocumentReady`).
  if (!contractDocumentReady(view.order))
    return NextResponse.json({ error: "document_not_ready" }, { status: 409 });
  const bytes = await renderOrderDocumentXlsx(view, {
    printedBy: user.name,
    origin: new URL(request.url).origin,
  });
  // 1º download do passo (docs/STEP_TOUCHES.md), como o PDF.
  recordStepDownloadLater({
    user,
    request,
    target: `contract.xlsx:${view.order.id}`,
    label: `purchase-order-${view.order.number}.xlsx`,
    fallback: {
      stepId: "order/contract",
      subject: "order",
      subjectId: view.order.id,
      itemId: null,
      screen: "contract",
    },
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
