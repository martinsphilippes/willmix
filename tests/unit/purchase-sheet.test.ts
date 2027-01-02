import { actorOf } from "./helpers/actor";
import { beforeAll, describe, expect, it } from "vitest";
import { groupItems, groupOf } from "./helpers/groups";
import sharp from "sharp";
import { withTempStore } from "./setup";

/*
 * Ficha de compra (planilha COMPRAS): as contas, o acesso e as fotos. O item
 * "Ficha de compra" da Preparação, a tela do pedido e a programação de
 * compra saíram em 21/12/2026 (D7b de docs/LIMPEZA_GO_LIVE.md).
 */
withTempStore();

const { getStore } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const { orderFromRequest } = await import("./helpers/order");
const r = await import("@/lib/services/requests");
const { submitRequirement } = await import("@/lib/workflow/engine");
const { planSheet, missingForCompletion } =
  await import("@/lib/services/purchase-sheet-calc");
const {
  getSheetForUser,
  saveSheet,
  addSheetPhotos,
  removeSheetPhoto,
  ADDABLE_SHEET_PHOTO_KINDS,
} = await import("@/lib/services/purchase-sheet");
type User = import("@/lib/db").User;

let admin: User;
let joao: User;
let supplierA: User;
let supplierB: User;
let broker: User;

const png = async () =>
  new File(
    [
      new Uint8Array(
        await sharp({
          create: { width: 40, height: 40, channels: 3, background: "#c33" },
        })
          .png()
          .toBuffer(),
      ),
    ],
    "balanca.png",
    { type: "image/png" },
  );

/** Pedido do João com fornecedor A, já na Preparação. */
async function orderInPreparation() {
  const store = getStore();
  const request = await r.createRequest(joao, {
    customerId: "cliente-joao",
    productId: "prod-jarra",
    productName: "Jarra",
    description: "Teste da ficha",
    specification: null,
    quantity: 7200,
    unit: "un",
    deadline: null,
    notes: null,
  });
  const order = await orderFromRequest(admin, request, {
    price: 8.5,
    downPaymentAmount: 300,
  });
  await store.update("orders", order.id, { brokerId: "despachante" });
  // Fase 5g: os grupos de itens no lugar das etapas (helpers/groups.ts).
  for (const req of (await groupItems(order.id, "ORDER_CREATED")).filter(
    (r) => r.status === "pending",
  )) {
    const stage = await groupOf(order.id, "ORDER_CREATED");
    if (stage.status !== "active") break;
    await submitRequirement(await actorOf(admin, req.id), req.id, {
      value: "OK-1",
    });
  }
  const prep = await groupOf(order.id, "PREPARATION");
  // As assinaturas do documento do pedido vêm depois (etapa da arte).
  expect(prep.status).toBe("active");
  return { order: (await store.get("orders", order.id))!, prep };
}

beforeAll(async () => {
  const { users } = await seedDemo();
  admin = users.find((u) => u.email === "admin@wellmix.com")!;
  joao = users.find((u) => u.email === "joao@lojista.com")!;
  supplierA = users.find((u) => u.email === "supplier.a@china.com")!;
  supplierB = users.find((u) => u.email === "supplier.b@china.com")!;
  broker = users.find((u) => u.email === "despachante@comex.com")!;
});

