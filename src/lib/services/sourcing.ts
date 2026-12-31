import { SANKHYA_SUPPLIER_TYPES } from "@/lib/sankhya-supplier";
import "server-only";

import {
  getStore,
  PRODUCT_EXTRA_DEFAULTS,
  type MeasurementKind,
  type PhotoKind,
  type Product,
  type ProductPhoto,
  type SourcingItem,
  type SourcingStatus,
  type SupplierVisit,
  type User,
} from "@/lib/db";
import {
  assertWellmix,
  canViewOrder,
  ForbiddenError,
} from "@/lib/auth/permissions";
import { boxCbm } from "@/lib/logistics/cbm";
import { audit } from "./audit";
import {
  storePhotoDocument,
  uploadDocument,
  type PhotoSource,
} from "./documents";
import { lineWithRules } from "./family-rules";

/**
 * Sourcing: visitas a fornecedores, produtos encontrados e negociação,
 * fotos como evidência e promoção de item a produto do catálogo.
 * Relação: Fornecedor → Visita → Produto encontrado → Negociação (snapshot no pedido).
 */

export type VisitInput = Omit<
  SupplierVisit,
  "id" | "createdAt" | "updatedAt" | "createdByUserId"
>;
export type SourcingItemInput = Omit<
  SourcingItem,
  | "id"
  | "createdAt"
  | "updatedAt"
  | "createdByUserId"
  | "productId"
  | "primaryPhotoDocumentId"
>;

export async function saveVisit(
  user: User,
  input: VisitInput,
  id?: string | null,
) {
  assertWellmix(user);
  const store = getStore();
  if (id) {
    const visit = await store.update("supplier_visits", id, input);
    await audit(
      user,
      "visit.update",
      "supplier_visit",
      id,
      visit.supplierName ?? visit.factoryName ?? "",
    );
    return visit;
  }
  const visit = await store.create("supplier_visits", {
    ...input,
    createdByUserId: user.id,
  });
  await audit(
    user,
    "visit.create",
    "supplier_visit",
    visit.id,
    visit.supplierName ?? visit.factoryName ?? "",
  );
  return visit;
}

export async function saveSourcingItem(
  user: User,
  input: SourcingItemInput,
  id?: string | null,
) {
  assertWellmix(user);
  const store = getStore();
  const data = { ...input, cbm: boxCbm(input) };
  if (id) {
    const item = await store.update("sourcing_items", id, data);
    await audit(user, "sourcing.update", "sourcing_item", id, item.name);
    return item;
  }
  const item = await store.create("sourcing_items", {
    ...data,
    productId: null,
    primaryPhotoDocumentId: null,
    createdByUserId: user.id,
  });
  await audit(user, "sourcing.create", "sourcing_item", item.id, item.name);
  return item;
}

/**
 * Fotos: a original é evidência e nunca é substituída. Uma imagem comercial
 * aponta para a original de que deriva (derivedFromPhotoId).
 */
