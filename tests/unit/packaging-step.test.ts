import { actorOf } from "./helpers/actor";
import { beforeAll, describe, expect, it } from "vitest";
import { setTestFamily } from "./helpers/book-family";
import { withTempStore } from "./setup";
import { xlsxBytes } from "./xlsx-fixture";

withTempStore();
const { approveSample } = await import("./helpers/sampling");

const { signPurchaseContract } = await import("./helpers/contract");
const { getStore } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const lots = await import("@/lib/services/booking-lots");
const svc = await import("@/lib/services/supplier-requests");
const product = await import("@/lib/services/supplier-request-product");
const po = await import("@/lib/services/purchase-order");
const engine = await import("@/lib/workflow/engine");
const docs = await import("@/lib/services/documents");
const { uploadDocument } = docs;
type User = import("@/lib/db").User;

let admin: User;
let supplierA: User;

const HEADER = [
  "FUNCTION/BATTERY/110/220",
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
];
const row = (sku: string, desc: string) => [
  "USB",
  "Shenzhen Supplier A",
  "2026.10.13",
  sku,
  desc,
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
];
const sheet = (rows: string[][]) =>
  new File(
    [xlsxBytes([{ name: "BOOKING", cells: [HEADER, ...rows] }])],
    "po.xlsx",
    {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    },
  );
const pdf = (name: string) =>
  new File([new Uint8Array([0x25, 0x50, 0x44, 0x46])], name, {
    type: "application/pdf",
  });

async function requirementsOf(orderId: string) {
  return getStore().list("requirements", { filter: { orderId } });
}

async function submit(
  user: User,
  orderId: string,
  key: string,
  input: { value?: string; file?: string },
) {
  const req = (await requirementsOf(orderId)).find((r) => r.key === key)!;
  const documentId = input.file
    ? (
        await uploadDocument(user, pdf(input.file), {
          orderId,
          requirementId: req.id,
          type: "attachment",
        })
      ).id
    : undefined;
  await engine.submitRequirement(await actorOf(user, req.id), req.id, {
    value: input.value ?? null,
    documentId,
  });
}

beforeAll(async () => {
  const { users } = await seedDemo();
  admin = users.find((u) => u.email === "admin@wellmix.com")!;
  supplierA = users.find((u) => u.email === "supplier.a@china.com")!;
  // O pedido mínimo e o prazo ficam com o fornecedor (reconferência ligada);
  // sem ela, o portal os fecha com a resposta da consulta.
  const { setSetting } = await import("@/lib/settings");
  await setSetting("orderRecheckMoqLeadTime", true);
});

/** Solicitações aprovadas do fornecedor A (com produto), cada uma com a sua programação. */
async function approvedWith(
  codes: string[],
  schedules: Array<import("@/lib/db").RequestSchedule | null>,
) {
  const store = getStore();
  const lot = await lots.createBookingLotFromSheet(
    admin,
    sheet(codes.map((c, i) => row(c, `Scheduled item ${c} ${i}`))),
  );
  const { setBookingItemsNcm } = await import("@/lib/services/booking-ncm");
  const items = await store.list("booking_items", {
    filter: { lotId: lot.id },
  });
  await setBookingItemsNcm(
    admin,
    items.map((i) => i.id),
    "7013.37.00",
  );
  await setTestFamily(lot.id);
  await lots.closeBookingLot(admin, lot.id);
  const lineId = (await store.list("product_lines"))[0].id;
  const out = [];
  for (const [i, item] of items.entries()) {
    const request = await svc.openSupplierRequest(admin, {
      itemId: item.id,
      alternativeIds: [],
      quantity: null,
      needs: null,
      searchQuery: null,
      schedule: schedules[i] ?? null,
    });
    await svc.answerSupplierRequest(supplierA, request.id, {
      canDo: "yes",
      price: 2,
      currency: "USD",
      moq: 1000,
      leadTimeDays: 30,
      note: null,
    });
    await svc.decideSupplierRequest(admin, request.id, "approved", null);
    await approveSample(admin, request.id);
    await product.createProductFromRequest(admin, request.id, {
      name: `Produto rodada ${codes[i]}`,
      lineId,
      itemIds: [item.id],
    });
    out.push((await store.get("supplier_requests", request.id))!);
  }
  return { lot, items, requests: out };
}

