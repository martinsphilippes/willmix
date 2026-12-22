"use server";

import { z } from "zod";
import {
  CERT_APPOINTMENT_KINDS,
  CERT_APPOINTMENT_STATUSES,
} from "@/lib/db/schema";
import { flowReturnTo, requireUser, run, str, field } from "./helpers";

/*
 * Agenda da certificação do pedido (dono, 04/12/2026, card H05;
 * docs/CERTIFICATION.md, "Agenda da certificação").
 */

const ID = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);

function back(form: FormData) {
  const flow = flowReturnTo(form);
  if (flow) return flow;
  const orderId = ID.safeParse(str(form, "orderId"));
  return orderId.success ? `/app/orders/${orderId.data}` : "/app/orders";
}

const done = (to: string) =>
  `${to}${to.includes("?") ? "&" : "?"}certAgenda=saved#cert-agenda`;

export async function addCertAppointmentAction(form: FormData) {
  const user = await requireUser();
  const to = back(form);
  await run(`${to}#cert-agenda`, async () => {
    const orderId = ID.parse(str(form, "orderId"));
    const input = z
      .object({
        kind: z.enum(CERT_APPOINTMENT_KINDS),
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        time: z.string().max(5),
        place: z.string().max(160),
        notes: z.string().max(2000),
      })
      .parse({
        kind: str(form, "kind"),
        date: str(form, "date"),
        time: str(form, "time"),
        place: str(form, "place"),
        notes: str(form, "notes"),
      });
    const { addCertAppointment } = await import("@/lib/services/cert-agenda");
    await addCertAppointment(user, orderId, {
      ...input,
      time: input.time || null,
      place: input.place || null,
      notes: input.notes || null,
    });
    return done(to);
  });
}

export async function setCertAppointmentStatusAction(form: FormData) {
  const user = await requireUser();
  const to = back(form);
  await run(`${to}#cert-agenda`, async () => {
    const id = ID.parse(str(form, "appointmentId"));
    const status = field(form, "status", z.enum(CERT_APPOINTMENT_STATUSES));
    const { setCertAppointmentStatus } =
      await import("@/lib/services/cert-agenda");
    await setCertAppointmentStatus(user, id, status);
    return done(to);
  });
}
