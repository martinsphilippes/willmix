import "server-only";
import {
  getStore,
  type Document,
  type Order,
  type Product,
  type ProductPhoto,
  type SupplierRequestSampling,
} from "@/lib/db";
import { listColumns } from "@/lib/db/lookup";
import { baseKeyOf, itemIdOf } from "@/lib/purchase-lanes";
import {
  MEDIA_GROUPS,
  MULTI_FILE_KEYS,
  PHOTO_KIND_GROUP,
  STEP_KEY_GROUP,
  finalGroup,
  inspectionGroup,
  isImage,
  isVideo,
  showsMedia,
  type MediaGroup,
  type MediaSource,
} from "@/lib/product-media";

/*
 * Todas as fotos e vídeos de um produto, do Book à inspeção (dono,
 * 23/12/2026; docs/PRODUCT_MEDIA.md). Montada na hora, lendo cada arquivo
 * onde o passo o guardou: nada é copiado, o que já foi enviado aparece e o
 * que for enviado amanhã também. O tipo de cada um sai do mapa
 * `src/lib/product-media.ts`.
 */

export interface MediaItem {
  document: Document;
  group: MediaGroup;
  source: MediaSource;
  /** O pedido em que foi enviado (nulo: cadastro, book, Pre-order). */
  order: Pick<
    Order,
    | "id"
    | "number"
    | "sampleOrder"
    | "parentOrderId"
    | "roundIndex"
    | "inspectionPart"
    | "inspectionLabel"
    | "purchaseRounds"
  > | null;
  /** A foto do cadastro que é este arquivo (principal, legenda). */
  photo: ProductPhoto | null;
  /** Trocada por outra ou recusada: fica como histórico. */
  old: boolean;
  /** Foto de mais de um produto (a caixa da amostra, o show room). */
  shared: boolean;
}

interface Found {
  id: string;
  group: MediaGroup;
  source: MediaSource;
  orderId?: string | null;
  photo?: ProductPhoto | null;
  old?: boolean;
  shared?: boolean;
}

/** Tabela ainda não publicada (ou falha dela) não derruba as outras fotos. */
async function safe<T>(read: Promise<T[]>): Promise<T[]> {
  try {
    return await read;
  } catch (error) {
    console.error("product-media", error);
    return [];
  }
}

const present = (ids: Array<string | null | undefined>) => [
  ...new Set(ids.filter((x): x is string => !!x)),
];

function samplingFiles(
  sampling: SupplierRequestSampling | null | undefined,
  source: MediaSource,
): Found[] {
  if (!sampling) return [];
  return (sampling.files ?? []).map((f) => ({
    id: f.documentId,
    group: f.kind === "video" ? "video" : "product",
    source,
    old: f.round < sampling.round || sampling.status === "rejected",
  }));
}

/** Do pedido do cliente ao Pre-order: produto pedido por foto, Book, Seleção, amostragem. */
async function beforeOrder(productId: string): Promise<Found[]> {
  const store = getStore();
  const found: Found[] = [];
  const [requests, ownItems, wanted, supplierSheets, quotes] =
    await Promise.all([
      safe(store.list("supplier_requests", { filter: { productId } })),
      safe(store.list("booking_items", { filter: { productId } })),
      safe(store.list("requests", { filter: { productId } })),
      safe(store.list("supplier_product_sheets", { filter: { productId } })),
      safe(listColumns(store, "purchase_quotes", ["items"])),
    ]);
  for (const r of wanted)
    if (r.wantedPhotoId)
      found.push({ id: r.wantedPhotoId, group: "product", source: "wanted" });
  const missing = present(requests.map((r) => r.bookingItemId)).filter(
    (id) => !ownItems.some((i) => i.id === id),
  );
  const items = missing.length
    ? ownItems.concat(
        await safe(store.list("booking_items", { filter: { id: missing } })),
      )
    : ownItems;
  for (const item of items) {
    // A primeira foto do item do book é a da balança (dono, 04/12/2026).
    if (item.photoDocumentId)
      found.push({ id: item.photoDocumentId, group: "scale", source: "book" });
    for (const id of item.extraPhotoDocumentIds ?? [])
      found.push({ id, group: "product", source: "book" });
    if (item.videoDocumentId)
      found.push({ id: item.videoDocumentId, group: "video", source: "book" });
    if (item.artDocumentId)
      found.push({ id: item.artDocumentId, group: "art", source: "book" });
  }
  for (const r of requests) {
    if (r.item?.photoDocumentId)
      found.push({
        id: r.item.photoDocumentId,
        group: "scale",
        source: "book",
      });
    if (r.variant?.artDocumentId)
      found.push({
        id: r.variant.artDocumentId,
        group: "art",
        source: "selection",
      });
    found.push(...samplingFiles(r.sampling, "sampling"));
  }
  // O que mais foi enviado na Pre-order: a imagem da variação que foi trocada
  // e as da conversa com o fornecedor.
  if (requests.length)
    for (const d of await safe(
      listColumns(store, "documents", ["type", "mime"], {
        filter: { supplierRequestId: requests.map((r) => r.id) },
      }),
    )) {
      if (!isImage(d.mime) && !isVideo(d.mime)) continue;
      found.push(
        d.type === "attachment"
          ? { id: d.id, group: "evidence", source: "chat" }
          : { id: d.id, group: "art", source: "preorder", old: true },
      );
    }
  // Pre-order de compra (reposição e Trade Sales): balança, amostra e conversa.
  for (const s of supplierSheets)
    if (s.scalePhotoDocumentId)
      found.push({
        id: s.scalePhotoDocumentId,
        group: "scale",
        source: "quote",
      });
  const quoteIds = quotes
    .filter((q) => q.items?.some((i) => i.productId === productId))
    .map((q) => q.id);
  if (quoteIds.length)
    for (const r of await safe(
      store.list("purchase_quote_responses", { filter: { quoteId: quoteIds } }),
    )) {
      for (const i of r.items ?? [])
        if (i.productId === productId && i.scalePhotoDocumentId)
          found.push({
            id: i.scalePhotoDocumentId,
            group: "scale",
            source: "quote",
          });
      found.push(...samplingFiles(r.sampling?.[productId], "quote"));
      for (const e of r.negotiation ?? [])
        if (e.productId === productId && e.documentId)
          found.push({ id: e.documentId, group: "evidence", source: "chat" });
    }
  return found;
}

