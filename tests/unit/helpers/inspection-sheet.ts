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
  await sheet.saveInspectionValues(
    supplier,
    orderId,
    items.map((i) => ({ itemId: i.id, values: SHEET_VALUES })),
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
