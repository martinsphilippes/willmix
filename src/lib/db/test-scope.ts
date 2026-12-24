import { cache } from "@/lib/request-cache";
import {
  isLogTable,
  isSystemTable,
  isTestId,
  isTestRow,
  newTestChain,
  newTestId,
  readTestMarks,
  TEST_BASE,
  TEST_PARENT_COLUMNS,
  TEST_PREFIX,
  testRowChain,
} from "@/lib/test-seed/ids";
import { TABLES, type TableName } from "./schema";
import type { ListOptions, Store } from "./store";

/*
 * Carga de teste no acesso ao banco (docs/CARGA_TESTE.md). Um lugar só, para
 * todas as telas, ações e jobs:
 *
 * - quem enxerga: a equipe vê os testes; um login de fora de verdade nunca;
 *   a visão por perfil de fora vê com a chave ligada ou o que a Wellmix (ou
 *   a própria visão) já movimentou;
 * - o que nasce de um teste é de teste: a linha nova ganha o id da cadeia;
 * - teste e real não se misturam na mesma linha;
 * - na visão por perfil só se grava em teste.
 */

const VIEW_COOKIE = "wm_view";
const SESSION_COOKIE = "wm_session";
/** Chave das Configurações: os testes aparecem aos perfis de fora. */
export const TEST_EXTERNAL_KEY = "testSeed.showExternal";

export class ProfileViewReadonlyError extends Error {
  constructor() {
    super("profile_view_readonly");
  }
}

/** Uma linha real ligada a um artefato de teste, ou o contrário. */
export class TestMixError extends Error {
  constructor() {
    super("test_item_mixed");
  }
}

interface RequestScope {
  /** Ação (POST), e não a abertura de uma página. */
  action: boolean;
  /** Perfil escolhido na visão do administrador. */
  view: string | null;
  /** O cookie da sessão (só para reconhecer a mesma sessão). */
  session: string | null;
}

/** A requisição atual; nulo fora de uma (job sem sessão, teste, script). */
const requestScope = cache(async (): Promise<RequestScope | null> => {
  try {
    const { headers, cookies } = await import("next/headers");
    const [h, jar] = await Promise.all([headers(), cookies()]);
    const method = (h.get("x-wm-method") ?? "GET").toUpperCase();
    return {
      action: method !== "GET" && method !== "HEAD",
      view: jar.get(VIEW_COOKIE)?.value || null,
      session: jar.get(SESSION_COOKIE)?.value || null,
    };
  } catch {
    return null;
  }
});

type Sight = "all" | "none" | "released";

/*
 * Numa ação o `cache` do React não guarda nada: a resposta fica por alguns
 * segundos por sessão, para a ação não reler o login a cada leitura.
 */
const SIGHT_TTL_MS = 5_000;
const recentSight = new Map<string, { at: number; sight: Promise<Sight> }>();

/** O que a requisição enxerga dos testes. */
async function testSight(base: Store): Promise<Sight> {
  const scope = await requestScope();
  if (!scope) return "all";
  if (!scope.session) return loadSight(base, scope);
  const key = `${scope.session}|${scope.view ?? ""}`;
  const hit = recentSight.get(key);
  if (hit && Date.now() - hit.at < SIGHT_TTL_MS) return hit.sight;
  if (recentSight.size > 500) recentSight.clear();
  const sight = loadSight(base, scope);
  sight.catch(() => recentSight.delete(key));
  recentSight.set(key, { at: Date.now(), sight });
  return sight;
}

async function loadSight(base: Store, scope: RequestScope): Promise<Sight> {
  const { getSessionUser } = await import("@/lib/auth/session");
  const user = await getSessionUser();
  // Sem login na requisição (cron, página pública): o cron precisa ver; a
  // página pública lê por chave própria, que nenhum teste tem.
  if (!user) return "all";
  if (user.role !== "admin") return user.role === "operator" ? "all" : "none";
  if (!scope.view || scope.view.startsWith("fn:")) return "all";
  const [row] = await base.list("settings", {
    filter: { key: TEST_EXTERNAL_KEY },
    limit: 1,
  });
  return row?.value === true ? "all" : "released";
}

