import { beforeAll, describe, expect, it } from "vitest";
import { setTestFamily } from "./helpers/book-family";
import { withTempStore } from "./setup";
import { xlsxBytes } from "./xlsx-fixture";

/*
 * Seleção de itens e solicitação ao fornecedor (docs/SUPPLIER_REQUESTS.md):
 * a busca por parte da descrição traz os itens dos bookings fechados; a
 * solicitação vai ao fornecedor do item escolhido, que só vê as próprias,
 * responde até a Wellmix decidir; nada de produto nasce aqui.
 */
withTempStore();
const { approveSample } = await import("./helpers/sampling");

const { getStore } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const lots = await import("@/lib/services/booking-lots");
const svc = await import("@/lib/services/supplier-requests");
const { answerTimes, requestTimeline } =
  await import("@/lib/supplier-requests");
const lib = await import("@/lib/supplier-requests");
const { canAccessDocument } = await import("@/lib/services/documents");
type User = import("@/lib/db").User;

let admin: User;
let supplierA: User;
let supplierB: User;
let joao: User;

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
const row = (supplier: string, sku: string, desc: string, qty = "") => [
  "USB",
  supplier,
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
  qty,
];
const file = (rows: string[][]) =>
  new File(
    [xlsxBytes([{ name: "BOOKING", cells: [HEADER, ...rows] }])],
    "b.xlsx",
    {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    },
  );

/** Sobe e fecha um booking do fornecedor (o do cadastro de demonstração). */
async function closedLot(
  supplierName: string,
  rows: string[][],
  family?: string,
) {
  const lot = await lots.createBookingLotFromSheet(admin, file(rows));
  expect(lot.supplierId).toBeTruthy();
  // NCM é obrigatório para fechar (docs/BOOKING.md, "NCM do item").
  const { setBookingItemsNcm } = await import("@/lib/services/booking-ncm");
  const items = await getStore().list("booking_items", {
    filter: { lotId: lot.id },
  });
  await setBookingItemsNcm(
    admin,
    items.map((i) => i.id),
    "7013.37.00",
  );
  await setTestFamily(lot.id, family);
  return lots.closeBookingLot(admin, lot.id);
}

beforeAll(async () => {
  const { users } = await seedDemo();
  admin = users.find((u) => u.email === "admin@wellmix.com")!;
  supplierA = users.find((u) => u.email === "supplier.a@china.com")!;
  supplierB = users.find((u) => u.email === "supplier.b@china.com")!;
  joao = users.find((u) => u.email === "joao@lojista.com")!;
});

