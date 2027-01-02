import { actorOf } from "./helpers/actor";
import { beforeAll, describe, expect, it } from "vitest";
import { setTestFamily } from "./helpers/book-family";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { agencyTakesOrder, withTempStore } from "./setup";
import { approveMilestones } from "./helpers/approvals";
import { xlsxBytes } from "./xlsx-fixture";

/*
 * Pedido → Certificação (dono, 14/11/2026; docs/FLOW_MENU.md): a tela do
 * passo é só a lista, sem os cartões por pedido embaixo; cada produto do
 * pedido tem a sua linha (o certificado é de cada produto), os contadores
 * contam as mesmas linhas, e o "Resolver" abre o detalhe do pedido no passo
 * já no produto da linha, com o envio do arquivo para quem pode enviar.
 */
withTempStore();
const { approveSample } = await import("./helpers/sampling");

const { getStore } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const lots = await import("@/lib/services/booking-lots");
const svc = await import("@/lib/services/supplier-requests");
const product = await import("@/lib/services/supplier-request-product");
const po = await import("@/lib/services/purchase-order");
const flowSvc = await import("@/lib/services/flow");
const flow = await import("@/lib/flow");
const { translator } = await import("@/i18n");
const { FlowOrderInStep } = await import("@/components/flow-order-step");
type User = import("@/lib/db").User;
type Order = import("@/lib/db").Order;

const CERT = flow.findStep("order", "certification")!;
const ART = flow.findStep("order", "art")!;
const ART_MATERIAL = flow.findStep("order", "art-material")!;

let admin: User;
let supplierA: User;
/** Fornecedor de outra empresa (não é o do pedido). */
let supplierB: User;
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