const releaseKey = (chain: string) => `testSeed.released.${chain}`;
const releaseId = (chain: string) => `tst-${chain}-released`;

/** Cadeias já liberadas aos perfis de fora (some na restauração). */
async function releasedChains(
  base: Store,
  chains: string[],
): Promise<Set<string>> {
  const rows = await base.list("settings", {
    filter: { key: chains.map(releaseKey) },
  });
  const keys = new Set(rows.map((r) => r.key));
  return new Set(chains.filter((c) => keys.has(releaseKey(c))));
}

/** As linhas que a requisição pode ver (só consulta algo quando há testes). */
export async function visibleTests<R extends object>(
  base: Store,
  table: TableName,
  rows: R[],
): Promise<R[]> {
  if (table === "settings" || !rows.some(isTestRow)) return rows;
  const sight = await testSight(base);
  if (sight === "all") return rows;
  if (sight === "none") return rows.filter((r) => !isTestRow(r));
  const chains = [
    ...new Set(rows.map(testRowChain).filter((c): c is string => !!c)),
  ].filter((c) => c !== TEST_BASE);
  const open = chains.length
    ? await releasedChains(base, chains)
    : new Set<string>();
  open.add(TEST_BASE);
  return rows.filter((r) => {
    const chain = testRowChain(r);
    return !chain || open.has(chain);
  });
}

/** Colunas que a regra precisa ler além das pedidas (`listColumns`). */
export const testScopeColumns = (table: TableName): string[] =>
  ["orderId", "subjectId"].filter(
    (c) => isLogTable(table) && c in (TABLES[table].columns as object),
  );

/**
 * Logins de teste ficam fora das listas de logins (não recebem trabalho de
 * verdade nem aparecem na Equipe), salvo quando a leitura os pede.
 */
export function hidesTestLogins(
  table: TableName,
  options: ListOptions<never> & { includeTestLogins?: boolean },
): boolean {
  if (table !== "users" || options.includeTestLogins) return false;
  return !JSON.stringify(options.filter ?? {}).includes("tst-");
}

/** A visão por perfil está ligada e esta é uma ação? */
async function viewAction(): Promise<boolean> {
  const scope = await requestScope();
  return !!scope?.action && !!scope.view;
}

/** Escrita fora do banco (Sankhya, senhas): nunca com a visão ligada. */
export async function assertNotInView(): Promise<void> {
  if (await viewAction()) throw new ProfileViewReadonlyError();
}

/** Tabelas que o próprio sistema refaz depois de uma ação. */
const DERIVED: ReadonlySet<string> = new Set(["kpi_snapshots", "counters"]);
/** Refeitas em lote (`upsertMany`), também as de outros pedidos na fila. */
const DERIVED_MANY: ReadonlySet<string> = new Set([
  ...DERIVED,
  "text_translations",
  "order_summaries",
  "order_milestones",
]);

/** Liberações gravadas há pouco: não regrava a cada linha da mesma ação. */
const RELEASE_TTL_MS = 15_000;
const recentRelease = new Map<string, number>();

/** Marca a cadeia como movimentada: os perfis de fora passam a ver. */
async function release(base: Store, table: TableName, chain: string | null) {
  if (!chain || chain === TEST_BASE || isLogTable(table)) return;
  if (!(await requestScope())?.action || !base.upsertMany) return;
  const last = recentRelease.get(chain) ?? 0;
  if (Date.now() - last < RELEASE_TTL_MS) return;
  if (recentRelease.size > 500) recentRelease.clear();
  recentRelease.set(chain, Date.now());
  await base
    .upsertMany("settings", [
      { id: releaseId(chain), key: releaseKey(chain), value: true } as never,
    ])
    .catch((error: unknown) => console.error("[teste] liberar", error));
}

/** Tabelas cujos registros de teste nunca vão ao Sankhya. */
const PORTAL_ONLY: ReadonlySet<string> = new Set([
  "orders",
  "products",
  "supplier_requests",
]);

/**
 * Id escolhido por quem grava (ex.: o produto que nasce do pedido): ganha a
 * marca, sempre a mesma para o mesmo id. Os registros por chave (marco,
 * 1º acesso) ficam com o deles: o pedido da linha diz que é de teste.
 */
