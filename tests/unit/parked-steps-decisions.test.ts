import { describe, expect, it } from "vitest";
import { flowStepsOf, stepId } from "@/lib/flow";
import { openSummary } from "@/lib/flow-open-summary";
import {
  buildOrderFlow,
  nextFollowupOf,
  orderFlowEntries,
  productionFlowEntries,
  type OrderFlowInput,
} from "@/lib/services/flow-contribution";
import { dueProductionCandidates } from "@/lib/services/production";
import { stepChatRoles } from "@/components/order-step-chat";
import type { Order, ProductionTrack, Receiving } from "@/lib/db/schema";

/*
 * Decisões do dono sobre os passos parados (08/12/2026; docs/FLOW_MENU.md,
 * seção de mesmo nome): a Venda pela ordem de venda a agendar, o pedido
 * encerrado no Retorno enquanto o recebimento está aberto, os passos de
 * Vendas pelos produtos em aberto e o próximo acompanhamento da produção como
 * informação, sem virar pendência antes do dia.
 */
const AT = "2026-12-01T12:00:00.000Z";
const order = (status: string, extra: Partial<Order> = {}) =>
  ({
    id: "o1",
    number: 4242,
    status,
    flow: "supplier_request",
    supplierId: "s1",
    customerId: "c1",
    held: false,
    createdAt: AT,
    updatedAt: AT,
    ...extra,
  }) as unknown as Order;
const track = (over: Partial<ProductionTrack> = {}) =>
  ({
    orderId: "o1",
    etd: "2026-12-30",
    productionStartAt: "2026-12-01T00:00:00.000Z",
    startAckAt: "2026-12-01T10:00:00.000Z",
    followups: [],
    ...over,
  }) as unknown as ProductionTrack;
const input = (o: Order, over: Partial<OrderFlowInput> = {}): OrderFlowInput =>
  ({
    order: o,
    openRequirements: [],
    importSteps: [],
    track: null,
    receiving: null,
    items: [],
    downPayment: null,
    sampleOrder: null,
    milestones: [],
    views: null,
    ...over,
  }) as unknown as OrderFlowInput;
const t = ((key: string, values?: Record<string, unknown>) =>
  `${key}${values ? JSON.stringify(values) : ""}`) as never;

describe("Venda: a ordem de venda com a entrega a agendar", () => {
  it("cai em Vendas → Venda, sem conversa com o cliente do pedido de compra", () => {
    expect(flowStepsOf({ kind: "sales_sale" }).map(stepId)).toEqual([
      "sales/sale",
    ]);
    expect(stepChatRoles("sales/sale")).toEqual([]);
    expect(stepChatRoles("sales/samples")).toEqual([]);
  });
});

describe("Produção: próximo acompanhamento", () => {
  it("o próximo follow ainda não registrado, contado do início", () => {
    expect(nextFollowupOf(null)).toBeNull();
    expect(nextFollowupOf(track({ productionStartAt: null }))).toBeNull();
    expect(nextFollowupOf(track())).toEqual({
      day: 5,
      days: 5,
      dueAt: "2026-12-06T00:00:00.000Z",
    });
    // Os dias mudam nas Configurações (dono, 24/12/2026); o follow é o mesmo.
    expect(nextFollowupOf(track(), [8, 15, 25])).toEqual({
      day: 5,
      days: 8,
      dueAt: "2026-12-09T00:00:00.000Z",
    });
    expect(
      nextFollowupOf(
        track({
          followups: [{ day: 5 }, { day: 15 }] as ProductionTrack["followups"],
        }),
      )?.day,
    ).toBe(25);
    expect(
      nextFollowupOf(
        track({
          followups: [
            { day: 5 },
            { day: 15 },
            { day: 25 },
          ] as ProductionTrack["followups"],
        }),
      ),
    ).toBeNull();
  });

  it("a linha diz 'Próximo acompanhamento em DD/MM'; a pendência só no dia", () => {
    const milestones = [
      { key: "pre-production", status: "done", startedAt: AT, dueAt: null },
      { key: "inspection", status: "done", startedAt: AT, dueAt: null },
      { key: "production", status: "active", startedAt: AT, dueAt: null },
      { key: "booking", status: "active", startedAt: AT, dueAt: null },
    ];
    const [entry] = productionFlowEntries({
      order: order("INSPECTION"),
      track: track(),
      downPayment: null,
      milestones: milestones as never,
    });
    expect(entry.step).toBe("production/production");
    expect(entry.item).toMatchObject({
      kind: "case",
      title: {
        detail: "flow.all.productionNext",
        values: { date: "06/12", day: 5 },
      },
    });
    // Sem o início, o texto de sempre.
    const [plain] = productionFlowEntries({
      order: order("INSPECTION"),
      track: track({ productionStartAt: null }),
      downPayment: null,
      milestones: milestones as never,
    });
    expect(plain.item).toMatchObject({
      title: { detail: "flow.all.production" },
    });
    // Não vira pendência (nem acende o menu) antes do dia.
    const follow = {
      kind: "production_follow" as const,
      title: "Follow de 5 dias",
      detail: "",
      dueAt: "2026-12-06T00:00:00.000Z",
    };
    expect(
      dueProductionCandidates([follow], new Date("2026-12-05T23:00:00Z")),
    ).toEqual([]);
    expect(
      dueProductionCandidates([follow], new Date("2026-12-06T01:00:00Z")),
    ).toHaveLength(1);
  });

  it("pré-produção: sinal pago e sem ETD (a mesma regra para o fornecedor)", () => {
    const entries = productionFlowEntries({
      order: order("PREPARATION"),
      track: null,
      downPayment: { submittedAt: AT, updatedAt: AT },
      milestones: [],
    });
    expect(entries.map((e) => e.step)).toEqual(["production/pre-production"]);
  });
});

