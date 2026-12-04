import { beforeAll, describe, expect, it, vi } from "vitest";
import { withTempStore } from "./setup";

/*
 * Rodada diária do Sankhya, as fases dos pedidos (dono, 30/11/2026;
 * docs/SANKHYA_INTEGRACAO.md, seção 9.6): copiar as views, refazer o ensaio
 * e carregar os pedidos, uma fase depois da outra, parando na que falhar.
 * A fase dos cadastros e o encadeamento estão em
 * sankhya-daily-registry.test.ts.
 */
withTempStore();

const { getStore } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const daily = await import("@/lib/services/sankhya-daily");
const { writeSetting } = await import("@/lib/integrations/sankhya-settings");
type User = import("@/lib/db").User;

let admin: User;

beforeAll(async () => {
  const { users } = await seedDemo();
  admin = users.find((u) => u.email === "admin@wellmix.com")!;
});

const set = (
  patch: Partial<import("@/lib/services/sankhya-daily").SankhyaDailyState>,
) =>
  writeSetting(daily.SANKHYA_DAILY_KEY, {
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
    expect(await daily.startSankhyaDaily()).toEqual({
      started: false,
      reason: "mode",
    });
    expect((await daily.tickSankhyaDaily()).phase).toBe("idle");
  });

  it("cópia que parou pela metade: a rodada para ali e avisa o administrador", async () => {
    await set({ phase: "copy" });
    const state = await daily.tickSankhyaDaily();
    expect(state).toMatchObject({ phase: "failed", failedAt: "copy" });
    expect(state.error).toBeTruthy();
    const notes = await getStore().list("notifications", {
      filter: { userId: admin.id },
    });
    expect(
      notes.some((n) => n.subject.includes("carga diária dos pedidos")),
    ).toBe(true);
    // Parada, não anda mais sozinha.
    expect((await daily.tickSankhyaDaily()).phase).toBe("failed");
  });

  it("ensaio que não termina no banco: para depois do limite", async () => {
    const old = new Date(Date.now() - 45 * 60_000).toISOString();
    await set({ phase: "projection", phaseAt: old, startedAt: old });
    expect(await daily.tickSankhyaDaily()).toMatchObject({
      phase: "failed",
      failedAt: "projection",
    });
    // Dentro do limite, espera.
    await set({ phase: "projection" });
    expect((await daily.tickSankhyaDaily()).phase).toBe("projection");
  });

  it("carga: anda em passos até o fim e guarda o resultado", async () => {
    await set({ phase: "load" });
    let state = await daily.tickSankhyaDaily();
    for (let i = 0; i < 6 && state.phase === "load"; i++)
      state = await daily.tickSankhyaDaily();
    expect(state.phase).toBe("done");
    expect(state.lastSuccessAt).toBeTruthy();
    expect(state.lastResult).toEqual({ created: 0, updated: 0, containers: 0 });
  });

  it("queda de conexão na carga: tenta de novo no próximo passo, sem parar a rodada", async () => {
    await set({ phase: "load" });
    const store = getStore();
    const list = store.list.bind(store);
    let cuts = 2;
    const spy = vi.spyOn(store, "list").mockImplementation(((
      table: string,
      query?: { filter?: { key?: string } },
    ) => {
      if (
        table === "settings" &&
        query?.filter?.key === "sankhya.ordersLoad" &&
        cuts > 0
      ) {
        cuts--;
        return Promise.reject(new TypeError("fetch failed"));
      }
      return list(table as never, query as never);
    }) as typeof store.list);
    try {
      let state = await daily.tickSankhyaDaily();
      expect(state).toMatchObject({
        phase: "load",
        retries: 1,
        error: "fetch failed",
      });
      state = await daily.tickSankhyaDaily();
      expect(state).toMatchObject({ phase: "load", retries: 2 });
      // A conexão voltou: o passo anda e a contagem zera.
      state = await daily.tickSankhyaDaily();
      expect(state).toMatchObject({ retries: 0, error: null });
      for (let i = 0; i < 6 && state.phase === "load"; i++)
        state = await daily.tickSankhyaDaily();
      expect(state.phase).toBe("done");
    } finally {
      spy.mockRestore();
    }
  });

  it("queda de conexão que se repete além do limite: para e avisa", async () => {
    await set({ phase: "load", retries: daily.DAILY_RETRY_LIMIT });
    const store = getStore();
    const list = store.list.bind(store);
    const spy = vi
      .spyOn(store, "list")
      .mockImplementation(((
        table: string,
        query?: { filter?: { key?: string } },
      ) =>
        table === "settings" && query?.filter?.key === "sankhya.ordersLoad"
          ? Promise.reject(new TypeError("fetch failed"))
          : list(table as never, query as never)) as typeof store.list);
    try {
      expect(await daily.tickSankhyaDaily()).toMatchObject({
        phase: "failed",
        failedAt: "load",
      });
    } finally {
      spy.mockRestore();
    }
  });

  it("só a queda de conexão conta como passageira", () => {
    expect(daily.transientDailyError(new TypeError("fetch failed"))).toBe(true);
    expect(daily.transientDailyError(new TypeError("terminated"))).toBe(true);
    expect(
      daily.transientDailyError(
        Object.assign(new Error("x"), { name: "TimeoutError" }),
      ),
    ).toBe(true);
    expect(
      daily.transientDailyError(new Error("sem administrador ativo")),
    ).toBe(false);
  });

  it("rodada que passou do tempo: para", async () => {
    const old = new Date(Date.now() - 11 * 3_600_000).toISOString();
    await set({ phase: "load", startedAt: old });
    expect((await daily.tickSankhyaDaily()).phase).toBe("failed");
  });
});
