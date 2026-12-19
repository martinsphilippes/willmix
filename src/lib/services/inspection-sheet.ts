import { ownsParty, partyFilter } from "@/lib/auth/profile-view";
import "server-only";

import { canSeeOrderPurchasePrice } from "@/lib/auth/function-access";
import { ForbiddenError, isWellmix } from "@/lib/auth/permissions";
import {
  getStore,
  type Document,
  type InspectionSheet,
  type Order,
  type OrderItem,
  type Product,
  type SkuInspection,
  type User,
} from "@/lib/db";
import {
  INSPECTION_FIELDS,
  INSPECTION_FIELD_RULES,
  INSPECTION_PHOTO_SLOTS,
  INSPECTION_SLOT_MAX,
  isInspectionPhotoSlot,
  parseSheetValue,
  productPatchOf,
  sameSheetValue,
  sheetEditable,
  sheetProgress,
  sheetRow,
  type InspectionField,
  type SheetProgress,
  type SheetRow,
} from "@/lib/inspection-sheet";
import { isOrderOpen } from "@/lib/order-status";
import {
  INSPECTION_SHEET_APPROVED_KEY,
  INSPECTION_SHEET_SENT_KEY,
  RETIRED_INSPECTION_KEYS,
  SUPPLIER_CONFORMITY_KEY,
} from "@/lib/purchase-lanes";
import { audit } from "./audit";
import { notify, notifyWellmix } from "./notifications";

/*
 * Relatório de inspeção por produto do pedido (planilha FOR-CI-0001_02;
 * docs/INSPECTION_SHEET.md). Dono, 29/11/2026:
 *
 * 1. Fornecedor: envia cada foto da planilha (as colunas de foto divididas
 *    em grupos) e informa o que o portal ainda não tem de cada produto.
 * 2. Wellmix e fornecedor veem a mesma tabela da planilha, uma linha por
 *    produto do pedido.
 * 3. Wellmix: valida linha a linha (aprova ou devolve com o motivo). Com
 *    todas aprovadas, o item do passo Inspeção conclui sozinho.
 *
 * Respostas do dono (29/11/2026, docs/INSPECTION_SHEET.md, seção 5):
 * - validar a linha copia para o cadastro do produto o que o fornecedor
 *   informou e o cadastro não tinha;
 * - validar a linha é também aprovar o SKU (uma decisão só), depois da
 *   declaração de conformidade;
 * - no dado que o portal tem, o fornecedor informa o "medido" quando é
 *   diferente; a Wellmix vê a diferença e decide se o medido vai para o
 *   cadastro.
 */

export class InspectionSheetError extends Error {}

const isOrderSupplier = (user: User, order: Order) =>
  user.role === "supplier" &&
  !!user.partyId &&
  ownsParty(user, order.supplierId);

/** Quem vê a tela: a Wellmix e o fornecedor do pedido (o cliente nunca). */
export const canViewInspectionSheet = (user: User, order: Order) =>
  isWellmix(user) || isOrderSupplier(user, order);

const hrefOf = (orderId: string) =>
  `/app/flow/production/inspection/${orderId}#inspection-sheet`;

async function sheetsOf(orderId: string): Promise<InspectionSheet[]> {
  return getStore().list("inspection_sheets", { filter: { orderId } });
}

async function itemsOf(orderId: string): Promise<OrderItem[]> {
  return (await getStore().list("order_items", { filter: { orderId } })).sort(
    (a, b) => a.createdAt.localeCompare(b.createdAt),
  );
}

export interface InspectionSheetLine {
  item: OrderItem;
  product: Product | null;
  sheet: InspectionSheet | null;
  row: SheetRow;
  /** Documentos das fotos de cada grupo (só os que ainda existem). */
  photos: Record<string, Document[]>;
  /** Última decisão de qualidade do produto (aprovado ou reprovado). */
  inspection: SkuInspection | null;
  /**
   * Produto reprovado sem a correção informada: o fornecedor diz o que
   * corrigiu ao reenviar a linha.
   */
  needsFix: boolean;
  /** Foto do produto, a primeira coluna (dono, 05/12/2026). */
  photoId?: string | null;
}

