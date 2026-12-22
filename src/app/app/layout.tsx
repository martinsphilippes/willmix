import { loginLabel } from "@/lib/auth/login-id";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser, getSessionUser } from "@/lib/auth/session";
import { viewLensOf } from "@/lib/auth/profile-view";
import { listViewProfiles } from "@/lib/services/profile-view";
import { isCompanyMaster } from "@/lib/services/company-team";
import { ProfileViewSwitcher } from "@/components/profile-view-switcher";
import { PortalTabs } from "@/components/portal-tabs";
import { setProfileViewAction } from "./actions/profile-view";
import { getLocale, getLocaleChoices, getT } from "@/i18n/server";
import type { DictionaryKey } from "@/i18n/dictionaries";
import type { Translate } from "@/i18n";
import {
  flattenNav,
  isNavGroup,
  navFooterFor,
  navFor,
  sidebarNav,
  type NavLink,
} from "@/lib/nav";
import { projectManagementNav } from "@/lib/project-management";
import { getSettings } from "@/lib/settings";
import { isAdmin, isWellmix } from "@/lib/auth/permissions";
import { canOpen } from "@/lib/auth/screens";
import { partnerTypeLabelOf } from "@/lib/services/partner-access";
import {
  topicLabel,
  unreadCountFor,
  unreadDigest,
  type UnreadDigest,
} from "@/lib/services/messages";
import { UnreadMessagesBar } from "@/components/unread-messages-bar";
import { AppSidebar, MobileNav } from "@/components/app-nav";
import { flowCasesFor, flowTasksFor } from "@/lib/services/flow";
import { countByStep } from "@/lib/flow";
import { looseCounts } from "@/lib/nav-badges";
import { WellmixLogo } from "@/components/brand";
import { LogoutButton } from "@/components/logout-button";
import { PasswordChangeCard } from "@/components/password-change-card";
import { DemoSwitcher } from "@/components/demo-switcher";
import { DEMO_PASSWORD, DEMO_USERS, existingDemoAccounts } from "@/lib/seed";
import { demoAccountsEnabled } from "@/lib/demo";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { dataMode } from "@/lib/env";
import { Suspense } from "react";
import { NavigationProgress } from "@/components/navigation-progress";
import { AccessWatcher } from "@/components/access-watcher";
import { StepTouchBeacon } from "@/components/step-touch-beacon";
import { NotificationsBell } from "@/components/notifications-bell";
import { AutoTranslate } from "@/components/auto-translate";
import { accessStamp } from "@/lib/auth/access-stamp";
import { trainingLockOfLink } from "@/lib/auth/phase";
import { unreadBellCount } from "@/lib/services/notifications";
import { ChatDrawer } from "@/components/chat-drawer";
import { ChatAccess } from "@/components/chat-access";
import {
  chatErrorLabels,
  chatIdentityLabels,
  chatReplyLabels,
  chatUploadLabels,
} from "@/components/chat-upload-labels";
import { SelectOnFocus } from "@/components/select-on-focus";
import { FormKeeper } from "@/components/form-keeper";
import { PhotoTapGallery } from "@/components/photo-tap-gallery";
import { UiTexts } from "@/components/ui-texts";
import { MissingLive } from "@/components/missing-live";
import { BackButton } from "@/components/back-button";
import { GuideBubble } from "@/components/guide-bubble";
import { canUseGuide } from "@/lib/guide";

/**
 * Os ícones redondos do cabeçalho (Treinamento, Mensagens e o sino): o mesmo
 * tamanho, a mesma cor e o mesmo espaçamento.
 */
const HEADER_ICON =
  "relative inline-flex h-9 w-9 items-center justify-center rounded-full text-white/90 transition hover:bg-white/10 focus-visible:outline-white";

/**
 * Mensagens no cabeçalho, ao lado do sino: o balão com o número de mensagens
 * não lidas leva direto à conversa (o assunto com novidade abre sozinho).
 */
function MessagesLink({
  unread,
  label,
  unreadLabel,
}: {
  unread: number;
  label: string;
  unreadLabel: string;
}) {
  return (
    <Link
      href="/app/messages"
      aria-label={unread > 0 ? `${label}: ${unreadLabel}` : label}
      title={unread > 0 ? `${label}: ${unreadLabel}` : label}
      data-messages-link={unread}
      className={HEADER_ICON}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
        className="h-5 w-5"
      >
        <path d="M4 5h16v11H9l-5 4V5Z" />
      </svg>
      {unread > 0 ? (
        <span
          aria-hidden
          className="absolute -right-0.5 -top-0.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-amber-300 px-1 text-[10px] font-bold leading-none text-zinc-900 ring-2 ring-brand-700"
        >
          {unread > 99 ? "99+" : unread}
        </span>
      ) : null}
    </Link>
  );
}

