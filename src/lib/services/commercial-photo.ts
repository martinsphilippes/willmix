import "server-only";
import { ForbiddenError, isWellmix } from "@/lib/auth/permissions";
import { ownsParty } from "@/lib/auth/profile-view";
import { getStore, type Order, type OrderItem, type User } from "@/lib/db";
import { isAgencyWorkKey } from "@/lib/agency-lock";
import { isOrderOpen } from "@/lib/order-status";
import { itemIdOf } from "@/lib/purchase-lanes";
import { audit } from "./audit";
import { assertFilesMine, tookOverArt } from "./file-owner";

/*
 * Foto comercial do produto, enviada pela agência no passo Artwork junto com
 * o artwork (dono, 20/12/2026; docs/INSPECTION_SHEET.md, seção 10.8). Fica no
 * item do pedido (`order_items.commercialPhotoIds`, a última vale), fora das
 * fotos do cadastro e do catálogo, e é a foto 7 da inspeção: a inspeção lê só
 * ela. É feita na etapa do Artwork, antes da produção (dono, 23/12/2026):
 * conta no prazo do bolsão junto com a arte, e o trabalho só termina com as
 * duas (docs/AGENCY_POOL.md). Não segura a Pré-produção.
 */

export class CommercialPhotoError extends Error {}

/** Fotos guardadas por item (sobra para refazer). */
export const COMMERCIAL_PHOTO_MAX = 4;

/** Quem envia: a agência do pedido; sem ela, a Wellmix (o Designer dela). */
export const canSendCommercialPhoto = (user: User, order: Order) =>
  (isWellmix(user) && !order.agencyId) ||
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

/** A foto que veio da agência, a Wellmix não acrescenta nem tira. */
async function assertMine(user: User, order: Order, ids: readonly string[]) {
  if (tookOverArt(user, order)) return;
  await assertFilesMine(user, ids, (code) => new CommercialPhotoError(code));
}

export async function assertCanSendCommercialPhoto(
  user: User,
  orderId: string,
  itemId: string,
  count: number,
) {
  const { order, item } = await context(user, orderId, itemId);
  await assertMine(user, order, item.commercialPhotoIds ?? []);
  // As que esperam o time da agência também ocupam lugar.
  const { waitingReviews } = await import("./agency-review");
  const waiting = (await waitingReviews([orderId])).filter(
    (r) => r.kind === "photo" && r.orderItemId === itemId,
  ).length;
  if (
    (item.commercialPhotoIds?.length ?? 0) + waiting + count >
    COMMERCIAL_PHOTO_MAX
  )
    throw new CommercialPhotoError("commercial_photo_full");
}

export async function addCommercialPhotos(
  user: User,
  orderId: string,
  itemId: string,
  documentIds: string[],
  /** Quem validou pela agência; sem ele, o envio ainda pode esperar. */
  approvedBy: User | null = null,
) {
  if (!documentIds.length)
    throw new CommercialPhotoError("commercial_photo_no_file");
  const { order, item } = await context(user, orderId, itemId);
  const current = item.commercialPhotoIds ?? [];
  await assertMine(user, order, current);
  if (current.length + documentIds.length > COMMERCIAL_PHOTO_MAX)
    throw new CommercialPhotoError("commercial_photo_full");
  if (user.role === "agency" && !approvedBy) {
    const { holdForReview } = await import("./agency-review");
    let held = false;
    for (const documentId of documentIds)
      held =
        (await holdForReview(user, order, {
          kind: "photo",
          orderItemId: item.id,
          requirementId: null,
          documentId,
        })) || held;
    if (held) return;
  }
  await getStore().update("order_items", item.id, {
    commercialPhotoIds: [...new Set([...current, ...documentIds])],
  });
  await audit(
    user,
    "order.commercial_photo",
    "order",
    order.id,
    `Foto comercial da agência enviada no Artwork: ${item.name}`,
  );
  // Validada pela agência, já é a foto do produto (dono, 30/12/2026).
  if (user.role === "agency" && item.productId) {
    const { publishOrderPhoto } = await import("./commercial-photo-request");
    await publishOrderPhoto(
      approvedBy ?? user,
      user,
      order,
      item.productId,
      documentIds.at(-1)!,
    );
  }
}

export interface CommercialPhotoWork {
  total: number;
  done: number;
  /** O item de cada produto que ainda está sem a foto. */
  missing: OrderItem[];
}

/**
 * As fotos comerciais do pedido, uma por produto com arte: as variações do
 * mesmo item do book contam juntas e a foto do pedido pai ou da entrega irmã
 * serve (`commercialPhotoOf`, a mesma conta da foto 7 da inspeção).
 */
export async function commercialPhotoWork(
  orders: Order[],
): Promise<Map<string, CommercialPhotoWork>> {
  const result = new Map<string, CommercialPhotoWork>();
  if (!orders.length) return result;
  const store = getStore();
  const orderIds = orders.map((o) => o.id);
  const [items, requirements] = await Promise.all([
    store.list("order_items", { filter: { orderId: orderIds } }),
    store.list("requirements", { filter: { orderId: orderIds } }),
  ]);
  const productIds = [
    ...new Set(items.map((i) => i.productId).filter(Boolean)),
  ] as string[];
  const requests = productIds.length
    ? await store.list("supplier_requests", {
        filter: { productId: productIds },
      })
    : [];
  const { groupsOf } = await import("./inspection-sheet");
  await Promise.all(
    orders.map(async (order) => {
      const withArt = new Set(
        requirements
          .filter((r) => r.orderId === order.id && isAgencyWorkKey(r.key))
          .map((r) => itemIdOf(r.key)),
      );
      // A arte antiga é do pedido inteiro (sem o item na chave).
      const mine = items.filter(
        (i) =>
          i.orderId === order.id && (withArt.has(null) || withArt.has(i.id)),
      );
      const groups = groupsOf(mine, requests);
      const photos = await Promise.all(
        groups.map((g) => commercialPhotoOf(order, g)),
      );
      const missing = groups.filter((_, i) => !photos[i]).map((g) => g[0]);
      result.set(order.id, {
        total: groups.length,
        done: groups.length - missing.length,
        missing,
      });
    }),
  );
  return result;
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
  await assertMine(user, order, [documentId]);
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
