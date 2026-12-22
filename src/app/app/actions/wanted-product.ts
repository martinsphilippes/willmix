"use server";

import { z } from "zod";
import { isWellmix } from "@/lib/auth/permissions";
import { assertScreen } from "@/lib/auth/screens";
import { REQUEST_SCREEN } from "@/lib/request-screens";
import type { SimilarResult } from "@/lib/services/wanted-product";
import { errorCode, oneFile, requireUser } from "./helpers";

const KEY = z.string().trim().min(1).max(160);

/**
 * "Por foto (produto novo)" na TS (dono, 22/12/2026; docs/WANTED_PRODUCTS.md):
 * guarda a foto e devolve os 3 produtos mais parecidos, sem sair da tela.
 */
export async function searchWantedProductAction(
  form: FormData,
): Promise<{ ok: true; result: SimilarResult } | { ok: false; error: string }> {
  const user = await requireUser();
  try {
    if (!isWellmix(user)) throw new Error("forbidden");
    assertScreen(user, REQUEST_SCREEN.ts.screen);
    const { findSimilarProducts, WantedProductError } =
      await import("@/lib/services/wanted-product");
    const file = await oneFile(form, "photo");
    if (!file) throw new WantedProductError("wanted_photo_invalid");
    const result = await findSimilarProducts(user, {
      file,
      country: KEY.parse(form.get("country")),
      family: KEY.parse(form.get("family")),
    });
    return { ok: true, result };
  } catch (error) {
    return { ok: false, error: errorCode("/app/new-request/ts", error) };
  }
}
