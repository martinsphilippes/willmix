import { beforeAll, describe, expect, it } from "vitest";
import { setTestFamily } from "./helpers/book-family";
import { agencyTakesOrder, designerTakesOrder, withTempStore } from "./setup";
import { approveMilestones } from "./helpers/approvals";
import { xlsxBytes } from "./xlsx-fixture";

/*
 * Pedido de compra, etapa "Die-Cut, Arte e Certificação" (dono, 14/11/2026;
 * docs/PURCHASE_ORDER.md, "Quem faz cada tarefa"): as quatro tarefas de cada
 * produto, cada uma só no login responsável, em Pendências, nas mesas e no
 * servidor.
 *
 * - Arte e arte final com o selo → quem travou o pedido no bolsão das
 *   agências (dono, 21/12/2026, D6b): a agência ou o Designer da Wellmix.
 *   Sem trava, ninguém (o pedido espera no bolsão).
 * - Validação da arte pela Wellmix → o operador responsável pelo pedido.
 * - Certificado (Inmetro) → a certificadora (OCP) do pedido.
 *
 * O fornecedor não vê nenhuma das quatro. As dependências: a arte depois da
 * Embalagem e do certificado (dono, 02/01/2027); a arte final depois da arte. Sem o responsável, a gestão interna vê "Responsável não
 * definido". As pendências abertas com o papel antigo são corrigidas no
 * lugar, sem duplicar.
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
const engine = await import("@/lib/workflow/engine");
const { uploadDocument, canAccessDocument } =
  await import("@/lib/services/documents");
const { pendingTasksFor } = await import("@/lib/services/tasks");
const { loadDesk } = await import("@/lib/services/desks");
const pool = await import("@/lib/services/agency-lock");
const { laneTurnRole } = await import("@/lib/purchase-lanes");
const { partyOfRole } = await import("@/lib/turn");
const { isRoutedLaneKey, baseKeyOf, LANE_KEYS } =
  await import("@/lib/purchase-lanes");
type User = import("@/lib/db").User;
type Order = import("@/lib/db").Order;
type Document = import("@/lib/db").Document;

let admin: User;
/** Operador Wellmix responsável pelo pedido (valida a arte). */
let operator: User;
let supplierA: User;
let agency: User;
let ocp: User;
/** Designer da Wellmix (função Designer). */
let designer: User;
/** Da Wellmix, sem função: não recebe nenhuma das quatro. */
let other: User;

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

const pdf = (name: string) =>
  new File([new Uint8Array([0x25, 0x50, 0x44, 0x46])], name, {
    type: "application/pdf",
  });
const png = (name: string) =>
  new File([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])], name, {
    type: "image/png",
  });

/**
 * Pedido de compra de um produto da linha de brinquedos (exige Inmetro: tem
 * certificado e arte final), com o operador como responsável.
 */
async function purchaseOrder(
  sku: string,
  {
    memorial = true,
    holder = "agency",
  }: {
    memorial?: boolean;
    /**
     * Quem travou o pedido no bolsão (D6b): a agência, o Designer da Wellmix
     * ou ninguém (o pedido fica no bolsão).
     */
    holder?: "agency" | "designer" | "none";
  } = {},
): Promise<Order> {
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
    lineId: "linha-brinquedos",
    itemIds: [items[0].id],
  });
  const order = await po.createPurchaseOrder(admin, [
    { requestId: request.id, quantity: null },
  ]);
  // Bolsão das agências (dono, 18/12/2026): o pedido nasce sem agência; aqui
  // a agência (ou o Designer da Wellmix, D6b) assume o pedido, como ao
  // iniciar o trabalho no bolsão.
  if (holder === "agency") await agencyTakesOrder(order.id);
  if (holder === "designer") await designerTakesOrder(order.id, designer.id);
  const owned = await store.update("orders", order.id, {
    ownerUserId: operator.id,
  });
  // O contrato antes da Embalagem (dono, 17/12/2026).
  await signPurchaseContract(admin, order.id, supplierA);
  // O certificado espera o memorial de certificação (dono, 06/12/2026): o
  // responsável pelo pedido envia o memorial, e as raias seguem como antes.
  if (memorial) await sendMemorial(owned);
  return owned;
}

