import type { User } from "@/lib/db/schema";
import { isAdmin } from "./permissions";
import {
  ADMIN_ONLY,
  WELLMIX_BASE,
  screenExceptionsOf,
  screensFor,
  validScreens,
  type Screen,
} from "./screens";
import {
  ACTION_KEYS,
  accessFromFunctions,
  type ActionKey,
  type FunctionDef,
} from "./function-access";
import {
  MARKABLE_LINKS,
  linkMarksOf,
  markExceptionsOf,
  personLinksOff,
  type MenuLink,
} from "./menu-links";
import { PERMISSION_MODULES, isRetiredAction } from "./permission-modules";
import {
  actionSources,
  inheritedScreens,
  screenSources,
  type FunctionScreens,
} from "./screen-picker";

/*
 * Acesso efetivo de uma pessoa da equipe com a origem de cada tela e ação
 * (Gestão de telas da Equipe Interna; dono, 17/11/2026;
 * docs/EQUIPE_ACESSOS.md, etapa 5). Usa as mesmas regras de cada requisição
 * (`screensFor`, `accessFromFunctions`): o que esta conta mostra é o que o
 * menu, as páginas e as Server Actions deixam. Só consulta; gravar continua
 * em Editar acessos (a pessoa) e em Funções e acessos (a função), só o
 * administrador.
 */

export type AccessOrigin =
  /** Administrador (inclui o Master): abre e faz tudo. */
  | { kind: "admin" }
  /** Tela do Início sem função ativa: o padrão do portal. */
  | { kind: "base" }
  /** As funções da pessoa que liberam. */
  | { kind: "functions"; keys: string[] }
  /** Ajuste individual (Personalizado): marcada à mão. */
  | { kind: "added" }
  /** Ajuste individual (Personalizado): desmarcada à mão. */
  | { kind: "removed" }
  /** Lista antiga marcada uma a uma (de antes das exceções). */
  | { kind: "legacy" }
  /** Nada libera. */
  | { kind: "none" };

export interface ScreenAccess {
  screen: Screen;
  opens: boolean;
  /** Tela protegida (Financeiro, Configurações, Equipe…): nunca por padrão. */
  protected: boolean;
  origin: AccessOrigin;
}

/** Um link do menu (a caixa de Funções e acessos) para uma pessoa. */
export interface LinkAccess {
  link: MenuLink;
  opens: boolean;
  protected: boolean;
  origin: AccessOrigin;
}

export interface ActionAccess {
  action: ActionKey;
  allowed: boolean;
  origin: AccessOrigin;
}

/** As telas da equipe interna, na ordem do catálogo (Funções e acessos). */
export const TEAM_SCREENS: readonly Screen[] = [
  ...new Set(PERMISSION_MODULES.flatMap((m) => m.screens)),
];

/** As ações em uso (sem as aposentadas), na ordem do catálogo. */
export const TEAM_ACTIONS: readonly ActionKey[] = ACTION_KEYS.filter(
  (a) => !isRetiredAction(a),
);

type Person = Pick<User, "role"> &
  Partial<Pick<User, "functions" | "screens" | "screenExceptions">>;

