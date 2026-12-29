import { can } from "@/lib/auth/function-access";
import { ownsParty, partyFilter } from "@/lib/auth/profile-view";
import "server-only";

import { isRoundsParent } from "@/lib/purchase-rounds";
import { ForbiddenError, isWellmix } from "@/lib/auth/permissions";
import {
  getStore,
  type Document,
  type InspectionEvidenceReview,
  type InspectionSheet,
  type Order,
  type OrderItem,
  type Product,
  type SkuInspection,
  type SupplierRequest,
  type User,
} from "@/lib/db";
import {
  AI_READ_TARGETS,
  aiWeightFill,
  autoApprovedEvidence,
  portalValues,
  COMMERCIAL_KEY,
  INSPECTION_CODE_FIELDS,
  INSPECTION_FIELDS,
  INSPECTION_FIELD_RULES,
  INSPECTION_MODEL,
  INSPECTION_UPLOAD_SLOTS,
  canEditEvidence,
  fieldEvidence,
  inspectionGroups,
  isInspectionPhotoSlot,
  parseSheetValue,
  productPatchOf,
  reviewOutcome,
  usesBattery,
  sheetEditable,
  sheetParts,
  sheetProgress,
  sheetRow,
  sheetStatusOf,
  slotMax,
  withinTolerance,
  type InspectionField,
  type SheetParts,
  type SheetProgress,
  type SheetRow,
} from "@/lib/inspection-sheet";
import { isOrderOpen } from "@/lib/order-status";
import {
  INSPECTION_SHEET_APPROVED_KEY,
  INSPECTION_SHEET_SENT_KEY,
  PRODUCTION_VIDEO_KEY,
  RETIRED_INSPECTION_KEYS,
  SUPPLIER_CONFORMITY_KEY,
} from "@/lib/purchase-lanes";
import { audit } from "./audit";
import { recordStepEvent } from "./step-events";
import { notify, notifyWellmix } from "./notifications";

/*
 * Inspeção por produto (docs/INSPECTION_SHEET.md). Desde 20/12/2026 (dono,
 * seção 10; vale por cima do que está antes):
 *
 * 1. Supplier: em cada produto (uma linha por produto, com as variações
 *    juntas), as fotos 1 a 6 do mapa, o vídeo e os dados que ele lê no
 *    produto; o que passa de 5% do que o portal tem (o código: diferente)
 *    acende o alerta na hora, e ele corrige ou envia assim mesmo (a Wellmix
 *    vê o alerta).
 * 2. Wellmix (ou o GP do book): Sim ou Não a cada foto (também a foto
 *    comercial da agência, que o portal traz), ao vídeo e a cada dado; o Não
 *    leva o motivo. Todas Sim: o produto está aprovado (o SKU aprovado e o
 *    cadastro recebe o que faltava). Algum Não: restrição, parado até o
 *    Supplier trocar o que foi recusado pelo link que leva direto a ele.
 * 3. A reprovação do produto pela qualidade continua à parte (conta a
 *    tentativa; o ETD não muda).
 * O vídeo do produto substitui o vídeo da produção e a declaração de
 * conformidade do pedido (resposta 4 do dono).
 */

export class InspectionSheetError extends Error {}

/**
 * O Supplier do pedido: só ele preenche, envia e monta caixas (dono,
 * 23/12/2026); a Wellmix só confere.
 */
export const isOrderSupplier = (user: User, order: Order) =>
  user.role === "supplier" &&
  !!user.partyId &&
  ownsParty(user, order.supplierId);

/** Quem vê a tela: a Wellmix e o fornecedor do pedido (o cliente nunca). */
export const canViewInspectionSheet = (user: User, order: Order) =>
  isWellmix(user) || isOrderSupplier(user, order);

/** O passo destes eventos no histórico (docs/ARQUITETURA.md). */
const STEP = "production/inspection";

const hrefOf = (orderId: string) =>
  `/app/flow/production/inspection/${orderId}#inspection-sheet`;

/** O produto no passo, aberto na evidência (`#ev-<chave>`). */
export const inspectionEvidenceHref = (
  orderId: string,
  itemId: string,
  key?: string | null,
) =>
  `/app/flow/production/inspection/${encodeURIComponent(orderId)}?item=${encodeURIComponent(itemId)}${key ? `#ev-${key.replace(/[^A-Za-z0-9_.-]/g, "")}` : "#inspection-sheet"}`;

async function sheetsOf(orderId: string): Promise<InspectionSheet[]> {
  return getStore().list("inspection_sheets", { filter: { orderId } });
}

async function itemsOf(orderId: string): Promise<OrderItem[]> {
  return (await getStore().list("order_items", { filter: { orderId } })).sort(
    (a, b) => a.createdAt.localeCompare(b.createdAt),
  );
}

/** As solicitações da Consulta do pedido (a entrega lê as do pai). */
async function requestsOf(order: Order): Promise<SupplierRequest[]> {
  return getStore()
    .list("supplier_requests", {
      filter: { orderId: order.parentOrderId ?? order.id },
    })
    .catch(() => [] as SupplierRequest[]);
}

/**
 * Os produtos do pedido (dono, 20/12/2026: uma linha por produto, não por
 * variação): as variações do mesmo item do book, na mesma embalagem, ficam
 * juntas; o primeiro item é a linha.
 */
export function groupsOf(
  items: OrderItem[],
  requests: SupplierRequest[],
): OrderItem[][] {
  const byProduct = new Map<string, SupplierRequest>();
  for (const r of requests)
    if (r.productId && !byProduct.has(r.productId))
      byProduct.set(r.productId, r);
  return inspectionGroups(items, (item) => {
    const request = item.productId ? byProduct.get(item.productId) : null;
    if (!request?.bookingItemId) return null;
    return `bk:${request.bookingItemId}:${request.variant?.units ?? 1}`;
  });
}

/** Os produtos que usam pilha ou bateria no Cadastrar produto. */
export async function productsWithBattery(
  productIds: readonly string[],
): Promise<Set<string | null>> {
  const registered = productIds.length
    ? await getStore()
        .list("supplier_requests", { filter: { productId: [...productIds] } })
        .catch(() => [] as SupplierRequest[])
    : [];
  return new Set(
    registered
      .filter((r) => usesBattery(r.registration as never))
      .map((r) => r.productId ?? null),
  );
}

export interface InspectionSheetLine {
  /** O primeiro item do produto: a linha (o relatório fica nele). */
  item: OrderItem;
  /** Todos os itens (variações) deste produto no pedido. */
  items: OrderItem[];
  product: Product | null;
  products: Product[];
  sheet: InspectionSheet | null;
  row: SheetRow;
  /** Documentos de cada foto e do vídeo (só os que ainda existem). */
  photos: Record<string, Document[]>;
  /** Fotos do sistema: a primeira foto do item no book (só para ver). */
  systemPhotoIds: string[];
  /** Foto 7: a foto comercial que a agência enviou no Artwork (nula sem ela). */
  commercialPhotoId: string | null;
  /** Última decisão de qualidade do produto (aprovado ou reprovado). */
  inspection: SkuInspection | null;
  /** Produto reprovado sem a correção informada. */
  needsFix: boolean;
  /** Foto do produto, a primeira coluna. */
  photoId?: string | null;
}

