"use server";

import { z } from "zod";
import { assertScreen } from "@/lib/auth/screens";
import { isWellmix } from "@/lib/auth/permissions";
import { MAX_BOOKING_CONTAINERS } from "@/lib/freight-booking";
import { MAX_SPLIT_BOOKINGS } from "@/lib/freight-split";
import type { BookingDocumentKind } from "@/lib/services/freight-booking";
import { field, oneFile, requireUser, run, str } from "./helpers";

/*
 * Solicitação de Container (dono, 21/12/2026; docs/FREIGHT_BOOKING.md): a
 * Wellmix monta, envia ou cancela; o agente de carga responde o booking; a
 * Wellmix valida. As regras ficam no serviço
 * (src/lib/services/freight-booking.ts).
 */

const ID = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);
const BASE = "/app/production/booking-requests";

const screenOf = (user: Awaited<ReturnType<typeof requireUser>>) =>
  isWellmix(user) ? "production" : "orders";

/** Os produtos que a Wellmix mudou de solicitação; vazio = a do portal. */
function manualSplit(raw: string) {
  if (!raw) return null;
  return z
    .array(
      z
        .array(
          z.object({
            orderId: ID,
            lineKey: ID.nullable(),
            cartons: z.number().int().min(1).max(1_000_000),
          }),
        )
        .max(2000),
    )
    .min(2)
    .max(MAX_SPLIT_BOOKINGS + 1)
    .parse(JSON.parse(raw));
}

export async function saveFreightBookingAction(form: FormData) {
  const user = await requireUser();
  const back = str(form, "back") || BASE;
  await run(back.startsWith(BASE) ? back : BASE, async () => {
    assertScreen(user, "production");
    const orderIds = z
      .array(ID)
      .min(1)
      .max(200)
      .parse(form.getAll("orderId").map(String));
    const logisticsId = str(form, "logisticsId")
      ? ID.parse(str(form, "logisticsId"))
      : null;
    const notes = field(form, "notes", z.string().max(2000));
    // Os containers de cada solicitação; o que não enche fica na fila.
    const sizes = form.getAll("splitContainers").map(Number);
    if (sizes.length) {
      const { saveSplitBookings } =
        await import("@/lib/services/freight-split");
      const drafts = await saveSplitBookings(user, {
        orderIds,
        sizes: z
          .array(z.number().int().min(1).max(MAX_BOOKING_CONTAINERS))
          .min(1)
          .max(MAX_SPLIT_BOOKINGS)
          .parse(sizes),
        manual: manualSplit(str(form, "splitManual")),
        logisticsId,
        notes,
      });
      return drafts.length === 1
        ? `${BASE}/${drafts[0].id}?done=saved`
        : `${BASE}?tab=list&done=split`;
    }
    const { saveSeaBooking } = await import("@/lib/services/freight-booking");
    const saved = await saveSeaBooking(user, { orderIds, logisticsId, notes });
    return `${BASE}/${saved.id}?done=saved`;
  });
}

export async function sendFreightBookingAction(form: FormData) {
  const user = await requireUser();
  const id = ID.parse(str(form, "id"));
  await run(`${BASE}/${id}`, async () => {
    assertScreen(user, "production");
    const { sendBooking, setBookingAgent } =
      await import("@/lib/services/freight-booking");
    const agent = str(form, "logisticsId");
    await setBookingAgent(
      user,
      id,
      agent ? ID.parse(agent) : null,
      str(form, "cargoReadyAt")
        ? field(form, "cargoReadyAt", z.iso.date())
        : null,
    );
    await sendBooking(user, id);
    return `${BASE}/${id}?done=sent`;
  });
}

export async function cancelFreightBookingAction(form: FormData) {
  const user = await requireUser();
  const id = ID.parse(str(form, "id"));
  await run(`${BASE}/${id}`, async () => {
    assertScreen(user, "production");
    const { cancelBooking } = await import("@/lib/services/freight-booking");
    await cancelBooking(user, id);
    return `${BASE}/${id}?done=cancelled`;
  });
}