export async function addPhotos(
  user: User,
  target: {
    sourcingItemId?: string | null;
    productId?: string | null;
    orderId?: string | null;
    /** Foto de uma variação do produto (só gravada quando informada). */
    variantId?: string | null;
  },
  files: PhotoSource[],
  kind: PhotoKind,
  options: {
    caption?: string | null;
    derivedFromPhotoId?: string | null;
    takenAt?: string | null;
  } = {},
): Promise<ProductPhoto[]> {
  const store = getStore();
  await assertPhotoAccess(user, target);
  const out: ProductPhoto[] = [];
  for (const file of files) {
    // Arquivo do formulário: só imagem; id já subido: conferido no registro.
    if (typeof file !== "string" && !file.type.startsWith("image/")) continue;
    const doc = await storePhotoDocument(user, file, {
      type: "photo",
      visibility: kind === "commercial" ? "all" : "internal",
      productId: target.productId ?? null,
      sourcingItemId: target.sourcingItemId ?? null,
      orderId: target.orderId ?? null,
    });
    // Vira principal quando ainda não há principal (primeira original/comercial,
    // ou a foto da planilha do fornecedor), mesmo que já existam fotos de outros
    // tipos (balança, embalagem...). A foto do fornecedor é provisória: a
    // primeira original ou comercial toma o lugar dela.
    const existing = await store.list("product_photos", {
      filter: target.productId
        ? { productId: target.productId, isPrimary: true }
        : { sourcingItemId: target.sourcingItemId ?? "", isPrimary: true },
      limit: 1,
    });
    const own = kind === "original" || kind === "commercial";
    // Só a primeira original/comercial toma o lugar da foto do fornecedor: se já
    // havia uma e a do fornecedor continua principal, alguém a escolheu.
    let replacesSupplier = false;
    if (own && existing.length > 0 && existing[0].kind === "supplier") {
      const ownBefore = await store.list("product_photos", {
        filter: target.productId
          ? { productId: target.productId, kind: ["original", "commercial"] }
          : {
              sourcingItemId: target.sourcingItemId ?? "",
              kind: ["original", "commercial"],
            },
        limit: 1,
      });
      replacesSupplier = ownBefore.length === 0;
    }
    if (replacesSupplier)
      await store.update("product_photos", existing[0].id, {
        isPrimary: false,
      });
    let photo: ProductPhoto;
    try {
      photo = await store.create("product_photos", {
        productId: target.productId ?? null,
        sourcingItemId: target.sourcingItemId ?? null,
        orderId: target.orderId ?? null,
        documentId: doc.id,
        kind,
        caption: options.caption ?? null,
        takenAt: options.takenAt ?? new Date().toISOString(),
        takenByUserId: user.id,
        derivedFromPhotoId: options.derivedFromPhotoId ?? null,
        isPrimary:
          (existing.length === 0 && (own || kind === "supplier")) ||
          replacesSupplier,
        // Coluna nova (variações): só vai quando há variação, para a foto
        // continuar entrando antes de o esquema ser publicado.
        ...(target.variantId ? { variantId: target.variantId } : {}),
      });
    } catch (error) {
      // A linha não entrou (ex.: tipo de foto ainda não publicado no esquema):
      // o arquivo guardado um passo antes não fica órfão.
      await store.remove("documents", doc.id).catch(() => undefined);
      await store.removeFile(doc.storageKey).catch(() => undefined);
      throw error;
    }
    out.push(photo);
    if (photo.isPrimary) {
      // A foto rebaixada pode pertencer também à outra entidade (item de
      // sourcing promovido a produto): o ponteiro dela acompanha a nova principal.
      const demoted = replacesSupplier ? existing[0] : null;
      const productId = target.productId ?? demoted?.productId ?? null;
      const sourcingItemId =
        target.sourcingItemId ?? demoted?.sourcingItemId ?? null;
      if (productId)
        await store.update("products", productId, {
          primaryPhotoDocumentId: doc.id,
        });
      if (sourcingItemId)
        await store.update("sourcing_items", sourcingItemId, {
          primaryPhotoDocumentId: doc.id,
        });
    }
  }
  return out;
}

/** Fotos de produto/sourcing: só Wellmix; fotos de pedido: quem pode ver o pedido. */
async function assertPhotoAccess(
  user: User,
  target: { orderId?: string | null },
) {
  if (target.orderId) {
    const order = await getStore().get("orders", target.orderId);
    if (!order || !canViewOrder(user, order)) throw new ForbiddenError();
    return;
  }
  assertWellmix(user);
}

export async function setPrimaryPhoto(user: User, photoId: string) {
  assertWellmix(user);
  await makePrimaryPhoto(photoId);
}

/** Sem conferir quem pede: só para serviço que já conferiu. */
export async function makePrimaryPhoto(photoId: string) {
  const store = getStore();
  const photo = await store.get("product_photos", photoId);
  if (!photo) throw new Error("photo_not_found");
  // A foto na balança nunca é a capa (dono, 04/12/2026): o cliente não a vê.
  if (photo.kind === "weight_scale") throw new Error("photo_scale_primary");
  const siblings = await store.list("product_photos", {
    filter: photo.productId
      ? { productId: photo.productId }
      : { sourcingItemId: photo.sourcingItemId ?? "" },
  });
  for (const s of siblings) {
    if (s.isPrimary !== (s.id === photoId))
      await store.update("product_photos", s.id, {
        isPrimary: s.id === photoId,
      });
  }
  if (photo.productId)
    await store.update("products", photo.productId, {
      primaryPhotoDocumentId: photo.documentId,
    });
  if (photo.sourcingItemId)
    await store.update("sourcing_items", photo.sourcingItemId, {
      primaryPhotoDocumentId: photo.documentId,
    });
}

