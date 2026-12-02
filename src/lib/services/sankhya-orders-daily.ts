import "server-only";

import { isAdmin } from "@/lib/auth/permissions";
import { getStore, type User } from "@/lib/db";
import { dataMode, supabaseEnv } from "@/lib/env";
import {
  getFullLoadProgress,
  resetFullLoad,
} from "@/lib/integrations/sankhya-full-load";
import type { FullLoadEntity } from "@/lib/integrations/sankhya-mapping";
import {
  getServerLoad,
  startServerLoad,
} from "@/lib/integrations/sankhya-load-queue";
import { readSetting, writeSetting } from "@/lib/integrations/sankhya-settings";
import { audit } from "./audit";
import { notify } from "./notifications";

/*
 * Carga diária dos pedidos do Sankhya (dono, 30/11/2026;
 * docs/SANKHYA_INTEGRACAO.md, seção 9.6). Encadeia sozinha o que era feito à
 * mão, na mesma ordem:
 *
 * 1. "copy": copia de novo as views de compra do Sankhya (cabeçalhos, itens,
 *    vínculos e tracks) pela fila da carga no servidor;
 * 2. "projection": o banco refaz o ensaio (`sankhya_projection`) a partir da
 *    cópia (função `sankhya_projection_refresh`, gerada do mesmo SQL de
 *    scripts/sankhya-projection.sql);
 * 3. "load": a carga dos pedidos no portal (`runOrdersLoadStep`), em passos.
 *
 * Começa pelo cron diário (`/api/jobs/sankhya-orders`) e anda pelo agendador
 * de 30 segundos que já move a fila (`/api/jobs/sankhya-load`). Se uma fase
 * falha ou passa do tempo, para ali: a seguinte nunca roda sobre uma cópia
 * pela metade, e os pedidos ficam como estavam.
 */

export const ORDERS_DAILY_KEY = "sankhya.ordersDaily";

/** As cópias que o ensaio dos pedidos de compra lê. */
export const DAILY_STAGE_ENTITIES: FullLoadEntity[] = [
  "stagePurchaseHeaders",
  "stagePurchaseItems",
  "stagePurchaseLinks",
  "stagePurchaseTracks",
];

const HOUR = 3_600_000;
/** A rodada inteira (cópia, ensaio e carga) não passa disto. */
const RUN_LIMIT_MS = 8 * HOUR;
/** O ensaio, no banco, não passa disto. */
const PROJECTION_LIMIT_MS = 30 * 60_000;
/** Tempo de cada passo da carga dentro da chamada de 60 s do agendador. */
const LOAD_STEP_MS = 22_000;

export type OrdersDailyPhase =
  "idle" | "copy" | "projection" | "load" | "done" | "failed";

export interface OrdersDailyState {
  phase: OrdersDailyPhase;
  /** Fase em que parou, quando falhou. */
  failedAt?: OrdersDailyPhase | null;
  startedAt: string | null;
  /** Quando a fase atual começou. */
  phaseAt: string | null;
  finishedAt: string | null;
  error: string | null;
  userId: string | null;
  /** A última rodada que chegou ao fim. */
  lastSuccessAt: string | null;
  /** O que a última carga fez (criados, atualizados, embarques). */
  lastResult?: { created: number; updated: number; containers: number } | null;
}

const EMPTY: OrdersDailyState = {
  phase: "idle",
  startedAt: null,
  phaseAt: null,
  finishedAt: null,
  error: null,
  userId: null,
  lastSuccessAt: null,
};

export async function getOrdersDaily(): Promise<OrdersDailyState> {
  return {
    ...EMPTY,
    ...((await readSetting<OrdersDailyState>(ORDERS_DAILY_KEY)) ?? {}),
  };
}

const running = (s: OrdersDailyState) =>
  s.phase === "copy" || s.phase === "projection" || s.phase === "load";

/** Quem roda a carga: o administrador da última carga, ou o primeiro ativo. */
async function runner(preferredId: string | null): Promise<User | null> {
  const store = getStore();
  const ok = (u: User | null) => (u && u.active && isAdmin(u) ? u : null);
  const preferred = preferredId
    ? ok(await store.get("users", preferredId))
    : null;
  if (preferred) return preferred;
  const admins = await store.list("users", { filter: { role: "admin" } });
  return (
    admins
      .filter((u) => u.active)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))[0] ?? null
  );
}

