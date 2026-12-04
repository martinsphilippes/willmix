"use server";

import { z } from "zod";
import { FACTORY_AUTH_SCOPES } from "@/lib/db/schema";
import { assertWellmix } from "@/lib/auth/permissions";
import { requireUser, run, str } from "./helpers";

/*
 * Autorização da Factory (dono, 04/12/2026; docs/SUPPLIER_PRIMACY.md): a
 * Wellmix liga ou desliga a autorização de uma Factory agir no book, no item
 * do book ou no produto. Quem pode (o administrador, quem supervisiona os
 * books e o analista que travou o book) o serviço confere.
 */

const ID = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);

/** Volta só para dentro do portal. */
function backOf(form: FormData) {
  const back = str(form, "back");
  return /^\/app\/[A-Za-z0-9/_?=&.-]{0,300}$/.test(back) && !back.includes("//")
    ? back
    : "/app";
}

const withNotice = (back: string) =>
  `${back.split("#")[0]}${back.includes("?") ? "&" : "?"}factory=saved`;

export async function setFactoryAuthorizationAction(form: FormData) {
  const user = await requireUser();
  const back = backOf(form);
  await run(back, async () => {
    assertWellmix(user);
    const input = z
      .object({
        partyId: ID,
        scope: z.enum(FACTORY_AUTH_SCOPES),
        refId: ID,
        on: z.enum(["1", "0"]),
      })
      .parse({
        partyId: str(form, "partyId"),
        scope: str(form, "scope"),
        refId: str(form, "refId"),
        on: str(form, "on"),
      });
    const { setFactoryAuthorization } =
      await import("@/lib/services/supplier-primacy");
    await setFactoryAuthorization(user, { ...input, on: input.on === "1" });
    return withNotice(back);
  });
}
