import { describe, expect, it } from "vitest";
import type { Requirement } from "@/lib/db/schema";
import { pendingBefore, sequenceOrder } from "@/lib/step-sequence";

describe("ações do passo na ordem do Mapa", () => {
  it("o embarque confirmado espera o BL", () => {
    const reqs = [
      { key: "ship_date", status: "pending" as Requirement["status"] },
      { key: "bl", status: "pending" as Requirement["status"] },
      { key: "shipped", status: "pending" as Requirement["status"] },
    ];
    expect(pendingBefore("shipped", reqs)).toEqual(["bl"]);
    expect(pendingBefore("ship_date", reqs)).toEqual([]);
    expect(
      pendingBefore("shipped", [
        { key: "bl", status: "done" as Requirement["status"] },
        { key: "shipped", status: "pending" as Requirement["status"] },
      ]),
    ).toEqual([]);
  });

  it("anterior que o pedido não tem não segura", () => {
    expect(
      pendingBefore("shipped", [
        { key: "shipped", status: "pending" as Requirement["status"] },
      ]),
    ).toEqual([]);
  });

  it("ordena pela dependência", () => {
    const keys = sequenceOrder([
      { key: "actual_costs" },
      { key: "release" },
      { key: "process_number" },
      { key: "customs_docs" },
    ]).map((r) => r.key);
    expect(keys).toEqual([
      "process_number",
      "customs_docs",
      "release",
      "actual_costs",
    ]);
  });
});
