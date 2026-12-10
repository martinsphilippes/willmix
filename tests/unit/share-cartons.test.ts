import { describe, expect, it } from "vitest";
import { shareCartons, splitByColor } from "@/lib/color-split";

/* Calculadora do bloco Variações (dono, 10/12/2026). */
describe("shareCartons", () => {
  it("uma variação a 100%: um container por programação, × programações", () => {
    const out = shareCartons({
      perContainer: 633,
      percent: 100,
      rounds: 3,
      rows: [["AZUL|1"]],
    });
    expect(out.perRound).toEqual({ "AZUL|1": 633 });
    expect(out.totals).toEqual({ "AZUL|1": 1899 });
  });

  it("várias a 50%: cada uma meio container (para baixo) em cada programação", () => {
    const out = shareCartons({
      perContainer: 633,
      percent: 50,
      rounds: 2,
      rows: [["AZUL|1"], ["ROSA|1"]],
    });
    expect(out.perRound).toEqual({ "AZUL|1": 316, "ROSA|1": 316 });
    expect(out.totals).toEqual({ "AZUL|1": 632, "ROSA|1": 632 });
  });

  it("reparte a variação entre as embalagens dela, a sobra na primeira", () => {
    const out = shareCartons({
      perContainer: 101,
      percent: 100,
      rounds: 1,
      rows: [["AZUL|1", "AZUL|6"]],
    });
    expect(out.perRound).toEqual({ "AZUL|1": 51, "AZUL|6": 50 });
  });

  it("% acima de zero dá ao menos uma caixa; zero ou sem container, nada", () => {
    expect(
      shareCartons({ perContainer: 10, percent: 1, rounds: 2, rows: [["A|1"]] })
        .totals,
    ).toEqual({ "A|1": 2 });
    expect(
      shareCartons({ perContainer: 10, percent: 0, rounds: 2, rows: [["A|1"]] })
        .totals,
    ).toEqual({});
    expect(
      shareCartons({ perContainer: 0, percent: 50, rounds: 2, rows: [["A|1"]] })
        .totals,
    ).toEqual({});
  });

  it("na divisão por programação, cada uma recebe as caixas da variação", () => {
    const { totals } = shareCartons({
      perContainer: 100,
      percent: 50,
      rounds: 3,
      rows: [["AZUL"], ["ROSA"]],
    });
    const out = splitByColor({
      rounds: [100 * 48, 100 * 48, 100 * 48],
      colors: ["AZUL", "ROSA"],
      carton: 48,
      cartons: totals,
    });
    expect(out.ok).toBe(true);
    if (!out.ok) return;
    for (const r of out.rows)
      expect(r.rounds).toEqual([50 * 48, 50 * 48, 50 * 48]);
  });
});
