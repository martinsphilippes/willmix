import "server-only";

import { gunzipSync } from "node:zlib";
import { getStore, TABLES, type TableName, type User } from "@/lib/db";
import { functionLabel } from "@/lib/auth/function-access";
import { ForbiddenError, isAdmin } from "@/lib/auth/permissions";
import { TEST_EXTERNAL_KEY } from "@/lib/db/test-scope";
import type { Store } from "@/lib/db/store";
import { brasiliaDay } from "@/lib/dates";
import { baseRoleOf } from "@/lib/partner-access";
import { setRawSetting } from "@/lib/settings";
import {
  BUYER_PLACEHOLDER,
  TEST_PARTIES,
  testExtraLogin,
  testLoginRows,
  testTeamLogin,
} from "@/lib/test-seed/base";
import {
  isSharedTestFile,
  TEST_FILE_KEYS,
  TEST_FILE_MIME,
  type TestFileKind,
} from "@/lib/test-seed/files";
import { isLogTable, isSystemTable, isTestId } from "@/lib/test-seed/ids";
import { audit } from "./audit";

/*
 * Carga de teste (docs/CARGA_TESTE.md): apaga tudo o que tem a marca de
 * teste e grava o retrato de novo, com as datas trazidas para agora. A
 * limpeza só alcança linha com id `tst-…` (ou registro de um artefato
 * `tst-…`): não há caminho para uma linha de verdade.
 */

export const TEST_SEED_KEYS = {
  enabled: "testSeed.enabled",
  external: TEST_EXTERNAL_KEY,
  state: "testSeed.state",
  lock: "testSeed.lock",
} as const;

/** De quanto em quanto tempo a carga é refeita (o cron de vercel.json). */
export const TEST_SEED_HOURS = 2;
const LOCK_MS = 6 * 60_000;
const BATCH = 400;
const PARALLEL = 6;

export interface TestSeedState {
  at: string;
  ok: boolean;
  /** Linhas gravadas (0 ao desligar). */
  rows: number;
  ms: number;
  error?: string | null;
}

export interface TestSeedStatus {
  enabled: boolean;
  showExternal: boolean;
  state: TestSeedState | null;
  /** Restauração em andamento. */
  running: boolean;
  /** Próxima restauração automática (nula com a carga desligada). */
  nextAt: string | null;
  scenarios: string[];
}

export class TestSeedError extends Error {}

type Row = Record<string, unknown> & { id: string };
interface Snapshot {
  builtAt: string;
  chains: Record<string, string>;
  tables: Partial<Record<TableName, Row[]>>;
}

/** O banco sem as regras de quem vê: a própria carga lê e grava tudo. */
function rawStore(): Store {
  const store = getStore() as Store & { raw?: Store };
  return store.raw ?? store;
}

async function readRaw<T>(key: string): Promise<T | null> {
  const [row] = await rawStore().list("settings", {
    filter: { key },
    limit: 1,
  });
  return (row?.value as T | undefined) ?? null;
}

/** As datas do retrato trazidas para `now` (dias inteiros nas sem hora). */
export function shiftDates(text: string, builtAt: string, now: Date): string {
  const delta = now.getTime() - Date.parse(builtAt);
  const days = Math.round(
    (Date.parse(brasiliaDay(now)) -
      Date.parse(brasiliaDay(new Date(builtAt)))) /
      86_400_000,
  );
  return text.replace(
    /(?<![\w-])20[2-4]\d-[01]\d-[0-3]\d(T\d\d:\d\d:\d\d(?:\.\d+)?Z)?(?![\w-])/g,
    (date, time) => {
      const at = Date.parse(date);
      if (Number.isNaN(at)) return date;
      return time
        ? new Date(at + delta).toISOString()
        : new Date(at + days * 86_400_000).toISOString().slice(0, 10);
    },
  );
}

