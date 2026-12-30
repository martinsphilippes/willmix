import "server-only";
import { listByIds } from "@/lib/db/lookup";
import { cache } from "@/lib/request-cache";
import { ForbiddenError, isAdmin } from "@/lib/auth/permissions";
import { getStore, type Party, type User } from "@/lib/db";
import { canonicalPartyType, FEATURED_PARTY_TYPES } from "@/lib/party-types";
import {
  EXTERNAL_ROLES,
  changesKey,
  copyPreview,
  copyScreens,
  diffProfiles,
  type CopyPreviewRow,
  isProfileKey,
  resetProfile,
  resolveProfile,
  setProfileScreens,
  type PartnerAccessConfig,
  type ProfileAccess,
  type ScreenChange,
  ANY_PROFILE_EXTRAS,
  gatePartnerFinance,
  hasProfileExtras,
} from "@/lib/partner-access";
import {
  PARTNER_LOGIN_ROLE,
  loginTypeLabel,
  partnerTypeCatalog,
  type PartnerTypeEntry,
} from "@/lib/partner-types";
import type { Locale } from "@/lib/db/schema";
import { audit } from "./audit";
import { listPartnerTypeRows } from "./partner-types";

/*
 * Gestão de telas dos logins externos (docs/PARTNER_ACCESS.md). A
 * configuração fica em `settings` (chave `partnerAccess`), um perfil por
 * chave. Só o administrador muda; cada mudança vai para a auditoria com
 * antes, depois, origem e destino. A sessão lê a cada requisição: o que foi
 * revogado deixa de abrir na operação seguinte.
 */

export const PARTNER_ACCESS_KEY = "partnerAccess";

async function readConfig(): Promise<{
  id: string | null;
  config: PartnerAccessConfig;
}> {
  const [row] = await getStore().list("settings", {
    filter: { key: PARTNER_ACCESS_KEY },
    limit: 1,
  });
  const value = row?.value;
  return {
    id: row?.id ?? null,
    config:
      value && typeof value === "object" && !Array.isArray(value)
        ? (value as PartnerAccessConfig)
        : {},
  };
}

/** A configuração em uso (uma leitura por requisição). */
export const loadPartnerAccess = cache(
  async (): Promise<PartnerAccessConfig> => (await readConfig()).config,
);

/**
 * A chave "Financeiro com a Wellmix para os parceiros" (Configurações, aba
 * Acesso). Sem nada gravado ou com a leitura falhando, fica fechado.
 */
export const partnerFinanceOpen = cache(async (): Promise<boolean> => {
  try {
    const [row] = await getStore().list("settings", {
      filter: { key: "partnerFinanceOpen" },
      limit: 1,
    });
    return row?.value === true;
  } catch (error) {
    console.error("partnerFinanceOpen", error);
    return false;
  }
});

/*
 * O cadastro e o catálogo de tipos do login da requisição: a sessão (perfil
 * de telas) e o rótulo embaixo do nome leem os mesmos, uma vez só por página.
 */
const loginParty = cache((id: string) => getStore().get("parties", id));
const loginTypeRows = cache(() => listPartnerTypeRows());

/** Perfil de telas do parceiro: o do tipo (novos) ou nulo (vale o do papel). */
async function partyProfileKey(party: Party | null): Promise<string | null> {
  if (!party) return null;
  // Supplier antigo (`supplier_partner`) entra no perfil do Supplier/Trading.
  const type = canonicalPartyType(party.type);
  if (FEATURED_PARTY_TYPES.includes(type)) return `type:${type}`;
  if (party.type !== "partner" || !party.partnerTypeId) return null;
  const entry = partnerTypeCatalog(await loginTypeRows()).find(
    (e) => e.rowId === party.partnerTypeId,
  );
  return entry?.profileKey ?? null;
}

/** Perfil de um login externo (para a sessão e para a visão por usuário). */
export async function profileKeyOfUser(
  user: Pick<User, "role" | "partyId">,
): Promise<string> {
  const party = user.partyId ? await loginParty(user.partyId) : null;
  return (await partyProfileKey(party)) ?? `role:${user.role}`;
}

/**
 * Nome do tipo do parceiro de um login que entra com o papel do Fornecedor
 * mas é de outro tipo (Trading, Factory, Supplier, GP ou tipo criado no
 * painel), no idioma pedido e com o nome que o administrador deu ao tipo.
 * Nulo: vale o nome do papel (o próprio Fornecedor, cliente, agência...).
 * É o que aparece embaixo do nome dele no menu (`loginTypeLabel`).
 */
