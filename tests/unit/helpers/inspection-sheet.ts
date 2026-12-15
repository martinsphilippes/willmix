import type { User } from "@/lib/db";

/*
 * Relatório de inspeção por produto (docs/INSPECTION_SHEET.md): nos testes
 * que percorrem o pedido de compra, o fornecedor preenche e envia todas as
 * linhas e, com `reviewer`, a Wellmix valida todas.
 */

/** Tudo o que o fornecedor pode ter de informar (o que o portal já tem é ignorado). */
export const SHEET_VALUES: Record<string, string> = {
  factoryCode: "F-100",
  productLengthCm: "10",
  productWidthCm: "8",
  productHeightCm: "6",
  packLengthCm: "12",
  packWidthCm: "9",
  packHeightCm: "7",
  ean13: "7891234567895",
  dun14Master: "17891234567892",
  currency: "USD",
  price: "2,5",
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
  grossMasterKg: "15",
  netMasterKg: "12",
};

export async function fillInspectionSheet(supplier: User, orderId: string) {
  const { getStore } = await import("@/lib/db");
  const sheet = await import("@/lib/services/inspection-sheet");
  const { INSPECTION_PHOTO_SLOTS } = await import("@/lib/inspection-sheet");
  const { uploadDocument } = await import("@/lib/services/documents");
  const items = await getStore().list("order_items", { filter: { orderId } });
  for (const item of items)
    for (const slot of INSPECTION_PHOTO_SLOTS) {
      const doc = await uploadDocument(
        supplier,
        new File([new Uint8Array([1, 2, 3])], `${slot.key}.png`, {
          type: "image/png",
        }),
        { orderId, type: "photo", visibility: "supplier" },
      );
      await sheet.addInspectionPhotos(supplier, orderId, item.id, slot.key, [
        doc.id,
      ]);
    }
  // O peso bruto fica acima do líquido que o portal já tem (e o contrário).
  const view = (await sheet.inspectionSheetView(supplier, orderId))!;
  await sheet.saveInspectionValues(
    supplier,
    orderId,
    view.lines.map((line) => {
      const net = Number(line.row.cells.netUnitKg.value);
      const gross = Number(line.row.cells.grossUnitKg.value);
      return {
        itemId: line.item.id,
        values: {
          ...SHEET_VALUES,
          ...(net > 0 ? { grossUnitKg: String(net + 1) } : {}),
          ...(gross > 0 ? { netUnitKg: String(gross / 2) } : {}),
        },
      };
    }),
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
