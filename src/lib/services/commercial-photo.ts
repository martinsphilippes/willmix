import "server-only";
import { ForbiddenError, isWellmix } from "@/lib/auth/permissions";
import { ownsParty } from "@/lib/auth/profile-view";
import { getStore, type Order, type OrderItem, type User } from "@/lib/db";
import { isOrderOpen } from "@/lib/order-status";
import { audit } from "./audit";

/*
 * Foto comercial do produto, enviada pela agência no passo Artwork junto com
 * o artwork (dono, 20/12/2026; docs/INSPECTION_SHEET.md, seção 10.8). Fica no
 * item do pedido (`order_items.commercialPhotoIds`, a última vale), fora das
 * fotos do cadastro e do catálogo, e é a foto 7 da inspeção: a inspeção lê só
 * ela. Não segura o Artwork nem a Pré-produção (o mapa diz que a agência a
 * faz depois de 7 dias de produção).
 */

export class CommercialPhotoError extends Error {}

/** Fotos guardadas por item (sobra para refazer). */
export const COMMERCIAL_PHOTO_MAX = 4;

/** Quem envia: a agência do pedido e a Wellmix. */
export const canSendCommercialPhoto = (user: User, order: Order) =>
  isWellmix(user) ||
  (user.role === "agency" &&
    !!order.agencyId &&
    ownsParty(user, order.agencyId));

async function context(user: User, orderId: string, itemId: string) {
  const store = getStore();
  const order = await store.get("orders", orderId);
  if (!order) throw new CommercialPhotoError("not_found");
  if (!canSendCommercialPhoto(user, order)) throw new ForbiddenError();
  if (!isOrderOpen(order.status))
    throw new CommercialPhotoError("commercial_photo_closed");
  const item = await store.get("order_items", itemId);
  if (!item || item.orderId !== order.id)
    throw new CommercialPhotoError("item_not_found");
  return { order, item };
}

export async function assertCanSendCommercialPhoto(
  user: User,
  orderId: string,
  itemId: string,
  count: number,
) {
  const { item } = await context(user, orderId, itemId);
  if ((item.commercialPhotoIds?.length ?? 0) + count > COMMERCIAL_PHOTO_MAX)
    throw new CommercialPhotoError("commercial_photo_full");
}

export async function addCommercialPhotos(
  user: User,
  orderId: string,
  itemId: string,
  documentIds: string[],
) {
  if (!documentIds.length)
    throw new CommercialPhotoError("commercial_photo_no_file");
  const { order, item } = await context(user, orderId, itemId);
  const current = item.commercialPhotoIds ?? [];
  if (current.length + documentIds.length > COMMERCIAL_PHOTO_MAX)
    throw new CommercialPhotoError("commercial_photo_full");
  await getStore().update("order_items", item.id, {
    commercialPhotoIds: [...current, ...documentIds],
  });
  await audit(
    user,
    "order.commercial_photo",
    "order",
    order.id,
    `Foto comercial da agência enviada no Artwork: ${item.name}`,
  );
}

/** Tira a foto da lista (o arquivo fica no pedido). */
export async function removeCommercialPhoto(
  user: User,
  orderId: string,
  itemId: string,
  documentId: string,
) {
  const { order, item } = await context(user, orderId, itemId);
  const current = item.commercialPhotoIds ?? [];
  if (!current.includes(documentId))
    throw new CommercialPhotoError("not_found");
  await getStore().update("order_items", item.id, {
    commercialPhotoIds: current.filter((id) => id !== documentId),
  });
  await audit(
    user,
    "order.commercial_photo_removed",
    "order",
    order.id,
    `Foto comercial tirada: ${item.name}`,
  );
}

/**
 * A foto comercial de um produto para a inspeção: a última enviada num dos
 * itens dele neste pedido; sem ela, a de um item do mesmo produto no pedido
 * pai ou numa entrega irmã (a arte pode ter sido feita em outra entrega).
 * Sem nenhuma, nulo (a foto 7 fica fora da validação).
 */
export async function commercialPhotoOf(
  order: Order,
  items: OrderItem[],
): Promise<string | null> {
  for (const item of [...items].reverse()) {
    const last = item.commercialPhotoIds?.at(-1);
    if (last) return last;
  }
  const productIds = [
    ...new Set(items.map((i) => i.productId).filter(Boolean)),
  ] as string[];
  if (!productIds.length) return null;
  const store = getStore();
  const root = order.parentOrderId ?? order.id;
  const family = [
    root,
    ...(
      await store
        .list("orders", { filter: { parentOrderId: root } })
        .catch(() => [] as Order[])
    ).map((o) => o.id),
  ].filter((id) => id !== order.id);
  if (!family.length) return null;
  const others = await store
    .list("order_items", { filter: { orderId: family, productId: productIds } })
    .catch(() => [] as OrderItem[]);
  const found = others
    .filter((i) => i.commercialPhotoIds?.length)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
  return found?.commercialPhotoIds?.at(-1) ?? null;
}
