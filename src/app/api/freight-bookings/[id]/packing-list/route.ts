import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { canOpen } from "@/lib/auth/screens";
import { isWellmix } from "@/lib/auth/permissions";
import { renderPackingList } from "@/lib/freight-packing-xlsx";
import { bookingDetail } from "@/lib/services/freight-booking";
import { loadSheetPhotos } from "@/lib/services/order-sheet-pdf";
import { recordStepDownloadLater } from "@/lib/services/step-touch";

export const dynamic = "force-dynamic";

/**
 * O packing list da solicitação, em Excel (docs/FREIGHT_BOOKING.md, seção 9):
 * quem vê a solicitação baixa (`canSeeBooking`): a Wellmix, o agente de carga
 * e o Supplier dela.
 */
export async function GET(
  request: Request,
  context: RouteContext<"/api/freight-bookings/[id]/packing-list">,
) {
  const user = await getCurrentUser();
  if (!user)
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await context.params;
  const detail =
    canOpen(user, isWellmix(user) ? "production" : "orders") &&
    /^[A-Za-z0-9_-]{1,64}$/.test(id)
      ? await bookingDetail(user, id)
      : null;
  if (!detail)
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  const { booking, packing } = detail;
  const bytes = renderPackingList({
    number: booking.number,
    mode: booking.mode,
    sheet: detail.sheet,
    rows: packing,
    bookingNumber: detail.answer,
    photos: await loadSheetPhotos(packing.map((r) => r.photoId)),
  });
  const name = `packing-list-${booking.number}.xlsx`;
  // 1º download do passo (docs/STEP_TOUCHES.md), em cada pedido dela.
  for (const orderId of booking.orderIds)
    recordStepDownloadLater({
      user,
      request,
      target: `freight-packing:${booking.id}`,
      label: name,
      fallback: {
        stepId: "production/booking",
        subject: "order",
        subjectId: orderId,
        itemId: null,
        screen: "step",
      },
    });
  return new NextResponse(bytes as unknown as BodyInit, {
    status: 200,
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