describe("contas da planilha", () => {
  it("peças, CBM, containers e datas de saída batem com a planilha COMPRAS", () => {
    const plan = planSheet(
      {
        masterCartonQty: 24,
        cbmPerCarton: 0.045,
        productionStartAt: "2026-11-10T00:00:00.000Z",
        heightCm: 25,
        widthCm: 34,
        lengthCm: 50,
        lots: [
          { departureIntervalDays: 30, masterCartons: 100 },
          { departureIntervalDays: 45, masterCartons: 100 },
          { departureIntervalDays: 45, masterCartons: 100 },
        ],
      },
      68,
    );
    // A ficha tem até 6 programações; as não usadas ficam vazias.
    const used = plan.lots.filter((l) => l.masterCartons);
    expect(plan.lots).toHaveLength(6);
    expect(used.map((l) => l.pieces)).toEqual([2400, 2400, 2400]);
    expect(used.map((l) => l.cbm)).toEqual([4.5, 4.5, 4.5]);
    expect(used.map((l) => l.departureAt)).toEqual([
      "2026-12-10",
      "2027-01-24",
      "2027-03-10",
    ]);
    expect(plan.totalPieces).toBe(7200);
    expect(plan.totalCbm).toBe(13.5);
    expect(plan.containers).toBe(0.1985);
    expect(plan.cbmFromSize).toBe(0.0425);
  });

  it("lista o que falta para concluir", () => {
    expect(missingForCompletion(null, [])).toEqual(
      expect.arrayContaining([
        "supplierName",
        "price",
        "lot1",
        "scalePhoto",
        "rulerPhoto",
      ]),
    );
  });

  it("com o CBM da caixa informado, as medidas da caixa não são exigidas", () => {
    const dims = ["heightCm", "widthCm", "lengthCm"];
    const without = missingForCompletion({ cbmPerCarton: null }, []);
    expect(without).toEqual(expect.arrayContaining(dims));
    const withCbm = missingForCompletion({ cbmPerCarton: 0.085 }, []);
    for (const d of dims) expect(withCbm).not.toContain(d);
    expect(withCbm).not.toContain("cbmPerCarton");
  });
});

describe("ficha no pedido", () => {
  it("acesso: fornecedor do pedido e despachante veem; cliente e outro fornecedor não", async () => {
    const { order } = await orderInPreparation();
    // Preço e moeda do fornecedor no cadastro do produto (vínculo).
    const ps = await import("@/lib/services/product-suppliers");
    await ps.addProductSupplier(admin, "prod-jarra", "fornecedor-a", null);
    const link = (await ps.productSupplierLink("prod-jarra", "fornecedor-a"))!;
    await getStore().update("product_suppliers", link.id, {
      price: 8.5,
      currency: "USD",
    });
    const view = await getSheetForUser(supplierA, order.id);
    expect(view?.access.editSupplier).toBe(true);
    expect(view?.saved).toBe(false);
    // Rascunho vem do cadastro.
    expect(view?.sheet.price).toBe(8.5);
    expect(view?.sheet.currency).toBe("USD");
    expect(await getSheetForUser(joao, order.id)).toBeNull();
    expect(await getSheetForUser(supplierB, order.id)).toBeNull();
    const brokerView = await getSheetForUser(broker, order.id);
    expect(brokerView?.access).toMatchObject({
      editSupplier: false,
      editCustoms: true,
    });
    await expect(saveSheet(joao, order.id, { price: 1 })).rejects.toThrow(
      "forbidden",
    );
  });
});

describe("excluir foto da ficha", () => {
  it("fornecedor do pedido exclui; cliente e outro fornecedor não; some da ficha e dos documentos", async () => {
    const { order } = await orderInPreparation();
    await addSheetPhotos(supplierA, order.id, "angle", [
      await png(),
      await png(),
    ]);
    let view = (await getSheetForUser(supplierA, order.id))!;
    const [first] = view.photos.filter((p) => p.kind === "angle");
    await expect(removeSheetPhoto(joao, order.id, first.id)).rejects.toThrow();
    await expect(
      removeSheetPhoto(supplierB, order.id, first.id),
    ).rejects.toThrow();
    // Foto de outro pedido não é removida por este.
    await expect(
      removeSheetPhoto(supplierA, "outro-pedido", first.id),
    ).rejects.toThrow("not_found");

    await removeSheetPhoto(supplierA, order.id, first.id);
    view = (await getSheetForUser(supplierA, order.id))!;
    expect(view.photos.filter((p) => p.kind === "angle")).toHaveLength(1);
    expect(await getStore().get("documents", first.documentId)).toBeNull();
    const audit = await getStore().list("audit_log", {
      filter: { action: "purchase_sheet.photo_remove" },
    });
    expect(audit.length).toBeGreaterThan(0);
  });
});

describe("fotos da ficha", () => {
  it("fotos HD e faca (die cut) podem ser enviadas na ficha", () => {
    expect(ADDABLE_SHEET_PHOTO_KINDS).toContain("hd");
    expect(ADDABLE_SHEET_PHOTO_KINDS).toContain("die_cut");
  });
});
