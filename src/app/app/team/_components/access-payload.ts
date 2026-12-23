import "server-only";
import type { Translate } from "@/i18n";
import type { DictionaryKey } from "@/i18n/dictionaries";
import type { TeamArea, TeamPosition, User } from "@/lib/db";
import { DIVISIONS, JOB_LEVELS } from "@/lib/db/schema";
import { loginLabel } from "@/lib/auth/login-id";
import { isAdmin } from "@/lib/auth/permissions";
import type { TeamInviteTexts } from "./team-invite";
import type { TeamPasswordTexts } from "./team-password";
import {
  ADMIN_ONLY,
  SCREEN_LABEL,
  WELLMIX_BASE,
  hasCustomScreens,
  screenExceptionsOf,
  screensFor,
  type Screen,
} from "@/lib/auth/screens";
import {
  accessFromFunctions,
  functionDescription,
  functionLabel,
  type FunctionDef,
} from "@/lib/auth/function-access";
import {
  MENU_LINK_GROUPS,
  linkMarksOf,
  linksOfScreen,
} from "@/lib/auth/menu-links";
import {
  PERMISSION_MODULES,
  isRetiredAction,
} from "@/lib/auth/permission-modules";
import { exceptionsOf, inheritedScreens } from "@/lib/auth/screen-picker";
import { descendantsOf } from "@/lib/services/team";
import { suggestForPosition } from "@/lib/team-import";
import type { PermissionGroup } from "./permission-list";
import type {
  EditorFunction,
  EditorMember,
  EditorOptions,
  EditorTexts,
} from "./team-access-editor";

/*
 * O que o servidor monta para as telas de permissão (Funções e acessos e o
 * painel Editar acessos): as seções por módulo, as funções com o que liberam,
 * cada pessoa com o que está gravado e os textos. Os dados vêm das regras do
 * portal (src/lib/auth/screens.ts, function-access.ts, permission-modules.ts).
 */

/** Nota curta de telas que abrem mais de um lugar do menu. */
const SCREEN_NOTE: Partial<Record<Screen, DictionaryKey>> = {
  booking: "perm.note.booking",
  quotes: "perm.note.quotes",
  purchaseStrategy: "perm.note.purchaseStrategy",
  products: "perm.note.products",
  finance: "perm.note.finance",
};

export function permissionGroups(t: Translate): {
  screens: PermissionGroup[];
  actions: PermissionGroup[];
} {
  return {
    screens: PERMISSION_MODULES.map((m) => ({
      key: m.key,
      label: t(m.label),
      items: m.screens.map((s) => ({
        key: s,
        label: t(SCREEN_LABEL[s]),
        note: [
          SCREEN_NOTE[s] ? t(SCREEN_NOTE[s]) : null,
          // Tela que abre mais de um link do menu: quais (menu-links.ts).
          linksOfScreen(s).length
            ? t("fn.link.opens", {
                list: linksOfScreen(s)
                  .map((l) => t(l.label))
                  .join(", "),
              })
            : null,
          ADMIN_ONLY.includes(s) ? t("fn.screens.adminOnly") : null,
        ]
          .filter(Boolean)
          .join(" · "),
      })),
    })),
    actions: PERMISSION_MODULES.map((m) => ({
      key: m.key,
      label: t(m.label),
      items: m.actions
        .filter((a) => !isRetiredAction(a))
        .map((a) => ({
          key: a,
          label: t(`action.${a}` as DictionaryKey),
          note: t(`action.desc.${a}` as DictionaryKey),
        })),
    })).filter((g) => g.items.length > 0),
  };
}

/**
 * "Telas e links" de Funções e acessos (dono, 23/12/2026): uma caixa por link
 * do menu, na ordem e com o nome do menu (src/lib/auth/menu-links.ts).
 */
export const functionLinkGroups = (t: Translate): PermissionGroup[] =>
  MENU_LINK_GROUPS.map((g) => ({
    key: g.key,
    label: t(g.label),
    items: g.links.map((l) => ({
      key: l.key,
      label: t(l.label),
      note: l.note ? t(l.note) : null,
      locked: l.locked,
    })),
  }));