/** O responsável pelo pedido envia o memorial de certificação do produto. */
async function sendMemorial(order: Order, user: User = operator) {
  const req = await requirementOf(order, LANE_KEYS.memorial);
  await engine.submitRequirement(user, req.id, {
    value: "sent",
    memorial: true,
  });
}

const fresh = async (order: Order) =>
  (await getStore().get("orders", order.id))!;

async function requirementOf(order: Order, base: string) {
  const all = await getStore().list("requirements", {
    filter: { orderId: order.id },
  });
  return all.find((r) => baseKeyOf(r.key) === base && r.key.includes("__"))!;
}

/** Envia a tarefa como a tela: o arquivo (interno, como na tela) e o envio. */
async function submit(
  user: User,
  order: Order,
  base: string,
  file: string,
): Promise<Document> {
  const req = await requirementOf(order, base);
  const photo = req.type === "photo";
  const doc = await uploadDocument(user, photo ? png(file) : pdf(file), {
    orderId: order.id,
    requirementId: req.id,
    type: photo ? "photo" : "other",
  });
  await engine.submitRequirement(user, req.id, {
    value: null,
    documentId: doc.id,
  });
  return doc;
}

/**
 * Fase 5d (docs/MILESTONES.md): a arte só começa com o marco Material de arte
 * concluído: pedido mínimo e prazo do fornecedor e a aprovação do Comprador
 * (aqui o administrador), depois da faca e da foto em alta.
 */
async function finishArtMaterial(order: Order) {
  for (const [base, value] of [
    ["moq_confirmed", "1000"],
    ["lead_time_confirmed", "30"],
  ] as const) {
    const req = await requirementOf(order, base);
    // O pedido mínimo saiu da Embalagem (dono, 17/12/2026).
    if (!req) continue;
    await engine.submitRequirement(supplierA, req.id, { value });
  }
  await approveMilestones(admin, order.id);
}

/** Tentativa de enviar (sem arquivo): o servidor confere quem é antes. */
async function trySubmit(user: User, order: Order, base: string) {
  const req = await requirementOf(order, base);
  return engine.submitRequirement(user, req.id, { value: null });
}

/** As quatro tarefas deste pedido que o login vê em Pendências (chave base). */
async function laneTasksOf(user: User, order: Order): Promise<string[]> {
  return (await pendingTasksFor(user))
    .filter((t) => t.orderId === order.id && t.kind === "requirement")
    .flatMap((t) => t.items ?? [])
    .filter((i) => isRoutedLaneKey(i.key))
    .map((i) => baseKeyOf(i.key))
    .sort();
}

/** Avisos do pedido para o login. */
async function noticesOf(user: User, order: Order) {
  return (
    await getStore().list("notifications", {
      filter: { userId: user.id, channel: "inapp" },
    })
  ).filter((n) => n.link === `/app/orders/${order.id}`);
}

beforeAll(async () => {
  const { users } = await seedDemo();
  const by = (email: string) => users.find((u) => u.email === email)!;
  admin = by("admin@wellmix.com");
  operator = by("operador@wellmix.com");
  supplierA = by("supplier.a@china.com");
  agency = by("agencia@design.com");
  ocp = by("ocp@certifica.com");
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
  designer = await wellmixLogin("designer", ["designer"]);
  other = await wellmixLogin("outro", []);
});

