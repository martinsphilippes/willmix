import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { withTempStore } from "./setup";

// A carga dos pedidos está pausada no portal (dono, 15/12/2026); aqui se
// testa a carga em si.
process.env.SANKHYA_LOAD_ORDERS = "on";

/*
 * Rodada diária do Sankhya, os cadastros (02/12/2026; docs/SANKHYA.md,
 * "Rodada diária"): começa recarregando os cadastros pela fila do servidor,
 * não começa por cima de outra carga, o cadastro que falha fica de fora com
 * aviso e os outros seguem, e terminados os cadastros vêm os pedidos (cópia
 * das views e ensaio), no mesmo estado.
 */
withTempStore();

const done: Record<string, boolean> = {};
const resets: string[] = [];
const runs: { entity: string; brief: boolean }[] = [];
const failing = new Set<string>();
vi.mock("@/lib/integrations/sankhya-full-load", () => ({
  getFullLoadProgress: async (entity: string) => ({ done: !!done[entity] }),
  resetFullLoad: async (entity: string) => {
    done[entity] = false;
    resets.push(entity);
  },
  runFullLoad: async (
    _user: unknown,
    entity: string,
    _budgetMs: number,
    options: { brief?: boolean } = {},
  ) => {
    if (failing.has(entity)) throw new Error("ERP fora");
    runs.push({ entity, brief: !!options.brief });
    done[entity] = true;
    return { progress: { done: true }, lines: [] };
  },
}));

const { getStore } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const daily = await import("@/lib/services/sankhya-daily");
const q = await import("@/lib/integrations/sankhya-load-queue");
const { writeSetting } = await import("@/lib/integrations/sankhya-settings");
type User = import("@/lib/db").User;

let admin: User;
const projection = vi.fn<(...args: unknown[]) => Promise<Response>>(
  async () => new Response("{}", { status: 200 }),
);

beforeAll(async () => {
  const { users } = await seedDemo();
  admin = users.find((u) => u.email === "admin@wellmix.com")!;
  // A rodada só começa no banco de produção. O store já está aberto (modo
  // memória): daqui em diante só a checagem da rodada vê "supabase".
  process.env.DATA_MODE = "supabase";
  process.env.SUPABASE_URL = "https://banco.invalid";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "chave-de-teste";
  vi.stubGlobal("fetch", projection);
});

/** Zera a rodada e a fila; os cadastros voltam a "já carregados". */
beforeEach(async () => {
  failing.clear();
  resets.length = 0;
  runs.length = 0;
  projection.mockClear();
  for (const entity of q.SERVER_LOAD_ORDER) done[entity] = true;
  await writeSetting("sankhya.load.server", { active: false, queue: [] });
  const state = await daily.getSankhyaDaily();
  await writeSetting(daily.SANKHYA_DAILY_KEY, { ...state, phase: "idle" });
});

/** O agendador: uma rodada da fila por chamada, até ela parar. */
async function drainQueue() {
  for (let i = 0; i < 40; i++) {
    const tick = await q.runServerLoadTick({ settleMs: 0 });
    if (!tick.ran) return;
  }
  throw new Error("a fila não parou");
}

const alerts = async () =>
  (
    await getStore().list("notifications", { filter: { userId: admin.id } })
  ).map((n) => n.subject);