export async function partnerTypeLabelOf(
  user: Pick<User, "role" | "partyId">,
  locale: Locale,
): Promise<string | null> {
  if (user.role !== PARTNER_LOGIN_ROLE || !user.partyId) return null;
  const party = await loginParty(user.partyId);
  // Fornecedor de verdade: o nome do papel, sem ler o catálogo de tipos.
  if (!party || party.type === "supplier" || party.type === "customer")
    return null;
  return loginTypeLabel(
    user.role,
    party,
    partnerTypeCatalog(await loginTypeRows()),
    locale,
  );
}

/**
 * Telas do login externo pela Gestão de telas. Nulo = nada foi mudado para o
 * perfil dele: vale o padrão de fábrica do papel. Sem nada gravado, só o
 * login que entra como o Fornecedor custa uma leitura a mais (o cadastro
 * dele, para saber se é de um tipo com tela extra de fábrica).
 */
export async function externalAccessFor(
  user: Pick<User, "role" | "partyId">,
): Promise<{ screens: string[]; menuHidden: string[] } | null> {
  const [config, financeOpen] = await Promise.all([
    loadPartnerAccess(),
    partnerFinanceOpen(),
  ]);
  // Tipos novos (Trading...) entram como o Fornecedor e podem ter tela de
  // fábrica além das do papel (o Booking do Trading): aí o tipo conta mesmo
  // sem nada gravado.
  const mayHaveExtras = ANY_PROFILE_EXTRAS && user.role === PARTNER_LOGIN_ROLE;
  // Com o Financeiro fechado aos parceiros, o padrão de fábrica muda: o
  // perfil sempre se resolve aqui.
  if (financeOpen && !Object.keys(config).length && !mayHaveExtras) return null;
  const key = await profileKeyOfUser(user);
  if (financeOpen && !config[key] && !hasProfileExtras(key)) return null;
  const access = gatePartnerFinance(resolveProfile(config, key), financeOpen);
  return { screens: access.screens, menuHidden: access.menuHidden };
}

export interface AccessProfileInfo {
  key: string;
  kind: "role" | "type";
  /** Papel (para o nome traduzido) ou a entrada do catálogo de tipos. */
  role: string | null;
  type: PartnerTypeEntry | null;
  /**
   * O tipo de parceiro cujos logins usam este perfil (link "Editar tipo",
   * dono, 16/11/2026): o próprio tipo nos perfis de tipo; nos papéis, o tipo
   * de fábrica do mesmo nome (Agência, Despachante…). Nulo em Cliente e
   * Fornecedor, que não são tipos de parceiro.
   */
  partnerType: PartnerTypeEntry | null;
  access: ProfileAccess;
  /** Logins ativos que usam o perfil (quem a mudança afeta). */
  users: number;
}

/** Todos os perfis administráveis: os papéis externos e os tipos com login. */
export async function listAccessProfiles(): Promise<AccessProfileInfo[]> {
  const store = getStore();
  const [config, rows, users] = await Promise.all([
    loadPartnerAccess(),
    listPartnerTypeRows(),
    store.list("users"),
  ]);
  // Só as empresas dos logins (antes: a tabela inteira, ~32 mil).
  const parties = await listByIds(
    store,
    "parties",
    users.map((u) => u.partyId),
  );
  const catalog = partnerTypeCatalog(rows);
  const typed = catalog.filter((e) => e.profileKey?.startsWith("type:"));
  const partyOf = new Map(parties.map((p) => [p.id, p]));
  const keyOfParty = (p: Party | undefined) => {
    if (!p) return null;
    if (FEATURED_PARTY_TYPES.includes(p.type)) return `type:${p.type}`;
    if (p.type === "partner")
      return typed.find((e) => e.rowId === p.partnerTypeId)?.profileKey ?? null;
    return null;
  };
  const count = new Map<string, number>();
  for (const u of users) {
    if (!u.active || u.role === "admin" || u.role === "operator") continue;
    const key =
      keyOfParty(u.partyId ? partyOf.get(u.partyId) : undefined) ??
      `role:${u.role}`;
    count.set(key, (count.get(key) ?? 0) + 1);
  }
  const info = (
    key: string,
    kind: "role" | "type",
    role: string | null,
    type: PartnerTypeEntry | null,
  ): AccessProfileInfo => ({
    key,
    kind,
    role,
    type,
    partnerType: catalog.find((e) => e.profileKey === key) ?? null,
    access: resolveProfile(config, key),
    users: count.get(key) ?? 0,
  });
  return [
    ...typed.map((e) => info(e.profileKey as string, "type", null, e)),
    ...EXTERNAL_ROLES.map((r) => info(`role:${r}`, "role", r, null)),
  ];
}