describe("seleção de itens e solicitação ao fornecedor", () => {
  it("compara itens parecidos e abre a solicitação ao fornecedor do escolhido", async () => {
    const store = getStore();
    const lotA = await closedLot("Shenzhen Supplier A", [
      row("Shenzhen Supplier A", "A-1", "Glass cup 350ml", "3000"),
      row("Shenzhen Supplier A", "A-2", "Plastic bottle"),
    ]);
    const lotB = await closedLot("Guangzhou Supplier B", [
      row("Guangzhou Supplier B", "B-1", "Cup glass with handle"),
    ]);
    const products = (await store.list("products")).length;

    const found = await svc.listSelectionItems(admin, "glass cup");
    expect(found?.rows.map((r) => r.item.factoryItemCode).sort()).toEqual([
      "A-1",
      "B-1",
    ]);
    const cupA = found!.rows.find((r) => r.item.factoryItemCode === "A-1")!;
    const cupB = found!.rows.find((r) => r.item.factoryItemCode === "B-1")!;

    // Sem quantidade digitada: a da planilha (PURCHASE QTY IN PCS).
    const request = await svc.openSupplierRequest(admin, {
      itemId: cupA.item.id,
      alternativeIds: [cupB.item.id, cupA.item.id],
      quantity: null,
      needs: "Cor âmbar e caixa com a marca",
      searchQuery: "glass cup",
    });
    expect(request).toMatchObject({
      status: "open",
      supplierId: lotA.supplierId,
      quantity: 3000,
      alternativeItemIds: [cupB.item.id],
      needs: "Cor âmbar e caixa com a marca",
    });
    expect(request.item.factoryItemCode).toBe("A-1");
    expect((await store.get("booking_lots", lotA.id))!.status).toBe(
      "in_progress",
    );
    expect((await store.get("booking_lots", lotB.id))!.status).toBe("closed");
    // Nada de produto.
    expect((await store.list("products")).length).toBe(products);
    // O fornecedor recebe o aviso.
    const notes = await store.list("notifications", {
      filter: { userId: supplierA.id, channel: "inapp" },
    });
    expect(
      notes.some((n) => n.link === `/app/supplier-requests/${request.id}`),
    ).toBe(true);

    // Uma solicitação em andamento por item.
    await expect(
      svc.openSupplierRequest(admin, {
        itemId: cupA.item.id,
        alternativeIds: [],
        quantity: 100,
        needs: null,
        searchQuery: null,
      }),
    ).rejects.toThrow("supplier_request_exists");
    // Sem quantidade na planilha nem digitada: recusa.
    await expect(
      svc.openSupplierRequest(admin, {
        itemId: cupB.item.id,
        alternativeIds: [],
        quantity: null,
        needs: null,
        searchQuery: null,
      }),
    ).rejects.toThrow("supplier_request_qty_required");
    const selection = await svc.listSelectionItems(admin, "glass cup");
    expect(
      selection!.rows.find((r) => r.item.id === cupA.item.id)!.activeRequest
        ?.id,
    ).toBe(request.id);

    // Isolamento: o fornecedor dono vê, sem as alternativas; outro não vê.
    const mine = await svc.getSupplierRequest(supplierA, request.id);
    expect(mine?.request.id).toBe(request.id);
    expect(mine?.alternatives).toEqual([]);
    expect(await svc.getSupplierRequest(supplierB, request.id)).toBeNull();
    expect(await svc.listSupplierRequests(supplierB)).toEqual([]);
    expect(
      (await svc.listSupplierRequests(supplierA))!.map((e) => e.request.id),
    ).toEqual([request.id]);
    const wellmixView = await svc.getSupplierRequest(admin, request.id);
    expect(wellmixView!.alternatives.map((a) => a.item.id)).toEqual([
      cupB.item.id,
    ]);
    // Cliente não abre a tela.
    await expect(svc.listSupplierRequests(joao)).rejects.toThrow();
    await expect(
      svc.answerSupplierRequest(supplierB, request.id, {
        canDo: "yes",
        price: 1,
        currency: "USD",
        moq: null,
        leadTimeDays: null,
        note: null,
      }),
    ).rejects.toThrow("not_found");
    // A resposta é do fornecedor: a Wellmix (mesmo admin) não responde por ele.
    await expect(
      svc.answerSupplierRequest(admin, request.id, {
        canDo: "yes",
        price: 1,
        currency: "USD",
        moq: null,
        leadTimeDays: null,
        note: null,
      }),
    ).rejects.toThrow("supplier_request_supplier_only");
    // Antes da resposta, a Wellmix só cancela (não recusa).
    await expect(
      svc.decideSupplierRequest(admin, request.id, "declined", null),
    ).rejects.toThrow("supplier_request_decision_invalid");

    // Resposta: "faz" pede preço; muda até a Wellmix decidir.
    await expect(
      svc.answerSupplierRequest(supplierA, request.id, {
        canDo: "yes",
        price: null,
        currency: null,
        moq: null,
        leadTimeDays: null,
        note: null,
      }),
    ).rejects.toThrow("supplier_request_price_required");
    const answered = await svc.answerSupplierRequest(supplierA, request.id, {
      canDo: "yes",
      price: 1.4,
      currency: "USD",
      moq: 2000,
      leadTimeDays: 45,
      note: "Âmbar sem custo extra",
      incoterm: "EXW",
      tradingCode: "  AMB-200  ",
    });
    expect(answered).toMatchObject({
      status: "answered",
      supplierTradingCode: "AMB-200",
      supplierCanDo: "yes",
      supplierPrice: 1.4,
      supplierMoq: 2000,
      supplierLeadTimeDays: 45,
      supplierIncoterm: "EXW",
    });
    // A resposta entra no histórico; a primeira e a última vêm dele.
    const answerEvents = answered.negotiation!.filter(
      (e) => e.kind === "answer",
    );
    expect(answerEvents).toHaveLength(1);
    expect(answerEvents[0]).toMatchObject({
      side: "supplier",
      canDo: "yes",
      price: 1.4,
      moq: 2000,
      incoterm: "EXW",
      onBehalf: false,
    });
    const times = answerTimes(answered);
    expect(times.first).toBe(answerEvents[0].at);
    expect(times.last).toBe(answered.respondedAt);
    expect(requestTimeline(answered).map((e) => e.kind)).toEqual([
      "opened",
      "answer",
    ]);
    // Fornecedor não decide.
    await expect(
      svc.decideSupplierRequest(supplierA, request.id, "approved", null),
    ).rejects.toThrow();
    const approved = await svc.decideSupplierRequest(
      admin,
      request.id,
      "approved",
      "Seguir",
    );
    expect(approved.status).toBe("approved");
    await expect(
      svc.answerSupplierRequest(supplierA, request.id, {
        canDo: "no",
        price: null,
        currency: null,
        moq: null,
        leadTimeDays: null,
        note: null,
      }),
    ).rejects.toThrow("supplier_request_closed");
    // Decidida, o item pode ter outra solicitação.
    const again = await svc.openSupplierRequest(admin, {
      itemId: cupA.item.id,
      alternativeIds: [],
      quantity: 500,
      needs: null,
      searchQuery: null,
    });
    expect(again.quantity).toBe(500);
  });

  it("tabela da solicitação: a consulta do Supplier e da família, não a de outra família", async () => {
    // Consulta conjunta (dono, 07/12/2026; docs/SUPPLIER_REQUESTS.md): os
    // itens do mesmo Supplier e da mesma família do book entram na mesma
    // consulta, até ela virar pedido; outra família abre outra.
    const lot = await closedLot(
      "Shenzhen Supplier A",
      [
        row("Shenzhen Supplier A", "G-1", "Group mug one"),
        row("Shenzhen Supplier A", "G-2", "Group mug two"),
      ],
      "TEST-G1",
    );
    const other = await closedLot(
      "Shenzhen Supplier A",
      [row("Shenzhen Supplier A", "G-3", "Group mug three")],
      "TEST-G2",
    );
    const items = await getStore().list("booking_items", {
      filter: { lotId: [lot.id, other.id] },
    });
    const open = (code: string) =>
      svc.openSupplierRequest(admin, {
        itemId: items.find((i) => i.factoryItemCode === code)!.id,
        alternativeIds: [],
        quantity: 100,
        needs: null,
        searchQuery: null,
      });
    const first = await open("G-1");
    const second = await open("G-2");
    const third = await open("G-3");
    const ids = (rows: { id: string }[]) => rows.map((r) => r.id);
    expect(second.number).toBe(first.number);
    expect(third.number).not.toBe(first.number);
    expect(ids(await svc.supplierRequestGroup(supplierA, second))).toEqual([
      first.id,
      second.id,
    ]);
    // A Wellmix vê a mesma consulta (a 1ª ganhou o lote com a 2ª: relida);
    // outro fornecedor, nada.
    const firstNow = (await getStore().get("supplier_requests", first.id))!;
    expect(firstNow.batchId).toBe(second.batchId);
    expect(ids(await svc.supplierRequestGroup(admin, firstNow))).toEqual([
      first.id,
      second.id,
    ]);
    expect(ids(await svc.supplierRequestGroup(admin, third))).toEqual([
      third.id,
    ]);
    expect(await svc.supplierRequestGroup(supplierB, firstNow)).toEqual([]);

    // Respostas de antes do histórico: a auditoria guarda cada uma.
    const answer = {
      canDo: "yes" as const,
      price: 2,
      currency: "USD" as const,
      moq: null,
      leadTimeDays: null,
      note: null,
    };
    await svc.answerSupplierRequest(supplierA, first.id, answer);
    const twice = await svc.answerSupplierRequest(supplierA, first.id, {
      ...answer,
      price: 1.9,
    });
    const legacy = await getStore().update("supplier_requests", first.id, {
      negotiation: [],
    });
    const fromAudit = await svc.legacyAnswers([legacy, second]);
    expect(fromAudit.get(first.id)?.map((a) => a.canDo)).toEqual([
      "yes",
      "yes",
    ]);
    expect(fromAudit.has(second.id)).toBe(false);
    expect(twice.negotiation!.filter((e) => e.kind === "answer")).toHaveLength(
      2,
    );
  });

  it("foto do item: o fornecedor dono abre, outro não", async () => {
    const store = getStore();
    const doc = await store.create("documents", {
      orderId: null,
      requestId: null,
      requirementId: null,
      type: "photo",
      name: "p.png",
      mime: "image/png",
      size: 1,
      storageKey: "x",
      version: 1,
      previousDocumentId: null,
      uploadedByUserId: admin.id,
      visibility: "internal",
      productId: null,
      sourcingItemId: null,
      kitId: null,
      imageHash: null,
    });
    const lot = await closedLot("Shenzhen Supplier A", [
      row("Shenzhen Supplier A", "A-9", "Mug ceramic", "100"),
    ]);
    const [item] = await store.list("booking_items", {
      filter: { lotId: lot.id },
    });
    await store.update("booking_items", item.id, { photoDocumentId: doc.id });
    expect(await canAccessDocument(supplierA, doc)).toBe(false);
    await svc.openSupplierRequest(admin, {
      itemId: item.id,
      alternativeIds: [],
      quantity: null,
      needs: null,
      searchQuery: null,
    });
    expect(await canAccessDocument(supplierA, doc)).toBe(true);
    expect(await canAccessDocument(supplierB, doc)).toBe(false);
  });
});

