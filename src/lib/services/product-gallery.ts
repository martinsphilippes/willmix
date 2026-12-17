import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { getStore, type Document } from "@/lib/db";
import { sessionSecret } from "@/lib/env";
import { LANE_KEYS, baseKeyOf, itemIdOf } from "@/lib/purchase-lanes";

/*
 * Imagens do produto por link público (dono, 17/12/2026; docs/ORDER_SIGNATURE.md,
 * seção "Link das imagens do produto"): o "Link Artwork" de cada item no PDF
 * e no Excel do contrato abre, sem login, a página com todas as imagens que
 * o processo juntou daquele produto até o pedido. O link é assinado (não dá
 * para adivinhar nem trocar o produto): quem o tem vê; ninguém mais.
 *
 * O que entra: as fotos do item no book (sem a principal, que é a foto na
 * balança e nunca vai para o cliente), o vídeo do item, a arte da variação
 * da Seleção, as fotos e vídeos da amostragem, as fotos do cadastro do
 * produto (sem as escondidas do cliente) e os arquivos dos passos do pedido
 * (faca, foto em alta, arte e arte final do produto).
 */

const sign = (orderId: string, productId: string) =>
  createHmac("sha256", sessionSecret())
    .update(`product-gallery:${orderId}:${productId}`)
    .digest("base64url")
    .slice(0, 32);

const ID = /^[A-Za-z0-9_-]{1,64}$/;

/** Código do link: `<pedido>.<produto>.<assinatura>`. */
export function galleryToken(orderId: string, productId: string): string {
  return `${orderId}.${productId}.${sign(orderId, productId)}`;
}

/** Caminho público da página das imagens. */
export const galleryPath = (orderId: string, productId: string) =>
  `/imagens/${galleryToken(orderId, productId)}`;

/** O pedido e o produto do código, ou nulo (código inválido ou adulterado). */
export function readGalleryToken(
  token: string,
): { orderId: string; productId: string } | null {
  const [orderId, productId, given, extra] = token.split(".");
  if (extra !== undefined || !orderId || !productId || !given) return null;
  if (!ID.test(orderId) || !ID.test(productId)) return null;
  const expected = Buffer.from(sign(orderId, productId));
  const got = Buffer.from(given);
  if (got.length !== expected.length || !timingSafeEqual(got, expected))
    return null;
  return { orderId, productId };
}

const SHOWN = (mime: string) => {
  const m = mime.toLowerCase();
  return (
    m.startsWith("image/") ||
    m.startsWith("video/") ||
    m.startsWith("application/pdf")
  );
};

export interface GalleryFile {
  document: Document;
  /** De onde veio, para a legenda. */
  source: "book" | "selection" | "sampling" | "product" | "order";
}

/** As imagens do produto no pedido (e no pai dele), na ordem do processo. */
export async function productGalleryFiles(
  orderId: string,
  productId: string,
): Promise<{ productName: string; orderNumber: number; files: GalleryFile[] }> {
  const store = getStore();
  const order = await store.get("orders", orderId);
  const product = await store.get("products", productId);
  if (!order || !product) return { productName: "", orderNumber: 0, files: [] };
  const rootId = order.parentOrderId ?? order.id;
  const orderIds = [...new Set([rootId, order.id])];
  const [requests, photos, orderItems] = await Promise.all([
    store.list("supplier_requests", { filter: { orderId: rootId, productId } }),
    store.list("product_photos", { filter: { productId } }),
    store.list("order_items", { filter: { orderId: orderIds, productId } }),
  ]);
  // O produto do pedido: a imagem só entra se o produto está no pedido.
  if (!orderItems.length)
    return { productName: product.name, orderNumber: order.number, files: [] };
  const picked: Array<{ id: string; source: GalleryFile["source"] }> = [];
  const add = (
    id: string | null | undefined,
    source: GalleryFile["source"],
  ) => {
    if (id) picked.push({ id, source });
  };
  // A foto na balança nunca vai para fora (o cliente nunca a vê).
  const hidden = new Set<string>(
    photos
      .filter((p) =>
        ["weight_scale", "business_card", "prompt"].includes(p.kind),
      )
      .map((p) => p.documentId),
  );
  for (const r of requests) {
    const item = r.bookingItemId
      ? await store.get("booking_items", r.bookingItemId).catch(() => null)
      : null;
    if (item) {
      // A principal do book é a foto na balança.
      if (item.photoDocumentId) hidden.add(item.photoDocumentId);
      for (const id of item.extraPhotoDocumentIds ?? []) add(id, "book");
      add(item.videoDocumentId, "book");
    }
    add(r.variant?.artDocumentId, "selection");
    for (const f of r.sampling?.files ?? []) add(f.documentId, "sampling");
  }
  if (product.primaryPhotoDocumentId)
    add(product.primaryPhotoDocumentId, "product");
  for (const p of photos) add(p.documentId, "product");
  // Os arquivos dos passos do pedido para este produto (no pai e na entrega).
  const itemIds = new Set(orderItems.map((i) => i.id));
  const laneBases = new Set<string>([
    LANE_KEYS.dieCut,
    LANE_KEYS.hdPhoto,
    LANE_KEYS.art,
    LANE_KEYS.artFinal,
  ]);
  const reqs = await store.list("requirements", {
    filter: { orderId: orderIds },
  });
  for (const req of reqs) {
    const item = itemIdOf(req.key);
    if (!item || !itemIds.has(item) || !laneBases.has(baseKeyOf(req.key)))
      continue;
    add(req.documentId, "order");
  }
  const seen = new Set<string>();
  const unique = picked.filter((p) => {
    if (hidden.has(p.id) || seen.has(p.id)) return false;
    seen.add(p.id);
    return true;
  });
  const docs = unique.length
    ? await store.list("documents", { filter: { id: unique.map((p) => p.id) } })
    : [];
  const byId = new Map(docs.map((d) => [d.id, d]));
  const files: GalleryFile[] = [];
  for (const p of unique) {
    const document = byId.get(p.id);
    if (document && SHOWN(document.mime))
      files.push({ document, source: p.source });
  }
  return { productName: product.name, orderNumber: order.number, files };
}
