"use server";

import { z } from "zod";
import { assertScreen } from "@/lib/auth/screens";
import {
  INSPECTION_FIELDS,
  InspectionSheetValueError,
  isInspectionPhotoSlot,
} from "@/lib/inspection-sheet";
import type { User } from "@/lib/db";
import type { FormActionState } from "@/lib/form-action-state";
import {
  files,
  flowReturnTo,
  requireUser,
  withQuery,
  run,
  runInPlace,
  runState,
  str,
  uploadedPhotoKeys,
  field,
} from "./helpers";

/*
 * Relatório de inspeção por produto do pedido (docs/INSPECTION_SHEET.md).
 * Aqui só o formato; o serviço confere quem faz e a situação de cada linha.
 */

const ID = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/;
const pageOf = (orderId: string) =>
  ID.test(orderId) ? `/app/orders/${orderId}/inspection-sheet` : "/app";

/** O produto aberto (`focusItem`, `nextItem`…): só o id, como no endereço. */
const ITEM = /^[A-Za-z0-9_-]{1,64}$/;

/**
 * A tela de um produto do relatório (dono, 19/12/2026): o passo Inspeção
 * com `?item=`, ou a página do relatório com `?item=`.
 */
const productBack = (form: FormData, orderId: string, itemId: string) => {
  const step = flowReturnTo(form);
  return step
    ? `${step.split("?")[0]}?item=${itemId}#inspection-sheet`
    : `${pageOf(orderId)}?item=${itemId}`;
};

/**
 * Para onde a ação volta: a tela do passo Inspeção de onde ela veio
 * (`returnTo`, só /app/flow/..., com o produto aberto quando veio da tela
 * dele), na âncora da tabela, ou a página do relatório (no produto aberto,
 * `focusItem`).
 */
const backFor = (form: FormData, orderId: string) => {
  const step = flowReturnTo(form);
  if (step) return `${step}#inspection-sheet`;
  const item = str(form, "focusItem");
  return ID.test(orderId) && ITEM.test(item)
    ? `${pageOf(orderId)}?item=${item}`
    : pageOf(orderId);
};

function itemIds(form: FormData, key = "itemId") {
  return z
    .array(z.string().regex(ID))
    .max(500)
    .parse(form.getAll(key).map(String));
}

/** `?sheetDone=` antes da âncora (a tela do passo tem os avisos dela). */
const withDone = (back: string, done: string) =>
  withQuery(back, "sheetDone", done);

/** Campos do formulário: `<coluna>_<item do pedido>`; só os que vieram. */
function entriesOf(form: FormData) {
  return itemIds(form).map((itemId) => {
    const values: Record<string, string> = {};
    for (const key of INSPECTION_FIELDS) {
      const raw = form.get(`${key}_${itemId}`);
      if (typeof raw === "string") values[key] = raw.slice(0, 80);
    }
    return { itemId, values };
  });
}

/** Evidências da validação (fotos, vídeo, foto comercial e os dados). */
const EVIDENCE = /^(?:[a-z_]{1,32}|f\.[A-Za-z0-9]{1,32})$/;