/** Os passos do pedido: Embalagem, Artwork, Amostra, Inspeção e o que vem depois. */
async function inOrders(
  productId: string,
): Promise<{ found: Found[]; orders: Map<string, Order> }> {
  const store = getStore();
  const mine = await safe(store.list("order_items", { filter: { productId } }));
  const itemIds = new Set(mine.map((i) => i.id));
  const orderIds = present(mine.map((i) => i.orderId));
  if (!orderIds.length) return { found: [], orders: new Map() };
  const inOrder = { filter: { orderId: orderIds } };
  const [orders, docs, sheets, shipping, media, issues, lots, rooms, chat] =
    await Promise.all([
      safe(store.list("orders", { filter: { id: orderIds } })),
      safe(
        listColumns(
          store,
          "documents",
          ["orderId", "requirementId", "type", "mime"],
          inOrder,
        ),
      ),
      safe(store.list("inspection_sheets", inOrder)),
      safe(store.list("order_shipping", inOrder)),
      safe(store.list("real_media", inOrder)),
      safe(store.list("art_issues", inOrder)),
      safe(store.list("divergence_lots", inOrder)),
      safe(store.list("showroom_receipts", inOrder)),
      safe(
        store.list("product_chat_messages", {
          filter: { orderItemId: [...itemIds] },
        }),
      ),
    ]);
  const byId = new Map(orders.map((o) => [o.id, o]));
  const found: Found[] = [];
  const add = (f: Found) => found.push(f);

  // Foto comercial da agência no passo Artwork: a última vale.
  for (const item of mine) {
    const ids = item.commercialPhotoIds ?? [];
    ids.forEach((id, i) =>
      add({
        id,
        group: "commercial",
        source: "artwork",
        orderId: item.orderId,
        old: i < ids.length - 1,
      }),
    );
  }

  // Pedidos em que é preciso saber os outros produtos: o relatório de inspeção
  // fica no primeiro item das variações, e a foto do pedido inteiro só é do
  // produto quando ele é o único.
  const requirementIds = present(docs.map((d) => d.requirementId));
  const requirements = requirementIds.length
    ? await safe(store.list("requirements", { filter: { id: requirementIds } }))
    : [];
  const requirementOf = new Map(requirements.map((r) => [r.id, r]));
  const general = docs.filter((d) => {
    const key = d.requirementId ? requirementOf.get(d.requirementId)?.key : "";
    return !!key && !itemIdOf(key) && !!STEP_KEY_GROUP[key];
  });
  const loosePhotos = await safe(
    store.list("product_photos", { filter: { orderId: orderIds } }),
  );
  const need = present([
    ...sheets.map((s) => s.orderId),
    ...general.map((d) => d.orderId),
    ...loosePhotos.filter((p) => !p.productId).map((p) => p.orderId),
  ]);
  const neighbours = need.length
    ? await safe(store.list("order_items", { filter: { orderId: need } }))
    : [];
  const alone = (orderId: string | null) =>
    !!orderId &&
    neighbours
      .filter((i) => i.orderId === orderId)
      .every((i) => i.productId === productId);

  // A arte que espera o time da agência ainda não é do produto.
  const { waitingReviews } = await import("./agency-review");
  const inReview = new Set(
    (await safe(waitingReviews(orderIds))).map((r) => r.documentId),
  );
  for (const d of docs) {
    if (inReview.has(d.id)) continue;
    const requirement = d.requirementId
      ? requirementOf.get(d.requirementId)
      : null;
    if (!requirement) continue;
    const base = baseKeyOf(requirement.key);
    const item = itemIdOf(requirement.key);
    if (item ? !itemIds.has(item) : !general.includes(d) || !alone(d.orderId))
      continue;
    // Item do checklist da linha, sem lugar no mapa: a imagem não se perde.
    const to =
      base in STEP_KEY_GROUP
        ? STEP_KEY_GROUP[base]
        : isImage(d.mime) || isVideo(d.mime)
          ? (["other", "order"] as [MediaGroup, MediaSource])
          : null;
    if (!to) continue;
    add({
      id: d.id,
      group: to[0],
      source: to[1],
      orderId: d.orderId,
      old: !MULTI_FILE_KEYS.includes(base) && requirement.documentId !== d.id,
    });
  }
  for (const p of loosePhotos) {
    const group = PHOTO_KIND_GROUP[p.kind];
    if (!p.productId && group && alone(p.orderId))
      add({ id: p.documentId, group, source: "order", orderId: p.orderId });
  }

  if (sheets.length) {
    const { groupsOf } = await import("./inspection-sheet");
    const rootOf = (id: string) => byId.get(id)?.parentOrderId ?? id;
    const siblings = await safe(
      store.list("supplier_requests", {
        filter: { orderId: present(sheets.map((s) => rootOf(s.orderId))) },
      }),
    );
    for (const orderId of present(sheets.map((s) => s.orderId))) {
      const lines = groupsOf(
        neighbours
          .filter((i) => i.orderId === orderId)
          .sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
        siblings.filter((r) => r.orderId === rootOf(orderId)),
      ).filter((line) => line.some((i) => itemIds.has(i.id)));
      const lineIds = new Set(lines.flat().map((i) => i.id));
      for (const sheet of sheets)
        if (sheet.orderId === orderId && lineIds.has(sheet.orderItemId))
          for (const [slot, ids] of Object.entries(sheet.photos ?? {}))
            for (const id of ids)
              add({
                id,
                group: inspectionGroup(slot),
                source: "inspection",
                orderId,
              });
    }
  }
  for (const s of shipping)
    for (const box of s.boxes ?? []) {
      if (!box.items.some((i) => itemIds.has(i.orderItemId))) continue;
      const shared = new Set(box.items.map((i) => i.orderItemId)).size > 1;
      for (const id of present([box.photoDocumentId, box.videoDocumentId]))
        add({
          id,
          group: "cartons",
          source: "sampleBoxes",
          orderId: s.orderId,
          shared,
        });
    }
  for (const m of media)
    if (itemIds.has(m.orderItemId) || m.productId === productId)
      for (const id of m.documentIds ?? [])
        add({
          id,
          group: "real",
          source: "realMedia",
          orderId: m.orderId,
          old: m.status === "rejected",
        });
  for (const i of issues) {
    if (!itemIds.has(i.orderItemId)) continue;
    const at = { source: "artwork" as const, orderId: i.orderId };
    if (i.documentId) add({ id: i.documentId, group: "evidence", ...at });
    if (i.fixDocumentId) add({ id: i.fixDocumentId, group: "art", ...at });
  }
  for (const lot of lots)
    if (lot.items.some((i) => itemIds.has(i.orderItemId)))
      for (const id of present(
        [lot.supplierStep, lot.evidenceStep].flatMap(
          (s) => s?.documentIds ?? [],
        ),
      ))
        add({
          id,
          group: "evidence",
          source: "divergence",
          orderId: lot.orderId,
          shared: lot.items.length > 1,
        });
  for (const r of rooms)
    if (r.documentId)
      add({
        id: r.documentId,
        group: "cartons",
        source: "showroom",
        orderId: r.orderId,
        shared: r.lines.length > 1,
      });
  for (const m of chat)
    if (m.attachmentDocumentId)
      add({
        id: m.attachmentDocumentId,
        group: "evidence",
        source: "chat",
        orderId: m.orderId,
      });
  return { found, orders: byId };
}