export interface InspectionSheetView {
  order: Order;
  lines: InspectionSheetLine[];
  progress: SheetProgress;
  /** Preenche e envia: o fornecedor do pedido (a Wellmix pode agir por ele). */
  canFill: boolean;
  /** Valida: a Wellmix e, no pedido de um book do GP, o GP. */
  canReview: boolean;
  /** Quem vê é o GP do book de onde o pedido saiu (docs/GP_BOOK.md). */
  gp: boolean;
  /** Moeda e preço: só quem vê o preço de compra deste pedido. */
  showPrice: boolean;
  /** O pedido tem os itens do relatório no passo Inspeção. */
  gated: boolean;
  /**
   * A Inspeção foi concluída fora do relatório (o Sankhya pôs o pedido num
   * marco adiante): o relatório não é exigido e não aceita mais envio.
   */
  doneOutside: boolean;
  /**
   * Validar a linha aprova o SKU, e isso espera a declaração de conformidade
   * do fornecedor (docs/PRODUCTION.md).
   */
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
  if (!order) return null;
  // O GP do book de onde o pedido saiu (dono, 18/12/2026; docs/GP_BOOK.md):
  // vê o relatório e valida as linhas, como a Wellmix; nunca preenche.
  const gp =
    !canViewInspectionSheet(user, order) &&
    (await (await import("./gp-book")).userIsGpOfOrder(user, order));
  if (!canViewInspectionSheet(user, order) && !gp) return null;
  await adoptInspectionSheet(order);
  const [items, sheets, inspections, gates] = await Promise.all([
    itemsOf(order.id),
    sheetsOf(order.id),
    store
      .list("sku_inspections", { filter: { orderId: order.id } })
      .catch(() => [] as SkuInspection[]),
    store.list("requirements", {
      filter: {
        orderId: order.id,
        key: [
          INSPECTION_SHEET_SENT_KEY,
          INSPECTION_SHEET_APPROVED_KEY,
          SUPPLIER_CONFORMITY_KEY,
        ],
      },
    }),
  ]);
  const gated = gates.some((g) => g.key === INSPECTION_SHEET_SENT_KEY);
  const conformity = gates.find((g) => g.key === SUPPLIER_CONFORMITY_KEY);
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
  // A foto da linha pela regra das tabelas dos passos (dono, 19/12/2026): a
  // do cadastro é interna e chegava quebrada para o fornecedor; ele vê a
  // arte da variação ou a foto do item do book da solicitação dele.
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
  const lines = items.map((item): InspectionSheetLine => {
    const product = products.find((p) => p.id === item.productId) ?? null;
    const sheet = sheets.find((s) => s.orderItemId === item.id) ?? null;
    const photos: Record<string, Document[]> = {};
    for (const slot of INSPECTION_PHOTO_SLOTS)
      photos[slot.key] = (sheet?.photos?.[slot.key] ?? [])
        .map((id) => docById.get(id))
        .filter((d): d is Document => !!d);
    const inspection =
      inspections
        .filter((r) => r.orderItemId === item.id)
        .sort((a, b) => b.round - a.round)[0] ?? null;
    return {
      item,
      product,
      sheet,
      row: sheetRow({ order, item, product, sheet }),
      photos,
      inspection,
      needsFix:
        inspection?.result === "rejected" && !inspection.supplierRespondedAt,
      photoId: photoOf(item.productId),
    };
  });
  const progress = sheetProgress(lines.map((l) => l.row.status));
  // Inspeção dada como concluída sem o relatório: o Sankhya pôs o pedido num
  // marco que já a superou (dono, 30/11/2026; a carga conclui os itens). O
  // relatório não é exigido e fica só para consulta.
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
    canFill: live && !gp,
    canReview: live && (isWellmix(user) || gp),
    showPrice: !gp && canSeeOrderPurchasePrice(user, order),
    gp,
    gated,
    awaitingConformity: gated && !!conformity && conformity.status !== "done",
  };
}

