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
 * 10/12/2026; docs/FLOW_MENU.md, "Ações paradas por perfil"): em cada bloco,
 * quantas pendências estão com cada perfil (as funções da equipe, como
 * Gerente de produto e Comprador, e os perfis de fora, como Supplier e
 * Despachante). A conta é a mesma das Pendências de quem tem o perfil: o
 * login "lente" da Visão por perfil (docs/PROFILE_VIEW.md) de cada perfil,
 * com os casos do menu de cada passo do bloco. Uma pendência que duas funções
 * podem fazer conta nas duas. "Só o administrador": o que nenhuma função da
 * equipe recebe (ex.: criar o login do Supplier).
 *
 * Indicador pronto (docs/RESUMOS.md): a linha `kpi_snapshots` "flow-profiles"
 * vale por 10 minutos; vencida, a tela mostra a última e a conta é refeita
 * depois da resposta.
 */

export const FLOW_PROFILES_VERSION = 1;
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
const caseKey = (c: FlowCase) => `${c.kind}|${c.link}|${c.detail}`;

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

function blocksOf(
  byBlock: Map<FlowBlock, FlowCase[]>,
  now: Date,
): Record<string, FlowProfileCount> {
  const out: Record<string, FlowProfileCount> = {};
  for (const [block, list] of byBlock)
    if (list.length) out[block] = countCases(list, now);
  return out;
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
  const keys: Array<{ key: string; group: "internal" | "external" }> = [
    ...defs
      .filter((d) => !d.archived)
      .map((d) => ({ key: `fn:${d.key}`, group: "internal" as const })),
    ...external
      .filter((p) => p.type?.active !== false)
      .map((p) => ({ key: p.key, group: "external" as const })),
  ];
  const rows: FlowProfileRow[] = [];
  const teamSeen = new Set<string>();
  for (const { key, group } of keys) {
    try {
      const lens = await buildViewUser(base, key);
      if (!lens) continue;
      const byBlock = casesByBlock(await flowCasesFor(lens));
      if (group === "internal")
        for (const list of byBlock.values())
          for (const c of list) teamSeen.add(caseKey(c));
      const blocks = blocksOf(byBlock, now);
      if (Object.keys(blocks).length) rows.push({ key, group, blocks });
    } catch (error) {
      console.error(`[flow-profiles] perfil ${key}`, error);
    }
  }
  // Só o administrador: o que nenhuma função da equipe recebe.
  try {
    const admin = {
      ...base,
      role: "admin",
      partyId: null,
      functions: [],
    } as User;
    const byBlock = casesByBlock(await flowCasesFor(admin));
    for (const [block, list] of byBlock)
      byBlock.set(
        block,
        list.filter((c) => !teamSeen.has(caseKey(c))),
      );
    const blocks = blocksOf(byBlock, now);
    if (Object.keys(blocks).length)
      rows.push({ key: ADMIN_PROFILE, group: "admin", blocks });
  } catch (error) {
    console.error("[flow-profiles] administrador", error);
  }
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
