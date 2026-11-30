import { beforeAll, describe, expect, it } from "vitest";
import { withTempStore } from "./setup";

/*
 * Carga diária dos pedidos do Sankhya (dono, 30/11/2026;
 * docs/SANKHYA_INTEGRACAO.md, seção 9.6): copiar as views, refazer o ensaio
 * e carregar os pedidos, uma fase depois da outra, parando na que falhar.
 */
withTempStore();

const { getStore } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const daily = await import("@/lib/services/sankhya-orders-daily");
const { writeSetting } = await import("@/lib/integrations/sankhya-settings");
type User = import("@/lib/db").User;

let admin: User;

beforeAll(async () => {
  const { users } = await seedDemo();
  admin = users.find((u) => u.email === "admin@wellmix.com")!;
});

const set = (
  patch: Partial<
    import("@/lib/services/sankhya-orders-daily").OrdersDailyState
  >,
) =>
  writeSetting(daily.ORDERS_DAILY_KEY, {
    phase: "idle",
    startedAt: new Date().toISOString(),
    phaseAt: new Date().toISOString(),
    finishedAt: null,
    error: null,
    userId: admin.id,
    lastSuccessAt: null,
    ...patch,
  });

describe("carga diária dos pedidos do Sankhya", () => {
  it("fora do banco de produção não começa; sem rodada, o passo não faz nada", async () => {
    expect(await daily.startOrdersDaily()).toEqual({
      started: false,
      reason: "mode",
    });
    expect((await daily.tickOrdersDaily()).phase).toBe("idle");
  });

  it("cópia que parou pela metade: a rodada para ali e avisa o administrador", async () => {
    await set({ phase: "copy" });
    const state = await daily.tickOrdersDaily();
    expect(state).toMatchObject({ phase: "failed", failedAt: "copy" });
    expect(state.error).toBeTruthy();
    const notes = await getStore().list("notifications", {
      filter: { userId: admin.id },
    });
    expect(
      notes.some((n) => n.subject.includes("carga diária dos pedidos")),
    ).toBe(true);
    // Parada, não anda mais sozinha.
    expect((await daily.tickOrdersDaily()).phase).toBe("failed");
  });

  it("ensaio que não termina no banco: para depois do limite", async () => {
    const old = new Date(Date.now() - 45 * 60_000).toISOString();
    await set({ phase: "projection", phaseAt: old, startedAt: old });
    expect(await daily.tickOrdersDaily()).toMatchObject({
      phase: "failed",
      failedAt: "projection",
    });
    // Dentro do limite, espera.
    await set({ phase: "projection" });
    expect((await daily.tickOrdersDaily()).phase).toBe("projection");
  });

  it("carga: anda em passos até o fim e guarda o resultado", async () => {
    await set({ phase: "load" });
    let state = await daily.tickOrdersDaily();
    for (let i = 0; i < 6 && state.phase === "load"; i++)
      state = await daily.tickOrdersDaily();
    expect(state.phase).toBe("done");
    expect(state.lastSuccessAt).toBeTruthy();
    expect(state.lastResult).toEqual({ created: 0, updated: 0, containers: 0 });
  });

  it("rodada que passou do tempo: para", async () => {
    const old = new Date(Date.now() - 9 * 3_600_000).toISOString();
    await set({ phase: "load", startedAt: old });
    expect((await daily.tickOrdersDaily()).phase).toBe("failed");
  });
});
