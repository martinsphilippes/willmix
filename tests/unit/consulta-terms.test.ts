import { beforeAll, describe, expect, it } from "vitest";
import { setTestFamily } from "./helpers/book-family";
import { withTempStore } from "./setup";
import { xlsxBytes } from "./xlsx-fixture";

/*
 * Programação e preço na Consulta e refazer a Seleção (dono, 08/12/2026;
 * docs/SUPPLIER_REQUESTS.md, "Mudar programação e preço na Consulta" e
 * "Refazer a Seleção"): o preço por peça de cada cor na Seleção, a mudança
 * no item até o pedido (com a resposta dada, volta para o fornecedor) e a
 * Seleção refeita atualizando a mesma consulta.
 */
withTempStore();

const { getStore } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const lots = await import("@/lib/services/booking-lots");
const groups = await import("@/lib/services/selection-groups");
const terms = await import("@/lib/services/supplier-request-terms");
const svc = await import("@/lib/services/supplier-requests");
type User = import("@/lib/db").User;

let admin: User;
let supplierA: User;

const HEADER = [
  "SUPPLIER NAME",
  "DATE",
  "SKU",
  "DESCRIPTION",
  "FOB/EXW",
  "CONI US $/RMB",
  "PRICE",
  "QTY/BOX",
  "QTY/INNER",
  "N.W./PC",
  "G.W./PC",
  "CBM",
  "SIZE(CM) LENGTH",
  "SIZE(CM) WIDTH",
  "SIZE(CM) HEIGHT",
  "CAPACITY(ML)",
  "PACKAGE",
  "MATERIAL",
  "MOQ",
  "PURCHASE QTY IN PCS",
  "COLOR ASSORTMENT",
];
const row = (sku: string, colors: string) => [
  "Shenzhen Supplier A",
  "2026.10.13",
  sku,
  `Copo ${sku}`,
  "FOB",
  "USD",
  "1.25",
  "48",
  "12",
  "0.3",
  "0.35",
  "0.12",
  "10",
  "8",
  "20",
  "350",
  "color box",
  "glass",
  "1000",
  "3000",
  colors,
];

async function closedItem(sku: string, colors: string) {
  const file = new File(
    [xlsxBytes([{ name: "BOOKING", cells: [HEADER, row(sku, colors)] }])],
    `${sku}.xlsx`,
    {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    },
  );
  const lot = await lots.createBookingLotFromSheet(admin, file);
  const store = getStore();
  const [item] = await store.list("booking_items", {
    filter: { lotId: lot.id },
  });
  const { setBookingItemsNcm } = await import("@/lib/services/booking-ncm");
  await setBookingItemsNcm(admin, [item.id], "7013.37.00");
  await setTestFamily(lot.id);
  await lots.closeBookingLot(admin, lot.id);
  return { lot, item };
}

beforeAll(async () => {
  const { users } = await seedDemo();
  admin = users.find((u) => u.email === "admin@wellmix.com")!;
  supplierA = users.find((u) => u.email === "supplier.a@china.com")!;
});

const packing = (
  variations: Array<{ label: string; custom: boolean; price?: number }>,
  packs: number[] = [],
) => ({ carton: null, packs, parentOption: true, mix: false, variations });

describe("preço por cor na Seleção", () => {
  it("a cor com preço próprio leva o preço dela (× N na embalagem); a sem preço, o do Book", async () => {
    const { item } = await closedItem("CT-1", "AZUL / ROSA");
    const { opened } = await groups.saveAndOpenSelectionGroup(admin, {
      itemIds: [item.id],
      chosenItemId: item.id,
      quantity: 192,
      needs: null,
      packing: packing(
        [
          { label: "AZUL", custom: false, price: 1.4 },
          { label: "ROSA", custom: false },
        ],
        [3],
      ),
    });
    const by = (key: string) =>
      opened.opened.find((r) => r.variant?.key === key)!;
    expect(by("AZUL|1").item.price).toBe(1.4);
    expect(by("AZUL|3").item.price).toBe(4.2);
    expect(by("ROSA|1").item.price).toBe(1.25);
    expect(by("ROSA|3").item.price).toBe(3.75);
  });
});

