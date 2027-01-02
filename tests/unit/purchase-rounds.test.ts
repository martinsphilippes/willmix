import { actorOf } from "./helpers/actor";
import { beforeAll, describe, expect, it } from "vitest";
import { setTestFamily } from "./helpers/book-family";
import { agencyTakesOrder, withTempStore } from "./setup";
import { approveMilestones } from "./helpers/approvals";
import { completeCertification } from "./helpers/certification";
import { xlsxBytes } from "./xlsx-fixture";
import { brasiliaDay } from "@/lib/dates";

/*
 * Programação de compra (docs/PURCHASE_SCHEDULE.md): a escolha do grupo leva
 * rodadas, peças por rodada e intervalo; a solicitação mostra isso ao
 * responsável; o pedido de compra vira o pai e cada rodada nasce como pedido
 * filho no dia de começar, com a Preparação do pai copiada e o contrato próprio.
 */
withTempStore();
const { approveSample } = await import("./helpers/sampling");
const gates = await import("./helpers/product-gates");

const { getStore } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const lots = await import("@/lib/services/booking-lots");
const svc = await import("@/lib/services/supplier-requests");
const product = await import("@/lib/services/supplier-request-product");
const po = await import("@/lib/services/purchase-order");
const engine = await import("@/lib/workflow/engine");
const signature = await import("@/lib/services/order-signature");
const { uploadDocument } = await import("@/lib/services/documents");
const rounds = await import("@/lib/services/purchase-rounds");
const groups = await import("@/lib/services/selection-groups");
const pure = await import("@/lib/purchase-rounds");
const { buildSchedule, addDaysIso } =
  await import("@/lib/workflow/request-schedule");
type User = import("@/lib/db").User;

/**
 * Prazo de entrega da 1ª programação que começa neste dia (dono, 22/12/2026):
 * trânsito 45 + margem 3 + produção 30 + folga 10.
 */
const startsOn = (day: string) => addDaysIso(day, 45 + 3 + 30 + 10);

let admin: User;
let supplierA: User;
let agency: User;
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
  // O pedido mínimo saiu da Embalagem (dono, 17/12/2026): o pedido novo não
  // tem o item.
  if (!req && key.startsWith("moq_confirmed__")) return;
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
  agency = users.find((u) => u.email === "agencia@design.com")!;
  ocp = users.find((u) => u.email === "ocp@certifica.com")!;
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

/** Conclui as três raias de todos os produtos do pedido. */
async function finishLanes(orderId: string) {
  const store = getStore();
  const items = await store.list("order_items", { filter: { orderId } });
  const k = (base: string, id: string) => `${base}__${id}`;
  // O contrato antes da Embalagem (dono, 17/12/2026): o do pedido ou, no
  // pai da programação, o da 1ª entrega já nascida.
  const { signPurchaseContract } = await import("./helpers/contract");
  const own = (await store.get("orders", orderId))!;
  if (own.purchaseRounds?.length) {
    const [first] = (
      await store.list("orders", { filter: { parentOrderId: orderId } })
    )
      .filter((o) => !o.sampleOrder)
      .sort((a, b) => (a.roundIndex ?? 99) - (b.roundIndex ?? 99));
    if (first) await signPurchaseContract(admin, first.id, supplierA);
  } else await signPurchaseContract(admin, orderId, supplierA);
  for (const item of items) {
    await submit(supplierA, orderId, k("die_cut", item.id), {
      file: "faca.pdf",
    });
    await submit(supplierA, orderId, k("hd_photo", item.id), {
      file: "foto.pdf",
    });
    await submit(supplierA, orderId, k("moq_confirmed", item.id), {
      value: "1000",
    });
    await submit(supplierA, orderId, k("lead_time_confirmed", item.id), {
      value: "30",
    });
  }
  // Fase 5d: a arte só depois do marco Material de arte (com a aprovação).
  await approveMilestones(admin, orderId);
  for (const item of items) {
    // Artwork pronto (dono, 17/12/2026): sem a validação da Wellmix.
    await submit(agency, orderId, k("art", item.id), { file: "arte.pdf" });
    // Certificado e arte final com o selo só quando a linha exige.
    const keys = new Set((await requirementsOf(orderId)).map((r) => r.key));
    if (keys.has(k("certificate", item.id))) {
      await submit(ocp, orderId, k("certificate", item.id), {
        file: "cert.pdf",
      });
      await submit(agency, orderId, k("art_final", item.id), {
        file: "final.pdf",
      });
    }
  }
  // O Supplier baixa o artwork pronto de cada produto.
  const { noteArtworkDownload } = await import("@/lib/services/art-download");
  for (const r of await requirementsOf(orderId))
    if (/^art(_final)?__/.test(r.key) && r.status === "done" && r.documentId)
      await noteArtworkDownload(supplierA, r.documentId);
  // Cadastro e fiscal: NCM validado e ficha completa de cada produto.
  await gates.readyOrderProducts(admin, orderId);
  // Aprovações do mapa no fim dos marcos (docs/MILESTONES.md).
  await approveMilestones(admin, orderId);
  // Linha com certificação: os passos dela também fecham o marco (fase 5d).
  if (
    (await requirementsOf(orderId)).some((r) =>
      r.key.startsWith("certificate__"),
    )
  )
    await completeCertification(admin, orderId);
}

