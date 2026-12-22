"use server";

import { z } from "zod";
import { isWellmix } from "@/lib/auth/permissions";
import { assertScreen } from "@/lib/auth/screens";
import { REQUEST_SCREEN } from "@/lib/request-screens";
import type { SimilarResult } from "@/lib/services/wanted-product";
import { errorCode, oneFile, requireUser } from "./helpers";

const KEY = z.string().trim().min(1).max(160);

/**
 * "Por foto (produto novo)" na TS e no pedido do cliente (dono, 22/12/2026;
 * docs/WANTED_PRODUCTS.md): guarda a foto e devolve os 3 produtos mais
 * parecidos, sem sair da tela.
 */
export async function searchWantedProductAction(
  form: FormData,
): Promise<{ ok: true; result: SimilarResult } | { ok: false; error: string }> {
  const user = await requireUser();
  try {
    if (!isWellmix(user) && user.role !== "customer")
      throw new Error("forbidden");
    assertScreen(user, isWellmix(user) ? REQUEST_SCREEN.ts.screen : "requests");
    const { findSimilarProducts, WantedProductError } =
      await import("@/lib/services/wanted-product");
    const file = await oneFile(form, "photo");
    if (!file) throw new WantedProductError("wanted_photo_invalid");
    const result = await findSimilarProducts(user, {
      file,
      // O cliente não escolhe país nem família: procura no catálogo inteiro.
      origin: isWellmix(user)
        ? {
            country: KEY.parse(form.get("country")),
            family: KEY.parse(form.get("family")),
          }
        : null,
    });
    return { ok: true, result };
  } catch (error) {
    return { ok: false, error: errorCode("/app/new-request/ts", error) };
  }
}