describe("rodada diária do Sankhya: cadastros e encadeamento", () => {
  it("começa recarregando os cadastros, na ordem da fila", async () => {
    expect(await daily.startSankhyaDaily()).toEqual({
      started: true,
      phase: "registry",
    });
    // Cada cadastro recomeça do início (lê o Sankhya inteiro de novo).
    expect(resets).toEqual(daily.DAILY_REGISTRY_ENTITIES);
    expect(daily.DAILY_REGISTRY_ENTITIES).toEqual([
      "paymentConditions",
      "stockLocations",
      "partners",
      "sellers",
      "customers",
      "products",
      "productSuppliers",
      "stockBalances",
      "productCartons",
    ]);
    const server = await q.getServerLoad();
    expect(server.active).toBe(true);
    expect(server.queue).toEqual(daily.DAILY_REGISTRY_ENTITIES);
    expect(server.auto).toBe(true);
    const state = await daily.getSankhyaDaily();
    expect(state).toMatchObject({ phase: "registry", userId: admin.id });
    expect(state.registry).toMatchObject({ finishedAt: null, failed: [] });
    // Com a fila rodando, o passo do dia espera.
    expect((await daily.tickSankhyaDaily()).phase).toBe("registry");
    expect(resets).toHaveLength(9);
  });

  it("não começa por cima de outra rodada nem de uma carga ligada à mão", async () => {
    expect((await daily.startSankhyaDaily()).started).toBe(true);
    expect(await daily.startSankhyaDaily()).toEqual({
      started: false,
      reason: "running",
    });
    // Sem rodada, mas com a fila ligada por uma pessoa.
    await writeSetting(daily.SANKHYA_DAILY_KEY, {
      ...(await daily.getSankhyaDaily()),
      phase: "idle",
    });
    await writeSetting("sankhya.load.server", { active: false, queue: [] });
    done.products = false;
    await q.startServerLoad(admin, ["products"]);
    resets.length = 0;
    expect(await daily.startSankhyaDaily()).toEqual({
      started: false,
      reason: "busy",
    });
    // Nada foi recomeçado nem tirado da fila da pessoa.
    expect(resets).toEqual([]);
    expect((await q.getServerLoad()).queue).toEqual(["products"]);
    // A carga dos pedidos rodando pela tela também segura.
    await q.stopServerLoad(admin);
    await writeSetting("sankhya.ordersLoad", {
      phase: "orders",
      lockUntil: new Date(Date.now() + 60_000).toISOString(),
    });
    expect(await daily.startSankhyaDaily()).toEqual({
      started: false,
      reason: "busy",
    });
    await writeSetting("sankhya.ordersLoad", { phase: "done" });
  });

  it("terminados os cadastros, encadeia com os pedidos: cópia e ensaio", async () => {
    await daily.startSankhyaDaily();
    await drainQueue();
    expect(runs.map((r) => r.entity)).toEqual(daily.DAILY_REGISTRY_ENTITIES);
    // Rodada automática: a auditoria guarda só o resumo de cada rodada.
    expect(runs.every((r) => r.brief)).toBe(true);

    let state = await daily.tickSankhyaDaily();
    expect(state.phase).toBe("copy");
    expect(state.registry?.failed).toEqual([]);
    expect(state.registry?.finishedAt).toBeTruthy();
    expect(state.lastRegistryAt).toBe(state.registry?.finishedAt);
    expect((await q.getServerLoad()).queue).toEqual(daily.DAILY_STAGE_ENTITIES);
    expect(resets.slice(9)).toEqual(daily.DAILY_STAGE_ENTITIES);

    await drainQueue();
    state = await daily.tickSankhyaDaily();
    expect(state.phase).toBe("projection");
    expect(projection).toHaveBeenCalledTimes(1);
    expect(String(projection.mock.calls[0][0])).toContain(
      "/rpc/sankhya_projection_start",
    );
    // Nenhum aviso: nada falhou.
    expect(await alerts()).toEqual([]);
  });

  it("pedidos do Sankhya pausados (dono, 15/12/2026): a rodada fecha nos cadastros", async () => {
    delete process.env.SANKHYA_LOAD_ORDERS;
    try {
      await daily.startSankhyaDaily();
      await drainQueue();
      const state = await daily.tickSankhyaDaily();
      expect(state.phase).toBe("done");
      expect(state.lastResult).toBeNull();
      expect(state.registry?.finishedAt).toBeTruthy();
      // Sem cópia das views de compra nem ensaio.
      expect((await q.getServerLoad()).active).toBe(false);
      expect(projection).not.toHaveBeenCalled();
    } finally {
      process.env.SANKHYA_LOAD_ORDERS = "on";
    }
  });

  it("cadastro que falha fica de fora, avisa os administradores e os outros seguem", async () => {
    const before = (await daily.getSankhyaDaily()).lastRegistryAt;
    expect(before).toBeTruthy();
    failing.add("products");
    await daily.startSankhyaDaily();
    await drainQueue();
    // A fila parou nos produtos, depois de cinco erros seguidos.
    let server = await q.getServerLoad();
    expect(server).toMatchObject({ active: false, failures: 5 });
    expect(server.queue[0]).toBe("products");

    let state = await daily.tickSankhyaDaily();
    expect(state.phase).toBe("registry");
    expect(state.registry?.failed).toEqual([
      { entity: "products", error: "ERP fora" },
    ]);
    // Os que vinham depois seguem sem ele.
    server = await q.getServerLoad();
    expect(server.active).toBe(true);
    expect(server.queue).toEqual([
      "productSuppliers",
      "stockBalances",
      "productCartons",
    ]);

    await drainQueue();
    state = await daily.tickSankhyaDaily();
    // Os pedidos vêm mesmo assim, com os produtos que o portal já tinha.
    expect(state.phase).toBe("copy");
    expect(state.registry?.failed.map((f) => f.entity)).toEqual(["products"]);
    // Não foi uma rodada com todos os cadastros.
    expect(state.lastRegistryAt).toBe(before);
    const subjects = await alerts();
    expect(subjects.filter((s) => s.includes("cadastros"))).toHaveLength(1);
    const [note] = await getStore().list("notifications", {
      filter: { userId: admin.id },
    });
    expect(note.body).toContain("Produtos");
    expect(note.body).toContain("ERP fora");
  });

  it("fila dos cadastros parada à mão: a rodada para e avisa", async () => {
    const sent = (await alerts()).length;
    await daily.startSankhyaDaily();
    await q.runServerLoadTick({ settleMs: 0 });
    await q.stopServerLoad(admin);
    const state = await daily.tickSankhyaDaily();
    expect(state).toMatchObject({ phase: "failed", failedAt: "registry" });
    expect(state.error).toContain("parada à mão");
    expect(await alerts()).toHaveLength(sent + 1);
    // Parada, não segue para os pedidos.
    expect((await daily.tickSankhyaDaily()).phase).toBe("failed");
    expect((await q.getServerLoad()).active).toBe(false);
    // Amanhã começa de novo.
    expect((await daily.startSankhyaDaily()).started).toBe(true);
  });

  it("cadastros que passam do tempo: o que falta fica para amanhã e os pedidos seguem", async () => {
    const now = Date.now();
    await daily.startSankhyaDaily(now - 5 * 3_600_000);
    // Dois cadastros andaram; a fila continua ligada nos outros.
    await q.runServerLoadTick({ settleMs: 0 });
    await q.runServerLoadTick({ settleMs: 0 });
    const state = await daily.tickSankhyaDaily(now);
    expect(state.phase).toBe("copy");
    expect(state.registry?.failed).toHaveLength(7);
    expect(
      state.registry?.failed.every((f) => f.error === "tempo esgotado"),
    ).toBe(true);
    // A fila ficou só com a cópia dos pedidos.
    expect((await q.getServerLoad()).queue).toEqual(daily.DAILY_STAGE_ENTITIES);
  });

  it("só os pedidos (rota antiga): pula os cadastros", async () => {
    expect(
      await daily.startSankhyaDaily(Date.now(), { registry: false }),
    ).toEqual({ started: true, phase: "copy" });
    expect(resets).toEqual(daily.DAILY_STAGE_ENTITIES);
    const state = await daily.getSankhyaDaily();
    expect(state.phase).toBe("copy");
    expect(state.registry).toBeNull();
  });
});
