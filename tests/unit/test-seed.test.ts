import { beforeAll, describe, expect, it, vi } from "vitest";
import { withTempStore } from "./setup";
import { TABLES, type TableName, type User } from "@/lib/db/schema";
import {
  isSystemTable,
  isTestId,
  newTestId,
  readTestMarks,
  sameWorld,
  testChainOf,
} from "@/lib/test-seed/ids";
import { testLoginId } from "@/lib/test-seed/base";
import { isSharedTestFile, TEST_FILE_KEYS } from "@/lib/test-seed/files";

/*
 * Carga de teste (docs/CARGA_TESTE.md): o que é apagado e recolocado, quem
 * vê, quem grava e que nada de verdade é tocado.
 */
const jar = vi.hoisted(() => ({
  on: false,
  method: "POST",
  view: "" as string,
  user: null as unknown,
}));
vi.mock("next/headers", () => ({
  headers: async () => {
    if (!jar.on) throw new Error("fora de uma requisição");
    return new Headers({ "x-wm-method": jar.method });
  },
  cookies: async () => {
    if (!jar.on) throw new Error("fora de uma requisição");
    return {
      get: (name: string) =>
        name === "wm_view" && jar.view ? { value: jar.view } : undefined,
    };
  },
}));
vi.mock("@/lib/auth/session", async (original) => ({
  ...(await original<object>()),
  getSessionUser: async () => jar.user,
}));

vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });
withTempStore();
const { getStore } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const seed = await import("@/lib/services/test-seed");

let admin: User;
let supplier: User;
const raw = () => (getStore() as unknown as { raw: typeof store }).raw;
const store = getStore();
const tables = Object.keys(TABLES) as TableName[];

/** Tudo o que não é de teste, tabela a tabela (menos o que o sistema refaz). */
async function realRows() {
  const out: Record<string, unknown[]> = {};
  for (const t of tables) {
    if (
      ["settings", "audit_log", "kpi_snapshots", "text_translations"].includes(
        t,
      )
    )
      continue;
    out[t] = (await raw().list(t, {})).filter(
      (r) => !JSON.stringify(r).includes("tst-"),
    );
  }
  return out;
}
const testRows = async (t: TableName) =>
  (await raw().list(t, {})).filter((r) => JSON.stringify(r).includes("tst-"));

/** Faz algo como se viesse do navegador. */
async function asRequest<T>(
  who: { user: User; view?: string; method?: string },
  fn: () => Promise<T>,
): Promise<T> {
  Object.assign(jar, {
    on: true,
    user: who.user,
    view: who.view ?? "",
    method: who.method ?? "POST",
  });
  try {
    return await fn();
  } finally {
    jar.on = false;
  }
}

let before: Record<string, unknown[]>;
beforeAll(async () => {
  const { users } = await seedDemo();
  admin = users.find((u) => u.role === "admin")!;
  supplier = users.find((u) => u.email === "supplier.a@china.com")!;
  before = await realRows();
  const state = await seed.saveTestSeed(admin, {
    enabled: true,
    showExternal: false,
  });
  expect(state).toMatchObject({ ok: true });
});

describe("marca de teste", () => {
  it("a linha nova herda a cadeia do que ela cita; misturar é recusado", () => {
    const order = newTestId("abc123");
    expect(testChainOf(order)).toBe("abc123");
    expect(readTestMarks({ orderId: order })).toEqual({
      chain: "abc123",
      mixed: false,
    });
    expect(
      readTestMarks({
        orderId: order,
        productId: "0b8f5c1e-1111-4222-8333-444455556666",
      }).mixed,
    ).toBe(true);
    expect(readTestMarks({ orderId: "real-order-000000001" }).chain).toBeNull();
    expect(sameWorld([{ id: order }, { id: "x" }], "y")).toEqual([{ id: "x" }]);
  });
});