describe("regras puras da programação de compra", () => {
  const s = (first: string, qtys: number[], days = 30) =>
    buildSchedule({ intervalDays: days, firstDate: first, quantities: qtys });

  it("resume rodadas, peças por rodada e total", () => {
    expect(
      pure.scheduleSummary(s("2026-12-01", [1000, 1000, 1000])),
    ).toMatchObject({
      rounds: 3,
      sameQuantity: 1000,
      total: 3000,
      lastDate: "2027-01-30",
    });
    expect(
      pure.scheduleSummary(s("2026-12-01", [500, 700]))!.sameQuantity,
    ).toBeNull();
    expect(pure.scheduleSummary(null)).toBeNull();
  });

  it("monta as rodadas do pai só com as mesmas datas", () => {
    const a = s("2026-12-01", [10, 20]);
    const ok = pure.buildPurchaseRounds([
      { productId: "p1", schedule: a },
      { productId: "p2", schedule: s("2026-12-01", [5, 5]) },
    ]);
    expect("rounds" in ok && ok.rounds).toEqual([
      {
        index: 1,
        expectedAt: "2026-12-01",
        items: [
          { productId: "p1", quantity: 10 },
          { productId: "p2", quantity: 5 },
        ],
        orderId: null,
        createdAt: null,
      },
      {
        index: 2,
        expectedAt: "2026-12-31",
        items: [
          { productId: "p1", quantity: 20 },
          { productId: "p2", quantity: 5 },
        ],
        orderId: null,
        createdAt: null,
      },
    ]);
    expect(
      pure.buildPurchaseRounds([
        { productId: "p1", schedule: a },
        { productId: "p2", schedule: s("2026-12-02", [5, 5]) },
      ]),
    ).toEqual({ error: "purchase_order_schedule_mixed" });
    expect(
      pure.buildPurchaseRounds([
        { productId: "p1", schedule: a },
        { productId: "p2", schedule: null },
      ]),
    ).toEqual({ error: "purchase_order_schedule_mixed" });
    expect(
      pure.buildPurchaseRounds([{ productId: "p1", schedule: null }]),
    ).toEqual({ rounds: null });
  });

  it("rodadas do dia e chave da raia do filho", () => {
    const list = [
      {
        index: 1,
        expectedAt: "2026-12-01",
        items: [],
        orderId: "x",
        createdAt: "",
      },
      {
        index: 2,
        expectedAt: "2026-12-31",
        items: [],
        orderId: null,
        createdAt: null,
      },
      {
        index: 3,
        expectedAt: "2027-01-30",
        items: [],
        orderId: null,
        createdAt: null,
      },
    ];
    const onDate = (r: { expectedAt: string }) => r.expectedAt;
    expect(
      pure.dueRounds(list, "2026-12-31", onDate).map((r) => r.index),
    ).toEqual([2]);
    // Início da entrega (dono, 22/12/2026): Prazo − 45 − 3 − produção − 10.
    const rules = { transitDays: 45, marginDays: 3, slackDays: 10 };
    expect(pure.roundStartAt({ expectedAt: "2027-03-22" }, 30, rules)).toBe(
      "2026-12-24",
    );
    expect(pure.roundStartAt({ expectedAt: "2027-03-22" }, null, rules)).toBe(
      "2027-01-23",
    );
    expect(
      pure.mapLaneKey(
        "art_final__a1",
        [{ id: "a1", productId: "p" }],
        [{ id: "b1", productId: "p" }],
      ),
    ).toBe("art_final__b1");
    expect(pure.mapLaneKey("art__zz", [], [])).toBeNull();
  });
});