describe("mudar programação e preço na Consulta", () => {
  it("com a resposta dada, volta para o fornecedor; depois do pedido, não muda", async () => {
    const { item } = await closedItem("CT-2", "");
    const { opened } = await groups.saveAndOpenSelectionGroup(admin, {
      itemIds: [item.id],
      chosenItemId: item.id,
      quantity: 96,
      needs: null,
    });
    const [r] = opened.opened;
    await svc.answerSupplierRequest(supplierA, r.id, {
      canDo: "yes",
      currency: "USD",
      incoterm: "FOB",
      note: null,
      price: 1.3,
      moq: 1000,
      leadTimeDays: 30,
    });
    const changed = await terms.editRequestTerms(admin, r.id, { price: 1.1 });
    expect(changed.status).toBe("open");
    expect(changed.supplierCanDo).toBeNull();
    expect(changed.item.price).toBe(1.1);
    // Só o preço: a quantidade e a programação ficam como a Seleção pôs.
    expect(changed.quantity).toBe(r.quantity);
    expect(changed.schedule ?? null).toEqual(r.schedule ?? null);
    const kinds = (changed.negotiation ?? []).map((e) => e.kind);
    expect(kinds).toEqual(["answer", "terms"]);
    // Sem mudança: nada novo no histórico.
    const same = await terms.editRequestTerms(admin, r.id, { price: 1.1 });
    expect(same.negotiation).toHaveLength(2);
    // Preço inválido não grava.
    await expect(
      terms.editRequestTerms(admin, r.id, { price: Number.NaN }),
    ).rejects.toThrow("supplier_request_price_required");
    // Depois do pedido, não muda mais.
    await getStore().update("supplier_requests", r.id, { orderId: "o-1" });
    await expect(
      terms.editRequestTerms(admin, r.id, { price: 1.2 }),
    ).rejects.toThrow("supplier_request_terms_ordered");
    // O fornecedor não muda.
    await expect(
      terms.editRequestTerms(supplierA, r.id, { price: 1.2 }),
    ).rejects.toThrow();
  });
});

describe("refazer a Seleção", () => {
  it("atualiza a combinação que fica, cancela a que sai e põe a nova na mesma consulta", async () => {
    const { item } = await closedItem("CT-3", "AZUL / ROSA");
    const first = await groups.saveAndOpenSelectionGroup(admin, {
      itemIds: [item.id],
      chosenItemId: item.id,
      quantity: 96,
      needs: null,
      packing: packing([
        { label: "AZUL", custom: false },
        { label: "ROSA", custom: false },
      ]),
    });
    const azul = first.opened.opened.find((r) => r.variant?.key === "AZUL|1")!;
    const rosa = first.opened.opened.find((r) => r.variant?.key === "ROSA|1")!;
    // O preço mudado na Consulta fica (a Seleção não digitou o da cor).
    await terms.editRequestTerms(admin, azul.id, { price: 1.05 });
    const again = await groups.saveAndOpenSelectionGroup(admin, {
      itemIds: [item.id],
      chosenItemId: item.id,
      quantity: 144,
      needs: null,
      packing: packing([
        { label: "AZUL", custom: false },
        { label: "VERDE", custom: true, price: 1.6 },
      ]),
    });
    expect(again.revised).toBeTruthy();
    const store = getStore();
    const azulNow = (await store.get("supplier_requests", azul.id))!;
    expect(azulNow.quantity).toBe(96);
    expect(azulNow.item.price).toBe(1.05);
    expect(azulNow.negotiation?.at(-1)?.kind).toBe("terms");
    const rosaNow = (await store.get("supplier_requests", rosa.id))!;
    expect(rosaNow.status).toBe("cancelled");
    expect(rosaNow.decisionNote).toBe("Saiu na revisão da Seleção");
    const [verde] = again.revised!.opened;
    expect(verde.variant?.key).toBe("VERDE|1");
    expect(verde.item.price).toBe(1.6);
    expect(verde.number).toBe(azul.number);
    expect(verde.batchId).toBe(azul.batchId);
    const saved = (await store.get("selection_groups", again.group.id))!;
    expect(saved.status).toBe("requested");
    expect(saved.supplierRequestIds).toEqual([azul.id, verde.id]);
    const old = (await store.get("selection_groups", first.group.id))!;
    expect(old.id === saved.id || old.status === "replaced").toBe(true);
    // Com o pedido, não refaz.
    await store.update("supplier_requests", azul.id, { orderId: "o-2" });
    await expect(
      groups.saveAndOpenSelectionGroup(admin, {
        itemIds: [item.id],
        chosenItemId: item.id,
        quantity: 96,
        needs: null,
      }),
    ).rejects.toThrow("selection_group_ordered");
  });

  it("só uma alternativa em comum não refaz a escolha: a nova entra na consulta sem cancelar nada", async () => {
    const x = await closedItem("CT-4", "");
    const y = await closedItem("CT-5", "");
    const z = await closedItem("CT-6", "");
    const first = await groups.saveAndOpenSelectionGroup(admin, {
      itemIds: [x.item.id, y.item.id],
      chosenItemId: x.item.id,
      quantity: 96,
      needs: null,
    });
    const [onX] = first.opened.opened;
    expect(onX.bookingItemId).toBe(x.item.id);
    // Outro grupo com o Y (alternativa da escolha anterior) como escolhido.
    const second = await groups.saveAndOpenSelectionGroup(admin, {
      itemIds: [y.item.id, z.item.id],
      chosenItemId: y.item.id,
      quantity: 96,
      needs: null,
    });
    expect(second.revised).toBeUndefined();
    const [onY] = second.opened.opened;
    expect(onY.bookingItemId).toBe(y.item.id);
    // A consulta conjunta do Supplier e da família: o mesmo número.
    expect(onY.number).toBe(onX.number);
    const store = getStore();
    expect((await store.get("supplier_requests", onX.id))!.status).toBe("open");
  });
});
