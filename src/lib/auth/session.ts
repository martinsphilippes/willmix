import "server-only";

import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { cache } from "react";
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

/** Tamanho mínimo de senha no Appwrite (contas sempre criadas com 8+). */
const APPWRITE_MIN_PASSWORD = 8;

/**
 * Login por e-mail ou nome de usuário. Modo memória: valida senha localmente e assina um cookie.
 * Modo Appwrite: cria sessão com a API key e guarda o segredo em cookie.
 * Em ambos, o usuário precisa existir na tabela `users` (papel e parceiro).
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

  // Supabase: o Supabase Auth confere a senha; a sessão é o cookie assinado
  // do portal (o mesmo do modo memória).
  const own = dataMode() === "memory" || dataMode() === "supabase";
  if (own) {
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
    jar.set(
      MEMORY_COOKIE,
      signToken({ userId: user.id, exp }, sessionSecret()),
      {
        httpOnly: true,
        secure,
        sameSite: "lax",
        path: "/",
        expires: new Date(exp),
      },
    );
    return user;
  }

  // Appwrite (fora de uso desde 11/11/2026): login desativado não entra,
  // como antes (sem conferir a senha).
  if (!user.active) throw new AuthError("invalid");
  // O Appwrite só aceita senha com 8+ caracteres: abaixo disso responde
  // "argumento inválido", que viraria "banco fora" na tela. É senha errada.
  if (password.length < APPWRITE_MIN_PASSWORD) throw new AuthError("invalid");

  const { createAdminClient, sessionCookieName } =
    await import("@/lib/appwrite/server");
  const { account } = createAdminClient();
  const session = await account.createEmailPasswordSession({
    email: normalized,
    password,
  });
  // Já havia sessão neste navegador (troca de conta): a antiga só é
  // encerrada depois que a nova entrou; se a nova falhasse, nada mudaria.
  if (jar.get(sessionCookieName())?.value)
    await signOut().catch(() => undefined);
  jar.set(sessionCookieName(), session.secret, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    expires: new Date(session.expire),
  });
  return user;
}

export async function signOut() {
  const jar = await cookies();
  jar.delete(VIEW_COOKIE);
  if (dataMode() === "memory" || dataMode() === "supabase") {
    jar.delete(MEMORY_COOKIE);
    return;
  }
  const { createSessionClient, sessionCookieName } =
    await import("@/lib/appwrite/server");
  const secret = jar.get(sessionCookieName())?.value;
  if (secret) recentSessions.delete(sessionKey(secret));
  const session = await createSessionClient();
  if (session) {
    await session.account
      .deleteSession({ sessionId: "current" })
      .catch(() => undefined);
  }
  jar.delete(sessionCookieName());
}

/*
 * Cache curto de sessões conferidas (por instância do servidor). Guarda só o
 * hash do segredo. Validade curta: usuário desativado ou com papel trocado
 * perde o acesso antigo em no máximo SESSION_RECHECK_MS; logout apaga na hora.
 */
const SESSION_RECHECK_MS = 60_000;
const recentSessions = new Map<string, { user: User; expires: number }>();

function sessionKey(secret: string) {
  return createHash("sha256").update(secret).digest("base64url");
}

function rememberSession(key: string, user: User) {
  if (recentSessions.size > 5_000) recentSessions.clear();
  recentSessions.set(key, { user, expires: Date.now() + SESSION_RECHECK_MS });
}

/**
 * Esquece a sessão conferida deste navegador: a próxima página relê o usuário
 * no banco (depois da troca de senha, o aviso de primeiro acesso some na hora).
 */
export async function forgetCurrentSession() {
  // Só o Appwrite guarda a sessão conferida; os outros leem o banco a cada página.
  if (dataMode() !== "appwrite") return;
  const { sessionCookieName } = await import("@/lib/appwrite/server");
  const secret = (await cookies()).get(sessionCookieName())?.value;
  if (secret) recentSessions.delete(sessionKey(secret));
}

/**
 * Acesso excluído (Equipe e acessos): esquece as sessões conferidas daquele
 * login nesta instância, para elas caírem já na próxima página. No Supabase e
 * no modo memória a sessão relê o login a cada página; só o Appwrite guarda.
 */
export function forgetUserSessions(userId: string) {
  for (const [key, hit] of recentSessions)
    if (hit.user.id === userId) recentSessions.delete(key);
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
  if (dataMode() !== "memory" && dataMode() !== "supabase") return null;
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
    const store = getStore();
    const jar = await cookies();
    if (dataMode() === "memory" || dataMode() === "supabase") {
      const payload = verifyToken(
        jar.get(MEMORY_COOKIE)?.value,
        sessionSecret(),
      );
      if (!payload) return null;
      const user = await store.get("users", payload.userId);
      return user && (await canEnter(user)) ? user : null;
    }
    const { createSessionClient, sessionCookieName } =
      await import("@/lib/appwrite/server");
    const secret = jar.get(sessionCookieName())?.value;
    if (!secret) return null;
    // Sessão já conferida há pouco nesta instância: evita 2 idas ao Appwrite
    // (conta + usuário) em toda página e em toda foto.
    const key = sessionKey(secret);
    const hit = recentSessions.get(key);
    if (hit && hit.expires > Date.now()) return hit.user;
    const session = await createSessionClient();
    if (!session) return null;
    const account = await session.account.get();
    const [user] = await store.list("users", {
      filter: { email: account.email.toLowerCase() },
      limit: 1,
    });
    const valid = user && (await canEnter(user)) ? user : null;
    if (valid) rememberSession(key, valid);
    return valid;
  } catch {
    return null;
  }
}
