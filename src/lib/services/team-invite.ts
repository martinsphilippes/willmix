import "server-only";

import { getStore, type User } from "@/lib/db";
import { ForbiddenError, isAdmin } from "@/lib/auth/permissions";
import { isLoginName, loginLabel } from "@/lib/auth/login-id";
import { dataMode } from "@/lib/env";
import { audit } from "./audit";

/*
 * Convite da equipe interna (dono, 15/12/2026; docs/EQUIPE_ACESSOS.md,
 * seção 14): o administrador manda, pela página da pessoa ou pelo painel
 * lateral da lista, o e-mail com o link do primeiro acesso, em que a pessoa
 * define a senha (a tela de sempre, /login/reset). Quem ainda não tem conta
 * no Supabase Auth recebe o e-mail de convite do Supabase; quem já tem, o de
 * definir a senha (o mesmo do "Esqueci a senha"). Ou gera o mesmo link sem
 * e-mail, para copiar e mandar direto à pessoa. Pode ser refeito a qualquer
 * hora (troca de senha esquecida, link vencido). Fica na Auditoria (sem o
 * link).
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

/** A pessoa da equipe que pode receber o convite, e o endereço de volta. */
async function inviteTarget(user: User, userId: string, origin: string) {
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
  return {
    target,
    email: target.email.trim().toLowerCase(),
    redirectTo: `${origin}/login/reset`,
  };
}

/** Falha do Supabase no código da tela (o resto vai para o log). */
function inviteFailure(error: unknown): TeamInviteError {
  if (error instanceof TeamInviteError) return error;
  const status = (error as { status?: number }).status;
  // O Supabase segura envios seguidos para o mesmo e-mail.
  if (status === 429) return new TeamInviteError("invite_rate");
  console.error("[team-invite]", status ?? error);
  return new TeamInviteError("invite_failed");
}

/** Conta já existe no Auth (convite do Supabase recusado com 422). */
const isExisting = (error: unknown) =>
  (error as { status?: number }).status === 422;

/** Envia o convite; devolve a pessoa e o tipo de e-mail que saiu. */
export async function sendTeamInvite(
  user: User,
  userId: string,
  origin: string,
): Promise<{ target: User; kind: "invite" | "recovery" }> {
  const { target, email, redirectTo } = await inviteTarget(
    user,
    userId,
    origin,
  );
  const auth = await import("@/lib/auth/supabase-auth");
  let kind: "invite" | "recovery" = "recovery";
  try {
    if (await auth.supabaseUserIdByEmail(email)) {
      await auth.supabaseSendRecovery(email, redirectTo);
    } else {
      try {
        await auth.supabaseSendInvite(email, target.name, redirectTo);
        kind = "invite";
      } catch (error) {
        // Conta criada no meio do caminho (outra aba): o link de definir a senha.
        if (!isExisting(error)) throw error;
        await auth.supabaseSendRecovery(email, redirectTo);
      }
    }
  } catch (error) {
    throw inviteFailure(error);
  }
  await audit(
    user,
    "team.invite",
    "user",
    target.id,
    `Convite de primeiro acesso enviado por e-mail para ${target.name} (${loginLabel(target.email)})`,
    null,
    { kind },
  );
  return { target, kind };
}

/**
 * O link do primeiro acesso para o administrador copiar e mandar (nenhum
 * e-mail sai). Uso único; o link novo substitui o anterior da pessoa.
 */
export async function teamInviteLink(
  user: User,
  userId: string,
  origin: string,
): Promise<{ target: User; link: string }> {
  const { target, email, redirectTo } = await inviteTarget(
    user,
    userId,
    origin,
  );
  const auth = await import("@/lib/auth/supabase-auth");
  let link: string;
  let kind: "invite" | "recovery" = "recovery";
  try {
    if (await auth.supabaseUserIdByEmail(email)) {
      link = await auth.supabaseGenerateLink(
        "recovery",
        email,
        target.name,
        redirectTo,
      );
    } else {
      try {
        link = await auth.supabaseGenerateLink(
          "invite",
          email,
          target.name,
          redirectTo,
        );
        kind = "invite";
      } catch (error) {
        if (!isExisting(error)) throw error;
        link = await auth.supabaseGenerateLink(
          "recovery",
          email,
          target.name,
          redirectTo,
        );
      }
    }
  } catch (error) {
    throw inviteFailure(error);
  }
  await audit(
    user,
    "team.invite_link",
    "user",
    target.id,
    `Link de primeiro acesso gerado para ${target.name} (${loginLabel(target.email)}), para enviar à pessoa`,
    null,
    { kind },
  );
  return { target, link };
}