/** Evidência de peso/medida: valor declarado (opcional), medido, unidade, foto da balança/régua. */
export async function addMeasurement(
  user: User,
  entity: "product" | "sourcing_item" | "order",
  entityId: string,
  input: {
    kind: MeasurementKind;
    declaredValue: number | null;
    measuredValue: number;
    unit: string;
    note?: string | null;
    photo?: File | null;
  },
) {
  const store = getStore();
  await assertPhotoAccess(user, {
    orderId: entity === "order" ? entityId : null,
  });
  let photoDocumentId: string | null = null;
  if (input.photo && input.photo.size > 0) {
    const doc = await uploadDocument(user, input.photo, {
      type: "photo",
      visibility: "internal",
      productId: entity === "product" ? entityId : null,
      sourcingItemId: entity === "sourcing_item" ? entityId : null,
      orderId: entity === "order" ? entityId : null,
    });
    photoDocumentId = doc.id;
  }
  const row = await store.create("measurements", {
    entity,
    entityId,
    kind: input.kind,
    declaredValue: input.declaredValue,
    measuredValue: input.measuredValue,
    unit: input.unit,
    photoDocumentId,
    measuredByUserId: user.id,
    measuredAt: new Date().toISOString(),
    note: input.note ?? null,
  });
  await audit(
    user,
    "measurement.add",
    entity,
    entityId,
    `${input.kind}: ${input.measuredValue} ${input.unit}`,
  );
  return row;
}

/**
 * Promove um item de sourcing a produto do catálogo (ou atualiza o produto já
 * vinculado). As fotos passam a valer também para o produto; o item fica
 * "promoted" e ligado ao produto. Nada do item é apagado.
 */
export async function promoteSourcingItem(
  user: User,
  itemId: string,
  options: { lineId: string; sku?: string | null },
): Promise<Product> {
  assertWellmix(user);
  const store = getStore();
  const item = await store.get("sourcing_items", itemId);
  if (!item) throw new Error("item_not_found");
  const fields = {
    supplierId: item.supplierId,
    supplierSku: item.supplierSku,
    category: item.category,
    material: item.material,
    color: item.color,
    pantone: item.pantone,
    moq: item.moq,
    price: item.price,
    currency: item.currency,
    masterBoxQty: item.masterBoxQty,
    innerBoxQty: item.innerBoxQty,
    netWeightKg: item.netWeightKg,
    grossWeightKg: item.grossWeightKg,
    widthCm: item.widthCm,
    heightCm: item.heightCm,
    lengthCm: item.lengthCm,
    boxLengthCm: item.boxLengthCm,
    boxWidthCm: item.boxWidthCm,
    boxHeightCm: item.boxHeightCm,
    cbm: boxCbm(item),
    notes: [item.conditions, item.notes].filter(Boolean).join("\n") || null,
    negotiatedAt: item.foundAt,
    sourcingItemId: item.id,
    primaryPhotoDocumentId: item.primaryPhotoDocumentId,
    priceTiers: item.priceTiers,
  };
  let product: Product;
  const existing = item.productId
    ? await store.get("products", item.productId)
    : null;
  if (item.productId && existing) {
    product = await store.update("products", item.productId, {
      ...fields,
      lineId: options.lineId,
    });
    // Dados novos do sourcing: a especificação automática acompanha.
    const { refreshAutoSpecification, getProductSheet } =
      await import("./product-sheet");
    await refreshAutoSpecification(product.id, {
      product: existing,
      master: await getProductSheet(product.id),
    });
    product = (await store.get("products", product.id)) ?? product;
  } else {
    product = await store.create("products", {
      ...PRODUCT_EXTRA_DEFAULTS,
      ...fields,
      lineId: options.lineId,
      name: item.name,
      sku: options.sku ?? null,
      specification: item.description,
      active: true,
      source: "sourcing",
    });
  }
  const photos = await store.list("product_photos", {
    filter: { sourcingItemId: item.id },
  });
  for (const photo of photos) {
    if (photo.productId !== product.id)
      await store.update("product_photos", photo.id, { productId: product.id });
  }
  const docs = await store.list("documents", {
    filter: { sourcingItemId: item.id },
  });
  for (const doc of docs) {
    if (doc.productId !== product.id)
      await store.update("documents", doc.id, { productId: product.id });
  }
  await store.update("sourcing_items", item.id, {
    status: "promoted",
    productId: product.id,
  });
  // Sourcing sob demanda: a solicitação do cliente passa a apontar para o produto encontrado.
  if (item.requestId) {
    const request = await store.get("requests", item.requestId);
    if (request && !request.productId && request.status === "REQUESTED")
      await store.update("requests", request.id, { productId: product.id });
  }
  await audit(
    user,
    "sourcing.promote",
    "product",
    product.id,
    `De sourcing: ${item.name}`,
  );
  return product;
}

