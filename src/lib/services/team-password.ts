import "server-only";

import { getStore, type User } from "@/lib/db";
import { ForbiddenError, isAdmin } from "@/lib/auth/permissions";
import { loginLabel } from "@/lib/auth/login-id";
import { hashPassword } from "@/lib/auth/password";
import { audit } from "./audit";
import { PORTAL_MIN_PASSWORD } from "./portal-access";

/*
 * Senha definida pelo administrador (dono, 21/12/2026; docs/EQUIPE_ACESSOS.md,
 * seção 16): em Equipe Interna (/app/team), no painel da pessoa e na página
 * dela, o administrador escreve a senha nova de qualquer login da equipe
 * interna e ela já vale. Com "Pedir a troca no próximo acesso", a pessoa
 * entra com ela e define a própria. Nunca a do próprio login (essa é em
 * "Trocar senha"). As sessões abertas da pessoa caem; fica na Auditoria (sem
 * a senha).
 */

export class TeamPasswordError extends Error {}

export async function setTeamMemberPassword(
  user: User,
  userId: string,
  password: string,
  mustChange: boolean,
): Promise<User> {
  if (!isAdmin(user)) throw new ForbiddenError();
  const store = getStore();
  const target = await store.get("users", userId);
  if (
    !target ||
    !target.active ||
    (target.role !== "admin" && target.role !== "operator")
  )
    throw new TeamPasswordError("not_found");
  if (target.id === user.id) throw new TeamPasswordError("password_self");
  if (password.length < PORTAL_MIN_PASSWORD)
    throw new TeamPasswordError("user_password_short");
  if (store.mode === "appwrite")
    throw new TeamPasswordError("password_unavailable");
  if (store.mode === "supabase") {
    const { supabaseAdminSetPassword, SupabaseAuthError } =
      await import("@/lib/auth/supabase-auth");
    try {
      await supabaseAdminSetPassword(target.email, password, target.name);
    } catch (error) {
      // Senha recusada pelo Supabase (curta ou fraca demais).
      if (error instanceof SupabaseAuthError && error.status === 422)
        throw new TeamPasswordError("user_password_short");
      throw error;
    }
  }
  const updated = await store.update("users", target.id, {
    ...(store.mode === "memory"
      ? { passwordHash: hashPassword(password) }
      : {}),
    mustChangePassword: mustChange,
  });
  const { forgetUserSessions } = await import("@/lib/auth/session");
  forgetUserSessions(target.id);
  await audit(
    user,
    "user.password_reset",
    "user",
    target.id,
    `Senha definida pelo administrador: ${target.name} (${loginLabel(target.email)})${mustChange ? ", com a troca no próximo acesso" : ""}`,
  );
  return updated;
}