/** Caixas marcadas numa função: telas de um link só e links do menu. */
export const functionScreenMarks = (def: FunctionDef): string[] =>
  linkMarksOf(def);

/** Funções ativas com as mesmas telas, links e ações desta. */
export function sameAccessAs(def: FunctionDef, defs: FunctionDef[]): string[] {
  const sign = (d: FunctionDef) =>
    [...functionScreenMarks(d), ...d.actions.filter((a) => !isRetiredAction(a))]
      .sort()
      .join("|");
  const mine = sign(def);
  return defs
    .filter((d) => d.key !== def.key && !d.archived && sign(d) === mine)
    .map((d) => d.key);
}

export function editorFunctions(
  defs: FunctionDef[],
  t: Translate,
): EditorFunction[] {
  return defs
    .filter((d) => !d.archived)
    .map((d) => ({
      key: d.key,
      label: functionLabel(d.key, defs, (k) => t(k as DictionaryKey)),
      description: d.builtin
        ? functionDescription(d.key, (k) => t(k as DictionaryKey))
        : null,
      screens: d.screens,
      baseOff: d.baseOff,
      actions: d.actions.filter((a) => !isRetiredAction(a)),
    }));
}

/**
 * Uma pessoa para o editor. Personalizado: as exceções gravadas, ou, num
 * cadastro com a lista antiga marcada uma a uma, a diferença entre ela e o
 * que as funções liberam hoje (salvar grava como exceções).
 */
export function editorMember(
  member: User,
  team: User[],
  defs: FunctionDef[],
): EditorMember {
  const custom = hasCustomScreens(member);
  const saved = screenExceptionsOf(member);
  const active = defs.filter((d) => !d.archived);
  const exceptions =
    saved ??
    (custom
      ? exceptionsOf(
          screensFor(member, accessFromFunctions(member.functions, defs)),
          inheritedScreens(member.functions, active, WELLMIX_BASE),
        )
      : { added: [], removed: [] });
  return {
    id: member.id,
    name: member.name,
    login: loginLabel(member.email),
    admin: isAdmin(member),
    jobLevel: member.jobLevel ?? "",
    areaId: member.areaId ?? "",
    positionId: member.positionId ?? "",
    reviewNote: member.reviewNote ?? "",
    division: member.division ?? "",
    managerUserId: member.managerUserId ?? "",
    functions: (member.functions ?? []).filter((f) =>
      active.some((d) => d.key === f),
    ),
    custom,
    exceptions: {
      added: [...exceptions.added],
      removed: [...exceptions.removed],
    },
    blockedManagers: [member.id, ...descendantsOf(member.id, team)],
  };
}

export function editorOptions(
  team: User[],
  t: Translate,
  areas: TeamArea[] = [],
  positions: TeamPosition[] = [],
  defs: FunctionDef[] = [],
): EditorOptions {
  // O cargo sugere funções e nível (D13; as mesmas regras da importação da
  // planilha): só as funções ativas.
  const active = new Set(defs.filter((d) => !d.archived).map((d) => d.key));
  return {
    levels: JOB_LEVELS.map((l) => ({
      value: l,
      label: t(`level.${l}` as DictionaryKey),
    })),
    // Áreas (Equipe Acessos e Parceiros → Áreas): a desativada só aparece em
    // quem já está nela (o editor filtra).
    areas: areas.map((a) => ({
      value: a.id,
      label: a.name,
      active: a.active,
    })),
    // Cargos (Equipe Acessos e Parceiros → Cargos), com a área de cada um:
    // escolhido o cargo, a área vem junto. O desativado só aparece em quem
    // já está nele (o editor filtra).
    positions: positions.map((p) => {
      const suggestion = suggestForPosition(p);
      return {
        value: p.id,
        label: p.name,
        active: p.active,
        areaId: p.areaId ?? "",
        suggestedFunctions: suggestion.functions.filter((f) => active.has(f)),
        suggestedLevel: suggestion.level,
      };
    }),
    divisions: DIVISIONS.map((d) => ({
      value: d,
      label: t(`division.${d}` as DictionaryKey),
    })),
    managers: team.map((m) => ({ value: m.id, label: m.name })),
  };
}

