"use server";

import { z } from "zod";
import { assertScreen } from "@/lib/auth/screens";
import {
  files,
  flowReturnTo,
  requireUser,
  runInPlace,
  str,
  uploadedPhotoKeys,
} from "./helpers";

/*
 * Foto comercial do produto enviada pela agência no passo Artwork (dono,
 * 20/12/2026; docs/INSPECTION_SHEET.md, seção 10.8). Aqui só o formato; o
 * serviço confere quem envia.
 */

const ID = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/;
const backOf = (form: FormData, orderId: string) =>
  flowReturnTo(form) ?? (ID.test(orderId) ? `/app/orders/${orderId}` : "/app");

export async function addCommercialPhotoAction(form: FormData) {
  const user = await requireUser();
  const orderId = str(form, "orderId");
  const itemId = str(form, "itemId");
  await runInPlace(backOf(form, orderId), async () => {
    assertScreen(user, "orders");
    z.string().regex(ID).parse(orderId);
    z.string().regex(ID).parse(itemId);
    const sent = await files(form, "photo");
    const keys = uploadedPhotoKeys(form);
    const service = await import("@/lib/services/commercial-photo");
    await service.assertCanSendCommercialPhoto(
      user,
      orderId,
      itemId,
      Math.max(1, sent.length + keys.length),
    );
    const documents = await import("@/lib/services/documents");
    // Visível ao Supplier e à agência do pedido (a foto 7 da inspeção).
    const target = {
      orderId,
      type: "photo" as const,
      visibility: "supplier" as const,
    };
    const ids: string[] = [];
    for (const file of sent)
      ids.push((await documents.uploadDocument(user, file, target)).id);
    for (const key of keys)
      ids.push((await documents.registerUploadedPhoto(user, key, target)).id);
    await service.addCommercialPhotos(user, orderId, itemId, ids);
  });
}

export async function removeCommercialPhotoAction(form: FormData) {
  const user = await requireUser();
  const orderId = str(form, "orderId");
  const itemId = str(form, "itemId");
  await runInPlace(backOf(form, orderId), async () => {
    assertScreen(user, "orders");
    z.string().regex(ID).parse(orderId);
    z.string().regex(ID).parse(itemId);
    const documentId = z.string().regex(ID).parse(str(form, "documentId"));
    const { removeCommercialPhoto } =
      await import("@/lib/services/commercial-photo");
    await removeCommercialPhoto(user, orderId, itemId, documentId);
  });
}
