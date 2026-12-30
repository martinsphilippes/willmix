import "server-only";

import { cache } from "@/lib/request-cache";
import { getStore, type User } from "@/lib/db";
import type { Translate } from "@/i18n";
import { attachAccess } from "@/lib/auth/access-cache";
import { accessFromFunctions, functionLabel } from "@/lib/auth/function-access";
import { testLoginId } from "@/lib/test-seed/base";
import { attachViewLens, VIEW_ID } from "@/lib/auth/profile-view";
import {
  baseRoleOf,
  gatePartnerFinance,
  resolveProfile,
} from "@/lib/partner-access";
import { partnerTypeCatalog, partnerTypeName } from "@/lib/partner-types";
import type { Party } from "@/lib/db/schema";
import {
  listAccessProfiles,
  loadPartnerAccess,
  partnerFinanceOpen,
} from "./partner-access";
import { listPartnerTypeRows } from "./partner-types";
import { loadFunctionDefs } from "./team-functions";

/*
 * Visão por perfil do administrador (docs/PROFILE_VIEW.md): os perfis que
 * ele pode escolher e o login "lente" de cada um (src/lib/auth/profile-view.ts).
 */

export interface ViewProfileOption {
  key: string;
  label: string;
  group: "internal" | "external";
}

/** Perfis da equipe (as funções ativas) e de fora (os da Gestão de telas). */
export async function listViewProfiles(
  t: Translate,
): Promise<ViewProfileOption[]> {
  const [defs, external] = await Promise.all([
    loadFunctionDefs(),
    listAccessProfiles(),
  ]);
  const internal = defs
    .filter((d) => !d.archived)
    .map((d): ViewProfileOption => ({
      key: `fn:${d.key}`,
      label: functionLabel(d.key, defs, (k) => t(k as never)),
      group: "internal",
    }));
  const outside = external
    .filter((p) => p.type?.active !== false)
    .map((p): ViewProfileOption => ({
      key: p.key,
      label: p.type
        ? partnerTypeName(p.type, t.locale)
        : t(`role.${p.role}` as never),
      group: "external",
    }));
  const byName = (a: ViewProfileOption, b: ViewProfileOption) =>
    a.label.localeCompare(b.label, t.locale);
  return [...internal.sort(byName), ...outside.sort(byName)];
}

/*
 * Parceiros de um perfil de fora. Nos perfis em que o papel já diz o tipo
 * (Cliente, Agência, Despachante…), qualquer parceiro serve (nulo). Nos que
 * entram como o Fornecedor (Fornecedor, Trading, Factory, GP e os tipos
 * criados no painel), só os cadastros daquele tipo, também os sem login.
 * Guardado por 5 minutos (os ~ mil fornecedores não mudam a cada página).
 */
const PARTIES_TTL_MS = 5 * 60_000;
const partyCache = new Map<
  string,
  { ids: ReadonlySet<string> | null; at: number }
>();

async function profileParties(
  key: string,
): Promise<ReadonlySet<string> | null> {
  const [kind, name] = key.split(":");
  if (kind === "role" && name !== "supplier") return null;
  const hit = partyCache.get(key);
  if (hit && Date.now() - hit.at < PARTIES_TTL_MS) return hit.ids;
  const store = getStore();
  let types: Party["type"][];
  let partnerTypeId: string | null = null;
  if (kind === "role") types = ["supplier"];
  else if (name === "trading") types = ["trading", "supplier_partner"];
  else if (name === "factory" || name === "gp") types = [name];
  else {
    const entry = partnerTypeCatalog(await listPartnerTypeRows()).find(
      (e) => e.profileKey === key,
    );
    if (!entry?.rowId) return new Set();
    types = ["partner"];
    partnerTypeId = entry.rowId;
  }
  const rows = store.listColumns
    ? await store.listColumns("parties", ["id", "partnerTypeId"], {
        filter: { type: types },
      })
    : await store.list("parties", { filter: { type: types } });
  const ids = new Set(
    rows
      .filter((p) => !partnerTypeId || p.partnerTypeId === partnerTypeId)
      .map((p) => p.id),
  );
  partyCache.set(key, { ids, at: Date.now() });
  return ids;
}

/** O perfil existe (função ativa ou perfil de fora conhecido)? */
async function knownKey(key: string): Promise<boolean> {
  if (key.startsWith("fn:")) {
    const defs = await loadFunctionDefs();
    return defs.some((d) => !d.archived && `fn:${d.key}` === key);
  }
  return (await listAccessProfiles()).some((p) => p.key === key);
}

/**
 * O login "lente" do perfil, para o administrador `admin` (nulo se o perfil
 * não existe mais). Mesmo papel, funções e telas do perfil; os dados são os
 * de todos do perfil (src/lib/auth/profile-view.ts).
 */
export const buildViewUser = cache(
  async (admin: User, key: string): Promise<User | null> => {
    if (!(await knownKey(key))) return null;
    // Com os logins de teste, ocultos das listas (docs/CARGA_TESTE.md).
    const users = await getStore().list("users", { includeTestLogins: true });
    // Carga de teste ligada: a lente age com o login e a empresa de teste do
    // perfil (só nos artefatos de teste; no real, o banco recusa).
    const actor = users.find((u) => u.id === testLoginId(key) && u.active);
    const base = {
      ...admin,
      id: actor?.id ?? VIEW_ID,
      email: `visao@${key.replace(/[^a-z0-9_-]/gi, "-")}`,
      name: admin.name,
      passwordHash: null,
      mustChangePassword: false,
      managerUserId: null,
    } as User;
    if (key.startsWith("fn:")) {
      const fn = key.slice(3);
      const user: User = {
        ...base,
        role: "operator",
        partyId: null,
        functions: [fn],
      };
      attachAccess(user, accessFromFunctions([fn], await loadFunctionDefs()));
      attachViewLens(user, {
        key,
        label: key,
        adminId: admin.id,
        partyIds: null,
        userIds: new Set(
          users
            .filter(
              (u) => u.role === "operator" && (u.functions ?? []).includes(fn),
            )
            .map((u) => u.id),
        ),
      });
      return user;
    }
    const role = baseRoleOf(key);
    const known = await profileParties(key);
    // A empresa de teste entra mesmo com a lista guardada antes da carga.
    const partyIds =
      known && actor?.partyId ? new Set([...known, actor.partyId]) : known;
    const user: User = {
      ...base,
      role,
      partyId: actor?.partyId ?? VIEW_ID,
      functions: [],
    };
    // O que o parceiro vê, com a chave do Financeiro das Configurações.
    const access = gatePartnerFinance(
      resolveProfile(await loadPartnerAccess(), key),
      await partnerFinanceOpen(),
    );
    attachAccess(user, {
      screens: [],
      actions: [],
      external: access.screens,
      menuHidden: access.menuHidden,
    });
    attachViewLens(user, {
      key,
      label: key,
      adminId: admin.id,
      partyIds,
      userIds: new Set(
        users
          .filter(
            (u) =>
              u.role === role &&
              (!partyIds || (!!u.partyId && partyIds.has(u.partyId))),
          )
          .map((u) => u.id),
      ),
    });
    return user;
  },
);
