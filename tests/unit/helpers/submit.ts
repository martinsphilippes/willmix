import { actorOf } from "./actor";
/*
 * Conclui um item qualquer nos testes que andam o pedido pelas etapas: o de
 * arquivo ou foto ganha um documento (a arte por produto do pedido clássico,
 * dono, 05/12/2026: die cut, foto em alta e arte de cada produto); os outros,
 * o valor "1" com a assinatura.
 */
import type { Requirement, User } from "@/lib/db";

export async function submitAny(
  user: User,
  req: Pick<Requirement, "id" | "orderId" | "type">,
) {
  const { getStore, DOCUMENT_EXTRA_DEFAULTS } = await import("@/lib/db");
  const { submitRequirement } = await import("@/lib/workflow/engine");
  if (req.type === "file" || req.type === "photo") {
    const doc = await getStore().create("documents", {
      ...DOCUMENT_EXTRA_DEFAULTS,
      orderId: req.orderId,
      requestId: null,
      requirementId: req.id,
      type: "other",
      name: req.type === "photo" ? "foto.jpg" : "arquivo.pdf",
      mime: req.type === "photo" ? "image/jpeg" : "application/pdf",
      size: 10,
      storageKey: "x",
      version: 1,
      previousDocumentId: null,
      uploadedByUserId: user.id,
      visibility: "supplier",
    });
    return submitRequirement(await actorOf(user, req.id), req.id, {
      documentId: doc.id,
    });
  }
  return submitRequirement(await actorOf(user, req.id), req.id, {
    value: "1",
    signature: true,
  });
}