function assertAdmin(user: User) {
  if (!isAdmin(user)) throw new ForbiddenError();
}

async function knownProfile(key: string) {
  if (!isProfileKey(key)) throw new Error("partner_access_profile");
  const profiles = await listAccessProfiles();
  const found = profiles.find((p) => p.key === key);
  if (!found) throw new Error("partner_access_profile");
  return found;
}

async function write(
  user: User,
  action: string,
  summary: string,
  next: PartnerAccessConfig,
  detail: { profile: string; from?: string; changes: ScreenChange[] },
  before: ProfileAccess,
) {
  const store = getStore();
  const { id } = await readConfig();
  if (id) await store.update("settings", id, { value: next });
  else await store.create("settings", { key: PARTNER_ACCESS_KEY, value: next });
  await audit(
    user,
    action,
    "partner_access",
    detail.profile,
    summary,
    { screens: before.screens, menuHidden: before.menuHidden },
    {
      ...(detail.from ? { from: detail.from } : {}),
      to: detail.profile,
      screens: resolveProfile(next, detail.profile).screens,
      menuHidden: resolveProfile(next, detail.profile).menuHidden,
      changes: detail.changes,
    },
  );
}

const summarize = (changes: ScreenChange[]) =>
  changes.map((c) => `${c.change}:${c.screen}`).join(", ") || "sem mudança";

/** Conceder pelo catálogo: as telas que o perfil abre e as fora do menu. */
export async function saveProfileScreens(
  user: User,
  profileKey: string,
  input: { screens: string[]; menuHidden: string[] },
): Promise<ScreenChange[]> {
  assertAdmin(user);
  await knownProfile(profileKey);
  const { config } = await readConfig();
  const before = resolveProfile(config, profileKey);
  const next = setProfileScreens(config, profileKey, input);
  const changes = diffProfiles(before, resolveProfile(next, profileKey));
  await write(
    user,
    "partner_access.set",
    `Gestão de telas: ${profileKey} (${summarize(changes)})`,
    next,
    { profile: profileKey, changes },
    before,
  );
  return changes;
}

/** Prévia da cópia: o que entra, sai ou muda no destino, sem gravar. */
export async function previewCopy(
  from: string,
  to: string,
  screens: string[],
  mode: "add" | "replace",
): Promise<ScreenChange[]> {
  const { config } = await readConfig();
  const next = copyScreens(config, from, to, screens, mode);
  return diffProfiles(resolveProfile(config, to), resolveProfile(next, to));
}

/**
 * Prévia da cópia tela a tela (painel "Copiar acesso"): o valor atual do
 * destino e o que será gravado em "Abre" e "No menu", lidos do servidor.
 */
export async function previewCopyRows(
  from: string,
  to: string,
  screens: string[],
  mode: "add" | "replace",
): Promise<{ rows: CopyPreviewRow[]; changes: ScreenChange[] }> {
  const { config } = await readConfig();
  return copyPreview(config, from, to, screens, mode);
}

/**
 * Copiar acesso à tela, de um perfil para outro (em qualquer direção).
 * `expect`: as mudanças mostradas na prévia (changesKey). Se a configuração
 * mudou depois da prévia, nada é gravado (partner_access_stale): o que se
 * aplica é sempre o que se viu.
 */
export async function copyProfileScreens(
  user: User,
  from: string,
  to: string,
  screens: string[],
  mode: "add" | "replace",
  expect?: string,
): Promise<ScreenChange[]> {
  assertAdmin(user);
  await knownProfile(from);
  await knownProfile(to);
  const { config } = await readConfig();
  const before = resolveProfile(config, to);
  const next = copyScreens(config, from, to, screens, mode);
  const changes = diffProfiles(before, resolveProfile(next, to));
  if (expect !== undefined && changesKey(changes) !== expect)
    throw new Error("partner_access_stale");
  await write(
    user,
    "partner_access.copy",
    `Gestão de telas: cópia ${from} → ${to} (${summarize(changes)})`,
    next,
    { profile: to, from, changes },
    before,
  );
  return changes;
}

/** Volta o perfil ao padrão de fábrica. */
export async function resetProfileScreens(user: User, profileKey: string) {
  assertAdmin(user);
  await knownProfile(profileKey);
  const { config } = await readConfig();
  const before = resolveProfile(config, profileKey);
  const next = resetProfile(config, profileKey);
  const changes = diffProfiles(before, resolveProfile(next, profileKey));
  await write(
    user,
    "partner_access.reset",
    `Gestão de telas: ${profileKey} voltou ao padrão (${summarize(changes)})`,
    next,
    { profile: profileKey, changes },
    before,
  );
  return changes;
}
