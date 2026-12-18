import "server-only";
import {
  getStore,
  type Order,
  type Product,
  type ProductPhoto,
  type User,
} from "@/lib/db";
import { isWellmix } from "@/lib/auth/permissions";
import { ownsParty } from "@/lib/auth/profile-view";
import { PARTNER_HIDDEN_PHOTO_KINDS, productPhotoList } from "./product-list";

/*
 * Foto da linha de um produto do pedido (dono, 17/12/2026; docs/FLOW_MENU.md,
 * "Passo Embalagem"): a "Foto Marketing", a arte de cada variação que subiu
 * na Seleção de itens (`variant.artDocumentId` da solicitação), para a
 * Wellmix e o fornecedor do pedido (os dois a abrem, `canOpenRequestFile`).
 * Sem ela, o fornecedor fica com a foto do item do book da solicitação dele
 * (a da Consulta; as fotos do cadastro do produto do book são internas e ele
 * não as abre). Depois, a principal do catálogo só para a Wellmix; quem é de
 * fora, as fotos ligadas ao produto sem as que ele não abre. Rodada: as
 * solicitações do pedido pai. A mesma regra na tabela do passo e na tabela
 * do contrato.
 */
export async function orderLinePhotos(input: {
  user: User;
  order: Order;
  products: Product[];
  photos: ProductPhoto[];
}): Promise<(productId: string | null | undefined) => string | null> {
  const { user, order, products, photos } = input;
  const store = getStore();
  const wellmix = isWellmix(user);
  const supplierViewer = user.role === "supplier";
  const marketingPhotos = new Map<string, string>();
  const requestPhotos = new Map<string, string>();
  if ((wellmix || supplierViewer) && products.length) {
    const requests = await store
      .list("supplier_requests", {
        filter: { orderId: order.parentOrderId ?? order.id },
      })
      .catch(() => []);
    for (const r of requests) {
      if (!r.productId) continue;
      if (supplierViewer && !ownsParty(user, r.supplierId)) continue;
      const art = r.variant?.artDocumentId;
      if (art && !marketingPhotos.has(r.productId))
        marketingPhotos.set(r.productId, art);
      const photoId = r.item?.photoDocumentId;
      if (supplierViewer && photoId && !requestPhotos.has(r.productId))
        requestPhotos.set(r.productId, photoId);
    }
  }
  // Sem a foto do book, só as fotos do cadastro marcadas como públicas (as
  // internas dariam a imagem quebrada); sem nenhuma, o espaço vazio.
  const publicPhotos =
    supplierViewer && photos.length
      ? new Set(
          (
            await store
              .list("documents", {
                filter: { id: photos.map((ph) => ph.documentId) },
              })
              .catch(() => [])
          )
            .filter((d) => d.visibility === "all")
            .map((d) => d.id),
        )
      : null;
  return (productId) => {
    const product = productId
      ? (products.find((p) => p.id === productId) ?? null)
      : null;
    if (!product) return null;
    return (
      marketingPhotos.get(product.id) ??
      requestPhotos.get(product.id) ??
      productPhotoList(
        wellmix ? product : { ...product, primaryPhotoDocumentId: null },
        wellmix
          ? photos
          : photos.filter(
              (ph) =>
                !PARTNER_HIDDEN_PHOTO_KINDS.includes(ph.kind) &&
                (!publicPhotos || publicPhotos.has(ph.documentId)),
            ),
      )[0]?.documentId ??
      null
    );
  };
}