describe("programação de compra de ponta a ponta", () => {
  it("a escolha do grupo grava as rodadas e a solicitação leva ao responsável", async () => {
    const store = getStore();
    const lot = await lots.createBookingLotFromSheet(
      admin,
      sheet([row("SG-1", "Scheduled jar"), row("SG-2", "Scheduled jar b")]),
    );
    const { setBookingItemsNcm } = await import("@/lib/services/booking-ncm");
    await setBookingItemsNcm(
      admin,
      (await store.list("booking_items", { filter: { lotId: lot.id } })).map(
        (i) => i.id,
      ),
      "7013.37.00",
    );
    await setTestFamily(lot.id);
    await lots.closeBookingLot(admin, lot.id);
    const items = await store.list("booking_items", {
      filter: { lotId: lot.id },
    });
    const schedule = buildSchedule({
      intervalDays: 45,
      firstDate: "2026-12-10",
      quantities: [2000, 1500, 1500],
    });
    const group = await groups.saveSelectionGroup(admin, {
      itemIds: items.map((i) => i.id),
      chosenItemId: items[0].id,
      quantity: 99,
      needs: null,
      schedule,
    });
    // A quantidade é a soma das rodadas.
    expect(group).toMatchObject({ quantity: 5000, schedule });
    const result = await groups.openGroupRequests(admin, [group.id]);
    expect(result.failed).toEqual([]);
    expect(result.opened[0]).toMatchObject({ quantity: 5000, schedule });
  });

  it("o pedido vira o pai e as rodadas nascem como filhos no dia", async () => {
    const store = getStore();
    const today = brasiliaDay();
    const plan = (q: number[]) =>
      buildSchedule({
        intervalDays: 30,
        firstDate: startsOn(today),
        quantities: q,
      });
    const { requests } = await approvedWith(
      ["RD-1", "RD-2"],
      [plan([1000, 1000, 1000]), plan([600, 400, 500])],
    );
    // Quantidade digitada não vale para quem tem programação: o total é a soma.
    const createdParent = await po.createPurchaseOrder(admin, [
      { requestId: requests[0].id, quantity: 7 },
      { requestId: requests[1].id, quantity: null },
    ]);
    // Bolsão das agências (dono, 18/12/2026): o pedido nasce sem agência;
    // a agência entra quando inicia o trabalho.
    const parent = await agencyTakesOrder(createdParent.id);
    expect(parent.purchaseRounds).toHaveLength(3);
    const parentItems = await store.list("order_items", {
      filter: { orderId: parent.id },
    });
    expect(parentItems.map((i) => i.quantity).sort()).toEqual([1500, 3000]);

    // Antes da Preparação do pai, nada nasce (as artes ainda não existem).
    expect(await rounds.spawnDueRounds(null)).toEqual([]);

    await finishLanes(parent.id);
    const afterPrep = (await store.get("orders", parent.id))!;
    // O pai não vai a contrato: para depois da Preparação.
    expect(afterPrep.status).toBe("PREPARATION");
    const [first] = afterPrep.purchaseRounds!;
    expect(first.orderId).toBeTruthy();
    const child = (await store.get("orders", first.orderId!))!;
    expect(child).toMatchObject({
      parentOrderId: parent.id,
      roundIndex: 1,
      flow: "supplier_request",
      supplierId: parent.supplierId,
      agencyId: parent.agencyId,
      ocpId: parent.ocpId,
      // Preparação copiada: o filho começa no contrato.
      status: "PACKAGING",
    });
    const childItems = await store.list("order_items", {
      filter: { orderId: child.id },
    });
    expect(childItems.map((i) => i.quantity).sort()).toEqual(
      [1000, 600].sort(),
    );
    expect(child.fobTotal).toBeCloseTo(2 * 1600);
    // Cada rodada decide o próprio pedido de amostras antes de assinar.
    expect(
      (await signature.getOrderSignatureView(admin, child.id))!.samplesPending,
    ).toBe(true);
    const samples = await import("@/lib/services/sample-order");
    await samples.decideSampleOrder(admin, child.id, { status: "none" });
    // Contrato próprio, com a negociação e as artes finais do pai.
    const view = (await signature.getOrderSignatureView(admin, child.id))!;
    expect(view.document.finalArts).toHaveLength(2);
    expect(view.document.items.every((i) => i.moq === 1000)).toBe(true);
    // A Wellmix já nasce assinada (dono, 18/12/2026): a vez é do fornecedor.
    expect(view.canSign).toBeNull();
    expect(view.wellmix?.method).toBe("stamp");

    // Rodar de novo no mesmo dia não duplica.
    expect(await rounds.spawnDueRounds(null)).toEqual([]);

    // 60 dias depois: as rodadas 2 e 3 nascem e o pai encerra.
    const later = new Date(`${addDaysIso(today, 60)}T15:00:00Z`);
    const born = await rounds.spawnDueRounds(null, { now: later });
    expect(born.map((o) => o.roundIndex)).toEqual([2, 3]);
    const closed = (await store.get("orders", parent.id))!;
    expect(closed.status).toBe("CLOSED");
    expect(closed.purchaseRounds!.every((r) => r.orderId)).toBe(true);
    const third = born[1];
    const thirdItems = await store.list("order_items", {
      filter: { orderId: third.id },
    });
    expect(thirdItems.map((i) => i.quantity).sort()).toEqual(
      [1000, 500].sort(),
    );
  });

  it("filhos na confirmação: nascem em espera e começam com a Preparação do pai pronta", async () => {
    // Dono, 01/12/2026 (docs/INQUIRY_ORDER.md, seção 9).
    const store = getStore();
    const today = brasiliaDay();
    const { requests } = await approvedWith(
      ["RW-1"],
      [
        buildSchedule({
          intervalDays: 30,
          firstDate: startsOn(today),
          quantities: [1000, 500],
        }),
      ],
    );
    const createdParent = await po.createPurchaseOrder(admin, [
      { requestId: requests[0].id, quantity: null },
    ]);
    // Bolsão das agências (dono, 18/12/2026): o pedido nasce sem agência;
    // a agência entra quando inicia o trabalho.
    const parent = await agencyTakesOrder(createdParent.id);
    const born = await rounds.spawnWaitingRounds(admin, parent.id);
    expect(born.map((o) => o.roundIndex)).toEqual([1, 2]);
    expect(born.every((o) => o.held === true)).toBe(true);
    // De novo não duplica.
    expect(await rounds.spawnWaitingRounds(admin, parent.id)).toEqual([]);
    const after = (await store.get("orders", parent.id))!;
    expect(after.purchaseRounds!.every((r) => r.orderId)).toBe(true);
    expect(after.status).not.toBe("CLOSED");
    // Em espera: os itens dos filhos não viram pendência.
    const waitingReqs = await store.list("requirements", {
      filter: { orderId: born[0].id },
    });
    expect(waitingReqs.length).toBeGreaterThan(0);
    expect(waitingReqs.every((r) => r.held === true)).toBe(true);
    // O contrato das entregas em espera vem antes da Embalagem (dono,
    // 18/12/2026): está no passo Contrato (balão do menu e Pendências) e na
    // tela de trabalho do passo, uma linha por contrato. A Wellmix já nasce
    // assinada (dono, 18/12/2026); a 1ª entrega espera antes a decisão do
    // pedido de amostras, a 2ª já está com o fornecedor.
    const flowSvc = await import("@/lib/services/flow");
    const flow = await import("@/lib/flow");
    const step = flow.findStep("order", "contract")!;
    const bornIds = new Set(born.map((o) => o.id));
    expect(
      (await flowSvc.flowCasesOf(admin, step)).filter(
        (c) => c.kind === "contract_sign" && bornIds.has(c.orderId ?? ""),
      ),
    ).toHaveLength(1);
    expect(
      (await flowSvc.flowCountsFor(admin)).get("order/contract")?.count,
    ).toBeGreaterThanOrEqual(1);
    const { loadContractRows } = await import("@/components/contract-desk");
    const desk = await loadContractRows(admin);
    expect(
      desk
        .filter((r) => r.parent?.id === parent.id)
        .map((r) => [r.order.roundIndex, r.side]),
    ).toEqual([
      [1, "wellmix"],
      [2, null],
    ]);
    // O fornecedor assina a que já tem a assinatura da Wellmix.
    expect(
      (await loadContractRows(supplierA))
        .filter((r) => r.parent?.id === parent.id && r.side)
        .map((r) => r.order.roundIndex),
    ).toEqual([2]);
    // Sem a Preparação do pai, ninguém começa.
    expect(await rounds.spawnDueRounds(null)).toEqual([]);

    await finishLanes(parent.id);
    // A 1ª entrega começa hoje: sai da espera com a Preparação copiada.
    const first = (await store.get("orders", born[0].id))!;
    expect(first.held ?? null).toBeNull();
    expect(first.status).toBe("PACKAGING");
    expect(
      (
        await store.list("requirements", {
          filter: { orderId: first.id, held: true },
        })
      ).length,
    ).toBe(0);
    // A 2ª espera o dia dela; o pai segue aberto.
    expect((await store.get("orders", born[1].id))!.held).toBe(true);
    expect((await store.get("orders", parent.id))!.status).not.toBe("CLOSED");
    const later = new Date(`${addDaysIso(today, 31)}T15:00:00Z`);
    // O pedido de teste entra na rodada diária como o real (dono, 23/12/2026).
    await store.update("orders", parent.id, { portalOnly: true });
    const started = await rounds.spawnDueRounds(null, { now: later });
    expect(started.map((o) => o.roundIndex)).toEqual([2]);
    expect((await store.get("orders", born[1].id))!.held ?? null).toBeNull();
    expect((await store.get("orders", parent.id))!.status).toBe("CLOSED");
    // A amostra é do pedido: só o primeiro filho tem o pedido de amostras
    // (dono, 02/12/2026).
    const sampleKeys = async (orderId: string) =>
      (await store.list("requirements", { filter: { orderId } }))
        .filter((r) => r.key.startsWith("sample_order"))
        .map((r) => r.key);
    expect((await sampleKeys(born[0].id)).length).toBe(2);
    expect(await sampleKeys(born[1].id)).toEqual([]);
  });

  it("sem o teto de 12 datas: 13 programações viram o pai e 13 filhos, um por data", async () => {
    // Dono, 14/11/2026: o teto de 6 (solicitação) e o de 12 (Seleção) saíram.
    const store = getStore();
    const today = brasiliaDay();
    const schedule = buildSchedule({
      intervalDays: 30,
      firstDate: startsOn(today),
      quantities: Array.from({ length: 13 }, () => 480),
    });
    const { requests } = await approvedWith(["R13-1"], [schedule]);
    const createdParent = await po.createPurchaseOrder(admin, [
      { requestId: requests[0].id, quantity: null },
    ]);
    // Bolsão das agências (dono, 18/12/2026): o pedido nasce sem agência;
    // a agência entra quando inicia o trabalho.
    const parent = await agencyTakesOrder(createdParent.id);
    expect(parent.purchaseRounds).toHaveLength(13);
    expect(parent.purchaseRounds!.map((r) => r.expectedAt)).toEqual(
      schedule.items.map((i) => i.expectedAt),
    );
    const parentItems = await store.list("order_items", {
      filter: { orderId: parent.id },
    });
    expect(parentItems.map((i) => i.quantity)).toEqual([13 * 480]);
    // A Preparação do pai faz nascer a 1ª; a 13ª começa em hoje + 12 × 30 dias.
    await finishLanes(parent.id);
    const later = new Date(`${addDaysIso(today, 30 * 12)}T15:00:00Z`);
    const born = await rounds.spawnDueRounds(null, { now: later });
    expect(born.map((o) => o.roundIndex)).toEqual(
      Array.from({ length: 12 }, (_, i) => i + 2),
    );
    const closed = (await store.get("orders", parent.id))!;
    expect(closed.status).toBe("CLOSED");
    expect(closed.purchaseRounds!.every((r) => r.orderId)).toBe(true);
    const last = await store.list("order_items", {
      filter: { orderId: born[born.length - 1].id },
    });
    expect(last.map((i) => i.quantity)).toEqual([480]);
    // Cria 13 pedidos filhos completos (etapas, raias, itens): ~5 s aqui e,
    // no CI com os 239 arquivos em paralelo, passou dos 15 s do padrão
    // (vitest.config.mts) uma vez. Limite próprio, só para este cenário.
  }, 60_000);

  it("recusa programações com datas diferentes no mesmo pedido", async () => {
    const today = brasiliaDay();
    const { requests } = await approvedWith(
      ["MX-1", "MX-2"],
      [
        buildSchedule({
          intervalDays: 30,
          firstDate: today,
          quantities: [1, 1],
        }),
        buildSchedule({
          intervalDays: 45,
          firstDate: today,
          quantities: [1, 1],
        }),
      ],
    );
    await expect(
      po.createPurchaseOrder(
        admin,
        requests.map((r) => ({ requestId: r.id, quantity: null })),
      ),
    ).rejects.toThrow("purchase_order_schedule_mixed");
  });

  it("só a Wellmix gera as rodadas pelo botão", async () => {
    const store = getStore();
    const plain = (await store.list("orders")).find(
      (o) => !o.purchaseRounds?.length,
    )!;
    await expect(rounds.spawnRoundsNow(supplierA, plain.id)).rejects.toThrow();
    await expect(rounds.spawnRoundsNow(admin, plain.id)).rejects.toThrow(
      "rounds_not_parent",
    );
  });
});

