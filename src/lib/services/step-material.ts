import "server-only";
import { canSeeOrderPurchasePrice } from "@/lib/auth/function-access";
import {
  getStore,
  type ImportStepKey,
  type Order,
  type ShippingDocKind,
  type User,
} from "@/lib/db";
import { expectedCartons } from "@/lib/shipping-docs";
import { dimsCbm } from "@/lib/supplier-sheet";
import { isPurchaseFlow } from "@/lib/workflow/templates";
import { canAccessDocument } from "./documents";
import { orderLinePhotos } from "./order-line-photos";
import { canView as canViewShippingDocs } from "./shipping-docs";

/*
 * Material do trabalho no pedido no passo (dono, 23/12/2026: "telas de
 * trabalho completas para realização"; docs/FLOW_MENU.md): nos passos do
 * pedido inteiro, quem trabalha vê os produtos, a carga (caixas, cubagem e
 * pesos) e os arquivos do embarque, sem procurar em outra tela. Nunca o
 * preço; a invoice, que traz o preço de compra, só para quem pode vê-lo.
 */

export interface StepMaterialLine {
  itemId: string;
  name: string;
  code: string | null;
  photoId: string | null;
  ncm: string | null;
  pieces: number;
  cartons: number | null;
  cbm: number | null;
  netKg: number | null;
  grossKg: number | null;
}

export type StepMaterialFile = {
  id: string;
  name: string;
  at: string | null;
} & (
  | { source: "shipping"; key: Exclude<ShippingDocKind, "load"> }
  | { source: "import"; key: ImportStepKey }
);

export interface StepMaterial {
  lines: StepMaterialLine[];
  /** A carga veio do packing list (senão, é a conta pelo cadastro). */
  fromPackingList: boolean;
  files: StepMaterialFile[];
  /** A tela dos documentos do embarque, para quem a abre. */
  shippingDocsHref: string | null;
}

const kg = (perPiece: number | null | undefined, pieces: number) =>
  perPiece ? Math.round(perPiece * pieces * 100) / 100 : null;

export async function stepMaterial(
  user: User,
  order: Order,
): Promise<StepMaterial> {
  const store = getStore();
  const [items, docs, steps] = await Promise.all([
    store.list("order_items", { filter: { orderId: order.id } }),
    store.list("shipping_docs", { filter: { orderId: order.id } }),
    store.list("import_steps", { filter: { orderId: order.id } }),
  ]);
  items.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const productIds = [
    ...new Set(items.map((i) => i.productId).filter((x): x is string => !!x)),
  ];
  const [products, photos] = productIds.length
    ? await Promise.all([
        store.list("products", { filter: { id: productIds } }),
        store.list("product_photos", { filter: { productId: productIds } }),
      ])
    : [[], []];
  const photoOf = await orderLinePhotos({ user, order, products, photos });

  const sent = (kind: ShippingDocKind) =>
    docs.find((d) => d.kind === kind && d.status === "accepted") ?? null;
  const packing = sent("packing_list");

  const candidates: StepMaterialFile[] = [];
  for (const key of ["packing_list", "invoice", "bl"] as const) {
    const doc = sent(key);
    if (!doc?.documentId) continue;
    if (key === "invoice" && !canSeeOrderPurchasePrice(user, order)) continue;
    candidates.push({
      source: "shipping",
      key,
      id: doc.documentId,
      name: "",
      at: doc.submittedAt,
    });
  }
  for (const s of steps)
    if (
      s.documentId &&
      !/^(cert|samples|divergence)_/.test(s.key) &&
      (s.status === "submitted" || s.status === "validated") &&
      !candidates.some((c) => c.id === s.documentId)
    )
      candidates.push({
        source: "import",
        key: s.key,
        id: s.documentId,
        name: "",
        at: s.submittedAt,
      });
  const lines = await Promise.all(
    items.map(async (item): Promise<StepMaterialLine> => {
      const p = products.find((x) => x.id === item.productId) ?? null;
      const v = item.variant ?? null;
      const line = packing?.lines.find((l) => l.itemId === item.id) ?? null;
      const cartons =
        line?.cartons ??
        expectedCartons(item.quantity, v?.masterBoxQty ?? p?.masterBoxQty);
      const cbm =
        p?.cbm ||
        dimsCbm(
          p?.boxLengthCm ?? null,
          p?.boxWidthCm ?? null,
          p?.boxHeightCm ?? null,
        );
      return {
        itemId: item.id,
        name: item.name,
        code: p?.sku ?? null,
        photoId: p ? photoOf(p.id) : null,
        ncm: p?.ncm ?? null,
        pieces: line?.pieces ?? item.quantity,
        cartons,
        cbm:
          cartons && cbm ? Math.round(cartons * cbm * 10_000) / 10_000 : null,
        netKg:
          line?.netKg ?? kg(v?.netWeightKg ?? p?.netWeightKg, item.quantity),
        grossKg:
          line?.grossKg ??
          kg(v?.grossWeightKg ?? p?.grossWeightKg, item.quantity),
      };
    }),
  );

  // Só o que o login abre: nem foto quebrada, nem arquivo que recusa.
  const ids = [
    ...new Set([
      ...candidates.map((c) => c.id),
      ...lines.map((l) => l.photoId).filter((x): x is string => !!x),
    ]),
  ];
  const documents = ids.length
    ? await store.list("documents", { filter: { id: ids } })
    : [];
  const open = new Map(
    (
      await Promise.all(
        documents.map(async (d) =>
          (await canAccessDocument(user, d)) ? d : null,
        ),
      )
    )
      .filter((d) => d !== null)
      .map((d) => [d.id, d]),
  );
  return {
    lines: lines.map((l) => ({
      ...l,
      photoId: l.photoId && open.has(l.photoId) ? l.photoId : null,
    })),
    fromPackingList: !!packing,
    files: candidates.flatMap((c) => {
      const d = open.get(c.id);
      return d ? [{ ...c, name: d.name }] : [];
    }),
    shippingDocsHref:
      isPurchaseFlow(order) && canViewShippingDocs(user, order)
        ? `/app/orders/${order.id}/shipping-docs`
        : null,
  };
}