describe("produto da solicitação aprovada", () => {
  /** Dois bookings fechados com um copo cada; solicitação ao A aprovada com o B de alternativa. */
  async function approvedWithAlternative(code: string) {
    const store = getStore();
    const lotA = await closedLot("Shenzhen Supplier A", [
      row("Shenzhen Supplier A", `${code}-A`, `Bottle ${code} 500ml`, "2000"),
    ]);
    const lotB = await closedLot("Guangzhou Supplier B", [
      row("Guangzhou Supplier B", `${code}-B`, `Bottle ${code} slim`),
    ]);
    const [itemA] = await store.list("booking_items", {
      filter: { lotId: lotA.id },
    });
    const [itemB] = await store.list("booking_items", {
      filter: { lotId: lotB.id },
    });
    const request = await svc.openSupplierRequest(admin, {
      itemId: itemA.id,
      alternativeIds: [itemB.id],
      quantity: null,
      needs: "Tampa azul",
      searchQuery: null,
    });
    await svc.answerSupplierRequest(supplierA, request.id, {
      canDo: "yes",
      price: 2.1,
      currency: "USD",
      moq: 1500,
      leadTimeDays: 40,
      note: null,
    });
    await svc.decideSupplierRequest(admin, request.id, "approved", null);
    await approveSample(admin, request.id);
    return { request, itemA, itemB, lotA, lotB };
  }

  it("solicitações ligadas: aprovada uma, a outra pede continuar ou recusar", async () => {
    const store = getStore();
    const pair = async (code: string) => {
      const lotA = await closedLot("Shenzhen Supplier A", [
        row("Shenzhen Supplier A", `${code}-A`, `Jar ${code} 1l`, "2000"),
      ]);
      const lotB = await closedLot("Guangzhou Supplier B", [
        row("Guangzhou Supplier B", `${code}-B`, `Jar ${code} wide`, "2000"),
      ]);
      const [itemA] = await store.list("booking_items", {
        filter: { lotId: lotA.id },
      });
      const [itemB] = await store.list("booking_items", {
        filter: { lotId: lotB.id },
      });
      const open = (itemId: string, alternativeIds: string[]) =>
        svc.openSupplierRequest(admin, {
          itemId,
          alternativeIds,
          quantity: null,
          needs: null,
          searchQuery: null,
        });
      // A lista B de alternativa; B foi aberta sem alternativas (o vínculo
      // vale nos dois sentidos).
      const a = await open(itemA.id, [itemB.id]);
      const b = await open(itemB.id, []);
      await svc.answerSupplierRequest(supplierA, a.id, {
        canDo: "yes",
        price: 2,
        currency: "USD",
        moq: null,
        leadTimeDays: null,
        note: null,
      });
      return { a, b };
    };

    const { a, b } = await pair("LK");
    // Nada aprovado: nenhuma pergunta; o fornecedor não vê ligadas.
    expect(await svc.linkedApprovalFor(admin, b)).toBeNull();
    expect(await svc.linkedSupplierRequests(supplierA, a)).toEqual([]);
    await expect(svc.resolveLinkedRequest(admin, b.id, "keep")).rejects.toThrow(
      "supplier_request_linked_nothing",
    );
    await svc.decideSupplierRequest(admin, a.id, "approved", null);
    await approveSample(admin, a.id);
    const fromA = await svc.linkedSupplierRequests(
      admin,
      (await store.get("supplier_requests", a.id))!,
    );
    expect(fromA.map((l) => [l.request.id, l.askedBy])).toEqual([
      [b.id, a.number],
    ]);
    expect((await svc.linkedApprovalFor(admin, b))?.id).toBe(a.id);
    await expect(
      svc.resolveLinkedRequest(supplierA, b.id, "keep"),
    ).rejects.toThrow();
    // Continuar: a pergunta some e a solicitação segue aberta.
    await svc.resolveLinkedRequest(admin, b.id, "keep");
    const kept = (await store.get("supplier_requests", b.id))!;
    expect(kept.status).toBe("open");
    expect(kept.negotiation?.at(-1)?.kind).toBe("keep");
    expect(await svc.linkedApprovalFor(admin, kept)).toBeNull();

    // Recusar: vai para Recusada mesmo antes da resposta.
    const second = await pair("LD");
    await svc.decideSupplierRequest(admin, second.a.id, "approved", null);
    await approveSample(admin, second.a.id);
    const declined = await svc.resolveLinkedRequest(
      admin,
      second.b.id,
      "decline",
    );
    expect(declined.status).toBe("declined");
    expect(declined.decisionNote).toContain(`nº ${second.a.number}`);
  });

  it("cria o produto fora da vitrine, com a resposta do fornecedor, e liga os itens", async () => {
    const store = getStore();
    const product = await import("@/lib/services/supplier-request-product");
    const { hiddenBookingProductIds, isHiddenByBooking } =
      await import("@/lib/services/booking-visibility");
    const { request, itemA, itemB, lotA, lotB } =
      await approvedWithAlternative("PX");
    const lineId = (await store.list("product_lines"))[0].id;

    // Só aprovada ganha produto.
    const open = await svc.openSupplierRequest(admin, {
      itemId: (
        await store.list("booking_items", { filter: { lotId: lotB.id } })
      )[0].id,
      alternativeIds: [],
      quantity: 10,
      needs: null,
      searchQuery: null,
    });
    await expect(
      product.createProductFromRequest(admin, open.id, {
        name: "X",
        lineId,
        itemIds: [],
      }),
    ).rejects.toThrow("request_product_not_approved");
    await svc.decideSupplierRequest(admin, open.id, "cancelled", null);
    // Fornecedor não cria produto.
    await expect(
      product.createProductFromRequest(supplierA, request.id, {
        name: "X",
        lineId,
        itemIds: [],
      }),
    ).rejects.toThrow();

    // Como na Pre-order aberta de um book fechado, que exige os dois.
    await store.update("supplier_requests", request.id, {
      supplierIncoterm: "FOB",
      item: { ...request.item, packageType: "COLOUR BOX" },
    });
    const created = await product.createProductFromRequest(admin, request.id, {
      name: "Garrafa térmica 500 ml",
      lineId,
      itemIds: [itemB.id],
    });
    expect(created).toMatchObject({
      name: "Garrafa térmica 500 ml",
      supplierId: lotA.supplierId,
      supplierSku: "PX-A",
      // O SKU (REFFORN do Sankhya, código WX) nasce na inclusão no Sankhya,
      // "WX" + CODPROD; o código da fábrica fica no supplierSku (dono,
      // 27/11/2026).
      sku: null,
      active: true,
      // Herda o NCM do item escolhido.
      ncm: "70133700",
    });
    // Ficha mestre com preço, moeda e MOQ da resposta.
    const [master] = await store.list("purchase_sheets", {
      filter: { orderId: created.id },
    });
    expect(master).toMatchObject({ price: 2.1, currency: "USD", moq: 1500 });
    // FOB/EXW e tipo de embalagem vêm sozinhos (dono, 23/12/2026).
    expect(master).toMatchObject({
      incoterm: "FOB",
      packageType: "COLOUR BOX",
    });
    // Itens ligados; fornecedores das alternativas na lista do produto.
    expect((await store.get("booking_items", itemA.id))!.productId).toBe(
      created.id,
    );
    expect((await store.get("booking_items", itemB.id))!.productId).toBe(
      created.id,
    );
    const links = await store.list("product_suppliers", {
      filter: { productId: created.id },
    });
    expect(links.map((l) => l.supplierId).sort()).toEqual(
      [lotA.supplierId, lotB.supplierId].sort(),
    );
    expect(links.find((l) => l.supplierId === lotA.supplierId)).toMatchObject({
      price: 2.1,
      moq: 1500,
      leadTimeDays: 40,
    });
    // Fora da vitrine até liberar.
    expect((await hiddenBookingProductIds()).has(created.id)).toBe(true);
    expect(await isHiddenByBooking(created.id)).toBe(true);
    await expect(
      product.createProductFromRequest(admin, request.id, {
        name: "Outro",
        lineId,
        itemIds: [],
      }),
    ).rejects.toThrow("request_product_exists");
    // Sugestão para associar (outra solicitação do mesmo código): o criado.
    expect(
      (await product.suggestCatalogProducts(request)).some(
        (p) => p.id === created.id,
      ),
    ).toBe(true);
    await product.releaseRequestProduct(admin, request.id);
    expect(await isHiddenByBooking(created.id)).toBe(false);
    expect((await hiddenBookingProductIds()).has(created.id)).toBe(false);

    // CODPROD: sem Sankhya configurado, grava sem conferir; inválido recusa.
    await expect(
      product.setRequestProductErpCode(admin, request.id, "12a"),
    ).rejects.toThrow("request_erp_code_invalid");
    const res = await product.setRequestProductErpCode(
      admin,
      request.id,
      "40123",
    );
    expect(res.checked).toBe(false);
    expect((await store.get("products", created.id))!.sankhyaCode).toBe(
      "40123",
    );
    expect(
      (await store.get("supplier_requests", request.id))!.erpCheckedAt,
    ).toBeNull();
  });

  it("medidas do Book são da peça: vão ao produto; a caixa master fica sem medida e o CBM é o do Book", async () => {
    // Dono, 15/11/2026: com as medidas da peça na caixa master, o CBM da
    // caixa era recalculado pelo volume da peça (0,0016 no lugar de 0,12).
    const store = getStore();
    const product = await import("@/lib/services/supplier-request-product");
    const { request, itemA } = await approvedWithAlternative("PM");
    const lineId = (await store.list("product_lines"))[0].id;
    // Book: peça 10 × 8 × 20 cm; caixa master de 48 peças com 0,12 m³.
    expect([
      itemA.lengthCm,
      itemA.widthCm,
      itemA.heightCm,
      itemA.cbmPerCarton,
    ]).toEqual([10, 8, 20, 0.12]);
    const created = await product.createProductFromRequest(admin, request.id, {
      name: "Garrafa PM 500 ml",
      lineId,
      itemIds: [],
    });
    const saved = (await store.get("products", created.id))!;
    expect([saved.lengthCm, saved.widthCm, saved.heightCm]).toEqual([
      10, 8, 20,
    ]);
    expect([saved.boxLengthCm, saved.boxWidthCm, saved.boxHeightCm]).toEqual([
      null,
      null,
      null,
    ]);
    expect([saved.cbm, saved.masterBoxQty]).toEqual([0.12, 48]);
    const [master] = await store.list("purchase_sheets", {
      filter: { orderId: created.id },
    });
    expect(master.cbmPerCarton).toBe(0.12);
    expect([master.lengthCm, master.widthCm, master.heightCm]).toEqual([
      null,
      null,
      null,
    ]);
  });

  it("associa a um produto existente sem esconder e não toma item de outro produto", async () => {
    const store = getStore();
    const product = await import("@/lib/services/supplier-request-product");
    const { isHiddenByBooking } =
      await import("@/lib/services/booking-visibility");
    const { request, itemB } = await approvedWithAlternative("QZ");
    const existing = (await store.list("products")).find((p) => p.active)!;
    const other = (await store.list("products")).find(
      (p) => p.active && p.id !== existing.id,
    )!;
    await store.update("booking_items", itemB.id, { productId: other.id });
    await expect(
      product.linkRequestToProduct(admin, request.id, {
        productId: existing.id,
        itemIds: [itemB.id],
      }),
    ).rejects.toThrow("request_product_item_taken");
    await store.update("booking_items", itemB.id, { productId: null });
    await store.update("supplier_requests", request.id, {
      productId: null,
      productAction: null,
    });
    const linked = await product.linkRequestToProduct(admin, request.id, {
      productId: existing.id,
      itemIds: [],
    });
    expect(linked.id).toBe(existing.id);
    expect(
      (await store.get("supplier_requests", request.id))!.productAction,
    ).toBe("linked");
    expect(await isHiddenByBooking(existing.id)).toBe(false);
    // Busca no catálogo pelo nome.
    const found = await product.searchCatalogProducts(
      existing.name.split(" ")[0],
    );
    expect(found.some((p) => p.id === existing.id)).toBe(true);
    // Sem credencial do Sankhya, a busca diz que não está configurado.
    expect((await product.searchSankhyaProducts("copo")).status).toBe(
      "not_configured",
    );
  });
});

