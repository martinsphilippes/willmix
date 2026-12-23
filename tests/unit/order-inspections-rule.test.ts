import { describe, expect, it } from "vitest";
import {
  INSPECTION_MILESTONES,
  orderHasMilestone,
  orderHasStep,
} from "@/lib/milestone-release";
import { MILESTONE_KEYS } from "@/lib/milestones";
import { childKindLabel, orderCode, orderKindLabel } from "@/lib/order-kind";
import { translator } from "@/i18n";

/* As inspeções do pedido, N×1 (dono, 23/12/2026; docs/FREIGHT_BOOKING.md). */
describe("de quem é cada passo", () => {
  const before = MILESTONE_KEYS.filter(
    (k) => !INSPECTION_MILESTONES.includes(k),
  );
  it("a inspeção vai só do Booking ao recebimento", () => {
    const inspection = { splitOfOrderId: "p", inspectionPart: 1 };
    expect(before.some((k) => orderHasMilestone(inspection, k))).toBe(false);
    expect(
      INSPECTION_MILESTONES.every((k) => orderHasMilestone(inspection, k)),
    ).toBe(true);
    expect(orderHasStep(inspection, "production/inspection")).toBe(false);
  });
  it("o pedido só deixa o Booking depois de tudo inspecionado", () => {
    expect(MILESTONE_KEYS.every((k) => orderHasMilestone({}, k))).toBe(true);
    const done = { splitDoneAt: "2026-12-23T00:00:00.000Z" };
    expect(MILESTONE_KEYS.filter((k) => orderHasMilestone(done, k))).toEqual(
      before,
    );
  });
});

describe("o nome da inspeção", () => {
  const t = translator("pt");
  it("sem programação é só Inspeção N; na Entrega, os dois", () => {
    expect(orderKindLabel(t, { inspectionPart: 2 })).toBe("Inspeção 2");
    expect(childKindLabel(t, { roundIndex: 1, inspectionPart: 2 })).toMatch(
      /1.*inspeção 2/,
    );
    expect(orderCode({ number: 10000024, inspectionPart: 1 })).toBe(
      "10000024-1",
    );
    expect(orderCode({ number: 10000024 })).toBe("10000024");
  });
});