const markedId = (id: string, table: TableName, chain: string) =>
  id.startsWith(TEST_PREFIX) || isLogTable(table)
    ? id
    : `tst-${chain}-${id.replace(/[^A-Za-z0-9]/g, "").slice(-24)}`;

/** Linha nova: a marca da cadeia, a trava da mistura e a da visão. */
export async function markNew<T extends object>(
  base: Store,
  table: TableName,
  data: T,
): Promise<T> {
  const given = (data as { id?: string }).id;
  const marks = isSystemTable(table)
    ? { chain: null, mixed: false }
    : readTestMarks(data);
  if (marks.mixed && !isLogTable(table)) throw new TestMixError();
  const chain = marks.mixed ? null : marks.chain;
  if (!chain) {
    if (!DERIVED.has(table) && (await viewAction()))
      throw new ProfileViewReadonlyError();
    return data;
  }
  const own = chain === TEST_BASE ? newTestChain() : chain;
  await release(base, table, own);
  return {
    ...data,
    id: given ? markedId(given, table, own) : newTestId(own),
    ...(PORTAL_ONLY.has(table) ? { portalOnly: true } : {}),
  };
}

const PARENTS: readonly string[] = TEST_PARENT_COLUMNS;

/** Mudança numa linha (ou remoção, sem `patch`). */
export async function checkChange(
  base: Store,
  table: TableName,
  id: string,
  patch?: object,
): Promise<void> {
  if (isSystemTable(table)) {
    if (!DERIVED.has(table) && (await viewAction()))
      throw new ProfileViewReadonlyError();
    return;
  }
  const inView = await viewAction();
  const cites = patch ? citesTest(patch) : false;
  // Linha com id próprio (marco, resumo): o artefato dela diz.
  const row = isTestId(id)
    ? { id }
    : inView || cites
      ? ((await base.get(table, id)) ?? { id })
      : null;
  const chain = row ? testRowChain(row) : null;
  if (!chain) {
    if (inView) throw new ProfileViewReadonlyError();
    if (cites && !isLogTable(table)) throw new TestMixError();
    return;
  }
  if (patch && citesReal(patch) && !isLogTable(table)) throw new TestMixError();
  await release(base, table, chain);
}

/** A mudança aponta para um artefato ou uma empresa de teste? */
function citesTest(patch: object): boolean {
  const marks = readTestMarks(patch);
  if (!marks.chain) return false;
  return Object.entries(patch).some(
    ([k, v]) =>
      /Ids?$/.test(k) &&
      !/UserIds?$|^userId$/.test(k) &&
      (Array.isArray(v) ? v.some(isTestId) : isTestId(v)),
  );
}

/** A mudança aponta para um artefato real? */
function citesReal(patch: object): boolean {
  return Object.entries(patch).some(
    ([k, v]) =>
      PARENTS.includes(k) &&
      (Array.isArray(v) ? v : [v]).some(
        (x) => typeof x === "string" && x.length >= 16 && !isTestId(x),
      ),
  );
}

/** Gravação por filtro: na visão, só com filtro que escolhe testes. */
export async function checkWhere(filter: object): Promise<void> {
  if (!(await viewAction())) return;
  const only = Object.entries(filter).some(
    ([k, v]) =>
      (k === "id" || PARENTS.includes(k)) &&
      (Array.isArray(v) ? v.length > 0 && v.every(isTestId) : isTestId(v)),
  );
  if (!only) throw new ProfileViewReadonlyError();
}

/** Lote com id escolhido: nenhuma linha real na visão, nada misturado. */
export async function checkMany(
  base: Store,
  table: TableName,
  rows: object[],
): Promise<void> {
  if (DERIVED_MANY.has(table)) return;
  const inView = await viewAction();
  for (const row of rows) {
    const chain = isSystemTable(table) ? null : testRowChain(row);
    if (!chain && inView) throw new ProfileViewReadonlyError();
    if (!isLogTable(table) && !isSystemTable(table) && readTestMarks(row).mixed)
      throw new TestMixError();
    await release(base, table, chain);
  }
}