/*
 * Passo Embalagem (antes "Material de arte"; dono, 17/12/2026):
 * preenchimento em massa da tabela de produtos, a foto do produto liberada
 * ao fornecedor do pedido e o histórico do passo.
 */
const bulk = await import("@/lib/services/step-bulk-fill");
const { stepHistory } = await import("@/lib/services/step-history");
const dieCut = await import("@/lib/services/die-cut-step");
const png = (name: string) =>
  new File(
    [
      Uint8Array.from(
        atob(
          "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
        ),
        (c) => c.charCodeAt(0),
      ),
    ],
    name,
    { type: "image/png" },
  );

/** Pedido de compra do fornecedor A com três produtos. */
async function threeProductOrder(prefix: string) {
  const store = getStore();
  const { requests } = await approvedWith(
    [`${prefix}-1`, `${prefix}-2`, `${prefix}-3`],
    [null, null, null],
  );
  const order = await po.createPurchaseOrder(
    admin,
    requests.map((r) => ({ requestId: r.id, quantity: null })),
  );
  // O contrato antes da Embalagem (dono, 17/12/2026).
  await signPurchaseContract(admin, order.id, supplierA);
  const items = (
    await store.list("order_items", { filter: { orderId: order.id } })
  ).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const reqOf = async (base: string, itemId: string) =>
    (await requirementsOf(order.id)).find(
      (r) => r.key === `${base}__${itemId}`,
    )!;
  return { order, items, reqOf };
}

