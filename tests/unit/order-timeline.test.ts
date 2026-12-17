import { beforeAll, describe, expect, it } from "vitest";
import { setTestFamily } from "./helpers/book-family";
import { withTempStore } from "./setup";
import { approveMilestones } from "./helpers/approvals";
import { xlsxBytes } from "./xlsx-fixture";

/*
 * Linha do tempo "Etapas do pedido" do operador da Wellmix (pedido do dono,
 * 14/11/2026): só as tarefas que cabem ao login, tarefa a tarefa, inclusive
 * dentro das etapas e das subetapas compartilhadas. As liberadas ficam em
 * destaque; as que ainda esperam outro item ou a etapa começar, em cinza. A
 * etapa sai da lista quando o login conclui a última tarefa dele, mesmo com
 * outros ainda pendentes; o que foi feito continua no pedido. O
 * administrador vê tudo.
 */
withTempStore();
const { approveSample } = await import("./helpers/sampling");

const { signPurchaseContract } = await import("./helpers/contract");
const { getStore } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const lots = await import("@/lib/services/booking-lots");
const svc = await import("@/lib/services/supplier-requests");
const product = await import("@/lib/services/supplier-request-product");
const po = await import("@/lib/services/purchase-order");
const f = await import("@/lib/services/import-flow");
const art = await import("@/lib/services/artwork");
const engine = await import("@/lib/workflow/engine");
const tl = await import("@/lib/services/order-timeline");
const { loadRoutingContext, internalRoute } =
  await import("@/lib/services/cert-art-routing");
const { sheetProgress } = await import("@/lib/services/purchase-sheet");
const { uploadDocument } = await import("@/lib/services/documents");
const { ORDER_PART_KEYS, ORDER_PART_STAGE } = await import("@/lib/order-parts");
const { baseKeyOf } = await import("@/lib/purchase-lanes");
type User = import("@/lib/db").User;
type Order = import("@/lib/db").Order;
type Requirement = import("@/lib/db").Requirement;

