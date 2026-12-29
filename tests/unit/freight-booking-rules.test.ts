import { describe, expect, it } from "vitest";
import {
  bookingPlan,
  fullContainersOf,
  groupKeyOf,
  inWindow,
  prospectsFor,
  suggestBooking,
  type BookingCandidate,
} from "@/lib/freight-booking";

/*
 * Solicitação de Container (dono, 21 e 22/12/2026; docs/FREIGHT_BOOKING.md): de
 * 1 a 5 containers inteiros, cada um com 98% ou mais, de um Supplier, um local
 * de envio, um porto de destino e uma categoria só; a sugestão leva o maior número de containers cheios.
 */
const CAP = 70;

const cand = (
  id: string,
  cbm: number,
  extra: Partial<BookingCandidate> = {},
): BookingCandidate => ({
  orderId: id,
  orderNumber: Number(id.replace(/\D/g, "")) || 1,
  supplierId: "s1",
  originPort: "CNNGB",
  loadingAddress: "Rua 1, Ningbo",
  destinationPort: "SANTOS",
  family: "20000000",
  readyAt: "2026-12-20",
  inspectedAt: "2026-12-18",
  // Caixas de 0,1 m³.
  lines: [
    { itemId: `${id}-i`, name: id, cartons: cbm * 10, cbmPerCarton: 0.1 },
  ],
  ...extra,
});

describe("bookingPlan", () => {
  it("aceita containers cheios (98% ou mais)", () => {
    // As caixas se juntam: 69,5 + 69,5 = 139 = 70 + 69 (98,6%).
    const plan = bookingPlan([cand("o1", 69.5), cand("o2", 69.5)], CAP);
    expect(plan.containers).toBe(2);
    expect(plan.ok).toBe(true);
  });

  it("recusa o último container abaixo de 98% e diz quanto falta", () => {
    const plan = bookingPlan([cand("o1", 60)], CAP);
    expect(plan.ok).toBe(false);
    expect(plan.problems).toContain("under_min");
    expect(plan.missingCbm).toBeCloseTo(68.6 - 60, 4);
  });

  it("recusa mais de 5 containers", () => {
    const plan = bookingPlan([cand("o1", 6 * 70)], CAP);
    expect(plan.problems).toContain("over_max");
  });

  it("não mistura Supplier, local, porto de destino nem categoria", () => {
    const plan = bookingPlan(
      [cand("o1", 35), cand("o2", 34.5, { loadingAddress: "Rua 2, Yiwu" })],
      CAP,
    );
    expect(plan.problems).toContain("mixed_group");
    expect(
      bookingPlan(
        [cand("o1", 35), cand("o2", 34.5, { destinationPort: "ITAPOA" })],
        CAP,
      ).problems,
    ).toContain("mixed_group");
    expect(groupKeyOf(cand("o1", 1))).not.toBe(
      groupKeyOf(cand("o1", 1, { family: "10000000" })),
    );
  });

  it("pedido sem caixa ou CBM fica de fora com o aviso", () => {
    const plan = bookingPlan(
      [
        cand("o1", 69),
        cand("o2", 1, {
          lines: [{ itemId: "x", name: "x", cartons: 3, cbmPerCarton: null }],
        }),
      ],
      CAP,
    );
    expect(plan.problems).toContain("missing_packing");
  });
});

describe("suggestBooking", () => {
  it("leva o maior número de containers cheios", () => {
    const pool = [
      cand("o1", 30),
      cand("o2", 40),
      cand("o3", 69),
      cand("o4", 50),
      cand("o5", 19),
    ];
    const best = suggestBooking(pool, CAP);
    expect(best).not.toBeNull();
    // 30 + 40 + 69 + 50 + 19 = 208 = 2,97 containers: 3 não fecha, 2 sim
    // (ex.: 69 + 30 + 40 = 139, ou 50 + 19 + 69 = 138).
    expect(best!.plan.containers).toBe(2);
    expect(best!.plan.ok).toBe(true);
  });

  it("sem volume para um container cheio, nada", () => {
    expect(suggestBooking([cand("o1", 20), cand("o2", 30)], CAP)).toBeNull();
  });

  it("no máximo 5 containers", () => {
    const pool = Array.from({ length: 8 }, (_, i) => cand(`o${i + 1}`, 69.8));
    const best = suggestBooking(pool, CAP)!;
    expect(best.plan.containers).toBe(5);
    // Os mais antigos primeiro (todos no mesmo dia: os de número menor).
    expect(best.orderIds.sort()).toEqual(["o1", "o2", "o3", "o4", "o5"]);
  });
});

describe("oportunidades e janela", () => {
  it("inspeção em até 7 dias e sinal a pagar", () => {
    const now = new Date("2026-12-21T12:00:00Z");
    const g = cand("o1", 1);
    const facts = {
      supplierId: g.supplierId,
      loadingAddress: null,
      destinationPort: null,
      family: g.family,
    };
    const out = prospectsFor(
      g,
      [
        {
          orderId: "a",
          orderNumber: 1,
          ...facts,
          cbm: 10,
          expectedAt: "2026-12-25T00:00:00Z",
          stage: "pre_production",
        },
        {
          orderId: "b",
          orderNumber: 2,
          ...facts,
          cbm: 10,
          expectedAt: "2027-01-10T00:00:00Z",
          stage: "pre_production",
        },
        {
          orderId: "c",
          orderNumber: 3,
          ...facts,
          cbm: 10,
          expectedAt: null,
          stage: "down_payment",
        },
        {
          orderId: "d",
          orderNumber: 4,
          ...facts,
          supplierId: "outro",
          cbm: 10,
          expectedAt: "2026-12-22T00:00:00Z",
          stage: "pre_production",
        },
      ],
      now,
    );
    expect(out.map((p) => p.orderId)).toEqual(["a", "c"]);
  });

  it("containers cheios de um volume", () => {
    expect(fullContainersOf(137.3, CAP)).toBe(1);
    expect(fullContainersOf(138.6, CAP)).toBe(2);
    expect(fullContainersOf(1000, CAP)).toBe(5);
  });

  it("janela de datas", () => {
    expect(inWindow("2026-12-20T10:00:00Z", "2026-12-20", "2026-12-21")).toBe(
      true,
    );
    expect(inWindow("2026-12-22", "2026-12-20", "2026-12-21")).toBe(false);
    expect(inWindow(null, null, null)).toBe(true);
    expect(inWindow(null, "2026-12-20", null)).toBe(false);
  });
});