describe("itens da seleção para o produto", () => {
  it("traz o grupo da seleção, as alternativas de outra solicitação do item e o mesmo código de outros bookings", async () => {
    const store = getStore();
    const product = await import("@/lib/services/supplier-request-product");
    const lotA = await closedLot("Shenzhen Supplier A", [
      row("Shenzhen Supplier A", "SG-1", "Cup SG one", "2000"),
    ]);
    const lotB = await closedLot("Guangzhou Supplier B", [
      row("Guangzhou Supplier B", "SG-2", "Cup SG two"),
    ]);
    const lotC = await closedLot("Guangzhou Supplier B", [
      row("Guangzhou Supplier B", "SG-3", "Cup SG three"),
    ]);
    const lotD = await closedLot("Guangzhou Supplier B", [
      row("Guangzhou Supplier B", "SG-1", "Same code other booking"),
    ]);
    const first = async (lotId: string) =>
      (await store.list("booking_items", { filter: { lotId } }))[0];
    const [itemA, itemB, itemC, itemD] = await Promise.all(
      [lotA, lotB, lotC, lotD].map((l) => first(l.id)),
    );
    // Solicitação sem alternativas, aprovada.
    const request = await svc.openSupplierRequest(admin, {
      itemId: itemA.id,
      alternativeIds: [],
      quantity: 10,
      needs: null,
      searchQuery: null,
    });
    await svc.answerSupplierRequest(supplierA, request.id, {
      canDo: "yes",
      price: 1.5,
      currency: "USD",
      moq: 2400,
      leadTimeDays: 30,
      note: null,
    });
    await svc.decideSupplierRequest(admin, request.id, "approved", null);
    await approveSample(admin, request.id);
    // Depois, a escolha do grupo abre outra solicitação do mesmo item.
    await svc.openSupplierRequest(admin, {
      itemId: itemA.id,
      alternativeIds: [itemB.id],
      quantity: 10,
      needs: null,
      searchQuery: null,
    });
    await store.create("selection_groups", {
      status: "requested",
      itemIds: [itemA.id, itemC.id],
      chosenItemId: itemA.id,
      quantity: 10,
      needs: null,
      supplierRequestId: null,
      requestedAt: null,
      createdByUserId: admin.id,
      updatedByUserId: null,
    });
    const saved = (await store.get("supplier_requests", request.id))!;
    const choices = await product.requestItemChoices(saved, "");
    expect(choices.suggested.map((c) => c.item.id)).toEqual([
      itemA.id,
      itemC.id,
      itemB.id,
    ]);
    // Sem busca: o mesmo código da fábrica de outro booking.
    expect(choices.found.map((c) => c.item.id)).toEqual([itemD.id]);
    // A solicitação cancelada (escolha que a Seleção trocou) não junta as
    // alternativas dela ao produto (dono, 10/12/2026).
    const { id: _id, ...copy } = saved;
    void _id;
    await store.create("supplier_requests", {
      ...copy,
      status: "cancelled",
      alternativeItemIds: [itemD.id],
    });
    const after = await product.requestItemChoices(saved, "");
    expect(after.suggested.map((c) => c.item.id)).not.toContain(itemD.id);
  });
});