export interface InspectionSheetView {
  order: Order;
  lines: InspectionSheetLine[];
  progress: SheetProgress;
  /** Preenche e envia: só o fornecedor do pedido (dono, 23/12/2026). */
  canFill: boolean;
  /** Inspeção parcial: o que falta espera o Supplier abrir a nova inspeção. */
  awaitingOpen: boolean;
  /** Valida: a Wellmix e, no pedido de um book do GP, o GP. */
  canReview: boolean;
  /** Quem vê é o GP do book de onde o pedido saiu (docs/GP_BOOK.md). */
  gp: boolean;
  /**
   * Conferência cega (dono, 20/12/2026, seção 10.9): o Supplier (e quem é
   * de fora) não vê o que o portal tem dos dados do mapa, só se bate.
   */
  blind: boolean;
  /** O pedido tem os itens do relatório no passo Inspeção. */
  gated: boolean;
  /** A Inspeção foi concluída fora do relatório (o Sankhya). */
  doneOutside: boolean;
  /** Mantido para as telas antigas: a declaração saiu (seção 10). */
  awaitingConformity: boolean;
}

/** O pedido tem os itens do relatório no passo Inspeção. */
export async function inspectionSheetGated(orderId: string): Promise<boolean> {
  const rows = await getStore().list("requirements", {
    filter: { orderId, key: INSPECTION_SHEET_APPROVED_KEY },
    limit: 1,
  });
  return rows.length > 0;
}

export async function inspectionSheetView(
  user: User,
  orderId: string,
): Promise<InspectionSheetView | null> {
  const store = getStore();
  const order = await store.get("orders", orderId);
  // A inspeção é de cada entrega (dono, 23/12/2026): nunca do Master control.
  if (!order || isRoundsParent(order)) return null;
  // O GP do book de onde o pedido saiu (docs/GP_BOOK.md): vê o relatório e
  // valida, como a Wellmix; nunca preenche.
  const gp =
    !canViewInspectionSheet(user, order) &&
    (await (await import("./gp-book")).userIsGpOfOrder(user, order));
  if (!canViewInspectionSheet(user, order) && !gp) return null;
  await adoptInspectionSheet(order);
  const [items, sheets, inspections, gates, requests, shippings] =
    await Promise.all([
      itemsOf(order.id),
      sheetsOf(order.id),
      store
        .list("sku_inspections", { filter: { orderId: order.id } })
        .catch(() => [] as SkuInspection[]),
      store.list("requirements", {
        filter: {
          orderId: order.id,
          key: [INSPECTION_SHEET_SENT_KEY, INSPECTION_SHEET_APPROVED_KEY],
        },
      }),
      requestsOf(order),
      store
        .list("order_shipping", { filter: { orderId: order.id }, limit: 1 })
        .catch(() => []),
    ]);
  const awaitingOpen = !!shippings[0]?.awaitingOpenAt;
  const gated = gates.some((g) => g.key === INSPECTION_SHEET_SENT_KEY);
  const productIds = [
    ...new Set(items.map((i) => i.productId).filter(Boolean)),
  ] as string[];
  const [products, productPhotos] = productIds.length
    ? await Promise.all([
        store.list("products", { filter: { id: productIds } }),
        store
          .list("product_photos", { filter: { productId: productIds } })
          .catch(() => []),
      ])
    : [[], []];
  const photoOf = await (
    await import("./order-line-photos")
  ).orderLinePhotos({ user, order, products, photos: productPhotos });
  const documentIds = [
    ...new Set(sheets.flatMap((s) => Object.values(s.photos ?? {}).flat())),
  ];
  const documents = documentIds.length
    ? await store.list("documents", { filter: { id: documentIds } })
    : [];
  const docById = new Map(documents.map((d) => [d.id, d]));
  const supplierViewer = user.role === "supplier";
  // Foto 7 (dono, 20/12/2026, seção 10.8): só a foto comercial que a
  // agência enviou no passo Artwork; sem ela, a foto 7 fica de fora.
  const { commercialPhotoOf } = await import("./commercial-photo");
  // Pilha ou bateria (dono, 22/12/2026): pelo Cadastrar produto, também o de
  // uma compra anterior do mesmo produto.
  const withBattery = await productsWithBattery(productIds);
  const groups = groupsOf(items, requests);
  const commercials = await Promise.all(
    groups.map((g) => commercialPhotoOf(order, g).catch(() => null)),
  );
  const lines = groups.map((group, groupIndex): InspectionSheetLine => {
    const item = group[0];
    const groupProducts = group
      .map((i) => products.find((p) => p.id === i.productId))
      .filter((p): p is Product => !!p);
    const product = groupProducts[0] ?? null;
    const sheet = sheets.find((s) => s.orderItemId === item.id) ?? null;
    const photos: Record<string, Document[]> = {};
    for (const slot of INSPECTION_UPLOAD_SLOTS)
      photos[slot.key] = (sheet?.photos?.[slot.key] ?? [])
        .map((id) => docById.get(id))
        .filter((d): d is Document => !!d);
    const ids = new Set(groupProducts.map((p) => p.id));
    const groupRequests = requests.filter(
      (r) => r.productId && ids.has(r.productId),
    );
    // Fotos do sistema: a primeira foto do item no book (a da balança
    // sobre a lousa; dono, 20/12/2026, resposta 2).
    const systemPhotoIds = [
      ...new Set(
        groupRequests
          .filter((r) => !supplierViewer || ownsParty(user, r.supplierId))
          .map((r) => r.item?.photoDocumentId)
          .filter((id): id is string => !!id),
      ),
    ].slice(0, 4);
    const commercialId = commercials[groupIndex];
    const inspection =
      inspections
        .filter((r) => group.some((i) => i.id === r.orderItemId))
        .sort((a, b) => b.inspectedAt.localeCompare(a.inspectedAt))[0] ?? null;
    return {
      item,
      items: group,
      product,
      products: groupProducts,
      sheet:
        sheet && sheetStatusOf(sheet) !== sheet.status
          ? { ...sheet, status: sheetStatusOf(sheet) }
          : sheet,
      row: sheetRow({
        order,
        item,
        product,
        products: groupProducts,
        variants: group.length,
        sheet,
        hasCommercial: !!commercialId,
        battery: group.some((i) => withBattery.has(i.productId)),
      }),
      photos,
      systemPhotoIds,
      commercialPhotoId: commercialId,
      inspection,
      needsFix:
        inspection?.result === "rejected" && !inspection.supplierRespondedAt,
      // A foto da linha é a foto do book (dono, 20/12/2026); sem ela, a
      // regra das tabelas dos passos.
      photoId: systemPhotoIds[0] ?? photoOf(item.productId),
    };
  });
  const progress = sheetProgress(lines.map((l) => l.row.status));
  const doneOutside =
    gates.some(
      (g) => g.key === INSPECTION_SHEET_APPROVED_KEY && g.status === "done",
    ) && !progress.approvedAll;
  const live = isOrderOpen(order.status) && !doneOutside;
  return {
    order,
    lines,
    progress,
    doneOutside,
    canFill: live && !awaitingOpen && isOrderSupplier(user, order),
    awaitingOpen,
    // Conferência cega (dono, 20/12/2026): quem é de fora não vê o portal.
    blind: !isWellmix(user) && !gp,
    canReview: live && (gp || can(user, "inspection.validate")),
    gp,
    gated,
    awaitingConformity: false,
  };
}