describe("Todos no passo: encerrado no Retorno e Vendas por produto", () => {
  const delivered = [
    { key: "delivery", status: "done", startedAt: AT, dueAt: null },
    { key: "receiving", status: "active", startedAt: AT, dueAt: null },
  ];
  const openReceiving = {
    orderId: "o1",
    closedAt: null,
    createdAt: AT,
    sealNumber: "X",
  } as unknown as Receiving;

  it("o encerrado segue no recebimento aberto; cancelado e histórico, não", () => {
    const closed = input(order("CLOSED"), {
      receiving: openReceiving,
      milestones: delivered as never,
    });
    const steps = orderFlowEntries(closed).map((e) => e.step);
    expect(steps.some((s) => s.startsWith("delivery/"))).toBe(true);
    // Entra no resumo (Overview e "Todos no passo"), marcado encerrado.
    const flow = buildOrderFlow(closed);
    expect(flow?.st).toBe("CLOSED");
    expect(Object.keys(flow?.s ?? {}).length).toBeGreaterThan(0);
    // Recebimento fechado: sai.
    const done = input(order("CLOSED"), {
      receiving: { ...openReceiving, closedAt: AT },
      milestones: delivered as never,
    });
    expect(orderFlowEntries(done)).toEqual([]);
    expect(buildOrderFlow(done)).toBeNull();
    expect(
      orderFlowEntries(
        input(order("CANCELLED"), {
          receiving: openReceiving,
          milestones: delivered as never,
        }),
      ),
    ).toEqual([]);
    expect(
      orderFlowEntries(
        input(order("CLOSED", { held: true }), {
          receiving: openReceiving,
          milestones: delivered as never,
        }),
      ),
    ).toEqual([]);
  });

  it("Vendas: o pedido conta enquanto há produto em aberto, com quantos", () => {
    const entries = orderFlowEntries(
      input(order("CLOSED"), {
        sales: {
          samples: { products: ["Copo A", "Copo B", "Copo C"], since: AT },
          offers: { products: [], since: null },
          sale: { products: ["Copo A"], since: AT },
        },
      }),
    );
    expect(entries.map((e) => e.step)).toEqual(["sales/samples", "sales/sale"]);
    const summary = openSummary(
      entries.filter((e) => e.step === "sales/samples").map((e) => e.item),
      t,
      "sales/samples",
    );
    expect(summary.products).toHaveLength(3);
    expect(summary.text).toContain("flow.all.sales.samples");
    // Vendas não entra no resumo do Overview (blocos dos pedidos).
    expect(
      buildOrderFlow(
        input(order("CLOSED"), {
          sales: { sale: { products: ["Copo A"], since: AT } },
        }),
      ),
    ).toBeNull();
  });
});

/*
 * Segunda rodada (dono, 08/12/2026): textos com singular e plural, a oferta
 * ligada ao pedido e ao produto, o preço que já existe na Venda só para
 * conferir e o resumo da aba Pendências de Vendas com a contagem de verdade.
 */
