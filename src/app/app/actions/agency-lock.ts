"use server";

import { z } from "zod";
import { EXTENSION_MAX_DAYS } from "@/lib/agency-lock";
import { assertScreen } from "@/lib/auth/screens";
import { requireUser, run, str } from "./helpers";

/*
 * Bolsão das agências (dono, 18/12/2026; docs/AGENCY_POOL.md): a agência
 * inicia o trabalho de um pedido e pede a postergação; a Wellmix autoriza ou
 * não. As regras ficam no serviço (src/lib/services/agency-lock.ts).
 */

const ID = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);
const POOL = "/app/orders/agency-pool";

export async function startAgencyWorkAction(form: FormData) {
  const user = await requireUser();
  await run(POOL, async () => {
    assertScreen(user, "orders");
    const orderId = ID.parse(str(form, "orderId"));
    const { startAgencyWork } = await import("@/lib/services/agency-lock");
    await startAgencyWork(user, orderId);
    return `${POOL}?done=started`;
  });
}

export async function requestAgencyExtensionAction(form: FormData) {
  const user = await requireUser();
  await run(POOL, async () => {
    assertScreen(user, "orders");
    const lockId = ID.parse(str(form, "lockId"));
    const days = z.coerce
      .number()
      .int()
      .min(1)
      .max(EXTENSION_MAX_DAYS)
      .parse(str(form, "days"));
    const reason = z.string().max(1000).parse(str(form, "reason"));
    const { requestAgencyExtension } =
      await import("@/lib/services/agency-lock");
    await requestAgencyExtension(user, lockId, days, reason);
    return `${POOL}?done=requested`;
  });
}

export async function decideAgencyExtensionAction(form: FormData) {
  const user = await requireUser();
  await run(POOL, async () => {
    assertScreen(user, "orders");
    const lockId = ID.parse(str(form, "lockId"));
    const approve = z.enum(["approve", "deny"]).parse(str(form, "decision"));
    const { decideAgencyExtension } =
      await import("@/lib/services/agency-lock");
    await decideAgencyExtension(user, lockId, approve === "approve");
    return `${POOL}?done=${approve === "approve" ? "approved" : "denied"}`;
  });
}