describe("designer da Wellmix que travou, operador e certificadora: cada tarefa só no login dela", () => {
  let order: Order;
  let certificate: Document;
  beforeAll(async () => {
    order = await purchaseOrder("LO-1", { holder: "designer" });
  });

  it("o pedido tem o designer que travou (sem agência), operador responsável e certificadora", () => {
    expect(order).toMatchObject({
      flow: "supplier_request",
      status: "PREPARATION",
      designerUserId: designer.id,
      agencyId: null,
      ownerUserId: operator.id,
      ocpId: ocp.partyId,
    });
  });

  it("antes da faca e da foto: só o certificado está liberado, e só para a certificadora", async () => {
    expect(await laneTasksOf(ocp, order)).toEqual(["certificate"]);
    for (const user of [designer, operator, other, agency, supplierA])
      expect(await laneTasksOf(user, order)).toEqual([]);
    // Gestão interna (administrador): todas as liberadas.
    expect(await laneTasksOf(admin, order)).toEqual(["certificate"]);
    // Aviso de abertura da certificação: a certificadora do pedido.
    expect(
      (await noticesOf(ocp, order)).some((n) => /certificação/.test(n.subject)),
    ).toBe(true);
  });

  it("Embalagem pronta sem o certificado: a arte ainda não é de ninguém (dono, 02/01/2027)", async () => {
    await submit(supplierA, order, "die_cut", "faca.pdf");
    await submit(supplierA, order, "hd_photo", "foto.png");
    // A arte espera o die cut e a foto em alta (dono, 17/12/2026).
    await finishArtMaterial(order);
    expect(await laneTasksOf(designer, order)).toEqual([]);
    expect(await laneTasksOf(admin, order)).toEqual(["certificate"]);
    await expect(trySubmit(designer, order, "art")).rejects.toThrow(
      "lane_prerequisite",
    );
    expect(
      (await noticesOf(designer, order)).some((n) =>
        /arte liberada/.test(n.subject),
      ),
    ).toBe(false);
    // O marco Artwork espera a Certificação.
    const { orderRelease } = await import("@/lib/services/order-milestones");
    const states = (await orderRelease(order.id))!.release.states;
    expect(states.get("art-material")).toBe("done");
    expect(states.get("art")).not.toBe("active");
  });

  it("o certificado só a certificadora envia; com ele, a arte aparece só para o designer, que é avisado", async () => {
    for (const user of [operator, designer, other])
      await expect(trySubmit(user, order, "certificate")).rejects.toThrow(
        "lane_not_assignee",
      );
    for (const user of [agency, supplierA])
      await expect(trySubmit(user, order, "certificate")).rejects.toThrow(
        "forbidden",
      );
    certificate = await submit(ocp, order, "certificate", "inmetro.pdf");
    expect(await laneTasksOf(designer, order)).toEqual(["art"]);
    for (const user of [ocp, operator, other, agency, supplierA])
      expect(await laneTasksOf(user, order)).toEqual([]);
    expect(await laneTasksOf(admin, order)).toEqual(["art"]);
    // Um aviso só.
    expect(
      (await noticesOf(designer, order)).filter((n) =>
        /arte liberada/.test(n.subject),
      ),
    ).toHaveLength(1);
    expect(await noticesOf(agency, order)).toHaveLength(0);
  });

  it("mesas: a arte na mesa do designer; a agência não a recebe", async () => {
    const rowsOf = async (user: User, desk: "agency" | "ocp", key: string) =>
      (await loadDesk(user, desk))
        .find((q) => q.key === key)!
        .rows.filter((r) => r.orderNumber === order.number);
    expect(await rowsOf(designer, "agency", "art")).toHaveLength(1);
    expect(await rowsOf(agency, "agency", "art")).toHaveLength(0);
    expect(await rowsOf(operator, "agency", "art")).toHaveLength(0);
    expect(await rowsOf(ocp, "ocp", "certificates")).toHaveLength(0);
    expect(await rowsOf(operator, "ocp", "certificates")).toHaveLength(0);
    expect(await rowsOf(admin, "agency", "art")).toHaveLength(1);
  });

  it("o servidor recusa a arte de quem não é o designer do pedido", async () => {
    for (const user of [operator, other])
      await expect(trySubmit(user, order, "art")).rejects.toThrow(
        "lane_not_assignee",
      );
    // A agência não travou o pedido: nem o abre.
    for (const user of [supplierA, ocp, agency])
      await expect(trySubmit(user, order, "art")).rejects.toThrow("forbidden");
  });

  it("arte enviada pelo designer: sem validação da Wellmix; o Supplier abre o artwork", async () => {
    await expect(trySubmit(designer, order, "art_final")).rejects.toThrow(
      "lane_prerequisite",
    );
    const artDoc = await submit(designer, order, "art", "arte.pdf");
    // A validação da arte saiu (dono, 17/12/2026): nada para o operador.
    for (const user of [ocp, operator, other, agency, supplierA])
      expect(await laneTasksOf(user, order)).toEqual([]);
    // O operador acompanha; o Supplier baixa o artwork pronto; a agência, que
    // não travou o pedido, não.
    expect(await canAccessDocument(operator, artDoc)).toBe(true);
    expect(await canAccessDocument(supplierA, artDoc)).toBe(true);
    expect(await canAccessDocument(agency, artDoc)).toBe(false);
  });

  it("arte enviada com o certificado na mão: a arte final vai para o designer", async () => {
    expect(await laneTasksOf(designer, order)).toEqual(["art_final"]);
    for (const user of [operator, other, ocp, agency, supplierA])
      expect(await laneTasksOf(user, order)).toEqual([]);
    expect(await laneTasksOf(admin, order)).toEqual(["art_final"]);
    // O designer abre o certificado (o selo) para finalizar a arte.
    expect(await canAccessDocument(designer, certificate)).toBe(true);
    expect(await canAccessDocument(supplierA, certificate)).toBe(false);
    await expect(trySubmit(operator, order, "art_final")).rejects.toThrow(
      "lane_not_assignee",
    );
    await submit(designer, order, "art_final", "final.pdf");
    for (const user of [admin, designer, operator, ocp, supplierA])
      expect(await laneTasksOf(user, order)).toEqual([]);
    // O histórico fica com quem fez cada uma.
    const done = await Promise.all(
      ["art", "certificate", "art_final"].map((b) => requirementOf(order, b)),
    );
    expect(done.map((r) => [r.status, r.submittedByUserId])).toEqual([
      ["done", designer.id],
      ["done", ocp.id],
      ["done", designer.id],
    ]);
  });
});