/** As telas que a pessoa abre e de onde vem cada uma. */
export function screenAccessOf(
  user: Person,
  defs: FunctionDef[],
): ScreenAccess[] {
  const admin = isAdmin(user);
  const opens = screensFor(
    user as never,
    accessFromFunctions(user.functions, defs),
  );
  const active = defs.filter((d) => !d.archived);
  const sources = screenSources(user.functions, active, WELLMIX_BASE);
  const exceptions = screenExceptionsOf(user as never);
  const legacy =
    !exceptions && Array.isArray(user.screens)
      ? new Set<string>(validScreens(user.screens))
      : null;
  return TEAM_SCREENS.map((screen) => {
    let origin: AccessOrigin;
    if (admin) origin = { kind: "admin" };
    else if (
      exceptions?.added.includes(screen) ||
      (exceptions?.linkScreens.includes(screen) && !sources.has(screen))
    )
      origin = { kind: "added" };
    else if (exceptions?.removed.includes(screen)) origin = { kind: "removed" };
    else if (legacy)
      origin = WELLMIX_BASE.includes(screen)
        ? { kind: "base" }
        : legacy.has(screen)
          ? { kind: "legacy" }
          : { kind: "none" };
    else {
      const keys = sources.get(screen);
      origin =
        keys === undefined
          ? { kind: "none" }
          : keys.length
            ? { kind: "functions", keys }
            : { kind: "base" };
    }
    return {
      screen,
      opens: opens.has(screen),
      protected: ADMIN_ONLY.includes(screen),
      origin,
    };
  });
}

/** As funções ativas pelas caixas de Telas e links (o Início sai de `baseOff`). */
const markDefs = (defs: FunctionDef[]): FunctionScreens[] =>
  defs
    .filter((d) => !d.archived)
    .map((d) => ({
      key: d.key,
      baseOff: d.baseOff,
      screens: linkMarksOf(d).filter(
        (k) => !(WELLMIX_BASE as readonly string[]).includes(k),
      ),
    }));

/** As caixas que as funções liberam. */
export const functionMarks = (
  functions: readonly string[] | null | undefined,
  defs: FunctionDef[],
): Set<string> => inheritedScreens(functions, markDefs(defs), WELLMIX_BASE);

/**
 * Os links do menu que a pessoa abre e de onde vem cada um (dono,
 * 29/12/2026): a mesma lista de Funções e acessos → Telas e links.
 */
export function linkAccessOf(user: Person, defs: FunctionDef[]): LinkAccess[] {
  const access = accessFromFunctions(user.functions, defs);
  const screens = screensFor(user as never, access);
  const off = personLinksOff(user as never, access);
  const byScreen = new Map(
    screenAccessOf(user, defs).map((s) => [s.screen, s]),
  );
  const marks = markExceptionsOf(user as never);
  const sources = screenSources(user.functions, markDefs(defs), WELLMIX_BASE);
  return MARKABLE_LINKS.map((link) => {
    const screen = byScreen.get(link.screen)!;
    const kind = screen.origin.kind;
    const keys = sources.get(link.key);
    let origin: AccessOrigin;
    if (kind === "admin" || kind === "legacy") origin = screen.origin;
    else if (marks?.added.includes(link.key)) origin = { kind: "added" };
    else if (marks?.removed.includes(link.key)) origin = { kind: "removed" };
    // Lista antiga: a função não conta.
    else if (!marks && Array.isArray(user.screens)) origin = screen.origin;
    else if (keys?.length) origin = { kind: "functions", keys };
    else origin = { kind: keys ? "base" : "none" };
    return {
      link,
      opens: screens.has(link.screen) && !off.includes(link.key),
      protected: screen.protected,
      origin,
    };
  });
}

/** As ações que a pessoa pode fazer e as funções que liberam cada uma. */
export function actionAccessOf(
  user: Person,
  defs: FunctionDef[],
): ActionAccess[] {
  const admin = isAdmin(user);
  const active = defs.filter((d) => !d.archived);
  const sources = actionSources(user.functions, active);
  return TEAM_ACTIONS.map((action) => {
    const keys = sources.get(action) ?? [];
    return {
      action,
      allowed: admin || keys.length > 0,
      origin: admin
        ? { kind: "admin" }
        : keys.length
          ? { kind: "functions", keys }
          : { kind: "none" },
    };
  });
}

/** Quantos links do menu a pessoa abre (o número da coluna Telas); null = todos. */
export function screenCountOf(
  user: Person,
  defs: FunctionDef[],
): number | null {
  if (isAdmin(user)) return null;
  return linkAccessOf(user, defs).filter((s) => s.opens).length;
}
