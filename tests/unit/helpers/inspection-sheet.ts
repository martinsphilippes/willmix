import type { User } from "@/lib/db";

/*
 * Relatório de inspeção por produto (docs/INSPECTION_SHEET.md): nos testes
 * que percorrem o pedido de compra, o fornecedor preenche e envia todas as
 * linhas e, com `reviewer`, a Wellmix valida todas.
 */

/**
 * O que o fornecedor informa (docs/INSPECTION_SHEET.md, seção 10): os dados
 * do mapa (o que ele leu; o portal compara) e as medidas que o portal não tem.
 */
export const SHEET_VALUES: Record<string, string> = {
  packLengthCm: "12",
  packWidthCm: "9",
  packHeightCm: "7",
  ean13: "7891234567895",
  dun14Master: "17891234567892",
  dun14Inner: "27891234567899",
  masterQty: "24",
  masterLengthCm: "40",
  masterWidthCm: "30",
  masterHeightCm: "25",
  innerLengthCm: "20",
  innerWidthCm: "15",
  innerHeightCm: "12",
  cbmPerCarton: "0,05",
  grossUnitKg: "0,6",
  netUnitKg: "0,5",
};

/** Os dados do mapa iguais ao portal (sem alerta dos 5%), o resto padrão. */
export async function sheetValuesFor(supplier: User, orderId: string) {
  const sheet = await import("@/lib/services/inspection-sheet");
  const { INSPECTION_CHECK_FIELDS } = await import("@/lib/inspection-sheet");
  const view = (await sheet.inspectionSheetView(supplier, orderId))!;
  return view.lines.map((line) => {
    const values: Record<string, string> = { ...SHEET_VALUES };
    for (const f of INSPECTION_CHECK_FIELDS) {
      const system = line.row.cells[f].system;
      if (system !== null) values[f] = String(system);
    }
    const net = Number(values.netUnitKg.replace(",", "."));
    const gross = Number(values.grossUnitKg.replace(",", "."));
    // O bruto acima do líquido, sem sair dos 5% do que o portal tem.
    if (!(gross > net)) {
      if (line.row.cells.grossUnitKg.system === null)
        values.grossUnitKg = String(net + 1);
      else values.netUnitKg = String(gross / 2);
    }
    return { itemId: line.item.id, values };
  });
}

export async function fillInspectionSheet(supplier: User, orderId: string) {
  const { getStore } = await import("@/lib/db");
  const sheet = await import("@/lib/services/inspection-sheet");
  const { INSPECTION_UPLOAD_SLOTS } = await import("@/lib/inspection-sheet");
  const { uploadDocument } = await import("@/lib/services/documents");
  const items = await getStore().list("order_items", { filter: { orderId } });
  const view = (await sheet.inspectionSheetView(supplier, orderId))!;
  for (const line of view.lines)
    for (const slot of INSPECTION_UPLOAD_SLOTS) {
      const doc = await uploadDocument(
        supplier,
        new File([new Uint8Array([1, 2, 3])], `${slot.key}.png`, {
          type: "image/png",
        }),
        { orderId, type: "photo", visibility: "supplier" },
      );
      await sheet.addInspectionPhotos(
        supplier,
        orderId,
        line.item.id,
        slot.key,
        [doc.id],
      );
    }
  await sheet.saveInspectionValues(
    supplier,
    orderId,
    await sheetValuesFor(supplier, orderId),
  );
  return items;
}

export async function sendInspectionSheet(
  supplier: User,
  orderId: string,
  reviewer?: User,
) {
  const sheet = await import("@/lib/services/inspection-sheet");
  const items = await fillInspectionSheet(supplier, orderId);
  await sheet.submitInspectionSheet(supplier, orderId);
  // Os dados do pedido para o booking vão junto (dono, 21/12/2026).
  await sendOrderShipping(supplier, orderId, reviewer);
  if (reviewer)
    await sheet.reviewInspectionSheet(
      reviewer,
      orderId,
      items.map((i) => i.id),
      "approved",
      null,
    );
}

