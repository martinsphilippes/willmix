import { beforeAll, describe, expect, it } from "vitest";
import { withTempStore } from "./setup";
import type { Product } from "@/lib/db";

/*
 * As fotos e os vídeos do produto, do Book à inspeção, numa coleção só
 * (dono, 23/12/2026; docs/PRODUCT_MEDIA.md).
 */
withTempStore();
const { getStore, ORDER_EXTRA_DEFAULTS, PRODUCT_EXTRA_DEFAULTS } =
  await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const { productMedia } = await import("@/lib/services/product-media");

let size = 100;
async function doc(name: string, extra: Record<string, unknown> = {}) {
  const row = await getStore().create("documents", {
    orderId: null,
    requestId: null,
    requirementId: null,
    type: "photo",
    name,
    mime: name.endsWith(".mp4")
      ? "video/mp4"
      : name.endsWith(".pdf")
        ? "application/pdf"
        : "image/jpeg",
    size: size++,
    storageKey: `k-${name}`,
    version: 1,
    previousDocumentId: null,
    uploadedByUserId: "u",
    visibility: "internal",
    productId: null,
    sourcingItemId: null,
    kitId: null,
    imageHash: null,
    ...extra,
  } as never);
  return row.id;
}

let red: Product;
let blue: Product;
let other: Product;

async function mediaOf(product: Product, process = true) {
  const photos = await getStore().list("product_photos", {
    filter: { productId: product.id },
  });
  const groups = await productMedia(product, photos, process);
  return Object.fromEntries(
    groups.map((g) => [
      g.group,
      g.items.map(
        (i) =>
          `${i.document.name} ${i.source}${i.old ? " old" : ""}${i.shared ? " shared" : ""}`,
      ),
    ]),
  );
}

