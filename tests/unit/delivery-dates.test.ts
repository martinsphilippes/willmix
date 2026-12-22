import { describe, expect, it } from "vitest";
import { orderDates } from "@/lib/delivery-dates";
import { deliveryFromDue } from "@/lib/inquiry-order-terms";

/*
 * Prazo de entrega, ETD e ETA (dono, 22/12/2026; docs/PRODUCTION.md).
 */
const RULES = { deadlineDays: 120, transitDays: 45, marginDays: 3 };
type Dated = Parameters<typeof orderDates>[0];
const order = (o: Partial<Dated> = {}): Dated => ({
  createdAt: "2026-12-01T12:00:00.000Z",
  importTerms: null,
  purchaseRounds: null,
  roundIndex: null,
  ...o,
});
const terms = (...dueAt: string[]) =>
  ({
    deliveries: dueAt.map((d) => deliveryFromDue(d, RULES)),
  }) as unknown as Dated["importTerms"];
const round = (index: number, expectedAt: string) => ({
  index,
  expectedAt,
  items: [],
  orderId: null,
  createdAt: null,
});

describe("Prazo de entrega, ETD e ETA", () => {
  it("antes do sinal: ETA igual ao Prazo e ETD previsto 48 dias antes", () => {
    expect(
      orderDates(
        order({ importTerms: terms("2027-06-30") }),
        null,
        null,
        RULES,
      ),
    ).toEqual({
      dueAt: "2027-06-30",
      etd: "2027-05-13",
      eta: "2027-06-30",
      actual: false,
    });
  });

  it("depois do sinal: ETA = ETD + 45 + 3 e o Prazo não muda", () => {
    const at = (etd: string) =>
      orderDates(order({ importTerms: terms("2027-06-30") }), null, etd, RULES);
    expect(at("2027-04-01T00:00:00.000Z")).toEqual({
      dueAt: "2027-06-30",
      etd: "2027-04-01",
      eta: "2027-05-19",
      actual: true,
    });
    // O ETD andou: o ETA acompanha.
    expect(at("2027-04-11").eta).toBe("2027-05-29");
  });

  it("a entrega usa a data dela, guardada no Master control", () => {
    const parent = order({ importTerms: terms("2027-04-01", "2027-06-30") });
    expect(
      orderDates(order({ roundIndex: 2 }), parent, null, RULES).dueAt,
    ).toBe("2027-06-30");
  });

  it("pedido antigo: a programação; com uma entrega só, a criação + 120", () => {
    const old = (rounds: string[]) =>
      order({
        purchaseRounds: rounds.map((d, i) => round(i + 1, d)),
        importTerms: {
          deliveries: rounds.map((d) => ({
            etd: d,
            eta: "2027-12-01",
            wellmixAt: "2027-12-11",
          })),
        } as unknown as Dated["importTerms"],
      });
    expect(
      orderDates(
        order({ roundIndex: 2 }),
        old(["2027-01-21", "2027-02-20"]),
        null,
        RULES,
      ),
    ).toMatchObject({ dueAt: "2027-02-20", etd: "2027-01-03" });
    expect(orderDates(old(["2026-12-01"]), null, null, RULES).dueAt).toBe(
      "2027-03-31",
    );
    expect(orderDates(order(), null, null, RULES).dueAt).toBe("2027-03-31");
  });
});
