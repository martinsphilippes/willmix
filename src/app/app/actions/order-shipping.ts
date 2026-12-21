"use server";

import { z } from "zod";
import { assertScreen } from "@/lib/auth/screens";
import {
  files,
  flowReturnTo,
  requireUser,
  run,
  str,
  uploadedPhotoKeys,
  withQuery,
} from "./helpers";

/*
 * Dados do pedido para o booking (dono, 21/12/2026; docs/INSPECTION_SHEET.md,
 * seção 11). Aqui só o formato; o serviço confere quem faz e a situação.
 */

const ID = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/;
const KEY = /^(?:[a-zA-Z]{1,24}|box\.[A-Za-z0-9-]{1,24})$/;

/** Volta à tela do passo (Inspeção ou Amostra), no quadro do pedido. */
const backOf = (form: FormData, orderId: string) => {
  const step = flowReturnTo(form);
  return step ?? (ID.test(orderId) ? `/app/orders/${orderId}` : "/app");
};
const done = (back: string, value: string) =>
  `${withQuery(back.split("#")[0], "shippingDone", value)}#order-shipping`;

const num = (raw: string) => {
  const n = Number(raw.replace(/\s/g, "").replace(",", "."));
  return raw.trim() && Number.isFinite(n) && n > 0 && n < 1e6 ? n : null;
};

export async function saveOrderShippingAction(form: FormData) {
  const user = await requireUser();
  const orderId = str(form, "orderId");
  const back = backOf(form, orderId);
  await run(`${back.split("#")[0]}#order-shipping`, async () => {
    assertScreen(user, "orders");
    z.string().regex(ID).parse(orderId);
    const cartons: Record<string, string> = {};
    for (const [name, raw] of form.entries())
      if (typeof raw === "string" && name.startsWith("cartons_")) {
        const key = name.slice("cartons_".length);
        if (ID.test(key)) cartons[key] = raw.slice(0, 12);
      }
    // Inspeção parcial: as peças de cada cor (item → cor → peças).
    const colorPieces: Record<string, Record<string, string>> = {};
    for (const [name, raw] of form.entries()) {
      const m =
        typeof raw === "string" ? /^color_(.+)_(\d{1,3})$/.exec(name) : null;
      if (!m || !ID.test(m[1])) continue;
      const color = str(form, `colorname_${m[1]}_${m[2]}`).slice(0, 80);
      if (!color) continue;
      colorPieces[m[1]] = {
        ...(colorPieces[m[1]] ?? {}),
        [color]: String(raw).slice(0, 12),
      };
    }
    const saveAs = str(form, "saveAs");
    const svc = await import("@/lib/services/order-shipping");
    await svc.saveOrderShipping(user, orderId, {
      address: form.has("address") ? str(form, "address") : undefined,
      saveAs: saveAs && ID.test(saveAs) ? saveAs : null,
      originPort: form.has("originPort") ? str(form, "originPort") : undefined,
      cartons,
      // Inspeção parcial (docs/FREIGHT_BOOKING.md): a nova data do que falta.
      nextInspectionAt: form.has("nextInspectionAt")
        ? str(form, "nextInspectionAt")
        : undefined,
      colorPieces: Object.keys(colorPieces).length ? colorPieces : undefined,
    });
    if (str(form, "intent") === "submit") {
      await svc.submitOrderShipping(user, orderId);
      return done(back, "submitted");
    }
    return done(back, "saved");
  });
}

/** Monta e fecha uma caixa do pedido de amostras. */
export async function addShippingBoxAction(form: FormData) {
  const user = await requireUser();
  const orderId = str(form, "orderId");
  const back = backOf(form, orderId);
  await run(`${back.split("#")[0]}#order-shipping`, async () => {
    assertScreen(user, "orders");
    z.string().regex(ID).parse(orderId);
    const items: Array<{
      orderItemId: string;
      variation: string | null;
      qty: number;
    }> = [];
    for (let i = 0; i < 500; i++) {
      const unit = form.get(`unit_${i}`);
      if (typeof unit !== "string") break;
      const qty = Number(str(form, `qty_${i}`) || "0");
      if (!qty) continue;
      const [orderItemId, ...rest] = unit.split("|");
      z.string().regex(ID).parse(orderItemId);
      if (!Number.isInteger(qty) || qty < 0) throw new Error("invalid_input");
      items.push({
        orderItemId,
        variation: rest.join("|").slice(0, 120) || null,
        qty,
      });
    }
    const svc = await import("@/lib/services/order-shipping");
    const documents = await import("@/lib/services/documents");
    const target = {
      orderId,
      type: "photo" as const,
      visibility: "supplier" as const,
    };
    const [file] = files(form, "photo");
    const [key] = uploadedPhotoKeys(form);
    const photo = file
      ? (await documents.uploadDocument(user, file, target)).id
      : key
        ? (await documents.registerUploadedPhoto(user, key, target)).id
        : null;
    await svc.addShippingBox(user, orderId, {
      items,
      photoDocumentId: photo,
      lengthCm: num(str(form, "lengthCm")),
      widthCm: num(str(form, "widthCm")),
      heightCm: num(str(form, "heightCm")),
      label: str(form, "label").slice(0, 80) || null,
    });
    return done(back, "boxAdded");
  });
}

export async function removeShippingBoxAction(form: FormData) {
  const user = await requireUser();
  const orderId = str(form, "orderId");
  const back = backOf(form, orderId);
  await run(`${back.split("#")[0]}#order-shipping`, async () => {
    assertScreen(user, "orders");
    z.string().regex(ID).parse(orderId);
    const boxId = z
      .string()
      .regex(/^[A-Za-z0-9-]{1,24}$/)
      .parse(str(form, "boxId"));
    const { removeShippingBox } = await import("@/lib/services/order-shipping");
    await removeShippingBox(user, orderId, boxId);
    return done(back, "boxRemoved");
  });
}

/** Wellmix (ou o GP): Sim ou Não em cada dado (`d.<chave>`, `n.<chave>`). */
export async function reviewOrderShippingAction(form: FormData) {
  const user = await requireUser();
  const orderId = str(form, "orderId");
  const back = backOf(form, orderId);
  await run(`${back.split("#")[0]}#order-shipping`, async () => {
    assertScreen(user, "orders");
    z.string().regex(ID).parse(orderId);
    const decisions: Record<string, { ok: boolean; note: string | null }> = {};
    for (const [name, raw] of form.entries()) {
      if (typeof raw !== "string" || !name.startsWith("d.")) continue;
      const key = name.slice(2);
      if (!KEY.test(key) || (raw !== "yes" && raw !== "no")) continue;
      decisions[key] = {
        ok: raw === "yes",
        note: str(form, `n.${key}`).slice(0, 1000) || null,
      };
    }
    const { reviewOrderShipping } =
      await import("@/lib/services/order-shipping");
    const outcome = await reviewOrderShipping(
      user,
      orderId,
      decisions,
      str(form, "destinationPort").slice(0, 120) || null,
    );
    return done(back, outcome === "submitted" ? "reviewSaved" : outcome);
  });
}
