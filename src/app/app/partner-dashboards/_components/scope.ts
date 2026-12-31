import "server-only";

import { getStore, type Party, type User } from "@/lib/db";
import { isWellmix } from "@/lib/auth/permissions";
import { isProfileView, ownsParty } from "@/lib/auth/profile-view";
import {
  FINANCE_DIMS,
  isFinanceMetric,
  isPeriod,
  isViewCurrency,
  type Picks,
} from "@/lib/partner-finance";
import type { DashState } from "@/components/dash/dash-query";

export type Params = Record<string, string | string[] | undefined>;

export const one = (v: string | string[] | undefined) =>
  Array.isArray(v) ? v[0] : v;

const many = (v: string | string[] | undefined) =>
  (Array.isArray(v) ? v : v === undefined ? [] : [v])
    .filter((x) => x.length <= 80)
    .slice(0, 30);

/** Filtros por dimensão no endereço (só as dimensões da tela). */
export function readPicks(sp: Params, dims: readonly string[]): Picks {
  const out: Picks = {};
  for (const d of dims) {
    const keys = many(sp[d]);
    if (keys.length) out[d] = keys;
  }
  return out;
}

export const readFinanceState = (sp: Params): DashState => {
  const p = one(sp.p);
  const m = one(sp.m);
  const c = one(sp.c);
  return {
    period: isPeriod(p) ? p : "12m",
    metric: isFinanceMetric(m) ? m : "due",
    picks: readPicks(sp, FINANCE_DIMS),
    currency: isViewCurrency(c) ? c : "BRL",
  };
};

/**
 * De que empresa é a tela: a Wellmix escolhe (`?party=`) ou vê todas; o
 * parceiro vê só a dele, seja qual for o endereço. Na Visão por perfil, as
 * empresas do perfil (docs/PROFILE_VIEW.md).
 */
export async function dashboardParty(
  user: User,
  sp: Params,
): Promise<{ party: Party | null; choose: boolean }> {
  const asked = one(sp.party);
  const store = getStore();
  const get = (id: string) => store.get("parties", id).catch(() => null);
  if (isWellmix(user))
    return { party: asked ? await get(asked) : null, choose: true };
  if (isProfileView(user))
    return {
      party: asked && ownsParty(user, asked) ? await get(asked) : null,
      choose: true,
    };
  return {
    party: user.partyId ? await get(user.partyId) : null,
    choose: false,
  };
}