describe("retrato", () => {
  it("cabe no esquema: colunas conhecidas, obrigatórias e tamanhos", async () => {
    const problems = new Set<string>();
    for (const t of tables)
      for (const r of (await testRows(t)) as unknown as Array<
        Record<string, unknown>
      >) {
        for (const [c, def] of Object.entries(TABLES[t].columns)) {
          const v = r[c];
          // `stageId`: das etapas antigas, sem gravação desde a fase 5g.
          if ("required" in def && def.required && v == null && c !== "stageId")
            problems.add(`${t}.${c} vazia`);
          if (
            "size" in def &&
            typeof v === "string" &&
            v.length > Number(def.size)
          )
            problems.add(`${t}.${c} maior que ${def.size}`);
        }
        for (const c of Object.keys(r))
          if (
            !["id", "createdAt", "updatedAt"].includes(c) &&
            !(c in TABLES[t].columns)
          )
            problems.add(`${t}.${c} fora do esquema`);
      }
    expect([...problems]).toEqual([]);
  });

  it("tudo o que é de teste diz [TESTE] e fica só no portal", async () => {
    const orders = (await testRows("orders")) as Array<{
      portalOnly?: boolean;
    }>;
    expect(orders.length).toBeGreaterThan(50);
    expect(orders.every((o) => o.portalOnly)).toBe(true);
    for (const t of ["products", "parties", "users"] as const)
      for (const r of (await testRows(t)) as Array<{ name: string }>)
        expect(r.name, t).toContain("[TESTE]");
    const users = (await testRows("users")) as User[];
    expect(users.every((u) => !u.passwordHash)).toBe(true);
    expect(users.every((u) => u.email.endsWith("@teste.invalid"))).toBe(true);
  });

  it("as datas acompanham o dia da restauração", () => {
    const built = "2026-12-01T12:00:00.000Z";
    const now = new Date("2026-12-11T14:00:00.000Z");
    expect(
      seed.shiftDates(
        '{"a":"2026-12-05","b":"2026-12-01T13:30:00.000Z","c":"x-2026-12-05"}',
        built,
        now,
      ),
    ).toBe(
      '{"a":"2026-12-15","b":"2026-12-11T15:30:00.000Z","c":"x-2026-12-05"}',
    );
  });

  it("os arquivos do retrato existem", async () => {
    for (const key of Object.values(TEST_FILE_KEYS))
      expect((await store.getFile(key))?.bytes.byteLength, key).toBeGreaterThan(
        100,
      );
    const docs = (await testRows("documents")) as Array<{ storageKey: string }>;
    expect(docs.every((d) => isSharedTestFile(d.storageKey))).toBe(true);
  });
});

describe("pendências em cada perfil", () => {
  it("todo perfil com ação no portal tem o que fazer", async () => {
    const { buildViewUser, listViewProfiles } =
      await import("@/lib/services/profile-view");
    const { pendingTasksFor } = await import("@/lib/services/tasks");
    const { translator } = await import("@/i18n");
    const profiles = await listViewProfiles(translator("pt"));
    const empty: string[] = [];
    for (const p of profiles) {
      const lens = (await buildViewUser(admin, p.key))!;
      expect(isTestId(lens.id), p.key).toBe(true);
      const tasks = await pendingTasksFor(lens);
      if (!tasks.some((x) => JSON.stringify(x).includes("tst-")))
        empty.push(p.key);
    }
    // A agência continua livre para iniciar outro trabalho, e vê o iniciado.
    const agency = (await buildViewUser(admin, "role:agency"))!;
    const { assertFreeForWork } = await import("@/lib/services/agency-lock");
    await assertFreeForWork(agency.id);
    const work = JSON.stringify(await pendingTasksFor(agency));
    expect(work).toContain("Foto a fazer");
    // Só acompanham: a transportadora e o jurídico não têm passo no portal.
    expect(empty.sort()).toEqual(["role:carrier", "role:legal"]);
  });
});

describe("quem vê", () => {
  const see = async (who: Parameters<typeof asRequest>[0]) =>
    asRequest({ method: "GET", ...who }, async () =>
      (await store.list("orders")).filter((o) => isTestId(o.id)),
    );

  it("a equipe vê; parceiro de verdade nunca, com ou sem a chave", async () => {
    expect((await see({ user: admin })).length).toBeGreaterThan(50);
    expect(await see({ user: supplier })).toEqual([]);
    const { setRawSetting } = await import("@/lib/settings");
    await setRawSetting(seed.TEST_SEED_KEYS.external, true);
    expect(await see({ user: supplier })).toEqual([]);
    expect(
      (await see({ user: admin, view: "type:trading" })).length,
    ).toBeGreaterThan(50);
    await setRawSetting(seed.TEST_SEED_KEYS.external, false);
  });

  it("sem a chave, o perfil de fora só vê depois que a Wellmix age", async () => {
    const view = { user: admin, view: "type:trading" };
    expect(await see(view)).toEqual([]);
    const [order] = await see({ user: admin });
    await asRequest({ user: admin }, () =>
      store.update("orders", order.id, { notes: "Andou" } as never),
    );
    expect((await see(view)).map((o) => o.id)).toEqual([order.id]);
  });
});