/**
 * Pedido de antes de o relatório virar o passo (dono, 30/11/2026): os itens
 * antigos da Inspeção, um por pedido, como os pedidos antigos os têm. Os
 * pedidos novos não nascem com eles.
 */
export async function addLegacyInspectionItems(
  orderId: string,
  items: Array<{ key: string; type: "photo" | "number" | "text" }> = [
    { key: "photo_unpacked", type: "photo" },
    { key: "photo_packed", type: "photo" },
    { key: "photo_scale", type: "photo" },
    { key: "weight_measured", type: "number" },
  ],
) {
  const { getStore } = await import("@/lib/db");
  const { requirementFlowFields } = await import("@/lib/milestones");
  const store = getStore();
  for (const item of items)
    await store.create("requirements", {
      orderId,
      stageId: null,
      key: item.key,
      label: item.key,
      type: item.type,
      required: true,
      role: "supplier",
      status: "pending",
      value: null,
      documentId: null,
      submittedByUserId: null,
      submittedAt: null,
      note: null,
      ...requirementFlowFields("INSPECTION", item.key),
    });
  const { syncMilestones } = await import("@/lib/services/order-milestones");
  await syncMilestones(orderId);
}

/**
 * Dados do pedido para o booking (dono, 21/12/2026; docs/INSPECTION_SHEET.md,
 * seção 11): o fornecedor informa o local, o porto e as caixas (ou, no pedido
 * de amostras, monta as caixas com tudo) e envia; com `reviewer`, a Wellmix
 * aprova cada dado.
 */
export async function sendOrderShipping(
  supplier: User,
  orderId: string,
  reviewer?: User,
  /** Pedido de amostras: a data da retirada. */
  pickupDate = new Date().toISOString().slice(0, 10),
) {
  const svc = await import("@/lib/services/order-shipping");
  const view = await svc.orderShippingView(supplier, orderId);
  if (!view) return;
  if (view.status === "draft" || view.status === "rejected") {
    await svc.saveOrderShipping(supplier, orderId, {
      address: view.suggestedAddress ?? "Fábrica de teste, Ningbo",
      originPort: view.defaultPort ?? view.ports[0] ?? "NINGBO",
      ...(view.kind === "sample"
        ? { pickupDate }
        : {
            contact: {
              name: "Contato de teste",
              email: "contato@fabrica.test",
              phone: "+86 1",
            },
            dangerousGoods: false,
          }),
      cartons: Object.fromEntries(
        view.cartonLines.map((l) => [l.key, String(l.suggested ?? 1)]),
      ),
    });
    if (view.kind === "sample" && view.units.some((u) => u.remaining > 0)) {
      const { uploadDocument } = await import("@/lib/services/documents");
      const photo = await uploadDocument(
        supplier,
        new File([new Uint8Array([1, 2, 3])], "caixa.png", {
          type: "image/png",
        }),
        { orderId, type: "photo", visibility: "supplier" },
      );
      const video = await uploadDocument(
        supplier,
        new File([new Uint8Array([1, 2, 3])], "caixa.mp4", {
          type: "video/mp4",
        }),
        { orderId, type: "other", visibility: "supplier", videoOnly: true },
      );
      await svc.addShippingBox(supplier, orderId, {
        items: view.units
          .filter((u) => u.remaining > 0)
          .map((u) => ({
            orderItemId: u.orderItemId,
            variation: u.variation,
            qty: u.remaining,
          })),
        photoDocumentId: photo.id,
        videoDocumentId: video.id,
        lengthCm: 40,
        widthCm: 30,
        heightCm: 20,
        label: "CX-1",
      });
    }
    await svc.submitOrderShipping(supplier, orderId);
  }
  if (!reviewer) return;
  const sent = (await svc.orderShippingView(reviewer, orderId))!;
  if (sent.status !== "submitted") return;
  await svc.reviewOrderShipping(
    reviewer,
    orderId,
    Object.fromEntries(
      sent.pendingReview.map((k) => [k, { ok: true, note: null }]),
    ),
    sent.destinationPort ? null : "SANTOS",
  );
}
