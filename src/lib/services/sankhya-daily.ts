import "server-only";

import type { User } from "@/lib/db";
import { getStore } from "@/lib/db";
import { isConnectionCut } from "@/lib/db/supabase-store";
import { dataMode, supabaseEnv } from "@/lib/env";
import {
  getFullLoadProgress,
  resetFullLoad,
} from "@/lib/integrations/sankhya-full-load";
import type { FullLoadEntity } from "@/lib/integrations/sankhya-mapping";
import {
  getServerLoad,
  loadRunner,
  MAX_FAILURES,
  SERVER_LOAD_ORDER,
  startServerLoad,
  stopServerLoad,
} from "@/lib/integrations/sankhya-load-queue";
import { readSetting, writeSetting } from "@/lib/integrations/sankhya-settings";
import { sankhyaLoadOrdersHidden } from "@/lib/sankhya-origin";
import { audit } from "./audit";
import { notify } from "./notifications";

/*
 * Rodada diária do Sankhya (docs/SANKHYA.md, "Rodada diária"; pedidos em
 * docs/SANKHYA_INTEGRACAO.md, seção 9.6). Uma rodada só, num estado só, na
 * ordem em que era feito à mão:
 *
 * 0. "registry" (02/12/2026): os cadastros. Recomeça e carrega de novo, pela
 *    fila da carga no servidor, condições de pagamento, locais, fornecedores,
 *    vendedores, clientes, produtos e linhas, produto × fornecedor, saldos de
 *    estoque e caixas. Antes dos pedidos, porque o pedido aponta para o
 *    fornecedor e o produto do portal;
 * 1. "copy": copia de novo as views de compra do Sankhya (cabeçalhos, itens,
 *    vínculos e tracks) pela mesma fila;
 * 2. "projection": o banco refaz o ensaio (`sankhya_projection`) a partir da
 *    cópia (função `sankhya_projection_refresh`, gerada do mesmo SQL de
 *    scripts/sankhya-projection.sql);
 * 3. "load": a carga dos pedidos no portal (`runOrdersLoadStep`), em passos.
 *
 * Começa pelo cron diário (`/api/jobs/sankhya-daily`) e anda pelo agendador
 * de 30 segundos que já move a fila (`/api/jobs/sankhya-load`).
 *
 * Quando algo falha:
 * - um cadastro que não termina (cinco erros seguidos no Sankhya) fica de
 *   fora desta rodada, com o erro guardado e o aviso aos administradores; os
 *   outros cadastros e os pedidos seguem, com o que o portal já tinha dele;
 * - nos pedidos, a fase que falha ou passa do tempo para a rodada: a
 *   seguinte nunca roda sobre uma cópia pela metade, e os pedidos ficam como
 *   estavam.
 */

/**
 * Chave do estado em `settings`. O nome é de quando a rodada só tinha os
 * pedidos (30/11/2026); ficou, porque o agendador do banco lê esta chave.
 */
export const SANKHYA_DAILY_KEY = "sankhya.ordersDaily";

/**
 * Os cadastros da rodada, na ordem da fila. Ficam de fora: o histórico
 * antigo de notas (`orders`, desligado), as cópias de venda (só análise) e
 * as fotos, que têm a passada delas (`scheduleImageRefresh`, depois da
 * rodada, para não segurar os pedidos).
 */