describe("passo Embalagem: preenchimento em massa", () => {
  it("prazo: o número vale para os marcados, também os já preenchidos", async () => {
    const { order, items, reqOf } = await threeProductOrder("PKN");
    const [a, b, c] = items.map((i) => i.id);
    // O pedido mínimo saiu da Embalagem (dono, 17/12/2026).
    expect(await reqOf("moq_confirmed", a)).toBeUndefined();
    // Prazo fora da regra do quadro Die Cut: recusado, nada gravado.
    await expect(
      bulk.bulkFillLane(supplierA, {
        stepId: "order/art-material",
        orderId: order.id,
        lane: "lead_time_confirmed",
        itemIds: [a, b],
        value: "0",
      }),
    ).rejects.toThrow("invalid_lead_time");
    expect((await reqOf("lead_time_confirmed", a)).status).not.toBe("done");
    // O primeiro já tinha o prazo confirmado.
    await submit(supplierA, order.id, `lead_time_confirmed__${a}`, {
      value: "40",
    });
    const result = await bulk.bulkFillLane(supplierA, {
      stepId: "order/art-material",
      orderId: order.id,
      lane: "lead_time_confirmed",
      itemIds: [a, b, c],
      value: "45",
    });
    // O já preenchido ganha o valor novo (dono, 17/12/2026).
    expect(result).toEqual({ filled: 3, skipped: 0, failed: 0, error: null });
    for (const id of [a, b, c]) {
      const r = await reqOf("lead_time_confirmed", id);
      expect(r).toMatchObject({ status: "done", value: "45" });
      expect(r.submittedByUserId).toBe(supplierA.id);
    }

    // Outra coluna ou outro passo: sem preenchimento em massa.
    await expect(
      bulk.bulkFillLane(supplierA, {
        stepId: "order/art-material",
        orderId: order.id,
        lane: "art",
        itemIds: [a],
        value: "1",
      }),
    ).rejects.toThrow("bulk_lane");

    // Outro fornecedor não vê o pedido.
    const [supplierB] = await getStore().list("users", {
      filter: { email: "supplier.b@china.com" },
    });
    await expect(
      bulk.bulkFillLane(supplierB, {
        stepId: "order/art-material",
        orderId: order.id,
        lane: "lead_time_confirmed",
        itemIds: [a, b, c],
        value: "30",
      }),
    ).rejects.toThrow();
  });

  it("foto em alta: um arquivo, um documento por produto; excluir de um não apaga o dos outros", async () => {
    const store = getStore();
    const { order, items, reqOf } = await threeProductOrder("PKF");
    const ids = items.map((i) => i.id);

    const result = await bulk.bulkFillLane(supplierA, {
      stepId: "order/art-material",
      orderId: order.id,
      lane: "hd_photo",
      itemIds: ids,
      file: png("hd.png"),
    });
    expect(result).toMatchObject({ filled: 3, skipped: 0, failed: 0 });
    const reqs = await Promise.all(ids.map((id) => reqOf("hd_photo", id)));
    const docIds = reqs.map((r) => r.documentId);
    expect(reqs.every((r) => r.status === "done")).toBe(true);
    expect(new Set(docIds).size).toBe(3);
    const docRows = await Promise.all(
      docIds.map((id) => store.get("documents", id!)),
    );
    // O mesmo arquivo, cada documento no item do seu produto.
    expect(new Set(docRows.map((d) => d!.storageKey)).size).toBe(1);
    expect(docRows.map((d) => d!.requirementId)).toEqual(reqs.map((r) => r.id));
    // Só imagem na foto em alta (também ao trocar a que já foi enviada).
    await expect(
      bulk.bulkFillLane(supplierA, {
        stepId: "order/art-material",
        orderId: order.id,
        lane: "hd_photo",
        itemIds: ids,
        file: pdf("x.pdf"),
      }),
    ).rejects.toThrow("mime");

    // Excluir a foto de um produto: o arquivo continua para os outros.
    await dieCut.removeDieCutPhoto(supplierA, order.id, reqs[0].id, docIds[0]!);
    expect((await reqOf("hd_photo", ids[0])).status).toBe("pending");
    expect(await store.statFile(docRows[1]!.storageKey)).not.toBeNull();
    await engine.clearRequirementDocument(supplierA, reqs[1].id);
    expect(await store.statFile(docRows[2]!.storageKey)).not.toBeNull();
    await engine.clearRequirementDocument(supplierA, reqs[2].id);
    // O último a sair leva o arquivo.
    expect(await store.statFile(docRows[2]!.storageKey)).toBeNull();

    // Faca (arquivo): PDF aceito, para os marcados.
    const faca = await bulk.bulkFillLane(supplierA, {
      stepId: "order/art-material",
      orderId: order.id,
      lane: "die_cut",
      itemIds: ids.slice(0, 2),
      file: pdf("faca.pdf"),
    });
    expect(faca).toMatchObject({ filled: 2, skipped: 0, failed: 0 });
    expect((await reqOf("die_cut", ids[2])).status).not.toBe("done");
  });

  it("histórico do passo: o preenchimento em massa aparece produto a produto", async () => {
    const { order, items } = await threeProductOrder("PKH");
    const [a, b] = items.map((i) => i.id);
    await submit(supplierA, order.id, `die_cut__${a}`, { file: "a.pdf" });
    await bulk.bulkFillLane(supplierA, {
      stepId: "order/art-material",
      orderId: order.id,
      lane: "lead_time_confirmed",
      itemIds: [a, b],
      value: "50",
    });
    // Os itens do passo (a tela passa os do passo que quem vê enxerga).
    const { stepProductLanes } = await import("@/lib/step-products");
    const lanes = stepProductLanes("order/art-material")!;
    const reqs = (await requirementsOf(order.id)).filter((r) =>
      lanes.some((l) => r.key.startsWith(`${l}__`)),
    );
    const entries = await stepHistory(reqs);
    expect(entries.map((e) => e.requirement.key).sort()).toEqual(
      [
        `die_cut__${a}`,
        `lead_time_confirmed__${a}`,
        `lead_time_confirmed__${b}`,
      ].sort(),
    );
    expect(entries.every((e) => e.kind === "submit")).toBe(true);
    expect(entries.every((e) => e.actor?.name === supplierA.name)).toBe(true);
    expect(
      entries
        .filter((e) => e.requirement.key.startsWith("lead_time_confirmed__"))
        .map((e) => e.value),
    ).toEqual(["50", "50"]);
  });
});