/**
 * As partes enviadas e aprovadas de cada pedido com o relatório começado, para
 * a completude das listas (dono, 28/12/2026): lê tudo de uma vez.
 */
export async function inspectionPartsOf(
  orders: readonly Order[],
): Promise<Map<string, SheetParts>> {
  const out = new Map<string, SheetParts>();
  const open = orders.filter((o) => isOrderOpen(o.status));
  if (!open.length) return out;
  const store = getStore();
  const sheets = await store.list("inspection_sheets", {
    filter: { orderId: open.map((o) => o.id) },
  });
  const started = open.filter((o) => sheets.some((s) => s.orderId === o.id));
  if (!started.length) return out;
  const [items, requests] = await Promise.all([
    store.list("order_items", {
      filter: { orderId: started.map((o) => o.id) },
    }),
    store.list("supplier_requests", {
      filter: { orderId: started.map((o) => o.parentOrderId ?? o.id) },
    }),
  ]);
  const productIds = [
    ...new Set(items.map((i) => i.productId).filter((x): x is string => !!x)),
  ];
  const [products, battery] = await Promise.all([
    productIds.length
      ? store.list("products", { filter: { id: productIds } })
      : ([] as Product[]),
    productsWithBattery(productIds),
  ]);
  for (const order of started) {
    const groups = groupsOf(
      items
        .filter((i) => i.orderId === order.id)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
      requests.filter((r) => r.orderId === (order.parentOrderId ?? order.id)),
    );
    const parts = { total: 0, sent: 0, approved: 0 };
    for (const group of groups) {
      const own = group
        .map((i) => products.find((p) => p.id === i.productId))
        .filter((p): p is Product => !!p);
      const row = sheetParts(
        sheetRow({
          order,
          item: group[0],
          product: own[0] ?? null,
          products: own,
          variants: group.length,
          sheet:
            sheets.find(
              (s) => s.orderId === order.id && s.orderItemId === group[0].id,
            ) ?? null,
          hasCommercial: false,
          battery: group.some((i) => battery.has(i.productId)),
        }),
      );
      parts.total += row.total;
      parts.sent += row.sent;
      parts.approved += row.approved;
    }
    out.set(order.id, parts);
  }
  return out;
}

/** Situação do relatório do pedido (o que os itens automáticos conferem). */
export async function inspectionSheetProgress(
  orderId: string,
): Promise<SheetProgress> {
  const order = await getStore().get("orders", orderId);
  if (!order) return sheetProgress([]);
  const [items, sheets, requests] = await Promise.all([
    itemsOf(orderId),
    sheetsOf(orderId).catch(() => [] as InspectionSheet[]),
    requestsOf(order),
  ]);
  return sheetProgress(
    groupsOf(items, requests).map((g) =>
      sheetStatusOf(sheets.find((s) => s.orderItemId === g[0].id) ?? null),
    ),
  );
}

async function fillContext(user: User, orderId: string) {
  const view = await inspectionSheetView(user, orderId);
  if (!view) throw new ForbiddenError();
  if (!view.canFill) throw new InspectionSheetError("inspection_sheet_closed");
  return view;
}

function lineOf(view: InspectionSheetView, itemId: string) {
  const line =
    view.lines.find((l) => l.item.id === itemId) ??
    view.lines.find((l) => l.items.some((i) => i.id === itemId));
  if (!line) throw new InspectionSheetError("item_not_found");
  return line;
}

/**
 * O relatório da linha, já no modelo do mapa: cria o que falta e recomeça o
 * antigo (as fotos que valem nos dois, como a balança e o sortimento, ficam).
 */
async function ensureSheet(
  order: Order,
  line: InspectionSheetLine,
): Promise<InspectionSheet> {
  const store = getStore();
  const sheet = line.sheet;
  if (!sheet)
    return store.create("inspection_sheets", {
      orderId: order.id,
      orderItemId: line.item.id,
      status: "draft",
      photos: {},
      values: {},
      measured: {},
      model: INSPECTION_MODEL,
      review: {},
      alerts: null,
      aiCheck: {},
      reviewNote: null,
      submittedByUserId: null,
      submittedAt: null,
      reviewedByUserId: null,
      reviewedAt: null,
    });
  if ((sheet.model ?? 1) >= INSPECTION_MODEL) return sheet;
  const patch = {
    model: INSPECTION_MODEL,
    status: sheetStatusOf(sheet),
    review: {},
    alerts: null,
    reviewNote: null,
  };
  await store.update("inspection_sheets", sheet.id, patch);
  return { ...sheet, ...patch };
}

/**
 * Inspeção do que falta (dono, 21/12/2026; docs/FREIGHT_BOOKING.md): o que
 * a Wellmix já aprovou fica aprovado; o dado ou a foto que o Supplier muda
 * volta a esperar a conferência. Nada aprovado entre as chaves: igual.
 */
function reopenChanged(
  review: InspectionSheet["review"],
  keys: readonly string[],
): InspectionSheet["review"] | null {
  const current = review ?? {};
  const hit = keys.filter((k) => current[k]?.ok === true);
  if (!hit.length) return null;
  const next = { ...current };
  for (const k of hit)
    next[k] = {
      ok: null,
      note: null,
      byUserId: null,
      at: null,
      prevNote: null,
      reply: null,
    };
  return next;
}

function assertEvidence(line: InspectionSheetLine, key: string) {
  if (!sheetEditable(line.row.status))
    throw new InspectionSheetError("inspection_sheet_locked");
  if (!canEditEvidence(line.row, key))
    throw new InspectionSheetError("inspection_sheet_evidence_locked");
}

/**
 * Grava o que o Supplier digitou: os dados do mapa (o que ele leu) e as
 * medidas que o portal não tem, só no que ele pode mexer agora. Vazio apaga.
 */
export async function saveInspectionValues(
  user: User,
  orderId: string,
  entries: Array<{ itemId: string; values: Record<string, string> }>,
): Promise<void> {
  const view = await fillContext(user, orderId);
  const store = getStore();
  for (const entry of entries) {
    const line = lineOf(view, entry.itemId);
    if (!sheetEditable(line.row.status)) continue;
    const legacy = (line.sheet?.model ?? 1) < INSPECTION_MODEL;
    const next: Record<string, number | string> = {
      ...(legacy ? {} : (line.sheet?.values ?? {})),
    };
    // Medidas da linha antiga continuam valendo.
    if (legacy)
      for (const [k, v] of Object.entries(line.sheet?.values ?? {}))
        if (INSPECTION_FIELD_RULES[k as InspectionField]?.source === "fill")
          next[k] = v;
    let changed = legacy && !!line.sheet;
    const touched: string[] = [];
    for (const key of INSPECTION_FIELDS) {
      if (!(key in entry.values)) continue;
      const cell = line.row.cells[key];
      if (!cell.fillable || !canEditEvidence(line.row, fieldEvidence(key)))
        continue;
      const value = parseSheetValue(key, entry.values[key]);
      if (value === null) {
        if (key in next) {
          delete next[key];
          changed = true;
          touched.push(fieldEvidence(key));
        }
      } else if (next[key] !== value) {
        next[key] = value;
        changed = true;
        touched.push(fieldEvidence(key));
      }
    }
    if (!changed) continue;
    const sheet = await ensureSheet(view.order, line);
    const review = reopenChanged(sheet.review, touched);
    await store.update("inspection_sheets", sheet.id, {
      values: next,
      ...(review ? { review } : {}),
    });
  }
}