describe("regras puras", () => {
  it("condições combinadas: a contraproposta aceita vale; a recusada não", async () => {
    const { agreedConditions } =
      await import("@/lib/services/supplier-request-product");
    const base = {
      item: { price: 2, currency: "USD", moq: 1000, incoterm: "FOB" },
      supplierCanDo: "yes",
      supplierPrice: 1.8,
      supplierCurrency: "USD",
      supplierMoq: 1500,
      supplierIncoterm: "FOB",
      supplierLeadTimeDays: 30,
    };
    const answer = {
      id: "a",
      kind: "answer",
      side: "supplier",
      at: "2026-11-01T10:00:00.000Z",
      canDo: "yes",
      price: 1.8,
      currency: "USD",
      moq: 1500,
      incoterm: "FOB",
      leadTimeDays: 30,
    };
    const proposal = {
      id: "p",
      kind: "proposal",
      side: "wellmix",
      at: "2026-11-01T11:00:00.000Z",
      price: 1.6,
      moq: 2000,
    };
    const accept = (kind: string) => ({
      id: kind,
      kind,
      side: "supplier",
      at: "2026-11-01T12:00:00.000Z",
    });
    const of = (negotiation: unknown[]) =>
      agreedConditions({ ...base, negotiation } as never);
    expect(of([answer, proposal, accept("accept")])).toMatchObject({
      price: 1.6,
      moq: 2000,
      leadTimeDays: 30,
    });
    expect(of([answer, proposal, accept("reject")])).toMatchObject({
      price: 1.8,
      moq: 1500,
    });
    expect(of([])).toMatchObject({ price: 1.8, currency: "USD", moq: 1500 });
  });

  it("linha do tempo e respostas antigas (sem passo no histórico)", () => {
    const legacy = {
      id: "r1",
      createdAt: "2026-11-01T10:00:00.000Z",
      updatedAt: "2026-11-01T10:00:00.000Z",
      number: 1,
      status: "approved",
      quantity: 10,
      respondedAt: "2026-11-01T11:00:00.000Z",
      respondedByUserId: "u",
      supplierCanDo: "yes",
      supplierPrice: 2,
      supplierCurrency: "USD",
      supplierMoq: null,
      supplierLeadTimeDays: null,
      supplierNote: null,
      decidedAt: "2026-11-01T12:00:00.000Z",
      decisionNote: "ok",
      productLinkedAt: "2026-11-01T13:00:00.000Z",
      productAction: "created",
      negotiation: [
        {
          id: "m",
          at: "2026-11-01T10:30:00.000Z",
          kind: "message",
          side: "wellmix",
          byUserId: "u",
          text: "oi",
        },
      ],
    } as unknown as Parameters<typeof requestTimeline>[0];
    expect(requestTimeline(legacy).map((e) => e.kind)).toEqual([
      "opened",
      "message",
      "answer",
      "decided",
      "product",
    ]);
    // Quem executou cada passo (dono, 16/12/2026): abaixo da data e hora.
    const withActors = {
      ...legacy,
      createdByUserId: "owner",
      respondedByUserId: "sup",
      decidedByUserId: "boss",
      productLinkedByUserId: "cad",
    } as typeof legacy;
    expect(requestTimeline(withActors).map((e) => e.byUserId)).toEqual([
      "owner",
      "u",
      "sup",
      "boss",
      "cad",
    ]);
    expect(answerTimes(legacy)).toEqual({
      first: "2026-11-01T11:00:00.000Z",
      last: "2026-11-01T11:00:00.000Z",
    });
    expect(answerTimes({ negotiation: [], respondedAt: null })).toEqual({
      first: null,
      last: null,
    });
  });

  it("condições: iniciais do booking, finais a última proposta enviada", () => {
    const ev = (
      kind: string,
      at: string,
      fields: Record<string, unknown> = {},
    ) => ({
      id: kind + at,
      at,
      kind,
      side: kind === "proposal" ? "wellmix" : "supplier",
      byUserId: "u",
      ...fields,
    });
    const base = {
      item: { price: 1.25, currency: "USD", moq: 1000, incoterm: "FOB" },
      supplierCanDo: "yes",
      supplierPrice: 1.3,
      supplierCurrency: "USD",
      supplierMoq: 2000,
      supplierLeadTimeDays: 45,
      supplierIncoterm: "EXW",
      negotiation: [
        ev("answer", "1", {
          canDo: "yes",
          price: 1.4,
          currency: "USD",
          moq: 2000,
          incoterm: "EXW",
          leadTimeDays: 45,
        }),
      ],
    } as unknown as Parameters<typeof lib.finalConditions>[0];
    expect(lib.initialConditions(base)).toEqual({
      price: 1.25,
      currency: "USD",
      moq: 1000,
      incoterm: "FOB",
      leadTimeDays: null,
    });
    expect(lib.finalConditions(base)).toMatchObject({
      price: 1.4,
      incoterm: "EXW",
      state: "answer",
    });
    // Contraproposta só de preço: o resto continua o da resposta.
    const proposed = {
      ...base,
      negotiation: [...base.negotiation!, ev("proposal", "2", { price: 1.3 })],
    } as typeof base;
    expect(lib.finalConditions(proposed)).toMatchObject({
      price: 1.3,
      moq: 2000,
      incoterm: "EXW",
      state: "pending",
    });
    // Recusada: continua a última enviada (a contraproposta), recusada.
    expect(
      lib.finalConditions({
        ...proposed,
        negotiation: [...proposed.negotiation!, ev("reject", "3")],
      } as typeof base),
    ).toMatchObject({ price: 1.3, state: "rejected" });
    expect(
      lib.finalConditions({
        ...proposed,
        negotiation: [...proposed.negotiation!, ev("accept", "3")],
      } as typeof base),
    ).toMatchObject({ price: 1.3, state: "accepted" });
    expect(
      lib.finalConditions({
        ...proposed,
        negotiation: [
          ...proposed.negotiation!,
          ev("counter", "3", { price: 1.35, currency: "USD" }),
        ],
      } as typeof base),
    ).toMatchObject({ price: 1.35, state: "counter" });
    // Nota da Wellmix com o Incoterm (16/12/2026): troca só o Incoterm do
    // combinado, sem mudar a situação; a nota sem Incoterm não muda nada.
    const accepted = {
      ...proposed,
      negotiation: [...proposed.negotiation!, ev("accept", "3")],
    } as typeof base;
    expect(
      lib.finalConditions({
        ...accepted,
        negotiation: [
          ...accepted.negotiation!,
          ev("terms", "4", { incoterm: "FOB" }),
        ],
      } as typeof base),
    ).toMatchObject({
      price: 1.3,
      moq: 2000,
      incoterm: "FOB",
      state: "accepted",
    });
    expect(
      lib.finalConditions({
        ...accepted,
        negotiation: [...accepted.negotiation!, ev("terms", "4")],
      } as typeof base),
    ).toMatchObject({ incoterm: "EXW", state: "accepted" });
    // Sem resposta: nada.
    expect(
      lib.finalConditions({
        ...base,
        supplierCanDo: null,
        negotiation: [],
      } as typeof base),
    ).toBeNull();
    // Resposta antiga (sem passo no histórico): a atual.
    expect(
      lib.finalConditions({ ...base, negotiation: [] } as typeof base),
    ).toMatchObject({ price: 1.3, state: "answer" });
  });

  it("respostas antigas: a auditoria dá a 1ª e a última", () => {
    const old = {
      createdAt: "2026-11-11T13:49:59.000Z",
      status: "approved",
      quantity: 3000,
      respondedAt: "2026-11-11T15:00:21.000Z",
      supplierCanDo: "yes",
      supplierPrice: 1.5,
      negotiation: [],
    } as unknown as Parameters<typeof requestTimeline>[0];
    const audit = [
      { at: "2026-11-11T14:55:52.000Z", canDo: "yes" as const },
      { at: "2026-11-11T15:00:21.600Z", canDo: "yes" as const },
    ];
    expect(
      answerTimes(
        old,
        audit.map((a) => a.at),
      ),
    ).toEqual({
      first: "2026-11-11T14:55:52.000Z",
      last: "2026-11-11T15:00:21.600Z",
    });
    const answers = requestTimeline(old, audit).filter(
      (e) => e.kind === "answer",
    );
    expect(answers).toHaveLength(2);
    expect(answers[0].event?.price).toBeUndefined();
    expect(answers[1].event?.price).toBe(1.5);
  });

  it("busca por parte das palavras e sugere parecidos", () => {
    const text = lib.itemSearchText({
      description: "Copo de Vidro 350ml",
      productName: null,
      factoryItemCode: "GL-01",
      itemNumber: null,
      material: "glass",
      packageType: null,
      colorAssortment: null,
    });
    expect(lib.matchesItemSearch(text, lib.searchWords("vidro cop"))).toBe(
      true,
    );
    expect(lib.matchesItemSearch(text, lib.searchWords("vidro garrafa"))).toBe(
      false,
    );
    expect(
      lib.similarQuery({
        description: "Copo de Vidro 350ml",
        productName: null,
      }),
    ).toBe("copo vidro");
  });

  it("converte para US$ e decide o que vale em cada situação", () => {
    expect(lib.priceInUsd(7, "RMB", 7)).toBe(1);
    expect(lib.priceInUsd(2, "USD", null)).toBe(2);
    expect(lib.priceInUsd(2, "EUR", 7)).toBeNull();
    expect(lib.supplierRequestDecisions("open", null)).toEqual(["cancelled"]);
    expect(lib.supplierRequestDecisions("answered", "yes")).toEqual([
      "approved",
      "declined",
    ]);
    expect(lib.supplierRequestDecisions("answered", "no")).toEqual([
      "declined",
    ]);
    expect(lib.supplierRequestDecisions("approved", "yes")).toEqual([]);
  });
});

