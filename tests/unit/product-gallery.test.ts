import { beforeAll, describe, expect, it } from "vitest";
import { withTempStore } from "./setup";

/*
 * Link público das imagens do produto (dono, 17/12/2026): o "Link Artwork" do
 * PDF e do Excel do contrato abre, sem login, as imagens do produto no
 * pedido; o link é assinado. A foto na balança entra (dono, 17/12/2026), e o
 * que for salvo depois no pedido aparece sozinho.
 */
withTempStore();
const { getStore, ORDER_EXTRA_DEFAULTS, PRODUCT_EXTRA_DEFAULTS } =
  await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const g = await import("@/lib/services/product-gallery");

let orderId = "";
let productId = "";
const docs: Record<string, string> = {};

async function doc(name: string, mime = "image/jpeg") {
  const created = await getStore().create("documents", {
    orderId: null,
    requestId: null,
    requirementId: null,
    type: "attachment",
    name,
    mime,
    size: 10,
    storageKey: `k-${name}`,
    version: 1,
    previousDocumentId: null,
    uploadedByUserId: "u",
    visibility: "internal",
    productId: null,
    sourcingItemId: null,
    kitId: null,
    imageHash: null,
  } as never);
  docs[name] = created.id;
  return created.id;
}

beforeAll(async () => {
  await seedDemo();
  const store = getStore();
  const [line] = await store.list("product_lines", { limit: 1 });
  const customer = (
    await store.list("parties", { filter: { type: "customer" } })
  )[0];
  const product = await store.create("products", {
    ...PRODUCT_EXTRA_DEFAULTS,
    lineId: line.id,
    name: "Porta temperos",
    sku: "WX1",
    specification: null,
    active: true,
  } as never);
  productId = product.id;
  const order = await store.create("orders", {
    ...ORDER_EXTRA_DEFAULTS,
    number: 777,
    requestId: null,
    customerId: customer.id,
    supplierId: null,
    lineId: null,
    status: "ORDER_CREATED",
    currentStageId: null,
    fobTotal: null,
    fobCurrency: "USD",
    sellPrice: null,
    sellCurrency: null,
    erpSyncStatus: "pending",
    erpNumber: null,
    agencyId: null,
    brokerId: null,
    shippingLineId: null,
    carrierId: null,
    closedAt: null,
    notes: null,
    ownerUserId: null,
    flow: "supplier_request",
  } as never);
  orderId = order.id;
  await store.create("order_items", {
    orderId,
    productId,
    name: "Porta temperos",
    quantity: 10,
    unit: "pcs",
    unitPrice: 1,
  });
  for (const [name, kind] of [
    ["frente.jpg", "reference"],
    ["balanca.jpg", "weight_scale"],
  ] as const)
    await store.create("product_photos", {
      productId,
      sourcingItemId: null,
      orderId: null,
      documentId: await doc(name),
      kind,
      caption: null,
      takenAt: null,
      takenByUserId: null,
      derivedFromPhotoId: null,
      isPrimary: false,
    } as never);
  await doc("planilha.xlsx", "application/vnd.ms-excel");
});

describe("link público das imagens do produto", () => {
  it("assinado: troca de produto ou de assinatura não abre", () => {
    const token = g.galleryToken(orderId, productId);
    expect(g.readGalleryToken(token)).toEqual({ orderId, productId });
    const [o, , s] = token.split(".");
    expect(g.readGalleryToken(`${o}.outro.${s}`)).toBeNull();
    expect(g.readGalleryToken(`${token}x`)).toBeNull();
    expect(g.galleryPath(orderId, productId)).toBe(`/imagens/${token}`);
  });

  it("as imagens do produto no pedido, com a foto na balança (dono, 17/12/2026)", async () => {
    const { files, productName, orderNumber } = await g.productGalleryFiles(
      orderId,
      productId,
    );
    expect(productName).toBe("Porta temperos");
    expect(orderNumber).toBe(777);
    expect(files.map((f) => f.document.name)).toEqual([
      "frente.jpg",
      "balanca.jpg",
    ]);
  });

  it("o que é salvo depois nos passos do pedido aparece sozinho", async () => {
    const store = getStore();
    const [item] = await store.list("order_items", { filter: { orderId } });
    await store.create("requirements", {
      orderId,
      stageId: null,
      key: `inspection_photo__${item.id}`,
      label: "Foto",
      type: "photo",
      required: false,
      role: "supplier",
      status: "done",
      value: null,
      documentId: await doc("inspecao.jpg"),
      submittedByUserId: null,
      submittedAt: null,
      note: null,
    });
    const { files } = await g.productGalleryFiles(orderId, productId);
    expect(files.at(-1)).toMatchObject({
      source: "order",
      document: { name: "inspecao.jpg" },
    });
  });

  it("a mesma imagem copiada para o cadastro aparece uma vez só", async () => {
    const store = getStore();
    const copy = await doc("frente.jpg");
    await store.create("product_photos", {
      productId,
      sourcingItemId: null,
      orderId: null,
      documentId: copy,
      kind: "packaging",
      caption: null,
      takenAt: null,
      takenByUserId: null,
      derivedFromPhotoId: null,
      isPrimary: false,
    } as never);
    const { files } = await g.productGalleryFiles(orderId, productId);
    expect(files.filter((f) => f.document.name === "frente.jpg")).toHaveLength(
      1,
    );
  });

  it("produto fora do pedido: nada", async () => {
    const other = await getStore().create("orders", {
      ...(await getStore().get("orders", orderId))!,
      id: undefined as unknown as string,
      number: 778,
    } as never);
    expect((await g.productGalleryFiles(other.id, productId)).files).toEqual(
      [],
    );
  });
});