export async function loadSourcingItem(itemId: string) {
  const store = getStore();
  const item = await store.get("sourcing_items", itemId);
  if (!item) return null;
  const [photos, measurements, visit, supplier, documents] = await Promise.all([
    store.list("product_photos", { filter: { sourcingItemId: itemId } }),
    store.list("measurements", {
      filter: { entity: "sourcing_item", entityId: itemId },
    }),
    item.visitId
      ? store.get("supplier_visits", item.visitId)
      : Promise.resolve(null),
    item.supplierId
      ? store.get("parties", item.supplierId)
      : Promise.resolve(null),
    store.list("documents", { filter: { sourcingItemId: itemId } }),
  ]);
  return { item, photos, measurements, visit, supplier, documents };
}

export async function loadProductSheet(productId: string) {
  const store = getStore();
  const product = await store.get("products", productId);
  if (!product) return null;
  const [photos, measurements, schedules, supplier, line, documents, sourcing] =
    await Promise.all([
      store.list("product_photos", { filter: { productId } }),
      // Medições feitas ainda no sourcing continuam valendo na ficha do produto.
      store
        .list("measurements", {
          filter: { entity: "product", entityId: productId },
        })
        .then(async (own) =>
          product.sourcingItemId
            ? own.concat(
                await store.list("measurements", {
                  filter: {
                    entity: "sourcing_item",
                    entityId: product.sourcingItemId,
                  },
                }),
              )
            : own,
        ),
      store.list("purchase_schedules", {
        filter: { productId },
        orderBy: "sequence",
      }),
      product.supplierId
        ? store.get("parties", product.supplierId)
        : Promise.resolve(null),
      // Com as regras da família (prompts e atributos; dono, 03/12/2026).
      lineWithRules(product.lineId),
      store.list("documents", { filter: { productId } }),
      product.sourcingItemId
        ? store.get("sourcing_items", product.sourcingItemId)
        : Promise.resolve(null),
    ]);
  return {
    product,
    photos,
    measurements,
    schedules,
    supplier,
    line,
    documents,
    sourcing,
  };
}

/** Muda só a situação do item (ex.: Descartar). Nada é apagado; fica auditado. */
export async function setSourcingItemStatus(
  user: User,
  itemId: string,
  status: SourcingStatus,
) {
  assertWellmix(user);
  const store = getStore();
  const item = await store.get("sourcing_items", itemId);
  if (!item) throw new Error("item_not_found");
  if (item.status === "promoted" && status !== "promoted")
    throw new Error("already_promoted");
  const updated = await store.update("sourcing_items", itemId, { status });
  await audit(
    user,
    "sourcing.status",
    "sourcing_item",
    itemId,
    `${item.name}: ${item.status} → ${status}`,
    { status: item.status },
    { status },
  );
  return updated;
}

/** Visita com os produtos encontrados nela e o fornecedor cadastrado (se houver). */
export async function loadVisit(visitId: string) {
  const store = getStore();
  const visit = await store.get("supplier_visits", visitId);
  if (!visit) return null;
  const [items, supplier] = await Promise.all([
    store.list("sourcing_items", {
      filter: { visitId },
      orderBy: "createdAt",
      direction: "desc",
    }),
    visit.supplierId
      ? store.get("parties", visit.supplierId)
      : Promise.resolve(null),
  ]);
  return { visit, items, supplier };
}

/** Listas do sourcing (Wellmix): itens e visitas, mais recentes primeiro, com filtro opcional por situação. */
export async function loadSourcingLists(
  filter: {
    itemStatus?: SourcingStatus | null;
    visitStatus?: SupplierVisit["status"] | null;
  } = {},
) {
  const store = getStore();
  const [items, visits, suppliers] = await Promise.all([
    store.list("sourcing_items", {
      filter: filter.itemStatus ? { status: filter.itemStatus } : undefined,
      orderBy: "createdAt",
      direction: "desc",
    }),
    store.list("supplier_visits", {
      filter: filter.visitStatus ? { status: filter.visitStatus } : undefined,
      orderBy: "visitedAt",
      direction: "desc",
    }),
    store.list("parties", {
      filter: { type: [...SANKHYA_SUPPLIER_TYPES] },
      orderBy: "name",
    }),
  ]);
  return { items, visits, suppliers };
}