describe("seleção: rascunhos, filtros e grupo", () => {
  it("mostra o rascunho, filtra por status, fornecedor, período e origem e abre um grupo por ids", async () => {
    const closed = await closedLot("Shenzhen Supplier A", [
      row("Shenzhen Supplier A", "Z-1", "Zebra mug enamel"),
    ]);
    const draft = await lots.createBookingLotFromSheet(
      admin,
      file([row("Guangzhou Supplier B", "Z-2", "Zebra mug steel")]),
    );
    expect(draft.status).toBe("draft");
    // O Fornecedor da Seleção é o Supplier do book (dono, 25/11/2026), não a
    // fábrica: os dois books com o Supplier digitado na importação.
    await getStore().update("booking_lots", closed.id, {
      supplierName: "Home In Trading Co., Ltd.",
    });
    await getStore().update("booking_lots", draft.id, {
      supplierName: "Ocean Supplier",
    });
    const none = {
      statuses: [],
      from: null,
      to: null,
      supplierId: null,
      origin: null,
    };

    const all = await svc.listSelectionItems(admin, "zebra", {
      filters: none,
    });
    expect(all!.rows.map((r) => r.item.factoryItemCode).sort()).toEqual([
      "Z-1",
      "Z-2",
    ]);
    expect(all!.suppliers.map((s) => s.id)).toEqual(
      expect.arrayContaining(["Home In Trading Co., Ltd.", "Ocean Supplier"]),
    );
    // A fábrica do book (Guangzhou Supplier B, sem Supplier próprio aqui)
    // não vira o Supplier dele: o rótulo da linha é o Supplier digitado. (Ela
    // aparece nas opções só porque é o Supplier de outros books deste
    // arquivo, fechados com ela; docs/SUPPLIER_PRIMACY.md.)
    expect(all!.rows.map((r) => r.supplierLabel).sort()).toEqual([
      "Home In Trading Co., Ltd.",
      "Ocean Supplier",
    ]);

    const closedOnly = await svc.listSelectionItems(admin, "zebra", {
      filters: { ...none, statuses: ["closed"] },
    });
    expect(closedOnly!.rows.map((r) => r.item.factoryItemCode)).toEqual([
      "Z-1",
    ]);
    const bySupplier = await svc.listSelectionItems(admin, "zebra", {
      // Pelo nome, sem pontuação nem "Co., Ltd.".
      filters: { ...none, supplierId: "ocean supplier co ltd" },
    });
    expect(bySupplier!.rows.map((r) => r.item.factoryItemCode)).toEqual([
      "Z-2",
    ]);
    const inOctober = await svc.listSelectionItems(admin, "zebra", {
      filters: { ...none, from: "2026-10-13", to: "2026-10-13" },
    });
    expect(inOctober!.rows).toHaveLength(2);
    const later = await svc.listSelectionItems(admin, "zebra", {
      filters: { ...none, from: "2026-10-14", to: null },
    });
    expect(later!.rows).toHaveLength(0);
    const origin = closedOnly!.rows[0].lot.origin;
    if (origin) {
      const byOrigin = await svc.listSelectionItems(admin, "zebra", {
        filters: { ...none, origin: origin.toUpperCase() },
      });
      expect(byOrigin!.rows.every((r) => r.lot.origin === origin)).toBe(true);
    }
    // Busca pelo nome do fornecedor também acha.
    const byName = await svc.listSelectionItems(admin, "zebra guangzhou", {
      filters: none,
    });
    expect(byName!.rows.map((r) => r.item.factoryItemCode)).toEqual(["Z-2"]);

    // Grupo: só os ids pedidos, sem os filtros.
    const ids = all!.rows.map((r) => r.item.id);
    const group = await svc.listSelectionItems(admin, "", {
      ids,
      filters: { ...none, statuses: ["cancelled"] },
    });
    expect(group!.rows.map((r) => r.item.id).sort()).toEqual([...ids].sort());

    // O rascunho não vira solicitação.
    const draftItem = all!.rows.find((r) => r.item.factoryItemCode === "Z-2")!;
    await expect(
      svc.openSupplierRequest(admin, {
        itemId: draftItem.item.id,
        alternativeIds: [],
        quantity: 100,
        needs: null,
        searchQuery: null,
      }),
    ).rejects.toThrow("supplier_request_lot_not_closed");
  });
});