describe("pedido de amostras filho do pai (dono, 17/12/2026)", () => {
  it("o pedido de uma entrega vira pai de uma entrega e da amostra; o documento é só dos filhos", async () => {
    const store = getStore();
    const { requests } = await approvedWith(["SMP-1"], [null]);
    const parent = await po.createPurchaseOrder(
      admin,
      [{ requestId: requests[0].id, quantity: 3000 }],
      { samplesApart: true },
    );
    // Sem programação, o pai de uma entrega só, que começa com a Preparação.
    expect(parent.samplesApart).toBe(true);
    expect(parent.purchaseRounds).toHaveLength(1);
    expect(parent.purchaseRounds![0].expectedAt).toBe(brasiliaDay());
    await rounds.spawnWaitingRounds(admin, parent.id);
    const sample = await rounds.spawnSampleOrder(admin, parent.id);
    expect(sample?.sampleOrder).toBe(true);
    expect(sample?.held).toBe(true);
    expect(sample?.roundIndex ?? null).toBeNull();
    // Uma vez só.
    expect((await rounds.spawnSampleOrder(admin, parent.id))?.id).toBe(
      sample!.id,
    );
    // Cinco pedidos de amostra (dono, 17/12/2026), cada um com 3 peças por
    // variação (o produto não tem variações: 3), no preço negociado.
    const samples = await rounds.sampleOrdersOf(parent.id);
    expect(samples.map((o) => o.sampleIndex)).toEqual([1, 2, 3, 4, 5]);
    expect(samples.every((o) => o.held && !o.sampleUrgent)).toBe(true);
    for (const o of samples) {
      const sampleItems = await store.list("order_items", {
        filter: { orderId: o.id },
      });
      expect(sampleItems.map((i) => [i.quantity, i.unitPrice])).toEqual([
        [3, 2],
      ]);
    }
    const children = await store.list("orders", {
      filter: { parentOrderId: parent.id },
    });
    const first = children.find((o) => o.roundIndex === 1)!;
    expect(first.samplesApart).toBe(true);
    // Ninguém tem o "Pedido de amostras definido/aceito" a fazer: a 1ª
    // entrega só guarda, feito e não obrigatório, o que foi pedido (as
    // amostras andam com ela depois da inspeção).
    for (const o of [parent, first, sample!]) {
      const reqs = await requirementsOf(o.id);
      expect(reqs.some((r) => r.key === "sample_order_supplier")).toBe(false);
      const decided = reqs.filter((r) => r.key === "sample_order");
      if (o.id === first.id) {
        expect(decided).toHaveLength(1);
        expect(decided[0].status).toBe("done");
        expect(decided[0].required).toBe(false);
        expect(JSON.parse(decided[0].value!).lines[0].quantity).toBe(15);
      } else expect(decided).toHaveLength(0);
    }
    const { orderedSamples } = await import("@/lib/services/sample-flow");
    expect((await orderedSamples(first.id))?.[0].quantity).toBe(15);
    // O documento (PDF e Excel): nunca o do pai; a 1ª entrega e a amostra
    // desde que nascem.
    expect(pure.contractDocumentReady(parent)).toBe(false);
    expect(pure.contractDocumentReady(first)).toBe(true);
    expect(pure.contractDocumentReady(sample!)).toBe(true);
    // O contrato antes da Embalagem (dono, 17/12/2026): a entrega 2 em
    // espera também.
    const later = { ...first, roundIndex: 2, held: true };
    expect(pure.contractDocumentReady(later)).toBe(true);
    expect(pure.contractDocumentReady({ ...later, held: null })).toBe(true);
    // Pedido sem pai nem filhos: como sempre.
    expect(pure.contractDocumentReady({ ...first, parentOrderId: null })).toBe(
      true,
    );
  });
});