/**
 * Treinamento do Portal (dono, 16/11/2026; docs/TRAINING.md): o capelo entre
 * o seletor de idiomas e as mensagens, para todo login (equipe, clientes,
 * fornecedores e demais parceiros).
 */
function TrainingLink({ label }: { label: string }) {
  return (
    <Link
      href="/app/training"
      aria-label={label}
      title={label}
      data-training-link
      className={HEADER_ICON}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
        className="h-5 w-5"
      >
        <path d="M2.5 9.5 12 5l9.5 4.5L12 14 2.5 9.5Z" />
        <path d="M6.5 12.1v3.6c0 1.5 2.5 2.8 5.5 2.8s5.5-1.3 5.5-2.8v-3.6" />
        <path d="M21.5 9.5v5" />
      </svg>
    </Link>
  );
}

/** "09/11 11:29" no idioma da tela (mesmo fuso das outras telas). */
function shortWhen(value: string, intl: string) {
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleString(intl, {
        day: "2-digit",
        month: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "America/Sao_Paulo",
      });
}

/** Faixa de mensagem nova de quem é de fora (null = nada a mostrar). */
function unreadBar(t: Translate, digest: UnreadDigest | null) {
  const latest = digest?.latest;
  if (!digest || !latest || digest.total <= 0) return null;
  const title =
    digest.total > 1
      ? t("messages.bar.many", { n: digest.total })
      : latest.authorSide === "wellmix"
        ? t("messages.notify.fromWellmix")
        : t("messages.bar.new");
  const meta = [
    latest.authorName,
    topicLabel(t, latest.topic),
    shortWhen(latest.createdAt, t.intl),
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <UnreadMessagesBar
      count={digest.total}
      title={title}
      meta={meta}
      text={latest.text}
      href={latest.href}
      openLabel={t("messages.bar.open")}
      allLabel={digest.topics > 1 ? t("messages.bar.all") : null}
    />
  );
}

/**
 * Só as contas que existem no banco (um papel novo só entra depois de criado
 * em Configurações). Quem está logado aparece sempre, mesmo sem ser conta de
 * demonstração: o seletor mostra quem é, em vez de "escolher" a primeira.
 */
function demoAccounts(
  t: Translate,
  existing: Set<string>,
  current: { email: string; name: string },
  /** O rótulo de quem está logado (o papel ou o tipo do parceiro). */
  currentLabel: string,
) {
  const list = DEMO_USERS.filter((u) => existing.has(u.email)).map((u) => ({
    email: u.email,
    label: `${t(`role.${u.role}`)} · ${u.name}`,
  }));
  if (!list.some((a) => a.email === current.email))
    list.unshift({
      email: current.email,
      label: `${currentLabel} · ${current.name}`,
    });
  return list;
}