describe("passo Embalagem: foto da linha para o fornecedor", () => {
  it("a linha do fornecedor usa a foto do item do book, que ele abre; as fotos internas do cadastro seguem fechadas", async () => {
    const store = getStore();
    const { order, items } = await threeProductOrder("PKP");
    const productId = items[0].productId!;
    // Foto do cadastro vinda do book: interna (o fornecedor não abre).
    const { addPhotos } = await import("@/lib/services/sourcing");
    const [photo] = await addPhotos(
      admin,
      { productId },
      [png("embalagem.png")],
      "packaging",
    );
    await store.update("documents", photo.documentId, {
      visibility: "internal",
    });
    const internal = (await store.get("documents", photo.documentId))!;
    expect(await docs.canAccessDocument(supplierA, internal)).toBe(false);

    const { stepProductRows } = await import("@/lib/services/step-products");
    const rowsFor = async (user: User) =>
      stepProductRows({
        user,
        order,
        stepId: "order/art-material",
        requirements: await requirementsOf(order.id),
        mine: () => false,
        waiting: () => false,
        hrefOf: (id) => id,
      });
    const rowOf = async (user: User) =>
      (await rowsFor(user)).find((r) => r.itemId === items[0].id)!;
    // Sem a foto do book, a interna não vai para a linha dele (quebraria).
    expect((await rowOf(supplierA)).photoId).not.toBe(photo.documentId);

    // A foto do item do book da solicitação dele.
    const [request] = await store.list("supplier_requests", {
      filter: { orderId: order.id, productId },
    });
    const bookPhoto = await uploadDocument(admin, png("book.png"), {
      type: "photo",
    });
    await store.update("supplier_requests", request.id, {
      item: { ...request.item, photoDocumentId: bookPhoto.id },
    });

    const supplierRow = await rowOf(supplierA);
    expect(supplierRow.photoId).toBe(bookPhoto.id);
    expect(
      await docs.canAccessDocument(
        supplierA,
        (await store.get("documents", supplierRow.photoId!))!,
      ),
    ).toBe(true);
    // A Wellmix segue com a foto do cadastro.
    const adminRow = await rowOf(admin);
    expect(adminRow.photoId).toBe(photo.documentId);

    // Foto Marketing (dono, 17/12/2026): a arte da variação da Seleção vale
    // para os dois, e os dois a abrem; também no PDF e no Excel do contrato.
    const art = await uploadDocument(admin, png("arte.png"), {
      type: "photo",
      supplierRequestId: request.id,
    });
    const fresh = (await store.get("supplier_requests", request.id))!;
    await store.update("supplier_requests", request.id, {
      variant: {
        key: "PRETO|1",
        variation: "PRETO",
        units: 1,
        pieceCarton: null,
        mix: false,
        selectionGroupId: null,
        ...fresh.variant,
        artDocumentId: art.id,
      },
    });
    expect((await rowOf(supplierA)).photoId).toBe(art.id);
    expect((await rowOf(admin)).photoId).toBe(art.id);
    expect(
      await docs.canAccessDocument(
        supplierA,
        (await store.get("documents", art.id))!,
      ),
    ).toBe(true);
    const { buildOrderDocument } =
      await import("@/lib/services/order-signature");
    const { buildOrderSheet } = await import("@/lib/services/order-sheet");
    const fullOrder = (await store.get("orders", order.id))!;
    const sheet = await buildOrderSheet(
      fullOrder,
      await buildOrderDocument(fullOrder),
      null,
    );
    const line = sheet.items.find((i) =>
      i.description?.includes(items[0].name ?? "~"),
    );
    expect(sheet.items.map((i) => i.photoDocumentId)).toContain(art.id);
    expect(line?.photoDocumentId ?? art.id).toBe(art.id);
  });

  it("a célula concluída leva o que foi preenchido e se pode ser refeita", async () => {
    const { order, items } = await threeProductOrder("PKV");
    const [a] = items.map((i) => i.id);
    await submit(supplierA, order.id, `lead_time_confirmed__${a}`, {
      value: "45",
    });
    const { stepProductRows } = await import("@/lib/services/step-products");
    const rows = await stepProductRows({
      user: supplierA,
      order,
      stepId: "order/art-material",
      requirements: await requirementsOf(order.id),
      mine: () => false,
      waiting: () => false,
      hrefOf: (id) => id,
      cellValueOf: (r) => ({ text: r.value, images: [], file: null }),
      redo: () => true,
    });
    const row = rows.find((r) => r.itemId === a)!;
    expect(row.lanes.lead_time_confirmed).toBe("done");
    expect(row.values.lead_time_confirmed).toEqual({
      text: "45",
      images: [],
      file: null,
    });
    expect(row.redo.lead_time_confirmed).toBe(true);
    // A célula aberta não leva valor.
    expect(row.values.die_cut).toBeUndefined();
  });
});

