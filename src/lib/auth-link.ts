/*
 * Link do Supabase (convite, definir a senha) que caiu fora da tela de
 * definir a senha (dono, 15/12/2026; docs/EQUIPE_ACESSOS.md, seção 14): o
 * Supabase só devolve a pessoa ao `redirect_to` que está na lista de
 * endereços permitidos dele; fora dela, manda para o endereço principal do
 * site, e o portal a levava ao login com o token no "#". O token só existe
 * no navegador (depois do "#"), então quem leva para /login/reset é a tela,
 * em qualquer página, sem perder o "#".
 */

/** Tipos de link do Supabase Auth que definem a senha. */
const AUTH_TYPES = new Set(["invite", "recovery", "magiclink", "signup"]);

/** Para onde levar (null = fica): /login/reset com o mesmo "#". */
export function authLinkTarget(pathname: string, hash: string): string | null {
  if (pathname === "/login/reset") return null;
  const h = new URLSearchParams(hash.replace(/^#/, ""));
  const token = h.get("access_token");
  const type = h.get("type") ?? "";
  // Link vencido ou já usado: a tela de definir a senha diz isso.
  const failed = !!h.get("error_code") || h.get("error") === "access_denied";
  if ((token && AUTH_TYPES.has(type)) || failed)
    return `/login/reset#${hash.replace(/^#/, "")}`;
  return null;
}
