import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { canOpen } from "@/lib/auth/screens";
import { isWellmix } from "@/lib/auth/permissions";
import { renderFreightSheet } from "@/lib/freight-sheet-pdf";
import { invoiceValue } from "@/lib/freight-packing";
import { familyNameOf } from "@/lib/services/families";
import { bookingDetail } from "@/lib/services/freight-booking";
import { recordStepDownloadLater } from "@/lib/services/step-touch";

export const dynamic = "force-dynamic";

/**
 * PDF da ficha "Booking Request" (docs/FREIGHT_BOOKING.md): a Wellmix, o
 * agente de carga e o Supplier da solicitação enviada (`canSeeBooking`).
 */
export async function GET(
  request: Request,
  context: RouteContext<"/api/freight-bookings/[id]/sheet">,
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
  const { booking } = detail;
  const bytes = renderFreightSheet({
    number: booking.number,
    mode: booking.mode,
    sheet: detail.sheet,
    family: await familyNameOf(booking.category, "en"),
    reference: detail.answer,
    bookingDate: detail.bookingDate,
    invoiceValue: invoiceValue(detail.packing),
    notes: booking.notes,
  });
  const name = `booking-request-${booking.number}.pdf`;
  // 1º download do passo (docs/STEP_TOUCHES.md), em cada pedido dela.
  for (const orderId of booking.orderIds)
    recordStepDownloadLater({
      user,
      request,
      target: `freight-sheet:${booking.id}`,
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
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${name}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
