import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import { isWellmix } from "@/lib/auth/permissions";
import { getStore, type Product, type User } from "@/lib/db";
import { sessionSecret } from "@/lib/env";
import type { MediaGroup } from "@/lib/product-media";
import { canFixArt } from "./artwork";
import { worksOnPhoto } from "./commercial-photo-request";
import { productMedia } from "./product-media";

/*
 * O que a agência usa para fazer o Artwork e a foto comercial (dono,
 * 23/12/2026; docs/AGENCY_POOL.md): os dados do produto e as fotos que o
 * processo já juntou, na tela do trabalho, venha ele de um pedido ou de uma
 * atualização de produto.
 *
 * As fotos são de quem tem o trabalho: cada endereço leva o trabalho
 * assinado (`?work=`), e o arquivo só abre enquanto ele estiver com o login.
 */

/** Conversas e ocorrências (e o que não tem tipo) não vão para a agência. */
const HIDDEN: readonly MediaGroup[] = ["evidence", "other"];

export type WorkRef = { kind: "order" | "photo"; id: string };

const sign = (ref: string, documentId: string) =>
  createHmac("sha256", sessionSecret())
    .update(`work-media:${ref}:${documentId}`)
    .digest("base64url")
    .slice(0, 32);

export const workFileHref = (work: WorkRef, documentId: string) => {
  const ref = `${work.kind}.${work.id}`;
  return `/api/files/${documentId}?work=${ref}.${sign(ref, documentId)}`;
};

/** O login abre este arquivo pelo trabalho que está com ele? */
export async function opensWorkFile(
  user: User,
  documentId: string,
  token: string | null,
): Promise<boolean> {
  const match = /^((order|photo)\.([A-Za-z0-9_-]{1,64}))\.([\w-]{32})$/.exec(
    token ?? "",
  );
  if (!match) return false;
  const [, ref, kind, id, given] = match;
  const expected = Buffer.from(sign(ref, documentId));
  const got = Buffer.from(given);
  if (got.length !== expected.length || !timingSafeEqual(got, expected))
    return false;
  if (kind === "order") {
    const order = await getStore().get("orders", id);
    return !!order && order.status !== "CANCELLED" && canFixArt(user, order);
  }
  const request = await getStore().get("commercial_photo_requests", id);
  return (
    !!request &&
    (isWellmix(user) ||
      (["in_progress", "submitted"].includes(request.status) &&
        worksOnPhoto(user, request)))
  );
}

export interface WorkMediaGroup {
  group: MediaGroup;
  files: Array<{ id: string; href: string; mime: string; old: boolean }>;
}

/** As fotos do produto por tipo, com o endereço que abre para o trabalho. */
export async function productWorkMedia(
  product: Product,
  work: WorkRef,
): Promise<WorkMediaGroup[]> {
  let groups: Awaited<ReturnType<typeof productMedia>>;
  try {
    const photos = await getStore().list("product_photos", {
      filter: { productId: product.id },
    });
    groups = await productMedia(product, photos, true);
  } catch (error) {
    // Sem as fotos, o trabalho continua: a tela do envio não pode cair.
    console.error("productWorkMedia", product.id, error);
    return [];
  }
  return groups
    .filter((g) => !HIDDEN.includes(g.group))
    .map((g) => ({
      group: g.group,
      files: g.items.map((i) => ({
        id: i.document.id,
        href: workFileHref(work, i.document.id),
        mime: i.document.mime,
        old: i.old,
      })),
    }));
}