export function editorTexts(t: Translate): EditorTexts {
  return {
    title: t("team.edit"),
    close: t("team.modal.close"),
    level: t("team.col.level"),
    area: t("team.col.area"),
    areaNote: t("access.areaNote"),
    inactiveSuffix: t("area.inactiveSuffix"),
    position: t("team.col.position"),
    positionNote: t("access.positionNote"),
    suggestion: t("access.positionSuggestion"),
    suggestionApply: t("access.positionSuggestion.apply"),
    suggestionNote: t("access.positionSuggestion.note"),
    positionInactiveSuffix: t("position.inactiveSuffix"),
    areaFromPosition: t("access.areaFromPosition"),
    noArea: t("position.noArea"),
    reviewTitle: t("team.review.title"),
    reviewDone: t("team.review.done"),
    division: t("team.col.division"),
    manager: t("team.col.manager"),
    none: t("team.none"),
    functions: t("team.col.functions"),
    addFunction: t("access.addFunction"),
    removeFunction: t("access.removeFunction"),
    noFunctions: t("access.noFunctions"),
    modeDefault: t("team.screens.mode.default"),
    modeDefaultHint: t("access.modeDefaultHint"),
    modeCustom: t("access.modeCustom"),
    modeCustomHint: t("access.modeCustomHint"),
    effective: t("access.effective"),
    screensTab: t("fn.view.screens"),
    actionsTab: t("fn.view.actions"),
    count: t("perm.count"),
    empty: t("perm.empty"),
    inherited: t("access.inherited"),
    portalDefault: t("access.portalDefault"),
    manualAdded: t("access.manualAdded"),
    manualRemoved: t("access.manualRemoved"),
    admin: t("access.adminBadge"),
    adminNote: t("team.screens.adminNote"),
    actionsNote: t("access.actionsNote"),
    levelNote: t("access.levelNote"),
    cancel: t("common.cancel"),
    save: t("access.save"),
    saving: t("access.saving"),
    saved: t("access.saved"),
    dirty: t("access.dirty"),
    discard: t("access.discard"),
    deleteLink: t("team.delete.open"),
    intl: t.intl,
  };
}

/** Textos do convite de primeiro acesso (docs/EQUIPE_ACESSOS.md, seção 14). */
export function inviteTexts(t: Translate): TeamInviteTexts {
  const codes = [
    "invite_no_email",
    "invite_suspended",
    "invite_unavailable",
    "invite_rate",
    "invite_failed",
  ] as const;
  return {
    title: t("team.invite.title"),
    send: t("team.invite.send"),
    confirm: t("team.invite.confirm"),
    sent: t("team.invite.saved"),
    generate: t("team.invite.link"),
    confirmLink: t("team.invite.confirmLink"),
    linkReady: t("team.invite.linkReady"),
    copy: t("team.invite.copy"),
    copied: t("team.invite.copied"),
    hint: t("team.invite.hint"),
    noEmail: t("team.invite.noEmail"),
    suspended: t("team.invite.suspended"),
    errors: Object.fromEntries(
      codes.map((c) => [c, t(`team.error.${c}` as DictionaryKey)]),
    ),
    fallbackError: t("common.unexpected"),
  };
}

/** Textos da senha definida pelo administrador (docs/EQUIPE_ACESSOS.md, seção 16). */
export function passwordTexts(t: Translate): TeamPasswordTexts {
  const codes = [
    "user_password_short",
    "password_self",
    "password_unavailable",
    "not_found",
  ] as const;
  return {
    title: t("team.password.title"),
    label: t("team.password.label"),
    show: t("team.password.show"),
    hide: t("team.password.hide"),
    mustChange: t("team.password.mustChange"),
    save: t("team.password.save"),
    confirm: t("team.password.confirm"),
    saved: t("team.password.saved"),
    hint: t("team.password.hint"),
    self: t("team.password.self"),
    errors: Object.fromEntries(
      codes.map((c) => [c, t(`team.error.${c}` as DictionaryKey)]),
    ),
    fallbackError: t("common.unexpected"),
  };
}