async function loadSnapshot(now: Date): Promise<Snapshot> {
  const { SNAPSHOT_GZ } = await import("@/lib/test-seed/snapshot.data");
  const text = gunzipSync(Buffer.from(SNAPSHOT_GZ, "base64")).toString("utf8");
  const { builtAt } = JSON.parse(text) as Snapshot;
  return JSON.parse(shiftDates(text, builtAt, now)) as Snapshot;
}

/** Os cadastros que os cenários citam e que são de verdade no banco. */
async function realBuyer(store: Store): Promise<string> {
  // A Wellmix (parceiro 3 do Sankhya) compradora; na base de demonstração,
  // o cadastro fixo.
  const rows = await store.list("parties", {
    filter: { sankhyaCode: "3", type: "customer" },
    limit: 1,
  });
  return rows[0]?.id ?? BUYER_PLACEHOLDER;
}

/** Um login de teste por perfil da Visão, também os criados no painel. */
async function testLogins() {
  const [{ loadFunctionDefs }, { listAccessProfiles }, { translator }] =
    await Promise.all([
      import("./team-functions"),
      import("./partner-access"),
      import("@/i18n"),
    ]);
  const t = translator("pt");
  const [defs, profiles] = await Promise.all([
    loadFunctionDefs(),
    listAccessProfiles(),
  ]);
  const known = new Set<string>(TEST_PARTIES.map((p) => p.view));
  const extra = profiles
    .filter((p) => !known.has(p.key))
    .flatMap((p) => {
      const role = baseRoleOf(p.key);
      const party = TEST_PARTIES.find((x) => x.role === role);
      return party ? [testExtraLogin(p.key, party)] : [];
    });
  return [
    ...testLoginRows(
      defs
        .filter((d) => !d.archived)
        .map((d) => ({
          key: d.key,
          name: functionLabel(d.key, defs, (k) => t(k as never)),
        })),
    ),
    ...extra,
    testTeamLogin(),
  ];
}

async function pool<T>(items: readonly T[], run: (item: T) => Promise<void>) {
  const queue = [...items];
  await Promise.all(
    Array.from({ length: PARALLEL }, async () => {
      for (let next = queue.shift(); next; next = queue.shift())
        await run(next);
    }),
  );
}

/** Colunas que dizem que a linha é de teste, por tabela. */
const markColumns = (table: TableName) => [
  "id",
  ...(isLogTable(table)
    ? ["orderId", "subjectId", "entityId"].filter(
        (c) => TABLES[table].columns[c]?.type === "string",
      )
    : []),
];

/** Apaga o que é de teste, com os arquivos que só os testes usam. */
async function wipe(store: Store): Promise<void> {
  if (!store.removeTestRows) throw new TestSeedError("test_seed_store");
  let files: string[] = [];
  // As tabelas do sistema nunca levam a marca; varrer a cópia do Sankhya
  // (750 mil linhas) estourava o limite de tempo do banco. Só as
  // configurações entram: até 24/12/2026 guardavam a liberação de cada cadeia.
  const marked = (Object.keys(TABLES) as TableName[]).filter(
    (t) => t === "settings" || !isSystemTable(t),
  );
  await pool(marked, async (table) => {
    const keys = await store.removeTestRows!(table, markColumns(table)).catch(
      (error: unknown) => {
        // Tabela do esquema ainda não publicada: nada a apagar.
        if (/42P01|PGRST205/.test(String(error))) return [];
        throw error;
      },
    );
    if (table === "documents") files = keys;
  });
  const own = [...new Set(files)].filter((k) => !isSharedTestFile(k));
  if (!own.length) return;
  // Arquivo que também é de um documento de verdade fica.
  const used = new Set(
    (await store.list("documents", { filter: { storageKey: own } })).map(
      (d) => d.storageKey,
    ),
  );
  await pool(
    own.filter((k) => !used.has(k)),
    (k) =>
      store
        .removeFile(k)
        .catch((error) => console.error("[teste] arquivo", error)),
  );
}

