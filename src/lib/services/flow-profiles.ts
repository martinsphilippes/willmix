import "server-only";
import { after } from "next/server";
import { getStore } from "@/lib/db";
import type { User } from "@/lib/db/schema";
import { isSchemaMissing } from "@/lib/db/errors";
import { casesInStep, stepsOf, type FlowBlock } from "@/lib/flow";
import { ENTITY_BLOCKS } from "./flow-kpis";
import type { FlowCase } from "./flow";

/*
 * Ações paradas por perfil na Linha do tempo geral do Overview (dono,
 * 10/12/2026 e 11/12/2026; docs/FLOW_MENU.md, "Ações paradas por perfil"):
 * em cada bloco, quantas pendências estão com cada perfil (as funções da
 * equipe e os perfis de fora, como Supplier e Despachante).
 *
 * - Quem recebe cada pendência é a regra das Pendências: o login "lente" da
 *   Visão por perfil (docs/PROFILE_VIEW.md) de cada perfil, com os casos do
 *   menu de cada passo do bloco.
 * - Na equipe, cada ação conta num perfil só (dono, 11/12/2026): o dono pelo
 *   processo (`processOwner`: book em rascunho com o GP; da Seleção em diante
 *   com o Comprador; cadastro do produto com Compras; reposição com o
 *   Planner; encomenda com Vendas) ou, senão, a função mais baixa que a
 *   recebe (`FUNCTION_PRECEDENCE`; a diretoria só fica com o que só ela faz).
 *   "Só o administrador": o que nenhuma função da equipe recebe.
 * - O NCM do book conta por item, não por grupo de parecidos (`caseWeight`).
 *
 * Indicador pronto (docs/RESUMOS.md): a linha `kpi_snapshots` "flow-profiles"
 * vale por 10 minutos; vencida, a tela mostra a última e a conta é refeita
 * depois da resposta.
 */

export const FLOW_PROFILES_VERSION = 2;
export const FLOW_PROFILES_KEY = "flow-profiles";
/** Perfil "só o administrador". */
export const ADMIN_PROFILE = "admin";

const VALID_MS = 10 * 60_000;
const DAY = 86_400_000;

export interface FlowProfileCount {
  count: number;
  overdue: number;
  /** Dias da pendência mais antiga (nulo: nenhuma com data). */
  oldestDays: number | null;
}

export interface FlowProfileRow {
  /** Chave do perfil da Visão (`fn:<função>`, `role:<papel>`…) ou ADMIN_PROFILE. */
  key: string;
  group: "internal" | "external" | "admin";
  /** Por bloco; só os blocos com alguma pendência. */
  blocks: Record<string, FlowProfileCount>;
}

export interface FlowProfiles {
  version: number;
  computedAt: string;
  validUntil: string;
  rows: FlowProfileRow[];
}

/**
 * Bloco da pendência para a conta por perfil: o passo do menu e, no
 * Backlog, também o NCM do book e da solicitação (Mesa do NCM e NCM da
 * encomenda), que o menu põe em Cadastros mas é do Backlog.
 */
export function profileBlocksOf(task: FlowCase): Set<FlowBlock> {
  const out = new Set<FlowBlock>();
  if (
    task.kind === "ncm_classify" &&
    (task.link.startsWith("/app/ncm-items") ||
      task.link.startsWith("/app/requests/"))
  )
    out.add("new-product");
  return out;
}

/** Identidade de uma pendência (para separar o que só o administrador recebe). */
const caseKey = (c: FlowCase) =>
  c.items?.length
    ? `${c.kind}|${c.link}|${c.productId ?? ""}|${c.items.map((x) => x.key).join(",")}`
    : `${c.kind}|${c.link}|${c.detail}|${c.productId ?? ""}`;

/**
 * A pendência de etapa que junta itens (ex.: arte e documento do mesmo
 * pedido) vira uma ação por item: cada item tem o seu responsável (o
 * operador vê só os itens das funções dele).
 */
export function splitItems(cases: FlowCase[]): FlowCase[] {
  return cases.flatMap((c) =>
    c.kind === "requirement" && (c.items?.length ?? 0) > 1
      ? c.items!.map((item) => ({ ...c, items: [item], detail: item.label }))
      : [c],
  );
}

/** Os casos de cada bloco, como na linha do tempo (soma dos passos). */
export function casesByBlock(cases: FlowCase[]): Map<FlowBlock, FlowCase[]> {
  const out = new Map<FlowBlock, FlowCase[]>();
  for (const block of ENTITY_BLOCKS) {
    const list = stepsOf(block)
      .filter((s) => !s.badgeOnly)
      .flatMap((step) => casesInStep(step, cases));
    for (const c of cases)
      if (profileBlocksOf(c).has(block) && !list.includes(c)) list.push(c);
    out.set(block, list);
  }
  return out;
}

