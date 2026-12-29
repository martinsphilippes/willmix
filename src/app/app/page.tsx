import { redirect } from "next/navigation";
import {
  SCREENS,
  SCREEN_LABEL,
  canOpen,
  startPathFor,
  type Screen,
} from "@/lib/auth/screens";
import { getCurrentUser } from "@/lib/auth/session";
import { isWellmix } from "@/lib/auth/permissions";
import { linksOffOf } from "@/lib/auth/menu-links";
import { rolloutOf } from "@/lib/auth/access-cache";
import { isPathReleased } from "@/lib/rollout";
import { phaseStartPath } from "@/lib/nav";
import { getT } from "@/i18n/server";
import { ControlTower } from "@/components/control-tower";
import { TaskList } from "@/components/task-list";
import { Alert, Empty, PageHeader } from "@/components/ui";

/**
 * Início: Control Tower para a Wellmix; Solicitações para o cliente (com as
 * pendências e os pedidos em andamento no topo); pendências para os demais papéis.
 */
export default async function AppHome({ searchParams }: PageProps<"/app">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/app");
  const { filter, card, stage, group, denied, notyet } = await searchParams;
  // Tela negada (?denied=…): o aviso segue para o início de cada papel.
  const deniedQs =
    typeof denied === "string" && /^[a-zA-Z]{1,30}$/.test(denied)
      ? `?denied=${denied}`
      : "";
  // Go-live gradual (docs/GO_LIVE.md): a lente da fase; nula para o
  // administrador e com a fase desligada.
  const lens = rolloutOf(user);
  const released = (path: string) =>
    !lens || isPathReleased(lens.areas, user, path);
  const notYet = notyet === "1";
  // O início da equipe (Control Tower) ainda não foi liberado nesta fase:
  // vai ao primeiro item do menu, que já vem só com as áreas liberadas.
  if (isWellmix(user) && !released("/app")) {
    const start = phaseStartPath(user);
    redirect(notYet ? `${start}?notyet=1` : `${start}${deniedQs}`);
  }
  // Control Tower desmarcado nas funções do login (Equipe → Funções, card
  // "Início"): vai à primeira tela do menu que ele abre. Sem nenhuma, fica
  // aqui com a saudação (abaixo), sem entrar em ciclo.
  if (isWellmix(user) && !canOpen(user, "home")) {
    // Com links desmarcados nas funções, o primeiro que o menu mostra.
    const start = linksOffOf(user).length
      ? phaseStartPath(user)
      : startPathFor(user);
    if (start && start !== "/app") redirect(`${start}${deniedQs}`);
  } else if (isWellmix(user)) {
    return (
      <ControlTower
        user={user}
        filter={typeof filter === "string" ? filter : undefined}
        card={typeof card === "string" ? card : undefined}
        stage={typeof stage === "string" ? stage : undefined}
        group={typeof group === "string" ? group : undefined}
        denied={typeof denied === "string" ? denied : undefined}
      />
    );
  }
  // Cliente: a vitrine; sem empresa vinculada, a lista de solicitações.
  // Sem a vitrine no perfil (Gestão de telas), vai às solicitações; sem as
  // duas, fica aqui, nas pendências (não entra em ciclo).
  if (user.role === "customer") {
    if (user.partyId && canOpen(user, "explore") && released("/app/explore"))
      redirect(`/app/explore${deniedQs}`);
    if (canOpen(user, "requests") && released("/app/requests"))
      redirect(`/app/requests${deniedQs}`);
  }
  // Sem Pendências no perfil (Gestão de telas): o início fica com a saudação
  // e o aviso da tela negada; a lista de pendências não aparece aqui também.
  if (!canOpen(user, "tasks")) {
    const t = await getT();
    const deniedScreen =
      typeof denied === "string" &&
      (SCREENS as readonly string[]).includes(denied)
        ? (denied as Screen)
        : null;
    return (
      <>
        <PageHeader
          title={t("nav.home")}
          subtitle={t("home.welcome", { name: user.name })}
        />
        {deniedScreen ? (
          <Alert tone="warning">
            {t("access.denied", { screen: t(SCREEN_LABEL[deniedScreen]) })}
          </Alert>
        ) : null}
        {notYet ? (
          <Alert tone="info">
            <span data-phase-not-yet="">{t("rollout.notYet")}</span>
          </Alert>
        ) : null}
        <Empty>
          <span data-home-no-tasks="">{t("partnerAccess.home.noTasks")}</span>
        </Empty>
      </>
    );
  }
  return (
    <TaskList
      user={user}
      denied={typeof denied === "string" ? denied : null}
      notYet={notYet}
    />
  );
}