async function write(store: Store, table: TableName, rows: Row[]) {
  const now = new Date().toISOString();
  // As mesmas colunas em todas as linhas do lote (exigência do PostgREST).
  const columns = [...new Set(rows.flatMap((r) => Object.keys(r)))];
  const even = rows.map((r) => ({
    ...Object.fromEntries(columns.map((c) => [c, r[c] ?? null])),
    id: r.id,
    createdAt: r.createdAt ?? now,
    updatedAt: r.updatedAt ?? now,
  }));
  for (let i = 0; i < even.length; i += BATCH)
    await store.upsertRaw!(table, even.slice(i, i + BATCH));
}

async function fill(store: Store, now: Date): Promise<{ rows: number }> {
  if (!store.upsertRaw || !store.putFileAt)
    throw new TestSeedError("test_seed_store");
  const [snapshot, buyer, logins, { TEST_FILES_B64 }] = await Promise.all([
    loadSnapshot(now),
    realBuyer(store),
    testLogins(),
    import("@/lib/test-seed/snapshot.data"),
  ]);
  for (const kind of Object.keys(TEST_FILE_KEYS) as TestFileKind[])
    await store.putFileAt(
      TEST_FILE_KEYS[kind],
      Buffer.from(TEST_FILES_B64[kind], "base64"),
      TEST_FILE_MIME[kind],
    );
  const tables = JSON.parse(
    JSON.stringify(snapshot.tables).replaceAll(
      `"${BUYER_PLACEHOLDER}"`,
      JSON.stringify(buyer),
    ),
  ) as Snapshot["tables"];
  tables.users = logins as unknown as Row[];
  // Última porta: nada sem a marca é gravado por aqui.
  for (const [table, rows] of Object.entries(tables))
    if (!isLogTable(table) && rows.some((r) => !isTestId(r.id)))
      throw new TestSeedError(`test_seed_unmarked:${table}`);
  // Empresas, logins e pedidos primeiro: o resto aponta para eles.
  const first: TableName[] = ["parties", "users", "products", "orders"];
  for (const table of first)
    if (tables[table]) await write(store, table, tables[table]);
  await pool(
    (Object.keys(tables) as TableName[]).filter((t) => !first.includes(t)),
    (table) => write(store, table, tables[table]!),
  );
  return {
    rows: Object.values(tables).reduce((n, rows) => n + rows.length, 0),
  };
}

/** Uma restauração por vez: a linha da trava só entra uma vez. */
async function locked<T>(run: () => Promise<T>): Promise<T> {
  const store = rawStore();
  const [held] = await store.list("settings", {
    filter: { key: TEST_SEED_KEYS.lock },
    limit: 1,
  });
  if (held) {
    if (Date.now() - Date.parse(String(held.value)) < LOCK_MS)
      throw new TestSeedError("test_seed_running");
    await store.remove("settings", held.id);
  }
  const mine = await store
    .create("settings", {
      key: TEST_SEED_KEYS.lock,
      value: new Date().toISOString(),
    })
    .catch(() => {
      throw new TestSeedError("test_seed_running");
    });
  try {
    return await run();
  } finally {
    await store.remove("settings", mine.id).catch(() => undefined);
  }
}

/** Pedidos de teste no banco (para refazer os resumos deles). */
async function testOrderIds(store: Store): Promise<string[]> {
  const rows = store.listColumns
    ? await store.listColumns("orders", ["number"], {
        filter: { portalOnly: true },
      })
    : await store.list("orders", { filter: { portalOnly: true } });
  return rows.map((r) => r.id).filter(isTestId);
}

