"use server";

import { z } from "zod";
import { assertScreen } from "@/lib/auth/screens";
import { flowReturnTo, requireUser, run, str } from "./helpers";

/*
 * Briefing da arte do pedido (dono, 04/12/2026, card H05; docs/ARTWORK.md,
 * "Briefing da arte"): a Wellmix grava o pedido à agência.
 */

const ID = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);
const TEXT = z.string().max(8000);

export async function saveArtBriefAction(form: FormData) {
  const user = await requireUser();
  const orderId = ID.safeParse(str(form, "orderId"));
  const to =
    flowReturnTo(form) ??
    (orderId.success ? `/app/orders/${orderId.data}` : "/app/orders");
  await run(`${to}#art-brief`, async () => {
    assertScreen(user, "orders");
    const id = ID.parse(str(form, "orderId"));
    const text = TEXT.parse(str(form, "text"));
    const { saveArtBrief } = await import("@/lib/services/art-brief");
    await saveArtBrief(user, id, text);
    const sep = to.includes("?") ? "&" : "?";
    return `${to}${sep}artBrief=saved#art-brief`;
  });
}