describe("agência que travou: arte e arte final nos logins dela, com os arquivos", () => {
  let order: Order;
  let certificate: Document;
  beforeAll(async () => {
    order = await purchaseOrder("LO-2");
    expect(order.agencyId).toBe(agency.partyId);
  });

  it("a agência que travou recebe a arte; abre a faca e a foto do fornecedor", async () => {
    const faca = await submit(supplierA, order, "die_cut", "faca.pdf");
    const foto = await submit(supplierA, order, "hd_photo", "foto.png");
    // Fase 5d: a arte só com o marco Material de arte inteiro.
    await finishArtMaterial(order);
    // E com o certificado (dono, 02/01/2027).
    expect(await laneTasksOf(agency, order)).toEqual([]);
    certificate = await submit(ocp, order, "certificate", "inmetro.pdf");
    expect(await laneTasksOf(agency, order)).toEqual(["art"]);
    for (const user of [designer, operator, supplierA])
      expect(await laneTasksOf(user, order)).toEqual([]);
    expect(await canAccessDocument(agency, faca)).toBe(true);
    expect(await canAccessDocument(agency, foto)).toBe(true);
    // A certificadora não faz a arte: não abre a faca.
    expect(await canAccessDocument(ocp, faca)).toBe(false);
    expect((await requirementOf(order, "art")).role).toBe("agency");
    expect((await requirementOf(order, "art_final")).role).toBe("agency");
  });

  it("a arte final abre o certificado da certificadora para a agência", async () => {
    await submit(agency, order, "art", "arte.pdf");
    // Sem a validação da Wellmix (dono, 17/12/2026).
    expect(await laneTasksOf(operator, order)).toEqual([]);
    expect(await laneTasksOf(agency, order)).toEqual(["art_final"]);
    expect(await canAccessDocument(agency, certificate)).toBe(true);
    expect(await canAccessDocument(supplierA, certificate)).toBe(false);
    await submit(agency, order, "art_final", "final.pdf");
    expect(await laneTasksOf(agency, order)).toEqual([]);
  });
});

