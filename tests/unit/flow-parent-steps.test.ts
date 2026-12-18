import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

/*
 * Master control e amostra emergencial fora da Pré-produção (dono,
 * 18/12/2026; docs/FLOW_MENU.md, "Master control nos passos da Produção").
 */
describe("Pré-produção: só o pedido que vai para a fábrica", () => {
  it("não vale para o Master control nem para a amostra emergencial", async () => {
    const { preProductionApplies, productionFlowEntries } =
      await import("@/lib/services/flow-contribution");
    const paid = { submittedAt: "2026-12-18T10:00:00.000Z", updatedAt: null };
    const base = { number: 1, status: "INSPECTION" };
    const stepsOf = (order: Record<string, unknown>) =>
      productionFlowEntries({
        order: { ...base, ...order } as never,
        track: null,
        downPayment: paid as never,
        milestones: [],
      }).map((e) => e.step);
    expect(stepsOf({})).toEqual(["production/pre-production"]);
    expect(stepsOf({ sampleOrder: true })).toEqual([
      "production/pre-production",
    ]);
    expect(stepsOf({ purchaseRounds: [{ index: 1 }] })).toEqual([]);
    expect(stepsOf({ sampleOrder: true, sampleUrgent: true })).toEqual([]);
    expect(preProductionApplies({ purchaseRounds: null })).toBe(true);
  });
});
