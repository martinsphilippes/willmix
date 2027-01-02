import { actorOf } from "./helpers/actor";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { setTestFamily } from "./helpers/book-family";
import { groupOf } from "./helpers/groups";
import { itemGroupKey } from "@/lib/order-groups";
import { agencyTakesOrder, releaseForBooking, withTempStore } from "./setup";
import { approveMilestones } from "./helpers/approvals";
import { completeCertification } from "./helpers/certification";
import {
  sendInspectionSheet,
  sendOrderShipping,
} from "./helpers/inspection-sheet";
import { xlsxBytes } from "./xlsx-fixture";

// Os cenários do pedido de compra percorrem o mapa em memória: com a
// liberação pelos marcos (fase 5d) levam até ~6 s aqui e passavam dos 15 s
// no CI (como o cenário longo de tests/unit/purchase-rounds.test.ts).
vi.setConfig({ testTimeout: 60_000 });

/*
 * Pedido de compra (docs/PURCHASE_ORDER.md): as solicitações aprovadas do
 * mesmo fornecedor, com o produto cadastrado, viram um pedido. "Pedido
 * criado" conclui sozinho; a Preparação traz as três raias (fornecedor,
 * agência de arte e certificadora) item a item, com a ordem dentro delas; o
 * contrato só conclui com os dois arquivos assinados.
 */
withTempStore();

const { orderRelease } = await import("@/lib/services/order-milestones");
const { requirementReleased } = await import("@/lib/milestone-release");
const { approveSample } = await import("./helpers/sampling");
const gates = await import("./helpers/product-gates");

const { signPurchaseContract } = await import("./helpers/contract");
const { getStore } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const lots = await import("@/lib/services/booking-lots");
const svc = await import("@/lib/services/supplier-requests");
const product = await import("@/lib/services/supplier-request-product");
const po = await import("@/lib/services/purchase-order");
const engine = await import("@/lib/workflow/engine");
const signature = await import("@/lib/services/order-signature");
const { uploadDocument } = await import("@/lib/services/documents");
const { pendingTasksFor } = await import("@/lib/services/tasks");
type User = import("@/lib/db").User;

let admin: User;
let supplierA: User;
let agency: User;
let ocp: User;
let agent: User;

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

/** Duas solicitações aprovadas do fornecedor A, cada uma com o produto cadastrado. */
async function approvedProducts(
  partnerId: string | null = null,
  codes: [string, string] = ["PO-1", "PO-2"],
  /** Linha dos produtos (padrão: a primeira, que não exige certificação). */
  lineIdOf: string | null = null,
) {
  const store = getStore();
  const lot = await lots.createBookingLotFromSheet(
    admin,
    sheet([row(codes[0], "Glass jar 350ml"), row(codes[1], "Glass cup tall")]),
  );
  if (partnerId) await lots.setBookingLotPartner(admin, lot.id, partnerId);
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
  const lineId = lineIdOf ?? (await store.list("product_lines"))[0].id;
  const out = [];
  for (const [i, item] of items.entries()) {
    const request = await svc.openSupplierRequest(admin, {
      itemId: item.id,
      alternativeIds: [],
      quantity: null,
      needs: null,
      searchQuery: null,
    });
    // Só o fornecedor responde: com parceiro, um login do parceiro.
    const answerer = partnerId
      ? { ...supplierA, partyId: partnerId }
      : supplierA;
    await svc.answerSupplierRequest(answerer, request.id, {
      canDo: "yes",
      price: 1.1 + i,
      currency: "USD",
      moq: 1000,
      leadTimeDays: 30,
      note: null,
    });
    await svc.decideSupplierRequest(admin, request.id, "approved", null);
    await approveSample(admin, request.id);
    await product.createProductFromRequest(admin, request.id, {
      name: `Produto PO ${i + 1}`,
      lineId,
      itemIds: [item.id],
    });
    out.push(request);
  }
  return out;
}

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
  agent = users.find((u) => u.role === "logistics")!;
  agency = users.find((u) => u.email === "agencia@design.com")!;
  ocp = users.find((u) => u.email === "ocp@certifica.com")!;
  // Estes testes seguem a reconferência no pedido (NCM pela tela fiscal, MOQ
  // e prazo pelo fornecedor); o padrão sem ela fica em
  // tests/unit/order-recheck.test.ts (dono, 15/12/2026).
  const { setSetting } = await import("@/lib/settings");
  await setSetting("orderRecheckNcm", true);
  await setSetting("orderRecheckMoqLeadTime", true);
});

describe("pedido de compra", () => {
  it("junta os produtos aprovados do fornecedor e abre as raias na sequência do mapa", async () => {
    const store = getStore();
    // Brinquedos exige Inmetro: certificado e arte final com o selo entram.
    const [r1, r2] = await approvedProducts(
      null,
      ["PO-1", "PO-2"],
      "linha-brinquedos",
    );
    const groups = (await po.listPurchaseCandidates(admin))!;
    const group = groups.find((g) => g.supplierId === r1.supplierId)!;
    expect(group.candidates.map((c) => c.request.id).sort()).toEqual(
      [r1.id, r2.id].sort(),
    );

    const order = await po.createPurchaseOrder(admin, [
      { requestId: r1.id, quantity: null },
      { requestId: r2.id, quantity: 5000 },
    ]);
    expect(order).toMatchObject({
      flow: "supplier_request",
      supplierId: r1.supplierId,
      fobCurrency: "USD",
      status: "PREPARATION",
    });
    // Bolsão das agências (dono, 18/12/2026): o pedido nasce sem agência;
    // aqui ela entra como quando inicia o trabalho.
    expect(order.agencyId).toBeNull();
    expect((await agencyTakesOrder(order.id)).agencyId).toBe(agency.partyId);
    expect(order.ocpId).toBeTruthy();
    const customer = await store.get("parties", order.customerId);
    // Comprador: o cadastro de cliente da Wellmix com o CODEMP do Sankhya (3).
    expect(customer).toMatchObject({ type: "customer", sankhyaCode: "3" });
    const items = await store.list("order_items", {
      filter: { orderId: order.id },
    });
    expect(items.map((i) => i.quantity).sort()).toEqual([3000, 5000]);
    expect(order.fobTotal).toBeCloseTo(1.1 * 3000 + 2.1 * 5000);
    // A solicitação fica presa ao pedido e sai da lista de candidatas.
    expect((await store.get("supplier_requests", r1.id))!.orderId).toBe(
      order.id,
    );
    await expect(
      po.createPurchaseOrder(admin, [{ requestId: r1.id, quantity: null }]),
    ).rejects.toThrow("purchase_order_taken");

    // As raias, item a item: cadastro (NCM e ficha), fornecedor, arte e
    // certificadora (a linha exige certificação), com o memorial da Wellmix.
    const reqs = await requirementsOf(order.id);
    const prep = reqs.filter((r) => r.key.includes("__"));
    // Sem o pedido mínimo na Embalagem (dono, 17/12/2026).
    expect(prep).toHaveLength(2 * 10);
    const roles = new Set(prep.map((r) => r.role));
    // Certificado: da certificadora (OCP) do pedido (dono, 14/11/2026).
    expect(roles).toEqual(new Set(["supplier", "agency", "operator", "ocp"]));
    // Avisos das raias: fornecedor e certificadora na hora; a agência só com
    // a faca e a foto em alta; Vendas fica sabendo do que vem.
    const linked = async (u: User) =>
      (
        await store.list("notifications", {
          filter: { userId: u.id, channel: "inapp" },
        })
      ).filter((n) => n.link === `/app/orders/${order.id}`);
    // O contrato antes da Embalagem (dono, 17/12/2026): o fornecedor é
    // avisado da Embalagem só com o contrato assinado.
    expect(await linked(supplierA)).toHaveLength(0);
    // A certificadora só com o memorial enviado: o certificado espera por
    // ele (dono, 06/12/2026).
    expect(await linked(ocp)).toHaveLength(0);
    expect(await linked(agency)).toHaveLength(0);
    // Vendas: quem tem a ação "Receber o aviso de pedido de compra" (padrão:
    // quem abre Pós-venda, como o operador de compras do seed).
    const operator = (await store.list("users")).find(
      (u) => u.email === "operador@wellmix.com",
    )!;
    expect(
      (await linked(operator)).some((n) => /o que vem/.test(n.subject)),
    ).toBe(true);
    expect(
      (await linked(admin)).some((n) => /NCM e ficha/.test(n.subject)),
    ).toBe(true);

    const [itemA, itemB] = [...items].sort((a, b) =>
      a.createdAt.localeCompare(b.createdAt),
    );
    const k = (base: string, id: string) => `${base}__${id}`;
    // O contrato antes da Embalagem (dono, 17/12/2026): o die cut espera as
    // duas assinaturas.
    await expect(
      submit(supplierA, order.id, k("die_cut", itemA.id), { file: "cedo.pdf" }),
    ).rejects.toThrow("stage_not_active");
    // Pedido de amostras (P17): a Wellmix decide antes de assinar.
    const before = (await signature.getOrderSignatureView(admin, order.id))!;
    expect(before.samplesPending).toBe(true);
    expect(before.canSign).toBeNull();
    await expect(
      signature.signOrderDocument(admin, order.id, {
        name: "Ana Wellmix",
        agree: true,
        hash: before.hash,
        signedFile: pdf("cedo.pdf"),
      }),
    ).rejects.toThrow("signature_samples_pending");
    // 5 × 3 por variante: o produto A tem duas variantes; o B, nenhuma (conta 1).
    const pv = await import("@/lib/services/product-variants");
    for (const name of ["Azul", "Verde"])
      await pv.upsertProductVariant(admin, itemA.productId!, {
        name,
        factoryItemCode: `PO-1-${name}`,
        sortOrder: 0,
      });
    const samples = await import("@/lib/services/sample-order");
    const doc = await samples.decideSampleOrder(admin, order.id, {
      status: "ordered",
    });
    expect(doc.lines.map((l) => [l.itemId, l.variants, l.quantity])).toEqual([
      [itemA.id, 2, 30],
      [itemB.id, 1, 15],
    ]);
    await expect(
      samples.decideSampleOrder(admin, order.id, { status: "none" }),
    ).rejects.toThrow("sample_order_already_done");
    // O fornecedor aceita o pedido de amostras à parte.
    const supplierView = (await samples.getSampleOrderView(
      supplierA,
      order.id,
    ))!;
    expect(supplierView.canAccept).toBe(true);
    await samples.acceptSampleOrder(supplierA, order.id, {
      name: "Li Supplier",
      agree: true,
      hash: doc.hash,
    });
    expect(
      (await requirementsOf(order.id)).find(
        (r) => r.key === "sample_order_supplier",
      )!.status,
    ).toBe("done");
    const view = (await signature.getOrderSignatureView(admin, order.id))!;
    // Assinado antes da Embalagem e do Artwork (dono, 17/12/2026).
    expect(view.document.finalArts).toHaveLength(0);
    // A Wellmix já nasce assinada com a assinatura dela (dono, 18/12/2026);
    // a pendência é só do fornecedor.
    expect(view.canSign).toBeNull();
    expect(view.wellmix?.method).toBe("stamp");
    expect(
      (await requirementsOf(order.id)).find(
        (r) => r.key === "order_signed_wellmix",
      )!.status,
    ).toBe("done");
    await signature.signOrderDocument(supplierA, order.id, {
      name: "Li Supplier",
      agree: true,
      hash: view.hash,
      signedFile: pdf("contrato-fornecedor.pdf"),
    });
    expect(await linked(supplierA)).toHaveLength(1);
    // Assinado pelos dois, mas a produção espera o sinal (a condição do
    // fornecedor tem parcela no pedido gerado) ou a conta corrente (P12?).
    const downPayment = (await requirementsOf(order.id)).find(
      (r) => r.key === "down_payment",
    )!;
    expect(downPayment.status).toBe("pending");
    const { productionStartFor } = signature;
    expect((await productionStartFor(order.id)).at).toBeNull();

    // NCM e ficha: o sistema confere; ninguém marca à mão.
    const ncmReq = reqs.find((r) => r.key === k("ncm_validated", itemA.id))!;
    await expect(
      engine.submitRequirement(admin, ncmReq.id, { value: "ok" }),
    ).rejects.toThrow();
    // Um processo só (dono, 05/12/2026): a arte de cada produto espera só o
    // die cut dele; a foto em alta, o MOQ e o prazo não seguram, e não há
    // aprovação do material de arte.
    await expect(
      submit(agency, order.id, k("art", itemA.id), { file: "arte.pdf" }),
    ).rejects.toThrow("lane_prerequisite");
    for (const item of [itemA, itemB]) {
      await submit(supplierA, order.id, k("die_cut", item.id), {
        file: "faca.pdf",
      });
      await submit(supplierA, order.id, k("hd_photo", item.id), {
        file: "foto.pdf",
      });
      await submit(supplierA, order.id, k("moq_confirmed", item.id), {
        value: "1000",
      });
      await submit(supplierA, order.id, k("lead_time_confirmed", item.id), {
        value: "30",
      });
    }
    // A arte espera também o certificado dos dois (dono, 02/01/2027).
    const released = async () =>
      (await linked(agency)).filter((n) => /arte liberada/.test(n.subject));
    // O certificado espera o memorial de certificação da Wellmix (dono,
    // 06/12/2026).
    await expect(
      submit(ocp, order.id, k("certificate", itemA.id), { file: "c.pdf" }),
    ).rejects.toThrow("lane_prerequisite");
    for (const item of [itemA, itemB]) {
      const memorial = (await requirementsOf(order.id)).find(
        (r) => r.key === k("cert_memorial_item", item.id),
      )!;
      await engine.submitRequirement(
        await actorOf(admin, memorial.id),
        memorial.id,
        {
          value: "sent",
          memorial: true,
        },
      );
    }
    // A certificadora é avisada quando o memorial chega.
    expect((await linked(ocp)).length).toBeGreaterThan(0);
    await submit(ocp, order.id, k("certificate", itemA.id), {
      file: "certificado.pdf",
    });
    expect(await released()).toHaveLength(0);
    await expect(
      submit(agency, order.id, k("art", itemA.id), { file: "arte.pdf" }),
    ).rejects.toThrow("lane_prerequisite");
    await submit(ocp, order.id, k("certificate", itemB.id), { file: "c.pdf" });
    // Um aviso por produto, quando o último certificado chegou.
    expect(await released()).toHaveLength(2);

    // Artwork pronto (dono, 17/12/2026): sem a validação da Wellmix; a arte
    // final depois da arte.
    expect(reqs.some((r) => r.key.startsWith("art_review__"))).toBe(false);
    await expect(
      submit(agency, order.id, k("art_final", itemA.id), { file: "final.pdf" }),
    ).rejects.toThrow("lane_prerequisite");
    await submit(agency, order.id, k("art", itemA.id), { file: "arte.pdf" });
    await submit(agency, order.id, k("art_final", itemA.id), {
      file: "final.pdf",
    });

    // Resto das raias: o item B.
    await submit(agency, order.id, k("art", itemB.id), { file: "b.pdf" });
    await submit(agency, order.id, k("art_final", itemB.id), { file: "f.pdf" });

    // Fornecedor, artwork e certificado prontos: a Pré-produção espera o
    // cadastro (NCM validado e ficha completa de cada produto, P9/P14).
    await gates.validateNcm(admin, itemA.productId!);
    expect(
      (await requirementsOf(order.id)).find(
        (r) => r.key === k("ncm_validated", itemA.id),
      )!.status,
    ).toBe("done");
    await gates.readyOrderProducts(admin, order.id);
    // Aprovações do mapa no fim dos marcos (docs/MILESTONES.md).
    await approveMilestones(admin, order.id);
    await completeCertification(admin, order.id);
  });

  it("o comprador é o cliente com o CODEMP, nunca o cadastro de fornecedor da mesma empresa", async () => {
    const store = getStore();
    // A mesma empresa também cadastrada como fornecedor (como vem do Sankhya), mais antiga.
    await store.create("parties", {
      type: "supplier",
      name: "WELLMIX (fornecedor)",
      country: "BR",
      email: null,
      phone: null,
      taxId: "09517464000306",
      notes: null,
      active: true,
      sankhyaCode: "3",
    } as never);
    const buyer = await po.purchaseOrderCustomer();
    expect(buyer).toMatchObject({ id: "wellmix-sc", type: "customer" });
  });

  it("recusa produtos de fornecedores ou moedas diferentes e solicitação sem produto", async () => {
    await expect(po.createPurchaseOrder(admin, [])).rejects.toThrow(
      "purchase_order_choose_items",
    );
    await expect(
      po.createPurchaseOrder(supplierA, [{ requestId: "x", quantity: null }]),
    ).rejects.toThrow();
  });
});

