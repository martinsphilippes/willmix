import { describe, expect, it } from "vitest";
import type { SupplierRequest } from "@/lib/db/schema";
import {
  consultaSummary,
  requestContainersPerRound,
  requestRounds,
} from "@/app/app/supplier-requests/_components/request-load";

/*
 * Lista de Solicitações ao fornecedor no nível da solicitação (dono,
 * 18/11/2026): # programações e containers por programação somando os
 * produtos, sem inventar quando falta a caixa master ou o CBM.
 */
type Line = Pick<SupplierRequest, "id" | "item" | "quantity" | "schedule">;
const line = (
  id: string,
  quantity: number,
  item: Partial<SupplierRequest["item"]>,
  perRound?: number[],
): Line =>
  ({
    id,
    quantity,
    item: item as SupplierRequest["item"],
    schedule: perRound
      ? ({
          intervalDays: 30,
          firstDate: "2026-12-01",
          items: perRound.map((q) => ({ quantity: q, expectedAt: "" })),
        } as unknown as SupplierRequest["schedule"])
      : null,
  }) as Line;

describe("lista de solicitações ao fornecedor: carga por programação", () => {
  it("conta as programações pelo produto com mais rodadas", () => {
    expect(requestRounds([line("a", 10, {})])).toBe(1);
    expect(
      requestRounds([line("a", 10, {}, [5, 5]), line("b", 9, {}, [3, 3, 3])]),
    ).toBe(3);
  });

  it("enche os containers com os produtos de cada programação", () => {
    // 100 caixas de 0,5 m³ por rodada = 50 m³ → 1 container de 68 m³;
    // o outro produto, 40 caixas de 0,5 m³ = 20 m³ → passa para o 2º.
    const a = line(
      "a",
      2000,
      { masterCartonQty: 10, cbmPerCarton: 0.5 },
      [1000, 1000],
    );
    const b = line(
      "b",
      400,
      { masterCartonQty: 10, cbmPerCarton: 0.5 },
      [400, 0],
    );
    expect(requestContainersPerRound([a, b], 68)).toEqual({ min: 1, max: 2 });
  });

  it("sem caixa master ou CBM de algum produto: sem número", () => {
    const a = line("a", 100, { masterCartonQty: 10, cbmPerCarton: 0.5 });
    const b = line("b", 100, { masterCartonQty: null, cbmPerCarton: 0.5 });
    expect(requestContainersPerRound([a, b], 68)).toBeNull();
    expect(requestContainersPerRound([a], null)).toBeNull();
  });
});

/*
 * Colunas da lista de Consultas (dono, 10/12/2026): itens vivos,
 * programações pelas datas, ETD, containers, CBM e valor de compra.
 */
type Full = Parameters<typeof consultaSummary>[0][number];
const consultaLine = (
  id: string,
  rounds: Array<[string, number]>,
  item: Partial<SupplierRequest["item"]>,
  extra: Partial<Full> = {},
): Full =>
  ({
    id,
    quantity: rounds.reduce((s, [, q]) => s + q, 0),
    item: item as SupplierRequest["item"],
    schedule: {
      intervalDays: 30,
      firstDate: rounds[0][0],
      items: rounds.map(([expectedAt, quantity], i) => ({
        index: i + 1,
        quantity,
        expectedAt,
      })),
    },
    status: "open",
    supplierCanDo: null,
    supplierPrice: null,
    supplierCurrency: null,
    supplierIncoterm: null,
    ...extra,
  }) as Full;

describe("lista de Consultas: colunas da consulta", () => {
  const box = { masterCartonQty: 10, cbmPerCarton: 0.5 };
  it("junta as programações pela data e tira os cancelados", () => {
    const a = consultaLine(
      "a",
      [
        ["2027-01-10", 1000],
        ["2027-03-10", 1000],
      ],
      { ...box, price: 2, currency: "USD", incoterm: "FOB" },
    );
    const b = consultaLine("b", [["2027-03-10", 400]], {
      ...box,
      price: 1.5,
      currency: "USD",
      incoterm: "FOB",
    });
    const gone = consultaLine("c", [["2027-05-10", 900]], box, {
      status: "cancelled",
    });
    const s = consultaSummary([a, b, gone], 68);
    expect(s.items).toBe(2);
    expect(s.dates).toEqual(["2027-01-10", "2027-03-10"]);
    expect(s.rounds).toBe(2);
    // 1ª: 100 caixas × 0,5 = 50 m³; 2ª: 140 caixas = 70 m³ → 1 + 2.
    expect(s.cbm).toBe(120);
    expect(s.containers).toBe(3);
    expect(s.occupancy).toBeCloseTo(120 / (3 * 68));
    expect(s.amounts).toEqual([{ currency: "USD", amount: 4600 }]);
    expect(s.incoterm).toBe("FOB");
  });

  it("vale o preço respondido pelo fornecedor e avisa o que falta", () => {
    const a = consultaLine(
      "a",
      [["2027-01-10", 100]],
      { ...box, price: 2, currency: "USD", incoterm: "FOB" },
      {
        supplierCanDo: "yes",
        supplierPrice: 10,
        supplierCurrency: "RMB",
        supplierIncoterm: "EXW",
      } as Partial<Full>,
    );
    const b = consultaLine("b", [["2027-01-10", 100]], {
      masterCartonQty: null,
      price: null,
    });
    const s = consultaSummary([a, b], 68);
    expect(s.amounts).toEqual([{ currency: "RMB", amount: 1000 }]);
    expect(s.incoterm).toBe("EXW");
    expect(s.unpriced).toBe(1);
    expect(s.missing).toBe(1);
    expect(s.cbm).toBe(5);
  });
});
