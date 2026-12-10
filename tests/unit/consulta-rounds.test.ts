import { describe, expect, it } from "vitest";
import {
  alignRoundsByDate,
  cartonsForShare,
  inferInterval,
  mostCommon,
  reschedule,
} from "@/lib/consulta-rounds";

/*
 * Gestão da consulta e ajuste dos containers (dono, 10/12/2026): a Seleção
 * de itens e o modal da Consulta somam as programações pela data, os
 * ajustes de data e intervalo valem para todos os itens e o percentual do
 * container vira caixas inteiras.
 */
describe("alignRoundsByDate", () => {
  it("soma pela data, não pela posição", () => {
    const out = alignRoundsByDate([
      { pieces: [100, 200], dates: ["2027-01-10", "2027-02-24"] },
      { pieces: [50, 60], dates: ["2027-02-24", "2027-04-10"] },
    ]);
    expect(out.dates).toEqual(["2027-01-10", "2027-02-24", "2027-04-10"]);
    expect(out.pieces).toEqual([
      [100, 200, 0],
      [0, 50, 60],
    ]);
    expect(out.present[1]).toEqual([false, true, true]);
  });

  it("a entrega única entra na primeira data", () => {
    const out = alignRoundsByDate([
      { pieces: [10, 20], dates: ["2027-03-01", "2027-04-15"] },
      { pieces: [30], dates: [] },
    ]);
    expect(out.pieces[1]).toEqual([30, 0]);
  });

  it("sem datas: uma coluna", () => {
    expect(alignRoundsByDate([{ pieces: [5], dates: [] }]).pieces).toEqual([
      [5],
    ]);
  });
});

describe("reschedule", () => {
  const schedule = {
    firstDate: "2027-01-10",
    intervalDays: 45,
    items: [
      { index: 1, quantity: 100, expectedAt: "2027-01-10" },
      { index: 2, quantity: 200, expectedAt: "2027-02-24" },
    ],
  };
  it("muda a 1ª data e mantém o intervalo e as quantidades", () => {
    const out = reschedule(schedule, { firstDate: "2027-03-01" })!;
    expect(out.items.map((i) => [i.expectedAt, i.quantity])).toEqual([
      ["2027-03-01", 100],
      ["2027-04-15", 200],
    ]);
  });
  it("muda o intervalo e mantém a 1ª data", () => {
    const out = reschedule(schedule, { intervalDays: 30 })!;
    expect(out.intervalDays).toBe(30);
    expect(out.items[1].expectedAt).toBe("2027-02-09");
  });
  it("entrega única: nada a mudar", () => {
    expect(reschedule(null, { firstDate: "2027-03-01" })).toBeNull();
  });
  it("sem intervalo gravado, o das datas", () => {
    expect(inferInterval({ ...schedule, intervalDays: 0 })).toBe(45);
  });
});

describe("cartonsForShare e mostCommon", () => {
  it("o percentual vira caixas inteiras", () => {
    // 76 m³ × 25% = 19 m³ ÷ 0,1 m³ = 190 caixas.
    expect(cartonsForShare(25, 76, 0.1)).toBe(190);
    expect(cartonsForShare(0, 76, 0.1)).toBe(0);
    expect(cartonsForShare(25, 76, null)).toBeNull();
  });
  it("o mais comum", () => {
    expect(mostCommon([45, 30, 45])).toBe(45);
    expect(mostCommon([])).toBeNull();
  });
});