/** Pedido de compra com dois produtos de uma linha que exige o Inmetro. */
async function certifiedOrder(codes: [string, string]): Promise<Order> {
  const store = getStore();
  const lot = await lots.createBookingLotFromSheet(
    admin,
    new File(
      [
        xlsxBytes([
          { name: "BOOKING", cells: [HEADER, row(codes[0]), row(codes[1])] },
        ]),
      ],
      "cert.xlsx",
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
  const requests = [];
  for (const [i, item] of items.entries()) {
    const request = await svc.openSupplierRequest(admin, {
      itemId: item.id,
      alternativeIds: [],
      quantity: null,
      needs: null,
      searchQuery: null,
    });
    await svc.answerSupplierRequest(supplierA, request.id, {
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
      name: `Produto Cert ${i + 1}`,
      lineId: "linha-brinquedos",
      itemIds: [item.id],
    });
    requests.push(request);
  }
  return po.createPurchaseOrder(
    admin,
    requests.map((r) => ({ requestId: r.id, quantity: null })),
  );
}

const html = async (
  user: User,
  orderId: string,
  focus: string | null,
  step = CERT,
): Promise<string> => {
  const view = await FlowOrderInStep({
    user,
    step,
    orderId,
    t: translator("pt"),
    focus,
    notices: {
      import: null,
      production: null,
      receiving: null,
      artwork: null,
      freight: null,
      freightN: 0,
    },
  });
  return view ? renderToStaticMarkup(createElement("div", null, view)) : "";
};

beforeAll(async () => {
  const { users } = await seedDemo();
  admin = users.find((u) => u.email === "admin@wellmix.com")!;
  supplierA = users.find((u) => u.email === "supplier.a@china.com")!;
  supplierB = users.find((u) => u.email === "supplier.b@china.com")!;
  ocp = users.find((u) => u.email === "ocp@certifica.com")!;
});

describe("regra pura da Certificação por produto", () => {
  const task = (keys: string[], extra: Record<string, unknown> = {}) => ({
    kind: "requirement",
    stageKey: "PREPARATION",
    link: "/app/orders/o1",
    orderId: "o1",
    overdue: false,
    items: keys.map((key) => ({ key, label: key })),
    ...extra,
  });

  it("uma linha por produto só na Certificação", () => {
    const both = task(["certificate__i1", "certificate__i2", "art__i1"]);
    const rows = flow.splitByProduct(CERT, both);
    expect(rows.map((r) => r.items!.map((i) => i.key))).toEqual([
      ["certificate__i1"],
      ["certificate__i2"],
    ]);
    // Cada linha segue com os dados da pendência (pedido, prazo, etapa).
    expect(rows.every((r) => r.orderId === "o1")).toBe(true);
    // Um produto só: a própria pendência.
    const one = task(["certificate__i1", "art__i1"]);
    expect(flow.splitByProduct(CERT, one)).toEqual([one]);
    // Arte (dono, 14/11/2026): também uma linha por produto.
    expect(
      flow
        .splitByProduct(ART, task(["art__i1", "art_review__i2"]))
        .map((r) => r.items!.map((i) => i.key)),
    ).toEqual([["art__i1"], ["art_review__i2"]]);
    // Os outros passos não mudam (o Die Cut de dois produtos é uma linha).
    const dieCut = task(["die_cut__i1", "die_cut__i2"]);
    expect(flow.splitByProduct(ART_MATERIAL, dieCut)).toEqual([dieCut]);
    // Pendência sem item de etapa (embarque, certificação do pedido): igual.
    const memorial = { kind: "cert_step", stepKey: "cert_memorial" };
    expect(flow.splitByProduct(CERT, memorial)).toEqual([memorial]);
    // Item do pedido inteiro (chave sem produto) fica numa linha própria.
    expect(
      flow
        .splitByProduct(CERT, task(["certificate", "certificate__i1"]))
        .map((r) => r.items!.map((i) => i.key)),
    ).toEqual([["certificate"], ["certificate__i1"]]);
  });

  it("os contadores contam as mesmas linhas da tela do passo", () => {
    const tasks = [
      task(["certificate__i1", "certificate__i2", "art__i1"], {
        overdue: true,
      }),
      task(["certificate__i3"]),
    ];
    const counts = flow.countByStep(tasks);
    expect(counts.get("order/certification")).toEqual({
      count: 3,
      overdue: 2,
    });
    expect(flow.casesInStep(CERT, tasks)).toHaveLength(3);
    // A arte de um produto só na mesma pendência: uma linha.
    expect(counts.get("order/art")).toEqual({ count: 1, overdue: 1 });
    expect(flow.casesInStep(ART, tasks)).toHaveLength(1);
    // Arte de dois produtos: duas linhas no menu e na tela.
    const arts = [task(["art__i1", "art_review__i2"], { overdue: true })];
    expect(flow.countByStep(arts).get("order/art")).toEqual({
      count: 2,
      overdue: 2,
    });
    expect(flow.casesInStep(ART, arts)).toHaveLength(2);
  });

  it("Resolver: o produto da linha no detalhe do pedido no passo", () => {
    const [a, b] = flow.splitByProduct(
      CERT,
      task(["certificate__i1", "certificate__i2"]),
    );
    expect(flow.caseHref(CERT, a)).toBe(
      "/app/flow/order/certification/o1?item=i1",
    );
    expect(flow.caseHref(CERT, b)).toBe(
      "/app/flow/order/certification/o1?item=i2",
    );
    expect(flow.productOfCase(CERT, a)).toBe("i1");
    // Dois produtos juntos (não acontece na tela): sem produto no link.
    expect(
      flow.productOfCase(CERT, task(["certificate__i1", "certificate__i2"])),
    ).toBeNull();
    // Item do pedido inteiro: o pedido no passo, sem produto.
    expect(flow.caseHref(CERT, task(["certificate"]))).toBe(
      "/app/flow/order/certification/o1",
    );
    // Passo da certificação do pedido (memorial, selo): no quadro dele.
    expect(
      flow.caseHref(CERT, {
        kind: "cert_step",
        orderId: "o1",
        link: "/app/orders/o1#certification-step-cert_memorial",
      }),
    ).toBe("/app/flow/order/certification/o1#certification-step-cert_memorial");
    expect(
      flow.caseHref(CERT, {
        kind: "cert_step",
        orderId: "o1",
        link: "/app/orders/o1#order-partners",
      }),
    ).toBe("/app/flow/order/certification/o1");
    // Arte (dono, 14/11/2026): o mesmo padrão, no produto da linha; a não
    // conformidade da arte abre o pedido no passo (cartão Artes).
    expect(flow.caseHref(ART, task(["art__i1"]))).toBe(
      "/app/flow/order/art/o1?item=i1",
    );
    expect(
      flow.caseHref(ART, {
        kind: "art_fix",
        orderId: "o1",
        link: "/app/orders/o1#artwork-issue-x",
      }),
    ).toBe("/app/flow/order/art/o1");
    // Os outros passos não mudam (a Embalagem abre a tela do passo desde
    // que o quadro Die Cut saiu, dono, 17/12/2026).
    expect(flow.caseHref(ART_MATERIAL, task(["die_cut__i1"]))).toBe(
      "/app/flow/order/art-material/o1",
    );
    expect(
      flow.caseHref(flow.findStep("production", "cargo-docs")!, {
        kind: "import_step",
        orderId: "o1",
        link: "/app/orders/o1#import-flow",
      }),
    ).toBe("/app/flow/production/cargo-docs/o1");
    expect(flow.orderInStepHref(CERT, "o1")).toBe(
      "/app/flow/order/certification/o1",
    );
  });

  it("Certificação e Arte perdem os cartões para todos; os outros passos, para a Wellmix", () => {
    expect(flow.isListOnlyStep(CERT)).toBe(true);
    expect(flow.isListOnlyStep(ART)).toBe(true);
    for (const step of flow.FLOW_STEPS.filter((s) => s !== CERT && s !== ART))
      expect(flow.isListOnlyStep(step)).toBe(false);
    expect(flow.isPerProductStep(CERT)).toBe(true);
    expect(flow.isPerProductStep(ART)).toBe(true);
    expect(flow.isPerProductStep(ART_MATERIAL)).toBe(false);
    // "No acesso dos ADMs e gestores" (dono, 14/11/2026): a Wellmix fica só
    // com a lista em todos os passos; o parceiro, só na Certificação e na
    // Arte (nos outros passos dele, os cartões seguem).
    for (const step of flow.FLOW_STEPS) {
      expect(flow.listOnlyFor({ role: "admin" }, step)).toBe(true);
      expect(flow.listOnlyFor({ role: "operator" }, step)).toBe(true);
    }
    expect(flow.listOnlyFor({ role: "ocp" }, CERT)).toBe(true);
    expect(flow.listOnlyFor({ role: "agency" }, ART)).toBe(true);
    // Todos os lados iguais (dono, 05/12/2026): o parceiro também só com a
    // lista, e o trabalho no pedido no passo.
    expect(flow.listOnlyFor({ role: "supplier" }, ART_MATERIAL)).toBe(true);
    expect(
      flow.listOnlyFor(
        { role: "supplier" },
        flow.findStep("production", "inspection")!,
      ),
    ).toBe(true);
  });

  it("depois do envio, volta ao mesmo produto (e só a endereço do passo)", async () => {
    const { flowReturnTo } = await import("@/app/app/actions/helpers");
    const form = (v: string) => {
      const f = new FormData();
      f.set("returnTo", v);
      return f;
    };
    expect(
      flowReturnTo(form("/app/flow/order/certification/o-1?item=i_2-x")),
    ).toBe("/app/flow/order/certification/o-1?item=i_2-x");
    for (const bad of [
      "/app/flow/order/certification?item=i1",
      "/app/flow/order/certification/o1?item=",
      "/app/flow/order/certification/o1?item=../x",
      "/app/flow/order/certification/o1?item=i1&x=1",
      "/app/flow/order/certification/o1?x=i1",
      "/app/flow/order/certification/o1?item=i1#x",
      "https://evil.example/app/flow/order/certification/o1?item=i1",
    ])
      expect(flowReturnTo(form(bad))).toBeNull();
  });
});

describe("pedido com dois produtos na Certificação", () => {
  let order: Order;
  let itemIds: string[];

  beforeAll(async () => {
    order = await certifiedOrder(["FC-1", "FC-2"]);
    itemIds = (
      await getStore().list("order_items", { filter: { orderId: order.id } })
    )
      .map((i) => i.id)
      .sort();
    // O contrato antes da Embalagem (dono, 17/12/2026).
    const { signPurchaseContract } = await import("./helpers/contract");
    await signPurchaseContract(admin, order.id);
    // O certificado espera o memorial de certificação (dono, 06/12/2026): a
    // Wellmix envia o memorial dos dois produtos.
    const engine = await import("@/lib/workflow/engine");
    for (const r of await getStore().list("requirements", {
      filter: { orderId: order.id },
    }))
      if (r.key.startsWith("cert_memorial_item__"))
        await engine.submitRequirement(await actorOf(admin, r.id), r.id, {
          value: "sent",
          memorial: true,
        });
  });

  it("cada produto em uma linha, com o Resolver no produto certo", async () => {
    expect(itemIds).toHaveLength(2);
    // As linhas por produto (os itens do pedido); a pendência do selo e do
    // memorial do pedido também traz o pedido desde 09/12/2026.
    const rows = (await flowSvc.flowCasesOf(ocp, CERT)).filter(
      (r) => r.orderId === order.id && r.kind === "requirement",
    );
    expect(rows.map((r) => flow.productOfCase(CERT, r)).sort()).toEqual(
      itemIds,
    );
    for (const r of rows) {
      const item = flow.productOfCase(CERT, r)!;
      expect(flow.itemsInStep(CERT, r).map((i) => i.key)).toEqual([
        `certificate__${item}`,
      ]);
      expect(flow.caseHref(CERT, r)).toBe(
        `/app/flow/order/certification/${order.id}?item=${item}`,
      );
    }
    // A Wellmix: a mesma pendência da Preparação vira duas linhas aqui e
    // segue uma linha só no Die Cut (os outros passos não mudam).
    const mine = (await flowSvc.flowCasesOf(admin, CERT)).filter(
      (r) => r.orderId === order.id && r.kind === "requirement",
    );
    expect(mine.map((r) => flow.productOfCase(CERT, r)).sort()).toEqual(
      itemIds,
    );
    const dieCut = (await flowSvc.flowCasesOf(admin, ART_MATERIAL)).filter(
      (r) => r.orderId === order.id,
    );
    expect(dieCut).toHaveLength(1);
    expect(
      new Set(
        flow
          .itemsInStep(ART_MATERIAL, dieCut[0])
          .map((i) => i.key.split("__")[1]),
      ),
    ).toEqual(new Set(itemIds));
    // O pedido na tela do passo Embalagem (o quadro Die Cut saiu, dono,
    // 17/12/2026).
    expect(flow.caseHref(ART_MATERIAL, dieCut[0])).toBe(
      `/app/flow/order/art-material/${order.id}`,
    );
  });

  it("menu, aba e Overview contam as mesmas linhas", async () => {
    const all = await flowSvc.flowCasesOf(ocp, CERT);
    expect(
      all.filter((r) => r.orderId === order.id && r.kind === "requirement"),
    ).toHaveLength(2);
    expect(
      (await flowSvc.flowCountsFor(ocp)).get("order/certification"),
    ).toEqual({
      count: all.length,
      overdue: all.filter((r) => r.overdue).length,
    });
    const summary = (await flowSvc.flowBlockSummary(ocp, "order")).find(
      (s) => s.step.key === "certification",
    )!;
    expect(summary.count).toBe(all.length);
    expect(summary.tasks).toHaveLength(all.length);
  });

  it("o Resolver abre só o produto da linha, com o envio do arquivo", async () => {
    const reqs = await getStore().list("requirements", {
      filter: { orderId: order.id },
    });
    const certOf = (item: string) =>
      reqs.find((r) => r.key === `certificate__${item}`)!;
    for (const [item, other] of [
      [itemIds[0], itemIds[1]],
      [itemIds[1], itemIds[0]],
    ]) {
      const page = await html(ocp, order.id, item);
      expect(page).toContain("data-flow-order-focus");
      expect(page).toContain(`data-flow-order-item="${item}"`);
      expect(page).not.toContain(`data-flow-order-item="${other}"`);
      // O envio do arquivo do certificado deste produto, e só dele.
      expect(page).toContain(`value="${certOf(item).id}"`);
      expect(page).not.toContain(`value="${certOf(other).id}"`);
      expect(page).toMatch(/type="file"/);
      // Volta ao mesmo produto depois do envio.
      expect(page).toContain(
        `value="/app/flow/order/certification/${order.id}?item=${item}"`,
      );
      // "Ver tudo do pedido neste passo".
      expect(page).toContain(
        `href="/app/flow/order/certification/${order.id}"`,
      );
    }
    // Sem produto (pedido, depois produto, dono 05/12/2026): a tabela dos
    // produtos, cada um com o link só dele; os itens ficam no produto.
    const whole = await html(ocp, order.id, null);
    for (const item of itemIds) {
      expect(whole).toContain(`data-step-product="${item}"`);
      expect(whole).toContain(
        `href="/app/flow/order/certification/${order.id}?item=${item}"`,
      );
      expect(whole).not.toContain(`data-flow-order-item="${item}"`);
    }
    expect(whole).toContain("data-step-products-pick");
    expect(whole).not.toContain("data-flow-order-focus");
    // Produto que não é deste pedido: o aviso e a tabela dos produtos.
    const stray = await html(ocp, order.id, "outro-item");
    expect(stray).toContain(
      translator("pt")("flow.order.focus.missing").replace(/"/g, "&quot;"),
    );
    for (const item of itemIds)
      expect(stray).toContain(`data-step-product="${item}"`);
    // Outra empresa não abre o pedido, nem com o link do produto.
    expect(await html(supplierB, order.id, itemIds[0])).toBe("");
  });
});

/*
 * Pedido → Arte no mesmo padrão (dono, 14/11/2026): uma linha por produto,
 * o "Resolver" no pedido no passo já no produto, e ali só o que pode ser
 * feito agora: a validação e a arte final esperam (sem botões) até a arte
 * chegar, como no detalhe do pedido.
 */
describe("pedido com dois produtos na Arte", () => {
  let order: Order;
  let itemIds: string[];

  beforeAll(async () => {
    order = await certifiedOrder(["FA-1", "FA-2"]);
    // A agência travou o pedido no bolsão: a arte é dela (no bolsão, a arte
    // não é de ninguém, nem do administrador; dono, 21/12/2026, D6b).
    order = await agencyTakesOrder(order.id);
    itemIds = (
      await getStore().list("order_items", { filter: { orderId: order.id } })
    )
      .map((i) => i.id)
      .sort();
    // O contrato antes da Embalagem (dono, 17/12/2026).
    const { signPurchaseContract } = await import("./helpers/contract");
    await signPurchaseContract(admin, order.id);
    // O fornecedor envia a faca e a foto em alta dos dois: a arte libera.
    const { uploadDocument } = await import("@/lib/services/documents");
    const engine = await import("@/lib/workflow/engine");
    const reqs = await getStore().list("requirements", {
      filter: { orderId: order.id },
    });
    for (const item of itemIds)
      for (const base of ["die_cut", "hd_photo"]) {
        const r = reqs.find((x) => x.key === `${base}__${item}`)!;
        const photo = r.type === "photo";
        const doc = await uploadDocument(
          supplierA,
          new File([new Uint8Array([137, 80, 78, 71])], `${base}.png`, {
            type: photo ? "image/png" : "application/pdf",
          }),
          { orderId: order.id, requirementId: r.id, type: "other" },
        );
        await engine.submitRequirement(supplierA, r.id, {
          value: null,
          documentId: doc.id,
        });
      }
    // Fase 5d: a arte libera com o marco Material de arte inteiro (pedido
    // mínimo, prazo e a aprovação do Comprador).
    for (const item of itemIds)
      for (const [base, value] of [
        ["moq_confirmed", "1000"],
        ["lead_time_confirmed", "30"],
      ]) {
        const r = reqs.find((x) => x.key === `${base}__${item}`);
        // O pedido mínimo saiu da Embalagem (dono, 17/12/2026).
        if (!r) continue;
        await engine.submitRequirement(supplierA, r.id, { value });
      }
    await approveMilestones(admin, order.id);
    // Sem o certificado dos dois, nada na Arte (dono, 02/01/2027).
    expect(
      (await flowSvc.flowCasesOf(admin, ART)).filter(
        (r) => r.orderId === order.id,
      ),
    ).toEqual([]);
    for (const base of ["cert_memorial_item", "certificate"])
      for (const item of itemIds) {
        const r = reqs.find((x) => x.key === `${base}__${item}`)!;
        if (base === "cert_memorial_item") {
          await engine.submitRequirement(admin, r.id, {
            value: "sent",
            memorial: true,
          });
          continue;
        }
        const doc = await uploadDocument(
          ocp,
          new File([new Uint8Array([0x25, 0x50, 0x44, 0x46])], "c.pdf", {
            type: "application/pdf",
          }),
          { orderId: order.id, requirementId: r.id, type: "other" },
        );
        await engine.submitRequirement(ocp, r.id, {
          value: null,
          documentId: doc.id,
        });
      }
  });

  it("uma linha por produto, cada Resolver no seu produto", async () => {
    const rows = (await flowSvc.flowCasesOf(admin, ART)).filter(
      (r) => r.orderId === order.id,
    );
    expect(rows.map((r) => flow.productOfCase(ART, r)).sort()).toEqual(itemIds);
    for (const r of rows) {
      const item = flow.productOfCase(ART, r)!;
      expect(flow.itemsInStep(ART, r).map((i) => i.key)).toEqual([
        `art__${item}`,
      ]);
      expect(flow.caseHref(ART, r)).toBe(
        `/app/flow/order/art/${order.id}?item=${item}`,
      );
    }
    // O menu conta as mesmas linhas.
    const all = await flowSvc.flowCasesOf(admin, ART);
    expect((await flowSvc.flowCountsFor(admin)).get("order/art")?.count).toBe(
      all.length,
    );
  });

  it("no produto: o artwork com os botões; a arte final e o download do Supplier esperam", async () => {
    const reqs = await getStore().list("requirements", {
      filter: { orderId: order.id },
    });
    const [item, other] = itemIds;
    // O artwork é só da agência do pedido (dono, 02/01/2027): a Wellmix abre
    // a mesma tela, sem o envio.
    const agency = (await getStore().list("users")).find(
      (u) => u.role === "agency" && u.partyId === order.agencyId,
    )!;
    const seen = await html(admin, order.id, item, ART);
    expect(seen).toContain("data-flow-order-focus");
    expect(seen).not.toContain("data-commercial-photo-add");
    const page = await html(agency, order.id, item, ART);
    expect(page).toContain("data-flow-order-focus");
    expect(page).not.toContain(`data-flow-order-item="${other}"`);
    const art = reqs.find((r) => r.key === `art__${item}`)!;
    expect(page).toContain(`value="${art.id}"`);
    expect(seen).not.toContain(`value="${art.id}"`);
    expect(page).toMatch(/type="file"/);
    // Foto comercial da agência, além do artwork (dono, 20/12/2026).
    expect(page).toContain(`data-commercial-photo="${item}"`);
    expect(page).toContain("data-commercial-photo-add");
    // Artwork pronto (dono, 17/12/2026): sem a validação da Wellmix; a arte
    // final e o download do Supplier esperam (quadro guiado), sem enviar.
    expect(reqs.some((r) => r.key === `art_review__${item}`)).toBe(false);
    // A agência não vê o download do Supplier: para ela espera só a arte final.
    expect(seen).toContain('data-step-actions-later="2"');
    expect(page).toContain('data-step-actions-later="1"');
    expect(page).not.toContain('value="approve"');
    for (const key of [`art_final__${item}`, `art_downloaded__${item}`])
      expect(page).not.toContain(
        `value="${reqs.find((r) => r.key === key)!.id}"`,
      );
  });
});
