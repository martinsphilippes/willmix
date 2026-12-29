import "server-only";

import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { cache } from "@/lib/request-cache";
import { getStore, type User } from "@/lib/db";
import {
  dataMode,
  sessionSecret as envSessionSecret,
  supabaseEnv,
} from "@/lib/env";
import { loginToEmail } from "./login-id";
import { verifyPassword } from "./password";
import { signToken, verifyToken } from "./token";
import { isTestId } from "@/lib/test-seed/ids";
import { isProfileView, VIEW_COOKIE } from "./profile-view";

export const MEMORY_COOKIE = "wm_session";
/** Endereço da página pedida, que o proxy repassa (src/proxy.ts). */
export const REQUEST_PATH_HEADER = "x-wm-path";
const SESSION_DAYS = 7;

export class AuthError extends Error {}

/**
 * Segredo do cookie de sessão. Supabase sem SESSION_SECRET: derivado da chave
 * service_role (secreta e só no servidor), nunca o padrão de desenvolvimento.
 */
function sessionSecret() {
  if (process.env.SESSION_SECRET || dataMode() !== "supabase")
    return envSessionSecret();
  const supa = supabaseEnv();
  return supa
    ? createHash("sha256")
        .update(`wellmix-session:${supa.key}`)
        .digest("base64url")
    : envSessionSecret();
}

/**
 * Login por e-mail ou nome de usuário. O Supabase Auth confere a senha (no
 * modo memória, o portal) e a sessão é o cookie assinado do portal. O usuário
 * precisa existir na tabela `users` (papel e parceiro).
 */
export async function signIn(email: string, password: string): Promise<User> {
  const store = getStore();
  // E-mail ou nome de usuário (login sem e-mail): o endereço da conta.
  const normalized = loginToEmail(email);
  if (!normalized) throw new AuthError("invalid");
  const [user] = await store.list("users", {
    filter: { email: normalized },
    limit: 1,
  });
  if (!user) throw new AuthError("invalid");

  const jar = await cookies();
  const secure = process.env.NODE_ENV === "production";
  // Outro login neste navegador: a visão por perfil do anterior não segue.
  jar.delete(VIEW_COOKIE);

  if (dataMode() === "supabase") {
    const { supabasePasswordOk } = await import("./supabase-auth");
    if (!(await supabasePasswordOk(normalized, password)))
      throw new AuthError("invalid");
  } else if (!verifyPassword(password, user.passwordHash))
    throw new AuthError("invalid");
  // Senha certa: só agora o motivo do bloqueio aparece (login desativado
  // ou cadastro inativo; docs/EQUIPE_ACESSOS.md, R7). Com a senha errada,
  // a resposta é a mesma de sempre, sem revelar que a conta existe.
  const { accessBlockFor } = await import("@/lib/services/access-state");
  const block = await accessBlockFor(user);
  if (block) throw new AuthError(block);
  await alignLocale(user);
  const exp = Date.now() + SESSION_DAYS * 86_400_000;
  jar.set(MEMORY_COOKIE, signToken({ userId: user.id, exp }, sessionSecret()), {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    expires: new Date(exp),
  });
  return user;
}

export async function signOut() {
  const jar = await cookies();
  jar.delete(VIEW_COOKIE);
  jar.delete(MEMORY_COOKIE);
}

/**
 * Idioma pelo país (dono, 19/12/2026; src/lib/locale-policy.ts): na entrada,
 * o idioma gravado no login que a regra não aceita passa a ser o de saída
 * dele, para os avisos e e-mails saírem no idioma em que ele vê o portal.
 * Falha aqui não impede a entrada.
 */
async function alignLocale(user: User) {
  try {
    const [{ localesForUser }, { pickLocale }] = await Promise.all([
      import("@/i18n/server"),
      import("@/lib/locale-policy"),
    ]);
    const locale = pickLocale(await localesForUser(user), user.locale);
    if (locale !== user.locale) {
      await getStore().update("users", user.id, { locale });
      user.locale = locale;
    }
  } catch (error) {
    console.error("alignLocale", error);
  }
}

/** Usuário autenticado ou null. Nunca lança. Memoizado por requisição. */
/**
 * Login da requisição, com as telas e ações das funções já resolvidas pela
 * configuração do administrador (Equipe → Funções e acessos).
 */