beforeAll(async () => {
  await seedDemo();
  const store = getStore();
  const [line] = await store.list("product_lines", { limit: 1 });
  const [customer] = await store.list("parties", {
    filter: { type: "customer" },
  });
  const make = (name: string) =>
    store.create("products", {
      ...PRODUCT_EXTRA_DEFAULTS,
      lineId: line.id,
      name,
      sku: name,
      specification: null,
      active: true,
    } as never);
  red = await make("Garrafa vermelha");
  blue = await make("Garrafa azul");
  other = await make("Pote");
  const order = await store.create("orders", {
    ...ORDER_EXTRA_DEFAULTS,
    number: 4321,
    customerId: customer.id,
    status: "ORDER_CREATED",
    fobCurrency: "USD",
    erpSyncStatus: "pending",
    flow: "supplier_request",
  } as never);
  const item = async (p: Product, extra = {}) =>
    (
      await store.create("order_items", {
        orderId: order.id,
        productId: p.id,
        name: p.name,
        quantity: 10,
        unit: "un",
        ...extra,
      } as never)
    ).id;
  const redItem = await item(red, {
    commercialPhotoIds: [await doc("com1.jpg"), await doc("com2.jpg")],
  });
  const blueItem = await item(blue);
  const otherItem = await item(other);

  // O item do Book e as duas variações dele.
  const book = await store.create("booking_items", {
    lotId: "lot",
    position: 0,
    photoDocumentId: await doc("book-balanca.jpg"),
    extraPhotoDocumentIds: [await doc("book-extra.jpg")],
    videoDocumentId: await doc("book.mp4"),
    productId: red.id,
  } as never);
  for (const p of [red, blue]) {
    const request = await store.create("supplier_requests", {
      number: 1,
      status: "approved",
      supplierId: "s",
      bookingItemId: book.id,
      bookingLotId: "lot",
      item: { photoDocumentId: book.photoDocumentId },
      quantity: 1,
      unit: "un",
      productId: p.id,
      orderId: order.id,
      variant: {
        key: p.name,
        units: 1,
        artDocumentId: await doc(`arte-${p.name}.jpg`),
      },
      sampling: {
        status: "submitted",
        round: 2,
        openedAt: "",
        history: [],
        files: [
          {
            documentId: await doc(`am1-${p.name}.jpg`),
            kind: "photo",
            round: 1,
          },
          {
            documentId: await doc(`am2-${p.name}.mp4`),
            kind: "video",
            round: 2,
          },
        ],
      },
    } as never);
    await doc(`arte-trocada-${p.name}.jpg`, { supplierRequestId: request.id });
    await doc(`conversa-${p.name}.jpg`, {
      supplierRequestId: request.id,
      type: "attachment",
    });
  }

  // Os passos: o arquivo do item, os a mais e o trocado.
  const step = async (key: string, names: string[]) => {
    const req = await store.create("requirements", {
      orderId: order.id,
      stageId: "st",
      key,
      label: key,
      type: "photo",
      role: "supplier",
      status: "done",
      required: true,
      documentId: null,
    } as never);
    let last = "";
    for (const n of names)
      last = await doc(n, { orderId: order.id, requirementId: req.id });
    await store.update("requirements", req.id, { documentId: last });
  };
  await step(`die_cut__${redItem}`, ["faca-extra.jpg", "faca.pdf"]);
  await step(`hd_photo__${redItem}`, ["alta.jpg"]);
  await step(`sample_photo_scale__${redItem}`, ["bal-velha.jpg", "bal.jpg"]);
  await step(`sample_photo_water__${redItem}`, ["agua.jpg"]);
  await step(`sample_photo_package__${redItem}`, ["emb.jpg"]);
  // A mesma foto enviada também em outro tipo aparece nos dois.
  await step(`sample_photo_out__${redItem}`, ["emb.jpg"]);
  for (const d of await store.list("documents", {
    filter: { name: "emb.jpg" },
  }))
    await store.update("documents", d.id, { size: 9 });
  await step(`sample_video__${redItem}`, ["amostra.mp4"]);
  await step(`sample_photo_numbered__${redItem}`, ["numerada.jpg"]);
  await step(`certificate__${redItem}`, ["certificado.jpg"]);
  await step(`foto_da_linha__${redItem}`, ["linha.jpg"]);
  await step(`hd_photo__${otherItem}`, ["alta-do-pote.jpg"]);
  // Do pedido inteiro, com vários produtos: não dá para dizer de quem é.
  await step("photo_unpacked", ["do-pedido.jpg"]);

  // O relatório fica no primeiro item das variações.
  await store.create("inspection_sheets", {
    orderId: order.id,
    orderItemId: redItem,
    status: "approved",
    photos: {
      scale_unpacked: [await doc("i1.jpg")],
      package_sides: [await doc("i2.jpg")],
      assortment: [await doc("i3.jpg")],
      package_label: [await doc("i4.jpg")],
      master_dun: [await doc("i5.jpg")],
      inner_dun: [await doc("i6.jpg")],
      battery_closure: [await doc("i8.jpg")],
      video: [await doc("i.mp4")],
    },
    values: null,
  } as never);
  await store.create("order_shipping", {
    orderId: order.id,
    boxes: [
      {
        id: "b1",
        items: [
          { orderItemId: blueItem, variation: null, qty: 1 },
          { orderItemId: otherItem, variation: null, qty: 1 },
        ],
        photoDocumentId: await doc("caixa.jpg"),
        videoDocumentId: await doc("caixa.mp4"),
      },
    ],
  } as never);
  await store.create("product_chat_messages", {
    orderId: order.id,
    orderItemId: redItem,
    stepId: "x",
    authorUserId: "u",
    side: "wellmix",
    body: "",
    attachmentDocumentId: await doc("chat.jpg", { orderId: order.id }),
  } as never);

  // O cadastro: a cópia da foto do Book, a do Sankhya e o cartão de visita.
  const bookDoc = await store.get("documents", book.photoDocumentId!);
  const photo = (documentId: string, kind: string, caption?: string) =>
    store.create("product_photos", {
      productId: red.id,
      sourcingItemId: null,
      orderId: null,
      documentId,
      kind,
      caption: caption ?? null,
      takenAt: null,
      takenByUserId: null,
      derivedFromPhotoId: null,
      isPrimary: false,
    } as never);
  await photo(
    await doc(bookDoc!.name, { size: bookDoc!.size, productId: red.id }),
    "weight_scale",
  );
  await photo(
    await doc("snk.jpg", { productId: red.id }),
    "commercial",
    "Sankhya: foto do produto",
  );
  await photo(
    await doc("snk-arte.jpg", { productId: red.id }),
    "other",
    "Sankhya: arte",
  );
  await photo(await doc("cartao.jpg"), "business_card");
});