const REGISTRY = new Set<FullLoadEntity>([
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
export const DAILY_REGISTRY_ENTITIES: FullLoadEntity[] =
  SERVER_LOAD_ORDER.filter((e) => REGISTRY.has(e));

/** As cópias que o ensaio dos pedidos de compra lê. */
export const DAILY_STAGE_ENTITIES: FullLoadEntity[] = [
  "stagePurchaseHeaders",
  "stagePurchaseItems",
  "stagePurchaseLinks",
  "stagePurchaseTracks",
];

const HOUR = 3_600_000;
/** A rodada inteira (cadastros, cópia, ensaio e carga) não passa disto. */
const RUN_LIMIT_MS = 10 * HOUR;
/** Os cadastros não passam disto (a carga inteira leva umas 2 h 30). */
const REGISTRY_LIMIT_MS = 4 * HOUR;
/** O ensaio, no banco, não passa disto. */
const PROJECTION_LIMIT_MS = 30 * 60_000;
/** Tempo de cada passo da carga dentro da chamada de 60 s do agendador. */
const LOAD_STEP_MS = 22_000;
/**
 * Conexão que caiu no meio de um passo (Supabase ou Sankhya, "fetch failed",
 * tempo esgotado da chamada): o passo tenta de novo no próximo tique, sem
 * parar a rodada, até este número de vezes seguidas (04/12/2026: a carga
 * parou em 90% por uma conexão só).
 */
export const DAILY_RETRY_LIMIT = 3;

export type SankhyaDailyPhase =
  "idle" | "registry" | "copy" | "projection" | "load" | "done" | "failed";

export interface DailyRegistryState {
  startedAt: string | null;
  finishedAt: string | null;
  /** Cadastros que não terminaram nesta rodada, com o erro de cada um. */
  failed: { entity: FullLoadEntity; error: string }[];
}

export interface SankhyaDailyState {
  phase: SankhyaDailyPhase;
  /** Fase em que parou, quando falhou. */
  failedAt?: SankhyaDailyPhase | null;
  startedAt: string | null;
  /** Quando a fase atual começou. */
  phaseAt: string | null;
  finishedAt: string | null;
  error: string | null;
  userId: string | null;
  /** A última rodada que chegou ao fim (com os pedidos carregados). */
  lastSuccessAt: string | null;
  /** O que a última carga fez (criados, atualizados, embarques). */
  lastResult?: { created: number; updated: number; containers: number } | null;
  /** Os cadastros desta rodada (ausente na rodada só dos pedidos). */
  registry?: DailyRegistryState | null;
  /** A última rodada em que todos os cadastros terminaram. */
  lastRegistryAt?: string | null;
  /** Quedas de conexão seguidas no passo atual (`DAILY_RETRY_LIMIT`). */
  retries?: number;
}

const EMPTY: SankhyaDailyState = {
  phase: "idle",
  startedAt: null,
  phaseAt: null,
  finishedAt: null,
  error: null,
  userId: null,
  lastSuccessAt: null,
};

export async function getSankhyaDaily(): Promise<SankhyaDailyState> {
  return {
    ...EMPTY,
    ...((await readSetting<SankhyaDailyState>(SANKHYA_DAILY_KEY)) ?? {}),
  };
}

export const dailyRunning = (s: Pick<SankhyaDailyState, "phase">) =>
  s.phase === "registry" ||
  s.phase === "copy" ||
  s.phase === "projection" ||
  s.phase === "load";

const LOAD_TAB = "/app/settings/sankhya?tab=load#daily";
const ORDERS_TAB = "/app/settings/sankhya?tab=load#orders-load";

async function fail(state: SankhyaDailyState, error: string) {
  const next: SankhyaDailyState = {
    ...state,
    phase: "failed",
    failedAt: state.phase,
    error: error.slice(0, 300),
    finishedAt: new Date().toISOString(),
  };
  await writeSetting(SANKHYA_DAILY_KEY, next);
  console.error("[sankhya-daily]", state.phase, error);
  // Os administradores ficam sabendo: os marcos não foram atualizados hoje.
  await notify(
    { role: "admin" },
    {
      kind: "alert",
      inAppOnly: true,
      link: state.phase === "registry" ? LOAD_TAB : ORDERS_TAB,
      text: (t) => ({
        subject: t("sankhyaOrders.daily.notify.subject"),
        body: t("sankhyaOrders.daily.notify.body", {
          phase: t(
            `sankhyaOrders.daily.phase.${state.phase}` as "sankhyaOrders.daily.phase.copy",
          ),
          error: error.slice(0, 200),
        }),
      }),
    },
  ).catch(() => undefined);
  return next;
}

/** A carga dos pedidos está rodando pela tela (trava dela). */
async function manualOrdersLoad(now: number) {
  const { ORDERS_LOAD_KEY } = await import("./sankhya-orders-load");
  const manual = await readSetting<{ lockUntil?: string }>(ORDERS_LOAD_KEY);
  return !!manual?.lockUntil && Date.parse(manual.lockUntil) > now;
}

/** Fase "copy": copia tudo de novo (o que mudou está em qualquer documento). */
async function beginCopy(
  state: SankhyaDailyState,
  user: User,
  now: number,
): Promise<SankhyaDailyState> {
  const at = new Date(now).toISOString();
  // Pedidos do Sankhya fora do portal (dono, 15/12/2026;
  // src/lib/sankhya-origin.ts): a rodada fecha nos cadastros, sem copiar as
  // views de compra nem carregar pedidos.
  if (sankhyaLoadOrdersHidden()) {
    const done: SankhyaDailyState = {
      ...state,
      phase: "done",
      phaseAt: at,
      finishedAt: at,
      lastSuccessAt: at,
      error: null,
      lastResult: null,
    };
    await writeSetting(SANKHYA_DAILY_KEY, done);
    return done;
  }
  const next: SankhyaDailyState = { ...state, phase: "copy", phaseAt: at };
  if (await manualOrdersLoad(now))
    return fail(next, "a carga dos pedidos está rodando pela tela");
  for (const entity of DAILY_STAGE_ENTITIES) await resetFullLoad(entity);
  await startServerLoad(user, DAILY_STAGE_ENTITIES, { auto: true });
  await writeSetting(SANKHYA_DAILY_KEY, next);
  return next;
}

export type SankhyaDailyStart =
  | { started: true; phase: "registry" | "copy" }
  | { started: false; reason: "mode" | "running" | "busy" | "no_user" };

/**
 * Começa a rodada do dia (cron, ou o botão "Rodar agora" do administrador).
 * Não começa por cima de outra carga. Com `registry: false`, só os pedidos.
 */
export async function startSankhyaDaily(
  now = Date.now(),
  {
    registry = true,
    by = null,
  }: {
    registry?: boolean;
    /** O administrador que apertou "Rodar agora" (o cron não tem pessoa). */
    by?: User | null;
  } = {},
): Promise<SankhyaDailyStart> {
  // O ensaio é refeito por uma função do banco de produção.
  if (dataMode() !== "supabase" || !supabaseEnv())
    return { started: false, reason: "mode" };
  const state = await getSankhyaDaily();
  if (
    dailyRunning(state) &&
    state.startedAt &&
    now - Date.parse(state.startedAt) < RUN_LIMIT_MS
  )
    return { started: false, reason: "running" };
  // Carga ligada à mão (fila do servidor ou a carga dos pedidos pela tela).
  const server = await getServerLoad();
  if (server.active) return { started: false, reason: "busy" };
  if (await manualOrdersLoad(now)) return { started: false, reason: "busy" };
  const user = await loadRunner(by?.id ?? state.userId ?? server.userId);
  if (!user) return { started: false, reason: "no_user" };
  const at = new Date(now).toISOString();
  const fresh: SankhyaDailyState = {
    ...state,
    phase: "registry",
    failedAt: null,
    retries: 0,
    startedAt: at,
    phaseAt: at,
    finishedAt: null,
    error: null,
    userId: user.id,
    registry: null,
  };
  if (!registry) {
    const next = await beginCopy(fresh, user, now);
    return next.phase === "copy" || next.phase === "done"
      ? { started: true, phase: "copy" }
      : { started: false, reason: "busy" };
  }
  // Recomeça cada cadastro: a carga lê o Sankhya inteiro de novo (cria o que
  // nasceu lá e atualiza o que mudou).
  for (const entity of DAILY_REGISTRY_ENTITIES) await resetFullLoad(entity);
  await startServerLoad(user, DAILY_REGISTRY_ENTITIES, { auto: true });
  await writeSetting(SANKHYA_DAILY_KEY, {
    ...fresh,
    registry: { startedAt: at, finishedAt: null, failed: [] },
  } satisfies SankhyaDailyState);
  return { started: true, phase: "registry" };
}

/**
 * Fase "registry" com a fila parada: ou terminou, ou um cadastro falhou
 * (fica de fora e os outros seguem), ou alguém parou a fila (para a rodada).
 */
async function tickRegistry(
  state: SankhyaDailyState,
  user: User,
  now: number,
): Promise<SankhyaDailyState> {
  const at = new Date(now).toISOString();
  const registry: DailyRegistryState = state.registry ?? {
    startedAt: state.phaseAt,
    finishedAt: null,
    failed: [],
  };
  const failed = [...registry.failed];
  const left = async () => {
    const out: FullLoadEntity[] = [];
    for (const entity of DAILY_REGISTRY_ENTITIES)
      if (
        !failed.some((f) => f.entity === entity) &&
        !(await getFullLoadProgress(entity)).done
      )
        out.push(entity);
    return out;
  };
  const server = await getServerLoad();
  const phaseAt = state.phaseAt ? Date.parse(state.phaseAt) : now;
  const late = now - phaseAt > REGISTRY_LIMIT_MS;
  if (server.active && !late) return state;

  let pending = await left();
  if (pending.length && late) {
    // Passou do tempo: o que falta fica para a rodada de amanhã.
    if (server.active) await stopServerLoad(user);
    for (const entity of pending)
      failed.push({ entity, error: "tempo esgotado" });
    pending = [];
  }
  if (pending.length) {
    if (server.lastError === "no_user")
      return fail(state, "sem administrador ativo");
    // Sem os cinco erros seguidos, a fila não parou sozinha.
    if (server.failures < MAX_FAILURES)
      return fail(state, "a carga dos cadastros foi parada à mão");
    const culprit = pending.find((e) => e === server.queue[0]) ?? pending[0];
    failed.push({
      entity: culprit,
      error: (server.lastError ?? "erro no Sankhya").slice(0, 300),
    });
    console.error("[sankhya-daily] registry", culprit, server.lastError);
    pending = pending.filter((e) => e !== culprit);
    if (pending.length) {
      // Os outros seguem sem ele.
      await startServerLoad(user, pending, { auto: true });
      const next = { ...state, registry: { ...registry, failed } };
      await writeSetting(SANKHYA_DAILY_KEY, next);
      return next;
    }
  }

  // Duas chamadas do agendador no mesmo instante: só uma fecha os cadastros.
  if ((await getSankhyaDaily()).phase !== "registry") return getSankhyaDaily();
  const done: SankhyaDailyState = {
    ...state,
    registry: { ...registry, failed, finishedAt: at },
    lastRegistryAt: failed.length ? (state.lastRegistryAt ?? null) : at,
  };
  await audit(
    user,
    "sankhya.dailyRegistry",
    "settings",
    "sankhya",
    `Carga diária dos cadastros do Sankhya: ${DAILY_REGISTRY_ENTITIES.length - failed.length} de ${DAILY_REGISTRY_ENTITIES.length} cadastros atualizados${failed.length ? `; não terminaram: ${failed.map((f) => f.entity).join(", ")}` : ""}`,
  );
  if (failed.length)
    await notify(
      { role: "admin" },
      {
        kind: "alert",
        inAppOnly: true,
        link: LOAD_TAB,
        text: (t) => ({
          subject: t("sankhyaLoad.daily.notify.subject"),
          body: t("sankhyaLoad.daily.notify.body", {
            list: failed
              .map(
                (f) =>
                  `${t(`sankhyaLoad.full.entity.${f.entity}` as "sankhyaLoad.full.entity.partners")} (${f.error.slice(0, 120)})`,
              )
              .join("; "),
          }),
        }),
      },
    ).catch(() => undefined);
  // O lote de cada fornecedor, conferido com a planilha do dono.
  await import("./supplier-lot")
    .then((m) => m.refreshSupplierLots())
    .catch((error) => console.error("[sankhya-daily] lote", error));
  // Os pedidos vêm em seguida, mesmo com um cadastro de fora.
  return beginCopy(done, user, now);
}

/** Pede ao banco para refazer o ensaio (roda lá, fora desta chamada). */
async function requestProjection() {
  const env = supabaseEnv();
  if (!env) throw new Error("supabase_env");
  const res = await fetch(`${env.url}/rest/v1/rpc/sankhya_projection_start`, {
    method: "POST",
    headers: {
      apikey: env.key,
      Authorization: `Bearer ${env.key}`,
      "Content-Type": "application/json",
    },
    body: "{}",
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok)
    throw new Error(`projection_start ${res.status} ${await res.text()}`);
}

/** Quando o ensaio foi montado pela última vez. */
async function projectionAt(): Promise<number> {
  const [row] = await getStore().list("sankhya_projection", {
    orderBy: "computedAt",
    direction: "desc",
    limit: 1,
  });
  const at = (row as { computedAt?: string | null } | undefined)?.computedAt;
  return at ? Date.parse(at) : 0;
}

/**
 * Um passo da rodada do dia (agendador de 30 s, com a fila do servidor
 * parada). Sem rodada em andamento, não faz nada.
 */
export async function tickSankhyaDaily(
  now = Date.now(),
): Promise<SankhyaDailyState> {
  const state = await getSankhyaDaily();
  if (!dailyRunning(state)) return state;
  const result = await tickPhase(state, now);
  // Passo que andou depois de uma queda: zera a contagem.
  if (state.retries && result.retries === state.retries) {
    const next = {
      ...result,
      retries: 0,
      error: result.phase === "failed" ? result.error : null,
    };
    await writeSetting(SANKHYA_DAILY_KEY, next);
    return next;
  }
  return result;
}

/** Erro de conexão que vale tentar de novo no próximo tique. */
export function transientDailyError(error: unknown): boolean {
  if (isConnectionCut(error)) return true;
  const name = (error as { name?: string } | null)?.name;
  return name === "TimeoutError" || name === "AbortError";
}

async function tickPhase(
  state: SankhyaDailyState,
  now: number,
): Promise<SankhyaDailyState> {
  try {
    if (state.startedAt && now - Date.parse(state.startedAt) > RUN_LIMIT_MS)
      return await fail(state, "tempo esgotado");
    const phaseAt = state.phaseAt ? Date.parse(state.phaseAt) : now;
    const at = new Date(now).toISOString();

    if (state.phase === "registry") {
      const user = await loadRunner(state.userId);
      if (!user) return await fail(state, "sem administrador ativo");
      return await tickRegistry(state, user, now);
    }

    if (state.phase === "copy") {
      const server = await getServerLoad();
      if (server.active) return state;
      const progress = await Promise.all(
        DAILY_STAGE_ENTITIES.map((e) => getFullLoadProgress(e)),
      );
      // A fila parou sem terminar (falhas seguidas no Sankhya, ou parada à
      // mão): o ensaio não é refeito sobre uma cópia pela metade.
      if (!progress.every((p) => p.done))
        return await fail(state, server.lastError ?? "cópia interrompida");
      await requestProjection();
      const next = { ...state, phase: "projection" as const, phaseAt: at };
      await writeSetting(SANKHYA_DAILY_KEY, next);
      return next;
    }

    const user = await loadRunner(state.userId);
    if (!user) return await fail(state, "sem administrador ativo");
    const { runOrdersLoadStep } = await import("./sankhya-orders-load");

    if (state.phase === "projection") {
      if ((await projectionAt()) <= phaseAt) {
        if (now - phaseAt > PROJECTION_LIMIT_MS)
          return await fail(state, "o ensaio não terminou no banco");
        return state;
      }
      // Pedidos que o portal incluiu no Sankhya e ficaram sem o track lido:
      // lê de novo antes da carga. Se o Sankhya não responde, a carga segue
      // (ela reconhece o pedido do portal também pelo NUNOTA) e a falha fica
      // no log; o job diário e o "Enviar ao Sankhya de novo" tentam outra vez.
      await import("./inquiry-order")
        .then((m) => m.refreshPortalTracks())
        .catch((error) =>
          console.error("[sankhya-daily] tracks do portal", error),
        );
      await runOrdersLoadStep(user, { restart: true });
      const next = { ...state, phase: "load" as const, phaseAt: at };
      await writeSetting(SANKHYA_DAILY_KEY, next);
      return next;
    }

    const progress = await runOrdersLoadStep(user, { budgetMs: LOAD_STEP_MS });
    if (progress.phase !== "done") return state;
    const next: SankhyaDailyState = {
      ...state,
      phase: "done",
      phaseAt: at,
      finishedAt: at,
      lastSuccessAt: at,
      error: null,
      lastResult: {
        created: progress.created,
        updated: progress.updated,
        containers: progress.containers,
      },
    };
    await writeSetting(SANKHYA_DAILY_KEY, next);
    await audit(
      user,
      "sankhya.ordersLoad",
      "settings",
      "sankhya",
      `Carga diária dos pedidos do Sankhya: ${progress.created} criados, ${progress.updated} atualizados, ${progress.containers} embarques`,
    );
    return next;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const retries = (state.retries ?? 0) + 1;
    if (transientDailyError(error) && retries <= DAILY_RETRY_LIMIT) {
      console.error(
        "[sankhya-daily] queda de conexão, tenta de novo",
        state.phase,
        error,
      );
      const next = { ...state, retries, error: message.slice(0, 300) };
      return writeSetting(SANKHYA_DAILY_KEY, next)
        .then(() => next)
        .catch(() => state);
    }
    return fail(state, message).catch(() => state);
  }
}