export const getCurrentUser = cache(async (): Promise<User | null> => {
  const real = await getSessionUser();
  // Visão por perfil (docs/PROFILE_VIEW.md): o administrador que escolheu
  // um perfil na barra vermelha vê o portal como aquele perfil, com os
  // dados de todos dele. Falha aqui: o administrador, como sempre.
  if (real?.role === "admin") {
    const view = await profileViewOf(real).catch((error: unknown) => {
      console.error("profileViewOf", error);
      return null;
    });
    if (view) {
      await attachPhase(view);
      if (view.role === "operator") await attachPath(view);
      return view;
    }
  }
  const user = real;
  if (user && user.role === "operator") {
    const [{ loadFunctionDefs }, { accessFromFunctions }, { attachAccess }] =
      await Promise.all([
        import("@/lib/services/team-functions"),
        import("@/lib/auth/function-access"),
        import("@/lib/auth/access-cache"),
      ]);
    attachAccess(
      user,
      accessFromFunctions(user.functions, await loadFunctionDefs()),
    );
  }
  if (user?.role === "operator") await attachPath(user);
  // Externo: as telas do perfil dele na Gestão de telas (o do tipo do
  // parceiro, ou o do papel). Lido a cada requisição: revogar vale na
  // próxima operação.
  if (user && user.role !== "operator" && user.role !== "admin") {
    try {
      const [{ externalAccessFor }, { attachAccess }] = await Promise.all([
        import("@/lib/services/partner-access"),
        import("@/lib/auth/access-cache"),
      ]);
      const access = await externalAccessFor(user);
      if (access)
        attachAccess(user, {
          screens: [],
          actions: [],
          external: access.screens,
          menuHidden: access.menuHidden,
        });
    } catch (error) {
      // Banco fora do ar: o padrão de fábrica do papel.
      console.error("externalAccessFor", error);
    }
  }
  // Go-live gradual (docs/GO_LIVE.md): com a fase ligada, quem não é
  // administrador leva a lente das áreas liberadas e o endereço pedido (o
  // proxy informa), para o menu e a guarda das páginas.
  // Telas liberadas pelo treinamento (docs/TRAINING.md, seção 8): com a
  // chave ligada, quem não é administrador leva os cursos concluídos. As
  // duas leituras são independentes e correm juntas (desempenho, 21/12/2026).
  // Visão com a carga de teste ligada (docs/CARGA_TESTE.md): todas as telas
  // do perfil abrem, também as que a fase ainda não liberou, para exercitar
  // o fluxo inteiro.
  const rehearsal = !!user && isProfileView(user) && isTestId(user.id);
  if (user && user.role !== "admin" && !rehearsal)
    await Promise.all([attachPhase(user), attachTraining(user)]);
  return user;
});

/**
 * Login de verdade da sessão (sem a visão por perfil): a troca de visão e
 * o que é do próprio administrador (idioma) usam este.
 */
export const getSessionUser = cache(async (): Promise<User | null> =>
  loadCurrentUser(),
);

/** O login "lente" do perfil escolhido pelo administrador, ou nulo. */
async function profileViewOf(admin: User): Promise<User | null> {
  const key = (await cookies()).get(VIEW_COOKIE)?.value;
  if (!key) return null;
  const { buildViewUser } = await import("@/lib/services/profile-view");
  return buildViewUser(admin, key);
}

/** Go-live gradual: a lente da fase e o endereço pedido (não administrador). */
async function attachPhase(user: User) {
  const [{ loadRollout }, { attachRollout }] = await Promise.all([
    import("@/lib/services/rollout"),
    import("@/lib/auth/access-cache"),
  ]);
  const state = await loadRollout();
  if (state) {
    let path: string | null = null;
    try {
      const { headers } = await import("next/headers");
      path = (await headers()).get(REQUEST_PATH_HEADER);
    } catch {
      // Fora de uma página (job, teste): sem endereço.
    }
    attachRollout(user, { areas: new Set(state.areas), path });
  }
}

/** O endereço pedido, para a guarda dos links do menu (menu-links.ts). */
async function attachPath(user: User) {
  const { attachRequestPath } = await import("@/lib/auth/access-cache");
  try {
    const { headers } = await import("next/headers");
    attachRequestPath(user, (await headers()).get(REQUEST_PATH_HEADER));
  } catch {
    // Fora de uma página (job, teste): sem endereço.
  }
}

/** Telas pelo treinamento: os cursos do papel, os concluídos e o endereço. */
async function attachTraining(user: User) {
  const [{ trainingGateLensOf }, { attachTrainingGate }] = await Promise.all([
    import("@/lib/services/training"),
    import("@/lib/auth/access-cache"),
  ]);
  const lens = await trainingGateLensOf(user);
  if (!lens) return;
  let path: string | null = null;
  try {
    const { headers } = await import("next/headers");
    path = (await headers()).get(REQUEST_PATH_HEADER);
  } catch {
    // Fora de uma página (job, teste): sem endereço.
  }
  attachTrainingGate(user, { ...lens, path });
}

/**
 * O login ainda entra? Login ativo e, para o login de parceiro com a regra
 * "cadastro e login ativos" ligada, o cadastro da empresa ativo também
 * (docs/EQUIPE_ACESSOS.md, R7). Relido a cada requisição: desativar vale na
 * próxima página.
 */
async function canEnter(user: User): Promise<boolean> {
  if (!user.active) return false;
  if (!user.partyId) return true;
  const { accessBlockFor } = await import("@/lib/services/access-state");
  return (await accessBlockFor(user)) === null;
}

/**
 * Por que a sessão deste navegador não vale mais (login desativado ou
 * cadastro inativo), para a tela de entrada explicar. Nulo sem sessão, com a
 * sessão expirada ou com o login liberado.
 */
export async function sessionBlock(): Promise<
  import("@/lib/access-state").AccessBlock | null
> {
  try {
    const payload = verifyToken(
      (await cookies()).get(MEMORY_COOKIE)?.value,
      sessionSecret(),
    );
    if (!payload) return null;
    const user = await getStore().get("users", payload.userId);
    if (!user) return null;
    const { accessBlockFor } = await import("@/lib/services/access-state");
    return await accessBlockFor(user);
  } catch {
    return null;
  }
}

async function loadCurrentUser(): Promise<User | null> {
  try {
    const payload = verifyToken(
      (await cookies()).get(MEMORY_COOKIE)?.value,
      sessionSecret(),
    );
    if (!payload) return null;
    // O login é relido a cada requisição: desativar vale na próxima página.
    const user = await getStore().get("users", payload.userId);
    return user && (await canEnter(user)) ? user : null;
  } catch {
    return null;
  }
}