/**
 * Pedido de compra levado até o contrato pela sequência do mapa: fornecedor,
 * arte (e certificado, quando a linha exige), cadastro e as duas assinaturas.
 */
/**
 * Minhas pendências do fornecedor (Trading) no pedido, por passo: a etapa
 * do caminho dele em "Etapas que chegam até você" (dono, 16/11/2026: do Book
 * à Invoice; docs/historico/EVOLUTION_PLAN.md).
 */
async function supplierStepsOf(order: { number: number }) {
  return Object.fromEntries(
    (await pendingTasksFor(supplierA))
      .filter((t) => t.orderNumber === order.number && t.stepKey)
      .map((t) => [t.stepKey!, t.group]),
  );
}

/** O Supplier baixa o artwork pronto de cada produto (Artwork pronto). */
async function downloadArtworks(orderId: string) {
  const { noteArtworkDownload } = await import("@/lib/services/art-download");
  for (const r of await requirementsOf(orderId))
    if (
      (r.key.startsWith("art__") || r.key.startsWith("art_final__")) &&
      r.status === "done" &&
      r.documentId
    )
      await noteArtworkDownload(supplierA, r.documentId);
}

async function signedPurchaseOrder(
  codes: [string, string],
  lineId: string | null = null,
  /** Pedido de amostras: "none" (padrão) ou gerado e aceito pelo fornecedor. */
  samplesStatus: "none" | "ordered" = "none",
) {
  const store = getStore();
  const [r1, r2] = await approvedProducts(null, codes, lineId);
  const createdOrder = await po.createPurchaseOrder(admin, [
    { requestId: r1.id, quantity: null },
    { requestId: r2.id, quantity: null },
  ]);
  // Bolsão das agências (dono, 18/12/2026): o pedido nasce sem agência;
  // a agência entra quando inicia o trabalho.
  const order = await agencyTakesOrder(createdOrder.id);
  const items = await store.list("order_items", {
    filter: { orderId: order.id },
  });
  const k = (base: string, id: string) => `${base}__${id}`;
  // O contrato antes da Embalagem (dono, 17/12/2026): pedido de amostras e
  // as duas assinaturas logo com o pedido feito.
  const samples = await import("@/lib/services/sample-order");
  if (samplesStatus === "ordered") {
    const doc = await samples.decideSampleOrder(admin, order.id, {
      status: "ordered",
    });
    // Aceitar o pedido de amostras é do contrato (P17): em Minhas
    // pendências, na etapa Assinar o pedido (não em Aprovar a arte).
    expect(
      (await pendingTasksFor(supplierA)).find(
        (t) =>
          t.orderId === order.id &&
          t.items?.some((i) => i.key === "sample_order_supplier"),
      ),
    ).toMatchObject({
      group: "supplier.sign",
      link: `/app/orders/${order.id}`,
    });
    await samples.acceptSampleOrder(supplierA, order.id, {
      name: "Li Supplier",
      agree: true,
      hash: doc.hash,
    });
  } else {
    // Sem amostras neste pedido: o aceite do fornecedor fica dispensado.
    await samples.decideSampleOrder(admin, order.id, { status: "none" });
    expect(
      (await requirementsOf(order.id)).find(
        (r) => r.key === "sample_order_supplier",
      ),
    ).toMatchObject({ status: "done", value: "not_applicable" });
  }
  const view = (await signature.getOrderSignatureView(admin, order.id))!;
  // A Wellmix já nasce assinada (dono, 18/12/2026): só o fornecedor assina.
  expect(view.wellmix?.method).toBe("stamp");
  for (const [who, name] of [[supplierA, "Li Supplier"]] as const)
    await signature.signOrderDocument(who, order.id, {
      name,
      agree: true,
      hash: view.hash,
      signedFile: pdf(`${name}.pdf`),
    });
  for (const item of items) {
    await submit(supplierA, order.id, k("die_cut", item.id), { file: "f.pdf" });
    await submit(supplierA, order.id, k("hd_photo", item.id), {
      file: "h.pdf",
    });
    await submit(supplierA, order.id, k("moq_confirmed", item.id), {
      value: "1000",
    });
    await submit(supplierA, order.id, k("lead_time_confirmed", item.id), {
      value: "30",
    });
  }
  // Fase 5d: a arte só depois do marco Material de arte (com a aprovação).
  await approveMilestones(admin, order.id);
  // Artwork pronto (dono, 17/12/2026): a agência sobe o artwork, sem a
  // validação da Wellmix, e o Supplier o baixa.
  for (const item of items)
    await submit(agency, order.id, k("art", item.id), { file: "a.pdf" });
  await downloadArtworks(order.id);
  await gates.readyOrderProducts(admin, order.id);
  // Aprovações do mapa no fim dos marcos (docs/MILESTONES.md).
  await approveMilestones(admin, order.id);
  // Conta corrente: o sinal conclui com as assinaturas; a Diretoria aprova.
  await approveMilestones(admin, order.id);
  return { order, items };
}