/** O cadastro: as fotos do produto, das variações, das medições e do marketing. */
async function inRegistration(
  product: Product,
  photos: ProductPhoto[],
  process: boolean,
): Promise<Found[]> {
  const store = getStore();
  const productId = product.id;
  const entities = present([productId, product.sourcingItemId]);
  const [variants, measurements, readings, asks, kits] = await Promise.all([
    safe(store.list("product_variants", { filter: { productId } })),
    safe(store.list("measurements", { filter: { entityId: entities } })),
    safe(store.list("sheet_readings", { filter: { sheetKey: productId } })),
    safe(store.list("commercial_photo_requests", { filter: { productId } })),
    safe(store.list("marketing_kits", { filter: { productId } })),
  ]);
  const found: Found[] = [];
  // Antes das fotos do cadastro: a mesma foto conta de onde veio.
  for (const a of process ? asks : [])
    if (a.documentId)
      found.push({
        id: a.documentId,
        group: "commercial",
        source: "photoRequest",
        old: a.status === "cancelled",
      });
  for (const p of photos) {
    const sankhya = !!p.caption?.startsWith("Sankhya: ");
    // A coluna "arte" do Sankhya entra no cadastro como "outra".
    const group =
      sankhya && p.kind === "other" ? "art" : PHOTO_KIND_GROUP[p.kind];
    if (group)
      found.push({
        id: p.documentId,
        group,
        source: sankhya ? "sankhya" : "registration",
        orderId: p.orderId,
        photo: p,
      });
  }
  if (!process) return found;
  const own = (id: string | null, group: MediaGroup) => {
    if (id) found.push({ id, group, source: "registration" });
  };
  for (const v of variants) own(v.photoDocumentId, "colors");
  for (const m of measurements) own(m.photoDocumentId, "measure");
  for (const r of readings) own(r.documentId, "measure");
  for (const k of kits)
    for (const id of [
      ...(k.releasedDocumentIds ?? []),
      ...(k.previewDocumentIds ?? []),
    ])
      found.push({ id, group: "art", source: "marketing" });
  return found;
}