describe("dividir o pedido de amostras antigo em cinco (dono, 17/12/2026)", () => {
  it("o antigo vira a Amostra 1 com 3 por variação e nascem as Amostras 2 a 5", async () => {
    const store = getStore();
    const { requests } = await approvedWith(["SPL-1"], [null]);
    const parent = await po.createPurchaseOrder(
      admin,
      [{ requestId: requests[0].id, quantity: 3000 }],
      { samplesApart: true },
    );
    await rounds.spawnWaitingRounds(admin, parent.id);
    // Monta o jeito antigo: um pedido de amostras só, sem nº, com 15.
    const [first, ...rest] = await rounds.spawnSampleOrders(admin, parent.id);
    for (const o of rest)
      await store.update("orders", o.id, { status: "CANCELLED" });
    await store.update("orders", first.id, { sampleIndex: null });
    for (const i of await store.list("order_items", {
      filter: { orderId: first.id },
    }))
      await store.update("order_items", i.id, { quantity: 15 });
    await expect(
      rounds.splitLegacySampleOrder(supplierA, parent.id),
    ).rejects.toThrow();
    const { created } = await rounds.splitLegacySampleOrder(admin, parent.id);
    expect(created.map((o) => o.sampleIndex)).toEqual([2, 3, 4, 5]);
    const samples = await rounds.sampleOrdersOf(parent.id);
    expect(samples.map((o) => o.sampleIndex)).toEqual([1, 2, 3, 4, 5]);
    expect(samples[0].id).toBe(first.id);
    for (const o of samples) {
      expect(o.held).toBe(true);
      const items = await store.list("order_items", {
        filter: { orderId: o.id },
      });
      expect(items.map((i) => i.quantity)).toEqual([3]);
    }
    await expect(
      rounds.splitLegacySampleOrder(admin, parent.id),
    ).rejects.toThrow("sample_split_not_applicable");
  }, 60_000);
});

describe("a primeira inspeção abre a Amostra (dono, 23/12/2026)", () => {
  it("entram as amostras normais do Master control, cada uma com o destino dela; a entrega, nunca", async () => {
    const store = getStore();
    const { milestonesOf } = await import("@/lib/services/milestones");
    const { syncMilestones } = await import("@/lib/services/order-milestones");
    const { milestoneOfItem } = await import("@/lib/milestone-release");
    const { samplesApply } = await import("@/lib/services/sample-flow");
    const { stepApplies } = await import("@/lib/services/import-flow");
    const { requests } = await approvedWith(["REL-1"], [null]);
    const parent = await po.createPurchaseOrder(
      admin,
      [{ requestId: requests[0].id, quantity: 3000 }],
      { samplesApart: true },
    );
    await rounds.spawnWaitingRounds(admin, parent.id);
    await rounds.spawnSampleOrders(admin, parent.id);
    const children = await store.list("orders", {
      filter: { parentOrderId: parent.id },
    });
    const delivery = children.find((o) => o.roundIndex === 1)!;
    const samples = await rounds.sampleOrdersOf(parent.id);
    const stateOf = async (id: string) =>
      Object.fromEntries(
        (await milestonesOf((await store.get("orders", id))!)).map((v) => [
          v.key,
          v.state,
        ]),
      );
    const close = async (id: string, keys: string[]) => {
      for (const r of await store.list("requirements", {
        filter: { orderId: id },
      })) {
        const key = milestoneOfItem(r);
        if (key && keys.includes(key) && r.status === "pending")
          await store.update("requirements", r.id, { status: "done" });
      }
    };
    // Fora da espera, com o contrato e o sinal de cada um.
    for (const o of [delivery, ...samples]) {
      await store.update("orders", o.id, { held: null });
      await close(o.id, ["contract", "down-payment"]);
      await syncMilestones(o.id);
    }
    // Antes da inspeção da entrega: ninguém na Amostra.
    expect((await stateOf(delivery.id)).samples).toBe("na");
    for (const o of samples) {
      expect((await stateOf(o.id)).samples).not.toBe("active");
      expect(await samplesApply((await store.get("orders", o.id))!)).toBe(
        false,
      );
    }
    // Aprovada a inspeção da entrega: as cinco entram, a entrega não.
    await close(delivery.id, ["inspection"]);
    await syncMilestones(delivery.id);
    expect((await stateOf(delivery.id)).samples).toBe("na");
    expect(await samplesApply((await store.get("orders", delivery.id))!)).toBe(
      false,
    );
    for (const o of samples) {
      const now = (await store.get("orders", o.id))!;
      expect(now.sampleReleasedAt).toBeTruthy();
      const state = await stateOf(o.id);
      expect(state.samples).toBe("active");
      // A Pré-produção e a Inspeção dela encerram; o Booking espera a
      // amostra validada (dono, 24/12/2026).
      expect(state["pre-production"]).toBe("done");
      expect(state.inspection).toBe("done");
      expect(state.booking).toBe("waiting");
      // Não passa pela Produção: da Amostra, direto à Solicitação de Container.
      expect(state.production).toBe("done");
      const { productionFlowEntries } =
        await import("@/lib/services/flow-contribution");
      expect(
        productionFlowEntries({
          order: now,
          track: null,
          downPayment: null,
          milestones: await store.list("order_milestones", {
            filter: { orderId: o.id },
          }),
        }),
      ).toEqual([]);
      expect(await samplesApply(now)).toBe(true);
      const china = o.sampleIndex === 5;
      expect(stepApplies(now, "samples_brazil_received")).toBe(!china);
      expect(stepApplies(now, "samples_china_received")).toBe(china);
      const docs = (await requirementsOf(o.id)).filter(
        (r) => r.key === "sample_order",
      );
      expect(docs).toHaveLength(1);
      expect(JSON.parse(docs[0].value!).lines[0]).toMatchObject({
        quantity: 3,
        destination: china ? "china" : "brazil",
      });
    }
    // Aberta na Produção pela regra de antes: a rodada de hora em hora tira.
    const [open] = await store.list("order_milestones", {
      filter: { orderId: samples[0].id, key: "production" },
    });
    await store.update("order_milestones", open.id, {
      status: "active",
      completedAt: null,
    } as never);
    const { leaveSampleProduction } =
      await import("@/lib/services/sample-release");
    expect(await leaveSampleProduction()).toBe(1);
    expect(await leaveSampleProduction()).toBe(0);
    // Uma vez só.
    const at = (await store.get("orders", samples[0].id))!.sampleReleasedAt;
    await syncMilestones(delivery.id);
    expect((await store.get("orders", samples[0].id))!.sampleReleasedAt).toBe(
      at,
    );
  }, 60_000);
});