describe("Vendas: singular e plural, sem 'produto(s)'", () => {
  it("cada passo com a sua unidade, em pt, en e zh", async () => {
    const { translator } = await import("@/i18n");
    const { salesPendingText, ordersCountText, salesPendingKey } =
      await import("@/lib/sales-pending");
    const pt = translator("pt");
    expect(salesPendingText(pt, "samples", 1)).toBe("1 amostra a oferecer");
    expect(salesPendingText(pt, "samples", 3)).toBe("3 amostras a oferecer");
    expect(salesPendingText(pt, "offers", 1)).toBe("1 produto sem oferta");
    expect(salesPendingText(pt, "offers", 2)).toBe("2 produtos sem oferta");
    expect(salesPendingText(pt, "sale", 1)).toBe("1 ordem de venda a agendar");
    expect(salesPendingText(pt, "sale", 2)).toBe("2 ordens de venda a agendar");
    expect(ordersCountText(pt, 1)).toBe("1 pedido");
    expect(ordersCountText(pt, 2)).toBe("2 pedidos");
    expect(salesPendingText(translator("en"), "sale", 2)).toBe(
      "2 sales orders to schedule",
    );
    expect(salesPendingText(translator("en"), "samples", 1)).toBe(
      "1 sample to offer",
    );
    expect(salesPendingText(translator("zh"), "offers", 2)).toContain("2");
    expect(salesPendingKey("offers", 0)).toBe("flow.all.sales.offers");
    // Nenhum texto de Vendas com "(s)" nas três línguas.
    const flow = await import("@/i18n/modules/flow");
    for (const dict of [flow.pt, flow.en, flow.zh])
      for (const [key, text] of Object.entries(dict))
        if (key.startsWith("flow.all.sales") || key.startsWith("flow.sales."))
          expect(`${key}: ${text}`).not.toMatch(/\(s\)/);
  });

  it("Todos no passo: a Venda conta as ordens de venda, não os produtos", () => {
    const entries = orderFlowEntries(
      input(order("INSPECTION"), {
        sales: {
          samples: { products: ["Copo A"], since: AT },
          sale: { products: ["Copo A", "Copo B"], since: AT, count: 1 },
        },
      }),
    );
    const sale = entries.find((e) => e.step === "sales/sale");
    expect(sale?.item).toMatchObject({
      title: { detail: "flow.all.sales.sale.one", values: { count: 1 } },
    });
    const samples = entries.find((e) => e.step === "sales/samples");
    expect(samples?.item).toMatchObject({
      title: { detail: "flow.all.sales.samples.one", values: { count: 1 } },
    });
  });

  it("Pendências: o resumo de Amostras conta as amostras (antes, '0 produto(s)')", async () => {
    const { translator } = await import("@/i18n");
    const { salesSummaryText, salesUnitsOf } =
      await import("@/lib/sales-pending");
    const pt = translator("pt");
    // A pendência da amostra traz quantos produtos (values.count) e nenhum
    // item por produto; sem a contagem, a amostra conta 1.
    const tasks = [
      { kind: "sales_sample", text: { values: { n: 1, count: 3 } } },
      { kind: "sales_sample", text: { values: { n: 2, count: 0 } } },
    ];
    expect(tasks.map(salesUnitsOf)).toEqual([3, 1]);
    expect(salesSummaryText(pt, "samples", 2, tasks)).toBe(
      "2 pedidos · 4 amostras a oferecer",
    );
    expect(
      salesSummaryText(pt, "samples", 1, [
        { kind: "sales_sample", text: { values: { n: 1, count: 1 } } },
      ]),
    ).toBe("1 pedido · 1 amostra a oferecer");
    expect(
      salesSummaryText(pt, "sale", 1, [
        { kind: "sales_sale" },
        { kind: "sales_sale" },
      ]),
    ).toBe("1 pedido · 2 ordens de venda a agendar");
    expect(salesUnitsOf({ kind: "requirement" })).toBe(0);
  });
});

describe("Ofertas: a oferta é do pedido e do produto", () => {
  it("a do pedido vale só nele; a antiga, sem pedido, no produto em todos", async () => {
    const { offerCountsFor, productOfferedInOrder } =
      await import("@/lib/sales-pending");
    const linked = { kind: "product", productId: "p1", orderId: "o1" };
    const old = { kind: "product", productId: "p2", orderId: null };
    const sample = { kind: "sample", productId: "p1", orderId: "o2" };
    expect(offerCountsFor(linked, "p1", "o1")).toBe(true);
    expect(offerCountsFor(linked, "p1", "o2")).toBe(false);
    expect(offerCountsFor(old, "p2", "o1")).toBe(true);
    expect(offerCountsFor(old, "p2", "o9")).toBe(true);
    expect(offerCountsFor(sample, "p1", "o2")).toBe(false);
    expect(productOfferedInOrder([linked, old], "p1", "o2")).toBe(false);
    expect(productOfferedInOrder([linked, old], "p2", "o2")).toBe(true);
  });

  it("Venda: o preço que já está na ordem só se confere", async () => {
    const { salePriceSet } = await import("@/lib/sales-pending");
    expect(salePriceSet(12.5)).toBe(true);
    expect(salePriceSet(0)).toBe(false);
    expect(salePriceSet(null)).toBe(false);
    expect(salePriceSet(undefined)).toBe(false);
  });
});
