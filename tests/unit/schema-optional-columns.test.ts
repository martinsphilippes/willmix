import { describe, expect, it } from "vitest";
import { TABLES } from "@/lib/db/schema";

/*
 * Coluna acrescentada a uma tabela que já existia em produção tem de ser
 * opcional: as linhas antigas não têm o valor dela.
 */
describe("colunas acrescentadas depois são opcionais", () => {
  it.each([
    ["users", "jobLevel"],
    ["users", "managerUserId"],
    ["users", "division"],
    ["users", "functions"],
    ["product_lines", "division"],
    ["orders", "erpSyncStatus"],
    ["purchase_sheets", "dumping"],
    ["purchase_sheets", "certificationRequired"],
    ["purchase_sheets", "averageWeightPcKg"],
    ["parties", "ownerUserId"],
    ["parties", "rcaCode"],
    ["parties", "customerGroupId"],
    ["users", "sellerCode"],
    ["products", "minStock"],
    ["orders", "sankhyaChain"],
    ["orders", "sankhyaChangedAt"],
    ["orders", "sankhyaQuality"],
    ["orders", "sankhyaInspectedAt"],
    ["orders", "sankhyaReceipt"],
    ["orders", "sankhyaReceivedAt"],
    ["orders", "customsChannel"],
    ["orders", "sankhyaImportProcesses"],
    ["orders", "shipmentState"],
    ["orders", "sankhyaSituation"],
    ["orders", "sankhyaTrackId"],
    ["order_items", "shippedQty"],
    ["order_items", "receivedQty"],
    ["order_items", "pendingQty"],
    ["containers", "sankhyaCode"],
    ["containers", "sankhyaChain"],
    ["containers", "supplierId"],
  ] as const)("%s.%s", (table, column) => {
    expect(TABLES[table].columns[column].required ?? false).toBe(false);
  });
});
