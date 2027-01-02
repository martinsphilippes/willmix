import "server-only";

import { allowedLocales, pickLocale } from "@/lib/locale-policy";
import {
  getStore,
  type Locale,
  type Party,
  type Role,
  type User,
} from "@/lib/db";
import { ForbiddenError, isWellmix } from "@/lib/auth/permissions";
import { isProfileView } from "@/lib/auth/profile-view";
import {
  canMasterClose,
  SCREEN_GROUPS,
  SCREEN_LABEL,
  SCREENS,
  screensFor,
  type Screen,
} from "@/lib/auth/screens";
import { translator } from "@/i18n";
import { masterOf } from "@/lib/company-team";
import { loginLabel } from "@/lib/auth/login-id";
import { hashPassword } from "@/lib/auth/password";
import { audit } from "./audit";
import { createPortalLogin, PORTAL_MIN_PASSWORD } from "./portal-access";
import { loginRoleOfParty } from "./partner-types";

/*
 * Usuários da empresa (dono, 19/12/2026; docs/EQUIPE_ACESSOS.md, seção 15):
 * o primeiro login de um parceiro (o master) cria os outros logins da mesma
 * empresa. O login novo nasce preso ao mesmo cadastro, com o papel do tipo
 * dele: abre as mesmas telas e vê os mesmos dados do master, menos criar
 * logins (isso é só do master e da Wellmix). Cliente fica de fora.
 */

const teamOf = (partyId: string) =>
  getStore().list("users", { filter: { partyId } });

/** O cadastro do login, se ele é o master ativo de um parceiro. */
export async function masterParty(user: User): Promise<Party | null> {
  if (isWellmix(user) || isProfileView(user)) return null;
  if (!user.partyId || !user.active) return null;
  const party = await getStore().get("parties", user.partyId);
  if (!party || party.type === "customer") return null;
  return masterOf(await teamOf(party.id))?.id === user.id ? party : null;
}

export const isCompanyMaster = async (user: User) =>
  (await masterParty(user)) !== null;

export interface CompanyLogin {
  id: string;
  name: string;
  email: string;
  active: boolean;
  mustChangePassword: boolean;
  createdAt: string;
  master: boolean;
  /** Valida a arte e a foto da agência, por autorização do master. */
  artValidator: boolean;
  /** Só consulta: vê as telas e não grava nada. */
  viewOnly: boolean;
  /** As telas que o master pode fechar, e se estão abertas para a pessoa. */
  screens: { screen: Screen; open: boolean }[];
}

/** As telas da empresa que o master distribui (as que ele mesmo abre). */
const teamScreens = (master: User): Screen[] => {
  const own = screensFor(master);
  return SCREEN_GROUPS.flatMap((g) => g.screens).filter(
    (s) => own.has(s) && canMasterClose(s),
  );
};

/** Os logins da empresa do master, do mais antigo ao mais novo. */
export async function companyLogins(
  user: User,
): Promise<{ party: Party; logins: CompanyLogin[] }> {
  const party = await masterParty(user);
  if (!party) throw new ForbiddenError();
  const team = await teamOf(party.id);
  const master = masterOf(team);
  const offered = teamScreens(user);
  return {
    party,
    logins: team
      .map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        active: u.active,
        mustChangePassword: Boolean(u.mustChangePassword),
        createdAt: u.createdAt,
        master: u.id === master?.id,
        artValidator: Boolean(u.artValidator),
        viewOnly: Boolean(u.viewOnly),
        screens: offered.map((screen) => ({
          screen,
          open: !closedScreens(u).includes(screen),
        })),
      }))
      .sort((a, b) =>
        a.createdAt === b.createdAt
          ? a.id.localeCompare(b.id)
          : a.createdAt.localeCompare(b.createdAt),
      ),
  };
}

/** O master cria um login da empresa dele (senha provisória, troca no 1º acesso). */
export async function createCompanyLogin(
  user: User,
  input: { login: string; name: string; password: string; locale: Locale },
): Promise<User> {
  const party = await masterParty(user);
  if (!party) throw new ForbiddenError();
  const role = await loginRoleOfParty(party);
  if (!role) throw new Error("user_role_mismatch");
  // Idioma pelo país da empresa (docs/ARQUITETURA.md, "Idioma pelo país"):
  // o pedido de fora da regra vira o idioma de saída do país.
  const locale = pickLocale(
    allowedLocales({ role: role as Role, partyId: party.id }, party.country),
    input.locale,
  );
  return createPortalLogin(user, {
    partyId: party.id,
    email: input.login.trim().toLowerCase(),
    name: input.name.trim(),
    role: role as Role,
    locale,
    password: input.password,
    mustChangePassword: true,
  });
}

