import { redirect } from "next/navigation";
import { ActionError } from "@/components/action-error";
import { SubmitButton } from "@/components/submit-button";
import { Alert, Card, PageHeader } from "@/components/ui";
import { getT } from "@/i18n/server";
import { requireScreen } from "@/lib/auth/guard";
import { getCurrentUser } from "@/lib/auth/session";
import { formatDateTime } from "@/lib/dates";
import { testSeedStatus } from "@/lib/services/test-seed";
import {
  restoreTestSeedAction,
  saveTestSeedAction,
} from "../../actions/test-seed";

/** A restauração corre dentro da ação desta tela. */
export const maxDuration = 300;

/**
 * Configurações → Carga de teste (docs/CARGA_TESTE.md): liga os itens
 * [TESTE], diz se os perfis de fora veem todos e restaura na hora. Só o
 * administrador.
 */
export default async function TestSeedPage({
  searchParams,
}: PageProps<"/app/settings/test-seed">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/app/settings/test-seed");
  requireScreen(user, "settings");
  if (user.role !== "admin") redirect("/app/settings");
  const [t, { saved, restored, error }, status] = await Promise.all([
    getT(),
    searchParams,
    testSeedStatus(),
  ]);
  const when = (iso: string) => formatDateTime(iso, t.intl);
  const { state } = status;

  return (
    <>
      <PageHeader
        title={t("testSeed.title")}
        subtitle={t("testSeed.subtitle")}
      />
      {saved === "1" || restored === "1" ? (
        <Alert tone="success">
          <span data-test-seed-done="">
            {t(restored === "1" ? "testSeed.restored" : "testSeed.saved")}
          </span>
        </Alert>
      ) : null}
      {typeof error === "string" && error ? (
        <ActionError t={t}>
          {error === "test_seed_running"
            ? t("testSeed.error.running")
            : t("testSeed.error", { code: error })}
        </ActionError>
      ) : null}
      {state && !state.ok ? (
        <Alert tone="warning">
          {t("testSeed.lastError", {
            when: when(state.at),
            error: state.error ?? "",
          })}
        </Alert>
      ) : null}
      <Alert tone={status.enabled ? "warning" : "info"}>
        <div
          data-test-seed-state={status.enabled ? "on" : "off"}
          className="space-y-1"
        >
          <p>{t(status.enabled ? "testSeed.on" : "testSeed.off")}</p>
          {status.running ? <p>{t("testSeed.running")}</p> : null}
          {status.enabled && state?.ok ? (
            <p>
              {t("testSeed.last", {
                when: when(state.at),
                rows: state.rows.toLocaleString(t.intl),
                seconds: Math.max(1, Math.round(state.ms / 1000)),
              })}
            </p>
          ) : null}
          {status.nextAt ? (
            <p>{t("testSeed.next", { when: when(status.nextAt) })}</p>
          ) : null}
        </div>
      </Alert>
      <Card className="mt-3">
        <form action={saveTestSeedAction} className="space-y-4">
          <label className="flex items-start gap-2 text-sm font-medium text-zinc-900">
            <input
              type="checkbox"
              name="enabled"
              defaultChecked={status.enabled}
              className="mt-0.5"
              data-test-seed-enabled
            />
            <span>
              {t("testSeed.enabled")}
              <span className="block text-xs font-normal text-zinc-500">
                {t("testSeed.enabled.hint")}
              </span>
            </span>
          </label>
          <label className="flex items-start gap-2 text-sm font-medium text-zinc-900">
            <input
              type="checkbox"
              name="showExternal"
              defaultChecked={status.showExternal}
              className="mt-0.5"
              data-test-seed-external
            />
            <span>
              {t("testSeed.external")}
              <span className="block text-xs font-normal text-zinc-500">
                {t("testSeed.external.hint")}
              </span>
            </span>
          </label>
          <SubmitButton
            pendingText={t("testSeed.restoring")}
            data-test-seed-save
          >
            {t("testSeed.save")}
          </SubmitButton>
        </form>
        {status.enabled ? (
          <form action={restoreTestSeedAction} className="mt-3">
            <SubmitButton
              variant="secondary"
              pendingText={t("testSeed.restoring")}
              data-test-seed-restore
            >
              {t("testSeed.restore")}
            </SubmitButton>
          </form>
        ) : null}
      </Card>
      <Card className="mt-3">
        <h2 className="text-sm font-semibold text-zinc-900">
          {t("testSeed.how")}
        </h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-zinc-700">
          <li>{t("testSeed.how.1")}</li>
          <li>{t("testSeed.how.2")}</li>
          <li>{t("testSeed.how.3")}</li>
        </ul>
        <h2 className="mt-4 text-sm font-semibold text-zinc-900">
          {t("testSeed.scenarios", { n: status.scenarios.length })}
        </h2>
        <ul className="mt-2 grid list-disc gap-x-6 gap-y-1 pl-5 text-sm text-zinc-700 sm:grid-cols-2 lg:grid-cols-3">
          {status.scenarios.map((name) => (
            <li key={name}>{name}</li>
          ))}
        </ul>
      </Card>
    </>
  );
}
