"use server";

import { z } from "zod";
import {
  changeLoginEmail,
  reactivateTeamMember,
  setPartnerLoginActive,
  setRequireActiveParty,
  setTeamLoginActive,
} from "@/lib/services/access-state";
import { loginLabel } from "@/lib/auth/login-id";
import { headers } from "next/headers";
import { sendTeamInvite, teamInviteLink } from "@/lib/services/team-invite";
import { errorCode, requireUser, run, str, withQuery } from "./helpers";

/*
 * Estados de cadastro e login (dono, 17/11/2026; docs/EQUIPE_ACESSOS.md,
 * R7): desativar e reativar login de parceiro e ligar ou desligar a regra
 * "cadastro e login ativos". Só o administrador (o serviço confere). Voltam
 * para a Equipe Externa como estava (busca, filtros e o painel aberto).
 */

/** Volta só para a Equipe Externa ou para a ficha do cliente/fornecedor. */
function backOf(form: FormData): string {
  const back = str(form, "back");
  // A lista da Equipe Externa, a ficha do cliente ou do fornecedor e, desde
  // 06/12/2026 (os logins ficam só no Editar), o cadastro do parceiro
  // (/app/parties/<id>) e o do cliente (/app/customers/<id>/edit), com a
  // âncora da aba Acesso. E a tela do master (Usuários da empresa).
  return /^\/app\/(company-users|parties(\/[A-Za-z0-9_-]{1,64})?|customers\/[A-Za-z0-9_-]{1,64}(\/edit)?|suppliers\/[A-Za-z0-9_-]{1,64})(\?[^#\s]*)?(#[A-Za-z0-9_-]{1,40})?$/.test(
    back,
  )
    ? back
    : "/app/parties";
}

export async function setPartnerLoginActiveAction(form: FormData) {
  const user = await requireUser();
  const back = backOf(form);
  await run(back, async () => {
    const userId = z.string().min(1).max(100).parse(str(form, "userId"));
    const active = str(form, "active") === "1";
    const target = await setPartnerLoginActive(user, userId, active);
    return withQuery(
      withQuery(back, "saved", active ? "login_on" : "login_off"),
      "login",
      target.name.slice(0, 120),
    );
  });
}

/**
 * Alterar o e-mail do login de cliente ou parceiro (dono, 20/11/2026;
 * docs/EQUIPE_ACESSOS.md): só o administrador (o serviço confere). Volta
 * para a ficha com o login novo na mensagem; a senha não muda.
 */
export async function changeLoginEmailAction(form: FormData) {
  const user = await requireUser();
  const back = backOf(form);
  await run(back, async () => {
    const userId = z.string().min(1).max(100).parse(str(form, "userId"));
    const login = z.string().min(3).max(254).parse(str(form, "login"));
    const updated = await changeLoginEmail(user, userId, login);
    return withQuery(
      withQuery(
        withQuery(back, "saved", "login_email"),
        "login",
        loginLabel(updated.email).slice(0, 254),
      ),
      "who",
      updated.name.slice(0, 120),
    );
  });
}

export async function setAccessRuleAction(form: FormData) {
  const user = await requireUser();
  const back = backOf(form);
  await run(back, async () => {
    const on = str(form, "on") === "1";
    const { blockedLogins } = await setRequireActiveParty(user, on);
    const saved = withQuery(back, "saved", on ? "rule_on" : "rule_off");
    return on ? withQuery(saved, "n", String(blockedLogins)) : saved;
  });
}

/** Volta só para a Equipe Interna ou para a página da pessoa. */
function teamBackOf(form: FormData): string {
  const back = str(form, "back");
  return /^\/app\/team(\/[A-Za-z0-9_-]{1,64})?(\?[^#\s]*)?$/.test(back)
    ? back
    : "/app/team";
}

/**
 * Suspender e reativar o login da equipe da Wellmix (dono, 17/11/2026;
 * docs/EQUIPE_ACESSOS.md, D8): a pessoa segue na equipe. Só o
 * administrador, e não o próprio login (o serviço confere).
 */
export async function setTeamLoginActiveAction(form: FormData) {
  const user = await requireUser();
  const back = teamBackOf(form);
  await run(back, async () => {
    const userId = z.string().min(1).max(100).parse(str(form, "userId"));
    const active = str(form, "active") === "1";
    const target = await setTeamLoginActive(user, userId, active);
    return withQuery(
      withQuery(back, "saved", active ? "login_on" : "login_off"),
      "login",
      target.name.slice(0, 120),
    );
  });
}

/** Trazer de volta para a equipe quem saiu (Excluir acesso). Só o administrador. */
export async function reactivateTeamMemberAction(form: FormData) {
  const user = await requireUser();
  const back = teamBackOf(form);
  await run(back, async () => {
    const userId = z.string().min(1).max(100).parse(str(form, "userId"));
    const target = await reactivateTeamMember(user, userId);
    return withQuery(
      withQuery(back, "saved", "reactivated"),
      "login",
      target.name.slice(0, 120),
    );
  });
}

/** O endereço do portal desta requisição (para o link do convite). */
async function requestOrigin(): Promise<string> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "";
  return host ? `${h.get("x-forwarded-proto") ?? "https"}://${host}` : "";
}

export type TeamInviteResult =
  | { ok: true; login: string; link?: string }
  | { ok: false; error: string };

/**
 * Convite de primeiro acesso da equipe (dono, 15/12/2026;
 * docs/EQUIPE_ACESSOS.md, seção 14): "email" manda o e-mail com o link para
 * definir a senha; "link" devolve o mesmo link para o administrador copiar
 * e mandar (nenhum e-mail sai). Só o administrador (o serviço confere). A
 * tela fica onde está (página da pessoa ou painel lateral da lista).
 */
export async function teamInviteAction(input: {
  userId: string;
  mode: "email" | "link";
}): Promise<TeamInviteResult> {
  const user = await requireUser();
  try {
    const parsed = z
      .object({
        userId: z.string().min(1).max(100),
        mode: z.enum(["email", "link"]),
      })
      .parse(input);
    const origin = await requestOrigin();
    if (parsed.mode === "email") {
      const { target } = await sendTeamInvite(user, parsed.userId, origin);
      return { ok: true, login: loginLabel(target.email) };
    }
    const { target, link } = await teamInviteLink(user, parsed.userId, origin);
    return { ok: true, login: loginLabel(target.email), link };
  } catch (error) {
    return { ok: false, error: errorCode("/app/team", error) };
  }
}

export type TeamPasswordResult =
  | { ok: true; login: string }
  | { ok: false; error: string };

/**
 * Senha definida pelo administrador (dono, 21/12/2026; docs/EQUIPE_ACESSOS.md,
 * seção 16): o administrador escreve a senha nova de um login da equipe
 * interna e ela já vale; `mustChange` pede a troca no próximo acesso. Só o
 * administrador (o serviço confere). A tela fica onde está.
 */
export async function teamPasswordAction(input: {
  userId: string;
  password: string;
  mustChange: boolean;
}): Promise<TeamPasswordResult> {
  const user = await requireUser();
  try {
    const { PORTAL_MIN_PASSWORD } =
      await import("@/lib/services/portal-access");
    if (
      typeof input.password === "string" &&
      input.password.length < PORTAL_MIN_PASSWORD
    )
      throw new Error("user_password_short");
    const parsed = z
      .object({
        userId: z.string().min(1).max(100),
        password: z.string().min(PORTAL_MIN_PASSWORD).max(128),
        mustChange: z.boolean(),
      })
      .parse(input);
    const { setTeamMemberPassword } =
      await import("@/lib/services/team-password");
    const target = await setTeamMemberPassword(
      user,
      parsed.userId,
      parsed.password,
      parsed.mustChange,
    );
    return { ok: true, login: loginLabel(target.email) };
  } catch (error) {
    return { ok: false, error: errorCode("/app/team", error) };
  }
}
