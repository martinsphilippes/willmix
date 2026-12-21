"use server";

import { z } from "zod";
import { assertScreen } from "@/lib/auth/screens";
import { isWellmix } from "@/lib/auth/permissions";
import { requireUser, run, str } from "./helpers";

/*
 * Solicitação de Booking (dono, 21/12/2026; docs/FREIGHT_BOOKING.md): a
 * Wellmix monta, envia ou cancela; o agente de carga responde o booking; a
 * Wellmix valida. As regras ficam no serviço
 * (src/lib/services/freight-booking.ts).
 */

const ID = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);
const BASE = "/app/production/booking-requests";

const screenOf = (user: Awaited<ReturnType<typeof requireUser>>) =>
  isWellmix(user) ? "production" : "orders";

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
    const notes = z.string().max(2000).parse(str(form, "notes"));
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
    if (agent) await setBookingAgent(user, id, ID.parse(agent));
    await sendBooking(user, id);
    return `${BASE}/${id}?done=sent`;
  });
}

export async function setFreightBookingAgentAction(form: FormData) {
  const user = await requireUser();
  const id = ID.parse(str(form, "id"));
  await run(`${BASE}/${id}`, async () => {
    assertScreen(user, "production");
    const { setBookingAgent } = await import("@/lib/services/freight-booking");
    await setBookingAgent(user, id, ID.parse(str(form, "logisticsId")));
    return `${BASE}/${id}?done=agent`;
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
    const value = z.string().trim().min(1).max(120).parse(str(form, "value"));
    const raw = str(form, "bookingDate");
    const bookingDate = /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : null;
    const { answerBooking } = await import("@/lib/services/freight-booking");
    await answerBooking(user, id, value, null, bookingDate);
    return `${BASE}/${id}?done=answered`;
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
    const reason = z.string().max(1000).parse(str(form, "reason")) || null;
    const { reviewBooking } = await import("@/lib/services/freight-booking");
    await reviewBooking(user, id, decision, reason);
    return `${BASE}/${id}?done=${decision}`;
  });
}
