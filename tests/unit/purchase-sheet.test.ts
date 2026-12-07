import { submitAny } from "./helpers/submit";
import { beforeAll, describe, expect, it } from "vitest";
import { groupItems, groupOf } from "./helpers/groups";
import sharp from "sharp";
import { withTempStore } from "./setup";

/* Ficha de compra (planilha COMPRAS) da Preparação. */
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
  sheetProgress,
  syncPreparationFromSheet,
  ADDABLE_SHEET_PHOTO_KINDS,
} = await import("@/lib/services/purchase-sheet");
const { canAccessDocument, catalogShowcasePhotos } =
  await import("@/lib/services/documents");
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
    await submitRequirement(admin, req.id, { value: "OK-1" });
  }
  const prep = await groupOf(order.id, "PREPARATION");
  // As assinaturas do documento do pedido vêm depois (etapa da arte).
  expect(prep.status).toBe("active");
  return { order: (await store.get("orders", order.id))!, prep };
}

/** A Wellmix confirma as validações da Preparação (ficha e cadastro). */
const validatePrep = async (user: User, stageId: string) => {
  for (const key of ["sheet_validated", "product_registered"])
    await submitRequirement(user, (await req(stageId, key)).id, {});
};
const req = async (groupId: string, key: string) =>
  (
    await getStore().list("requirements", {
      filter: { orderId: groupId.split("|")[0], key },
    })
  )[0];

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

  it("ficha completa + foto na balança concluem a Preparação; peso vem da ficha", async () => {
    const { order, prep } = await orderInPreparation();
    const { missing } = await saveSheet(supplierA, order.id, {
      supplierName: "YIWU WUJO INTL",
      supplierStore: "A 154678",
      incoterm: "EXW",
      currency: "USD",
      price: 8.5,
      moq: 6000,
      masterCartonQty: 24,
      innerQty: 6,
      netWeightPcKg: 0.14,
      grossWeightPcKg: 0.16,
      cbmPerCarton: 0.045,
      heightCm: 25,
      widthCm: 34,
      lengthCm: 50,
      capacityMl: 200,
      packageType: "COLOR BOX",
      colorAssortment: "WHITE / BLACK / RED",
      material: "PLASTIC / IRON",
      powerSource: "battery",
      powerDetail: "12V",
      productionStartAt: "2026-11-10T00:00:00.000Z",
      lots: [
        { departureIntervalDays: 30, masterCartons: 100 },
        { departureIntervalDays: 45, masterCartons: 100 },
        { departureIntervalDays: 45, masterCartons: 100 },
      ],
      // Fornecedor não edita a parte do despachante: ignorado.
      ncm: "9999.99.99",
    });
    expect(missing).toEqual([
      "scalePhoto",
      "rulerPhoto",
      "sidePhoto",
      "anglePhoto",
      "originalPhoto",
    ]);
    // A programação de compra é da Wellmix: o que o fornecedor mandou nela
    // não foi gravado; a Wellmix faz.
    const [afterSupplier] = await getStore().list("purchase_sheets", {
      filter: { orderId: order.id },
    });
    expect((afterSupplier.lots ?? []).some((l) => l.masterCartons)).toBe(false);
    expect((await getSheetForUser(supplierA, order.id))!.missing).not.toContain(
      "lot1",
    );
    expect((await getSheetForUser(admin, order.id))!.missing).toContain("lot1");
    // Enquanto falta, é pendência do administrador (não do operador nem do
    // fornecedor), com o atalho para a ficha.
    const { pendingTasksFor } = await import("@/lib/services/tasks");
    const scheduleTask = async (who: typeof admin) =>
      (await pendingTasksFor(who)).find(
        (task) =>
          task.kind === "purchase_schedule" &&
          task.orderNumber === order.number,
      );
    expect((await scheduleTask(admin))?.link).toBe(
      `/app/orders/${order.id}/purchase-sheet`,
    );
    expect(await scheduleTask(supplierA)).toBeUndefined();
    await saveSheet(admin, order.id, {
      lots: [
        { departureIntervalDays: 30, masterCartons: 100 },
        { departureIntervalDays: 45, masterCartons: 100 },
        { departureIntervalDays: 45, masterCartons: 100 },
      ],
    } as never);
    expect(await scheduleTask(admin)).toBeUndefined();
    // Preparação: a ficha de compra e, por produto, o die cut e a foto em
    // alta (arte por produto em todo pedido, dono, 05/12/2026).
    expect(
      (await groupItems(order.id, "PREPARATION")).map(
        (x) => x.key.split("__")[0],
      ),
    ).toEqual([
      // A assinatura do fornecedor saiu daqui: vem depois da arte e do selo.
      "purchase_sheet",
      "sheet_validated",
      "product_registered",
      "die_cut",
      "hd_photo",
    ]);
    expect((await req(prep.id, "purchase_sheet")).status).toBe("pending");

    await addSheetPhotos(supplierA, order.id, "weight_scale", [await png()]);
    // Só a balança não basta: falta a régua (medida com escala).
    expect((await req(prep.id, "purchase_sheet")).status).toBe("pending");
    await addSheetPhotos(supplierA, order.id, "dimension_scale", [await png()]);
    await addSheetPhotos(supplierA, order.id, "dimension_side", [
      await png(),
      await png(),
    ]);
    // As 5 fotos do produto são obrigatórias; referência e cartão não são do fornecedor.
    expect((await req(prep.id, "purchase_sheet")).status).toBe("pending");
    await expect(
      addSheetPhotos(supplierA, order.id, "business_card" as never, [
        await png(),
      ]),
    ).rejects.toThrow("invalid_kind");
    await addSheetPhotos(supplierA, order.id, "angle", [await png()]);
    // Cartão de visita enviado à ficha antes da mudança: segue visível e
    // excluível, mas não é obrigatório nem conta como foto do produto: com 4
    // fotos do produto + o cartão, ainda falta a original.
    const { getSheetPhotos } = await import("@/lib/services/purchase-sheet");
    const legacy = await getStore().create("product_photos", {
      productId: null,
      sourcingItemId: null,
      orderId: order.id,
      documentId: "doc-antigo",
      kind: "business_card",
      caption: null,
      takenAt: null,
      takenByUserId: admin.id,
      derivedFromPhotoId: null,
      isPrimary: false,
    });
    expect((await getSheetPhotos(order.id)).map((p) => p.kind)).toContain(
      "business_card",
    );
    expect((await getSheetForUser(admin, order.id))!.missing).toEqual([
      "originalPhoto",
    ]);
    expect((await req(prep.id, "purchase_sheet")).status).toBe("pending");
    await addSheetPhotos(supplierA, order.id, "original", [await png()]);
    const sheetReq = await req(prep.id, "purchase_sheet");
    expect(sheetReq.status).toBe("done");
    expect(sheetReq.value).toContain("7200 pcs");
    // Ficha completa não basta: a Wellmix valida ficha e cadastro.
    expect((await groupOf(order.id, "PREPARATION")).status).toBe("active");
    await validatePrep(admin, prep.id);
    // O die cut e a foto em alta de cada produto também são da Preparação.
    for (const x of await groupItems(order.id, "PREPARATION"))
      if (/^(die_cut|hd_photo)__/.test(x.key)) await submitAny(supplierA, x);
    expect((await groupOf(order.id, "PREPARATION")).status).toBe("done");
    // Excluir a foto antiga não mexe no que já está concluído.
    await removeSheetPhoto(admin, order.id, legacy.id);
    expect((await getSheetPhotos(order.id)).map((p) => p.kind)).not.toContain(
      "business_card",
    );
    expect((await req(prep.id, "purchase_sheet")).status).toBe("done");

    // Despachante preenche só NCM/impostos.
    await saveSheet(broker, order.id, {
      ncm: "8516.79.90",
      importTaxPercent: 18,
      price: 1,
    });
    const view = (await getSheetForUser(admin, order.id))!;
    expect(view.sheet.ncm).toBe("8516.79.90");
    expect(view.sheet.importTaxPercent).toBe(18);
    expect(view.sheet.price).toBe(8.5);
    expect(view.missing).toEqual([]);
    expect(view.photos.filter((p) => p.kind === "dimension_side")).toHaveLength(
      2,
    );

    // Fotos da ficha: fornecedor abre; cliente não; não vão para o catálogo.
    const doc = (await getStore().get("documents", view.photos[0].documentId))!;
    expect(await canAccessDocument(supplierA, doc)).toBe(true);
    expect(await canAccessDocument(joao, doc)).toBe(false);
    const showcase = await catalogShowcasePhotos(["prod-jarra"]);
    expect(
      (showcase.get("prod-jarra") ?? []).some((p) => p.documentId === doc.id),
    ).toBe(false);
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

describe("ficha completa com a Preparação parada", () => {
  it("sincronizar conclui o requisito e a etapa; só para quem pode preenchê-lo", async () => {
    const { order, prep } = await orderInPreparation();
    const { missing } = await saveSheet(supplierA, order.id, {
      supplierName: "YIWU WUJO INTL",
      supplierStore: "A 154678",
      incoterm: "EXW",
      currency: "USD",
      price: 8.5,
      moq: 6000,
      masterCartonQty: 24,
      innerQty: 6,
      netWeightPcKg: 0.14,
      grossWeightPcKg: 0.16,
      cbmPerCarton: 0.045,
      heightCm: 25,
      widthCm: 34,
      lengthCm: 50,
      capacityMl: 200,
      packageType: "COLOR BOX",
      colorAssortment: "WHITE / BLACK / RED",
      material: "PLASTIC / IRON",
      powerSource: "battery",
      powerDetail: "12V",
      productionStartAt: "2026-11-10T00:00:00.000Z",
      lots: [{ departureIntervalDays: 30, masterCartons: 100 }],
    });
    expect(missing).toEqual([
      "scalePhoto",
      "rulerPhoto",
      "sidePhoto",
      "anglePhoto",
      "originalPhoto",
    ]);
    for (const kind of [
      "weight_scale",
      "dimension_scale",
      "dimension_side",
      "angle",
    ] as const)
      await addSheetPhotos(supplierA, order.id, kind, [await png()]);
    expect((await req(prep.id, "purchase_sheet")).status).toBe("pending");
    // A última foto entra sem passar pela ficha (como quando a regra muda depois
    // de a ficha ser salva): a ficha fica completa, mas nada sincronizou.
    await getStore().create("product_photos", {
      productId: null,
      sourcingItemId: null,
      orderId: order.id,
      documentId: "doc-original",
      kind: "original",
      caption: null,
      takenAt: null,
      takenByUserId: supplierA.id,
      derivedFromPhotoId: null,
      isPrimary: false,
    });
    expect((await sheetProgress(order)).missing).toEqual([]);
    expect((await req(prep.id, "purchase_sheet")).status).toBe("pending");
    // Cliente não preenche requisito do fornecedor: a sincronização não age.
    await syncPreparationFromSheet(joao, order.id);
    expect((await req(prep.id, "purchase_sheet")).status).toBe("pending");
    // Wellmix (ou o fornecedor) abre o pedido: a Preparação se conclui.
    await syncPreparationFromSheet(admin, order.id);
    expect((await req(prep.id, "purchase_sheet")).status).toBe("done");
    // Sem a programação de compra (da Wellmix), o comprador não valida a ficha.
    await expect(validatePrep(admin, prep.id)).rejects.toThrow(
      "schedule_required",
    );
    await saveSheet(admin, order.id, {
      lots: [{ departureIntervalDays: 30, masterCartons: 100 }],
    } as never);
    await validatePrep(admin, prep.id);
    // O die cut e a foto em alta de cada produto também são da Preparação.
    for (const x of await groupItems(order.id, "PREPARATION"))
      if (/^(die_cut|hd_photo)__/.test(x.key)) await submitAny(supplierA, x);
    expect((await groupOf(order.id, "PREPARATION")).status).toBe("done");
  });
});

describe("fotos da ficha", () => {
  it("fotos HD e faca (die cut) podem ser enviadas na ficha", () => {
    expect(ADDABLE_SHEET_PHOTO_KINDS).toContain("hd");
    expect(ADDABLE_SHEET_PHOTO_KINDS).toContain("die_cut");
  });
});
