import "server-only";

import { getStore, type User } from "@/lib/db";
import { ForbiddenError, isAdmin } from "@/lib/auth/permissions";
import { isLoginName, loginLabel } from "@/lib/auth/login-id";
import { dataMode } from "@/lib/env";
import { audit } from "./audit";

/*
 * Convite da equipe interna (dono, 15/12/2026; docs/EQUIPE_ACESSOS.md,
 * seção 14): o administrador manda, pela página da pessoa, o e-mail com o
 * link do primeiro acesso, em que a pessoa define a senha (a tela de
 * sempre, /login/reset). Quem ainda não tem conta no Supabase Auth recebe o
 * e-mail de convite do Supabase; quem já tem, o de definir a senha (o mesmo
 * do "Esqueci a senha"). Pode ser reenviado a qualquer hora (troca de senha
 * esquecida, link vencido). O envio fica na Auditoria.
 */

export class TeamInviteError extends Error {}

/** Por que o convite não pode sair para esta pessoa (null = pode). */
export function inviteBlock(
  member: Pick<User, "email" | "active" | "loginSuspended">,
): "invite_no_email" | "invite_suspended" | null {
  if (isLoginName(member.email) || !member.email?.includes("@"))
    return "invite_no_email";
  if (member.active === false || member.loginSuspended)
    return "invite_suspended";
  return null;
}

/** Envia o convite; devolve a pessoa e o tipo de e-mail que saiu. */
export async function sendTeamInvite(
  user: User,
  userId: string,
  origin: string,
): Promise<{ target: User; kind: "invite" | "recovery" }> {
  if (!isAdmin(user)) throw new ForbiddenError();
  const target = await getStore().get("users", userId);
  if (
    !target ||
    !target.active ||
    (target.role !== "admin" && target.role !== "operator")
  )
    throw new TeamInviteError("not_found");
  const block = inviteBlock(target);
  if (block) throw new TeamInviteError(block);
  if (dataMode() !== "supabase" || !origin)
    throw new TeamInviteError("invite_unavailable");
  const email = target.email.trim().toLowerCase();
  const redirectTo = `${origin}/login/reset`;
  const auth = await import("@/lib/auth/supabase-auth");
  let kind: "invite" | "recovery";
  try {
    if (await auth.supabaseUserIdByEmail(email)) {
      await auth.supabaseSendRecovery(email, redirectTo);
      kind = "recovery";
    } else {
      try {
        await auth.supabaseSendInvite(email, target.name, redirectTo);
        kind = "invite";
      } catch (error) {
        // Conta criada no meio do caminho (outra aba): o link de definir a senha.
        if (!(error instanceof auth.SupabaseAuthError) || error.status !== 422)
          throw error;
        await auth.supabaseSendRecovery(email, redirectTo);
        kind = "recovery";
      }
    }
  } catch (error) {
    const status = (error as { status?: number }).status;
    // O Supabase segura envios seguidos para o mesmo e-mail.
    if (status === 429) throw new TeamInviteError("invite_rate");
    console.error("[team-invite]", status ?? error);
    throw new TeamInviteError("invite_failed");
  }
  await audit(
    user,
    "team.invite",
    "user",
    target.id,
    `Convite de primeiro acesso enviado para ${target.name} (${loginLabel(target.email)})`,
    null,
    { kind },
  );
  return { target, kind };
}