/** Fotos (ou o vídeo) de um grupo de um produto. */
export async function addInspectionPhotos(
  user: User,
  orderId: string,
  itemId: string,
  slot: string,
  documentIds: string[],
): Promise<void> {
  if (!isInspectionPhotoSlot(slot))
    throw new InspectionSheetError("invalid_input");
  if (!documentIds.length)
    throw new InspectionSheetError("inspection_sheet_no_file");
  const view = await fillContext(user, orderId);
  const line = lineOf(view, itemId);
  assertEvidence(line, slot);
  const sheet = await ensureSheet(view.order, line);
  const current = (sheet.photos?.[slot] ?? []).filter((id) =>
    line.photos[slot]?.some((d) => d.id === id),
  );
  if (current.length + documentIds.length > slotMax(slot))
    throw new InspectionSheetError("inspection_sheet_slot_full");
  const reviewed = reopenChanged(sheet.review, [slot]);
  await getStore().update("inspection_sheets", sheet.id, {
    photos: { ...(sheet.photos ?? {}), [slot]: [...current, ...documentIds] },
    ...(reviewed ? { review: reviewed } : {}),
  });
  await recordStepEvent(
    user,
    view.order.id,
    {
      step: STEP,
      kind: "photoAdd",
      itemId: line.item.id,
      subject: slot,
      files: documentIds,
    },
    `Inspeção: ${documentIds.length} foto(s) ou vídeo em ${line.item.name}`,
  );
  // A leitura da IA antes de responder (dono, 20/12/2026, seção 10.9): o
  // peso que ela escreve já aparece no campo quando a tela volta; passou de
  // 25 s, a tela volta sem ela e a leitura termina depois.
  if (slot in AI_READ_TARGETS) {
    const reading = aiReadPhoto(
      view.order.id,
      line.item.id,
      slot,
      documentIds.at(-1)!,
    );
    let timer: ReturnType<typeof setTimeout> | undefined;
    await Promise.race([
      reading,
      new Promise((resolve) => {
        timer = setTimeout(resolve, 25_000);
      }),
    ]);
    clearTimeout(timer);
    await scheduleAfter(reading);
  }
}

/** Pode subir foto agora neste grupo (confere antes de gravar o arquivo). */
export async function assertCanAddInspectionPhoto(
  user: User,
  orderId: string,
  itemId: string,
  slot: string,
  count: number,
): Promise<void> {
  if (!isInspectionPhotoSlot(slot))
    throw new InspectionSheetError("invalid_input");
  const view = await fillContext(user, orderId);
  const line = lineOf(view, itemId);
  assertEvidence(line, slot);
  if ((line.photos[slot]?.length ?? 0) + count > slotMax(slot))
    throw new InspectionSheetError("inspection_sheet_slot_full");
}

/** Tira uma foto do grupo (o arquivo fica no pedido, como evidência). */
export async function removeInspectionPhoto(
  user: User,
  orderId: string,
  itemId: string,
  slot: string,
  documentId: string,
): Promise<void> {
  const view = await fillContext(user, orderId);
  const line = lineOf(view, itemId);
  assertEvidence(line, slot);
  const sheet = await ensureSheet(view.order, line);
  if (!sheet.photos?.[slot]?.includes(documentId))
    throw new InspectionSheetError("not_found");
  const reviewed = reopenChanged(sheet.review, [slot]);
  await getStore().update("inspection_sheets", sheet.id, {
    photos: {
      ...sheet.photos,
      [slot]: sheet.photos[slot].filter((id) => id !== documentId),
    },
    ...(reviewed ? { review: reviewed } : {}),
  });
  // A foto que saiu continua à vista no histórico (dono, 28/12/2026).
  await recordStepEvent(
    user,
    view.order.id,
    {
      step: STEP,
      kind: "photoRemove",
      itemId: line.item.id,
      subject: slot,
      files: [documentId],
    },
    `Inspeção: foto ou vídeo retirado de ${line.item.name}`,
  );
}

async function scheduleAfter(reading: Promise<void>) {
  try {
    const { after } = await import("next/server");
    after(() => reading);
  } catch {
    // Fora de uma requisição (testes, jobs): a leitura já terminou ou segue.
  }
}

const AI_PROMPTS: Record<string, string> = {
  netUnitKg:
    'A foto mostra um produto sem embalagem numa balança. Leia o número do visor e a unidade. Responda só com JSON: {"value": <número em kg ou null>}. Converta gramas para kg. Sem certeza, null.',
  ean13:
    'A foto mostra a etiqueta de um produto. Leia o código de barras EAN-13 (os 13 dígitos impressos abaixo das barras). Responda só com JSON: {"value": "<13 dígitos>" ou null}. Sem certeza, null.',
  dun14Master:
    'A foto mostra uma caixa master de embarque em cima de uma balança. Leia o código DUN-14 (os 14 dígitos impressos junto às barras ITF-14) e o número do visor da balança com a unidade. Responda só com JSON: {"value": "<14 dígitos>" ou null, "weightKg": <peso em kg ou null>}. Converta gramas para kg. Sem certeza, null.',
  dun14Inner:
    'A foto mostra uma caixa inner em cima de uma balança. Leia o código DUN-14 (os 14 dígitos impressos junto às barras ITF-14) e o número do visor da balança com a unidade. Responda só com JSON: {"value": "<14 dígitos>" ou null, "weightKg": <peso em kg ou null>}. Converta gramas para kg. Sem certeza, null.',
};

/**
 * A IA lê a foto (seções 10.5 e 10.9): o peso na balança da foto 1 (vai para
 * o peso líquido vazio), o EAN da etiqueta da foto 4 e, nas fotos 5 e 6, o
 * DUN e o peso da caixa na balança (dividido pelas peças, vai para o peso
 * bruto vazio). Sem IA em modo api, nada.
 */
