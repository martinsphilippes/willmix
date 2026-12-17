"use server";

import { z } from "zod";
import { assertScreen } from "@/lib/auth/screens";
import { files, requireUser, run, str } from "./helpers";

/*
 * Documento do pedido (docs/ORDER_SIGNATURE.md): assinar. Aqui só o formato;
 * o serviço confere quem pode ver o documento, de quem é a vez e a versão.
 */

const ID = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/;

export async function signOrderDocumentAction(form: FormData) {
  const user = await requireUser();
  const orderId = str(form, "orderId");
  const back = ID.test(orderId)
    ? `/app/orders/${orderId}/purchase-order`
    : "/app";
  await run(back, async () => {
    assertScreen(user, "orders");
    const id = z.string().regex(ID).parse(orderId);
    const name = str(form, "name");
    if (name.length > 200) throw new Error("signature_name_required");
    const { signOrderDocument } =
      await import("@/lib/services/order-signature");
    await signOrderDocument(user, id, {
      name,
      agree: form.get("agree") === "on",
      hash: z
        .string()
        .regex(/^[a-f0-9]{64}$/)
        .parse(str(form, "hash")),
      onBehalfOfSupplier: str(form, "onBehalf") === "1",
      // PDF baixado, assinado e anexado de volta (opcional: sem ele, aceite).
      signedFile: files(form, "signedFile")[0] ?? null,
      // Arquivo grande: já subiu direto ao armazenamento; vem só o id.
      signedFileKey: /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(
        str(form, "uploadedFileId"),
      )
        ? str(form, "uploadedFileId")
        : null,
    });
    return `/app/orders/${id}/purchase-order?signed=1`;
  });
}

/**
 * "Enviar para assinatura": quem fez a arte (ou a Wellmix) manda o documento
 * do pedido para as duas assinaturas. O serviço confere papel, etapa e o que
 * falta (arte enviada e selo aplicado).
 */
export async function sendOrderForSignatureAction(form: FormData) {
  const user = await requireUser();
  const orderId = str(form, "orderId");
  const back = ID.test(orderId)
    ? `/app/orders/${orderId}/purchase-order`
    : "/app";
  await run(back, async () => {
    assertScreen(user, "orders");
    const id = z.string().regex(ID).parse(orderId);
    const { sendOrderForSignature } =
      await import("@/lib/services/order-signature");
    await sendOrderForSignature(user, id);
    return `/app/orders/${id}/purchase-order?sent=1`;
  });
}

/** Administrador: devolve a assinatura do fornecedor (arquivo errado). */
export async function reopenSupplierSignatureAction(form: FormData) {
  const user = await requireUser();
  const orderId = str(form, "orderId");
  const back = ID.test(orderId)
    ? `/app/orders/${orderId}/purchase-order`
    : "/app";
  await run(back, async () => {
    assertScreen(user, "orders");
    const id = z.string().regex(ID).parse(orderId);
    const reason = str(form, "reason");
    if (reason.length > 500) throw new Error("signature_reason_required");
    const { reopenSupplierSignature } =
      await import("@/lib/services/order-signature");
    await reopenSupplierSignature(user, id, reason);
    return `/app/orders/${id}/purchase-order?reopened=1`;
  });
}

/**
 * Contrato assinado e carimbado pela tabela do passo (dono, 17/12/2026;
 * docs/FLOW_MENU.md, "Contrato antes da Embalagem"): na lista dos pedidos,
 * quem assina (a Wellmix, o fornecedor do pedido ou o administrador pelo
 * fornecedor) sobe o arquivo assinado sem abrir a página do contrato. A
 * versão é a do documento de agora (o PDF baixado da mesma linha); o resto
 * (quem assina, a ordem, o pedido de amostras) o serviço confere como sempre.
 */
export async function uploadSignedContractAction(form: FormData) {
  const user = await requireUser();
  const orderId = str(form, "orderId");
  const rawBack = str(form, "back");
  const back = /^\/app\/flow\/order\/[a-z-]+(\?[A-Za-z0-9=&_.%-]*)?$/.test(
    rawBack,
  )
    ? rawBack
    : "/app/flow/order/contract?tab=all";
  await run(back, async () => {
    assertScreen(user, "orders");
    const id = z.string().regex(ID).parse(orderId);
    const {
      buildOrderDocument,
      orderDocumentHash,
      signOrderDocument,
      OrderSignatureError,
    } = await import("@/lib/services/order-signature");
    const { getStore } = await import("@/lib/db");
    const order = await getStore().get("orders", id);
    if (!order) throw new OrderSignatureError("order_not_found");
    const onBehalf = str(form, "onBehalf") === "1";
    // Pelo fornecedor: o nome de quem assinou é o da empresa dele.
    const supplierName = onBehalf
      ? ((await getStore().get("parties", order.supplierId))?.name ?? "")
      : "";
    const file = files(form, "signedFile")[0] ?? null;
    if (!file || !file.size) throw new Error("signature_file_required");
    await signOrderDocument(user, id, {
      name: (onBehalf ? supplierName : user.name) || user.name,
      agree: true,
      hash: orderDocumentHash(await buildOrderDocument(order)),
      onBehalfOfSupplier: onBehalf,
      signedFile: file,
    });
    const url = new URL(back, "http://x");
    url.searchParams.set("signed", id);
    url.searchParams.delete("error");
    return url.pathname + url.search;
  });
}
