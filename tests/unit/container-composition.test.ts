import { describe, expect, it } from "vitest";
import {
  containerComposition,
  occupancyCheck,
  roundShare,
  sharePercent,
} from "@/lib/container-composition";

/*
 * Composição de containers da Nova solicitação (dono, 15/11/2026;
 * docs/ORDER_TERMS.md seção 8): por programação, os produtos enchem os
 * containers em ordem, em caixas inteiras pelo CBM.
 */
describe("composição de containers", () => {
  // Container de 10 m³; A: 1 m³ por caixa de 10 peças; B: 2 m³ por caixa de 5.
  const a = {
    key: "a",
    name: "A",
    masterCartonQty: 10,
    cbmPerCarton: 1,
    pieces: [60, 100],
  };
  const b = {
    key: "b",
    name: "B",
    masterCartonQty: 5,
    cbmPerCarton: 2,
    pieces: [10, 25],
  };

  it("soma os produtos no container e passa para o próximo quando enche", () => {
    const c = containerComposition([a, b], 2, 10);
    expect(c.rounds).toBe(2);
    // Programação 1: A 6 cx (6 m³) + B 2 cx (4 m³) = 1 container cheio.
    // Programação 2: A 10 cx (10 m³) enche o 1º; B 5 cx (10 m³) enche o 2º.
    expect(c.rows).toHaveLength(2);
    expect(c.rows[0].cells.map((x) => x && sharePercent(x.share))).toEqual([
      "100,00",
      "100,00",
    ]);
    expect(c.rows[1].cells[0]).toBeNull();
    expect(c.rows[1].cells[1]?.products).toEqual([
      { key: "b", name: "B", cartons: 5, cbm: 10, share: 1 },
    ]);
    expect(
      c.rows[0].cells[0]?.products.map((p) => [p.key, p.cartons, p.share]),
    ).toEqual([
      ["a", 6, 0.6],
      ["b", 2, 0.4],
    ]);
  });

  it("divide um produto entre containers em caixas inteiras", () => {
    const c = containerComposition(
      [
        { ...a, pieces: [55] },
        { ...b, pieces: [15] },
      ],
      1,
      10,
    );
    // A: 6 cx (6 m³); B: 3 cx de 2 m³ → 2 cabem no 1º (4 m³), 1 vai ao 2º.
    expect(c.rows.map((r) => r.cells[0]?.cbm)).toEqual([10, 2]);
    expect(c.rows[1].cells[0]?.products[0]).toMatchObject({
      key: "b",
      cartons: 1,
    });
  });

  it("deixa fora quem não tem caixa ou não cabe", () => {
    const c = containerComposition(
      [
        { ...a, masterCartonQty: null },
        { ...b, cbmPerCarton: 20 },
      ],
      2,
      10,
    );
    expect(c.missing).toEqual(["A"]);
    expect(c.tooBig).toEqual(["B"]);
    expect(c.rows).toEqual([]);
  });

  it("ocupação com duas casas, arredondada (dono, 16/12/2026)", () => {
    expect(sharePercent(0.269)).toBe("26,90");
    expect(sharePercent(0.26248)).toBe("26,25");
    expect(sharePercent(0.99996)).toBe("100,00");
    expect(sharePercent(0.00004)).toBe("<0,01");
    expect(sharePercent(1)).toBe("100,00");
    expect(sharePercent(0.5, "en-US")).toBe("50.00");
  });

  it("99,996% conta como cheio; 97,996% como 98% (aviso, não trava)", () => {
    expect(roundShare(0.99996)).toBe(1);
    expect(roundShare(0.97996)).toBe(0.98);
  });
});

/*
 * Ocupação mínima dos containers (dono, 07/12/2026): abaixo de 98% a
 * solicitação não é criada; de 98% a 100%, aviso com "Enviar assim mesmo" e
 * onde ainda cabem itens.
 */
describe("occupancyCheck", () => {
  const item = (
    key: string,
    cbmPerCarton: number,
    pieces: number[],
    masterCartonQty = 1,
  ) => ({
    key,
    name: key.toUpperCase(),
    masterCartonQty,
    cbmPerCarton,
    pieces,
  });

  it("container cheio passa; abaixo de 98% trava, com o que ainda cabe", () => {
    // Container de 10 m³: A com 1 m³ por caixa. Programação 1: 10 caixas
    // (100%); programação 2: 15 caixas (container 1 com 100%, container 2
    // com 50%).
    const items = [item("a", 1, [10, 15]), item("b", 2, [0, 0])];
    const c = containerComposition(items, 2, 10);
    const check = occupancyCheck(c, items);
    expect(check.partial).toEqual([]);
    expect(check.blocked).toEqual([
      {
        round: 2,
        n: 2,
        share: 0.5,
        freeCbm: 5,
        // Só os produtos com quantidade entram na sugestão.
        fits: [{ key: "a", name: "A", cartons: 5 }],
      },
    ]);
  });

  it("de 98% a 100%: aviso, não trava", () => {
    // 49 caixas de 0,2 m³ = 9,8 m³ de 10 (98%).
    const items = [item("a", 0.2, [49]), item("b", 0.5, [1])];
    const c = containerComposition(items, 1, 10.3);
    // 9,8 + 0,5 = 10,3: cheio.
    expect(occupancyCheck(c, items)).toEqual({ blocked: [], partial: [] });
    const only = [item("a", 0.2, [49])];
    const check = occupancyCheck(containerComposition(only, 1, 10), only);
    expect(check.blocked).toEqual([]);
    expect(check.partial).toEqual([
      {
        round: 1,
        n: 1,
        share: expect.closeTo(0.98, 6),
        freeCbm: 0.2,
        fits: [{ key: "a", name: "A", cartons: 1 }],
      },
    ]);
  });

  it("logo abaixo de 98% trava; sem caixa que caiba, a lista vem vazia", () => {
    // 9,79 m³ de 10.
    const items = [item("a", 9.79, [1])];
    const check = occupancyCheck(containerComposition(items, 1, 10), items);
    expect(check.partial).toEqual([]);
    expect(check.blocked).toHaveLength(1);
    expect(check.blocked[0].fits).toEqual([]);
  });
});