describe("passo Embalagem: conversa do produto e 1º envio do fornecedor", () => {
  it("a Agência e o Supplier conversam, a Wellmix lê e escreve; o 1º envio fica com a data mais antiga", async () => {
    const store = getStore();
    const { order, items } = await threeProductOrder("PKC");
    const [a, b] = items.map((i) => i.id);
    const users = await store.list("users");
    const agency = users.find((u) => u.email === "agencia@design.com")!;
    await store.update("orders", order.id, { agencyId: agency.partyId });
    const fresh = (await store.get("orders", order.id))!;
    const chat = await import("@/lib/services/product-chat");
    expect(chat.productChatSideOf(supplierA, fresh)).toBe("supplier");
    expect(chat.productChatSideOf(agency, fresh)).toBe("agency");
    expect(chat.productChatSideOf(admin, fresh)).toBe("wellmix");
    const customer = users.find((u) => u.role === "customer")!;
    expect(chat.productChatSideOf(customer, fresh)).toBeNull();
    await expect(chat.productChatView(customer, order.id, a)).rejects.toThrow();

    await chat.postProductChat(supplierA, {
      orderId: order.id,
      orderItemId: a,
      stepId: "order/art-material",
      body: "Faca enviada, confira as medidas",
    });
    await chat.postProductChat(agency, {
      orderId: order.id,
      orderItemId: a,
      stepId: "order/art",
      body: "Recebido",
    });
    await chat.postProductChat(admin, {
      orderId: order.id,
      orderItemId: a,
      stepId: "order/art-material",
      body: "Ok",
    });
    const view = await chat.productChatView(agency, order.id, a);
    expect(view.messages.map((m) => [m.side, m.body])).toEqual([
      ["supplier", "Faca enviada, confira as medidas"],
      ["agency", "Recebido"],
      ["wellmix", "Ok"],
    ]);
    // Cada produto com a sua conversa.
    expect((await chat.productChatView(admin, order.id, b)).messages).toEqual(
      [],
    );
    // O outro lado é avisado; a Wellmix só assiste.
    const notes = await store.list("notifications", {
      filter: { userId: agency.id },
    });
    expect(notes.some((n) => n.link?.includes(`?chat=${a}`))).toBe(true);
    const adminNotes = await store.list("notifications", {
      filter: { userId: admin.id },
    });
    expect(adminNotes.some((n) => n.link?.includes(`?chat=${a}`))).toBe(false);

    // 1º envio do fornecedor: a data do primeiro, mesmo refeito depois.
    await submit(supplierA, order.id, `lead_time_confirmed__${a}`, {
      value: "45",
    });
    const { firstSupplierFills } = await import("@/lib/services/step-products");
    const reqs = await store.list("requirements", {
      filter: { orderId: order.id },
    });
    const first = await firstSupplierFills(fresh, "order/art-material", reqs);
    expect(first.get(a)).toBeTruthy();
    expect(first.has(b)).toBe(false);
  });
});

describe("passo Embalagem: anexo na conversa do produto", () => {
  it("o arquivo abre só para a Wellmix, o Supplier e a Agência do pedido", async () => {
    const store = getStore();
    const { order, items } = await threeProductOrder("PKF");
    const [a] = items.map((i) => i.id);
    const users = await store.list("users");
    const agency = users.find((u) => u.email === "agencia@design.com")!;
    await store.update("orders", order.id, { agencyId: agency.partyId });
    const chat = await import("@/lib/services/product-chat");
    await chat.postProductChat(supplierA, {
      orderId: order.id,
      orderItemId: a,
      stepId: "order/art-material",
      body: "",
      attachment: new File([new Uint8Array([137, 80, 78, 71])], "faca.png", {
        type: "image/png",
      }),
    });
    const view = await chat.productChatView(agency, order.id, a);
    const attachment = view.messages[0].attachment!;
    expect(attachment).toMatchObject({ name: "faca.png", image: true });
    expect(view.messages[0].body).toBe("📎 faca.png");
    const doc = (await store.get("documents", attachment.id))!;
    const { canAccessDocument } = await import("@/lib/services/documents");
    expect(await canAccessDocument(admin, doc)).toBe(true);
    expect(await canAccessDocument(supplierA, doc)).toBe(true);
    expect(await canAccessDocument(agency, doc)).toBe(true);
    const customer = users.find((u) => u.role === "customer")!;
    expect(await canAccessDocument(customer, doc)).toBe(false);
    const broker = users.find((u) => u.role === "broker");
    if (broker) expect(await canAccessDocument(broker, doc)).toBe(false);
    // Sem texto nem arquivo: recusado.
    await expect(
      chat.postProductChat(supplierA, {
        orderId: order.id,
        orderItemId: a,
        stepId: "order/art-material",
        body: " ",
      }),
    ).rejects.toThrow("product_chat_empty");
  });
});