export function countCases(list: FlowCase[], now: Date): FlowProfileCount {
  const ages = list
    .map((c) => (c.sinceAt ? Date.parse(c.sinceAt) : NaN))
    .filter((ms) => Number.isFinite(ms))
    .map((ms) => Math.max(0, Math.floor((now.getTime() - ms) / DAY)));
  return {
    count: list.length,
    overdue: list.filter((c) => c.overdue).length,
    oldestDays: ages.length ? Math.max(...ages) : null,
  };
}

/**
 * Quantas ações o caso conta: um, menos no NCM do book, em que a pendência
 * junta os itens parecidos de um grupo e conta cada item (dono, 11/12/2026:
 * o despachante tem os itens a classificar, não os grupos).
 */
export function caseWeight(c: FlowCase): number {
  if (c.kind === "ncm_classify" && c.link.startsWith("/app/ncm-items")) {
    const n = Number(c.text?.values?.n);
    if (Number.isFinite(n) && n > 0) return n;
  }
  return 1;
}

/**
 * Da função mais baixa à mais alta (dono, 11/12/2026: a ação conta só no
 * perfil mais baixo responsável por ela; a diretoria só fica com o que só
 * ela faz, como as aprovações). Função criada no painel fica antes das
 * diretorias.
 */
export const FUNCTION_PRECEDENCE = [
  "designer",
  "quality",
  "comex_internal",
  "catalog",
  "purchasing_assistant",
  "buyer",
  "product_manager",
  "planner",
  "sales",
  "finance",
  "purchasing_director",
  "executive_director",
] as const;

/** A função mais baixa entre as que recebem o caso (nulo: nenhuma). */
export function lowestFunction(fns: Iterable<string>): string | null {
  const rank = (fn: string) => {
    const i = (FUNCTION_PRECEDENCE as readonly string[]).indexOf(fn);
    if (i >= 0) return i;
    // Criada no painel: depois das conhecidas da operação, antes das diretorias.
    return FUNCTION_PRECEDENCE.indexOf("purchasing_director") - 0.5;
  };
  return (
    [...fns].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b))[0] ?? null
  );
}

/**
 * Dono do caso pelo processo (dono, 11/12/2026), antes da regra da mais
 * baixa: o book em rascunho é do Gerente de produto (também o importado
 * pelo administrador); da Seleção de itens em diante (Estratégia, Consulta,
 * Cadastrar produto, Criar pedido) é do Comprador, quando ele recebe o
 * caso, e o cadastro do produto é sempre de Compras; a reposição é do
 * Planner (mapa B10) e a encomenda do cliente de Vendas (mapa B14).
 */
export function processOwner(
  c: FlowCase,
  blocks: ReadonlySet<FlowBlock>,
  fns: ReadonlySet<string>,
  known: ReadonlySet<string>,
): string | null {
  const pick = (fn: string) => (known.has(fn) ? fn : null);
  switch (c.kind) {
    case "book_draft":
    case "demand_book":
    case "sourcing_demand":
      return pick("product_manager");
    case "product_registration":
    case "product_registration_video":
      return pick("buyer");
    case "replenishment_request":
      return pick("planner");
    case "new_request":
    case "demand_final":
      return pick("sales");
  }
  if (
    blocks.has("new-product") &&
    fns.has("buyer") &&
    !c.link.startsWith("/app/booking") &&
    c.kind !== "ncm_classify"
  )
    return "buyer";
  return null;
}

interface UnionCase {
  c: FlowCase;
  blocks: Set<FlowBlock>;
  fns: Set<string>;
}

function addCount(
  out: Record<string, FlowProfileCount>,
  block: FlowBlock,
  c: FlowCase,
  now: Date,
) {
  const one = countCases([c], now);
  const w = caseWeight(c);
  const cur = out[block] ?? { count: 0, overdue: 0, oldestDays: null };
  out[block] = {
    count: cur.count + w,
    overdue: cur.overdue + (one.overdue ? w : 0),
    oldestDays:
      one.oldestDays === null
        ? cur.oldestDays
        : Math.max(cur.oldestDays ?? 0, one.oldestDays),
  };
}