describe("responsável do pedido é o administrador (como em produção): sem validação da arte", () => {
  let order: Order;
  beforeAll(async () => {
    order = await purchaseOrder("LO-5", { holder: "designer" });
    order = await getStore().update("orders", order.id, {
      ownerUserId: admin.id,
    });
  });

  it("arte enviada pelo designer: ninguém da Wellmix recebe validação (dono, 17/12/2026)", async () => {
    await submit(supplierA, order, "die_cut", "faca.pdf");
    await submit(supplierA, order, "hd_photo", "foto.png");
    await finishArtMaterial(order);
    await submit(ocp, order, "certificate", "inmetro.pdf");
    await submit(designer, order, "art", "arte.pdf");
    for (const user of [ocp, operator, other, supplierA])
      expect(await laneTasksOf(user, order)).toEqual([]);
    expect(await laneTasksOf(designer, order)).toEqual(["art_final"]);
    expect(await laneTasksOf(admin, order)).toEqual(["art_final"]);
  });
});

describe("sem certificadora e com a arte no bolsão: Responsável não definido", () => {
  let order: Order;
  beforeAll(async () => {
    order = await purchaseOrder("LO-3", { holder: "none" });
    // Certificadora retirada em Parceiros do pedido; ninguém travou a arte.
    order = await getStore().update("orders", order.id, {
      ocpId: null,
      designerUserId: null,
      agencyId: null,
    });
    await po.syncLaneRoles(admin, order);
  });

  it("o certificado fica com o responsável interno, que só designa; a certificadora de outro pedido não vê", async () => {
    expect(await laneTasksOf(ocp, order)).toEqual([]);
    expect(await laneTasksOf(operator, order)).toEqual(["certificate"]);
    const task = (await pendingTasksFor(admin)).find(
      (t) =>
        t.orderId === order.id &&
        t.items?.some((i) => i.key.startsWith("certificate__")),
    )!;
    expect(task.detail).toContain("sem certificadora");
    // Ninguém da Wellmix envia o certificado no lugar da certificadora.
    await expect(trySubmit(operator, order, "certificate")).rejects.toThrow(
      "lane_not_assignee",
    );
  });
});

describe("pendências abertas antes da regra: corrigidas no lugar", () => {
  let order: Order;
  beforeAll(async () => {
    order = await purchaseOrder("LO-4");
  });

  it("tudo gravado como da Wellmix: volta para quem recebe, sem duplicar, e o feito fica", async () => {
    const store = getStore();
    const before = await store.list("requirements", {
      filter: { orderId: order.id },
    });
    // Como estava antes de 14/11/2026: as quatro com o operador da Wellmix.
    for (const r of before.filter((x) => isRoutedLaneKey(x.key)))
      await store.update("requirements", r.id, { role: "operator" });
    // O fornecedor já tinha mandado a faca.
    await submit(supplierA, order, "die_cut", "faca.pdf");
    const dieCut = await requirementOf(order, "die_cut");
    // Arte e arte final (a agência), certificado (a certificadora).
    expect(await po.normalizeLaneRoles(order.id)).toBe(3);
    const after = await store.list("requirements", {
      filter: { orderId: order.id },
    });
    expect(after.map((r) => r.id).sort()).toEqual(
      before.map((r) => r.id).sort(),
    );
    const roleOf = async (base: string) =>
      (await requirementOf(order, base)).role;
    expect(await roleOf("art")).toBe("agency");
    expect(await roleOf("certificate")).toBe("ocp");
    expect(await roleOf("art_final")).toBe("agency");
    // O que foi feito não muda.
    expect(await requirementOf(order, "die_cut")).toMatchObject({
      status: dieCut.status,
      submittedByUserId: supplierA.id,
      documentId: dieCut.documentId,
    });
    // Rodar de novo não muda nada; a pendência da certificadora é uma só.
    expect(await po.normalizeLaneRoles(order.id)).toBe(0);
    expect(await laneTasksOf(ocp, order)).toEqual(["certificate"]);
    const logged = await store.list("audit_log", {
      filter: { entityId: order.id, action: "order.lanes_reassigned" },
    });
    expect(logged.length).toBeGreaterThan(0);
  });
});

