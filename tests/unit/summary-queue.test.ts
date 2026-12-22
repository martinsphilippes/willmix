import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/*
 * A fila que regrava os marcos e os resumos depois de cada gravação
 * (src/lib/db/summary-dirty.ts) se recupera sozinha: uma marca presa ou um
 * recálculo parado não seguram os pedidos seguintes.
 */

const jobs: Array<() => unknown> = [];
vi.mock("next/server", () => ({
  after: (job: () => unknown) => void jobs.push(job),
}));

const applied: string[][] = [];
let hang = false;
vi.mock("@/lib/services/order-summary", () => ({
  applySummaryChanges: async (changes: { orders: string[] }) => {
    applied.push(changes.orders);
    if (hang) await new Promise(() => {});
  },
}));

describe("fila dos marcos e resumos", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.useFakeTimers();
    jobs.length = 0;
    applied.length = 0;
    hang = false;
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("agenda uma vez por leva e de novo quando a marca fica presa", async () => {
    const { noteWrite } = await import("@/lib/db/summary-dirty");
    noteWrite("orders", "a", {});
    noteWrite("orders", "b", {});
    expect(jobs).toHaveLength(1);
    // O trabalho agendado nunca rodou: a gravação seguinte agenda outro.
    vi.advanceTimersByTime(11_000);
    noteWrite("orders", "c", {});
    expect(jobs).toHaveLength(2);
    await jobs[1]();
    expect(applied).toEqual([["a", "b", "c"]]);
  });

  it("um recálculo parado não segura os seguintes", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const { flushSummaryChanges, noteWrite } =
      await import("@/lib/db/summary-dirty");
    hang = true;
    noteWrite("orders", "a", {});
    const first = flushSummaryChanges();
    await vi.advanceTimersByTimeAsync(61_000);
    await first;
    expect(error).toHaveBeenCalledOnce();
    hang = false;
    noteWrite("orders", "b", {});
    await flushSummaryChanges();
    expect(applied).toEqual([["a"], ["b"]]);
  });
});