/**
 * O master da agência autoriza (ou tira a autorização de) um usuário do time
 * a validar as artes e as fotos (dono, 30/12/2026; docs/AGENCY_POOL.md).
 */
export async function setArtValidator(
  user: User,
  userId: string,
  on: boolean,
): Promise<void> {
  const party = await masterParty(user);
  const target = party ? await getStore().get("users", userId) : null;
  if (
    !party ||
    party.type !== "agency" ||
    !target ||
    target.partyId !== party.id ||
    target.id === user.id ||
    // Quem só consulta não valida: antes, o master libera o fazer.
    (on && target.viewOnly)
  )
    throw new ForbiddenError();
  if (Boolean(target.artValidator) === on) return;
  await getStore().update("users", target.id, { artValidator: on });
  await audit(
    user,
    "user.art_validator",
    "user",
    target.id,
    `${on ? "Pode" : "Não pode mais"} validar as artes e fotos da agência: ${target.name}`,
  );
}

const closedScreens = (user: User): Screen[] => {
  const removed = user.screenExceptions?.removed;
  return SCREENS.filter((s) => removed?.includes(s));
};

/**
 * O master define o que cada pessoa do time vê e faz (dono, 02/01/2027;
 * docs/EQUIPE_ACESSOS.md, seção 15): as telas abertas, entre as da empresa, e
 * se a pessoa faz ou só consulta. Fica gravado o que ele fechou: tela nova da
 * empresa nasce aberta. Nunca vale para o próprio master nem abre tela que a
 * empresa não tem.
 */
export async function setCompanyLoginAccess(
  user: User,
  userId: string,
  input: { screens: readonly string[]; viewOnly: boolean },
): Promise<User> {
  const party = await masterParty(user);
  const target = party ? await getStore().get("users", userId) : null;
  if (!party || !target || target.partyId !== party.id || target.id === user.id)
    throw new ForbiddenError();
  const offered = teamScreens(user);
  const removed = offered.filter((s) => !input.screens.includes(s));
  const before = closedScreens(target);
  const same =
    removed.length === before.length &&
    removed.every((s) => before.includes(s)) &&
    Boolean(target.viewOnly) === input.viewOnly;
  if (same) return target;
  const updated = await getStore().update("users", target.id, {
    screenExceptions: removed.length ? { added: [], removed } : null,
    viewOnly: input.viewOnly,
    // Validar arte e foto é fazer: quem só consulta perde a autorização.
    ...(input.viewOnly && target.artValidator ? { artValidator: false } : {}),
  });
  const t = translator("pt");
  await audit(
    user,
    "user.company_access",
    "user",
    target.id,
    `Acessos de ${target.name}: ${input.viewOnly ? "só consulta" : "vê e faz"}; telas fechadas: ${
      removed.map((s) => t(SCREEN_LABEL[s])).join(", ") || "nenhuma"
    }`,
  );
  return updated;
}

/**
 * O master dá uma senha provisória nova a um usuário do time dele (dono,
 * 19/12/2026): nunca a própria (essa é em "Trocar senha") nem a de outra
 * empresa. O usuário troca no próximo acesso e a sessão aberta dele cai.
 */
export async function resetCompanyLoginPassword(
  user: User,
  userId: string,
  password: string,
): Promise<User> {
  const party = await masterParty(user);
  const store = getStore();
  const target = party ? await store.get("users", userId) : null;
  if (!party || !target || target.partyId !== party.id || target.id === user.id)
    throw new ForbiddenError();
  if (password.length < PORTAL_MIN_PASSWORD)
    throw new Error("user_password_short");
  if (store.mode === "supabase") {
    const { supabaseAdminSetPassword, SupabaseAuthError } =
      await import("@/lib/auth/supabase-auth");
    try {
      await supabaseAdminSetPassword(target.email, password, target.name);
    } catch (error) {
      // Senha recusada pelo Supabase (curta ou fraca demais).
      if (error instanceof SupabaseAuthError && error.status === 422)
        throw new Error("user_password_short");
      throw error;
    }
  }
  const updated = await store.update("users", target.id, {
    ...(store.mode === "memory"
      ? { passwordHash: hashPassword(password) }
      : {}),
    mustChangePassword: true,
  });
  await audit(
    user,
    "user.password_reset",
    "user",
    target.id,
    `Senha provisória nova: ${target.name} (${loginLabel(target.email)})`,
  );
  return updated;
}
