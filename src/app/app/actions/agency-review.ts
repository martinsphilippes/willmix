"use server";

import { z } from "zod";
import { AGENCY_POOL_HREF } from "@/lib/assign-href";
import { assertScreen } from "@/lib/auth/screens";
import { decideAgencyReview } from "@/lib/services/agency-review";
import { field, flowReturnTo, requireUser, runInPlace, str } from "./helpers";

/*
 * O time da agência valida ou devolve a arte e a foto do pedido (dono,
 * 30/12/2026; docs/AGENCY_POOL.md). O serviço confere quem decide.
 */
export async function decideAgencyReviewAction(form: FormData) {
  const user = await requireUser();
  await runInPlace(flowReturnTo(form) ?? AGENCY_POOL_HREF, async () => {
    assertScreen(user, "orders");
    await decideAgencyReview(
      user,
      z
        .string()
        .regex(/^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/)
        .parse(str(form, "id")),
      field(form, "decision", z.enum(["approve", "return"])),
      field(form, "note", z.string().max(1000).nullish()) ?? "",
    );
  });
}