describe("pedido de compra: o que libera na criação (fase 5d)", () => {
  it("contrato e certificado liberados; Embalagem e Artwork pronto esperam o contrato; a arte de cada produto espera o die cut e a foto em alta", async () => {
    const store = getStore();
    // Pedido de compra de verdade do cenário das raias.
    const [r1] = await approvedProducts(
      null,
      ["MR-1", "MR-2"],
      "linha-brinquedos",
    );
    const created = await po.createPurchaseOrder(admin, [
      { requestId: r1.id, quantity: null },
    ]);
    const found = (await orderRelease(created.id))!;
    const reqs = await store.list("requirements", {
      filter: { orderId: created.id },
    });
    const released = (base: string) => {
      const r = reqs.find((x) => x.key.startsWith(`${base}__`))!;
      return requirementReleased(created, r, found.release);
    };
    expect(released("certificate")).toBe(true);
    // O contrato antes da Embalagem (dono, 17/12/2026): a Embalagem e o
    // Artwork pronto esperam as duas assinaturas.
    expect(released("die_cut")).toBe(false);
    expect(released("art")).toBe(false);
    const art = reqs.find((x) => x.key.startsWith("art__"))!;
    const { blockedBy, baseKeyOf } = await import("@/lib/purchase-lanes");
    // Embalagem 100% (dono, 17/12/2026): também o prazo.
    expect(blockedBy(art.key, reqs).map(baseKeyOf)).toEqual([
      "die_cut",
      "hd_photo",
      "lead_time_confirmed",
      // E o certificado do produto que precisa dele (dono, 02/01/2027).
      "certificate",
    ]);
    // A arte final espera o artwork e o certificado do produto.
    const final = reqs.find((x) => x.key.startsWith("art_final__"))!;
    expect(blockedBy(final.key, reqs).length).toBeGreaterThan(0);
    const contract = reqs.find((r) => r.key === "sample_order")!;
    expect(requirementReleased(created, contract, found.release)).toBe(true);
    // Avisos de "liberado" uma vez por marco (auditoria).
    const audits = await store.list("audit_log", {
      filter: {
        entity: "order",
        entityId: created.id,
        action: "milestone.released",
      },
    });
    const keys = audits.map(
      (a) => (a.after as { milestone: string }).milestone,
    );
    expect(keys).toEqual(
      expect.arrayContaining(["new-order", "contract", "certification"]),
    );
    expect(keys).not.toContain("art-material");
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe("pedido de compra: sequência do mapa do processo", () => {
  it("linha sem certificação: sem certificado nem arte final; o contrato vem da arte validada", async () => {
    const store = getStore();
    const [r1] = await approvedProducts(null, ["SQ-0", "SQ-00"]);
    const order = await po.createPurchaseOrder(admin, [
      { requestId: r1.id, quantity: null },
    ]);
    const keys = (await requirementsOf(order.id)).map(
      (r) => r.key.split("__")[0],
    );
    expect(keys).not.toContain("certificate");
    expect(keys).not.toContain("art_final");
    expect(keys).toEqual(
      expect.arrayContaining(["ncm_validated", "sheet_complete", "art"]),
    );
    // A certificadora não recebe nada deste pedido.
    const ocpNotes = await store.list("notifications", {
      filter: { userId: ocp.id, channel: "inapp" },
    });
    expect(ocpNotes.some((n) => n.link === `/app/orders/${order.id}`)).toBe(
      false,
    );
  });

  it("sinal pago libera a produção; o início dela conta da liberação", async () => {
    const store = getStore();
    const { order } = await signedPurchaseOrder(["SQ-1", "SQ-2"]);
    // Assinado pelos dois: a produção espera o sinal (30% no pedido gerado).
    const finance = await store.list("notifications", {
      filter: { userId: admin.id, channel: "inapp" },
    });
    expect(
      finance.some(
        (n) =>
          n.link === `/app/orders/${order.id}` &&
          /pagar o sinal/.test(n.subject),
      ),
    ).toBe(true);
    // Pagamento pedido ao banco ainda não é sinal pago.
    const pay = await import("@/lib/services/supplier-payment");
    const requested = await pay.registerSupplierPayment(admin, order.id, {
      method: "transfer_copied",
    });
    expect((await store.get("orders", order.id))!.status).toBe("PACKAGING");
    await pay.markSupplierPaymentPaid(admin, order.id, requested.id, {});
    // A Diretoria de compras aprova o sinal (docs/MILESTONES.md).
    await approveMilestones(admin, order.id);
    const released = (await store.get("orders", order.id))!;
    expect(released.status).toBe("INSPECTION");
    const down = (await requirementsOf(order.id)).find(
      (r) => r.key === "down_payment",
    )!;
    expect(down).toMatchObject({ status: "done", value: "paid" });
    expect((await signature.productionStartFor(order.id)).at).not.toBeNull();
    // O fornecedor fica sabendo que pode produzir.
    const supplierNotes = await store.list("notifications", {
      filter: { userId: supplierA.id, channel: "inapp" },
    });
    expect(
      supplierNotes.some(
        (n) =>
          n.link === `/app/orders/${order.id}` &&
          /produção liberada|production released|已放行生产/.test(n.subject),
      ),
    ).toBe(true);
  });

  it("conta corrente com o fornecedor: a produção começa com as duas assinaturas", async () => {
    const store = getStore();
    const terms = await import("@/lib/services/supplier-terms");
    await terms.saveSupplierPaymentTerms(admin, "fornecedor-a", {
      terms: [{ percent: 100, base: "delivered", days: 60 }],
      note: null,
    });
    try {
      const { order } = await signedPurchaseOrder(["SQ-3", "SQ-4"]);
      expect((await store.get("orders", order.id))!.status).toBe("INSPECTION");
      const down = (await requirementsOf(order.id)).find(
        (r) => r.key === "down_payment",
      )!;
      expect(down).toMatchObject({ status: "done", value: "current_account" });
    } finally {
      await terms.saveSupplierPaymentTerms(admin, "fornecedor-a", {
        terms: [
          { percent: 30, base: "order_created", days: 0 },
          { percent: 70, base: "delivered", days: 90 },
        ],
        note: null,
      });
    }
  });

  it("certificação válida pelo período do pedido dispensa a certificadora (P8)", async () => {
    const store = getStore();
    const compliance = await import("@/lib/services/compliance");
    const [r1, r2] = await approvedProducts(
      null,
      ["SQ-5", "SQ-6"],
      "linha-brinquedos",
    );
    const productOf = async (id: string) =>
      (await store.get("supplier_requests", id))!.productId!;
    const [p1, p2] = [await productOf(r1.id), await productOf(r2.id)];
    const valid = (days: number) =>
      new Date(Date.now() + days * 86_400_000).toISOString();
    // Um vale o período (120 dias); o outro vence antes e precisa renovar.
    await compliance.addCertification(admin, "product", p1, {
      kind: "Inmetro",
      number: "INM-1",
      validUntil: valid(400),
      status: "valid",
    });
    await compliance.addCertification(admin, "product", p2, {
      kind: "Inmetro",
      number: "INM-2",
      validUntil: valid(30),
      status: "valid",
    });
    const order = await po.createPurchaseOrder(admin, [
      { requestId: r1.id, quantity: null },
      { requestId: r2.id, quantity: null },
    ]);
    const items = await store.list("order_items", {
      filter: { orderId: order.id },
    });
    const certOf = async (productId: string) => {
      const item = items.find((i) => i.productId === productId)!;
      return (await requirementsOf(order.id)).find(
        (r) => r.key === `certificate__${item.id}`,
      )!;
    };
    expect(await certOf(p1)).toMatchObject({
      status: "done",
      value: "valid",
    });
    expect((await certOf(p2)).status).toBe("pending");
    // Renovada no cadastro do produto: o item fecha sozinho.
    await compliance.addCertification(admin, "product", p2, {
      kind: "Inmetro",
      number: "INM-2b",
      validUntil: valid(500),
      status: "valid",
    });
    expect((await certOf(p2)).status).toBe("done");
  });

  it("mesas de trabalho: cada área vê a fila dela, já liberada e com prazo", async () => {
    const store = getStore();
    const desks = await import("@/lib/services/desks");
    const [r1] = await approvedProducts(
      null,
      ["DK-1", "DK-2"],
      "linha-brinquedos",
    );
    const order = await po.createPurchaseOrder(admin, [
      { requestId: r1.id, quantity: null },
    ]);
    // Bolsão das agências (dono, 18/12/2026): o pedido nasce sem agência;
    // a agência entra quando inicia o trabalho.
    await agencyTakesOrder(order.id);
    const [item] = await store.list("order_items", {
      filter: { orderId: order.id },
    });
    const rowsOf = async (u: User, desk: (typeof desks.DESK_KEYS)[number]) =>
      Object.fromEntries(
        (await desks.loadDesk(u, desk)).map((q) => [
          q.key,
          q.rows.filter((r) => r.orderNumber === order.number),
        ]),
      );
    // Quem tem mesa: a Wellmix (todas), a agência e a certificadora (a sua).
    expect(desks.desksFor(admin)).toContain("cadastro");
    expect(desks.desksFor(agency)).toEqual(["agency"]);
    expect(desks.desksFor(ocp)).toEqual(["ocp"]);
    expect(desks.desksFor(supplierA)).toEqual([]);
    expect(await desks.loadDesk(supplierA, "cadastro")).toEqual([]);
    // Cadastro: NCM e ficha a fazer, com o atalho para a tela do produto.
    const cadastro = await rowsOf(admin, "cadastro");
    expect(cadastro.ncm).toHaveLength(1);
    expect(cadastro.ncm[0].link).toBe(`/app/products/${item.productId}/tax`);
    expect(cadastro.ncm[0].dueAt).toBeTruthy();
    expect(cadastro.sheet).toHaveLength(1);
    // Certificadora: o certificado do pedido dela, depois do memorial de
    // certificação da Wellmix (dono, 06/12/2026).
    expect((await rowsOf(ocp, "ocp")).certificates).toHaveLength(0);
    const memorial = (
      await store.list("requirements", { filter: { orderId: order.id } })
    ).find((r) => r.key.startsWith("cert_memorial_item__"))!;
    await engine.submitRequirement(
      await actorOf(admin, memorial.id),
      memorial.id,
      {
        value: "sent",
        memorial: true,
      },
    );
    expect((await rowsOf(ocp, "ocp")).certificates).toHaveLength(1);
    // Agência: a arte entra na fila com o die cut e a foto em alta do
    // produto (dono, 17/12/2026; antes, 05/12/2026, só o die cut).
    expect((await rowsOf(agency, "agency")).art).toHaveLength(0);
    // O contrato antes da Embalagem (dono, 17/12/2026).
    await signPurchaseContract(admin, order.id, supplierA);
    const k = (base: string) => `${base}__${item.id}`;
    await submit(supplierA, order.id, k("die_cut"), { file: "f.pdf" });
    expect((await rowsOf(agency, "agency")).art).toHaveLength(0);
    await submit(supplierA, order.id, k("hd_photo"), { file: "h.pdf" });
    // O Artwork pronto vem com a Embalagem pronta (dono, 17/12/2026).
    expect((await rowsOf(agency, "agency")).art).toHaveLength(0);
    await submit(supplierA, order.id, k("moq_confirmed"), { value: "1000" });
    await submit(supplierA, order.id, k("lead_time_confirmed"), {
      value: "30",
    });
    await approveMilestones(admin, order.id);
    // E com o certificado (dono, 02/01/2027).
    expect((await rowsOf(agency, "agency")).art).toHaveLength(0);
    await submit(ocp, order.id, k("certificate"), { file: "c.pdf" });
    const art = (await rowsOf(agency, "agency")).art;
    expect(art).toHaveLength(1);
    expect(art[0].dueAt).toBeTruthy();
    // Artwork pronto sem validação da Wellmix (dono, 17/12/2026): nada entra
    // na mesa do Marketing.
    await submit(agency, order.id, k("art"), { file: "a.pdf" });
    expect((await rowsOf(admin, "mkt")).artReview).toHaveLength(0);
    expect((await rowsOf(agency, "agency")).art).toHaveLength(0);
    // NCM validado: sai da fila do cadastro.
    await gates.validateNcm(admin, item.productId!);
    expect((await rowsOf(admin, "cadastro")).ncm).toHaveLength(0);
  });

  it("inspeção: vídeo, conformidade, aprovação da Wellmix e tentativas (R3/R4?/R10)", async () => {
    const store = getStore();
    const terms = await import("@/lib/services/supplier-terms");
    const production = await import("@/lib/services/production");
    // Conta corrente: o pedido chega à inspeção com as duas assinaturas.
    await terms.saveSupplierPaymentTerms(admin, "fornecedor-a", {
      terms: [{ percent: 100, base: "delivered", days: 60 }],
      note: null,
    });
    let order;
    let items;
    try {
      ({ order, items } = await signedPurchaseOrder(["IN-1", "IN-2"]));
    } finally {
      await terms.saveSupplierPaymentTerms(admin, "fornecedor-a", {
        terms: [
          { percent: 30, base: "order_created", days: 0 },
          { percent: 70, base: "delivered", days: 90 },
        ],
        note: null,
      });
    }
    // Pré-produção automática (dono, 18/12/2026): o Supplier dá ciência de
    // que a produção começou, e a Inspeção abre.
    // Nas Pendências do Supplier também (dono, 23/12/2026), uma vez só no menu.
    const { pendingTasksFor } = await import("@/lib/services/tasks");
    const { flowCasesFor } = await import("@/lib/services/flow");
    const ackOf = (list: { kind: string; orderId?: string | null }[]) =>
      list.filter(
        (x) => x.kind === "preproduction_plan" && x.orderId === order.id,
      );
    expect(ackOf(await pendingTasksFor(supplierA))).toMatchObject([
      {
        group: "supplier.inspection",
        text: { detail: "flow.preproduction.ackMine" },
        link: "/app/flow/production/pre-production",
      },
    ]);
    expect(ackOf(await flowCasesFor(supplierA))).toHaveLength(1);
    expect(ackOf(await pendingTasksFor(admin))).toHaveLength(0);
    await (
      await import("@/lib/services/production")
    ).acknowledgeProductionStart(supplierA, order.id);
    expect((await store.get("orders", order.id))!.status).toBe("INSPECTION");
    expect(ackOf(await pendingTasksFor(supplierA))).toHaveLength(0);
    // O ETD já nasceu automático; trocá-lo pede a Diretoria de compras.
    await expect(
      production.savePlan(supplierA, order.id, { etd: "2030-01-10" }),
    ).rejects.toThrow("etd_needs_approval");
    const [a, b] = [...items].sort((x, y) =>
      x.createdAt.localeCompare(y.createdAt),
    );
    // O vídeo da produção e a declaração de conformidade saíram (dono,
    // 20/12/2026): o vídeo do produto está no relatório.
    expect(
      (await requirementsOf(order.id)).some((r) =>
        ["production_video", "supplier_conformity"].includes(r.key),
      ),
    ).toBe(false);
    await sendInspectionSheet(supplierA, order.id);
    const sheet = await import("@/lib/services/inspection-sheet");
    // Uma decisão só: o SKU é aprovado ao validar a linha do relatório.
    const approve = (itemId: string) =>
      sheet.reviewInspectionSheet(admin, order.id, [itemId], "approved", null);
    await expect(
      production.inspectSku(admin, order.id, {
        orderItemId: a.id,
        result: "approved",
        note: null,
      }),
    ).rejects.toThrow("use_inspection_sheet");
    // Reprovado 1 a 3 vezes: conta a tentativa e o ETD não muda sozinho (dono,
    // 23/12/2026).
    const etd = (await production.getTrack(order.id))!.etd;
    for (let round = 1; round <= 3; round++) {
      const row = await production.inspectSku(admin, order.id, {
        orderItemId: a.id,
        result: "rejected",
        note: `Cor errada ${round}`,
      });
      expect(row.round).toBe(round);
      const track = (await production.getTrack(order.id))!;
      expect(track.etd).toBe(etd);
      await production.respondSku(supplierA, row.id, `Corrigido ${round}`);
    }
    // 4ª reprovação: passou do limite; a Wellmix confirma o cancelamento.
    const last = await production.inspectSku(admin, order.id, {
      orderItemId: a.id,
      result: "rejected",
      note: "Cor errada de novo",
    });
    expect(production.attemptsExhausted(last, 3)).toBe(true);
    await production.respondSku(supplierA, last.id, "Tentamos de novo");
    await expect(approve(a.id)).rejects.toThrow("attempts_exhausted");
    expect(
      (await store.list("audit_log", { filter: { entityId: order.id } })).some(
        (e) => e.action === "production.attempts_exhausted",
      ),
    ).toBe(true);
    // O outro produto aprovado não libera o embarque sozinho.
    await approve(b.id);
    expect((await store.get("orders", order.id))!.status).toBe("INSPECTION");
  });

  it("inspeção aprovada em todos os SKUs libera o embarque", async () => {
    const store = getStore();
    const terms = await import("@/lib/services/supplier-terms");
    const production = await import("@/lib/services/production");
    await terms.saveSupplierPaymentTerms(admin, "fornecedor-a", {
      terms: [{ percent: 100, base: "delivered", days: 60 }],
      note: null,
    });
    let order;
    let items;
    try {
      ({ order, items } = await signedPurchaseOrder(["IN-3", "IN-4"]));
    } finally {
      await terms.saveSupplierPaymentTerms(admin, "fornecedor-a", {
        terms: [
          { percent: 30, base: "order_created", days: 0 },
          { percent: 70, base: "delivered", days: 90 },
        ],
        note: null,
      });
    }
    // Pré-produção automática (dono, 18/12/2026): o Supplier dá ciência de
    // que a produção começou, e a Inspeção abre.
    await (
      await import("@/lib/services/production")
    ).acknowledgeProductionStart(supplierA, order.id);
    // As fotos e o peso por pedido saíram: o relatório os pede por produto.
    expect(
      (await requirementsOf(order.id)).some((r) =>
        ["photo_unpacked", "weight_measured", "sku_approved"].includes(r.key),
      ),
    ).toBe(false);
    await sendInspectionSheet(supplierA, order.id);
    expect(
      (await requirementsOf(order.id)).find(
        (r) => r.key === "inspection_sheet_sent",
      ),
    ).toMatchObject({ status: "done", value: "sent" });
    expect((await store.get("orders", order.id))!.status).toBe("INSPECTION");
    // Validar as linhas do relatório aprova os SKUs (uma decisão só).
    const sheet = await import("@/lib/services/inspection-sheet");
    expect((await production.productionView(order)).sheetGated).toBe(true);
    await sheet.reviewInspectionSheet(
      admin,
      order.id,
      items.map((i) => i.id),
      "approved",
      null,
    );
    expect((await production.productionView(order)).allApproved).toBe(true);
    // Os dados do pedido para o booking também (dono, 21/12/2026): sem a
    // aprovação deles, a inspeção não conclui.
    expect(
      (await requirementsOf(order.id)).find(
        (r) => r.key === "inspection_sheet_approved",
      ),
    ).toMatchObject({ status: "pending" });
    expect((await store.get("orders", order.id))!.status).toBe("INSPECTION");
    await sendOrderShipping(supplierA, order.id, admin);
    expect(
      (await requirementsOf(order.id)).find(
        (r) => r.key === "inspection_sheet_approved",
      ),
    ).toMatchObject({ status: "done", value: "approved" });
    expect((await store.get("orders", order.id))!.status).toBe("SHIPPING");
  });

  it("relatório de inspeção por produto: o fornecedor envia, a Wellmix devolve ou valida", async () => {
    const store = getStore();
    const sheet = await import("@/lib/services/inspection-sheet");
    const { fillInspectionSheet } = await import("./helpers/inspection-sheet");
    const terms = await import("@/lib/services/supplier-terms");
    await terms.saveSupplierPaymentTerms(admin, "fornecedor-a", {
      terms: [{ percent: 100, base: "delivered", days: 60 }],
      note: null,
    });
    let order;
    let items;
    try {
      ({ order, items } = await signedPurchaseOrder(["IS-1", "IS-2"]));
    } finally {
      await terms.saveSupplierPaymentTerms(admin, "fornecedor-a", {
        terms: [
          { percent: 30, base: "order_created", days: 0 },
          { percent: 70, base: "delivered", days: 90 },
        ],
        note: null,
      });
    }
    // Pré-produção automática (dono, 18/12/2026): o Supplier dá ciência de
    // que a produção começou, e a Inspeção abre.
    await (
      await import("@/lib/services/production")
    ).acknowledgeProductionStart(supplierA, order.id);
    const gate = async (key: string) =>
      (await requirementsOf(order.id)).find((r) => r.key === key)!;
    // A tela: a Wellmix e o fornecedor do pedido; outro fornecedor e o
    // cliente não.
    const users = await store.list("users", {});
    const customer = users.find((u) => u.role === "customer")!;
    const otherSupplier = users.find(
      (u) => u.role === "supplier" && u.partyId !== order.supplierId,
    )!;
    expect(await sheet.inspectionSheetView(customer, order.id)).toBeNull();
    expect(await sheet.inspectionSheetView(otherSupplier, order.id)).toBeNull();
    const first = (await sheet.inspectionSheetView(supplierA, order.id))!;
    expect(first.lines).toHaveLength(2);
    expect(first.canReview).toBe(false);
    // Conferência cega (dono, 20/12/2026): o Supplier não vê o portal; a
    // Wellmix vê.
    expect(first.blind).toBe(true);
    expect((await sheet.inspectionSheetView(admin, order.id))!.blind).toBe(
      false,
    );
    expect(first.gated).toBe(true);
    // Pendência do fornecedor: preencher o relatório.
    expect(await sheet.inspectionSheetTasks(supplierA)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: "fill", count: 2 }),
      ]),
    );
    // Na faixa dele, a pendência acende a etapa "Inspeção" (dono,
    // 17/12/2026).
    expect(
      (await pendingTasksFor(supplierA)).find(
        (t) => t.orderId === order.id && t.stepKey === "inspection_sheet",
      ),
    ).toMatchObject({
      supplierStep: "inspection",
      group: "supplier.inspection",
    });
    // Nada completo: não envia.
    await expect(
      sheet.submitInspectionSheet(supplierA, order.id),
    ).rejects.toThrow("inspection_sheet_incomplete");
    // Foto 7 (dono, 20/12/2026, seção 10.8): só a foto comercial que a
    // agência envia no passo Artwork; sem ela, fica fora da validação.
    expect(first.lines[0].row.evidence).not.toContain("commercial");
    const commercial = await import("@/lib/services/commercial-photo");
    const { uploadDocument: uploadDoc } =
      await import("@/lib/services/documents");
    await expect(
      commercial.addCommercialPhotos(
        supplierA,
        order.id,
        first.lines[0].item.id,
        ["x"],
      ),
    ).rejects.toThrow();
    const photo = await uploadDoc(
      agency,
      new File([new Uint8Array([7, 7, 7])], "comercial.png", {
        type: "image/png",
      }),
      { orderId: order.id, type: "photo", visibility: "supplier" },
    );
    await commercial.addCommercialPhotos(
      agency,
      order.id,
      first.lines[0].item.id,
      [photo.id],
    );
    const withCommercial = (await sheet.inspectionSheetView(
      supplierA,
      order.id,
    ))!.lines[0];
    expect(withCommercial.commercialPhotoId).toBe(photo.id);
    expect(withCommercial.row.evidence).toContain("commercial");
    await fillInspectionSheet(supplierA, order.id);
    expect(await sheet.submitInspectionSheet(supplierA, order.id)).toBe(2);
    // A parte do Supplier inclui os dados do pedido para o booking (dono,
    // 21/12/2026).
    expect(await gate("inspection_sheet_sent")).toMatchObject({
      status: "pending",
    });
    await sendOrderShipping(supplierA, order.id);
    expect(await gate("inspection_sheet_sent")).toMatchObject({
      status: "done",
    });
    // Enviada, a linha não muda mais; só a Wellmix valida.
    const [a, b] = items;
    await expect(
      sheet.addInspectionPhotos(supplierA, order.id, a.id, "package_label", [
        "x",
      ]),
    ).rejects.toThrow("inspection_sheet_locked");
    await expect(
      sheet.reviewInspectionSheet(
        supplierA,
        order.id,
        [a.id],
        "approved",
        null,
      ),
    ).rejects.toThrow();
    expect(await sheet.inspectionSheetTasks(admin)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: "review", count: 2 }),
      ]),
    );
    // Sem a declaração de conformidade (saiu): a validação não espera nada.
    expect(
      (await sheet.inspectionSheetView(admin, order.id))!.awaitingConformity,
    ).toBe(false);
    // Sim ou Não em cada evidência (dono, 20/12/2026): o Não exige o motivo.
    await expect(
      sheet.reviewInspectionEvidence(admin, order.id, a.id, {
        package_label: { ok: false, note: " " },
      }),
    ).rejects.toThrow("inspection_sheet_note_required");
    // Decisão parcial: fica gravada e a linha segue enviada.
    expect(
      await sheet.reviewInspectionEvidence(admin, order.id, a.id, {
        scale_unpacked: { ok: true, note: null },
      }),
    ).toBe("submitted");
    const viewA = (await sheet.inspectionSheetView(
      admin,
      order.id,
    ))!.lines.find((l) => l.item.id === a.id)!;
    const rest = Object.fromEntries(
      viewA.row.pendingReview.map((key) => [
        key,
        key === "package_label"
          ? { ok: false, note: "Etiqueta ilegível" }
          : { ok: true, note: null },
      ]),
    );
    expect(
      await sheet.reviewInspectionEvidence(admin, order.id, a.id, rest),
    ).toBe("rejected");
    // Validar o outro produto: o SKU fica aprovado e o cadastro ganha o que
    // o fornecedor informou e ele não tinha.
    const productOf = async (itemId: string) =>
      (await store.get(
        "products",
        (await store.get("order_items", itemId))!.productId!,
      ))!;
    expect((await productOf(b.id)).dun14Master ?? null).toBeNull();
    await sheet.reviewInspectionSheet(
      admin,
      order.id,
      [b.id],
      "approved",
      null,
    );
    // O DUN-14 vem do Sankhya: a validação não o leva.
    expect((await productOf(b.id))?.dun14Master ?? null).toBeNull();
    expect(await productOf(b.id)).toMatchObject({ packLengthCm: 12 });
    const production = await import("@/lib/services/production");
    expect(
      production
        .latestByItem(await production.inspectionsOf(order.id))
        .get(b.id),
    ).toMatchObject({ result: "approved" });
    expect(await gate("inspection_sheet_sent")).toMatchObject({
      status: "pending",
    });
    // Restrição: o Supplier recebe o link direto na evidência recusada e só
    // ela pode ser trocada.
    const notes = await store.list("notifications", {});
    expect(
      notes.some((n) =>
        (n.link ?? "").includes(`?item=${a.id}#ev-package_label`),
      ),
    ).toBe(true);
    const returned = (await sheet.inspectionSheetView(supplierA, order.id))!;
    const lineA = returned.lines.find((l) => l.item.id === a.id)!;
    expect(lineA.row.status).toBe("rejected");
    expect(lineA.row.rejectedEvidence).toEqual(["package_label"]);
    expect(await sheet.inspectionSheetTasks(supplierA)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: "redo", count: 1 }),
      ]),
    );
    await expect(
      sheet.addInspectionPhotos(supplierA, order.id, a.id, "master_dun", ["x"]),
    ).rejects.toThrow("inspection_sheet_evidence_locked");
    const { uploadDocument: upload } = await import("@/lib/services/documents");
    const label = await upload(
      supplierA,
      new File([new Uint8Array([4, 5, 6])], "label.png", { type: "image/png" }),
      { orderId: order.id, type: "photo", visibility: "supplier" },
    );
    await sheet.addInspectionPhotos(
      supplierA,
      order.id,
      a.id,
      "package_label",
      [label.id],
    );
    // A regra dos 5%: o peso bruto fora da tolerância do portal só vai com
    // "Enviar assim mesmo" (dado já aprovado não muda: o informado fica).
    const before = await productOf(a.id);
    await store.update("products", before.id, { grossWeightKg: 0.9 });
    const flagged = (await sheet.inspectionSheetView(
      supplierA,
      order.id,
    ))!.lines.find((l) => l.item.id === a.id)!;
    expect(flagged.row.alerts).toContain("grossUnitKg");
    await expect(
      sheet.submitInspectionSheet(supplierA, order.id, { only: [a.id] }),
    ).rejects.toThrow("inspection_sheet_out_of_range");
    expect(
      await sheet.submitInspectionSheet(supplierA, order.id, {
        only: [a.id],
        anyway: true,
        replies: { [a.id]: { package_label: "Etiqueta refeita" } },
      }),
    ).toBe(1);
    const resent = (await sheet.inspectionSheetView(
      admin,
      order.id,
    ))!.lines.find((l) => l.item.id === a.id)!;
    // Só a evidência recusada espera a nova decisão, com a resposta.
    expect(resent.row.pendingReview).toEqual(["package_label"]);
    expect(resent.row.reviews.package_label).toMatchObject({
      ok: null,
      prevNote: "Etiqueta ilegível",
      reply: "Etiqueta refeita",
    });
    expect(resent.sheet?.alerts?.fields).toContain("grossUnitKg");
    // Todas Sim: aprovado, levando ao cadastro o informado diferente.
    expect(
      await sheet.reviewInspectionEvidence(
        admin,
        order.id,
        a.id,
        { package_label: { ok: true, note: null } },
        { useInformed: true },
      ),
    ).toBe("approved");
    expect((await productOf(a.id)).grossWeightKg).not.toBe(0.9);
    await sendOrderShipping(supplierA, order.id, admin);
    expect(await gate("inspection_sheet_sent")).toMatchObject({
      status: "done",
    });
    expect(await gate("inspection_sheet_approved")).toMatchObject({
      status: "done",
      value: "approved",
    });
    const view = (await sheet.inspectionSheetView(admin, order.id))!;
    expect(view.progress.approvedAll).toBe(true);
  });

  it("inspeções N×1 com o pedido: cada uma vai à Produção e ao Booking; o que falta fica no pedido", async () => {
    // Dono, 21/12/2026 (docs/FREIGHT_BOOKING.md, "Inspeção parcial").
    const store = getStore();
    const terms = await import("@/lib/services/supplier-terms");
    const sheet = await import("@/lib/services/inspection-sheet");
    const ship = await import("@/lib/services/order-shipping");
    const { fillInspectionSheet } = await import("./helpers/inspection-sheet");
    await terms.saveSupplierPaymentTerms(admin, "fornecedor-a", {
      terms: [{ percent: 100, base: "delivered", days: 60 }],
      note: null,
    });
    let order;
    let items;
    try {
      ({ order, items } = await signedPurchaseOrder(["SP-1", "SP-2"]));
    } finally {
      await terms.saveSupplierPaymentTerms(admin, "fornecedor-a", {
        terms: [
          { percent: 30, base: "order_created", days: 0 },
          { percent: 70, base: "delivered", days: 90 },
        ],
        note: null,
      });
    }
    await (
      await import("@/lib/services/production")
    )
      .acknowledgeProductionStart(supplierA, order.id)
      .catch(() => null);
    const total = items.reduce((a, i) => a + i.quantity, 0);
    // O 1º item em duas cores: na parcial, o Supplier informa as peças de
    // cada cor (dono, 21/12/2026).
    const colored = items[0];
    const azul = Math.floor(colored.quantity / 2);
    await store.update("order_items", colored.id, {
      colors: [
        { color: "Azul", quantity: azul },
        { color: "Rosa", quantity: colored.quantity - azul },
      ],
    });
    const inspect = async (half: boolean, refill = true) => {
      if (refill) {
        await fillInspectionSheet(supplierA, order.id);
        await sheet.submitInspectionSheet(supplierA, order.id);
      }
      const view = (await ship.orderShippingView(supplierA, order.id))!;
      await ship.saveOrderShipping(supplierA, order.id, {
        address: "Fábrica de teste, Ningbo",
        originPort: view.defaultPort ?? view.ports[0] ?? "NINGBO",
        cartons: Object.fromEntries(
          view.cartonLines.map((l) => [
            l.key,
            String(
              half
                ? Math.max(1, Math.floor((l.suggested ?? 2) / 2))
                : (l.suggested ?? 1),
            ),
          ]),
        ),
      });
      if (half) {
        // Sem as cores do item que não vai inteiro, não envia.
        await expect(
          ship.submitOrderShipping(supplierA, order.id),
        ).rejects.toThrow("shipping_missing_colors");
        const partial = (await ship.orderShippingView(supplierA, order.id))!;
        const item = partial.cartonLines
          .flatMap((l) => l.items)
          .find((i) => i.id === colored.id)!;
        expect(item.needsColors).toBe(true);
        const first = Math.min(item.colors[0].quantity, item.share);
        await ship.saveOrderShipping(supplierA, order.id, {
          colorPieces: {
            [colored.id]: {
              Azul: String(first),
              Rosa: String(item.share - first),
            },
          },
        });
      }
      await ship.submitOrderShipping(supplierA, order.id);
      const sent = (await ship.orderShippingView(admin, order.id))!;
      expect(sent.partial).toBe(half);
      // Só as caixas de cada produto se validam (dono, 23/12/2026).
      const open = sent.cartonLines.filter((l) => l.remaining > 0);
      expect(sent.evidence).toEqual(open.map((l) => `line.${l.key}`));
      if (half) {
        // O Não pede o motivo e devolve só as caixas daquele produto.
        const no = sent.evidence[0];
        await expect(
          ship.reviewOrderShipping(admin, order.id, {
            [no]: { ok: false, note: null },
          }),
        ).rejects.toThrow("inspection_sheet_note_required");
        await ship.reviewOrderShipping(admin, order.id, {
          [no]: { ok: false, note: "conte de novo" },
        });
        expect(await ship.orderShippingStatus(order.id)).toBe("rejected");
        await ship.saveOrderShipping(supplierA, order.id, {
          address: "Outro endereço",
        });
        expect(
          (await ship.orderShippingView(supplierA, order.id))!.shipping!
            .address,
        ).toBe("Fábrica de teste, Ningbo");
        await ship.submitOrderShipping(supplierA, order.id);
      }
      await ship.reviewOrderShipping(
        admin,
        order.id,
        Object.fromEntries(
          sent.pendingReview.map((k) => [k, { ok: true, note: null }]),
        ),
        "SANTOS",
      );
      const lines = (await sheet.inspectionSheetView(admin, order.id))!.lines;
      const pending = lines.filter((l) => l.row.status === "submitted");
      if (pending.length)
        await sheet.reviewInspectionSheet(
          admin,
          order.id,
          pending.map((l) => l.item.id),
          "approved",
          null,
        );
    };
    const splits = async () =>
      (
        await store.list("orders", { filter: { splitOfOrderId: order.id } })
      ).sort((a, b) => (a.inspectionPart ?? 0) - (b.inspectionPart ?? 0));
    const pieces = async (orderId: string) =>
      (await store.list("order_items", { filter: { orderId } })).reduce(
        (a, i) => a + i.quantity,
        0,
      );

    // A Wellmix não faz o que é do Supplier (dono, 23/12/2026).
    await expect(
      ship.saveOrderShipping(admin, order.id, { address: "Wellmix" }),
    ).rejects.toThrow();
    expect((await sheet.inspectionSheetView(admin, order.id))!.canFill).toBe(
      false,
    );
    await fillInspectionSheet(supplierA, order.id);
    const draft = (await ship.orderShippingView(supplierA, order.id))!;
    await ship.saveOrderShipping(supplierA, order.id, {
      address: "Fábrica de teste, Ningbo",
      originPort: "NINGBO",
      contact: {
        name: "Contato de teste",
        email: "contato@fabrica.test",
        phone: "+86 1",
      },
      cartons: Object.fromEntries(draft.cartonLines.map((l) => [l.key, "1"])),
    });

    // 1ª inspeção, parcial, autorizada junto com a validação.
    await inspect(true);
    const [first] = await splits();
    expect(first).toBeTruthy();
    expect(first.inspectionPart).toBe(1);
    expect(first.sankhyaCode ?? null).toBe(null);
    // Não é outro pedido: o número é o do pedido e nada dele se soma.
    expect(first.number).toBe(order.number);
    expect(first.fobTotal ?? null).toBe(null);
    const keysOf = async (orderId: string) =>
      (await store.list("order_milestones", { filter: { orderId } })).map(
        (m) => m.key,
      );
    const { INSPECTION_MILESTONES, milestoneOfItem } =
      await import("@/lib/milestone-release");
    // Só tem os passos dela: nada da Arte nem da Inspeção fica aberto.
    expect(
      (await keysOf(first.id)).filter(
        (k) => !(INSPECTION_MILESTONES as readonly string[]).includes(k),
      ),
    ).toEqual([]);
    expect(
      (await requirementsOf(first.id)).filter((q) => {
        const key = milestoneOfItem(q);
        return (
          q.status !== "done" && key && !INSPECTION_MILESTONES.includes(key)
        );
      }),
    ).toEqual([]);
    const firstPieces = await pieces(first.id);
    expect(firstPieces).toBeGreaterThan(0);
    expect(firstPieces).toBeLessThan(total);
    // A parte segue para o Booking; o original não muda e volta à inspeção.
    const milestone = async (orderId: string, key: string) =>
      (await store.list("order_milestones", { filter: { orderId, key } }))[0];
    // Vai à Produção e ao Booking ao mesmo tempo (dono, 23/12/2026).
    expect((await milestone(first.id, "booking"))?.status).toBe("active");
    expect((await milestone(first.id, "production"))?.status).toBe("active");
    expect(await pieces(order.id)).toBe(total);
    const partShipping = (await ship.orderShippingOf(first.id))!;
    expect(partShipping.destinationPort).toBe("SANTOS");
    expect(
      (await requirementsOf(order.id)).find(
        (r) => r.key === "inspection_sheet_approved",
      )?.status,
    ).toBe("pending");
    expect(await ship.orderShippingStatus(order.id)).toBe("draft");
    const [track] = await store.list("production_tracks", {
      filter: { orderId: order.id },
    });
    expect(track?.inspectionScheduledAt ?? null).toBe(null);
    const again = (await ship.orderShippingView(supplierA, order.id))!;
    expect(again.cartonLines.reduce((a, l) => a + l.remaining, 0)).toBe(
      total - firstPieces,
    );

    // O ETD é do pedido inteiro (dono, 23/12/2026): a mudança aprovada vale
    // para a inspeção que já está no Booking, e a inspeção não pede a dela.
    const etdSvc = await import("@/lib/services/etd-change");
    await store.update("production_tracks", track.id, {
      etd: "2030-01-05T00:00:00.000Z",
    });
    await expect(
      etdSvc.requestEtdChange(supplierA, first.id, {
        etd: "2030-01-20",
        reason: "Atraso",
      }),
    ).rejects.toThrow();
    await etdSvc.requestEtdChange(supplierA, order.id, {
      etd: "2030-01-20",
      reason: "Atraso",
    });
    await etdSvc.decideEtdChange(admin, order.id, {
      approve: true,
      note: null,
    });
    // A Produção da inspeção vence no ETD novo.
    expect((await milestone(first.id, "production"))?.dueAt?.slice(0, 10)).toBe(
      "2030-01-20",
    );
    for (const id of [order.id, first.id])
      expect(
        (
          await store.list("production_tracks", { filter: { orderId: id } })
        )[0].etd?.slice(0, 10),
      ).toBe("2030-01-20");
    // A parcela do Supplier (60 dias após a entrega) vence pelo pedido: ETD +
    // trânsito (45) + margem (3) + 60, com inspeções em datas diferentes.
    const due = (await terms.orderPayable(
      (await store.get("orders", order.id))!,
    ))!.schedule.installments;
    expect(due.map((i) => i.dueDate)).toEqual(["2030-05-08"]);

    // O que falta espera o Supplier abrir a nova inspeção; só ele abre.
    // Enquanto isso, ele está na Pré-produção, com o Supplier (dono,
    // 23/12/2026), e não na Inspeção.
    expect((await milestone(order.id, "pre-production"))?.status).toBe(
      "active",
    );
    expect(await milestone(order.id, "inspection")).toBeUndefined();
    const { flowPreProductionCasesFor } = await import("@/lib/services/flow");
    const caseOf = async (user: User) =>
      (await flowPreProductionCasesFor(user)).find(
        (c) => c.orderId === order.id,
      );
    expect((await caseOf(supplierA))?.text?.detail).toBe(
      "flow.preproduction.restMine",
    );
    expect(await caseOf(admin)).toBeUndefined();
    // E nas Pendências do Supplier, com o link para abrir a nova inspeção.
    const { pendingTasksFor } = await import("@/lib/services/tasks");
    expect(
      (await pendingTasksFor(supplierA)).filter(
        (x) => x.kind === "preproduction_plan" && x.orderId === order.id,
      ),
    ).toMatchObject([
      { link: `/app/flow/production/pre-production/${order.id}` },
    ]);
    const { inspectionSheetTasks } =
      await import("@/lib/services/inspection-sheet");
    expect(
      (await inspectionSheetTasks(supplierA)).some(
        (x) => x.order.id === order.id,
      ),
    ).toBe(false);
    expect(again.awaitingOpen).toBe(true);
    expect(again.canFill).toBe(false);
    expect(again.canOpen).toBe(true);
    await expect(
      sheet.submitInspectionSheet(supplierA, order.id),
    ).rejects.toThrow();
    await expect(ship.openNextInspection(admin, order.id)).rejects.toThrow();
    await ship.openNextInspection(supplierA, order.id);
    const opened = (await ship.orderShippingView(supplierA, order.id))!;
    expect(opened.awaitingOpen).toBe(false);
    expect(opened.canFill).toBe(true);
    // Aberta, a Pré-produção conclui e o pedido volta para a Inspeção.
    expect((await milestone(order.id, "pre-production"))?.status).toBe("done");
    expect((await milestone(order.id, "inspection"))?.status).toBe("active");
    expect(await caseOf(supplierA)).toBeUndefined();

    // Na lista do passo, o original fica parcialmente concluído.
    const { splitProgressOf } =
      await import("@/lib/services/shipping-progress");
    const progressNow = async () =>
      (await splitProgressOf([(await store.get("orders", order.id))!])).get(
        order.id,
      );
    expect(await progressNow()).toEqual({
      state: "partial",
      parts: 1,
      pieces: firstPieces,
      total,
    });

    // A parte leva as peças de cada cor informadas.
    const firstColored = (
      await store.list("order_items", { filter: { orderId: first.id } })
    ).find((i) => i.sourceItemId === colored.id)!;
    expect(
      (firstColored.colors ?? []).reduce((a, c) => a + c.quantity, 0),
    ).toBe(firstColored.quantity);

    // Inspeção do resto (dono, 23/12/2026): o relatório segue aprovado, com
    // os dados da primeira, e o Supplier só informa as caixas.
    const reopened = (await sheet.inspectionSheetView(supplierA, order.id))!;
    expect(reopened.progress.approvedAll).toBe(true);
    expect(
      reopened.lines.every((l) => l.row.cells.netUnitKg.informed !== null),
    ).toBe(true);
    expect(
      (await inspectionSheetTasks(supplierA)).some(
        (x) => x.order.id === order.id,
      ),
    ).toBe(false);
    const { orderShippingTasks } =
      await import("@/lib/services/shipping-progress");
    expect(
      (await orderShippingTasks(supplierA)).find((x) => x.order.id === order.id)
        ?.kind,
    ).toBe("fill");
    // O relatório que voltou a rascunho antes dessa data também vale.
    const [old] = await store.list("inspection_sheets", {
      filter: { orderId: order.id },
    });
    await store.update("inspection_sheets", old.id, { status: "draft" });
    expect(
      (await sheet.inspectionSheetView(supplierA, order.id))!.progress
        .approvedAll,
    ).toBe(true);
    // Cada produto mostra o que saiu na primeira e o que resta.
    const leftFirst = opened.cartonLines
      .flatMap((l) => l.history)
      .reduce((n, h) => n + (h.cartons ?? 0), 0);
    expect(leftFirst).toBe(
      Object.values(partShipping.cartons ?? {}).reduce((n, c) => n + c, 0),
    );
    for (const l of opened.cartonLines) {
      const out = l.history.reduce((n, h) => n + h.pieces, 0);
      expect(l.history.map((h) => h.part)).toEqual([1]);
      expect(l.history[0].cartons).toBeGreaterThan(0);
      expect(l.orderedPieces - out).toBe(l.remaining);
    }

    // 2ª inspeção: o resto inteiro. Da Produção em diante, só as inspeções.
    await inspect(false, false);
    const all = await splits();
    // Tudo saiu: o quadro segue com todos os produtos e as duas inspeções.
    const closedView = (await ship.orderShippingView(admin, order.id))!;
    expect(closedView.cartonLines).toHaveLength(opened.cartonLines.length);
    for (const l of closedView.cartonLines) {
      expect(l.remaining).toBe(0);
      expect(l.history.map((h) => h.part)).toEqual([1, 2]);
    }
    expect(
      (
        await store.list("inspection_sheets", {
          filter: { orderId: all[1].id },
        })
      ).every((s) => s.status === "approved"),
    ).toBe(true);
    expect(all.map((o) => o.inspectionPart)).toEqual([1, 2]);
    expect((await pieces(all[0].id)) + (await pieces(all[1].id))).toBe(total);
    // A última parte leva o que faltava de cada cor.
    const lastColored = (
      await store.list("order_items", { filter: { orderId: all[1].id } })
    ).find((i) => i.sourceItemId === colored.id)!;
    const byColor = (color: string) =>
      [firstColored, lastColored]
        .flatMap((i) => i.colors ?? [])
        .filter((c) => c.color === color)
        .reduce((a, c) => a + c.quantity, 0);
    expect(byColor("Azul")).toBe(azul);
    expect(byColor("Rosa")).toBe(colored.quantity - azul);
    expect(all.map((o) => o.number)).toEqual([order.number, order.number]);
    const finished = (await store.get("orders", order.id))!;
    expect(finished.held ?? null).toBe(null);
    expect(finished.splitDoneAt).toBeTruthy();
    expect(
      (await keysOf(order.id)).filter((k) =>
        (INSPECTION_MILESTONES as readonly string[]).includes(k),
      ),
    ).toEqual([]);
    expect((await milestone(all[1].id, "booking"))?.status).toBe("active");
    expect((await milestone(all[1].id, "production"))?.status).toBe("active");
    expect(await progressNow()).toEqual({
      state: "done",
      parts: 2,
      pieces: total,
      total,
    });

    // Antes da solicitação enviada, as inspeções (não o pedido) estão na
    // Solicitação de Container, fora do Booking (dono, 23/12/2026).
    const { flowStepEntities } = await import("@/lib/services/flow");
    const inStep = async (key: string) =>
      (
        await flowStepEntities(
          admin,
          { block: "production", key },
          { size: 50 },
        )
      ).entities.map((e) => e.order.id);
    const selecting = await inStep("booking-selection");
    expect(selecting).toEqual(expect.arrayContaining(all.map((o) => o.id)));
    expect(selecting).not.toContain(order.id);
    const early = await inStep("booking");
    for (const o of all) expect(early).not.toContain(o.id);
    const { flowPartnerAllFor } = await import("@/lib/services/flow");
    for (const entities of [
      (
        await flowStepEntities(
          admin,
          { block: "production", key: "production" },
          { size: 50 },
        )
      ).entities,
      (await flowPartnerAllFor(supplierA)).get("production/production") ?? [],
    ]) {
      const inProduction = entities.map((e) => e.order.id);
      expect(inProduction).toEqual(
        expect.arrayContaining(all.map((o) => o.id)),
      );
      expect(inProduction).not.toContain(order.id);
    }
    for (const o of all) await releaseForBooking(o.id);
    // Enviada a solicitação, passam para o Booking.
    expect(await inStep("booking")).toEqual(
      expect.arrayContaining(all.map((o) => o.id)),
    );
    const left = await inStep("booking-selection");
    for (const o of all) expect(left).not.toContain(o.id);
    // A 1ª inspeção anda sozinha: o booking dela abre o container dela, e a
    // 2ª continua no Booking.
    const importFlow = await import("@/lib/services/import-flow");
    await importFlow.submitStep(agent, all[0].id, "booking", {
      value: "BK-INSP-1",
      documentId: (
        await uploadDocument(agent, pdf("booking.pdf"), {
          orderId: all[0].id,
          type: "import_step",
          visibility: "internal",
        })
      ).id,
    });
    const checker = await store.create("users", {
      email: "comex.inspecao@wellmix.com",
      name: "Comex",
      role: "operator",
      partyId: null,
      locale: "pt",
      passwordHash: "x",
      active: true,
      importerId: null,
      functions: ["comex_internal"],
      screens: null,
      mustChangePassword: false,
    } as never);
    await importFlow.validateStep(
      checker,
      all[0].id,
      "booking",
      "validated",
      null,
    );
    const importKeys = async (user: User, id: string) =>
      (
        await importFlow.importTasks(user, [(await store.get("orders", id))!])
      ).map((x) => x.key);
    expect(await importKeys(supplierA, all[0].id)).toContain(
      "container_at_factory",
    );
    expect(await importKeys(supplierA, all[1].id)).not.toContain(
      "container_at_factory",
    );
    expect(await importKeys(supplierA, order.id)).toEqual([]);

    // O pedido encerra com todas as inspeções recebidas, não antes.
    const { syncMilestones } = await import("@/lib/services/order-milestones");
    const statusOf = async (id: string) =>
      (await store.get("orders", id))!.status;
    const receive = async (id: string) => {
      for (const q of await requirementsOf(id))
        if (q.status !== "done")
          await store.update("requirements", q.id, {
            status: "done",
            submittedAt: new Date().toISOString(),
          });
      await syncMilestones(id);
    };
    await syncMilestones(order.id);
    expect(await statusOf(order.id)).not.toBe("CLOSED");
    await receive(all[0].id);
    expect(await statusOf(all[0].id)).toBe("CLOSED");
    expect(await statusOf(order.id)).not.toBe("CLOSED");
    // As parcelas do Supplier vencem pelo ETD do pedido, e não pela entrega
    // de cada inspeção (dono, 23/12/2026).
    const { orderPayable } = await import("@/lib/services/supplier-terms");
    const balance = async (id: string) =>
      (await orderPayable((await store.get("orders", id))!)).schedule
        .installments;
    expect((await balance(order.id)).at(-1)?.dueDate).toBe("2030-05-08");
    expect(await balance(all[0].id)).toEqual([]);
    await receive(all[1].id);
    expect((await balance(order.id)).at(-1)?.dueDate).toBe("2030-05-08");
    expect(await statusOf(order.id)).toBe("CLOSED");
  });

  it("container na origem e o rastreio diário do Comex interno (R19 a R26)", async () => {
    const store = getStore();
    const terms = await import("@/lib/services/supplier-terms");
    const flow = await import("@/lib/services/import-flow");
    await terms.saveSupplierPaymentTerms(admin, "fornecedor-a", {
      terms: [{ percent: 100, base: "delivered", days: 60 }],
      note: null,
    });
    let order;
    try {
      ({ order } = await signedPurchaseOrder(["OR-1", "OR-2"]));
    } finally {
      await terms.saveSupplierPaymentTerms(admin, "fornecedor-a", {
        terms: [
          { percent: 30, base: "order_created", days: 0 },
          { percent: 70, base: "delivered", days: 90 },
        ],
        note: null,
      });
    }
    order = (await store.get("orders", order.id))!;
    expect(order.status).toBe("INSPECTION");
    const doc = async (user: User, name: string) =>
      (
        await uploadDocument(user, pdf(name), {
          orderId: order.id,
          type: "import_step",
        })
      ).id;
    const keysOf = async (user: User) =>
      (await flow.importTasks(user, [order]))
        .filter((t) => t.key.startsWith("container_"))
        .map((t) => t.key);
    // Antes do booking, nada do container.
    expect(await keysOf(supplierA)).toEqual([]);
    // Booking (sem agente designado, a Wellmix faz) e validado por outro login.
    const ops = await store.create("users", {
      email: "comex.interno@wellmix.com",
      name: "Clara Comex",
      role: "operator",
      partyId: null,
      locale: "pt",
      passwordHash: "x",
      active: true,
      importerId: null,
      functions: ["comex_internal"],
      screens: null,
      mustChangePassword: false,
    } as never);
    await releaseForBooking(order.id);
    await flow.submitStep(agent, order.id, "booking", {
      value: "BK-1",
      documentId: (
        await uploadDocument(agent, pdf("booking.pdf"), {
          orderId: order.id,
          type: "import_step",
          visibility: "internal",
        })
      ).id,
    });
    await flow.validateStep(ops, order.id, "booking", "validated", null);
    // O fornecedor faz a sequência; cada passo só abre depois do anterior.
    expect(await keysOf(supplierA)).toEqual(["container_at_factory"]);
    // Em Minhas pendências: o container vazio é do Carregamento (28/12/2026).
    expect(await supplierStepsOf(order)).toMatchObject({
      container_at_factory: "supplier.loading",
    });
    await expect(
      flow.submitStep(supplierA, order.id, "container_empty", {
        documentId: await doc(supplierA, "vazio.pdf"),
      }),
    ).rejects.toThrow("previous_step");
    await flow.submitStep(supplierA, order.id, "container_at_factory", {
      value: "2027-01-12",
    });
    // Começou o rastreio: pendência diária do Comex interno.
    expect(await keysOf(ops)).toContain("container_tracking");
    await flow.submitStep(ops, order.id, "container_tracking", {
      value: "Container no depósito da fábrica",
    });
    expect(await keysOf(ops)).not.toContain("container_tracking");
    // O fornecedor não rastreia; o rastreio não é dele.
    await expect(
      flow.submitStep(supplierA, order.id, "container_tracking", {
        value: "x",
      }),
    ).rejects.toThrow();
    await flow.submitStep(supplierA, order.id, "container_empty", {
      documentId: await doc(supplierA, "vazio.pdf"),
    });
    expect(await supplierStepsOf(order)).toMatchObject({
      container_loaded: "supplier.loading",
      shipping_load: "supplier.loading",
    });
    await flow.submitStep(supplierA, order.id, "container_loaded", {
      value: "480 caixas, sem avarias",
      documentId: await doc(supplierA, "carga.pdf"),
    });
    // O carregamento é conferido pela Wellmix antes do lacre.
    await expect(
      flow.submitStep(supplierA, order.id, "container_sealed", {
        value: "MSCU1234567",
        documentId: await doc(supplierA, "lacre.pdf"),
      }),
    ).rejects.toThrow("previous_step");
    await flow.validateStep(
      ops,
      order.id,
      "container_loaded",
      "validated",
      null,
    );
    expect(await supplierStepsOf(order)).toMatchObject({
      container_sealed: "supplier.loading",
    });
    await flow.submitStep(supplierA, order.id, "container_sealed", {
      value: "MSCU1234567",
      documentId: await doc(supplierA, "lacre.pdf"),
    });
    // O container lacrado de volta ao porto (R26) fecha o Carregamento.
    expect(await supplierStepsOf(order)).toMatchObject({
      container_at_port: "supplier.loading",
    });
    await flow.submitStep(supplierA, order.id, "container_at_port", {
      value: "2027-01-15",
    });
    expect(await keysOf(supplierA)).toEqual([]);
    // No dia seguinte o rastreio volta a ser pendência.
    const [tracking] = await store.list("import_steps", {
      filter: { orderId: order.id, key: "container_tracking" },
    });
    await store.update("import_steps", tracking.id, {
      submittedAt: "2026-01-01T12:00:00.000Z",
    });
    expect(await keysOf(ops)).toContain("container_tracking");
  });

  it("documentos do embarque: check list, packing list, invoice e BL conferidos", async () => {
    const store = getStore();
    const terms = await import("@/lib/services/supplier-terms");
    const flow = await import("@/lib/services/import-flow");
    const docs = await import("@/lib/services/shipping-docs");
    await terms.saveSupplierPaymentTerms(admin, "fornecedor-a", {
      terms: [{ percent: 100, base: "delivered", days: 60 }],
      note: null,
    });
    let order;
    try {
      ({ order } = await signedPurchaseOrder(["SD-1", "SD-2"]));
    } finally {
      await terms.saveSupplierPaymentTerms(admin, "fornecedor-a", {
        terms: [
          { percent: 30, base: "order_created", days: 0 },
          { percent: 70, base: "delivered", days: 90 },
        ],
        note: null,
      });
    }
    order = (await store.get("orders", order.id))!;
    const items = await store.list("order_items", {
      filter: { orderId: order.id },
    });
    // Caixa master de 10 peças, 0,5 kg líquido e 0,6 kg bruto por peça.
    for (const i of items) {
      await store.update("order_items", i.id, { quantity: 25, variant: null });
      await store.update("products", i.productId!, {
        masterBoxQty: 10,
        netWeightKg: 0.5,
        grossWeightKg: 0.6,
      });
    }
    const [a, b] = items;
    // Os passos antigos do despachante e do agente não aparecem no pedido de compra.
    const shown = (await flow.importFlowView(admin, order)).map(
      (s) => s.template.key,
    );
    expect(shown).not.toContain("invoice_packing");
    expect(shown).not.toContain("draft_bl");
    expect(shown).toContain("bl");
    // Nem como pendência da Wellmix (lista pronta do resumo do pedido).
    const shipping = { ...order, status: "SHIPPING" as const };
    const candidates = flow
      .wellmixImportCandidates(
        shipping,
        // Draft do BL enviado (de antes): a Wellmix o validaria sem comex.
        [
          {
            id: "x",
            createdAt: "",
            updatedAt: "",
            orderId: order.id,
            key: "draft_bl",
            status: "submitted",
            value: null,
            amount: null,
            currency: null,
            documentId: null,
            submittedByUserId: "y",
            submittedAt: "2026-11-01T00:00:00.000Z",
            validatedByUserId: null,
            validatedAt: null,
            rejectReason: null,
          } as never,
        ],
        false,
      )
      .map((c) => c.key);
    expect(candidates).not.toContain("draft_bl");
    expect(candidates).not.toContain("invoice_packing");
    expect(candidates).not.toContain("invoice_signed");
    // O check list só abre depois das fotos do container vazio.
    await expect(
      docs.addLoad(supplierA, order.id, [{ itemId: a.id, cartons: 1 }]),
    ).rejects.toThrow("shipping_load_closed");
    await releaseForBooking(order.id);
    await flow.submitStep(agent, order.id, "booking", {
      value: "BK-9",
      documentId: (
        await uploadDocument(agent, pdf("booking.pdf"), {
          orderId: order.id,
          type: "import_step",
          visibility: "internal",
        })
      ).id,
    });
    const ops = await store.create("users", {
      email: "comex.docs@wellmix.com",
      name: "Caio Comex",
      role: "operator",
      partyId: null,
      locale: "pt",
      passwordHash: "x",
      active: true,
      importerId: null,
      functions: ["comex_internal"],
      screens: null,
      mustChangePassword: false,
    } as never);
    await flow.validateStep(ops, order.id, "booking", "validated", null);
    await flow.submitStep(supplierA, order.id, "container_at_factory", {
      value: "2027-01-12",
    });
    await flow.submitStep(supplierA, order.id, "container_empty", {
      documentId: (
        await uploadDocument(supplierA, pdf("vazio.pdf"), {
          orderId: order.id,
          type: "import_step",
        })
      ).id,
    });
    // Check list: 3 caixas por item (25 peças / 10 por caixa), abatendo.
    let view = (await docs.shippingDocsView(supplierA, order.id))!;
    expect(view.load.map((l) => l.expected)).toEqual([3, 3]);
    await docs.addLoad(supplierA, order.id, [
      { itemId: a.id, cartons: 2 },
      { itemId: b.id, cartons: 3 },
    ]);
    await expect(
      docs.addLoad(supplierA, order.id, [{ itemId: a.id, cartons: 2 }]),
    ).rejects.toThrow("shipping_load_over");
    expect(
      (await docs.shippingDocTasks(supplierA))
        .filter((t) => t.order.id === order.id)
        .map((t) => t.kind),
    ).toEqual(["load"]);
    // Minhas pendências: o check list de carga é do Carregamento.
    expect(await supplierStepsOf(order)).toMatchObject({
      shipping_load: "supplier.loading",
    });
    await docs.addLoad(supplierA, order.id, [{ itemId: a.id, cartons: 1 }]);
    view = (await docs.shippingDocsView(supplierA, order.id))!;
    expect(view.loadDone).toBe(true);
    expect(view.open.load).toBe(false);
    // O packing list também (R21); a invoice ainda não abriu.
    expect(await supplierStepsOf(order)).toMatchObject({
      shipping_packing_list: "supplier.loading",
    });
    expect(await supplierStepsOf(order)).not.toHaveProperty("shipping_invoice");
    // Packing list: caixas do check list, peças e pesos pelo cadastro.
    expect(view.suggestion).toEqual([
      expect.objectContaining({
        cartons: 3,
        pieces: 25,
        netKg: 12.5,
        grossKg: 15,
      }),
      expect.objectContaining({
        cartons: 3,
        pieces: 25,
        netKg: 12.5,
        grossKg: 15,
      }),
    ]);
    await expect(
      docs.submitInvoice(supplierA, order.id, {
        number: "INV-1",
        lines: view.suggestion,
        documentId: "x",
        currency: null,
      }),
    ).rejects.toThrow("shipping_doc_closed");
    await docs.submitPackingList(supplierA, order.id, {
      // Caixas digitadas diferentes não valem: ficam as do check list.
      lines: view.suggestion.map((l) => ({ ...l, cartons: 99 })),
      documentId: null,
    });
    view = (await docs.shippingDocsView(supplierA, order.id))!;
    expect(view.docs.packing_list!.lines.map((l) => l.cartons)).toEqual([3, 3]);
    // Packing list enviado: a invoice é a última etapa do caminho dele.
    expect(await supplierStepsOf(order)).toMatchObject({
      shipping_invoice: "supplier.invoice",
    });
    // O agente de carga só carrega o draft de BL (dono, 28/12/2026), que vale
    // com o booking validado; a invoice sempre pede o arquivo do Supplier.
    const agentFile = async (name: string) =>
      (
        await uploadDocument(agent, pdf(name), {
          orderId: order.id,
          type: "attachment",
          visibility: "internal",
        })
      ).id;
    const invoiceFile = (
      await uploadDocument(supplierA, pdf("invoice.pdf"), {
        orderId: order.id,
        type: "attachment",
        visibility: "internal",
      })
    ).id;
    const blFile = await agentFile("bl.pdf");
    const { liveBookings } = await import("@/lib/services/freight-booking");
    const booking =
      (await liveBookings()).find((b) => b.orderIds.includes(order.id)) ??
      (await releaseForBooking(order.id, agent.partyId));
    await store.update("freight_bookings", booking.id, {
      blDocumentId: blFile,
    });
    const setBooking = async (status: "submitted" | "validated") => {
      const [step] = await store.list("import_steps", {
        filter: { orderId: order.id, key: "booking" },
      });
      if (step) await store.update("import_steps", step.id, { status });
      else
        await store.create("import_steps", {
          orderId: order.id,
          key: "booking",
          status,
          value: "BK-1",
        } as never);
    };
    await setBooking("validated");
    await expect(
      docs.submitInvoice(supplierA, order.id, {
        number: "INV-1",
        lines: view.suggestion,
        documentId: null,
        currency: null,
      }),
    ).rejects.toThrow("file_required");
    // Invoice da trading: uma linha com peso bruto diferente volta para refazer.
    const wrong = view.suggestion.map((l, i) =>
      i === 1 ? { ...l, grossKg: 16, pieces: 24 } : l,
    );
    await docs.submitInvoice(supplierA, order.id, {
      number: "INV-1",
      lines: wrong,
      documentId: invoiceFile,
      currency: null,
    });
    view = (await docs.shippingDocsView(supplierA, order.id))!;
    expect(view.docs.invoice!.documentId).toBe(invoiceFile);
    expect(view.docs.invoice!.status).toBe("rejected");
    expect(view.docs.invoice!.mismatches!.map((m) => m.field)).toEqual([
      "pieces",
      "grossKg",
    ]);
    expect(
      (await docs.shippingDocTasks(supplierA)).filter(
        (t) => t.order.id === order.id,
      ),
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: "invoice", redo: true }),
      ]),
    );
    // Refazer a invoice (R22?) continua na Invoice.
    expect(await supplierStepsOf(order)).toMatchObject({
      shipping_invoice: "supplier.invoice",
    });
    await docs.submitInvoice(supplierA, order.id, {
      number: "INV-1",
      lines: view.docs.packing_list!.lines,
      documentId: null,
      currency: null,
    });
    view = (await docs.shippingDocsView(supplierA, order.id))!;
    expect(view.docs.invoice!.status).toBe("accepted");
    expect(view.can.bl).toBe(false);
    // Invoice conferida: o BL é da marítima (ou da Wellmix); nada dos
    // documentos fica com a Trading.
    expect(Object.keys(await supplierStepsOf(order))).not.toEqual(
      expect.arrayContaining([expect.stringMatching(/^shipping_/)]),
    );
    // BL: sem marítima no pedido, a Wellmix faz; conferido com a invoice.
    expect(await docs.shipmentBlockers(order.id)).toEqual([
      "container_at_port",
      "bl",
    ]);
    await expect(
      flow.submitStep(admin, order.id, "bl", { value: "BL-0" }),
    ).rejects.toThrow();
    // O agente de carga da solicitação abre o draft de BL dele, e não a
    // invoice; o de outro pedido, nenhum dos dois.
    const { canAccessDocument } = await import("@/lib/services/documents");
    const other = { ...agent, id: "agente-x", partyId: "agente-x" };
    const opens = async (user: User, id: string) =>
      canAccessDocument(user, (await store.get("documents", id))!);
    expect(await opens(other, blFile)).toBe(false);
    expect(await opens(other, invoiceFile)).toBe(false);
    expect(await opens(agent, blFile)).toBe(true);
    expect(await opens(agent, invoiceFile)).toBe(false);
    const bl = (await docs.shippingDocsView(admin, order.id))!;
    await docs.submitBl(agent, order.id, {
      number: "BL-1",
      containerNumber: "mscu1234567",
      lines: bl.suggestion.map((l, i) => (i === 0 ? { ...l, cartons: 2 } : l)),
      documentId: null,
    });
    expect(
      (await docs.shippingDocsView(admin, order.id))!.docs.bl!.status,
    ).toBe("rejected");
    await docs.submitBl(agent, order.id, {
      number: "BL-1",
      containerNumber: "mscu1234567",
      lines: bl.suggestion,
      documentId: null,
    });
    const done = (await docs.shippingDocsView(admin, order.id))!;
    expect(done.docs.bl).toMatchObject({
      status: "accepted",
      containerNumber: "MSCU1234567",
    });
    // BL conferido fecha o passo "BL" do desembaraço.
    const [blStep] = await store.list("import_steps", {
      filter: { orderId: order.id, key: "bl" },
    });
    expect(blStep).toMatchObject({ status: "validated", value: "BL-1" });
    expect(await docs.shipmentBlockers(order.id)).toEqual([
      "container_at_port",
    ]);
    // Fatura ativa (R24): N dias do fornecedor contados do BL conferido.
    const inv = await import("@/lib/services/supplier-invoice");
    await expect(
      inv.setSupplierInvoiceDays(supplierA, "fornecedor-a", 15),
    ).rejects.toThrow();
    await inv.setSupplierInvoiceDays(admin, "fornecedor-a", 15);
    try {
      const fresh = (await store.get("orders", order.id))!;
      const due = (await inv.invoiceDueOf(fresh))!;
      expect(due.days).toBe(15);
      expect(Date.parse(due.dueAt) - Date.parse(due.activeAt)).toBe(
        15 * 24 * 60 * 60 * 1000,
      );
      expect((await inv.invoiceTasks(admin)).map((x) => x.order.id)).toContain(
        order.id,
      );
      expect(await inv.invoiceTasks(supplierA)).toEqual([]);
      const { registerOrderInvoice } =
        await import("@/lib/services/order-invoicing");
      await registerOrderInvoice(admin, order.id);
      expect(
        (await inv.invoiceTasks(admin)).map((x) => x.order.id),
      ).not.toContain(order.id);
    } finally {
      await inv.setSupplierInvoiceDays(admin, "fornecedor-a", null);
    }
  });

  it("amostras: retirada, Brasil 4×3×Nm e China 1×3×Nm, fotos reais aprovadas, devolução antes do carregamento", async () => {
    const store = getStore();
    const flow = await import("@/lib/services/import-flow");
    const sf = await import("@/lib/services/sample-flow");
    const { showcaseOf } = await import("@/lib/services/documents");
    const { order, items } = await signedPurchaseOrder(
      ["SF-1", "SF-2"],
      null,
      "ordered",
    );
    const mkt = (
      await store.list("users", {
        filter: { email: "agencia@marketing.cn" },
      })
    )[0]!;
    await store.update("orders", order.id, {
      marketingAgencyId: mkt.partyId,
    });
    const split = await sf.samplesSplitOf(order);
    expect(split.map((l) => [l.brazil, l.china, l.total])).toEqual([
      [12, 3, 15],
      [12, 3, 15],
    ]);
    // Antes do SKU aprovado (ainda não está no Embarque): nada das amostras.
    let fresh = (await store.get("orders", order.id))!;
    expect(await flow.importFlowView(admin, fresh, "samples")).toEqual([]);
    await expect(
      flow.submitStep(supplierA, order.id, "samples_picked", {
        value: "2026-11-20",
      }),
    ).rejects.toThrow("samples_closed");
    // SKU aprovado: a Inspeção concluiu e o marco Amostras começou (fase
    // 5e: pelos marcos, não pela situação "Embarque").
    await store.update("orders", order.id, { status: "SHIPPING" });
    const { completeMilestonesBefore } = await import("./helpers/milestones");
    await completeMilestonesBefore(order.id, "samples");
    const { syncMilestones } = await import("@/lib/services/order-milestones");
    await syncMilestones(order.id, { shadow: true });
    fresh = (await store.get("orders", order.id))!;
    expect(
      (await flow.importFlowView(mkt, fresh, "samples")).map(
        (s) => s.template.key,
      ),
    ).toEqual([
      "samples_picked",
      "samples_china",
      "samples_china_received",
      "samples_returned",
    ]);
    const doc = async (user: User, name: string) =>
      (
        await uploadDocument(user, pdf(name), {
          orderId: order.id,
          type: "import_step",
        })
      ).id;
    // Minhas pendências: retirada e envios das amostras são da etapa Amostra.
    expect(await supplierStepsOf(order)).toMatchObject({
      samples_picked: "supplier.sample",
    });
    await flow.submitStep(supplierA, order.id, "samples_picked", {
      value: "2026-11-20",
    });
    expect(await supplierStepsOf(order)).toMatchObject({
      samples_brazil: "supplier.sample",
      samples_china: "supplier.sample",
    });
    await flow.submitStep(supplierA, order.id, "samples_brazil", {
      value: "AWB-BR-1",
      documentId: await doc(supplierA, "br.pdf"),
    });
    await flow.submitStep(supplierA, order.id, "samples_china", {
      value: "SF-CN-1",
      documentId: await doc(supplierA, "cn.pdf"),
    });
    // Show room do Brasil: a Wellmix confere peça a peça; diferença pede
    // observação, avisa a trading, e vendas fica sabendo do que chegou.
    let room = (await sf.showroomView(admin, fresh))!;
    expect(room.canReceive).toBe(true);
    expect(room.lines.map((l) => l.expected)).toEqual([12, 12]);
    expect((await sf.showroomTasks(admin)).map((x) => x.order.id)).toContain(
      order.id,
    );
    // Menu: a pendência do show room conta em Vendas → Amostras.
    {
      const { flowStepsOf } = await import("@/lib/flow");
      const task = (await pendingTasksFor(admin)).find(
        (x) => x.kind === "showroom_receive" && x.orderNumber === fresh.number,
      )!;
      expect(flowStepsOf(task)).toEqual([
        expect.objectContaining({ block: "sales", key: "samples" }),
      ]);
    }
    await expect(
      flow.submitStep(admin, order.id, "samples_brazil_received", {
        value: "2026-11-25",
      }),
    ).rejects.toThrow();
    const [l1, l2] = room.lines;
    await expect(
      sf.receiveShowroom(supplierA, order.id, {
        received: { [l1.itemId]: 12, [l2.itemId]: 12 },
        note: null,
        documentId: null,
      }),
    ).rejects.toThrow();
    await expect(
      sf.receiveShowroom(admin, order.id, {
        received: { [l1.itemId]: 12, [l2.itemId]: 10 },
        note: null,
        documentId: null,
      }),
    ).rejects.toThrow("showroom_note_required");
    await sf.receiveShowroom(admin, order.id, {
      received: { [l1.itemId]: 12, [l2.itemId]: 10 },
      note: "Faltaram 2 peças do segundo produto",
      documentId: null,
    });
    room = (await sf.showroomView(admin, fresh))!;
    expect(room.receipt).toMatchObject({ divergent: true });
    expect(room.canReceive).toBe(false);
    expect(
      (await sf.showroomTasks(admin)).map((x) => x.order.id),
    ).not.toContain(order.id);
    const [receivedStep] = await store.list("import_steps", {
      filter: { orderId: order.id, key: "samples_brazil_received" },
    });
    expect(receivedStep?.status).toBe("submitted");
    const supplierAlert = await store.list("notifications", {
      filter: { userId: supplierA.id, channel: "inapp" },
    });
    expect(
      supplierAlert.some((n) => n.link === `/app/orders/${order.id}#samples`),
    ).toBe(true);
    // A agência recebe a pendência de confirmar o recebimento.
    expect((await flow.importTasks(mkt, [fresh])).map((t) => t.key)).toContain(
      "samples_china_received",
    );
    expect((await sf.realMediaView(mkt, order.id))!.open).toBe(false);
    await flow.submitStep(mkt, order.id, "samples_china_received", {
      value: "2026-11-24",
    });
    // Container vazio já registrado: o carregamento espera a amostra voltar.
    await store.create("import_steps", {
      orderId: order.id,
      key: "container_empty",
      status: "submitted",
      value: null,
      amount: null,
      currency: null,
      documentId: null,
      submittedByUserId: supplierA.id,
      submittedAt: new Date().toISOString(),
      validatedByUserId: null,
      validatedAt: null,
      rejectReason: null,
    });
    await expect(
      flow.submitStep(supplierA, order.id, "container_loaded", {
        documentId: await doc(supplierA, "carga.pdf"),
      }),
    ).rejects.toThrow("samples_return_required");
    // A amostra só volta com as fotos reais aprovadas.
    await expect(
      flow.submitStep(mkt, order.id, "samples_returned", {
        value: "Entregue na trading",
      }),
    ).rejects.toThrow("real_media_required");
    const png = (name: string) =>
      new File([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])], name, {
        type: "image/png",
      });
    const [a, b] = items;
    const media = async (itemId: string, productId: string) =>
      (
        await uploadDocument(mkt, png(`${itemId}.png`), {
          productId,
          type: "real_media",
          visibility: "internal",
        })
      ).id;
    let view = (await sf.realMediaView(mkt, order.id))!;
    expect(view.canSend).toBe(true);
    expect(view.canApprove).toBe(false);
    await sf.sendRealMedia(mkt, order.id, a.id, [
      await media(a.id, a.productId!),
    ]);
    await sf.sendRealMedia(mkt, order.id, b.id, [
      await media(b.id, b.productId!),
    ]);
    expect(
      (await sf.realMediaTasks(admin))
        .filter((t) => t.order.id === order.id)
        .map((t) => t.kind),
    ).toEqual(["approve"]);
    await expect(
      sf.decideRealMedia(mkt, order.id, a.id, "approved", null),
    ).rejects.toThrow();
    await expect(
      sf.decideRealMedia(admin, order.id, b.id, "rejected", null),
    ).rejects.toThrow("reason_required");
    await sf.decideRealMedia(admin, order.id, b.id, "rejected", "Fundo sujo");
    await sf.decideRealMedia(admin, order.id, a.id, "approved", null);
    // Aprovado: a foto real é a principal e a única na vitrine; o produto à venda.
    const photos = await store.list("product_photos", {
      filter: { productId: a.productId! },
    });
    const real = photos.filter((p) => p.kind === "real");
    expect(real).toHaveLength(1);
    expect(real[0].isPrimary).toBe(true);
    expect(showcaseOf(photos).map((p) => p.kind)).toEqual(["real"]);
    expect(photos.filter((p) => p.kind !== "real" && p.isPrimary)).toEqual([]);
    const product = (await store.get("products", a.productId!))!;
    expect(product).toMatchObject({
      active: true,
      primaryPhotoDocumentId: real[0].documentId,
    });
    // Refeito e aprovado: a amostra pode voltar à trading.
    expect(
      (await sf.realMediaTasks(mkt))
        .filter((t) => t.order.id === order.id)
        .map((t) => t.kind),
    ).toEqual(["do"]);
    await sf.sendRealMedia(mkt, order.id, b.id, [
      await media(b.id, b.productId!),
    ]);
    await sf.decideRealMedia(admin, order.id, b.id, "approved", null);
    view = (await sf.realMediaView(admin, order.id))!;
    expect(view.complete).toBe(true);
    await flow.submitStep(mkt, order.id, "samples_returned", {
      value: "Entregue na trading com o pedido",
    });
    // A trading confirma que recebeu: o carregamento libera.
    await flow.validateStep(
      supplierA,
      order.id,
      "samples_returned",
      "validated",
      null,
    );
    await flow.submitStep(supplierA, order.id, "container_loaded", {
      documentId: await doc(supplierA, "carga.pdf"),
    });
  });

  it("compra EXW: transportadora e custos de origem validados antes do container na fábrica; custo entra no pedido", async () => {
    const store = getStore();
    const flow = await import("@/lib/services/import-flow");
    const po2 = await import("@/lib/services/purchase-order");
    const { computeOrderFinance } = await import("@/lib/services/finance");
    const { order, items } = await signedPurchaseOrder(["EX-1", "EX-2"]);
    // Incoterm pelos produtos: algum EXW, o pedido é EXW.
    const [master] = await store.list("purchase_sheets", {
      filter: { orderId: items[0].productId!, productId: items[0].productId! },
    });
    if (master) {
      await store.update("purchase_sheets", master.id, { incoterm: "EXW" });
      expect(await po2.incotermFromProducts(order.id)).toBe("EXW");
    }
    await po2.setPurchaseIncoterm(admin, order.id, "EXW");
    await expect(
      po2.setPurchaseIncoterm(supplierA, order.id, "FOB"),
    ).rejects.toThrow();
    let fresh = (await store.get("orders", order.id))!;
    expect(fresh.incoterm).toBe("EXW");
    const keys = async () =>
      (await flow.importFlowView(admin, fresh, "origin")).map(
        (s) => s.template.key,
      );
    expect((await keys()).slice(0, 4)).toEqual([
      "origin_carrier",
      "origin_carrier_eta",
      "origin_costs",
      "container_at_factory",
    ]);
    const ops = await store.create("users", {
      email: "comex.exw@wellmix.com",
      name: "Edu Comex",
      role: "operator",
      partyId: null,
      locale: "pt",
      passwordHash: "x",
      active: true,
      importerId: null,
      functions: ["comex_internal"],
      screens: null,
      mustChangePassword: false,
    } as never);
    await releaseForBooking(order.id);
    await flow.submitStep(agent, order.id, "booking", {
      value: "BK-EXW",
      documentId: (
        await uploadDocument(agent, pdf("booking.pdf"), {
          orderId: order.id,
          type: "import_step",
          visibility: "internal",
        })
      ).id,
    });
    await flow.validateStep(ops, order.id, "booking", "validated", null);
    // O container só chega à fábrica depois dos custos de origem validados.
    await expect(
      flow.submitStep(supplierA, order.id, "container_at_factory", {
        value: "2027-01-12",
      }),
    ).rejects.toThrow("previous_step");
    await flow.submitStep(supplierA, order.id, "origin_carrier", {
      value: "Ningbo Trucking",
    });
    await flow.submitStep(supplierA, order.id, "origin_carrier_eta", {
      value: "2027-01-10",
    });
    await flow.submitStep(supplierA, order.id, "origin_costs", {
      amount: 350,
      currency: "USD",
      documentId: (
        await uploadDocument(supplierA, pdf("pop.pdf"), {
          orderId: order.id,
          type: "import_step",
        })
      ).id,
    });
    await expect(
      flow.submitStep(supplierA, order.id, "container_at_factory", {
        value: "2027-01-12",
      }),
    ).rejects.toThrow("previous_step");
    await flow.validateStep(ops, order.id, "origin_costs", "validated", null);
    await flow.submitStep(supplierA, order.id, "container_at_factory", {
      value: "2027-01-12",
    });
    // FOB: os passos da compra EXW não aparecem.
    await po2.setPurchaseIncoterm(admin, order.id, "FOB");
    fresh = (await store.get("orders", order.id))!;
    expect(await keys()).not.toContain("origin_costs");
    // Custo do pedido com os custos de origem (na moeda da venda; em outra
    // moeda sem câmbio do dia, o custo fica pendente).
    const base = {
      ...fresh,
      status: "SHIPPING" as const,
      fobTotal: 1000,
      fobCurrency: "BRL",
      sellPrice: 3000,
      sellCurrency: "BRL",
    };
    const names = { customer: "c", supplier: "s", product: "p" };
    const brl = computeOrderFinance(base, [], names, {
      originCosts: [{ amount: 200, currency: "BRL" }],
    });
    expect([brl.cost, brl.originCost, brl.margin]).toEqual([1200, 200, 1800]);
    const usd = computeOrderFinance(base, [], names, {
      originCosts: [{ amount: 50, currency: "USD" }],
    });
    expect([usd.cost, usd.originCost]).toEqual([null, null]);
    const withFx = computeOrderFinance(base, [], names, {
      today: {
        rates: { USD: 5 },
        status: "ok",
        day: "2026-11-14",
      } as never,
      originCosts: [{ amount: 50, currency: "USD" }],
    });
    expect([withFx.cost, withFx.originCost, withFx.estimated]).toEqual([
      1250,
      250,
      true,
    ]);
  });

  it("prazo de cada passo conta da liberação do anterior", async () => {
    const lanes = await import("@/lib/purchase-lanes");
    const sla = {
      artDays: 5,
      reviewDays: 2,
      dieCutDays: 7,
      finalDays: 3,
      signatureDays: 2,
      downPaymentDays: 3,
    };
    const created = "2026-11-01T12:00:00.000Z";
    const reqs = [
      {
        key: "die_cut__i",
        status: "done",
        submittedAt: "2026-11-03T12:00:00.000Z",
      },
      {
        key: "hd_photo__i",
        status: "done",
        submittedAt: "2026-11-04T12:00:00.000Z",
      },
      { key: "art__i", status: "pending", submittedAt: null },
      {
        key: "order_signed_wellmix",
        status: "done",
        submittedAt: "2026-11-10T12:00:00.000Z",
      },
      { key: "order_signed_supplier", status: "pending", submittedAt: null },
      { key: "down_payment", status: "pending", submittedAt: null },
    ] as Array<
      Pick<import("@/lib/db").Requirement, "key" | "status" | "submittedAt">
    >;
    // Faca: do pedido; arte: do último do material, a foto em alta (dono,
    // 17/12/2026: a arte espera o die cut e a foto em alta).
    expect(lanes.laneDueAt("die_cut__i", created, reqs, sla)).toBe(
      "2026-11-08T12:00:00.000Z",
    );
    expect(lanes.laneDueAt("art__i", created, reqs, sla)).toBe(
      "2026-11-09T12:00:00.000Z",
    );
    // Fornecedor assina contando da Wellmix; o sinal espera os dois.
    expect(lanes.laneDueAt("order_signed_supplier", created, reqs, sla)).toBe(
      "2026-11-12T12:00:00.000Z",
    );
    expect(lanes.laneDueAt("down_payment", created, reqs, sla)).toBeNull();
    expect(lanes.blockedBy("down_payment", reqs)).toEqual([
      "order_signed_supplier",
    ]);
  });
});