export async function aiReadPhoto(
  orderId: string,
  itemId: string,
  slot: string,
  documentId: string,
): Promise<void> {
  const field = AI_READ_TARGETS[slot];
  if (!field) return;
  try {
    const store = getStore();
    const [sheet] = await store.list("inspection_sheets", {
      filter: { orderId, orderItemId: itemId },
      limit: 1,
    });
    if (!sheet) return;
    const { getSettings } = await import("@/lib/settings");
    const { getAiAdapter } = await import("@/lib/integrations/ai");
    const adapter = getAiAdapter(await getSettings());
    if (adapter.mode !== "api") return;
    const doc = await store.get("documents", documentId);
    if (!doc || !doc.mime.startsWith("image/")) return;
    const file = await store.getFile(doc.storageKey).catch(() => null);
    if (!file) return;
    const result = await adapter.complete(
      AI_PROMPTS[field],
      { bytes: file.bytes, mime: doc.mime },
      { maxTokens: 200 },
    );
    const raw = result?.json?.value;
    const read =
      raw === null || raw === undefined || raw === "" ? null : String(raw);
    const num = (v: unknown) => {
      const n = Number(String(v ?? "").replace(",", "."));
      return v === null || v === undefined || v === "" || !Number.isFinite(n)
        ? null
        : n;
    };
    // Foto 1: o visor é o peso do produto; fotos 5 e 6: o da caixa.
    const weightKg =
      slot === "scale_unpacked" ? num(raw) : num(result?.json?.weightKg);
    const fresh = await store.get("inspection_sheets", sheet.id);
    if (!fresh) return;
    const values = { ...(fresh.values ?? {}) };
    // A IA escreve o peso no campo vazio (dono, 20/12/2026, seção 10.9),
    // enquanto o Supplier ainda pode mexer nele.
    const status = sheetStatusOf(fresh);
    const qtyField = slot === "inner_dun" ? "innerQty" : "masterQty";
    let qty = num(values[qtyField]);
    if (qty === null && slot !== "scale_unpacked") {
      const item = await store.get("order_items", itemId);
      const product = item?.productId
        ? await store.get("products", item.productId)
        : null;
      qty = item ? num(portalValues({ item, product })[qtyField]) : null;
    }
    const fill = aiWeightFill({ slot, weightKg, qty, values });
    const open =
      status === "draft" ||
      (status === "rejected" &&
        !!fill &&
        fresh.review?.[fieldEvidence(fill.field)]?.ok === false);
    if (fill && open) values[fill.field] = fill.value;
    const informed = values[field] ?? null;
    const ok =
      read === null || informed === null
        ? null
        : withinTolerance(field, read, informed);
    await store.update("inspection_sheets", sheet.id, {
      ...(fill && open ? { values } : {}),
      aiCheck: {
        ...(fresh.aiCheck ?? {}),
        [slot]: {
          documentId,
          read,
          ok,
          at: new Date().toISOString(),
          weightKg,
          filled: fill && open ? fill.field : null,
          filledValue: fill && open ? fill.value : null,
        },
      },
    });
  } catch (error) {
    console.error("aiReadPhoto", orderId, slot, error);
  }
}

/** Confere os dois itens do passo Inspeção (enviado e validado). */
async function syncGates(order: Order, user: User) {
  const store = getStore();
  const progress = await inspectionSheetProgress(order.id);
  const requirements = await store.list("requirements", {
    filter: {
      orderId: order.id,
      key: [INSPECTION_SHEET_SENT_KEY, INSPECTION_SHEET_APPROVED_KEY],
    },
  });
  for (const r of requirements) {
    const still =
      r.key === INSPECTION_SHEET_SENT_KEY
        ? progress.sent
        : progress.approvedAll;
    if (r.status === "done" && !still)
      await store.update("requirements", r.id, {
        status: "pending",
        value: null,
        note: "Relatório de inspeção devolvido para correção",
      });
  }
  const { refreshPurchaseGates } = await import("./purchase-gates");
  await refreshPurchaseGates(order.id, user);
  await refreshPurchaseGates(order.id, user);
}

export interface SubmitOptions {
  /** Produto reprovado pela qualidade: o que foi corrigido, por linha. */
  fixes?: Record<string, string>;
  /** Respostas do Supplier aos Não, por linha e evidência. */
  replies?: Record<string, Record<string, string>>;
  /** Só estas linhas (a tela do produto envia só a dela). */
  only?: readonly string[] | null;
  /** "Enviar assim mesmo": com dados fora dos 5%, com o alerta à Wellmix. */
  anyway?: boolean;
}

/**
 * Envia para a Wellmix as linhas completas (rascunho ou em restrição). Com
 * dado fora dos 5% (ou a IA lendo outro valor na foto), só com "Enviar
 * assim mesmo". Na foto comercial recusada, a resposta do Supplier é
 * obrigatória (não há o que trocar).
 */
export async function submitInspectionSheet(
  user: User,
  orderId: string,
  /** Compatível: as correções da qualidade (antigo segundo argumento). */
  fixesOrOptions: Record<string, string> | SubmitOptions = {},
  only: readonly string[] | null = null,
): Promise<number> {
  const options: SubmitOptions =
    "fixes" in fixesOrOptions ||
    "replies" in fixesOrOptions ||
    "only" in fixesOrOptions ||
    "anyway" in fixesOrOptions
      ? (fixesOrOptions as SubmitOptions)
      : { fixes: fixesOrOptions as Record<string, string>, only };
  const view = await fillContext(user, orderId);
  const fixOf = (l: InspectionSheetLine) =>
    options.fixes?.[l.item.id]?.trim() ?? "";
  const replyOf = (l: InspectionSheetLine, key: string) =>
    options.replies?.[l.item.id]?.[key]?.trim() ?? "";
  const scope = options.only
    ? options.only.map((id) => lineOf(view, id))
    : view.lines;
  const open = scope.filter((l) => sheetEditable(l.row.status));
  const complete = open.filter((l) => l.row.complete);
  const needsReply = (l: InspectionSheetLine) =>
    l.row.rejectedEvidence.includes(COMMERCIAL_KEY) &&
    !replyOf(l, COMMERCIAL_KEY);
  const ready = complete.filter(
    (l) => (!l.needsFix || fixOf(l)) && !needsReply(l),
  );
  if (!ready.length)
    throw new InspectionSheetError(
      !open.length
        ? options.only
          ? "inspection_sheet_locked"
          : "inspection_sheet_nothing"
        : complete.some(needsReply)
          ? "inspection_sheet_reply_required"
          : complete.length
            ? "inspection_sheet_fix_required"
            : open.some((l) => l.row.weightIssue)
              ? "inspection_sheet_weights"
              : options.only
                ? "inspection_sheet_product_incomplete"
                : "inspection_sheet_incomplete",
    );
  const flagged = ready.filter(
    (l) => l.row.alerts.length || l.row.aiAlerts.length,
  );
  if (flagged.length && !options.anyway)
    throw new InspectionSheetError("inspection_sheet_out_of_range");
  const store = getStore();
  const now = new Date().toISOString();
  const taken = await codesOfOthers(ready);
  for (const line of ready) {
    if (line.needsFix) {
      const { respondSku } = await import("./production");
      await respondSku(user, line.inspection!.id, fixOf(line));
    }
    const sheet = await ensureSheet(view.order, line);
    // O Não respondido volta a esperar a decisão; o Sim fica.
    const review: Record<string, InspectionEvidenceReview> = {
      ...(sheet.review ?? {}),
    };
    for (const key of Object.keys(review).filter(
      (k) => review[k]?.ok === false,
    ))
      review[key] = {
        ok: null,
        note: null,
        byUserId: null,
        at: null,
        prevNote: review[key]?.note ?? null,
        reply: replyOf(line, key) || null,
      };
    // Código que já é de outro produto: a Wellmix decide.
    for (const field of INSPECTION_CODE_FIELDS) {
      const key = fieldEvidence(field);
      const conflict = taken.get(`${line.item.id}|${field}`) ?? null;
      if (review[key]?.conflict || conflict)
        review[key] = {
          ...(review[key] ?? {
            ok: null,
            note: null,
            byUserId: null,
            at: null,
          }),
          conflict,
        };
    }
    // O dado que bate com o do portal (e o EAN e o DUN válidos) chega à
    // Wellmix como Sim.
    for (const key of autoApprovedEvidence(line.row, review))
      review[key] = {
        ok: true,
        note: null,
        byUserId: null,
        at: now,
        auto: true,
      };
    const alerted = line.row.alerts.length || line.row.aiAlerts.length;
    // Inspeção do que falta: com tudo já aprovado e nada mudado, o produto
    // volta aprovado (a Wellmix só confere o que é novo).
    const allApproved =
      line.row.evidence.length > 0 &&
      line.row.evidence.every((k) => review[k]?.ok === true);
    await store.update("inspection_sheets", sheet.id, {
      status: allApproved ? "approved" : "submitted",
      ...(allApproved ? { reviewedAt: now } : {}),
      model: INSPECTION_MODEL,
      review,
      alerts: alerted
        ? {
            fields: line.row.alerts,
            ai: line.row.aiAlerts,
            at: now,
            byUserId: user.id,
          }
        : null,
      reviewNote: null,
      submittedByUserId: user.id,
      submittedAt: now,
    });
    const auto = line.row.evidence.filter((k) => review[k]?.auto).length;
    await recordStepEvent(
      user,
      view.order.id,
      {
        step: STEP,
        kind: "send",
        itemId: line.item.id,
        outcome: allApproved ? "approved" : null,
        yes: auto,
      },
      `Inspeção enviada para validação: ${line.item.name}`,
    );
  }
  await audit(
    user,
    "inspection_sheet.submit",
    "order",
    view.order.id,
    `Inspeção: ${ready.length} produto(s) enviado(s) para validação${flagged.length ? ` (${flagged.length} com alerta de valores fora dos 5%)` : ""}`,
  );
  await notifyWellmix({
    kind: "action",
    link: hrefOf(view.order.id),
    text: (t) => ({
      subject: t("inspectionSheet.notify.sent.subject", {
        n: String(view.order.number),
      }),
      body: flagged.length
        ? t("inspectionSheet.notify.sentAlert.body", {
            count: String(ready.length),
            alerts: String(flagged.length),
          })
        : t("inspectionSheet.notify.sent.body", {
            count: String(ready.length),
          }),
    }),
  });
  await syncGates(view.order, user);
  return ready.length;
}

