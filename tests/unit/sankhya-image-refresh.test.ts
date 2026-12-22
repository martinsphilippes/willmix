import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { withTempStore } from "./setup";

/*
 * Passada diária das fotos do Sankhya (`scheduleImageRefresh`, chamada pelo
 * job diário): recomeça a passada terminada há mais de 20 h e, desde
 * 02/12/2026, também a que parou no meio e não anda há mais de 6 h (a de
 * 21/11/2026 ficou parada 11 dias: a passada pela metade nunca voltava).
 */
withTempStore();

const { seedDemo } = await import("@/lib/seed");
const images = await import("@/lib/integrations/sankhya-images");
const q = await import("@/lib/integrations/sankhya-load-queue");
const { getFullLoadProgress } =
  await import("@/lib/integrations/sankhya-full-load");
const { writeSetting } = await import("@/lib/integrations/sankhya-settings");
const { SANKHYA_DAILY_KEY } = await import("@/lib/services/sankhya-daily");
type User = import("@/lib/db").User;

const KEY = "sankhya.load.productImages";
const HOUR = 3_600_000;
const ago = (ms: number) => new Date(Date.now() - ms).toISOString();
const pass = (patch: Record<string, unknown>) =>
  writeSetting(KEY, {
    after: 21755,
    span: 500,
    done: false,
    remaining: 2026,
    counts: { existing: 12409 },
    missing: [],
    startedAt: ago(30 * HOUR),
    updatedAt: ago(30 * HOUR),
    ...patch,
  });

let admin: User;
beforeAll(async () => {
  const { users } = await seedDemo();
  admin = users.find((u) => u.email === "admin@wellmix.com")!;
});

beforeEach(async () => {
  await writeSetting("sankhya.load.server", { active: false, queue: [] });
  await writeSetting(SANKHYA_DAILY_KEY, { phase: "idle" });
});

describe("passada diária das fotos do Sankhya", () => {
  it("carga inicial nunca rodada: não faz nada", async () => {
    expect(await images.scheduleImageRefresh()).toBe("not_due");
    expect((await q.getServerLoad()).active).toBe(false);
  });

  it("passada terminada: recomeça depois de 20 h", async () => {
    await pass({ done: true, remaining: 0, updatedAt: ago(2 * HOUR) });
    expect(await images.scheduleImageRefresh()).toBe("not_due");
    await pass({ done: true, remaining: 0, updatedAt: ago(21 * HOUR) });
    expect(await images.scheduleImageRefresh()).toBe("queued");
    const server = await q.getServerLoad();
    expect(server.queue).toEqual(["productImages"]);
    // Sem ninguém que tenha ligado a fila: o administrador ativo mais antigo.
    expect(server.userId).toBe(admin.id);
    expect(await getFullLoadProgress("productImages")).toMatchObject({
      done: false,
      after: 0,
    });
  });

  it("passada que parou no meio: recomeça sozinha depois de 6 h parada", async () => {
    // Andou há pouco (pode estar rodando à mão): espera.
    await pass({ updatedAt: ago(2 * HOUR) });
    expect(await images.scheduleImageRefresh()).toBe("not_due");
    expect((await getFullLoadProgress("productImages")).after).toBe(21755);
    // Parada desde 21/11: volta do início.
    await pass({ updatedAt: ago(11 * 24 * HOUR) });
    expect(await images.scheduleImageRefresh()).toBe("queued");
    expect(await getFullLoadProgress("productImages")).toMatchObject({
      done: false,
      after: 0,
      startedAt: null,
    });
    expect((await q.getServerLoad()).queue).toEqual(["productImages"]);
    // Já na fila: não recomeça de novo.
    await pass({ updatedAt: ago(7 * HOUR) });
    expect(await images.scheduleImageRefresh()).toBe("not_due");
  });

  it("passada que nem começou (o Sankhya recusou o acesso): tenta de novo no dia seguinte", async () => {
    // 22/12/2026: zerada para recomeçar, falhou desde a primeira chamada e a
    // fila desligou; sem data, o job a tratava como carga nunca rodada.
    await pass({
      after: 0,
      remaining: null,
      counts: {},
      startedAt: null,
      updatedAt: null,
    });
    expect(await images.scheduleImageRefresh()).toBe("queued");
    expect((await q.getServerLoad()).queue).toEqual(["productImages"]);
    // Já na fila: não recomeça de novo.
    expect(await images.scheduleImageRefresh()).toBe("not_due");
  });

  it("espera a rodada diária dos cadastros e dos pedidos terminar", async () => {
    await pass({ done: true, remaining: 0, updatedAt: ago(21 * HOUR) });
    await writeSetting(SANKHYA_DAILY_KEY, {
      phase: "copy",
      startedAt: ago(HOUR),
    });
    expect(await images.scheduleImageRefresh()).toBe("busy");
    expect((await q.getServerLoad()).active).toBe(false);
    expect((await getFullLoadProgress("productImages")).done).toBe(true);
  });
});
