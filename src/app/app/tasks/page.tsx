import { requireScreen } from "@/lib/auth/guard";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { TaskList } from "@/components/task-list";
import { LinkButton } from "@/components/ui";
import { getT } from "@/i18n/server";
import { desksFor } from "@/lib/services/desks";
import { HeldTasks } from "@/components/held-tasks";
import { isWellmix } from "@/lib/auth/permissions";

export default async function TasksPage({
  searchParams,
}: PageProps<"/app/tasks">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/app/tasks");
  requireScreen(user, "tasks");
  // Filtros: ?due=overdue|today|week|later|none e ?type=<etapa ou tipo>.
  const { due, type, heldPage, notyet } = await searchParams;
  const t = await getT();
  // Bolsão das agências (dono, 18/12/2026; docs/AGENCY_POOL.md): a agência
  // chega ao bolsão pelas Pendências; a Wellmix vê as postergações pedidas.
  const agencyPool =
    user.role === "agency" || isWellmix(user)
      ? await import("@/lib/services/agency-lock")
      : null;
  const poolCount =
    user.role === "agency" ? await agencyPool!.agencyPoolCount() : null;
  const extensions = isWellmix(user)
    ? await agencyPool!.pendingAgencyExtensions().catch(() => [])
    : [];
  return (
    <>
      {poolCount !== null ? (
        <div className="mb-3 flex justify-end">
          <LinkButton
            href="/app/orders/agency-pool"
            variant={poolCount ? "primary" : "secondary"}
            data-agency-pool-link
          >
            {t("agencyPool.link", { n: poolCount })}
          </LinkButton>
        </div>
      ) : null}
      {extensions.length ? (
        <div className="mb-3 flex justify-end">
          <LinkButton
            href="/app/orders/agency-pool"
            data-agency-extension-pending
          >
            {t("agencyPool.task.extension")} ({extensions.length})
          </LinkButton>
        </div>
      ) : null}
      {/* Mesa de trabalho do papel (docs/DESKS.md): as filas da área. */}
      {desksFor(user).length ? (
        <div className="mb-3 flex justify-end">
          <LinkButton href="/app/tasks/desk" variant="secondary" data-desk-link>
            {t("desk.link")}
          </LinkButton>
        </div>
      ) : null}
      <TaskList
        user={user}
        due={typeof due === "string" ? due : null}
        group={typeof type === "string" ? type : null}
        notYet={notyet === "1"}
      />
      {/* Histórico do Sankhya em espera: a atividade em aberto, à parte. */}
      {isWellmix(user) ? (
        <HeldTasks
          user={user}
          page={Number(typeof heldPage === "string" ? heldPage : 1) || 1}
          t={t}
        />
      ) : null}
    </>
  );
}