describe("responsável pelo booking (para quem vão as solicitações)", () => {
  it("a solicitação vai ao Supplier com login; sem ele, a ninguém; cliente não pode ser", async () => {
    const store = getStore();
    const { PARTY_EXTRA_DEFAULTS } = await import("@/lib/db/schema");
    const trading = await store.create("parties", {
      ...PARTY_EXTRA_DEFAULTS,
      type: "trading",
      name: "Trading Ningbo",
      country: "CN",
      email: null,
      phone: null,
      taxId: null,
      notes: null,
      active: true,
      city: "Ningbo",
      contactName: null,
      wechat: null,
      operationMode: null,
      radar: null,
    });
    const lot = await closedLot("Shenzhen Supplier A", [
      row("Shenzhen Supplier A", "T-1", "Trading mug one"),
      row("Shenzhen Supplier A", "T-2", "Trading mug two"),
    ]);
    // Cliente não é responsável de booking.
    await expect(
      lots.setBookingLotPartner(admin, lot.id, "cliente-joao"),
    ).rejects.toThrow("booking_partner_invalid");
    // Só a Wellmix com a tela Booking muda.
    await expect(
      lots.setBookingLotPartner(supplierA, lot.id, trading.id),
    ).rejects.toThrow();
    await lots.setBookingLotPartner(admin, lot.id, trading.id);
    expect(
      lots.bookingRecipientId((await store.get("booking_lots", lot.id))!),
    ).toBe(trading.id);

    const items = await store.list("booking_items", {
      filter: { lotId: lot.id },
    });
    const open = (code: string) =>
      svc.openSupplierRequest(admin, {
        itemId: items.find((i) => i.factoryItemCode === code)!.id,
        alternativeIds: [],
        quantity: 100,
        needs: null,
        searchQuery: null,
      });
    // Supplier sem login (dono, 04/12/2026; docs/SUPPLIER_PRIMACY.md): a
    // consulta não sai até o login existir.
    await expect(open("T-1")).rejects.toThrow("book_supplier_no_login");
    const { createPortalLogin } = await import("@/lib/services/portal-access");
    await createPortalLogin(admin, {
      partyId: trading.id,
      email: "trading-ningbo",
      name: "Trading Ningbo",
      role: "supplier",
      locale: "en",
      password: "senha-provisoria",
    });
    const toTrading = await open("T-1");
    expect(toTrading.supplierId).toBe(trading.id);
    // O fornecedor do booking não vê a solicitação do responsável.
    expect(await svc.getSupplierRequest(supplierA, toTrading.id)).toBeNull();

    // Vazio: a consulta nunca vai para a fábrica por falta do Supplier.
    await lots.setBookingLotPartner(admin, lot.id, null);
    await expect(open("T-2")).rejects.toThrow("book_supplier_required");
  });
});

describe("Seleção de itens: o melhor caso pelo custo por peça", () => {
  it("retrato antigo (sem a previsão do Sankhya) não entra", () => {
    expect(
      lib.bestCostItem([
        {
          id: "x",
          analysis: { costBrl: 1, minimumBrl: 2 },
        } as unknown as Parameters<typeof lib.bestCostItem>[0][number],
      ]),
    ).toBeNull();
  });

  type Item = Parameters<typeof lib.bestCostItem>[0][number];
  const item = (
    id: string,
    costBrl: number | null,
    minimumBrl: number | null,
  ) =>
    ({
      id,
      analysis:
        costBrl === null && minimumBrl === null
          ? null
          : { source: "price_forecast", costBrl, minimumBrl },
    }) as unknown as Item;

  it("destaca o menor custo da previsão de preço, mesmo com venda prevista maior", () => {
    expect(
      lib.bestCostItem([
        item("a", 10, 18),
        item("b", 9, 20),
        item("c", null, null),
      ]),
    ).toBe("b");
  });

  it("sem custo calculado, nenhum destaque", () => {
    expect(lib.bestCostItem([item("a", null, null)])).toBeNull();
  });
});
