"use server";

import { z } from "zod";
import { ForbiddenError } from "@/lib/auth/permissions";
import { MESSAGE_MAX_LENGTH } from "@/lib/db/schema";
import { errorCode, requireUser } from "./helpers";

/*
 * Conversa do produto entre a Agência e o Supplier (dono, 17/12/2026; serviço
 * em src/lib/services/product-chat.ts, que confere quem lê e escreve). Devolvem
 * dados: a tela do passo continua onde está.
 */

const ID = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);

export type ProductChatResult<T> =
  { ok: true; data: T } | { ok: false; error: string };

async function guard<T>(fn: () => Promise<T>): Promise<ProductChatResult<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (error) {
    if (error instanceof ForbiddenError)
      return { ok: false, error: "forbidden" };
    return { ok: false, error: errorCode("productChat", error) };
  }
}

const viewSchema = z.object({ orderId: ID, orderItemId: ID });

export async function productChatViewAction(input: unknown) {
  const user = await requireUser({ consult: true });
  return guard(async () => {
    const { orderId, orderItemId } = viewSchema.parse(input);
    const { productChatView } = await import("@/lib/services/product-chat");
    return productChatView(user, orderId, orderItemId);
  });
}

const postSchema = z.object({
  orderId: ID,
  orderItemId: ID,
  stepId: z.string().max(60),
  body: z.string().trim().min(1).max(MESSAGE_MAX_LENGTH),
});

export async function productChatPostAction(input: unknown) {
  const user = await requireUser();
  return guard(async () => {
    const parsed = postSchema.parse(input);
    const { postProductChat, productChatView } =
      await import("@/lib/services/product-chat");
    await postProductChat(user, parsed);
    return productChatView(user, parsed.orderId, parsed.orderItemId);
  });
}

/** Id do arquivo que o navegador subiu direto ao armazenamento. */
const uploadedId = z.string().regex(/^[A-Za-z0-9_.-]{1,64}$/);

/**
 * Anexo na conversa do produto (dono, 17/12/2026): uma mensagem por arquivo,
 * com o texto digitado. Até ~3,5 MB o arquivo vem no formulário; maior, o
 * navegador já o subiu direto ao armazenamento e manda só o id.
 */
export async function productChatSendFileAction(form: FormData) {
  const user = await requireUser();
  return guard(async () => {
    const orderId = ID.parse(form.get("orderId"));
    const orderItemId = ID.parse(form.get("orderItemId"));
    const stepId = z
      .string()
      .max(60)
      .parse(form.get("stepId") ?? "");
    const body = z
      .string()
      .trim()
      .max(MESSAGE_MAX_LENGTH)
      .parse(form.get("body") ?? "");
    const file = form.get("file");
    const uploaded = form.get("uploadedFileId");
    if (file instanceof File && file.size === 0) throw new Error("empty");
    const attachment =
      file instanceof File
        ? file
        : typeof uploaded === "string" && uploaded
          ? { fileKey: uploadedId.parse(uploaded) }
          : null;
    if (!attachment) throw new Error("upload_missing");
    const { postProductChat, productChatView } =
      await import("@/lib/services/product-chat");
    await postProductChat(user, {
      orderId,
      orderItemId,
      stepId,
      body,
      attachment,
    });
    return productChatView(user, orderId, orderItemId);
  });
}