describe("memorial de certificação: do responsável pelo pedido, antes do certificado", () => {
  // Dono, 06/12/2026: o certificado espera o memorial, e quem envia o
  // memorial é Compras, o mesmo login que cadastra o produto e cria o pedido.
  let order: Order;
  beforeAll(async () => {
    order = await purchaseOrder("LO-5", {
      memorial: false,
      holder: "designer",
    });
  });

  it("o memorial é só do responsável pelo pedido; a certificadora ainda não recebe o certificado", async () => {
    expect(await laneTasksOf(operator, order)).toEqual([LANE_KEYS.memorial]);
    expect(await laneTasksOf(ocp, order)).toEqual([]);
    for (const user of [designer, other, agency, supplierA])
      expect(await laneTasksOf(user, order)).toEqual([]);
    expect(await laneTasksOf(admin, order)).toEqual([LANE_KEYS.memorial]);
    // O certificado não sai antes do memorial, nem pela certificadora.
    await expect(trySubmit(ocp, order, "certificate")).rejects.toThrow();
    // Outro login da Wellmix não envia o memorial no lugar do responsável.
    await expect(sendMemorial(order, other)).rejects.toThrow(
      "lane_not_assignee",
    );
  });

  it("memorial enviado: o certificado fica liberado e a certificadora é avisada", async () => {
    await sendMemorial(order);
    expect(await laneTasksOf(operator, order)).toEqual([]);
    expect(await laneTasksOf(ocp, order)).toEqual(["certificate"]);
    expect(
      (await noticesOf(ocp, order)).some((n) => /memorial/i.test(n.subject)),
    ).toBe(true);
  });

  it("a certificação devolvida vai para o produto, válida por um ano sem a validade", async () => {
    const memorial = await import("@/lib/services/cert-memorial");
    const store = getStore();
    const [item] = await store.list("order_items", {
      filter: { orderId: order.id },
    });
    // Só a certificadora do pedido (e o administrador) devolve.
    await expect(
      memorial.saveCertMemorialResult(operator, order.id, item.id, {
        needsRegistration: "Sim",
        registrationNumber: "REG-LO-5",
      }),
    ).rejects.toThrow();
    await memorial.saveCertMemorialResult(ocp, order.id, item.id, {
      needsRegistration: "Sim",
      registrationNumber: "REG-LO-5",
      certificateLink: "https://exemplo.com/cert.pdf",
    });
    const certs = await store.list("certifications", {
      filter: { entity: "product", entityId: item.productId! },
    });
    const cert = certs.find((c) => c.number === "REG-LO-5")!;
    expect(cert).toMatchObject({ status: "valid", kind: "Inmetro" });
    expect(cert.validUntil!.slice(0, 10)).toBe(
      memorial.oneYearFrom(new Date()),
    );
    // Salvar de novo não duplica.
    await memorial.saveCertMemorialResult(ocp, order.id, item.id, {
      needsRegistration: "Sim",
      registrationNumber: "REG-LO-5",
      validUntil: "2030-01-31",
    });
    const again = (
      await store.list("certifications", {
        filter: { entity: "product", entityId: item.productId! },
      })
    ).filter((c) => c.number === "REG-LO-5");
    expect(again).toHaveLength(1);
    expect(again[0].validUntil!.slice(0, 10)).toBe("2030-01-31");
  });
});