describe("amostras emergenciais (dono, 17/12/2026)", () => {
  it("mais cinco amostras com o ETD de hoje + X dias, uma vez só", async () => {
    const store = getStore();
    const { requests } = await approvedWith(["URG-1"], [null]);
    const parent = await po.createPurchaseOrder(
      admin,
      [{ requestId: requests[0].id, quantity: 3000 }],
      { samplesApart: true },
    );
    await rounds.spawnWaitingRounds(admin, parent.id);
    await rounds.spawnSampleOrders(admin, parent.id);
    await expect(
      rounds.spawnUrgentSampleOrders(supplierA, parent.id),
    ).rejects.toThrow();
    const { created } = await rounds.spawnUrgentSampleOrders(admin, parent.id);
    expect(created.map((o) => o.sampleIndex)).toEqual([6, 7, 8, 9, 10]);
    const etd = new Date(`${brasiliaDay()}T12:00:00Z`);
    etd.setUTCDate(etd.getUTCDate() + 3);
    expect(created.every((o) => o.sampleUrgent)).toBe(true);
    expect(
      created.every((o) => o.sampleEtd === etd.toISOString().slice(0, 10)),
    ).toBe(true);
    for (const o of created) {
      const items = await store.list("order_items", {
        filter: { orderId: o.id },
      });
      expect(items.map((i) => i.quantity)).toEqual([3]);
    }
    expect(await rounds.sampleOrdersOf(parent.id)).toHaveLength(10);
    // Dono, 18/12/2026: fora da espera, começa no Contrato; depois o Sinal;
    // com o sinal pago, a etapa Amostras e o Booking juntos.
    const { milestonesOf } = await import("@/lib/services/milestones");
    const { syncMilestones } = await import("@/lib/services/order-milestones");
    const { milestoneOfItem } = await import("@/lib/milestone-release");
    const { stepApplies } = await import("@/lib/services/import-flow");
    const stateOf = async (id: string) =>
      Object.fromEntries(
        (await milestonesOf((await store.get("orders", id))!)).map((v) => [
          v.key,
          v.state,
        ]),
      );
    for (const o of created) expect(o.held ?? null).toBeNull();
    const first = await stateOf(created[0].id);
    expect(first.contract).toBe("active");
    expect(first["down-payment"]).toBe("waiting");
    expect(first.samples).toBe("waiting");
    expect(first.booking).toBe("waiting");
    for (const k of [
      "new-order",
      "certification",
      "art-material",
      "art",
      "inspection",
    ])
      expect([k, first[k]]).toEqual([k, "done"]);
    // As quatro primeiras para o Brasil, a quinta para a China.
    const brazil = (await store.get("orders", created[0].id))!;
    const china = (await store.get("orders", created[4].id))!;
    // Sem o envio com rastreio no pedido de amostras (dono, 18/12/2026):
    // depois da retirada, o recebimento do destino dela.
    expect(stepApplies(brazil, "samples_brazil")).toBe(false);
    expect(stepApplies(brazil, "samples_china")).toBe(false);
    expect(stepApplies(china, "samples_china")).toBe(false);
    expect(stepApplies(china, "samples_brazil")).toBe(false);
    expect(stepApplies(brazil, "samples_brazil_received")).toBe(true);
    expect(stepApplies(brazil, "samples_china_received")).toBe(false);
    expect(stepApplies(china, "samples_china_received")).toBe(true);
    expect(stepApplies(china, "samples_brazil_received")).toBe(false);
    // Contrato assinado e sinal pago: abre a Amostra; o Booking espera a
    // amostra validada (dono, 24/12/2026).
    for (const r of await store.list("requirements", {
      filter: { orderId: brazil.id },
    })) {
      const key = milestoneOfItem(r);
      if (
        r.status === "pending" &&
        (key === "contract" || key === "down-payment")
      )
        await store.update("requirements", r.id, { status: "done" });
    }
    await syncMilestones(brazil.id);
    const after = await stateOf(brazil.id);
    expect(after.contract).toBe("done");
    expect(after["down-payment"]).toBe("done");
    expect(after.samples).toBe("active");
    expect(after.booking).toBe("waiting");
    // A data da retirada é uma por pedido, nos dados do pedido para o
    // booking (dono, 22/12/2026): nenhum produto nasce com a dele.
    const brazilItems = await store.list("order_items", {
      filter: { orderId: brazil.id },
    });
    expect(
      (
        await store.list("requirements", { filter: { orderId: brazil.id } })
      ).some((r) => /^sample_(pickup|photo_numbered)__/.test(r.key)),
    ).toBe(false);
    const day = addDaysIso(brasiliaDay(), 2);
    const ship = await import("@/lib/services/order-shipping");
    await expect(
      ship.saveOrderShipping(supplierA, brazil.id, {
        pickupDate: "31/12/2026",
      }),
    ).rejects.toThrow("shipping_invalid_pickup");
    await ship.saveOrderShipping(supplierA, brazil.id, { pickupDate: day });
    expect((await ship.orderShippingOf(brazil.id))?.pickupDate).toBe(day);
    // Produto sem a amostra aprovada não entra nas caixas nem sai o envio.
    const early = (await ship.orderShippingView(supplierA, brazil.id))!;
    expect(early.units.every((u) => !u.approved)).toBe(true);
    expect(early.missing).toContain("approval");
    // Quem valida os dados e as caixas é quem tem a ação (dono, 23/12/2026).
    const { attachAccess } = await import("@/lib/auth/access-cache");
    for (const actions of [[], ["inspection.validate"]]) {
      const operator = { ...admin, id: "op-acao", role: "operator" } as User;
      attachAccess(operator, { screens: ["orders"], actions });
      expect(
        (await ship.orderShippingView(operator, brazil.id))?.canReview,
      ).toBe(actions.length > 0);
    }
    await expect(
      ship.addShippingBox(supplierA, brazil.id, {
        items: [
          {
            orderItemId: early.units[0].orderItemId,
            variation: early.units[0].variation,
            qty: 1,
          },
        ],
        photoDocumentId: "qualquer",
        videoDocumentId: "qualquer",
        lengthCm: 40,
        widthCm: 30,
        heightCm: 20,
        label: "CX-1",
      }),
    ).rejects.toThrow("shipping_box_not_approved");
    // Fotos da amostra e aprovação (dono, 20/12/2026): sem a amostra de
    // cada produto aprovada, a retirada não fecha e o passo seguinte não
    // abre. Na emergencial: a foto na balança, a balança com água
    // (opcional) e o vídeo.
    const pickedNow = async () =>
      (
        await store.list("import_steps", {
          filter: { orderId: brazil.id, key: "samples_picked" },
        })
      )[0]?.value ?? null;
    expect(await pickedNow()).toBeNull();
    const reqs = () =>
      store.list("requirements", { filter: { orderId: brazil.id } });
    const laneOf = async (base: string, itemId: string) =>
      (await reqs()).find((r) => r.key === `${base}__${itemId}`)!;
    const kinds = (await reqs())
      .filter((r) => r.key.endsWith(`__${brazilItems[0].id}`))
      .map((r) => [r.key.split("__")[0], r.type, r.required]);
    expect(kinds).toEqual(
      expect.arrayContaining([
        ["sample_photo_scale", "photo", true],
        ["sample_photo_water", "photo", false],
        ["sample_video", "file", true],
        ["sample_review", "approval", true],
      ]),
    );
    expect(kinds.some(([k]) => k === "sample_photo_box")).toBe(false);
    expect(kinds.some(([k]) => k === "sample_photo_package")).toBe(false);
    const send = async (base: string, itemId: string) => {
      const req = await laneOf(base, itemId);
      const doc = await uploadDocument(
        supplierA,
        new File([new Uint8Array([1, 2, 3])], `${base}.jpg`, {
          type: "image/jpeg",
        }),
        { orderId: brazil.id, requirementId: req.id, type: "photo" },
      );
      await engine.submitRequirement(supplierA, req.id, {
        documentId: doc.id,
      });
    };
    const one = brazilItems[0].id;
    // Sem as fotos obrigatórias, nada a aprovar.
    await expect(
      engine.decideRequirement(
        admin,
        (await laneOf("sample_review", one)).id,
        "approve",
      ),
    ).rejects.toThrow();
    await send("sample_photo_scale", one);
    // O vídeo em massa (dono, 23/12/2026): só vídeo, e grava de verdade.
    const { bulkFillLane } = await import("@/lib/services/step-bulk-fill");
    const bulkVideo = (name: string, type: string) =>
      bulkFillLane(supplierA, {
        stepId: "production/sample",
        orderId: brazil.id,
        lane: "sample_video",
        itemIds: [one],
        value: null,
        file: new File([new Uint8Array([1, 2, 3])], name, { type }),
        uploadedFileId: null,
        uploadedPhotoId: null,
      });
    await expect(bulkVideo("foto.png", "image/png")).rejects.toThrow(
      "video_only",
    );
    expect((await laneOf("sample_video", one)).status).toBe("pending");
    expect(await bulkVideo("amostra.mov", "video/quicktime")).toMatchObject({
      filled: 1,
      failed: 0,
    });
    expect((await laneOf("sample_video", one)).status).not.toBe("pending");
    // Reprovada com o motivo: as fotos e o vídeo voltam para o fornecedor.
    await engine.decideRequirement(
      admin,
      (await laneOf("sample_review", one)).id,
      "reject",
      "Foto sem a balança visível",
    );
    expect((await laneOf("sample_photo_scale", one)).status).toBe("rejected");
    expect((await laneOf("sample_photo_scale", one)).note).toBe(
      "Foto sem a balança visível",
    );
    await send("sample_photo_scale", one);
    await send("sample_video", one);
    expect((await laneOf("sample_review", one)).status).toBe("pending");
    // O fornecedor não aprova a própria amostra.
    await expect(
      engine.decideRequirement(
        supplierA,
        (await laneOf("sample_review", one)).id,
        "approve",
      ),
    ).rejects.toThrow();
    for (const item of brazilItems) {
      if (item.id !== one) {
        await send("sample_photo_scale", item.id);
        await send("sample_video", item.id);
      }
      expect(await pickedNow()).toBeNull();
      await engine.decideRequirement(
        admin,
        (await laneOf("sample_review", item.id)).id,
        "approve",
      );
    }
    // As caixas e os dados de envio do pedido de amostras (dono,
    // 21/12/2026): sem a aprovação deles, a retirada não fecha.
    expect(await pickedNow()).toBeNull();
    const { sendOrderShipping } = await import("./helpers/inspection-sheet");
    // Produtos aprovados e caixas por montar (dono, 22/12/2026): o pedido não
    // está concluído na lista, e a pendência vai para quem está com a vez.
    const { shippingProgressOf } =
      await import("@/lib/services/shipping-progress");
    const { pendingTasksFor } = await import("@/lib/services/tasks");
    const now = async () => {
      const order = (await store.get("orders", brazil.id))!;
      return (await shippingProgressOf([order]))
        .get(order.id)!
        .pending.map((p) => p.action);
    };
    const tasksOf = async (user: typeof admin) =>
      (await pendingTasksFor(user))
        .filter((x) => x.orderId === brazil.id)
        .map((x) => `${x.stepKey ?? ""}:${x.text?.title ?? ""}`)
        .filter((x) => x.startsWith("samples_"));
    expect(await now()).toContain("boxes");
    expect(await tasksOf(supplierA)).toEqual([
      "samples_shipping:orderShipping.task.fill.title",
    ]);
    expect(await tasksOf(admin)).toEqual([]);
    // A caixa pede a foto e o vídeo (dono, 23/12/2026).
    const [unit] = (await ship.orderShippingView(supplierA, brazil.id))!.units;
    await expect(
      ship.addShippingBox(supplierA, brazil.id, {
        items: [
          {
            orderItemId: unit.orderItemId,
            variation: unit.variation,
            qty: 1,
          },
        ],
        photoDocumentId: "qualquer",
        videoDocumentId: null,
        lengthCm: 40,
        widthCm: 30,
        heightCm: 20,
        label: "CX-1",
      }),
    ).rejects.toThrow("shipping_box_video");
    await sendOrderShipping(supplierA, brazil.id, undefined, day);
    expect(await now()).toEqual(["validate"]);
    expect(await tasksOf(supplierA)).toEqual([]);
    expect(await tasksOf(admin)).toEqual([
      "samples_shipping:orderShipping.task.review.title",
    ]);
    await sendOrderShipping(supplierA, brazil.id, admin, day);
    expect(await now()).toEqual([]);
    expect(await pickedNow()).toBe(day);
    // Validada, o Booking dela abre e a solicitação aérea nasce sozinha.
    expect((await stateOf(brazil.id)).booking).toBe("active");
    const airOf = async (id: string) =>
      (await store.list("freight_bookings")).filter((b) =>
        b.orderIds.includes(id),
      );
    expect((await airOf(brazil.id)).map((b) => b.mode)).toEqual(["air"]);
    expect(await airOf(created[1].id)).toEqual([]);
    // Com a retirada, a conferência no show room do Brasil já abre.
    const { showroomView } = await import("@/lib/services/sample-flow");
    expect((await showroomView(admin, brazil))?.open).toBe(true);
    // O pedido que não é de amostras não ganha as fotos por produto.
    const { adoptSamplePickupLanesFor } =
      await import("@/lib/services/sample-pickup");
    expect(await adoptSamplePickupLanesFor([parent.id, brazil.id])).toBe(0);
    // Pedido de antes, sem os itens por produto: a lista do passo e o job os
    // criam sem ninguém abrir o pedido (dono, 23/12/2026).
    const { adoptAllSamplePickupLanes } =
      await import("@/lib/services/sample-pickup");
    const old = await store.create("orders", {
      ...brazil,
      id: undefined,
      number: 9_900_001,
      status: "INSPECTION",
    } as never);
    await store.create("order_items", {
      ...brazilItems[0],
      id: undefined,
      orderId: old.id,
    } as never);
    expect(await adoptAllSamplePickupLanes()).toBeGreaterThan(0);
    expect(
      (await store.list("requirements", { filter: { orderId: old.id } })).some(
        (r) => r.key.startsWith("sample_video__"),
      ),
    ).toBe(true);
    expect(await adoptAllSamplePickupLanes()).toBe(0);
    await expect(
      rounds.spawnUrgentSampleOrders(admin, parent.id),
    ).rejects.toThrow("urgent_samples_already");
  }, 60_000);
});

