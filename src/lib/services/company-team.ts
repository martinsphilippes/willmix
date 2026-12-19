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
import { masterOf } from "@/lib/company-team";
import { createPortalLogin } from "./portal-access";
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
}

/** Os logins da empresa do master, do mais antigo ao mais novo. */
export async function companyLogins(
  user: User,
): Promise<{ party: Party; logins: CompanyLogin[] }> {
  const party = await masterParty(user);
  if (!party) throw new ForbiddenError();
  const team = await teamOf(party.id);
  const master = masterOf(team);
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