/** Refaz a conta de todos os perfis e grava. `base`: um login da Wellmix. */
export async function rebuildFlowProfiles(
  base: User,
  now: Date = new Date(),
): Promise<FlowProfiles> {
  const { buildViewUser } = await import("./profile-view");
  const { listAccessProfiles } = await import("./partner-access");
  const { loadFunctionDefs } = await import("./team-functions");
  const { flowCasesFor } = await import("./flow");
  const [defs, external] = await Promise.all([
    loadFunctionDefs(),
    listAccessProfiles(),
  ]);
  const functions = defs.filter((d) => !d.archived).map((d) => d.key);
  const known = new Set<string>(functions);
  const rows: FlowProfileRow[] = [];

  // Equipe: cada caso uma vez só, com as funções que o recebem.
  const union = new Map<string, UnionCase>();
  const collect = (cases: FlowCase[], fn: string | null) => {
    for (const [block, list] of casesByBlock(splitItems(cases)))
      for (const c of list) {
        const k = caseKey(c);
        const entry = union.get(k) ?? { c, blocks: new Set(), fns: new Set() };
        entry.blocks.add(block);
        if (fn) entry.fns.add(fn);
        union.set(k, entry);
      }
  };
  for (const fn of functions) {
    try {
      const lens = await buildViewUser(base, `fn:${fn}`);
      if (lens) collect(await flowCasesFor(lens), fn);
    } catch (error) {
      console.error(`[flow-profiles] função ${fn}`, error);
    }
  }
  // O que só o administrador recebe (ou ninguém da equipe ainda recebe).
  try {
    const admin = {
      ...base,
      role: "admin",
      partyId: null,
      functions: [],
    } as User;
    collect(await flowCasesFor(admin), null);
  } catch (error) {
    console.error("[flow-profiles] administrador", error);
  }
  const team = new Map<string, Record<string, FlowProfileCount>>();
  for (const { c, blocks, fns } of union.values()) {
    const owner =
      processOwner(c, blocks, fns, known) ??
      lowestFunction(fns) ??
      ADMIN_PROFILE;
    const counts = team.get(owner) ?? {};
    for (const block of blocks) addCount(counts, block, c, now);
    team.set(owner, counts);
  }
  for (const fn of functions) {
    const blocks = team.get(fn);
    if (blocks) rows.push({ key: `fn:${fn}`, group: "internal", blocks });
  }
  const adminBlocks = team.get(ADMIN_PROFILE);

  // De fora: cada perfil com as pendências dele.
  for (const p of external.filter((x) => x.type?.active !== false)) {
    try {
      const lens = await buildViewUser(base, p.key);
      if (!lens) continue;
      const blocks: Record<string, FlowProfileCount> = {};
      for (const [block, list] of casesByBlock(
        splitItems(await flowCasesFor(lens)),
      ))
        for (const c of list) addCount(blocks, block, c, now);
      if (Object.keys(blocks).length)
        rows.push({ key: p.key, group: "external", blocks });
    } catch (error) {
      console.error(`[flow-profiles] perfil ${p.key}`, error);
    }
  }
  if (adminBlocks)
    rows.push({ key: ADMIN_PROFILE, group: "admin", blocks: adminBlocks });
  const snapshot: FlowProfiles = {
    version: FLOW_PROFILES_VERSION,
    computedAt: now.toISOString(),
    validUntil: new Date(now.getTime() + VALID_MS).toISOString(),
    rows,
  };
  await writeSnapshot(snapshot);
  return snapshot;
}

async function writeSnapshot(snapshot: FlowProfiles) {
  const store = getStore();
  const row = {
    id: FLOW_PROFILES_KEY,
    key: FLOW_PROFILES_KEY,
    version: FLOW_PROFILES_VERSION,
    data: snapshot,
    validUntil: snapshot.validUntil,
    computedAt: snapshot.computedAt,
  };
  if (store.upsertMany) {
    await store.upsertMany("kpi_snapshots", [row]);
    return;
  }
  const { id, ...rest } = row;
  if (await store.get("kpi_snapshots", id))
    await store.update("kpi_snapshots", id, rest);
  else await store.create("kpi_snapshots", row);
}

/** Uma reconstrução por instância a cada minuto, depois da resposta. */
const REBUILD_EVERY_MS = 60_000;
let lastRebuild = Number.NEGATIVE_INFINITY;

function rebuildAfterResponse(base: User): boolean {
  const at = Date.now();
  if (at - lastRebuild < REBUILD_EVERY_MS) return true;
  try {
    after(async () => {
      try {
        await rebuildFlowProfiles(base, new Date());
      } catch (error) {
        console.error("[flow-profiles] reconstrução depois da resposta", error);
      }
    });
  } catch {
    return false;
  }
  lastRebuild = at;
  return true;
}

/**
 * As ações paradas por perfil, prontas. Vencida, devolve a última e refaz
 * depois da resposta; sem nenhuma ainda, nulo (a tela diz que está
 * calculando) e a conta roda depois da resposta. Fora de uma requisição
 * (testes, jobs), refaz antes de responder.
 */
export async function readFlowProfiles(
  base: User,
  now: Date = new Date(),
): Promise<FlowProfiles | null> {
  let row;
  try {
    row = await getStore().get("kpi_snapshots", FLOW_PROFILES_KEY);
  } catch (error) {
    if (isSchemaMissing(error)) return null;
    throw error;
  }
  const data = row?.data as FlowProfiles | undefined;
  const fresh =
    !!data &&
    data.version === FLOW_PROFILES_VERSION &&
    Date.parse(data.validUntil) > now.getTime();
  if (fresh) return data;
  if (rebuildAfterResponse(base))
    return data?.version === FLOW_PROFILES_VERSION ? data : null;
  return rebuildFlowProfiles(base, now);
}