describe("origem book do pedido (dono, 17/12/2026)", () => {
  it("book só na 1ª compra do produto; book e fora de book não se misturam", async () => {
    const { inquiryOrderOrigin } = await import("@/lib/services/inquiry-order");
    const store = getStore();
    const bought = (await store.list("order_items")).find((i) => i.productId)!;
    const fresh = "prod-never-bought";
    expect(
      await inquiryOrderOrigin([{ bookingItemId: "bk1", productId: fresh }]),
    ).toBe("book");
    expect(
      await inquiryOrderOrigin([
        { bookingItemId: "bk1", productId: bought.productId },
      ]),
    ).toBe("other");
    expect(
      await inquiryOrderOrigin([{ bookingItemId: "", productId: fresh }]),
    ).toBe("other");
    expect(
      await inquiryOrderOrigin([
        { bookingItemId: "bk1", productId: fresh },
        { bookingItemId: "", productId: "x" },
      ]),
    ).toBe("mixed");
  });
});

describe("pedido criado antes de 17/12/2026: gerar o pedido de amostras", () => {
  it("o pedido de amostras nasce filho do pai e os itens antigos deixam de esperar", async () => {
    const store = getStore();
    const first = brasiliaDay();
    const { requests } = await approvedWith(
      ["OLD-1"],
      [
        buildSchedule({
          intervalDays: 30,
          firstDate: first,
          quantities: [1500, 1500],
        }),
      ],
    );
    // Do jeito antigo: sem `samplesApart`, com os dados do pedido de
    // importação (o pedido veio da tela de criação).
    const parent = await po.createPurchaseOrder(admin, [
      { requestId: requests[0].id, quantity: 3000 },
    ]);
    await store.update("orders", parent.id, {
      importTerms: { deliveries: [] } as never,
    });
    await rounds.spawnWaitingRounds(admin, parent.id);
    const children = await store.list("orders", {
      filter: { parentOrderId: parent.id },
    });
    const one = children.find((o) => o.roundIndex === 1)!;
    expect(
      (await requirementsOf(one.id)).find((r) => r.key === "sample_order")
        ?.status,
    ).toBe("pending");
    const { sample } = await rounds.adoptSampleOrder(admin, parent.id);
    expect(sample.sampleOrder).toBe(true);
    expect(sample.parentOrderId).toBe(parent.id);
    expect((await store.get("orders", parent.id))?.samplesApart).toBe(true);
    for (const o of [parent, ...children]) {
      const old = (await requirementsOf(o.id)).filter((r) =>
        ["sample_order", "sample_order_supplier"].includes(r.key),
      );
      expect(old.every((r) => r.status === "done" && !r.required)).toBe(true);
    }
    const { orderedSamples } = await import("@/lib/services/sample-flow");
    expect((await orderedSamples(one.id))?.[0].quantity).toBe(15);
    // Uma vez só.
    await expect(rounds.adoptSampleOrder(admin, parent.id)).rejects.toThrow(
      "sample_adopt_not_applicable",
    );
  }, 60_000);
});