describe("bolsão das agências (dono, 21/12/2026, D6b): só quem travou faz a arte", () => {
  /** Pedido no bolsão com a arte pronta para começar. */
  async function pooled(sku: string) {
    const order = await purchaseOrder(sku, { holder: "none" });
    await submit(supplierA, order, "die_cut", "faca.pdf");
    await submit(supplierA, order, "hd_photo", "foto.png");
    await finishArtMaterial(order);
    // Sem o certificado, o pedido nem entra no bolsão (dono, 02/01/2027).
    expect(
      (await pool.agencyPoolView(agency)).pool.map((p) => p.orderId),
    ).not.toContain(order.id);
    await submit(ocp, order, "certificate", "inmetro.pdf");
    return fresh(order);
  }
  /** "Com quem está" da arte do produto (a regra da tabela do passo). */
  const artTurn = async (order: Order) =>
    partyOfRole(laneTurnRole(await requirementOf(order, "art")));

  let order: Order;
  beforeAll(async () => {
    order = await pooled("LO-6");
  });

  it("sem trava, ninguém recebe a arte: nem o designer, nem a agência, nem o administrador", async () => {
    expect([order.agencyId, order.designerUserId ?? null]).toEqual([
      null,
      null,
    ]);
    for (const user of [designer, agency, operator, other, supplierA])
      expect(await laneTasksOf(user, order)).toEqual([]);
    expect(await laneTasksOf(admin, order)).toEqual([]);
    // Ninguém da Wellmix envia a arte no lugar de quem vai travar.
    for (const user of [designer, operator])
      await expect(trySubmit(user, order, "art")).rejects.toThrow(
        "lane_not_assignee",
      );
    // O pedido espera no bolsão, à vista das agências e do designer.
    for (const user of [agency, designer])
      expect(
        (await pool.agencyPoolView(user)).pool.map((p) => p.orderId),
      ).toContain(order.id);
    expect(await artTurn(order)).toBe("agency");
  });

  it("o designer trava como uma agência e recebe a arte; o Com quem está diz Designer Wellmix", async () => {
    const lock = await pool.startAgencyWork(designer, order.id);
    expect(lock.userId).toBe(designer.id);
    order = await fresh(order);
    expect(order).toMatchObject({
      agencyId: null,
      designerUserId: designer.id,
    });
    expect(await laneTasksOf(designer, order)).toEqual(["art"]);
    for (const user of [agency, operator, other, supplierA])
      expect(await laneTasksOf(user, order)).toEqual([]);
    expect(await laneTasksOf(admin, order)).toEqual(["art"]);
    // A agência não pega o pedido travado pelo designer; ele saiu do bolsão.
    await expect(pool.startAgencyWork(agency, order.id)).rejects.toThrow(
      "taken",
    );
    expect(
      (await pool.agencyPoolView(agency)).pool.map((p) => p.orderId),
    ).not.toContain(order.id);
    expect((await requirementOf(order, "art")).role).toBe("operator");
    expect(await artTurn(order)).toBe("designer");
    // O designer envia; a agência e outro da Wellmix, não.
    await expect(trySubmit(other, order, "art")).rejects.toThrow(
      "lane_not_assignee",
    );
    await submit(designer, order, "art", "arte.pdf");
    expect((await requirementOf(order, "art")).submittedByUserId).toBe(
      designer.id,
    );
  });

  it("a agência que trava recebe a arte; o designer, não", async () => {
    const other = await pooled("LO-7");
    await pool.startAgencyWork(agency, other.id);
    const locked = await fresh(other);
    expect(locked.agencyId).toBe(agency.partyId);
    expect(await laneTasksOf(agency, locked)).toEqual(["art"]);
    for (const user of [designer, operator])
      expect(await laneTasksOf(user, locked)).toEqual([]);
    expect((await requirementOf(locked, "art")).role).toBe("agency");
    expect(await artTurn(locked)).toBe("agency");
  });
});
