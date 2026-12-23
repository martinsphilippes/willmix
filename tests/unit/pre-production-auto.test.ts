import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

/*
 * Pré-produção automática do pedido de compra (dono, 18/12/2026;
 * docs/PRODUCTION.md, seção de mesmo nome): regras puras.
 */
describe("Pré-produção automática: datas", () => {
  it("ETD = início + maior prazo da Embalagem; inspeção = início + 7", async () => {
    const {
      addDaysIso,
      autoEtdOf,
      autoPreProduction,
      inspectionDueOf,
      leadTimeDaysOf,
    } = await import("@/lib/pre-production");
    const reqs = [
      { key: "lead_time_confirmed__a", status: "done", value: "30" },
      { key: "lead_time_confirmed__b", status: "done", value: "45" },
      { key: "lead_time_confirmed__c", status: "pending", value: "90" },
      { key: "die_cut__a", status: "done", value: "99" },
    ] as never;
    expect(leadTimeDaysOf(reqs)).toBe(45);
    expect(leadTimeDaysOf([])).toBeNull();
    // Sinal pago em 18/12: início em 19/12.
    const start = addDaysIso("2026-12-18T00:00:00.000Z", 1);
    expect(start.slice(0, 10)).toBe("2026-12-19");
    expect(autoEtdOf(start, 45)!.slice(0, 10)).toBe("2027-02-02");
    expect(autoEtdOf(start, null)).toBeNull();
    expect(inspectionDueOf(start)!.slice(0, 10)).toBe("2026-12-26");
    // Só o pedido de compra que vai para a fábrica.
    const base = { flow: "supplier_request", purchaseRounds: null };
    expect(autoPreProduction(base as never)).toBe(true);
    expect(autoPreProduction({ ...base, sampleUrgent: true } as never)).toBe(
      false,
    );
    expect(autoPreProduction({ ...base, purchaseRounds: [{}] } as never)).toBe(
      false,
    );
    expect(autoPreProduction({ flow: "request" } as never)).toBe(false);
  });

  it("a aprovação do Planner pendente sai; a feita fica", async () => {
    const { isRetiredPreProductionApproval, isRetiredInspectionItem } =
      await import("@/lib/purchase-lanes");
    const pending = { key: "approval_pre_production", status: "pending" };
    expect(isRetiredPreProductionApproval(pending)).toBe(true);
    expect(isRetiredInspectionItem(pending)).toBe(true);
    expect(isRetiredPreProductionApproval({ ...pending, status: "done" })).toBe(
      false,
    );
  });

  it("o passo espera a ciência do Supplier; a Produção vem depois da Inspeção", async () => {
    const { productionFlowEntries } =
      await import("@/lib/services/flow-contribution");
    const order = { number: 7, status: "INSPECTION", flow: "supplier_request" };
    const paid = { submittedAt: "2026-12-18T10:00:00.000Z", updatedAt: null };
    const track = {
      etd: "2027-02-02T00:00:00.000Z",
      productionStartAt: "2026-12-19T00:00:00.000Z",
      followups: [],
    };
    const stepsOf = (
      t: Record<string, unknown>,
      milestones: { key: string; status: string }[],
    ) =>
      productionFlowEntries({
        order: order as never,
        track: t as never,
        downPayment: paid as never,
        milestones: milestones as never,
      }).map((e) => e.step);
    expect(
      stepsOf(track, [{ key: "pre-production", status: "active" }]),
    ).toEqual(["production/pre-production"]);
    const acked = { ...track, startAckAt: "2026-12-20T09:00:00.000Z" };
    expect(stepsOf(acked, [{ key: "inspection", status: "active" }])).toEqual(
      [],
    );
    // Inspecionado, vai à Produção junto com o Booking (dono, 23/12/2026).
    expect(
      stepsOf(acked, [
        { key: "inspection", status: "done" },
        { key: "production", status: "active" },
        { key: "booking", status: "active" },
      ]),
    ).toEqual(["production/production"]);
  });
});