/**
 * Os EAN e DUN informados que já estão no cadastro de outro produto: o código
 * dele, por linha e dado.
 */
async function codesOfOthers(
  lines: readonly InspectionSheetLine[],
): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  const store = getStore();
  for (const field of INSPECTION_CODE_FIELDS) {
    const column = field === "ean13" ? "ean" : field;
    const informed = lines
      .map((line) => ({
        line,
        code: String(line.row.cells[field].informed ?? ""),
      }))
      .filter((x) => x.code);
    if (!informed.length) continue;
    const others = await store.list("products", {
      filter: { [column]: [...new Set(informed.map((x) => x.code))] },
    });
    for (const { line, code } of informed) {
      const other = others.find(
        (p) => p[column] === code && !line.products.some((x) => x.id === p.id),
      );
      if (other)
        out.set(
          `${line.item.id}|${field}`,
          other.sku || other.sankhyaCode || other.name,
        );
    }
  }
  return out;
}

/** Decisão da Wellmix sobre uma evidência. */
export interface EvidenceDecision {
  ok: boolean;
  note: string | null;
}

/**
 * Wellmix (ou o GP) diz Sim ou Não a cada evidência de um produto enviado.
 * O Não exige o motivo. Todas Sim aprovam o produto; algum Não põe o
 * produto em restrição na hora e avisa o Supplier com o link que leva direto
 * ao que foi recusado (o que ficou sem decisão se decide no reenvio). Só Sim,
 * faltando alguma: fica gravado.
 */
export async function reviewInspectionEvidence(
  user: User,
  orderId: string,
  itemId: string,
  decisions: Record<string, EvidenceDecision>,
  options: { useInformed?: boolean } = {},
): Promise<"approved" | "rejected" | "submitted"> {
  const view = await inspectionSheetView(user, orderId);
  if (!view || !view.canReview) throw new ForbiddenError();
  const line = lineOf(view, itemId);
  if (line.row.status !== "submitted" || !line.sheet)
    throw new InspectionSheetError("inspection_sheet_not_submitted");
  const now = new Date().toISOString();
  const review: Record<string, InspectionEvidenceReview> = {
    ...line.row.reviews,
  };
  let given = 0;
  for (const [key, d] of Object.entries(decisions)) {
    if (!line.row.evidence.includes(key)) continue;
    const note = d.note?.trim() || null;
    if (!d.ok && !note)
      throw new InspectionSheetError("inspection_sheet_note_required");
    // O Sim automático que a Wellmix não mudou continua automático.
    if (d.ok && review[key]?.ok === true && review[key].auto) continue;
    review[key] = {
      ...(review[key] ?? {}),
      auto: null,
      ok: d.ok,
      note: d.ok ? null : note,
      byUserId: user.id,
      at: now,
    };
    given++;
  }
  if (!given) throw new InspectionSheetError("inspection_sheet_no_decision");
  const outcome = reviewOutcome(line.row.evidence, review);
  await applyOutcome(user, view, line, review, outcome, options);
  return outcome;
}