/**
 * A coleção do produto, por tipo, a mais nova primeiro. A mesma imagem que
 * passou de uma etapa a outra (a do book vira foto do cadastro) aparece uma
 * vez, com a etapa de onde veio.
 */
export async function productMedia(
  product: Product,
  photos: ProductPhoto[],
  /** Falso para quem é de fora: só as fotos do cadastro, como antes. */
  process: boolean,
): Promise<Array<{ group: MediaGroup; items: MediaItem[] }>> {
  const [before, during, registration] = await Promise.all([
    process ? beforeOrder(product.id) : [],
    process
      ? inOrders(product.id)
      : { found: [], orders: new Map<string, Order>() },
    inRegistration(product, photos, process),
  ]);
  const hidden = new Set(
    photos.filter((p) => !PHOTO_KIND_GROUP[p.kind]).map((p) => p.documentId),
  );
  const all = [...before, ...during.found, ...registration].filter(
    (f) => !hidden.has(f.id),
  );
  const docs = all.length
    ? await getStore().list("documents", {
        filter: { id: present(all.map((f) => f.id)) },
      })
    : [];
  const docOf = new Map(docs.map((d) => [d.id, d]));
  const seen = new Map<string, MediaItem>();
  const items: MediaItem[] = [];
  for (const f of all) {
    const document = docOf.get(f.id);
    if (!document || !showsMedia(f.group, document.mime)) continue;
    const group = finalGroup(f.group, document.mime);
    const file = `${document.name.toLowerCase()}:${document.size}`;
    // Repetida é o mesmo documento, o mesmo arquivo no mesmo tipo ou a cópia
    // que o cadastro fez dele. A mesma foto enviada em dois tipos fica nos
    // dois, e a só parecida (com e sem água na balança) também.
    const known =
      seen.get(`d:${f.id}`) ??
      seen.get(`g:${group}:${file}`) ??
      (f.photo ? seen.get(`f:${file}`) : undefined);
    if (known) {
      known.photo ??= f.photo ?? null;
      // Uma etapa em que ela ainda vale basta para não ser histórico.
      if (!f.old) known.old = false;
      continue;
    }
    const item: MediaItem = {
      document,
      group,
      source: f.source,
      order: (f.orderId && during.orders.get(f.orderId)) || null,
      photo: f.photo ?? null,
      old: !!f.old,
      shared: !!f.shared,
    };
    for (const k of [`d:${f.id}`, `g:${group}:${file}`, `f:${file}`])
      if (!seen.has(k)) seen.set(k, item);
    items.push(item);
  }
  return MEDIA_GROUPS.map((group) => ({
    group,
    items: items
      .filter((i) => i.group === group)
      .sort(
        (a, b) =>
          Number(!!b.photo?.isPrimary) - Number(!!a.photo?.isPrimary) ||
          Number(a.old) - Number(b.old) ||
          b.document.createdAt.localeCompare(a.document.createdAt),
      ),
  })).filter((g) => g.items.length);
}
