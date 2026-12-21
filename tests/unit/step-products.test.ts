import { describe, expect, it } from "vitest";
import {
  laneProgress,
  laneRequirements,
  laneState,
  productNow,
  stepProductLanes,
  summarizeNow,
} from "@/lib/step-products";

describe("pedido, depois produto", () => {
  it("lista os itens por produto só nos passos com raias", () => {
    expect(stepProductLanes("order/art")).toEqual([
      "art",
      "art_final",
      "art_downloaded",
    ]);
    expect(stepProductLanes("order/certification")).toEqual([
      "cert_memorial_item",
      "certificate",
    ]);
    expect(stepProductLanes("order/orders")).toBeNull();
  });

  it("agrupa os itens do pedido por produto e conta o andamento", () => {
    const reqs = [
      { key: "art__i1", status: "done" },
      { key: "art_final__i1", status: "pending" },
      { key: "art__i2", status: "pending" },
      { key: "art_approval", status: "pending" },
    ];
    const byItem = laneRequirements("order/art", reqs);
    expect([...byItem.keys()]).toEqual(["i1", "i2"]);
    expect(byItem.get("i1")?.get("art_final")?.status).toBe("pending");
    expect(laneProgress("order/art", reqs)).toEqual([
      { lane: "art", done: 1, total: 2 },
      { lane: "art_final", done: 0, total: 1 },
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

describe("quem espera o quê de quem", () => {
  const req = (
    key: string,
    status: "done" | "pending" | "rejected",
    role: string,
  ) =>
    ({ key, status, role }) as {
      key: string;
      status: "done" | "pending" | "rejected";
      role: never;
    };
  const lanes = ["art", "art_review", "art_final"] as const;

  it("sem o material do fornecedor, a arte espera o fornecedor", () => {
    const all = [
      req("die_cut__i1", "pending", "supplier"),
      req("hd_photo__i1", "done", "supplier"),
      req("art__i1", "pending", "agency"),
      req("art_review__i1", "pending", "operator"),
    ];
    const row = laneRequirements("order/art", all).get("i1")!;
    expect(productNow(lanes, row, all, { viewer: "wellmix" })).toEqual({
      state: "waiting",
      party: "supplier",
      action: "die_cut",
      returned: false,
      stage: 0,
    });
  });

  it("só com o die cut, a arte ainda espera a foto em alta do fornecedor (dono, 17/12/2026)", () => {
    const all = [
      req("die_cut__i1", "done", "supplier"),
      req("hd_photo__i1", "pending", "supplier"),
      req("art__i1", "pending", "operator"),
      req("art_review__i1", "pending", "operator"),
    ];
    const row = laneRequirements("order/art", all).get("i1")!;
    expect(
      productNow(lanes, row, all, { viewer: "wellmix", briefWritten: false }),
    ).toEqual({
      state: "waiting",
      party: "supplier",
      action: "hd_photo",
      returned: false,
      stage: 0,
    });
  });

  it("com o material, a vez é da agência; com a arte, o produto conclui (sem a validação da Wellmix, dono, 17/12/2026)", () => {
    const all = [
      req("die_cut__i1", "done", "supplier"),
      req("hd_photo__i1", "done", "supplier"),
      req("art__i1", "pending", "agency"),
      req("art_review__i1", "pending", "operator"),
    ];
    const row = laneRequirements("order/art", all).get("i1")!;
    expect(productNow(lanes, row, all, { viewer: "wellmix" }).state).toBe(
      "with",
    );
    all[2] = req("art__i1", "done", "agency");
    const row2 = laneRequirements("order/art", all).get("i1")!;
    expect(productNow(lanes, row2, all, { viewer: "wellmix" })).toMatchObject({
      state: "done",
      action: null,
    });
  });

  it("a arte é da agência, também no bolsão; gravada como da Wellmix, é do Designer da Wellmix que travou (D6b, 21/12/2026)", () => {
    const all = [
      req("die_cut__i1", "done", "supplier"),
      req("hd_photo__i1", "done", "supplier"),
      req("art__i1", "pending", "agency"),
      req("art_review__i1", "pending", "operator"),
    ];
    const row = laneRequirements("order/art", all).get("i1")!;
    expect(
      productNow(lanes, row, all, { viewer: "wellmix", briefWritten: true }),
    ).toEqual({
      state: "with",
      party: "agency",
      action: "art",
      returned: false,
      stage: 2,
    });
    // O Designer da Wellmix travou o pedido: a arte vai gravada como da
    // Wellmix e o "Com quem está" diz Designer Wellmix.
    all[2] = req("art__i1", "pending", "operator");
    const row2 = laneRequirements("order/art", all).get("i1")!;
    expect(
      productNow(lanes, row2, all, { viewer: "wellmix", briefWritten: true }),
    ).toMatchObject({ state: "with", party: "designer", action: "art" });
  });

  it("com o material e sem o briefing, o produto espera o briefing da Wellmix", () => {
    const all = [
      req("die_cut__i1", "done", "supplier"),
      req("hd_photo__i1", "done", "supplier"),
      req("art__i1", "pending", "agency"),
      req("art_review__i1", "pending", "operator"),
    ];
    const row = laneRequirements("order/art", all).get("i1")!;
    expect(
      productNow(lanes, row, all, { viewer: "wellmix", briefWritten: false }),
    ).toEqual({
      state: "todo",
      party: "wellmix",
      action: "brief",
      returned: false,
      stage: 1,
    });
    expect(
      productNow(lanes, row, all, { viewer: "agency", briefWritten: false })
        .state,
    ).toBe("with");
    // A arte já enviada não volta para o briefing.
    all[2] = req("art__i1", "done", "agency");
    const row2 = laneRequirements("order/art", all).get("i1")!;
    expect(
      productNow(lanes, row2, all, { viewer: "wellmix", briefWritten: false })
        .action,
    ).toBeNull();
  });

  it("resume por pedido: primeiro o produto mais atrasado; na mesma parte, a vez de quem vê", () => {
    const out = summarizeNow([
      {
        state: "with",
        party: "agency",
        action: "art",
        returned: false,
        stage: 2,
      },
      {
        state: "todo",
        party: "wellmix",
        action: "art_review",
        returned: false,
        stage: 3,
      },
      {
        state: "todo",
        party: "wellmix",
        action: "art_review",
        returned: false,
        stage: 3,
      },
      {
        state: "waiting",
        party: "supplier",
        action: "hd_photo",
        returned: false,
        stage: 0,
      },
      {
        state: "todo",
        party: "wellmix",
        action: "brief",
        returned: false,
        stage: 1,
      },
      {
        state: "done",
        party: null,
        action: null,
        returned: false,
        stage: 5,
      },
    ]);
    expect(out).toEqual([
      {
        state: "waiting",
        party: "supplier",
        action: "hd_photo",
        count: 1,
        stage: 0,
      },
      { state: "todo", party: "wellmix", action: "brief", count: 1, stage: 1 },
      { state: "with", party: "agency", action: "art", count: 1, stage: 2 },
      {
        state: "todo",
        party: "wellmix",
        action: "art_review",
        count: 2,
        stage: 3,
      },
    ]);
  });
});
