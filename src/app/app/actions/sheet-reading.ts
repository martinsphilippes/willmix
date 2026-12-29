"use server";

import { z } from "zod";
import { SHEET_READING_SCOPES } from "@/lib/db";
import { assertWellmix, isWellmix } from "@/lib/auth/permissions";
import { assertAnyScreen } from "@/lib/auth/screens";
import { aiErrorCode, AiError } from "@/lib/integrations/ai";
import { READING_FIELDS } from "@/lib/services/sheet-reading-calc";
import {
  requireUser,
  run,
  str,
  uploadedPhotoKeys,
  field,
  oneFile,
} from "./helpers";

/*
 * Ficha pela foto do quadro: ler (fornecedor ou Wellmix, quem edita a ficha)
 * e decidir divergências (só a Wellmix). O serviço confere papel e acesso de
 * novo; a volta cai na seção do quadro (#board).
 */

const KEY = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);
const SCOPE = z.enum(SHEET_READING_SCOPES);

function backFor(scope: (typeof SHEET_READING_SCOPES)[number], key: string) {
  const k = encodeURIComponent(key);
  // A ficha de compra do pedido saiu em 21/12/2026 (D7b): volta ao pedido.
  if (scope === "order") return `/app/orders/${k}`;
  return `/app/products/${k}`;
}

export async function readSheetBoardAction(form: FormData) {
  const user = await requireUser();
  const scope = SCOPE.safeParse(str(form, "scope"));
  const key = KEY.safeParse(str(form, "sheetKey"));
  const back =
    scope.success && key.success ? backFor(scope.data, key.data) : "/app";
  await run(`${back}#board`, async () => {
    if (isWellmix(user))
      assertAnyScreen(user, ["quotes", "orders", "products"]);
    if (!scope.success || !key.success) throw new Error("invalid_input");
    const photo = (await oneFile(form, "photo")) ?? uploadedPhotoKeys(form)[0];
    if (!photo) throw new Error("photo_required");
    const { readSheetBoard } = await import("@/lib/services/sheet-reading");
    try {
      const r = await readSheetBoard(user, scope.data, key.data, photo);
      return `${back}?board=${r.filled.length}-${r.divergent.length}#board`;
    } catch (error) {
      // Falha da própria IA vira "ai_<motivo>" (crédito, limite, fora do ar…).
      if (error instanceof AiError) throw error;
      if (error instanceof Error && /^ai_|^[a-z_]+$/.test(error.message))
        throw error;
      throw new Error(`ai_${aiErrorCode(error)}`);
    }
  });
}

export async function resolveReadingDivergenceAction(form: FormData) {
  const user = await requireUser();
  const scope = SCOPE.safeParse(str(form, "scope"));
  const key = KEY.safeParse(str(form, "sheetKey"));
  const back =
    scope.success && key.success ? backFor(scope.data, key.data) : "/app";
  await run(`${back}#board`, async () => {
    assertWellmix(user);
    assertAnyScreen(user, ["quotes", "orders", "products"]);
    const readingId = KEY.parse(str(form, "readingId"));
    const target = field(form, "field", z.enum(READING_FIELDS));
    const choice = field(form, "choice", z.enum(["photo", "sheet"]));
    const { resolveReadingDivergence } =
      await import("@/lib/services/sheet-reading");
    await resolveReadingDivergence(user, readingId, target, choice);
    return `${back}?board=resolved#board`;
  });
}
