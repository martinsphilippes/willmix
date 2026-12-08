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
      dueAt: "2026-12-06T00:00:00.000Z",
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
      { key: "inspection", status: "active", startedAt: AT, dueAt: null },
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