export async function answerFreightBookingAction(form: FormData) {
  const user = await requireUser();
  const id = ID.parse(str(form, "id"));
  await run(`${BASE}/${id}`, async () => {
    assertScreen(user, screenOf(user));
    const value = field(form, "value", z.string().trim().min(1).max(120));
    const raw = str(form, "bookingDate");
    const bookingDate = /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : null;
    const {
      answerBooking,
      bookingDetail,
      bookingDocuments,
      BOOKING_DOCUMENTS,
      FreightBookingError,
    } = await import("@/lib/services/freight-booking");
    const detail = await bookingDetail(user, id);
    if (detail?.booking.status !== "sent")
      throw new FreightBookingError("freight_booking_nothing_to_answer");
    const voyage = {
      carrier: field(form, "carrier", z.string().trim().min(1).max(200)),
      // Por aéreo não há navio: a companhia e o voo.
      vessel:
        detail.booking.mode === "air"
          ? null
          : field(form, "vessel", z.string().trim().min(1).max(200)),
      voyage: field(form, "voyage", z.string().trim().min(1).max(60)),
      etd: field(form, "vesselEtd", z.iso.date()),
      eta: field(form, "vesselEta", z.iso.date()),
      cutoffAt: str(form, "cargoCutoffAt")
        ? field(form, "cargoCutoffAt", z.iso.date())
        : null,
    };
    const { voyageProblem } = await import("@/lib/freight-booking");
    // Antes de subir os arquivos.
    const problem = voyageProblem(voyage);
    if (problem)
      throw new FreightBookingError(`freight_booking_voyage_${problem}`);
    // Packing List, Invoice e BL, cada um no seu campo (dono, 24/12/2026):
    // ficam no 1º pedido que ainda espera a resposta e valem para a
    // solicitação inteira.
    const open = detail.orders.find(
      (o) => o.step?.status !== "validated" && o.step?.status !== "submitted",
    );
    if (!open)
      throw new FreightBookingError("freight_booking_nothing_to_answer");
    const { getStore } = await import("@/lib/db");
    const { canSubmitStep } = await import("@/lib/services/import-flow");
    const order = await getStore().get("orders", open.id);
    if (!order || !(await canSubmitStep(user, order, "booking")))
      throw new Error("forbidden");
    const target = {
      orderId: open.id,
      type: "import_step",
      visibility: "internal",
    } as const;
    const stored = bookingDocuments(detail.booking);
    const chosen = new Map<BookingDocumentKind, File>();
    for (const kind of BOOKING_DOCUMENTS) {
      const file = await oneFile(form, kind);
      if (file) chosen.set(kind, file);
      else if (!stored.some((d) => d.kind === kind && d.documentId))
        throw new FreightBookingError("freight_booking_document_required");
    }
    const { uploadDocument } = await import("@/lib/services/documents");
    const documents: Partial<Record<BookingDocumentKind, string>> = {};
    for (const [kind, file] of chosen)
      documents[kind] = (await uploadDocument(user, file, target)).id;
    await answerBooking(user, id, { value, bookingDate, voyage, documents });
    return `${BASE}/${id}?done=answered`;
  });
}

/** "Não consigo reservar": a solicitação volta à Wellmix, com o motivo. */
export async function declineFreightBookingAction(form: FormData) {
  const user = await requireUser();
  const id = ID.parse(str(form, "id"));
  await run(`${BASE}/${id}`, async () => {
    assertScreen(user, screenOf(user));
    const reason = field(
      form,
      "declineReason",
      z.string().trim().min(3).max(1000),
    );
    const { declineBooking } = await import("@/lib/services/freight-booking");
    await declineBooking(user, id, reason);
    return `${BASE}?done=declined`;
  });
}

export async function reviewFreightBookingAction(form: FormData) {
  const user = await requireUser();
  const id = ID.parse(str(form, "id"));
  await run(`${BASE}/${id}`, async () => {
    assertScreen(user, "production");
    const decision = z
      .enum(["validated", "rejected"])
      .parse(str(form, "decision"));
    const reason = field(form, "reason", z.string().max(1000)) || null;
    const { reviewBooking } = await import("@/lib/services/freight-booking");
    await reviewBooking(user, id, decision, reason);
    return `${BASE}/${id}?done=${decision}`;
  });
}

/** O Supplier diz se adianta a produção (docs/FREIGHT_BOOKING.md). */
export async function answerFreightAdvanceAction(form: FormData) {
  const user = await requireUser();
  const id = ID.parse(str(form, "id"));
  const orderId = z
    .string()
    .regex(/^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/)
    .parse(str(form, "orderId"));
  const back = `/app/orders/${orderId}/advance`;
  await run(back, async () => {
    assertScreen(user, "orders");
    const accept = z.enum(["yes", "no"]).parse(str(form, "answer")) === "yes";
    const { answerAdvance } = await import("@/lib/services/freight-closing");
    await answerAdvance(user, id, {
      accept,
      inspectionAt: str(form, "inspectionAt").slice(0, 10) || null,
      note: str(form, "note").slice(0, 1000) || null,
    });
    return back;
  });
}