describe("coleção do produto", () => {
  it("junta tudo, do Book à inspeção, cada um no seu tipo", async () => {
    const m = await mediaOf(red);
    const sorted = Object.fromEntries(
      Object.entries(m).map(([k, v]) => [k, [...v].sort()]),
    );
    expect(sorted).toEqual({
      commercial: [
        "com1.jpg artwork old",
        "com2.jpg artwork",
        "snk.jpg sankhya",
      ],
      hd: ["alta.jpg packagingStep"],
      // A cópia da foto do Book no cadastro aparece uma vez só.
      scale: [
        "bal-velha.jpg sample old",
        "bal.jpg sample",
        "book-balanca.jpg book",
        "i1.jpg inspection",
      ],
      water: ["agua.jpg sample"],
      product: [
        "am1-Garrafa vermelha.jpg sampling old",
        "book-extra.jpg book",
        "emb.jpg sample",
      ],
      colors: ["i3.jpg inspection"],
      packaging: ["emb.jpg sample", "i2.jpg inspection"],
      label: ["i4.jpg inspection"],
      cartons: [
        "i5.jpg inspection",
        "i6.jpg inspection",
        "numerada.jpg sample",
      ],
      battery: ["i8.jpg inspection"],
      art: [
        "arte-Garrafa vermelha.jpg selection",
        "arte-trocada-Garrafa vermelha.jpg preorder old",
        "faca-extra.jpg packagingStep",
        "faca.pdf packagingStep",
        "snk-arte.jpg sankhya",
      ],
      video: [
        "am2-Garrafa vermelha.mp4 sampling",
        "amostra.mp4 sample",
        "book.mp4 book",
        "i.mp4 inspection",
      ],
      evidence: ["chat.jpg chat", "conversa-Garrafa vermelha.jpg chat"],
      other: ["linha.jpg order"],
    });
  });

  it("a outra variação tem a inspeção da linha e a caixa em que foi, sem os arquivos da primeira", async () => {
    const m = await mediaOf(blue);
    expect(m.label).toEqual(["i4.jpg inspection"]);
    expect(m.cartons).toContain("caixa.jpg sampleBoxes shared");
    expect(m.video).toContain("caixa.mp4 sampleBoxes shared");
    expect(m.art).toContain("arte-Garrafa azul.jpg selection");
    expect(m.hd).toBeUndefined();
    expect(m.water).toBeUndefined();
  });

  it("o produto de outra linha não recebe a inspeção nem o Book dos vizinhos", async () => {
    const m = await mediaOf(other);
    expect(m).toEqual({
      hd: ["alta-do-pote.jpg packagingStep"],
      cartons: ["caixa.jpg sampleBoxes shared"],
      video: ["caixa.mp4 sampleBoxes shared"],
    });
  });

  it("quem é de fora vê só as fotos do cadastro", async () => {
    const m = await mediaOf(red, false);
    expect(Object.keys(m)).toEqual(["commercial", "scale", "art"]);
    expect(Object.values(m).flat()).toHaveLength(3);
  });
});
