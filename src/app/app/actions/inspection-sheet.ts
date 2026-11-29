"use server";

import { z } from "zod";
import { assertScreen } from "@/lib/auth/screens";
import {
  INSPECTION_FIELDS,
  InspectionSheetValueError,
  isInspectionPhotoSlot,
} from "@/lib/inspection-sheet";
import {
  files,
  requireUser,
  run,
  runInPlace,
  str,
  uploadedPhotoKeys,
} from "./helpers";

/*
 * Relatório de inspeção por produto do pedido (docs/INSPECTION_SHEET.md).
 * Aqui só o formato; o serviço confere quem faz e a situação de cada linha.
 */

const ID = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/;
const backOf = (orderId: string) =>
  ID.test(orderId) ? `/app/orders/${orderId}/inspection-sheet` : "/app";

function itemIds(form: FormData, key = "itemId") {
  return z
    .array(z.string().regex(ID))
    .max(500)
    .parse(form.getAll(key).map(String));
}

/** Campos do formulário: `<coluna>_<item do pedido>`; só os que vieram. */
function entriesOf(form: FormData) {
  return itemIds(form).map((itemId) => {
    const values: Record<string, string> = {};
    for (const key of INSPECTION_FIELDS) {
      const raw = form.get(`${key}_${itemId}`);
      if (typeof raw === "string") values[key] = raw.slice(0, 80);
    }
    // "Medido" das colunas que o portal já tem: `m_<coluna>_<item>`.
    const measured: Record<string, string> = {};
    for (const key of INSPECTION_FIELDS) {
      const raw = form.get(`m_${key}_${itemId}`);
      if (typeof raw === "string") measured[key] = raw.slice(0, 80);
    }
    return { itemId, values, measured };
  });
}

/** Valor recusado: o erro leva o nome do campo, para a tela apontar. */
async function saving(fn: () => Promise<void>) {
  try {
    await fn();
  } catch (error) {
    if (error instanceof InspectionSheetValueError)
      throw new Error("inspection_sheet_invalid");
    throw error;
  }
}

/** Grava os dados digitados e, com `intent=submit`, envia para a Wellmix. */
export async function saveInspectionSheetAction(form: FormData) {
  const user = await requireUser();
  const orderId = str(form, "orderId");
  await run(backOf(orderId), async () => {
    assertScreen(user, "orders");
    z.string().regex(ID).parse(orderId);
    const service = await import("@/lib/services/inspection-sheet");
    await saving(() =>
      service.saveInspectionValues(user, orderId, entriesOf(form)),
    );
    if (str(form, "intent") !== "submit")
      return `${backOf(orderId)}?done=saved`;
    await service.submitInspectionSheet(user, orderId);
    return `${backOf(orderId)}?done=submitted`;
  });
}

/** Foto (ou arquivo sem fundo) de um grupo de um produto. */
export async function addInspectionPhotoAction(form: FormData) {
  const user = await requireUser();
  const orderId = str(form, "orderId");
  const itemId = str(form, "itemId");
  await runInPlace(`${backOf(orderId)}#item-${itemId}`, async () => {
    assertScreen(user, "orders");
    z.string().regex(ID).parse(orderId);
    z.string().regex(ID).parse(itemId);
    const slot = str(form, "slot");
    if (!isInspectionPhotoSlot(slot)) throw new Error("invalid_input");
    const sent = files(form, "photo");
    const photoKeys = uploadedPhotoKeys(form);
    const fileKey = str(form, "uploadedFileId");
    if (fileKey)
      z.string()
        .regex(/^[A-Za-z0-9_.-]{1,64}$/)
        .parse(fileKey);
    const service = await import("@/lib/services/inspection-sheet");
    // Antes de gravar qualquer arquivo: a linha aceita foto agora?
    await service.assertCanAddInspectionPhoto(
      user,
      orderId,
      itemId,
      slot,
      Math.max(1, sent.length + photoKeys.length + (fileKey ? 1 : 0)),
    );
    const documents = await import("@/lib/services/documents");
    const target = {
      orderId,
      type: "photo" as const,
      visibility: "supplier" as const,
    };
    const ids: string[] = [];
    for (const file of sent)
      ids.push((await documents.uploadDocument(user, file, target)).id);
    for (const key of photoKeys)
      ids.push((await documents.registerUploadedPhoto(user, key, target)).id);
    if (fileKey)
      ids.push(
        (await documents.registerUploadedDocument(user, fileKey, target)).id,
      );
    await service.addInspectionPhotos(user, orderId, itemId, slot, ids);
  });
}

export async function removeInspectionPhotoAction(form: FormData) {
  const user = await requireUser();
  const orderId = str(form, "orderId");
  const itemId = str(form, "itemId");
  await runInPlace(`${backOf(orderId)}#item-${itemId}`, async () => {
    assertScreen(user, "orders");
    z.string().regex(ID).parse(orderId);
    z.string().regex(ID).parse(itemId);
    const documentId = z.string().regex(ID).parse(str(form, "documentId"));
    const { removeInspectionPhoto } =
      await import("@/lib/services/inspection-sheet");
    await removeInspectionPhoto(
      user,
      orderId,
      itemId,
      str(form, "slot"),
      documentId,
    );
  });
}

/** Wellmix: aprova ou devolve uma linha, ou aprova todas as enviadas. */
export async function reviewInspectionSheetAction(form: FormData) {
  const user = await requireUser();
  const orderId = str(form, "orderId");
  await run(backOf(orderId), async () => {
    assertScreen(user, "orders");
    z.string().regex(ID).parse(orderId);
    const decision = z
      .enum(["approved", "rejected"])
      .parse(str(form, "decision"));
    const note = z.string().max(1000).parse(str(form, "note")) || null;
    const { reviewInspectionSheet } =
      await import("@/lib/services/inspection-sheet");
    await reviewInspectionSheet(user, orderId, itemIds(form), decision, note, {
      useMeasured: str(form, "useMeasured") === "yes",
    });
    return `${backOf(orderId)}?done=${decision}`;
  });
}