async function fail(state: OrdersDailyState, error: string) {
  const next: OrdersDailyState = {
    ...state,
    phase: "failed",
    failedAt: state.phase,
    error: error.slice(0, 300),
    finishedAt: new Date().toISOString(),
  };
  await writeSetting(ORDERS_DAILY_KEY, next);
  console.error("[sankhya-orders-daily]", state.phase, error);
  // Os administradores ficam sabendo: os marcos não foram atualizados hoje.
  await notify(
    { role: "admin" },
    {
      kind: "alert",
      inAppOnly: true,
      link: "/app/settings/sankhya?tab=orders#orders-load",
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

export type OrdersDailyStart =
  | { started: true }
  | { started: false; reason: "mode" | "running" | "busy" | "no_user" };

/** Começa a rodada do dia (cron). Não começa por cima de outra carga. */
export async function startOrdersDaily(
  now = Date.now(),
): Promise<OrdersDailyStart> {
  // O ensaio é refeito por uma função do banco de produção.
  if (dataMode() !== "supabase" || !supabaseEnv())
    return { started: false, reason: "mode" };
  const state = await getOrdersDaily();
  if (
    running(state) &&
    state.startedAt &&
    now - Date.parse(state.startedAt) < RUN_LIMIT_MS
  )
    return { started: false, reason: "running" };
  // Carga ligada à mão (fila do servidor ou a carga dos pedidos pela tela).
  const server = await getServerLoad();
  if (server.active) return { started: false, reason: "busy" };
  const { ORDERS_LOAD_KEY } = await import("./sankhya-orders-load");
  const manual = await readSetting<{ phase?: string; lockUntil?: string }>(
    ORDERS_LOAD_KEY,
  );
  if (manual?.lockUntil && Date.parse(manual.lockUntil) > now)
    return { started: false, reason: "busy" };
  const user = await runner(state.userId ?? server.userId);
  if (!user) return { started: false, reason: "no_user" };
  // Copia tudo de novo: o que mudou no Sankhya está em qualquer documento.
  for (const entity of DAILY_STAGE_ENTITIES) await resetFullLoad(entity);
  await startServerLoad(user, DAILY_STAGE_ENTITIES);
  const at = new Date(now).toISOString();
  await writeSetting(ORDERS_DAILY_KEY, {
    ...state,
    phase: "copy",
    failedAt: null,
    startedAt: at,
    phaseAt: at,
    finishedAt: null,
    error: null,
    userId: user.id,
  } satisfies OrdersDailyState);
  return { started: true };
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
export async function tickOrdersDaily(
  now = Date.now(),
): Promise<OrdersDailyState> {
  const state = await getOrdersDaily();
  if (!running(state)) return state;
  try {
    if (state.startedAt && now - Date.parse(state.startedAt) > RUN_LIMIT_MS)
      return await fail(state, "tempo esgotado");
    const phaseAt = state.phaseAt ? Date.parse(state.phaseAt) : now;
    const at = new Date(now).toISOString();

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
      await writeSetting(ORDERS_DAILY_KEY, next);
      return next;
    }

    const user = await runner(state.userId);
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
          console.error("[sankhya-orders-daily] tracks do portal", error),
        );
      await runOrdersLoadStep(user, { restart: true });
      const next = { ...state, phase: "load" as const, phaseAt: at };
      await writeSetting(ORDERS_DAILY_KEY, next);
      return next;
    }

    const progress = await runOrdersLoadStep(user, { budgetMs: LOAD_STEP_MS });
    if (progress.phase !== "done") return state;
    const next: OrdersDailyState = {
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
    await writeSetting(ORDERS_DAILY_KEY, next);
    await audit(
      user,
      "sankhya.ordersLoad",
      "settings",
      "sankhya",
      `Carga diária dos pedidos do Sankhya: ${progress.created} criados, ${progress.updated} atualizados, ${progress.containers} embarques`,
    );
    return next;
  } catch (error) {
    return fail(
      state,
      error instanceof Error ? error.message : String(error),
    ).catch(() => state);
  }
}