/** Respostas do Supplier aos Não: `reply_<item>_<evidência>`. */
function repliesOf(form: FormData, ids: string[]) {
  const out: Record<string, Record<string, string>> = {};
  for (const [name, raw] of form.entries()) {
    if (typeof raw !== "string" || !raw.trim() || !name.startsWith("reply_"))
      continue;
    const rest = name.slice("reply_".length);
    const itemId = ids.find((id) => rest.startsWith(`${id}_`));
    if (!itemId) continue;
    const key = rest.slice(itemId.length + 1);
    if (!EVIDENCE.test(key)) continue;
    (out[itemId] ??= {})[key] = raw.trim().slice(0, 1000);
  }
  return out;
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

/**
 * Grava os dados digitados e, com `intent=submit`, envia para a Wellmix. Na
 * tela do produto (`focusItem`), envia só o produto dela, e `intent=prev` ou
 * `next` grava e leva ao produto vizinho (`prevItem`, `nextItem`).
 */
async function saveSheet(user: User, form: FormData, back: string) {
  const orderId = str(form, "orderId");
  assertScreen(user, "orders");
  z.string().regex(ID).parse(orderId);
  const service = await import("@/lib/services/inspection-sheet");
  await saving(() =>
    service.saveInspectionValues(user, orderId, entriesOf(form)),
  );
  const intent = str(form, "intent");
  if (intent === "prev" || intent === "next") {
    const go = str(form, intent === "next" ? "nextItem" : "prevItem");
    return ITEM.test(go)
      ? productBack(form, orderId, go)
      : withDone(back, "saved");
  }
  // "Enviar assim mesmo" (dono, 20/12/2026): com dado fora dos 5%, envia
  // com o alerta para a Wellmix.
  if (intent !== "submit" && intent !== "submit_anyway")
    return withDone(back, "saved");
  const ids = itemIds(form);
  // Produto reprovado: o que o fornecedor corrigiu (`fix_<item>`).
  const fixes: Record<string, string> = {};
  for (const itemId of ids) {
    const raw = form.get(`fix_${itemId}`);
    if (typeof raw === "string" && raw.trim())
      fixes[itemId] = raw.trim().slice(0, 1000);
  }
  const focus = str(form, "focusItem");
  await service.submitInspectionSheet(user, orderId, {
    fixes,
    replies: repliesOf(form, ids),
    only: ITEM.test(focus) && ids.includes(focus) ? [focus] : null,
    anyway: intent === "submit_anyway",
  });
  return withDone(back, "submitted");
}

export async function saveInspectionSheetAction(form: FormData) {
  const user = await requireUser();
  const back = backFor(form, str(form, "orderId"));
  await run(back, () => saveSheet(user, form, back));
}

/**
 * A mesma gravação para a tela do produto (`ActionForm`): com erro, a tela
 * não recarrega e o que foi digitado continua nos campos (celular na
 * fábrica: um valor recusado não apaga os outros).
 */
export async function saveInspectionSheetStateAction(
  _prev: FormActionState,
  form: FormData,
): Promise<FormActionState> {
  const user = await requireUser();
  const back = backFor(form, str(form, "orderId"));
  return runState(back, () => saveSheet(user, form, back));
}

/** Foto (ou arquivo sem fundo) de um grupo de um produto. */
export async function addInspectionPhotoAction(form: FormData) {
  const user = await requireUser();
  const orderId = str(form, "orderId");
  const itemId = str(form, "itemId");
  await runInPlace(backFor(form, orderId), async () => {
    assertScreen(user, "orders");
    z.string().regex(ID).parse(orderId);
    z.string().regex(ID).parse(itemId);
    const slot = str(form, "slot");
    if (!isInspectionPhotoSlot(slot)) throw new Error("invalid_input");
    const sent = await files(form, "photo");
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
      // O vídeo do produto (com e sem embalagem, funcionando; dono,
      // 20/12/2026) sobe direto ao armazenamento, como arquivo de vídeo.
      videoOnly: slot === "video",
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
  await runInPlace(backFor(form, orderId), async () => {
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
  const back = backFor(form, orderId);
  await run(back, async () => {
    assertScreen(user, "orders");
    z.string().regex(ID).parse(orderId);
    const decision = z
      .enum(["approved", "rejected"])
      .parse(str(form, "decision"));
    const note = field(form, "note", z.string().max(1000)) || null;
    const { reviewInspectionSheet } =
      await import("@/lib/services/inspection-sheet");
    await reviewInspectionSheet(user, orderId, itemIds(form), decision, note, {
      useInformed: str(form, "useInformed") === "yes",
    });
    return withDone(back, decision);
  });
}

/**
 * Wellmix (ou o GP): Sim ou Não a cada evidência do produto (dono,
 * 20/12/2026). Campos `d.<evidência>` = yes|no e `n.<evidência>` = motivo.
 */
export async function reviewInspectionEvidenceAction(form: FormData) {
  const user = await requireUser();
  const orderId = str(form, "orderId");
  const back = backFor(form, orderId);
  await run(back, async () => {
    assertScreen(user, "orders");
    z.string().regex(ID).parse(orderId);
    const itemId = z.string().regex(ID).parse(str(form, "itemId"));
    const decisions: Record<string, { ok: boolean; note: string | null }> = {};
    for (const [name, raw] of form.entries()) {
      if (typeof raw !== "string" || !name.startsWith("d.")) continue;
      const key = name.slice(2);
      if (!EVIDENCE.test(key) || (raw !== "yes" && raw !== "no")) continue;
      const note = z
        .string()
        .max(1000)
        .parse(str(form, `n.${key}`));
      decisions[key] = { ok: raw === "yes", note: note || null };
    }
    const { reviewInspectionEvidence } =
      await import("@/lib/services/inspection-sheet");
    const outcome = await reviewInspectionEvidence(
      user,
      orderId,
      itemId,
      decisions,
      { useInformed: str(form, "useInformed") === "yes" },
    );
    return withDone(back, outcome === "submitted" ? "reviewSaved" : outcome);
  });
}

/** Wellmix: reprova o produto na qualidade (conta tentativa). */
export async function rejectInspectionProductAction(form: FormData) {
  const user = await requireUser();
  const orderId = str(form, "orderId");
  const back = backFor(form, orderId);
  await run(back, async () => {
    assertScreen(user, "orders");
    z.string().regex(ID).parse(orderId);
    const itemId = z.string().regex(ID).parse(str(form, "itemId"));
    const note = field(form, "note", z.string().max(1000)) || null;
    const { rejectInspectionProduct } =
      await import("@/lib/services/inspection-sheet");
    await rejectInspectionProduct(user, orderId, itemId, note);
    return withDone(back, "product_rejected");
  });
}
