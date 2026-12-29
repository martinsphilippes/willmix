"use server";

import { z } from "zod";
import { AGENCY_POOL_HREF } from "@/lib/assign-href";
import { assertScreen } from "@/lib/auth/screens";
import {
  field,
  files,
  requireUser,
  run,
  runInPlace,
  str,
  uploadedPhotoKeys,
} from "./helpers";

/*
 * Foto comercial sem pedido (dono, 22/12/2026; docs/AGENCY_POOL.md): pedir e
 * cancelar na ficha do produto; iniciar, enviar, aprovar ou devolver na tela
 * do pedido de foto. Aqui só o formato; o serviço confere quem pode.
 */

const ID = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/);
const TEXT = z.string().max(1000);
const service = () => import("@/lib/services/commercial-photo-request");
const pathOf = (id: string) => `/app/orders/agency-pool/photo/${id}`;

/** A ficha do produto (aba Fotos) ou a tela do pedido de foto. */
const backOf = (form: FormData) => {
  const productId = str(form, "productId");
  if (ID.safeParse(productId).success)
    return `/app/products/${productId}?from=photos#photos`;
  const id = str(form, "id");
  return ID.safeParse(id).success ? pathOf(id) : AGENCY_POOL_HREF;
};

export async function requestCommercialPhotoAction(form: FormData) {
  const user = await requireUser();
  await runInPlace(backOf(form), async () => {
    assertScreen(user, "products");
    const productId = ID.parse(str(form, "productId"));
    const brief = field(form, "brief", TEXT);
    await (await service()).requestCommercialPhoto(user, productId, brief);
  });
}

export async function cancelPhotoRequestAction(form: FormData) {
  const user = await requireUser();
  await runInPlace(backOf(form), async () => {
    assertScreen(user, "products");
    const id = ID.parse(str(form, "id"));
    await (await service()).cancelPhotoRequest(user, id);
  });
}

export async function startPhotoRequestAction(form: FormData) {
  const user = await requireUser();
  const id = str(form, "id");
  await run(backOf(form), async () => {
    assertScreen(user, "orders");
    await (await service()).startPhotoRequest(user, ID.parse(id));
    return pathOf(id);
  });
}

export async function submitPhotoRequestAction(form: FormData) {
  const user = await requireUser();
  await runInPlace(backOf(form), async () => {
    assertScreen(user, "orders");
    const id = ID.parse(str(form, "id"));
    const s = await service();
    // Antes de guardar o arquivo: quem não pode enviar não deixa arquivo solto.
    const request = await s.assertCanSubmitPhoto(user, id);
    const documents = await import("@/lib/services/documents");
    // Interna até a aprovação: só a Wellmix e quem enviou abrem.
    const target = {
      productId: request.productId,
      type: "photo" as const,
      visibility: "internal" as const,
    };
    const [file] = await files(form, "photo");
    const [key] = uploadedPhotoKeys(form);
    if (!file && !key) throw new Error("file_required");
    const doc = file
      ? await documents.uploadDocument(user, file, target)
      : await documents.registerUploadedPhoto(user, key, target);
    await s.submitPhotoRequest(user, id, doc.id);
  });
}

export async function decidePhotoRequestAction(form: FormData) {
  const user = await requireUser();
  await runInPlace(backOf(form), async () => {
    assertScreen(user, "orders");
    const id = ID.parse(str(form, "id"));
    const s = await service();
    if (field(form, "decision", z.enum(["approve", "return"])) === "return") {
      await s.returnPhotoRequest(user, id, field(form, "note", TEXT));
      return;
    }
    await s.approvePhotoRequest(user, id);
    // A aprovação já vale no portal: a recusa do Sankhya fica no quadro
    // ("falta enviar ao Sankhya") e o job tenta de novo.
    await s.sendPhotoToSankhya(user, id).catch((error) => {
      if (!(error instanceof s.PhotoRequestError))
        console.error("[photo-request] envio na aprovação", id, error);
    });
  });
}

export async function sendPhotoToSankhyaAction(form: FormData) {
  const user = await requireUser();
  await runInPlace(backOf(form), async () => {
    const id = ID.parse(str(form, "id"));
    await (await service()).sendPhotoToSankhya(user, id);
  });
}
