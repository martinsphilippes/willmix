import { describe, expect, it } from "vitest";
import {
  calendarEvents,
  calendarKindFilter,
  calendarMonth,
  deliveryContainers,
  monthWeeks,
  shiftMonth,
  type CalendarOrder,
} from "@/lib/purchase-calendar";

/*
 * Programação de compra em calendário (dono, 04/12/2026;
 * docs/PURCHASE_SCHEDULE.md, "Calendário da programação").
 */

const order = (o: Partial<CalendarOrder> & { id: string }): CalendarOrder => ({
  number: 10,
  createdAt: "2026-12-01T12:00:00.000Z",
  status: "PREPARATION",
  supplierId: "sup-1",
  parentOrderId: null,
  held: null,
  purchaseRounds: null,
  importTerms: null,
  sankhyaRefs: null,
  ...o,
});

const RULES = { deadlineDays: 120, transitDays: 45, marginDays: 3 };

const terms = (
  deliveries: Array<{
    dueAt?: string;
    etd: string;
    eta: string;
    wellmixAt: string;
  }>,
) => ({ deliveries }) as unknown as CalendarOrder["importTerms"];

describe("calendarEvents", () => {
  const parent = order({
    id: "p",
    number: 77,
    purchaseRounds: [
      {
        index: 1,
        expectedAt: "2027-01-10",
        items: [
          { productId: "a", quantity: 480 },
          { productId: "b", quantity: 20 },
        ],
        orderId: "c1",
        createdAt: null,
      },
      {
        index: 2,
        expectedAt: "2026-11-20",
        items: [{ productId: "a", quantity: 480 }],
        orderId: null,
        createdAt: null,
      },
    ],
    importTerms: terms([
      { etd: "2027-01-25", eta: "2027-03-16", wellmixAt: "2027-03-26" },
      { etd: "2026-12-05", eta: "2027-01-24", wellmixAt: "2027-02-03" },
    ]),
  });
  const child = order({
    id: "c1",
    number: 78,
    parentOrderId: "p",
    held: true,
  });

  it("uma linha por data de cada entrega, o filho pela entrega do pai", () => {
    const events = calendarEvents([parent, child], "2026-12-04", RULES);
    expect(events).toHaveLength(8);
    const first = events.filter((e) => e.round === 1);
    expect(first.map((e) => [e.kind, e.date])).toEqual([
      // Pedido de antes de 22/12/2026: a data da programação é o Prazo.
      ["etd", "2026-11-23"],
      ["delivery", "2027-01-10"],
      ["eta", "2027-01-10"],
      ["wellmix", "2027-01-20"],
    ]);
    // O clique abre o filho, em espera até o dia; o número é o do pai.
    expect(first.every((e) => e.orderId === "c1")).toBe(true);
    expect(first.every((e) => e.state === "waiting")).toBe(true);
    expect(first[0].orderNumber).toBe(77);
    expect(first[0].pieces).toBe(500);
    expect(first[0].rounds).toBe(2);
  });

  it("entrega sem filho: prevista, ou atrasada quando o dia passou", () => {
    const second = calendarEvents([parent, child], "2026-12-04", RULES).filter(
      (e) => e.round === 2,
    );
    expect(second.find((e) => e.kind === "delivery")?.state).toBe("late");
    expect(second.find((e) => e.kind === "etd")?.state).toBe("planned");
    expect(second[0].orderId).toBe("p");
  });

  it("pedido do Sankhya entra pela chegada na Wellmix; cancelado fica de fora", () => {
    const events = calendarEvents(
      [
        order({
          id: "s",
          number: 5,
          status: "CLOSED",
          sankhyaRefs: { ETA_FINAL: "2026-11-30T00:00:00.000Z" },
        }),
        order({
          id: "x",
          status: "CANCELLED",
          sankhyaRefs: { ETA_FINAL: "2026-12-30T00:00:00.000Z" },
        }),
      ],
      "2026-12-04",
      RULES,
    );
    expect(events).toEqual([
      expect.objectContaining({
        date: "2026-11-30",
        kind: "wellmix",
        source: "sankhya",
        state: "done",
        round: null,
      }),
    ]);
  });

  it("pedido sem programação: as datas do pedido de importação", () => {
    const events = calendarEvents(
      [
        order({
          id: "u",
          importTerms: terms([
            { etd: "2026-12-01", eta: "2027-01-20", wellmixAt: "2027-01-30" },
          ]),
        }),
      ],
      "2026-12-04",
      RULES,
    );
    expect(events.map((e) => [e.kind, e.state])).toEqual([
      ["etd", "started"],
      ["delivery", "started"],
      ["eta", "started"],
      ["wellmix", "started"],
    ]);
  });
});

describe("mês e semanas", () => {
  it("lê o mês do endereço e volta ao de hoje fora do formato", () => {
    expect(calendarMonth("2027-02", "2026-12-04")).toBe("2027-02");
    expect(calendarMonth("2027-13", "2026-12-04")).toBe("2026-12");
    expect(calendarMonth(undefined, "2026-12-04")).toBe("2026-12");
  });

  it("anda de mês em mês, virando o ano", () => {
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftMonth("2027-01", -1)).toBe("2026-12");
  });

  it("semanas de domingo a sábado que cobrem o mês", () => {
    const weeks = monthWeeks("2026-12");
    expect(weeks[0][0]).toBe("2026-11-29");
    expect(weeks.at(-1)?.at(-1)).toBe("2027-01-02");
    expect(weeks.every((w) => w.length === 7)).toBe(true);
  });

  it("filtro das datas", () => {
    expect(calendarKindFilter("etd")).toBe("etd");
    expect(calendarKindFilter("x")).toBe("all");
  });
});

describe("deliveryContainers", () => {
  const packing = new Map([
    ["a", { masterBoxQty: 48, cbm: 0.1 }],
    ["b", { masterBoxQty: null, cbm: 0.1 }],
  ]);
  it("caixas inteiras × m³ no maior container, para cima", () => {
    // 1.000 caixas × 0,1 m³ = 100 m³ → 2 × 68 m³.
    expect(
      deliveryContainers([{ productId: "a", quantity: 48_000 }], packing, 68),
    ).toBe(2);
    expect(
      deliveryContainers([{ productId: "a", quantity: 1 }], packing, 68),
    ).toBe(1);
  });
  it("sem a caixa de um produto, nulo", () => {
    expect(
      deliveryContainers(
        [
          { productId: "a", quantity: 48 },
          { productId: "b", quantity: 1 },
        ],
        packing,
        68,
      ),
    ).toBeNull();
  });
});
