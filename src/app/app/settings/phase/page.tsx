import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { requireScreen } from "@/lib/auth/guard";
import { getT } from "@/i18n/server";
import type { DictionaryKey } from "@/i18n/dictionaries";
import { Alert, Card, PageHeader, TextLink } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { ROLLOUT_AREAS, ROLLOUT_PHASE_ONE } from "@/lib/rollout";
import { rolloutSetting } from "@/lib/services/rollout";
import { saveRolloutAction } from "../../actions/rollout";

/**
 * Configurações → Fases do go-live (docs/GO_LIVE.md): liga a fase e escolhe
 * as áreas que a equipe, os fornecedores e os parceiros já podem usar. O que
 * não está marcado some do menu, do endereço, das Pendências, dos avisos e
 * dos lembretes de quem não é administrador. Só o administrador.
 */
export default async function PhasePage({
  searchParams,
}: PageProps<"/app/settings/phase">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/app/settings/phase");
  requireScreen(user, "settings");
  if (user.role !== "admin") redirect("/app/settings");
  const t = await getT();
  const { saved, error } = await searchParams;
  const state = await rolloutSetting();
  // Nada gravado ainda: a tela já vem com a fase 1 marcada, para conferir.
  const marked = new Set<string>(
    state.areas.length || state.active ? state.areas : ROLLOUT_PHASE_ONE,
  );
  const label = (key: string) => t(`rollout.area.${key}` as DictionaryKey);
  const hint = (key: string) => t(`rollout.area.${key}.hint` as DictionaryKey);

  return (
    <>
      <PageHeader
        title={t("rollout.title")}
        subtitle={t("rollout.subtitle")}
        actions={
          <TextLink href="/app/settings" className="text-sm">
            {t("settingsTabs.back")}
          </TextLink>
        }
      />
      {saved === "1" ? (
        <Alert tone="success">
          <span data-phase-saved="">{t("rollout.saved")}</span>
        </Alert>
      ) : null}
      {typeof error === "string" && error ? (
        <Alert tone="danger">{t("rollout.error", { code: error })}</Alert>
      ) : null}
      <Alert tone={state.active ? "warning" : "info"}>
        <span data-phase-state={state.active ? "on" : "off"}>
          {state.active ? t("rollout.state.on") : t("rollout.state.off")}
        </span>
      </Alert>
      <Card className="mt-3">
        <form action={saveRolloutAction} className="space-y-4" data-phase-form>
          <label className="flex items-start gap-2 text-sm font-medium text-zinc-900">
            <input
              type="checkbox"
              name="active"
              defaultChecked={state.active}
              className="mt-0.5"
              data-phase-active
            />
            <span>
              {t("rollout.active")}
              <span className="block text-xs font-normal text-zinc-500">
                {t("rollout.active.hint")}
              </span>
            </span>
          </label>
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium text-zinc-900">
              {t("rollout.areas")}
            </legend>
            <ul className="grid gap-2 sm:grid-cols-2">
              {ROLLOUT_AREAS.map((area) => (
                <li key={area.key}>
                  <label className="flex items-start gap-2 rounded-md border border-zinc-200 p-2 text-sm text-zinc-800">
                    <input
                      type="checkbox"
                      name="areas"
                      value={area.key}
                      defaultChecked={marked.has(area.key)}
                      className="mt-0.5"
                      data-phase-area={area.key}
                    />
                    <span>
                      {label(area.key)}
                      <span className="block text-xs text-zinc-500">
                        {hint(area.key)}
                      </span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </fieldset>
          <p className="text-xs text-zinc-500">{t("rollout.always")}</p>
          <SubmitButton data-phase-save>{t("rollout.save")}</SubmitButton>
        </form>
      </Card>
    </>
  );
}
