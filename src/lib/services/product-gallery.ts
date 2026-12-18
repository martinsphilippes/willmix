import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { getStore, type Document } from "@/lib/db";
import { sessionSecret } from "@/lib/env";
import { itemIdOf } from "@/lib/purchase-lanes";

/*
 * Imagens do produto por link público (dono, 17/12/2026; docs/ORDER_SIGNATURE.md,
 * seção "Link das imagens do produto"): o "Link Artwork" de cada item no PDF
 * e no Excel do contrato abre, sem login, a página com todas as imagens que
 * o processo juntou daquele produto até o pedido. O link é assinado (não dá
 * para adivinhar nem trocar o produto): quem o tem vê; ninguém mais.
 *
 * O que entra: as fotos e o vídeo do item no book (também a foto na
 * balança: dono, 17/12/2026), a arte da variação da Seleção, as fotos e
 * vídeos da amostragem, as fotos do cadastro do produto, todo arquivo do
 * produto nos passos do pedido (pai, entregas e amostras), o relatório de
 * inspeção e as fotos reais da agência.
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
  source:
    | "book"
    | "selection"
    | "sampling"
    | "product"
    | "order"
    | "inspection"
    | "realMedia";
}

/**
 * As imagens do produto no pedido, na ordem do processo. O link é montado na
 * hora em que abre: o que for salvo depois (faca, foto em alta, arte,
 * relatório de inspeção, fotos reais e qualquer outro arquivo do produto nos
 * passos) aparece sozinho (dono, 17/12/2026). A foto na balança entra
 * (dono, 17/12/2026: "Entra no link").
 */
export async function productGalleryFiles(
  orderId: string,
  productId: string,
): Promise<{ productName: string; orderNumber: number; files: GalleryFile[] }> {
  const store = getStore();
  const order = await store.get("orders", orderId);
  const product = await store.get("products", productId);
  if (!order || !product) return { productName: "", orderNumber: 0, files: [] };
  // O pedido inteiro: o pai, as entregas e o pedido de amostras.
  const rootId = order.parentOrderId ?? order.id;
  const family = await store.list("orders", {
    filter: { parentOrderId: rootId },
  });
  const orderIds = [...new Set([rootId, order.id, ...family.map((o) => o.id)])];
  const [requests, photos, orderItems] = await Promise.all([
    store.list("supplier_requests", { filter: { orderId: rootId, productId } }),
    store.list("product_photos", { filter: { productId } }),
    store.list("order_items", { filter: { orderId: orderIds, productId } }),
  ]);
  // O produto do pedido: a imagem só entra se o produto está no pedido.
  if (!orderItems.some((i) => i.orderId === order.id || i.orderId === rootId))
    return { productName: product.name, orderNumber: order.number, files: [] };
  const picked: Array<{ id: string; source: GalleryFile["source"] }> = [];
  const add = (
    id: string | null | undefined,
    source: GalleryFile["source"],
  ) => {
    if (id) picked.push({ id, source });
  };
  // Cartão de visita e prompt não são imagem do produto.
  const hidden = new Set<string>(
    photos
      .filter((p) => ["business_card", "prompt"].includes(p.kind))
      .map((p) => p.documentId),
  );
  for (const r of requests) {
    const item = r.bookingItemId
      ? await store.get("booking_items", r.bookingItemId).catch(() => null)
      : null;
    if (item) {
      add(item.photoDocumentId, "book");
      for (const id of item.extraPhotoDocumentIds ?? []) add(id, "book");
      add(item.videoDocumentId, "book");
    }
    add(r.variant?.artDocumentId, "selection");
    for (const f of r.sampling?.files ?? []) add(f.documentId, "sampling");
  }
  if (product.primaryPhotoDocumentId)
    add(product.primaryPhotoDocumentId, "product");
  for (const p of photos) add(p.documentId, "product");
  // Todo arquivo do produto nos passos do pedido (pai, entregas e amostras).
  const itemIds = new Set(orderItems.map((i) => i.id));
  const reqs = await store.list("requirements", {
    filter: { orderId: orderIds },
  });
  for (const req of reqs) {
    const item = itemIdOf(req.key);
    if (item && itemIds.has(item)) add(req.documentId, "order");
  }
  // O relatório de inspeção do produto e as fotos reais da agência.
  const [sheets, media] = await Promise.all([
    store
      .list("inspection_sheets", { filter: { orderId: orderIds } })
      .catch(() => []),
    store
      .list("real_media", { filter: { orderId: orderIds, productId } })
      .catch(() => []),
  ]);
  for (const sheet of sheets) {
    if (!itemIds.has(sheet.orderItemId)) continue;
    for (const ids of Object.values(sheet.photos ?? {}))
      for (const id of ids) add(id, "inspection");
  }
  for (const m of media) for (const id of m.documentIds) add(id, "realMedia");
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
  // A mesma imagem copiada de uma etapa para outra (a foto do book e a arte
  // da variação viram fotos do cadastro no Cadastrar produto) aparece uma vez
  // só, com a etapa de onde veio primeiro (dono, 17/12/2026: "fotos
  // repetidas"). Mesmo arquivo = mesmo nome e mesmo tamanho, ou a mesma
  // impressão digital da imagem.
  const sameFile = new Set<string>();
  for (const p of unique) {
    const document = byId.get(p.id);
    if (!document || !SHOWN(document.mime)) continue;
    const keys = [
      `f:${document.name.toLowerCase()}:${document.size}`,
      ...(document.imageHash && document.imageHash !== "-"
        ? [`h:${document.imageHash}`]
        : []),
    ];
    if (keys.some((k) => sameFile.has(k))) continue;
    for (const k of keys) sameFile.add(k);
    files.push({ document, source: p.source });
  }
  return { productName: product.name, orderNumber: order.number, files };
}