export default async function AppLayout({ children }: LayoutProps<"/app">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/app");
  const [t, locale, localeChoices] = await Promise.all([
    getT(),
    getLocale(),
    getLocaleChoices(),
  ]);
  // Usuários da empresa: o link só para o master do parceiro (seção 15 de
  // docs/EQUIPE_ACESSOS.md). A falha da leitura só esconde o link.
  const companyMasterP = isCompanyMaster(user).catch(() => false);
  // As leituras do cabeçalho e do menu saem juntas (desempenho, 05/12/2026):
  // antes, uma esperava a outra. Cada uma segura a própria falha.
  const seesTasks = canOpen(user, "tasks");
  const flowTasksP = seesTasks
    ? flowTasksFor(user).catch((error: unknown) => {
        console.error("flowTasksFor failed", error);
        return [];
      })
    : Promise.resolve([]);
  const flowCasesP = seesTasks
    ? flowCasesFor(user).catch(() => flowTasksP)
    : flowTasksP;
  const lockedP = canOpen(user, "booking")
    ? import("@/lib/services/booking-lots")
        .then((m) => m.lockedPendingItems(user))
        .catch(() => null)
    : Promise.resolve(null);
  // Reposição e Encomendas: as solicitações que esperam a Wellmix (dono,
  // 11/12/2026). Falha aqui não derruba o portal.
  const entryP = import("@/lib/services/entry-counts")
    .then((m) => m.entryWaitingCounts(user))
    .catch((error: unknown) => {
      console.error("entryWaitingCounts failed", error);
      return null;
    });
  const sessionUserP = getSessionUser();
  const viewOptionsP = sessionUserP.then((s) =>
    isAdmin(s ?? user)
      ? listViewProfiles(t).catch((error: unknown) => {
          console.error("listViewProfiles failed", error);
          return [];
        })
      : [],
  );
  const partnerTypeP = partnerTypeLabelOf(user, t.locale).catch(
    (error: unknown) => {
      console.error("partnerTypeLabelOf failed", error);
      return null;
    },
  );
  // Tradução automática da tela (docs/TRANSLATION.md): ligada nas
  // Configurações e com a IA de verdade. Falha aqui não derruba o portal.
  const autoTranslateP = import("@/lib/services/text-translation")
    .then((m) => m.screenTranslationOn())
    .catch(() => false);
  // Mensagens não lidas (selo do item "Mensagens" e do balão do cabeçalho);
  // quem é de fora também ganha a faixa com a mais recente. Falha aqui não
  // derruba o portal.
  // Sem a tela Mensagens no perfil (Gestão de telas), o cabeçalho não traz
  // mensagens: nem a faixa da mais recente, nem os ícones e o painel de chat.
  const seesMessages = canOpen(user, "messages");
  const digestP =
    isWellmix(user) || !seesMessages
      ? Promise.resolve(null)
      : unreadDigest(user, locale).catch((error: unknown) => {
          console.error("unreadDigest failed", error);
          return null;
        });
  const unreadMessagesP = digestP.then((digest) =>
    digest
      ? digest.total
      : !seesMessages
        ? 0
        : unreadCountFor(user).catch((error: unknown) => {
            console.error("unreadCountFor failed", error);
            return 0;
          }),
  );
  // Não lidas no sino (até 100: o que a caixa de entrada mostra). Sem a tela
  // Notificações no perfil, o sino não aparece (ele levaria a uma tela negada).
  const seesNotifications = canOpen(user, "notifications");
  const unreadP = seesNotifications
    ? unreadBellCount(user).catch((error: unknown) => {
        console.error("unreadBellCount failed", error);
        return 0;
      })
    : Promise.resolve(0);
  const partnerAccountP =
    !isWellmix(user) && user.role !== "customer"
      ? getSettings()
          .then((s) => s.partnerAccountInMenu)
          .catch(() => false)
      : Promise.resolve(false);
  const [
    autoTranslate,
    digest,
    unreadMessages,
    unread,
    flowTasks,
    flowCases,
    locked,
    partnerAccount,
    sessionUserRow,
    viewOptions,
    partnerTypeLabel,
    entry,
  ] = await Promise.all([
    autoTranslateP,
    digestP,
    unreadMessagesP,
    unreadP,
    flowTasksP,
    flowCasesP,
    lockedP,
    partnerAccountP,
    sessionUserP,
    viewOptionsP,
    partnerTypeP,
    entryP,
  ]);
  // Contadores do menu (docs/FLOW_MENU.md): o que espera ação do login em
  // cada passo, das mesmas pendências da tela Pendências; vermelho quando
  // alguma já passou do prazo. Falha aqui não derruba o portal.
  // Os passos contam também os casos fora das Pendências (recebimento no CD);
  // a bolinha de Pendências é o total da tela Pendências.
  const flowCounts = countByStep(flowCases);
  // Seleção de itens (dono, 26/11/2026): os itens não trabalhados dos books
  // travados para o login (vermelho quando a trava passou do prazo).
  if (locked?.count)
    flowCounts.set("new-product/selection", {
      count: locked.count,
      overdue: locked.overdue,
    });
  // Reposição e Encomendas (dono, 11/12/2026): por solicitação, para quem
  // abre as telas (antes, por produto e só para quem não escolhe a
  // estratégia). O atraso continua o das pendências do passo.
  if (entry)
    for (const [step, count] of [
      ["new-product/replenishment", entry.replenishment],
      ["new-product/demands", entry.demands],
    ] as const) {
      const before = flowCounts.get(step);
      if (count > 0)
        flowCounts.set(step, {
          count,
          overdue: Math.min(before?.overdue ?? 0, count),
        });
    }
  const tasksOverdue = flowTasks.filter((x) => x.overdue).length;
  // Gestão do projeto (docs/PROJECT_MANAGEMENT.md): só para os logins da
  // lista, no fim do menu; para os outros, o menu não muda.
  // Conta corrente no menu do parceiro (dono, 27/11/2026): oculta até as
  // Configurações ligarem.
  const nav = [
    ...navFor(user, { partnerAccount }),
    ...projectManagementNav(user),
  ];
  const footerNav = navFooterFor(user);
  // Balões dos itens sem passo (dono, 07/12/2026; docs/FLOW_MENU.md,
  // "Balões do menu"): o caso que não caiu em nenhum passo à vista no menu
  // conta no item que acende na tela onde ele se resolve (Fretes, Conta
  // corrente, Pedidos, Encomendas do cliente…).
  const menuLeaves = [
    ...sidebarNav(nav).flatMap((entry) =>
      (isNavGroup(entry) ? entry.items : [entry]).flatMap(
        (l) => l.children ?? [l],
      ),
    ),
    ...footerNav,
  ];
  const loose = looseCounts(menuLeaves, flowCases);
  const badgeOf = (l: NavLink) => {
    const c =
      l.badge === "tasks"
        ? { count: flowTasks.length, overdue: tasksOverdue }
        : l.step
          ? flowCounts.get(l.step)
          : l.badge
            ? undefined
            : loose.get(l.href);
    if (!c || c.count <= 0) return {};
    return {
      badge: c.count,
      badgeLabel: c.overdue
        ? t("flow.badge.overdue", { n: c.count, late: c.overdue })
        : t("flow.badge", { n: c.count }),
      ...(c.overdue ? { badgeAlert: true } : {}),
    };
  };
  // Telas liberadas pelo treinamento (docs/TRAINING.md, seção 8): o item
  // da tela que ainda pede um curso fica com o cadeado e leva ao curso.
  const lockOf = (href: string) => {
    const course = trainingLockOfLink(user, href);
    return course
      ? {
          locked: {
            href: `/app/training?locked=${course}`,
            title: t("training.gate.menuTip", {
              course: t(`training.course.${course}.title` as DictionaryKey),
            }),
          },
        }
      : {};
  };
  const leaf = (l: NavLink) => ({
    href: l.href,
    label: t(l.key),
    ...(l.icon ? { icon: l.icon } : {}),
    ...(l.match ? { match: l.match } : {}),
    ...badgeOf(l),
    ...lockOf(l.href),
  });
  // Item com subitens (ex.: Entrada): abre e fecha dentro do grupo.
  const link = (l: NavLink) => ({
    ...leaf(l),
    ...(l.children ? { id: l.key, items: l.children.map(leaf) } : {}),
  });
  // Barra lateral e menu do celular sem Mensagens e Notificações (só nos
  // ícones do cabeçalho; dono, 14/11/2026). O cabeçalho e o "Voltar" seguem
  // a lista inteira (nav).
  const entries = sidebarNav(nav).map((entry) =>
    isNavGroup(entry)
      ? {
          id: entry.key,
          label: t(entry.key),
          icon: entry.icon,
          items: entry.items.map(link),
          // Item pai (ex.: Produção): o nome abre a tela; a seta, os subitens.
          ...(entry.href
            ? {
                href: entry.href,
                ...lockOf(entry.href),
                toggle: {
                  show: t("nav.group.show", { name: t(entry.key) }),
                  hide: t("nav.group.hide", { name: t(entry.key) }),
                },
              }
            : {}),
        }
      : link(entry),
  );
  const footerLinks = footerNav.map(link);
  // Tela mãe do "Voltar" sem tela anterior: os links do menu e os outros
  // endereços de cada área (as telas de Parceiros em Equipe Acessos e Parceiros).
  const menuHrefs = [...flattenNav(nav), ...footerNav].flatMap((l) => [
    l.href,
    ...(l.match ?? []),
  ]);
  const showDemo = demoAccountsEnabled();
  // Visão por perfil (docs/PROFILE_VIEW.md): o administrador de verdade
  // escolhe o perfil na barra vermelha; com um perfil escolhido, `user` é a
  // lente dele (menu, telas e dados do perfil).
  const sessionUser = sessionUserRow ?? user;
  const viewLens = viewLensOf(user);
  const viewLabel = viewLens
    ? (viewOptions.find((o) => o.key === viewLens.key)?.label ?? viewLens.key)
    : null;
  const viewSwitcher = (variant: "header" | "light") =>
    viewOptions.length ? (
      <ProfileViewSwitcher
        options={viewOptions}
        current={viewLens?.key ?? ""}
        variant={variant}
        labels={{
          title: t("profileView.title"),
          mine: t("profileView.mine"),
          internal: t("profileView.internal"),
          external: t("profileView.external"),
        }}
      />
    ) : null;
  // Embaixo do nome: o papel; nos logins de Trading, Factory, Supplier, GP e
  // tipos criados no painel (que entram como o Fornecedor), o nome do tipo.
  // Na visão por perfil, o nome do perfil.
  const roleLabel = viewLabel ?? partnerTypeLabel ?? t(`role.${user.role}`);
  // Falha aqui não derruba o portal: o seletor só fica sem as contas.
  const demoList = showDemo
    ? demoAccounts(
        t,
        await existingDemoAccounts().catch((error: unknown) => {
          console.error("existingDemoAccounts failed", error);
          return new Set<string>();
        }),
        sessionUser,
        viewLens ? t("role.admin") : roleLabel,
      )
    : [];
  const bell = seesNotifications ? (
    <NotificationsBell
      unread={unread}
      label={t("nav.notifications")}
      unreadTemplate={t("nav.notifications.unread", { n: "{n}" })}
      className={HEADER_ICON}
    />
  ) : null;
  const hasMessages = flattenNav(nav).some((l) => l.href === "/app/messages");

  const companyMaster = await companyMasterP;
  // Cartão da conta no pé da barra lateral: senha e Sair.
  const account = (
    <>
      {companyMaster ? (
        <Link
          href="/app/company-users"
          className="block rounded-lg px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100"
          data-company-users-link
        >
          {t("companyUsers.menu")}
        </Link>
      ) : null}
      <Link
        href="/app/password"
        className="block rounded-lg px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100"
        data-password-link
      >
        {t("password.menu")}
      </Link>
      <LogoutButton label={t("nav.logout")} variant="light" />
    </>
  );

  return (
    <UiTexts
      value={{
        uploading: t("uploadField.uploading"),
        ready: t("uploadField.ready"),
        failed: t("uploadField.failed"),
        stale: t("uploadField.stale"),
        tooBig: t("uploadField.tooBig"),
        camera: t("uploadField.camera"),
      }}
    >
      <div className="flex min-h-full flex-1 flex-col">
        <Suspense fallback={null}>
          <AccessWatcher stamp={accessStamp(user)} />
          {/* 1º acesso das telas de passo (dono, 17/12/2026; docs/STEP_TOUCHES.md). */}
          <StepTouchBeacon />
          {autoTranslate ? <AutoTranslate locale={locale} /> : null}
          <NavigationProgress />
          <SelectOnFocus />
          {/* Envio recusado: o digitado volta ao formulário (P5). */}
          <FormKeeper userId={user.id} />
          <MissingLive />
          {/* Tocar em qualquer foto abre a galeria (P8). */}
          <PhotoTapGallery
            labels={{
              title: t("photoTap.title"),
              close: t("photoTap.close"),
              open: t("photoTap.open"),
              count: t("photoTap.count"),
            }}
          />
        </Suspense>
        {/* Cabeçalho numa faixa só (marca, idioma, demo, treinamento, mensagens e sino),
          fixo no alto em todas as telas; o menu fica na barra lateral (no
          celular, no painel aberto pelo botão). A altura fica em --wm-header
          (globals.css), usada pela barra lateral, pelos painéis laterais
          fixos e pelos saltos para uma seção. */}
        <header
          className="sticky top-0 z-40 bg-brand-700 text-white shadow-md shadow-brand-900/20 print:static"
          data-app-header
        >
          <div className="flex h-14 w-full items-center gap-3 px-4">
            <div className="md:hidden">
              <MobileNav
                entries={entries}
                footer={footerLinks}
                labels={{
                  open: t("nav.menu"),
                  close: t("nav.menu.close"),
                  main: t("nav.main"),
                }}
                extras={
                  <>
                    <div className="flex items-center gap-3">
                      <span
                        aria-hidden
                        className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-600 text-sm font-bold text-white"
                      >
                        {user.name.trim().charAt(0).toUpperCase()}
                      </span>
                      <span className="min-w-0 leading-tight">
                        <span className="block truncate text-sm font-semibold">
                          {user.name}
                        </span>
                        <span className="block text-xs text-zinc-500">
                          {roleLabel}
                        </span>
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      {viewSwitcher("light")}
                      <LocaleSwitcher
                        locale={locale}
                        locales={localeChoices}
                        dark={false}
                        label={t("nav.language")}
                      />
                      {showDemo ? (
                        <DemoSwitcher
                          accounts={demoList}
                          current={sessionUser.email}
                          password={DEMO_PASSWORD}
                          label={t("nav.demo")}
                          variant="light"
                          errors={{
                            missing: t("demo.switch.missing"),
                            failed: t("demo.switch.failed"),
                          }}
                        />
                      ) : null}
                    </div>
                    {companyMaster ? (
                      <Link
                        href="/app/company-users"
                        className="block rounded-lg px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100"
                        data-company-users-link
                      >
                        {t("companyUsers.menu")}
                      </Link>
                    ) : null}
                    <Link
                      href="/app/password"
                      className="block rounded-lg px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100"
                      data-password-link
                    >
                      {t("password.menu")}
                    </Link>
                    <LogoutButton label={t("nav.logout")} variant="light" />
                  </>
                }
              />
            </div>
            <Link
              href="/app"
              className="flex items-center gap-2.5 rounded-md focus-visible:outline-white"
              aria-label={t("app.name")}
            >
              <WellmixLogo variant="white" className="h-7" />
              <span className="hidden border-l border-white/25 pl-2.5 text-sm font-medium text-white/85 sm:block">
                Portal
              </span>
            </Link>
            {/* Abas do portal instalado (Ctrl/⌘ + clique), entre "Portal" e "Visão". */}
            <PortalTabs
              labels={{
                bar: t("portalTabs.bar"),
                main: t("portalTabs.main"),
                close: t("portalTabs.close"),
                limit: t("portalTabs.limit"),
              }}
            />
            <div className="ml-auto flex shrink-0 items-center gap-2">
              {/* Visão por perfil: só o administrador, à esquerda do idioma. */}
              <div className="hidden md:block">{viewSwitcher("header")}</div>
              <div className="hidden md:block">
                <LocaleSwitcher
                  locale={locale}
                  locales={localeChoices}
                  dark
                  label={t("nav.language")}
                />
              </div>
              {showDemo ? (
                <div className="hidden md:block">
                  <DemoSwitcher
                    accounts={demoList}
                    current={sessionUser.email}
                    password={DEMO_PASSWORD}
                    label={t("nav.demo")}
                    errors={{
                      missing: t("demo.switch.missing"),
                      failed: t("demo.switch.failed"),
                    }}
                  />
                </div>
              ) : null}
              {/* Treinamento do Portal: todo login, em todos os tamanhos. */}
              <TrainingLink label={t("nav.training")} />
              {hasMessages ? (
                <MessagesLink
                  unread={unreadMessages}
                  label={t("nav.messages")}
                  unreadLabel={t("messages.unread", { n: unreadMessages })}
                />
              ) : null}
              {bell}
            </div>
          </div>
        </header>
        <div className="flex flex-1">
          <AppSidebar
            entries={entries}
            footer={footerLinks}
            labels={{
              main: t("nav.main"),
              collapse: t("nav.sidebar.collapse"),
              expand: t("nav.sidebar.expand"),
            }}
            account={{
              name: user.name,
              role: roleLabel,
              email: loginLabel(user.email),
              label: t("nav.user"),
              menu: account,
            }}
          />
          <div className="flex min-w-0 flex-1 flex-col">
            {viewLens ? (
              <div
                className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 bg-amber-100 px-4 py-2 text-center text-xs text-amber-950"
                data-profile-view-banner={viewLens.key}
                role="status"
              >
                <span>
                  {t("profileView.banner", { profile: viewLabel ?? "" })}
                </span>
                <form action={setProfileViewAction}>
                  <input type="hidden" name="profile" value="" />
                  <button
                    type="submit"
                    className="rounded-md bg-amber-950 px-2 py-1 font-semibold text-white hover:bg-amber-900"
                  >
                    {t("profileView.exit")}
                  </button>
                </form>
              </div>
            ) : null}
            {unreadBar(t, digest)}
            {dataMode() === "memory" &&
            process.env.NODE_ENV === "production" ? (
              <div className="bg-amber-100 px-4 py-1 text-center text-xs text-amber-900">
                {t("app.demoBanner")}
              </div>
            ) : null}
            <main className="mx-auto w-full portal-wide flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
              {/* "Voltar" em todas as telas: para a tela anterior desta aba. */}
              <Suspense fallback={null}>
                <BackButton label={t("common.back")} menu={menuHrefs} />
              </Suspense>
              {/* Senha provisória: antes da troca, nenhuma tela abre. */}
              {user.mustChangePassword ? (
                <PasswordChangeCard t={t} firstAccess />
              ) : (
                <ChatAccess enabled={seesMessages}>{children}</ChatAccess>
              )}
            </main>
            <footer className="border-t border-zinc-200 bg-white">
              <div className="mx-auto flex w-full portal-wide flex-wrap items-center justify-between gap-3 px-4 py-4 text-xs text-zinc-500">
                <div className="flex items-center gap-3">
                  <WellmixLogo className="h-5" />
                  <span>
                    {t("app.name")} · {t("app.tagline")}
                  </span>
                </div>
                <span>© Wellmix</span>
              </div>
            </footer>
          </div>
        </div>
        {/* Guia Wellmix (docs/GUIDE.md): o balão no canto, só para quem usa o
          Guia (pelo login de verdade, também na visão por perfil). */}
        {canUseGuide(sessionUser) && !user.mustChangePassword ? (
          <GuideBubble
            open={t("guide.open")}
            firstName={(user.name ?? "").trim().split(/\s+/)[0] ?? ""}
            labels={{
              title: t("guide.title"),
              subtitle: t("guide.chat.subtitle"),
              hello: t("guide.chat.hello"),
              intro: t("guide.chat.intro"),
              suggestions: [
                t("guide.chat.s1"),
                t("guide.chat.s2"),
                t("guide.chat.s3"),
                t("guide.chat.s4"),
              ],
              placeholder: t("guide.chat.placeholder"),
              send: t("guide.chat.send"),
              newChat: t("guide.chat.new"),
              full: t("guide.chat.fullGuide"),
              close: t("guide.close"),
              thinking: t("guide.chat.thinking"),
              searching: t("guide.chat.searching"),
              sources: t("guide.chat.sources"),
              copy: t("guide.chat.copy"),
              copied: t("guide.chat.copied"),
              disclaimer: t("guide.chat.disclaimer"),
              model: t("guide.chat.model"),
              models: {
                "claude-opus-5-5": t("guide.chat.model.opus"),
                "claude-sonnet-5-5": t("guide.chat.model.sonnet"),
                "claude-haiku-5-5": t("guide.chat.model.haiku"),
              },
              errors: {
                default: t("guide.chat.error.default"),
                exam_lock: t("guide.chat.error.exam_lock"),
                ai_off: t("guide.chat.error.ai_off"),
                rate_limited: t("guide.chat.error.rate_limited"),
                session_expired: t("guide.chat.error.session_expired"),
                forbidden: t("guide.chat.error.forbidden"),
                timeout: t("guide.chat.error.timeout"),
              },
            }}
          />
        ) : null}
        {/* Painel lateral de chat: abre de qualquer linha com o ícone de conversa. */}
        {seesMessages ? (
          <ChatDrawer
            labels={{
              title: t("chat.title"),
              with: t("chat.with"),
              about: t("chat.about"),
              wholeOrder: t("chat.whole.order"),
              wholeRequest: t("chat.whole.request"),
              openFull: t("chat.openFull"),
              close: t("chat.close"),
              loading: t("chat.loading"),
              noParticipants: t("chat.noParticipants"),
              error: t("chat.error"),
              attachHint: t("chat.attachHint"),
              send: t("messages.send"),
              sending: t("messages.sending"),
              placeholder: t("messages.body.placeholder"),
              you: t("messages.you"),
              wellmix: t("messages.side.wellmix"),
              empty: t("messages.empty.thread"),
              intl: t.intl,
              attach: chatUploadLabels(t),
              reply: chatReplyLabels(t),
              videoDownload: t("messages.video.download"),
              identity: chatIdentityLabels(t),
              errors: chatErrorLabels(t),
            }}
          />
        ) : null}
      </div>
    </UiTexts>
  );
}
