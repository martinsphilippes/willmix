import "server-only";

import { cache } from "react";
import { getStore, type User } from "@/lib/db";
import { ForbiddenError, isAdmin } from "@/lib/auth/permissions";
import {
  ROLLOUT_AREA_KEYS,
  ROLLOUT_KEY,
  isPathReleased,
  rolloutFrom,
  type RolloutAreaKey,
  type RolloutState,
} from "@/lib/rollout";
import { setRawSetting } from "@/lib/settings";
import { audit } from "./audit";

/*
 * Go-live gradual (docs/GO_LIVE.md): a fase gravada em `settings.rollout`.
 * Lida uma vez por requisição; banco fora do ar = sem fase (nada escondido).
 */

async function read(): Promise<unknown> {
  const [row] = await getStore().list("settings", {
    filter: { key: ROLLOUT_KEY },
    limit: 1,
  });
  return row?.value ?? null;
}

/** A fase ligada, ou nulo (desligada). */
export const loadRollout = cache(async (): Promise<RolloutState | null> => {
  try {
    return rolloutFrom(await read());
  } catch (error) {
    console.error("loadRollout", error);
    return null;
  }
});

/** Para a tela das Configurações: o que está gravado, ligado ou não. */
export async function rolloutSetting(): Promise<RolloutState> {
  const value = (await read()) as { active?: unknown; areas?: unknown } | null;
  const on = rolloutFrom({ ...(value ?? {}), active: true });
  return { active: value?.active === true, areas: on?.areas ?? [] };
}

/** Grava a fase. Só o administrador. */
export async function saveRollout(
  user: User,
  next: { active: boolean; areas: string[] },
): Promise<RolloutState> {
  if (!isAdmin(user)) throw new ForbiddenError();
  const before = await rolloutSetting();
  const areas = ROLLOUT_AREA_KEYS.filter((key) => next.areas.includes(key));
  const state: RolloutState = { active: next.active, areas };
  await setRawSetting(ROLLOUT_KEY, state);
  await audit(
    user,
    "settings.rollout",
    "settings",
    ROLLOUT_KEY,
    state.active
      ? `Go-live gradual ligado: ${areas.join(", ") || "nenhuma área"}`
      : "Go-live gradual desligado: todas as telas voltam a seguir só as permissões",
    before,
    state,
  );
  return state;
}

/**
 * O endereço está liberado para este login na fase de agora? Para quem não
 * é o login da requisição (avisos e lembretes). Administrador: sempre.
 */
export async function releasedFor(
  user: Pick<User, "role">,
  link: string | null | undefined,
): Promise<boolean> {
  if (!link || isAdmin(user)) return true;
  const state = await loadRollout();
  return !state || isPathReleased(new Set(state.areas), user, link);
}

/** A área está liberada (ou a fase está desligada)? */
export async function areaReleased(area: RolloutAreaKey): Promise<boolean> {
  const state = await loadRollout();
  return !state || state.areas.includes(area);
}