/** Situação do relatório do pedido (o que os itens automáticos conferem). */
export async function inspectionSheetProgress(
  orderId: string,
): Promise<SheetProgress> {
  const [items, sheets] = await Promise.all([
    itemsOf(orderId),
    sheetsOf(orderId).catch(() => [] as InspectionSheet[]),
  ]);
  return sheetProgress(
    items.map(
      (i) => sheets.find((s) => s.orderItemId === i.id)?.status ?? "draft",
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
  const line = view.lines.find((l) => l.item.id === itemId);
  if (!line) throw new InspectionSheetError("item_not_found");
  return line;
}

async function ensureSheet(
  order: Order,
  line: InspectionSheetLine,
): Promise<InspectionSheet> {
  if (line.sheet) return line.sheet;
  return getStore().create("inspection_sheets", {
    orderId: order.id,
    orderItemId: line.item.id,
    status: "draft",
    photos: {},
    values: {},
    measured: {},
    reviewNote: null,
    submittedByUserId: null,
    submittedAt: null,
    reviewedByUserId: null,
    reviewedAt: null,
  });
}

/** Linha enviada ou aprovada não muda (a Wellmix devolve para corrigir). */
function assertEditable(line: InspectionSheetLine) {
  if (!sheetEditable(line.row.status))
    throw new InspectionSheetError("inspection_sheet_locked");
}

/**
 * Grava o que o fornecedor digitou: só as colunas que o portal não tem, e só
 * nas linhas em rascunho ou devolvidas. Vazio apaga o valor.
 */
export async function saveInspectionValues(
  user: User,
  orderId: string,
  entries: Array<{
    itemId: string;
    values: Record<string, string>;
    /** "Medido" das colunas que o portal já tem. */
    measured?: Record<string, string>;
  }>,
): Promise<void> {
  const view = await fillContext(user, orderId);
  const store = getStore();
  for (const entry of entries) {
    const line = lineOf(view, entry.itemId);
    if (!sheetEditable(line.row.status)) continue;
    const next: Record<string, number | string> = {
      ...(line.sheet?.values ?? {}),
    };
    let changed = false;
    for (const key of INSPECTION_FIELDS) {
      if (!(key in entry.values)) continue;
      // Coluna que o portal já tem (ou que é conta): ignora o que vier.
      if (
        INSPECTION_FIELD_RULES[key].source !== "fill" ||
        !line.row.cells[key].fillable
      )
        continue;
      // Moeda e preço: só quem vê o preço de compra do pedido.
      if ((key === "currency" || key === "price") && !view.showPrice) continue;
      const value = parseSheetValue(key as InspectionField, entry.values[key]);
      if (value === null) {
        if (key in next) {
          delete next[key];
          changed = true;
        }
      } else if (next[key] !== value) {
        next[key] = value;
        changed = true;
      }
    }
    // Medido: só nas colunas que o portal tem; igual ao portal não grava.
    const measured: Record<string, number | string> = {
      ...(line.sheet?.measured ?? {}),
    };
    for (const key of INSPECTION_FIELDS) {
      if (!entry.measured || !(key in entry.measured)) continue;
      const cell = line.row.cells[key];
      if (!cell.contestable) continue;
      const value = parseSheetValue(key, entry.measured[key]);
      if (value === null || sameSheetValue(value, cell.value)) {
        if (key in measured) {
          delete measured[key];
          changed = true;
        }
      } else if (measured[key] !== value) {
        measured[key] = value;
        changed = true;
      }
    }
    if (!changed) continue;
    const sheet = await ensureSheet(view.order, line);
    await store.update("inspection_sheets", sheet.id, {
      values: next,
      measured,
    });
  }
}

/** Fotos de um grupo de um produto (acrescenta às que já estão). */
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
  assertEditable(line);
  const sheet = await ensureSheet(view.order, line);
  const current = sheet.photos?.[slot] ?? [];
  if (current.length + documentIds.length > INSPECTION_SLOT_MAX)
    throw new InspectionSheetError("inspection_sheet_slot_full");
  await getStore().update("inspection_sheets", sheet.id, {
    photos: { ...(sheet.photos ?? {}), [slot]: [...current, ...documentIds] },
  });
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
  assertEditable(line);
  if ((line.sheet?.photos?.[slot]?.length ?? 0) + count > INSPECTION_SLOT_MAX)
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
  assertEditable(line);
  const sheet = line.sheet;
  if (!sheet?.photos?.[slot]?.includes(documentId))
    throw new InspectionSheetError("not_found");
  await getStore().update("inspection_sheets", sheet.id, {
    photos: {
      ...sheet.photos,
      [slot]: sheet.photos[slot].filter((id) => id !== documentId),
    },
  });
}

/** Confere os dois itens do passo Inspeção (enviado e validado). */
async function syncGates(order: Order, user: User) {
  const store = getStore();
  const progress = await inspectionSheetProgress(order.id);
  // Linha devolvida (ou produto novo no pedido): a parte do fornecedor
  // volta a pendente, e a validação com ela.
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
  // Duas passadas: "validado" só libera com "enviado" já concluído.
  await refreshPurchaseGates(order.id, user);
  await refreshPurchaseGates(order.id, user);
}

/**
 * Envia para a Wellmix as linhas completas (rascunho ou devolvidas). Linha
 * incompleta fica como está; sem nenhuma completa, recusa.
 */
export async function submitInspectionSheet(
  user: User,
  orderId: string,
  /** Produto reprovado: o que o fornecedor corrigiu, por item do pedido. */
  fixes: Record<string, string> = {},
  /**
   * Só estes produtos (a tela do produto no passo envia só o dela; dono,
   * 19/12/2026); nulo = todas as linhas completas do pedido.
   */
  only: readonly string[] | null = null,
): Promise<number> {
  const view = await fillContext(user, orderId);
  const fixOf = (l: InspectionSheetLine) => fixes[l.item.id]?.trim() ?? "";
  const scope = only ? only.map((id) => lineOf(view, id)) : view.lines;
  const complete = scope.filter(
    (l) => sheetEditable(l.row.status) && l.row.complete,
  );
  // Produto reprovado só volta com o que foi corrigido.
  const ready = complete.filter((l) => !l.needsFix || fixOf(l));
  if (!ready.length) {
    const open = scope.filter((l) => sheetEditable(l.row.status));
    throw new InspectionSheetError(
      !open.length
        ? only
          ? "inspection_sheet_locked"
          : "inspection_sheet_nothing"
        : complete.length
          ? "inspection_sheet_fix_required"
          : open.some((l) => l.row.weightIssue)
            ? "inspection_sheet_weights"
            : only
              ? "inspection_sheet_product_incomplete"
              : "inspection_sheet_incomplete",
    );
  }
  const store = getStore();
  const now = new Date().toISOString();
  for (const line of ready) {
    if (line.needsFix) {
      const { respondSku } = await import("./production");
      await respondSku(user, line.inspection!.id, fixOf(line));
    }
    const sheet = await ensureSheet(view.order, line);
    await store.update("inspection_sheets", sheet.id, {
      status: "submitted",
      reviewNote: null,
      submittedByUserId: user.id,
      submittedAt: now,
    });
  }
  await audit(
    user,
    "inspection_sheet.submit",
    "order",
    view.order.id,
    `Relatório de inspeção: ${ready.length} produto(s) enviado(s) para validação`,
  );
  await notifyWellmix({
    kind: "action",
    link: hrefOf(view.order.id),
    text: (t) => ({
      subject: t("inspectionSheet.notify.sent.subject", {
        n: String(view.order.number),
      }),
      body: t("inspectionSheet.notify.sent.body", {
        count: String(ready.length),
      }),
    }),
  });
  await syncGates(view.order, user);
  return ready.length;
}

/**
 * Wellmix valida linhas enviadas: aprova, ou devolve com o que corrigir (o
 * fornecedor é avisado e a linha volta a aceitar fotos e dados).
 */
export async function reviewInspectionSheet(
  user: User,
  orderId: string,
  itemIds: string[],
  decision: "approved" | "rejected",
  note: string | null,
  options: { useMeasured?: boolean } = {},
): Promise<number> {
  const view = await inspectionSheetView(user, orderId);
  if (!view) throw new ForbiddenError();
  if (!view.canReview) throw new ForbiddenError();
  if (decision === "rejected" && !note?.trim())
    throw new InspectionSheetError("inspection_sheet_note_required");
  const lines = itemIds
    .map((id) => lineOf(view, id))
    .filter((l) => l.row.status === "submitted" && l.sheet);
  if (!lines.length)
    throw new InspectionSheetError("inspection_sheet_not_submitted");
  const store = getStore();
  const now = new Date().toISOString();
  // Uma decisão só (dono, 29/11/2026): validar a linha aprova o SKU. As
  // regras da aprovação valem (declaração de conformidade, tentativas, a
  // correção do reprovado); a recusa dela não valida a linha.
  const production =
    decision === "approved" && view.gated ? await import("./production") : null;
  const latest = production
    ? production.latestByItem(await production.inspectionsOf(view.order.id))
    : null;
  for (const line of lines) {
    if (production && latest?.get(line.item.id)?.result !== "approved")
      await production.inspectSku(
        user,
        view.order.id,
        { orderItemId: line.item.id, result: "approved", note: null },
        { viaSheet: true, asGp: view.gp },
      );
    await store.update("inspection_sheets", line.sheet!.id, {
      status: decision,
      reviewNote: decision === "rejected" ? note!.trim() : null,
      reviewedByUserId: user.id,
      reviewedAt: now,
    });
    if (decision === "approved")
      await copyToProduct(user, view.order, line, !!options.useMeasured);
  }
  const names = lines.map((l) => l.item.name).join(", ");
  await audit(
    user,
    `inspection_sheet.${decision === "approved" ? "approve" : "return"}`,
    "order",
    view.order.id,
    decision === "approved"
      ? `Relatório de inspeção validado: ${names}`
      : `Relatório de inspeção devolvido: ${names} (${note!.trim()})`,
  );
  if (decision === "rejected")
    await notify(
      { role: "supplier", partyId: view.order.supplierId },
      {
        kind: "action",
        link: hrefOf(view.order.id),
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
  await syncGates(view.order, user);
  return lines.length;
}

/**
 * Linha validada: o cadastro do produto ganha o que o fornecedor informou e
 * ele não tinha (dono, 29/11/2026); com `useMeasured`, também o que o
 * fornecedor mediu diferente. Nunca moeda, preço ou dado do pedido.
 */
async function copyToProduct(
  user: User,
  order: Order,
  line: InspectionSheetLine,
  useMeasured: boolean,
) {
  if (!line.product) return;
  const patch = productPatchOf(line.row, line.product, useMeasured);
  const keys = Object.keys(patch) as Array<keyof Product>;
  if (!keys.length) return;
  const before = Object.fromEntries(keys.map((k) => [k, line.product![k]]));
  await getStore().update("products", line.product.id, patch);
  await audit(
    user,
    "inspection_sheet.product_update",
    "product",
    line.product.id,
    `Cadastro atualizado pelo relatório de inspeção do pedido #${order.number}: ${keys.join(", ")}`,
    before,
    patch,
  );
  const { refreshGatesForProduct } = await import("./purchase-gates");
  await refreshGatesForProduct(line.product.id, user);
  // A cópia vai também ao Sankhya (dono, 29/11/2026): o produto pelos campos
  // que a sincronização já leva (EAN, pesos e medidas da peça) e as peças
  // por caixa pelos volumes alternativos. Só com a execução ligada; nunca
  // derruba a validação (o erro fica no registro da sincronização).
  const { syncSoon, syncProductCartons } =
    await import("@/lib/integrations/sankhya-sync");
  await syncSoon(user, "product", line.product.id);
  // As medidas da master (dono, 11/12/2026: só o relatório as tem) levam a
  // caixa ao Sankhya também quando as peças por caixa não mudaram.
  const boxSized = !!(
    patch.boxHeightCm ||
    patch.boxWidthCm ||
    patch.boxLengthCm
  );
  // Também as da inner (dono, 15/12/2026).
  const innerSized = !!(
    patch.innerBoxHeightCm ||
    patch.innerBoxWidthCm ||
    patch.innerBoxLengthCm
  );
  await syncProductCartons(user, line.product.id, {
    CX:
      patch.masterBoxQty ??
      (boxSized ? (line.product.masterBoxQty ?? null) : null),
    IN:
      patch.innerBoxQty ??
      (innerSized ? (line.product.innerBoxQty ?? null) : null),
  });
}

/**
 * Wellmix reprova o produto na qualidade (dono, 30/11/2026: as três decisões
 * no mesmo lugar). É a reprovação do SKU de docs/PRODUCTION.md (conta
 * tentativa; no pedido de compra, ETD + 1 dia e a volta à produção) e a
 * linha volta ao fornecedor, que corrige, diz o que corrigiu e reenvia.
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
    { orderItemId: itemId, result: "rejected", note: reason },
    { asGp: view.gp },
  );
  await getStore().update("inspection_sheets", line.sheet.id, {
    status: "rejected",
    reviewNote: reason,
    reviewedByUserId: user.id,
    reviewedAt: new Date().toISOString(),
  });
  await syncGates(view.order, user);
}

/**
 * Pedido aberto antes de o relatório virar o passo (dono, 30/11/2026;
 * docs/INSPECTION_SHEET.md, seção 6): com a Inspeção ainda por fazer, ganha
 * os dois itens do relatório, e os itens antigos pendentes (fotos, peso e
 * medidas por pedido, aprovação dos SKUs à parte) deixam de ser obrigatórios
 * e saem das telas. O que já foi enviado fica como está. Não faz nada no
 * pedido encerrado, no que já tem o relatório e no que já concluiu a
 * Inspeção. Nunca derruba a tela.
 */
export async function adoptInspectionSheet(order: Order): Promise<boolean> {
  try {
    if (!isOrderOpen(order.status)) return false;
    const store = getStore();
    const requirements = await store.list("requirements", {
      filter: { orderId: order.id },
    });
    if (requirements.some((r) => r.key === INSPECTION_SHEET_SENT_KEY))
      return false;
    const inspection = requirements.filter(
      (r) => r.milestoneKey === "inspection",
    );
    // Sem itens de Inspeção (pedido sem o passo) ou com ela concluída.
    if (!inspection.length) return false;
    const [milestone] = await store.list("order_milestones", {
      filter: { orderId: order.id, key: "inspection" },
      limit: 1,
    });
    if (milestone?.status === "done") return false;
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
    const { syncMilestones } = await import("./order-milestones");
    await syncMilestones(order.id);
    return true;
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
 * Pendências do relatório: o fornecedor preenche (ou corrige o devolvido) e
 * a Wellmix valida o que foi enviado. Em todo pedido com o relatório e a
 * Inspeção em andamento (o pedido em espera do histórico fica de fora).
 */
export async function inspectionSheetTasks(
  user: User,
): Promise<InspectionSheetTask[]> {
  const store = getStore();
  const wellmix = isWellmix(user);
  if (!wellmix && (user.role !== "supplier" || !user.partyId)) return [];
  const out: InspectionSheetTask[] = [];
  if (wellmix) {
    // Só o que foi enviado e espera a validação.
    const sent = await store.list("inspection_sheets", {
      filter: { status: "submitted" },
    });
    const count = new Map<string, number>();
    for (const s of sent) count.set(s.orderId, (count.get(s.orderId) ?? 0) + 1);
    const orders = count.size
      ? await store.list("orders", { filter: { id: [...count.keys()] } })
      : [];
    for (const order of orders)
      if (isOrderOpen(order.status) && order.held !== true)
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
  ).filter((o) => isOrderOpen(o.status));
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
    const progress = sheetProgress(
      items
        .filter((i) => i.orderId === order.id)
        .map(
          (i) => sheets.find((s) => s.orderItemId === i.id)?.status ?? "draft",
        ),
    );
    if (progress.rejected)
      out.push({ order, kind: "redo", count: progress.rejected });
    else if (progress.draft)
      out.push({ order, kind: "fill", count: progress.draft });
  }
  return out;
}