async function run(user: User | null, on: boolean): Promise<TestSeedState> {
  return locked(async () => {
    const began = Date.now();
    const store = rawStore();
    let state: TestSeedState;
    try {
      const before = await testOrderIds(store);
      await wipe(store);
      const { rows } = on ? await fill(store, new Date()) : { rows: 0 };
      const { applySummaryChanges } = await import("./order-summary");
      const orders = [...new Set([...before, ...(await testOrderIds(store))])];
      await applySummaryChanges({ orders, parties: [], kpi: true });
      state = {
        at: new Date().toISOString(),
        ok: true,
        rows,
        ms: Date.now() - began,
      };
    } catch (error) {
      state = {
        at: new Date().toISOString(),
        ok: false,
        rows: 0,
        ms: Date.now() - began,
        error: String((error as Error)?.message ?? error).slice(0, 300),
      };
      console.error("[teste] restauração", error);
    }
    await setRawSetting(TEST_SEED_KEYS.state, state);
    await audit(
      user,
      on ? "test_seed.restore" : "test_seed.clear",
      "settings",
      TEST_SEED_KEYS.state,
      state.ok
        ? on
          ? `Carga de teste apagada e recolocada: ${state.rows} registros em ${Math.round(state.ms / 1000)} s`
          : "Carga de teste desligada: tudo o que era de teste foi apagado"
        : `Carga de teste: a restauração falhou (${state.error})`,
    );
    return state;
  });
}

/** O cron de 2 em 2 horas: só com a carga ligada. */
export async function sweepTestSeed() {
  if ((await readRaw<boolean>(TEST_SEED_KEYS.enabled)) !== true)
    return { skipped: "off" as const };
  return run(null, true);
}

export async function testSeedStatus(): Promise<TestSeedStatus> {
  const [enabled, external, state, lock] = await Promise.all([
    readRaw<boolean>(TEST_SEED_KEYS.enabled),
    readRaw<boolean>(TEST_SEED_KEYS.external),
    readRaw<TestSeedState>(TEST_SEED_KEYS.state),
    readRaw<string>(TEST_SEED_KEYS.lock),
  ]);
  return {
    enabled: enabled === true,
    showExternal: external === true,
    state,
    running: !!lock && Date.now() - Date.parse(lock) < LOCK_MS,
    nextAt: enabled === true ? nextRestore(new Date()).toISOString() : null,
    scenarios: Object.values((await loadSnapshot(new Date())).chains),
  };
}

/** A próxima passada do cron `13 *\/2 * * *` (UTC). */
export function nextRestore(now: Date): Date {
  const next = new Date(now);
  next.setUTCMinutes(13, 0, 0);
  while (next <= now || next.getUTCHours() % TEST_SEED_HOURS !== 0)
    next.setUTCHours(next.getUTCHours() + 1);
  return next;
}

function assertAdmin(user: User) {
  if (!isAdmin(user)) throw new ForbiddenError();
}

/** Liga (e carrega) ou desliga (e apaga); e a chave dos logins de fora. */
export async function saveTestSeed(
  user: User,
  next: { enabled: boolean; showExternal: boolean },
): Promise<TestSeedState | null> {
  assertAdmin(user);
  const before = await testSeedStatus();
  await setRawSetting(TEST_SEED_KEYS.external, next.showExternal);
  await setRawSetting(TEST_SEED_KEYS.enabled, next.enabled);
  await audit(
    user,
    "test_seed.settings",
    "settings",
    TEST_SEED_KEYS.enabled,
    `Carga de teste ${next.enabled ? "ligada" : "desligada"}; logins de fora ${next.showExternal ? "veem" : "não veem"} os testes`,
    { enabled: before.enabled, showExternal: before.showExternal },
    next,
  );
  if (before.enabled === next.enabled) return null;
  return run(user, next.enabled);
}

/** "Restaurar agora": apaga e recoloca na hora. */
export async function restoreTestSeed(user: User): Promise<TestSeedState> {
  assertAdmin(user);
  if ((await readRaw<boolean>(TEST_SEED_KEYS.enabled)) !== true)
    throw new TestSeedError("test_seed_off");
  return run(user, true);
}