async function applyOutcome(
  user: User,
  view: InspectionSheetView,
  line: InspectionSheetLine,
  review: Record<string, InspectionEvidenceReview>,
  outcome: "approved" | "rejected" | "submitted",
  options: { useInformed?: boolean },
) {
  const store = getStore();
  const now = new Date().toISOString();
  const rejected = line.row.evidence.filter((k) => review[k]?.ok === false);
  // Sem as peças na caixa master e o CBM, o produto não passa da inspeção
  // (dono, 22/12/2026): o booking conta os containers por eles.
  if (
    outcome === "approved" &&
    !(["masterQty", "cbmPerCarton"] as const).every(
      (f) => Number(line.row.cells[f].value) > 0,
    )
  )
    throw new InspectionSheetError("inspection_sheet_missing_packing");
  if (outcome === "approved") await approveSkus(user, view, line);
  await store.update("inspection_sheets", line.sheet!.id, {
    review,
    ...(outcome === "submitted"
      ? {}
      : {
          status: outcome,
          reviewNote:
            outcome === "rejected"
              ? rejected
                  .map((k) => review[k]?.note)
                  .filter(Boolean)
                  .join(" · ")
                  .slice(0, 1000)
              : null,
          reviewedByUserId: user.id,
          reviewedAt: now,
        }),
  });
  // A rodada no histórico, com quantos Sim e quantos Não foram dados agora.
  const given = line.row.evidence.filter((k) => {
    const before = line.row.reviews[k];
    return (
      typeof review[k]?.ok === "boolean" &&
      (before?.ok !== review[k].ok || before?.at !== review[k].at)
    );
  });
  await recordStepEvent(
    user,
    view.order.id,
    {
      step: STEP,
      kind: "review",
      itemId: line.item.id,
      outcome,
      yes: given.filter((k) => review[k].ok).length,
      no: given.filter((k) => !review[k].ok).length,
      refused: given
        .filter((k) => !review[k].ok)
        .map((key) => ({ key, note: review[key].note })),
    },
    `Inspeção validada: ${line.item.name}`,
  );
  if (outcome === "approved")
    for (const product of line.products)
      await copyToProduct(
        user,
        view.order,
        line,
        product,
        !!options.useInformed,
        line.products.length <= 1,
      );
  // A última validação da inspeção pode fechar uma Solicitação de Container.
  if (outcome === "approved")
    (await import("./freight-closing")).sweepFreightClosingLater();
  if (outcome === "submitted") return;
  await audit(
    user,
    `inspection_sheet.${outcome === "approved" ? "approve" : "return"}`,
    "order",
    view.order.id,
    outcome === "approved"
      ? `Inspeção aprovada: ${line.item.name}`
      : `Inspeção em restrição: ${line.item.name} (${rejected.length} evidência(s) recusada(s))`,
  );
  if (outcome === "rejected") {
    const note = rejected
      .map((k) => review[k]?.note)
      .filter(Boolean)
      .join(" · ");
    await notify(
      { role: "supplier", partyId: view.order.supplierId },
      {
        kind: "action",
        link: inspectionEvidenceHref(view.order.id, line.item.id, rejected[0]),
        text: (t) => ({
          subject: t("inspectionSheet.notify.returned.subject", {
            n: String(view.order.number),
          }),
          body: t("inspectionSheet.notify.returned.body", { note }),
        }),
      },
    );
  }
  await syncGates(view.order, user);
}

/** Aprovar o produto aprova o SKU de cada variação (uma decisão só). */
async function approveSkus(
  user: User,
  view: InspectionSheetView,
  line: InspectionSheetLine,
) {
  if (!view.gated) return;
  const production = await import("./production");
  const latest = production.latestByItem(
    await production.inspectionsOf(view.order.id),
  );
  for (const item of line.items)
    if (latest.get(item.id)?.result !== "approved")
      await production.inspectSku(
        user,
        view.order.id,
        { orderItemId: item.id, result: "approved", note: null },
        { viaSheet: true, asGp: view.gp },
      );
}

/**
 * Compatível com a validação da linha inteira: "approved" diz Sim a tudo o
 * que espera decisão (também o "Aprovar todos"); "rejected" põe o produto
 * em restrição com o motivo, sem recusar uma evidência (o Supplier refaz o
 * que for preciso).
 */
export async function reviewInspectionSheet(
  user: User,
  orderId: string,
  itemIds: string[],
  decision: "approved" | "rejected",
  note: string | null,
  options: { useInformed?: boolean; useMeasured?: boolean } = {},
): Promise<number> {
  const view = await inspectionSheetView(user, orderId);
  if (!view || !view.canReview) throw new ForbiddenError();
  if (decision === "rejected" && !note?.trim())
    throw new InspectionSheetError("inspection_sheet_note_required");
  const lines = [...new Set(itemIds.map((id) => lineOf(view, id)))].filter(
    (l) => l.row.status === "submitted" && l.sheet,
  );
  if (!lines.length)
    throw new InspectionSheetError("inspection_sheet_not_submitted");
  const now = new Date().toISOString();
  for (const line of lines) {
    if (decision === "rejected") {
      await getStore().update("inspection_sheets", line.sheet!.id, {
        status: "rejected",
        reviewNote: note!.trim(),
        reviewedByUserId: user.id,
        reviewedAt: now,
      });
      await recordStepEvent(
        user,
        view.order.id,
        {
          step: STEP,
          kind: "fail",
          itemId: line.item.id,
          no: 1,
          note: note!.trim(),
        },
        `Inspeção em restrição: ${line.item.name}`,
      );
      await notify(
        { role: "supplier", partyId: view.order.supplierId },
        {
          kind: "action",
          link: inspectionEvidenceHref(view.order.id, line.item.id),
          text: (t) => ({
            subject: t("inspectionSheet.notify.returned.subject", {
              n: String(view.order.number),
            }),
            body: t("inspectionSheet.notify.returned.body", {
              note: note!.trim(),
            }),
          }),
        },
      );
      continue;
    }
    const review: Record<string, InspectionEvidenceReview> = {
      ...line.row.reviews,
    };
    for (const key of line.row.evidence)
      if (typeof review[key]?.ok !== "boolean")
        review[key] = {
          ...(review[key] ?? {}),
          ok: true,
          note: null,
          byUserId: user.id,
          at: now,
        };
    await applyOutcome(
      user,
      view,
      line,
      review,
      reviewOutcome(line.row.evidence, review),
      { useInformed: options.useInformed ?? options.useMeasured },
    );
  }
  if (decision === "rejected") {
    await audit(
      user,
      "inspection_sheet.return",
      "order",
      view.order.id,
      `Inspeção em restrição: ${lines.map((l) => l.item.name).join(", ")} (${note!.trim()})`,
    );
    await syncGates(view.order, user);
  }
  return lines.length;
}

/**
 * Produto aprovado: o cadastro ganha o que o Supplier informou e ele não
 * tinha (dono, 20/12/2026, resposta 7); com `useInformed`, também o que ele
 * informou diferente. Vai também ao Sankhya.
 */
async function copyToProduct(
  user: User,
  order: Order,
  line: InspectionSheetLine,
  product: Product,
  useInformed: boolean,
  single: boolean,
) {
  const patch = productPatchOf(line.row, product, useInformed, single);
  const keys = Object.keys(patch) as Array<keyof Product>;
  if (!keys.length) return;
  const before = Object.fromEntries(keys.map((k) => [k, product[k]]));
  await getStore().update("products", product.id, patch);
  await audit(
    user,
    "inspection_sheet.product_update",
    "product",
    product.id,
    `Cadastro atualizado pela inspeção do pedido #${order.number}: ${keys.join(", ")}`,
    before,
    patch,
  );
  const { refreshGatesForProduct } = await import("./purchase-gates");
  await refreshGatesForProduct(product.id, user);
  const { syncSoon, syncProductCartons } =
    await import("@/lib/integrations/sankhya-sync");
  await syncSoon(user, "product", product.id);
  const boxSized = !!(
    patch.boxHeightCm ||
    patch.boxWidthCm ||
    patch.boxLengthCm
  );
  const innerSized = !!(
    patch.innerBoxHeightCm ||
    patch.innerBoxWidthCm ||
    patch.innerBoxLengthCm
  );
  await syncProductCartons(user, product.id, {
    CX:
      patch.masterBoxQty ?? (boxSized ? (product.masterBoxQty ?? null) : null),
    IN:
      patch.innerBoxQty ?? (innerSized ? (product.innerBoxQty ?? null) : null),
  });
}

/**
 * Wellmix reprova o produto na qualidade (dono, 20/12/2026, resposta 8:
 * continua): é a reprovação do SKU de docs/PRODUCTION.md (conta a tentativa;
 * o ETD não muda), contada uma vez pelo produto, e a linha
 * volta ao Supplier, que corrige, diz o que corrigiu e reenvia.
 */