describe("pedido em nome do responsável pelo booking (trading)", () => {
  it("o pedido sai em nome da trading e o contrato traz a fábrica do booking", async () => {
    const store = getStore();
    const { PARTY_EXTRA_DEFAULTS } = await import("@/lib/db/schema");
    const trading = await store.create("parties", {
      ...PARTY_EXTRA_DEFAULTS,
      type: "trading",
      name: "Trading Ningbo PO",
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
    // O Supplier do book precisa de login (dono, 04/12/2026;
    // docs/SUPPLIER_PRIMACY.md).
    const { createPortalLogin } = await import("@/lib/services/portal-access");
    await createPortalLogin(admin, {
      partyId: trading.id,
      email: "trading-ningbo-po",
      name: "Trading Ningbo PO",
      role: "supplier",
      locale: "en",
      password: "senha-provisoria",
    });
    const [r1, r2] = await approvedProducts(trading.id, ["TR-1", "TR-2"]);
    expect(r1.supplierId).toBe(trading.id);
    const order = await po.createPurchaseOrder(admin, [
      { requestId: r1.id, quantity: null },
      { requestId: r2.id, quantity: null },
    ]);
    expect(order.supplierId).toBe(trading.id);
    const doc = await signature.buildOrderDocument(order);
    expect(doc.supplierName).toBe("Trading Ningbo PO");
    expect(doc.manufacturers).toEqual(["Shenzhen Supplier A"]);
    // Na Produção, "trade": a fábrica do booking entra sozinha.
    const { bookingFactory } = await import("@/lib/services/production");
    expect((await bookingFactory(order))?.name).toBe("Shenzhen Supplier A");

    // Visão do login Trading (dono, 13/11/2026): com a faca, a foto em alta
    // e o prazo de cada produto enviados, a etapa 2 ("Die-Cut") aparece
    // concluída para ele, contada do que está gravado. A etapa de verdade e
    // o andamento do pedido seguem com a arte e o certificado em aberto.
    const { supplierLaneView } = await import("@/lib/purchase-lanes");
    const tradingUser = { ...supplierA, partyId: trading.id };
    // Fase 5g: o grupo da Preparação (itens pelo marco e pela chave).
    const prep = await groupOf(order.id, "PREPARATION");
    const prepReqs = async () =>
      (await requirementsOf(order.id)).filter(
        (r) => r.orderId === order.id && itemGroupKey(r, order) === prep.key,
      );
    const items = await store.list("order_items", {
      filter: { orderId: order.id },
    });
    // O contrato antes da Embalagem (dono, 17/12/2026).
    await signPurchaseContract(admin, order.id, tradingUser);
    expect(supplierLaneView(prep, await prepReqs())).toMatchObject({
      status: "active",
      done: 0,
      total: 6,
      percent: 0,
    });
    for (const [i, item] of items.entries()) {
      const k = (base: string) => `${base}__${item.id}`;
      await submit(tradingUser, order.id, k("die_cut"), { file: "faca.pdf" });
      await submit(tradingUser, order.id, k("hd_photo"), { file: "hd.pdf" });
      // Com a faca e a foto do primeiro produto, a visão é parcial (2 de 6).
      if (i === 0)
        expect(supplierLaneView(prep, await prepReqs())).toMatchObject({
          done: 2,
          percent: 33,
          complete: false,
        });
      await submit(tradingUser, order.id, k("lead_time_confirmed"), {
        value: "30",
      });
    }
    const stage = await groupOf(order.id, "PREPARATION");
    const view = supplierLaneView(stage, await prepReqs())!;
    expect(view).toMatchObject({
      status: "done",
      done: 6,
      total: 6,
      percent: 100,
      complete: true,
    });
    expect(view.completedAt).toBeTruthy();
    // A Preparação segue em andamento (a arte e o certificado em aberto).
    expect(stage.status).toBe("active");
    expect((await store.get("orders", order.id))!.status).toBe("PREPARATION");
  });

  it("pedido do próprio fornecedor: o contrato não ganha a chave da fábrica", async () => {
    const [r1] = await approvedProducts(null, ["SF-1", "SF-2"]);
    const order = await po.createPurchaseOrder(admin, [
      { requestId: r1.id, quantity: null },
    ]);
    const doc = await signature.buildOrderDocument(order);
    expect("manufacturers" in doc).toBe(false);
  });

  it("quadro Die Cut: pendência por produto, quatro itens e aviso à Wellmix", async () => {
    const store = getStore();
    const dieCut = await import("@/lib/services/die-cut-step");
    const [r1] = await approvedProducts(null, ["DC-1", "DC-2"]);
    const order = await po.createPurchaseOrder(admin, [
      { requestId: r1.id, quantity: null },
    ]);
    // Bolsão das agências (dono, 18/12/2026): o pedido nasce sem agência;
    // a agência entra quando inicia o trabalho.
    await agencyTakesOrder(order.id);
    const [item] = await store.list("order_items", {
      filter: { orderId: order.id },
    });
    // O contrato antes da Embalagem (dono, 17/12/2026).
    await signPurchaseContract(admin, order.id, supplierA);
    // O quadro Die Cut saiu (dono, 17/12/2026): a pendência abre o produto
    // na tela do passo Embalagem.
    const href = `/app/flow/order/art-material/${order.id}?item=${item.id}`;
    const mine = async () =>
      (await pendingTasksFor(supplierA)).filter((t) => t.orderId === order.id);

    // A pendência do fornecedor cai na etapa Die Cut e abre o quadro.
    const tasks = await mine();
    expect(tasks).toHaveLength(1);
    // No menu, no passo Material de arte (dono, 17/12/2026: caía em
    // Pedidos, sem os itens).
    const { flowStepsOf, stepId } = await import("@/lib/flow");
    expect(flowStepsOf(tasks[0]).map(stepId)).toEqual(["order/art-material"]);
    expect(tasks[0]).toMatchObject({
      group: "supplier.dieline",
      supplierStep: "dieline",
      link: href,
      text: { title: "tasks.dieline.title" },
    });

    // O quadro traz os quatro itens e o negociado na solicitação.
    let view = (await dieCut.getDieCutView(supplierA, order.id))!;
    expect(view.open).toBe(true);
    expect(view.canAct).toBe(true);
    expect(view.products).toHaveLength(1);
    expect(view.products[0]).toMatchObject({
      itemId: item.id,
      negotiatedMoq: 1000,
      negotiatedLeadTimeDays: 30,
      complete: false,
      // Sem o pedido mínimo na Embalagem (dono, 17/12/2026).
      missing: ["dieline", "hd", "leadTime"],
    });
    // Só a Wellmix e o fornecedor do pedido abrem.
    expect(await dieCut.getDieCutView(agency, order.id)).toBeNull();
    expect(await dieCut.getDieCutView(admin, order.id)).not.toBeNull();
    await expect(
      dieCut.confirmDieCutTerms(agency, order.id, item.id, {
        moq: 1,
        leadTimeDays: 1,
      }),
    ).rejects.toThrow("not_found");

    const k = (base: string) => `${base}__${item.id}`;
    const notices = async () =>
      (await store.list("notifications")).filter((n) => n.link === href);
    await submit(supplierA, order.id, k("die_cut"), { file: "faca.pdf" });
    await submit(supplierA, order.id, k("hd_photo"), { file: "hd.pdf" });
    expect(await notices()).toHaveLength(0);
    // Confirma os dois números de uma vez, com o prazo diferente do negociado.
    await dieCut.confirmDieCutTerms(supplierA, order.id, item.id, {
      moq: 1000,
      leadTimeDays: 45,
    });
    view = (await dieCut.getDieCutView(supplierA, order.id))!;
    expect(view.products[0].complete).toBe(true);
    expect(view.products[0].items.moq).toBeFalsy();
    expect(view.products[0].items.leadTime?.value).toBe("45");
    expect(view.documents.size).toBe(2);
    expect(await mine()).toHaveLength(0);

    // Completo: um aviso só à Wellmix, com o número de antes.
    let sent = await notices();
    const subjects = () => [...new Set(sent.map((n) => n.subject))];
    expect(subjects()).toHaveLength(1);
    expect(subjects()[0]).toContain("mudou pedido mínimo ou prazo");
    expect(sent[0].body).toContain("45 dias");
    expect(sent[0].body).toContain("Antes: 1000 peças e 30 dias");

    // Confirmar de novo sem mudar nada não avisa; mudando, avisa com o de antes.
    const count = sent.length;
    await dieCut.confirmDieCutTerms(supplierA, order.id, item.id, {
      moq: 1000,
      leadTimeDays: 45,
    });
    expect(await notices()).toHaveLength(count);
    await dieCut.confirmDieCutTerms(supplierA, order.id, item.id, {
      moq: 1000,
      leadTimeDays: 50,
    });
    sent = await notices();
    expect(sent.length).toBeGreaterThan(count);
    expect(sent.some((n) => /Antes: .*45 dias/.test(n.body))).toBe(true);
  });

  it("Preparação na visão do fornecedor: três tarefas por produto e o prazo registrado", async () => {
    const store = getStore();
    const dieCut = await import("@/lib/services/die-cut-step");
    const { baseKeyOf, supplierSeesLaneRequirement } =
      await import("@/lib/purchase-lanes");
    const [r1, r2] = await approvedProducts(null, ["SV-1", "SV-2"]);
    // O segundo produto ficou sem prazo na solicitação (resposta sem o prazo).
    await store.update("supplier_requests", r2.id, {
      supplierLeadTimeDays: null,
    });
    const order = await po.createPurchaseOrder(admin, [
      { requestId: r1.id, quantity: null },
      { requestId: r2.id, quantity: null },
    ]);
    const items = await store.list("order_items", {
      filter: { orderId: order.id },
    });
    const itemOf = async (requestId: string) => {
      const request = (await store.get("supplier_requests", requestId))!;
      return items.find((i) => i.productId === request.productId)!;
    };
    const registered = await itemOf(r1.id);
    const manual = await itemOf(r2.id);

    // O prazo registrado de cada item: é ele que preenche o campo do
    // fornecedor; sem registro, o campo fica vazio.
    const terms = await dieCut.negotiatedTerms(order);
    expect(terms.get(registered.id)?.days).toBe(30);
    expect(terms.get(manual.id)?.days).toBeNull();

    // O fornecedor vê três tarefas por produto; as oito continuam na etapa.
    const prep = await groupOf(order.id, "PREPARATION");
    const ofPrep = async () =>
      (await requirementsOf(order.id)).filter(
        (r) => itemGroupKey(r, order) === prep.key,
      );
    const reqs = await ofPrep();
    // 16 das raias + a aprovação do GP (cadastro); a do material de arte
    // pelo Comprador saiu (dono, 05/12/2026).
    // Sem o pedido mínimo na Embalagem (dono, 17/12/2026): 14 das raias.
    expect(reqs).toHaveLength(15);
    const seen = reqs.filter(supplierSeesLaneRequirement);
    expect(seen).toHaveLength(6);
    expect([...new Set(seen.map((r) => baseKeyOf(r.key)))].sort()).toEqual([
      "die_cut",
      "hd_photo",
      "lead_time_confirmed",
    ]);
    expect(reqs.every((r) => r.required && r.status === "pending")).toBe(true);

    // O contrato antes da Embalagem (dono, 17/12/2026).
    await signPurchaseContract(admin, order.id, supplierA);
    // Preencher o campo não confirma nada: a confirmação segue o envio de
    // sempre (o registrado num item, o digitado no outro).
    const k = (base: string, itemId: string) => `${base}__${itemId}`;
    await submit(supplierA, order.id, k("lead_time_confirmed", registered.id), {
      value: "30",
    });
    await submit(supplierA, order.id, k("lead_time_confirmed", manual.id), {
      value: "40",
    });
    const after = await ofPrep();
    const lead = (itemId: string) =>
      after.find((r) => r.key === k("lead_time_confirmed", itemId))!;
    expect(lead(registered.id)).toMatchObject({ status: "done", value: "30" });
    expect(lead(manual.id)).toMatchObject({ status: "done", value: "40" });
    // O pedido mínimo saiu da Embalagem (dono, 17/12/2026): só o die cut e
    // a foto em alta faltam.
    expect(
      after.find((r) => r.key === k("moq_confirmed", registered.id)),
    ).toBeUndefined();
    const view = (await dieCut.getDieCutView(supplierA, order.id))!;
    expect(view.products.find((p) => p.itemId === registered.id)).toMatchObject(
      { missing: ["dieline", "hd"] },
    );
  });
});

describe("pedido de compra: aprovações do mapa no fim dos marcos", () => {
  it("o contrato espera as aprovações; cada uma só libera com o marco feito e só quem tem a ação aprova", async () => {
    const store = getStore();
    const [r1] = await approvedProducts(null, ["AP-1", "AP-2"]);
    const order = await po.createPurchaseOrder(admin, [
      { requestId: r1.id, quantity: null },
    ]);
    // Bolsão das agências (dono, 18/12/2026): o pedido nasce sem agência;
    // a agência entra quando inicia o trabalho.
    await agencyTakesOrder(order.id);
    const [item] = await store.list("order_items", {
      filter: { orderId: order.id },
    });
    const k = (base: string) => `${base}__${item.id}`;
    const req = async (key: string) =>
      (await requirementsOf(order.id)).find((r) => r.key === key)!;
    // Nasce com as aprovações do mapa; a do material de arte pelo Comprador
    // saiu (dono, 05/12/2026: "Mandou, pode iniciar a arte") e a da
    // Pré-produção pelo Planner não nasce mais (dono, 18/12/2026; 21/12/2026).
    const keys = (await requirementsOf(order.id)).map((r) => r.key);
    expect(keys).toEqual(
      expect.arrayContaining([
        "approval_registration",
        "approval_down_payment",
      ]),
    );
    expect(keys).not.toContain("approval_art_material");
    expect(keys).not.toContain("approval_pre_production");
    // Só quem tem a ação aprova: um operador sem função não aprova o cadastro.
    const outsider = await store.create("users", {
      email: "sem-acao@wellmix.com",
      name: "Sem ação",
      role: "operator",
      partyId: null,
      locale: "pt",
      active: true,
      functions: ["catalog"],
    } as never);
    expect(
      engine.canSubmitRequirement(
        outsider,
        order,
        await req("approval_registration"),
      ),
    ).toBe(false);
    // O contrato antes da Embalagem (dono, 17/12/2026).
    await signPurchaseContract(admin, order.id, supplierA);
    // A arte espera só o die cut do produto.
    await expect(
      submit(agency, order.id, k("art"), { file: "a.pdf" }),
    ).rejects.toThrow("lane_prerequisite");
    await submit(supplierA, order.id, k("die_cut"), { file: "f.pdf" });
    await submit(supplierA, order.id, k("hd_photo"), { file: "h.pdf" });
    await submit(supplierA, order.id, k("moq_confirmed"), { value: "1000" });
    await submit(supplierA, order.id, k("lead_time_confirmed"), {
      value: "30",
    });
    // Artwork pronto (sem validação) e cadastro pronto: as aprovações do
    // mapa concluem com os marcos feitos.
    await submit(agency, order.id, k("art"), { file: "a.pdf" });
    await gates.readyOrderProducts(admin, order.id);
    expect((await req("approval_registration")).status).not.toBe("done");
    await approveMilestones(admin, order.id);
    expect((await req("approval_registration")).status).toBe("done");
  });
});
