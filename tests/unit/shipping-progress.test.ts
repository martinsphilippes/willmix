import { describe, expect, it } from "vitest";
import {
  shippingPending,
  splitProgress,
  type ShippingFacts,
} from "@/lib/shipping-progress";

/*
 * O pedido só está concluído no passo com os dados e as caixas aprovados, e o
 * desmembrado em inspeções fica parcialmente concluído (dono, 22/12/2026).
 */
const facts = (over: Partial<ShippingFacts> = {}): ShippingFacts => ({
  kind: "sample",
  status: "draft",
  closed: false,
  data: { done: 3, total: 3 },
  pieces: { ordered: 15, boxed: 15, ready: 0 },
  ...over,
});
const actions = (over: Partial<ShippingFacts>) =>
  shippingPending(facts(over)).map((p) => `${p.party}:${p.action}`);

describe("o que falta do pedido além dos produtos", () => {
  it("amostras: dados, caixas, envio e validação", () => {
    expect(
      actions({
        data: { done: 1, total: 3 },
        pieces: { ordered: 15, boxed: 3, ready: 12 },
      }),
    ).toEqual(["supplier:data", "supplier:boxes"]);
    // Falta peça, mas nenhum produto aprovado: a vez é da aprovação.
    expect(actions({ pieces: { ordered: 15, boxed: 0, ready: 0 } })).toEqual(
      [],
    );
    expect(actions({})).toEqual(["supplier:send"]);
    expect(actions({ status: "submitted" })).toEqual(["wellmix:validate"]);
    expect(actions({ status: "rejected" })).toEqual(["supplier:fix"]);
    expect(actions({ status: "approved" })).toEqual([]);
    expect(actions({ closed: true, status: "draft" })).toEqual([]);
  });

  it("pedido de compra: os dados do pedido e a validação", () => {
    expect(actions({ kind: "purchase" })).toEqual(["supplier:data"]);
    expect(actions({ kind: "purchase", status: "submitted" })).toEqual([
      "wellmix:validate",
    ]);
  });

  it("pedido desmembrado: parcial até nada mais faltar", () => {
    const base = { pieces: 600, total: 1000, splitDoneAt: null };
    expect(splitProgress({ ...base, parts: 0 })).toBeNull();
    expect(splitProgress({ ...base, parts: 1 })).toEqual({
      state: "partial",
      parts: 1,
      pieces: 600,
      total: 1000,
    });
    expect(
      splitProgress({ parts: 2, pieces: 1000, total: 1000, splitDoneAt: "x" })
        ?.state,
    ).toBe("done");
  });
});