let admin: User;
let supplierA: User;
/** Comprador, responsável interno (analista) do primeiro pedido. */
let buyer: User;
/** Outro Comprador, sem pedido dele. */
let otherBuyer: User;
/** Designer da Wellmix, designer do primeiro pedido. */
let designer: User;
/** Cadastro: NCM e ficha mestre. */
let catalog: User;
/** Certificadora (o certificado da raia do pedido de compra). */
let ocp: User;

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
const row = (sku: string) => [
  "USB",
  "Shenzhen Supplier A",
  "2026.10.13",
  sku,
  `Glass jar ${sku}`,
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

/** Pedido de compra de um produto aprovado (linha que exige certificação). */
async function purchaseOrder(sku: string, owner: User): Promise<Order> {
  const store = getStore();
  const lot = await lots.createBookingLotFromSheet(
    admin,
    new File(
      [xlsxBytes([{ name: "BOOKING", cells: [HEADER, row(sku)] }])],
      `${sku}.xlsx`,
      {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      },
    ),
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
  // As certificações exigidas vêm da família do grupo (dono, 03/12/2026).
  const certFamilies = new Set(
    (await store.list("product_families"))
      .filter((f) => f.requiredCertifications?.length)
      .map((f) => f.code),
  );
  const line = (await store.list("product_lines")).find(
    (l) => l.familyCode && certFamilies.has(l.familyCode),
  )!;
  const request = await svc.openSupplierRequest(admin, {
    itemId: items[0].id,
    alternativeIds: [],
    quantity: null,
    needs: null,
    searchQuery: null,
  });
  await svc.answerSupplierRequest(supplierA, request.id, {
    canDo: "yes",
    price: 1.1,
    currency: "USD",
    moq: 1000,
    leadTimeDays: 30,
    note: null,
  });
  await svc.decideSupplierRequest(admin, request.id, "approved", null);
  await approveSample(admin, request.id);
  await product.createProductFromRequest(admin, request.id, {
    name: `Produto ${sku}`,
    lineId: line.id,
    itemIds: [items[0].id],
  });
  const order = await po.createPurchaseOrder(admin, [
    { requestId: request.id, quantity: null },
  ]);
  // Pedido de antes de 17/12/2026: com a validação da arte pela Wellmix (o
  // pedido novo não a tem; a linha do tempo segue valendo para os antigos).
  for (const art of (
    await store.list("requirements", { filter: { orderId: order.id } })
  ).filter((r) => r.key.startsWith("art__")))
    await store.create("requirements", {
      ...art,
      id: undefined,
      key: `art_review__${art.key.slice("art__".length)}`,
      label: "Validação da arte pela Wellmix",
      type: "approval",
      role: "operator",
    } as never);
  return store.update("orders", order.id, { ownerUserId: owner.id });
}

const pdf = (name: string) =>
  new File([new Uint8Array([0x25, 0x50, 0x44, 0x46])], name, {
    type: "application/pdf",
  });

async function requirementOf(order: Order, base: string): Promise<Requirement> {
  return (
    await getStore().list("requirements", { filter: { orderId: order.id } })
  ).find((r) => baseKeyOf(r.key) === base)!;
}

/** Envia um item do pedido com um arquivo (a faca, a foto, a arte...). */
async function submit(
  user: User,
  order: Order,
  base: string,
  /** Item de texto (pedido mínimo, prazo): o valor no lugar do arquivo. */
  value?: string,
) {
  const req = await requirementOf(order, base);
  if (value !== undefined) {
    await engine.submitRequirement(user, req.id, { value });
    return;
  }
  const documentId = (
    await uploadDocument(user, pdf(`${base}.pdf`), {
      orderId: order.id,
      requirementId: req.id,
      type: "attachment",
    })
  ).id;
  await engine.submitRequirement(user, req.id, { value: null, documentId });
}

/** Mesmas entradas da tela do pedido para a linha do tempo do login. */
async function timelineOf(user: User, orderId: string) {
  const store = getStore();
  const order = (await store.get("orders", orderId))!;
  const requirements = await store.list("requirements", {
    filter: { orderId },
  });
  // Fase 5g: os grupos de itens no lugar das etapas (como a tela do pedido).
  const { itemGroupsOf } = await import("@/lib/order-groups");
  const { orderRelease } = await import("@/lib/services/order-milestones");
  const stages = itemGroupsOf(
    order,
    requirements,
    (await orderRelease(orderId))?.release.states ?? new Map(),
    await store.list("order_milestones", { filter: { orderId } }),
  ).filter((s) => s.key !== "SUPPLIER_PAYMENT");
  const sheet = await sheetProgress(order);
  const artwork = art.canFixArt(user, order)
    ? await art.artworkView(user, order)
    : null;
  const mine = await tl.myOrderTimeline(user, {
    order,
    groups: stages,
    requirements,
    certSteps: await f.importFlowView(user, order, "certification"),
    importSteps: await f.importFlowView(user, order),
    sheetMissing: sheet ? sheet.missing.length : null,
    productionOpen: false,
    artIssues: artwork?.items.flatMap((i) => i.issues) ?? [],
    supplierPaymentOpen: false,
    receivingOpen: false,
  });
  return { stages, mine };
}

/** As linhas que o login vê: etapa → itens abertos dele, subetapas e contagem. */
async function rowsOf(user: User, order: Order) {
  const { stages, mine } = await timelineOf(user, order.id);
  const out: Record<
    string,
    {
      open: string[];
      later: string[];
      parts: string[];
      progress: ReturnType<typeof tl.myProgress>;
    }
  > = {};
  for (const stage of stages) {
    const partKeys = ORDER_PART_KEYS.filter(
      (k) => ORDER_PART_STAGE[k] === stage.key,
    );
    const r = tl.myStageRow(mine, stage, partKeys);
    if (r)
      out[stage.key] = {
        open: r.open.map((x) => baseKeyOf(x.key)).sort(),
        later: r.later.map((x) => baseKeyOf(x.key)).sort(),
        parts: [...r.parts],
        progress: r.progress,
      };
  }
  return out;
}

const fresh = async (order: Order) =>
  (await getStore().get("orders", order.id))!;

beforeAll(async () => {
  const { users } = await seedDemo();
  const by = (email: string) => users.find((u) => u.email === email)!;
  admin = by("admin@wellmix.com");
  supplierA = by("supplier.a@china.com");
  ocp = by("ocp@certifica.com");
  // Linha do tempo com a reconferência no pedido (NCM, MOQ e prazo à mão;
  // dono, 15/12/2026, o padrão fecha sozinho: tests/unit/portal-test-copy).
  const { setSetting } = await import("@/lib/settings");
  await setSetting("orderRecheckNcm", true);
  await setSetting("orderRecheckMoqLeadTime", true);
  const store = getStore();
  const wellmixLogin = (name: string, functions: string[]) =>
    store.create("users", {
      email: `${name}@wellmix.com`,
      name,
      role: "operator",
      partyId: null,
      locale: "pt",
      passwordHash: null,
      active: true,
      importerId: null,
      functions,
    } as never);
  buyer = await wellmixLogin("comprador", ["buyer"]);
  otherBuyer = await wellmixLogin("usuario", ["buyer"]);
  designer = await wellmixLogin("designer", ["designer"]);
  catalog = await wellmixLogin("cadastro", ["catalog"]);
});

describe("quem vê só as próprias tarefas", () => {
  it("o operador da Wellmix; o administrador continua vendo a linha inteira", () => {
    for (const user of [buyer, otherBuyer, designer, catalog])
      expect(tl.timelineMineOnly(user)).toBe(true);
    expect(tl.timelineMineOnly(admin)).toBe(false);
  });
});

describe("pedido do Comprador, com designer da Wellmix e parceiros", () => {
  let order: Order;
  beforeAll(async () => {
    order = await purchaseOrder("TL-1", buyer);
    await art.assignDesigner(admin, order.id, designer.id);
    order = await fresh(order);
  });

  it("no início: cada login vê as tarefas dele, as liberadas em destaque e as futuras em cinza", async () => {
    const rows = await rowsOf(buyer, order);
    // A numeração e a ordem continuam as do pedido; só as etapas com tarefa dele.
    expect(Object.keys(rows)).toEqual([
      "ORDER_CREATED",
      "PREPARATION",
      "PACKAGING",
      "INSPECTION",
      "SHIPPING",
    ]);
    // Certificação: só validar a arte com o selo, depois. O memorial e o
    // selo são da certificadora (OCP) do pedido (dono, 14/11/2026).
    expect(rows.ORDER_CREATED).toEqual({
      open: [],
      later: [],
      parts: ["certification"],
      progress: { status: "pending", percent: 0, done: 0, total: 1 },
    });
    // A validação da arte espera a arte: em cinza; a ficha de compra, liberada.
    // Não há aprovação do material de arte (dono, 05/12/2026).
    // O memorial de certificação da Wellmix corre junto (dono, 06/12/2026).
    expect(rows.PREPARATION).toEqual({
      open: ["cert_memorial_item"],
      later: ["art_review"],
      parts: ["sheet"],
      progress: { status: "active", percent: 0, done: 0, total: 3 },
    });
    // O contrato antes da Embalagem (dono, 17/12/2026): o pedido de
    // amostras já está liberado.
    expect(rows.PACKAGING).toMatchObject({
      open: ["sample_order"],
      later: [],
    });
    // Etapas que não começaram: só o que é dele, em cinza.
    expect(rows.INSPECTION).toMatchObject({
      later: ["inspection_sheet_approved"],
      progress: { status: "pending" },
    });
    expect(rows.SHIPPING).toMatchObject({
      parts: ["import"],
      progress: { status: "pending" },
    });
    expect(await rowsOf(catalog, order)).toEqual({
      PREPARATION: {
        open: ["ncm_validated", "sheet_complete"],
        later: [],
        parts: [],
        progress: { status: "active", percent: 0, done: 0, total: 2 },
      },
    });
    // O designer: a arte espera a faca; aplicar o selo, o selo.
    expect(await rowsOf(designer, order)).toEqual({
      ORDER_CREATED: {
        open: [],
        later: [],
        parts: ["certification"],
        progress: { status: "pending", percent: 0, done: 0, total: 1 },
      },
      PREPARATION: {
        open: [],
        later: ["art", "art_final"],
        parts: [],
        progress: { status: "pending", percent: 0, done: 0, total: 2 },
      },
    });
    // Outro Comprador, sem pedido dele: nada; nem o que é de outros perfis.
    expect(await rowsOf(otherBuyer, order)).toEqual({});
  });

  it("die cut e foto em alta enviados: a arte fica liberada para o designer do pedido, sem aprovação do material", async () => {
    // O contrato antes da Embalagem (dono, 17/12/2026).
    await signPurchaseContract(admin, order.id, supplierA);
    await submit(supplierA, order, "moq_confirmed", "1000");
    await submit(supplierA, order, "lead_time_confirmed", "30");
    // A arte espera o die cut e a foto em alta do produto (dono,
    // 17/12/2026; antes, 05/12/2026, só o die cut); o MOQ e o prazo não
    // seguram.
    await submit(supplierA, order, "die_cut");
    expect((await rowsOf(designer, order)).PREPARATION?.open ?? []).toEqual([]);
    await submit(supplierA, order, "hd_photo");
    expect((await rowsOf(designer, order)).PREPARATION).toEqual({
      open: ["art"],
      later: ["art_final"],
      parts: [],
      progress: { status: "active", percent: 0, done: 0, total: 2 },
    });
    // A validação continua em cinza para o Comprador.
    expect((await rowsOf(buyer, order)).PREPARATION).toMatchObject({
      open: ["cert_memorial_item"],
      later: ["art_review"],
    });
  });

  it("arte enviada: a validação fica liberada para o Comprador; a arte final segue em cinza para o designer", async () => {
    await submit(designer, order, "art");
    // A conclusão continua no pedido, com quem fez.
    const done = await requirementOf(order, "art");
    expect([done.status, done.submittedByUserId]).toEqual([
      "done",
      designer.id,
    ]);
    expect((await rowsOf(designer, order)).PREPARATION).toEqual({
      open: [],
      later: ["art_final"],
      parts: [],
      progress: { status: "pending", percent: 50, done: 1, total: 2 },
    });
    expect((await rowsOf(buyer, order)).PREPARATION).toEqual({
      open: ["art_review", "cert_memorial_item"],
      later: [],
      parts: ["sheet"],
      progress: { status: "active", percent: 0, done: 0, total: 3 },
    });
    expect(await rowsOf(otherBuyer, order)).toEqual({});
  });

  it("arte validada: a etapa do Comprador fica com a ficha de compra, contando as feitas", async () => {
    const review = await requirementOf(order, "art_review");
    await engine.decideRequirement(buyer, review.id, "approve");
    expect((await rowsOf(buyer, order)).PREPARATION).toEqual({
      open: ["cert_memorial_item"],
      later: [],
      parts: ["sheet"],
      progress: { status: "active", percent: 33, done: 1, total: 3 },
    });
  });

  it("arte final enviada: a etapa sai da lista do designer, com os outros ainda pendentes", async () => {
    // O certificado espera o memorial, que o Comprador (quem criou o pedido)
    // envia (dono, 06/12/2026).
    await expect(submit(ocp, order, "certificate")).rejects.toThrow(
      "lane_prerequisite",
    );
    const memorial = await requirementOf(order, "cert_memorial_item");
    await engine.submitRequirement(buyer, memorial.id, {
      value: "sent",
      memorial: true,
    });
    await submit(ocp, order, "certificate");
    await submit(designer, order, "art_final");
    const rows = await rowsOf(designer, order);
    expect(rows.PREPARATION).toBeUndefined();
    // Outros responsáveis ainda têm o que fazer na etapa.
    const reqs = await getStore().list("requirements", {
      filter: { orderId: order.id },
    });
    expect(
      reqs.some(
        (r) =>
          r.status !== "done" &&
          ["ncm_validated", "sheet_complete"].includes(baseKeyOf(r.key)),
      ),
    ).toBe(true);
    // O que é dele depois (aplicar o selo) continua em cinza.
    expect(Object.keys(rows)).toEqual(["ORDER_CREATED"]);
  });

  it("memorial enviado pela certificadora: a Certificação do Comprador continua só com a validação da arte com o selo, em cinza", async () => {
    const memorial = await getStore().create("documents", {
      orderId: order.id,
      requestId: null,
      requirementId: null,
      type: "import_step",
      name: "memorial.pdf",
      mime: "application/pdf",
      size: 3,
      storageKey: `k-${order.id}-memorial`,
      version: 1,
      previousDocumentId: null,
      uploadedByUserId: ocp.id,
      visibility: "internal",
    } as never);
    // Só a certificadora (OCP) do pedido envia o memorial (dono, 14/11/2026).
    await expect(
      f.submitStep(buyer, order.id, "cert_memorial", {
        documentId: memorial.id,
      }),
    ).rejects.toThrow();
    await f.submitStep(ocp, order.id, "cert_memorial", {
      documentId: memorial.id,
    });
    expect((await rowsOf(buyer, order)).ORDER_CREATED).toEqual({
      open: [],
      later: [],
      parts: ["certification"],
      progress: { status: "pending", percent: 0, done: 0, total: 1 },
    });
  });
});

describe("pedido do Administrador, sem parceiros (como os de produção)", () => {
  let order: Order;
  beforeAll(async () => {
    order = await purchaseOrder("TL-2", admin);
    order = await getStore().update("orders", order.id, {
      ocpId: null,
      agencyId: null,
      designerUserId: null,
    });
    // Sem certificadora e sem agência: as raias delas voltam para a Wellmix.
    await po.syncLaneRoles(admin, order);
  });

  it("o responsável interno é o Administrador: os Compradores não têm tarefa nele", async () => {
    const ctx = await loadRoutingContext();
    expect(internalRoute(order, ctx)).toEqual({
      via: "analyst",
      userIds: [admin.id],
    });
    expect(await rowsOf(buyer, order)).toEqual({});
    expect(await rowsOf(otherBuyer, order)).toEqual({});
  });

  it("sem agência, a arte é da função Designer: em cinza até o material de arte, depois liberada", async () => {
    // O contrato antes da Embalagem (dono, 17/12/2026).
    await signPurchaseContract(admin, order.id, supplierA);
    expect((await rowsOf(designer, order)).PREPARATION).toMatchObject({
      open: [],
      later: ["art", "art_final"],
    });
    await submit(supplierA, order, "die_cut");
    await submit(supplierA, order, "hd_photo");
    // Fase 5d: o marco Material de arte inteiro, com a aprovação.
    await submit(supplierA, order, "moq_confirmed", "1000");
    await submit(supplierA, order, "lead_time_confirmed", "30");
    await approveMilestones(admin, order.id);
    expect((await rowsOf(designer, order)).PREPARATION).toMatchObject({
      open: ["art"],
      later: ["art_final"],
      progress: { status: "active" },
    });
    // O certificado, sem certificadora, é da Wellmix: do responsável interno.
    expect((await rowsOf(catalog, order)).PREPARATION.open).toEqual([
      "ncm_validated",
      "sheet_complete",
    ]);
    expect(await rowsOf(buyer, order)).toEqual({});
  });
});

describe("item de parceiro", () => {
  it("é só do parceiro designado; sem ele, a Wellmix faz (o responsável interno)", async () => {
    const ctx = await loadRoutingContext();
    const order = {
      ...(await getStore().list("orders"))[0],
      ownerUserId: buyer.id,
      shippingLineId: null,
    } as Order;
    const vessel = {
      key: "vessel",
      role: "shipping_line",
      status: "pending",
    } as Requirement;
    expect(tl.wellmixRequirementRoute(order, vessel, [vessel], ctx)).toEqual({
      via: "analyst",
      userIds: [buyer.id],
    });
    expect(
      tl.wellmixRequirementRoute(
        { ...order, shippingLineId: "armador" },
        vessel,
        [vessel],
        ctx,
      ),
    ).toBeNull();
  });
});

describe("contagem da etapa", () => {
  const stage = { id: "s1", status: "active" as const };
  const sign = { id: "r1", key: "order_signed_wellmix" } as Requirement;

  it("as assinaturas do documento do pedido contam uma vez, na etapa", () => {
    const row = tl.myStageRow(
      {
        groups: new Map([["s1", { open: [sign], later: [], done: 1 }]]),
        parts: { document: { open: 1, later: 0, done: 0, mirror: true } },
      },
      stage,
      ["document", "production"],
    );
    expect(row).toEqual({
      open: [sign],
      later: [],
      parts: ["document"],
      progress: { status: "active", percent: 50, done: 1, total: 2 },
    });
  });

  it("só com tarefa que vem depois, a etapa aparece pendente (em cinza)", () => {
    expect(
      tl.myStageRow(
        {
          groups: new Map([["s1", { open: [], later: [sign], done: 1 }]]),
          parts: {},
        },
        { id: "s1", status: "pending" },
        [],
      ),
    ).toEqual({
      open: [],
      later: [sign],
      parts: [],
      progress: { status: "pending", percent: 50, done: 1, total: 2 },
    });
  });

  it("sem tarefa do login (nem a fazer, nem depois), a etapa sai da lista, mesmo com feitas", () => {
    expect(
      tl.myStageRow(
        {
          groups: new Map([["s1", { open: [], later: [], done: 3 }]]),
          parts: { production: { open: 0, later: 0, done: 2 } },
        },
        stage,
        ["production"],
      ),
    ).toBeNull();
  });

  it("etapa travada com tarefa do login aparece travada", () => {
    expect(
      tl.myStageRow(
        {
          groups: new Map([["s1", { open: [sign], later: [], done: 0 }]]),
          parts: {},
        },
        { id: "s1", status: "blocked" },
        [],
      )?.progress.status,
    ).toBe("blocked");
  });
});

describe("pedido do histórico em espera até o go-live", () => {
  // Dono, 14/11/2026: o histórico é trabalhado como os outros pedidos, só
  // sem avisos (docs/SANKHYA.md).
  it("tem as mesmas tarefas para o operador", async () => {
    let order = await purchaseOrder("TL-3", buyer);
    const before = await rowsOf(buyer, order);
    expect(Object.keys(before).length).toBeGreaterThan(0);
    order = await getStore().update("orders", order.id, { held: true });
    expect(await rowsOf(buyer, order)).toEqual(before);
  });
});