export async function rejectInspectionProduct(
  user: User,
  orderId: string,
  itemId: string,
  note: string | null,
): Promise<void> {
  const view = await inspectionSheetView(user, orderId);
  if (!view || !view.canReview) throw new ForbiddenError();
  const reason = note?.trim();
  if (!reason) throw new InspectionSheetError("inspection_sheet_note_required");
  const line = lineOf(view, itemId);
  if (line.row.status !== "submitted" || !line.sheet)
    throw new InspectionSheetError("inspection_sheet_not_submitted");
  const { inspectSku } = await import("./production");
  await inspectSku(
    user,
    orderId,
    { orderItemId: line.item.id, result: "rejected", note: reason },
    { asGp: view.gp },
  );
  await getStore().update("inspection_sheets", line.sheet.id, {
    status: "rejected",
    reviewNote: reason,
    reviewedByUserId: user.id,
    reviewedAt: new Date().toISOString(),
  });
  await recordStepEvent(
    user,
    view.order.id,
    {
      step: STEP,
      kind: "fail",
      itemId: line.item.id,
      no: 1,
      note: reason,
    },
    `Produto reprovado na qualidade: ${line.item.name}`,
  );
  await syncGates(view.order, user);
}

/** Vídeo da produção e declaração de conformidade: o vídeo do produto os substitui. */
const RETIRED_BY_VIDEO = [PRODUCTION_VIDEO_KEY, SUPPLIER_CONFORMITY_KEY];

/**
 * Pedido aberto antes do relatório (dono, 30/11/2026) ganha os dois itens
 * dele; e, desde 20/12/2026 (resposta 4), o vídeo da produção e a
 * declaração de conformidade pendentes deixam de ser obrigatórios (o vídeo
 * do produto na inspeção os substitui). O que já foi enviado fica. Nunca
 * derruba a tela.
 */
export async function adoptInspectionSheet(order: Order): Promise<boolean> {
  try {
    if (!isOrderOpen(order.status) || isRoundsParent(order)) return false;
    const store = getStore();
    const requirements = await store.list("requirements", {
      filter: { orderId: order.id },
    });
    let changed = false;
    for (const r of requirements)
      if (
        RETIRED_BY_VIDEO.includes(r.key) &&
        r.status !== "done" &&
        r.required !== false
      ) {
        await store.update("requirements", r.id, {
          required: false,
          note: "Substituído pelo vídeo do produto na inspeção",
        });
        changed = true;
      }
    const hasSheet = requirements.some(
      (r) => r.key === INSPECTION_SHEET_SENT_KEY,
    );
    const inspection = requirements.filter(
      (r) => r.milestoneKey === "inspection",
    );
    const [milestone] =
      hasSheet || !inspection.length
        ? []
        : await store.list("order_milestones", {
            filter: { orderId: order.id, key: "inspection" },
            limit: 1,
          });
    if (!hasSheet && inspection.length && milestone?.status !== "done") {
      const { INSPECTION_SHEET_REQUIREMENTS } =
        await import("@/lib/workflow/templates");
      const { requirementFlowFields } = await import("@/lib/milestones");
      for (const template of INSPECTION_SHEET_REQUIREMENTS)
        await store.create("requirements", {
          orderId: order.id,
          stageId: null,
          key: template.key,
          label: template.label,
          type: template.type,
          required: true,
          role: template.role,
          status: "pending",
          value: null,
          documentId: null,
          submittedByUserId: null,
          submittedAt: null,
          note: null,
          held: order.held === true ? true : null,
          ...requirementFlowFields("INSPECTION", template.key),
        });
      for (const r of inspection)
        if (
          RETIRED_INSPECTION_KEYS.includes(r.key) &&
          r.status !== "done" &&
          r.required !== false
        )
          await store.update("requirements", r.id, {
            required: false,
            note: "Substituído pelo relatório de inspeção por produto",
          });
      changed = true;
    }
    if (changed) {
      const { syncMilestones } = await import("./order-milestones");
      await syncMilestones(order.id);
    }
    return changed;
  } catch (error) {
    console.error("adoptInspectionSheet", order.id, error);
    return false;
  }
}

export interface InspectionSheetTask {
  order: Order;
  kind: "fill" | "redo" | "review";
  count: number;
}

/**
 * Pendências do relatório: o Supplier preenche (ou corrige a restrição) e a
 * Wellmix valida o que foi enviado.
 */
export async function inspectionSheetTasks(
  user: User,
): Promise<InspectionSheetTask[]> {
  const store = getStore();
  const wellmix = isWellmix(user);
  if (!wellmix && (user.role !== "supplier" || !user.partyId)) return [];
  const out: InspectionSheetTask[] = [];
  if (wellmix) {
    const sent = (
      await store.list("inspection_sheets", { filter: { status: "submitted" } })
    ).filter((s) => sheetStatusOf(s) === "submitted");
    const count = new Map<string, number>();
    for (const s of sent) count.set(s.orderId, (count.get(s.orderId) ?? 0) + 1);
    const orders = count.size
      ? await store.list("orders", { filter: { id: [...count.keys()] } })
      : [];
    // Amostra com a Inspeção já encerrada pela da entrega: nada a validar.
    const released = orders.filter((o) => o.sampleReleasedAt).map((o) => o.id);
    const closed = new Set(
      released.length
        ? (
            await store.list("order_milestones", {
              filter: { orderId: released, key: "inspection", status: "done" },
            })
          ).map((m) => m.orderId)
        : [],
    );
    for (const order of orders)
      if (
        isOrderOpen(order.status) &&
        order.held !== true &&
        !isRoundsParent(order) &&
        !closed.has(order.id)
      )
        out.push({ order, kind: "review", count: count.get(order.id)! });
    return out;
  }
  const active = await store.list("order_milestones", {
    filter: { key: "inspection", status: "active" },
  });
  if (!active.length) return [];
  const orders = (
    await store.list("orders", {
      filter: {
        id: active.map((m) => m.orderId),
        supplierId: partyFilter(user),
      },
    })
  ).filter((o) => isOrderOpen(o.status) && !isRoundsParent(o));
  if (!orders.length) return [];
  const ids = orders.map((o) => o.id);
  const [gates, items, sheets] = await Promise.all([
    store.list("requirements", {
      filter: { orderId: ids, key: INSPECTION_SHEET_SENT_KEY },
    }),
    store.list("order_items", { filter: { orderId: ids } }),
    store.list("inspection_sheets", { filter: { orderId: ids } }),
  ]);
  for (const order of orders) {
    if (!gates.some((g) => g.orderId === order.id)) continue;
    const groups = groupsOf(
      items
        .filter((i) => i.orderId === order.id)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
      await requestsOf(order),
    );
    const progress = sheetProgress(
      groups.map((g) =>
        sheetStatusOf(sheets.find((s) => s.orderItemId === g[0].id) ?? null),
      ),
    );
    if (progress.rejected)
      out.push({ order, kind: "redo", count: progress.rejected });
    else if (progress.draft)
      out.push({ order, kind: "fill", count: progress.draft });
  }
  return out;
}
