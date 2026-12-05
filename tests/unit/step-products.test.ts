import { describe, expect, it } from "vitest";
import {
  laneProgress,
  laneRequirements,
  laneState,
  stepProductLanes,
} from "@/lib/step-products";

describe("pedido, depois produto", () => {
  it("lista os itens por produto só nos passos com raias", () => {
    expect(stepProductLanes("order/art")).toEqual([
      "art",
      "art_review",
      "art_final",
    ]);
    expect(stepProductLanes("order/certification")).toEqual(["certificate"]);
    expect(stepProductLanes("order/orders")).toBeNull();
  });

  it("agrupa os itens do pedido por produto e conta o andamento", () => {
    const reqs = [
      { key: "art__i1", status: "done" },
      { key: "art_review__i1", status: "pending" },
      { key: "art__i2", status: "pending" },
      { key: "art_approval", status: "pending" },
    ];
    const byItem = laneRequirements("order/art", reqs);
    expect([...byItem.keys()]).toEqual(["i1", "i2"]);
    expect(byItem.get("i1")?.get("art_review")?.status).toBe("pending");
    expect(laneProgress("order/art", reqs)).toEqual([
      { lane: "art", done: 1, total: 2 },
      { lane: "art_review", done: 0, total: 1 },
    ]);
  });

  it("dá a situação de cada item para quem vê", () => {
    expect(laneState(null, { mine: false, waiting: false })).toBe("none");
    expect(laneState({ status: "done" }, { mine: true, waiting: true })).toBe(
      "done",
    );
    expect(
      laneState({ status: "pending" }, { mine: true, waiting: true }),
    ).toBe("waiting");
    expect(
      laneState({ status: "rejected" }, { mine: true, waiting: false }),
    ).toBe("todo");
    expect(
      laneState({ status: "rejected" }, { mine: false, waiting: false }),
    ).toBe("rejected");
    expect(
      laneState({ status: "pending" }, { mine: false, waiting: false }),
    ).toBe("pending");
  });
});