describe("quem grava", () => {
  const view = { user: undefined as unknown as User, view: "type:trading" };
  beforeAll(() => {
    view.user = admin;
  });

  it("a visão grava no teste e continua só consulta no real", async () => {
    const order = ((await testRows("orders")) as Array<{ id: string }>)[1];
    const [real] = (await raw().list("products", {})).filter(
      (p) => !isTestId(p.id),
    );
    await asRequest(view, () =>
      store.update("orders", order.id, { notes: "Pela visão" } as never),
    );
    await expect(
      asRequest(view, () =>
        store.update("products", real.id, { name: "não" } as never),
      ),
    ).rejects.toThrow("profile_view_readonly");
    await expect(
      asRequest(view, () => store.remove("products", real.id)),
    ).rejects.toThrow("profile_view_readonly");
  });

  it("o que nasce de um teste é de teste, também fora da visão", async () => {
    const order = ((await testRows("orders")) as Array<{ id: string }>)[2];
    const row = await asRequest({ user: admin }, () =>
      store.create("payments", { orderId: order.id } as never),
    );
    expect(testChainOf(row.id)).toBe(testChainOf(order.id));
    const born = await asRequest({ user: admin }, () =>
      store.create("products", {
        id: "p0123456789abcdef01234567",
        name: "Nasceu do pedido",
        supplierId: "",
        sourceOrderId: order.id,
      } as never),
    );
    expect(testChainOf(born.id)).toBe(testChainOf(order.id));
    expect(born.portalOnly).toBe(true);
  });

  it("nem senha nem Sankhya saem da visão", async () => {
    const { createNote } = await import("@/lib/integrations/sankhya-client");
    await expect(
      asRequest(view, () => createNote({} as never)),
    ).rejects.toThrow("profile_view_readonly");
  });
});

describe("restaurar e desligar", () => {
  it("restaurar volta ao retrato e leva o que foi feito nos testes", async () => {
    const count = (await testRows("orders")).length;
    const file = await store.putFile(new Uint8Array([1]), "x.png", "image/png");
    const order = ((await testRows("orders")) as Array<{ id: string }>)[0];
    await store.create("documents", {
      orderId: order.id,
      name: "x.png",
      storageKey: file.key,
      mime: "image/png",
    } as never);
    expect(await seed.restoreTestSeed(admin)).toMatchObject({ ok: true });
    expect((await testRows("orders")).length).toBe(count);
    expect(await testRows("payments")).toHaveLength(2);
    expect(await store.getFile(file.key)).toBeNull();
    expect(
      ((await raw().list("settings", {})) as Array<{ key: string }>).filter(
        (s) => s.key.startsWith("testSeed.released."),
      ),
    ).toEqual([]);
  });

  it("a limpeza não varre as tabelas do sistema (a cópia do Sankhya é enorme)", async () => {
    const swept = vi.spyOn(raw(), "removeTestRows");
    expect(await seed.restoreTestSeed(admin)).toMatchObject({ ok: true });
    const names = swept.mock.calls.map(([table]) => table);
    swept.mockRestore();
    expect(names).toContain("orders");
    expect(names).toContain("documents");
    // Só as configurações: guardam as liberações das cadeias.
    expect(names.filter(isSystemTable)).toEqual(["settings"]);
  });

  it("duas ao mesmo tempo: a segunda é recusada", async () => {
    const both = await Promise.allSettled([
      seed.restoreTestSeed(admin),
      seed.restoreTestSeed(admin),
    ]);
    expect(both.map((r) => r.status).sort()).toEqual(["fulfilled", "rejected"]);
  });

  it("só o administrador liga", async () => {
    await expect(
      seed.saveTestSeed(supplier, { enabled: false, showExternal: true }),
    ).rejects.toThrow();
  });

  it("desligar apaga todos os testes e não muda nada de verdade", async () => {
    await seed.saveTestSeed(admin, { enabled: false, showExternal: false });
    const left: string[] = [];
    for (const t of tables) {
      if (["settings", "audit_log", "kpi_snapshots"].includes(t)) continue;
      if ((await testRows(t)).length) left.push(t);
    }
    expect(left).toEqual([]);
    expect(await realRows()).toEqual(before);
    expect(await seed.sweepTestSeed()).toEqual({ skipped: "off" });
    await expect(seed.restoreTestSeed(admin)).rejects.toThrow("test_seed_off");
  });
});

it("a próxima restauração é a do cron (minuto 13, de 2 em 2 horas)", () => {
  expect(seed.nextRestore(new Date("2026-12-23T18:20:00Z")).toISOString()).toBe(
    "2026-12-23T20:13:00.000Z",
  );
  expect(seed.nextRestore(new Date("2026-12-23T18:05:00Z")).toISOString()).toBe(
    "2026-12-23T18:13:00.000Z",
  );
  expect(testLoginId("fn:buyer")).toMatch(/^tst-base00-/);
});
