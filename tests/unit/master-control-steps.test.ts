import { describe, expect, it, vi } from "vitest";
import { PARENT_OWN_MILESTONES, orderHasStep } from "@/lib/milestone-release";
import { currentMilestone, type MilestoneKey } from "@/lib/milestones";

vi.mock("server-only", () => ({}));

/*
 * O Master control só reúne as entregas (dono, 23/12/2026): com tudo dele
 * pronto, ele não vai à produção, à inspeção nem ao booking; vai a Entrega.
 */
const req = (key: string, step: string, milestoneKey: string, done: boolean) =>
  ({
    key,
    step,
    milestoneKey,
    required: true,
    status: done ? "done" : "pending",
  }) as never;
const requirements = [
  req("ncm_validated", "order/orders", "new-order", true),
  req("die_cut", "order/art-material", "art-material", true),
  req("art", "order/art", "art", true),
  req("down_payment", "finance/finance", "down-payment", true),
  req("inspection_sheet_sent", "production/inspection", "inspection", false),
  req(
    "inspection_sheet_approved",
    "production/inspection",
    "inspection",
    false,
  ),
  req("shipped", "production/shipment", "shipment", false),
  req("receipt_confirmed", "delivery/delivery", "delivery", false),
];
const base = {
  id: "p",
  status: "PREPARATION",
  flow: "supplier_request",
  held: null,
  closedAt: null,
};
const viewsOf = async (order: object, track: object | null = null) => {
  const { milestoneViews } = await import("@/lib/services/milestones");
  return milestoneViews({
    order: { ...base, ...order } as never,
    requirements,
    importSteps: [],
    track: track as never,
    receiving: null,
    lpco: false,
    roundsContractSigned: true,
  });
};

describe("Master control fora dos passos das entregas", () => {
  it("com os marcos dele prontos, para neles: nada de inspeção em diante", async () => {
    const views = await viewsOf({ purchaseRounds: [{ index: 1 }] });
    for (const v of views)
      if (!PARENT_OWN_MILESTONES.includes(v.key))
        expect(v.state, v.key).toBe("na");
    expect(currentMilestone(views, "PREPARATION")).toBe("art");
  });

  it("a entrega com o mesmo andamento chega à inspeção", async () => {
    const views = await viewsOf(
      { parentOrderId: "x", roundIndex: 1, purchaseRounds: null },
      { etd: "2027-01-18", startAckAt: "2026-12-23T00:00:00.000Z" },
    );
    expect(views.find((v) => v.key === "inspection")!.state).toBe("active");
  });

  it("a linha aberta da Inspeção do Master control sai; a feita e a da entrega ficam", async () => {
    const { planMilestoneRows } =
      await import("@/lib/services/order-milestones");
    const row = (key: string, status: string) =>
      ({ id: key, orderId: "p", key, status }) as never;
    const run = (purchaseRounds: unknown) =>
      planMilestoneRows({
        order: { ...base, purchaseRounds } as never,
        views: (
          ["art", "pre-production", "inspection", "delivery"] as MilestoneKey[]
        ).map((key) => ({
          key,
          state: key === "art" ? "done" : "na",
        })),
        existing: [row("pre-production", "done"), row("inspection", "active")],
        blocked: new Map(),
        dueDays: {} as never,
        now: "2026-12-23T00:00:00.000Z",
      });
    expect(run([{ index: 1 }]).removed).toEqual(["inspection"]);
    expect(run([{ index: 1 }]).milestoneKey).toBe("art");
    expect(run(null).removed).toEqual([]);
  });

  it("os passos do sinal em diante são das entregas", () => {
    const master = { purchaseRounds: [{ index: 1 }] } as never;
    for (const s of ["order/orders", "order/art", "order/contract"])
      expect(orderHasStep(master, s), s).toBe(true);
    for (const s of [
      "production/pre-production",
      "production/inspection",
      "production/booking",
    ]) {
      expect(orderHasStep(master, s), s).toBe(false);
      expect(orderHasStep({ purchaseRounds: null }, s), s).toBe(true);
    }
  });
});
