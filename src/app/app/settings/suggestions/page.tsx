import { redirect } from "next/navigation";
import { ActionError } from "@/components/action-error";
import { ActionForm } from "@/components/action-form";
import { ClampText } from "@/components/clamp-text";
import { LinkTabs } from "@/components/link-tabs";
import { QuickDialog } from "@/components/quick-dialog";
import { SubmitButton } from "@/components/submit-button";
import { ActionsTd, ActionsTh, PencilIcon } from "@/components/table-parts";
import {
  Badge,
  Card,
  Empty,
  Field,
  PageHeader,
  Table,
  Td,
  Textarea,
  TextLink,
  Th,
} from "@/components/ui";
import type { Translate } from "@/i18n";
import { getT } from "@/i18n/server";
import { requireScreen } from "@/lib/auth/guard";
import { getCurrentUser } from "@/lib/auth/session";
import { formatDateTime } from "@/lib/dates";
import type { Suggestion, SuggestionTriage } from "@/lib/db";
import { listViewProfiles } from "@/lib/services/profile-view";
import {
  listSuggestions,
  SUGGESTION_TABS,
  suggestionTab,
  type SuggestionTab,
} from "@/lib/services/suggestions";
import {
  editSuggestionAction,
  triageSuggestionAction,
} from "../../actions/suggestions";

const PATH = "/app/settings/suggestions";
const fileOf = (s: Suggestion, file: "element" | "page" | "audio") =>
  `/api/suggestions/${s.id}/${file}`;

const TRIAGE_TONE = {
  new: "info",
  analyzing: "warning",
  discarded: "neutral",
} as const;
const RESOLUTION_TONE = {
  full: "success",
  partial: "warning",
  dismissed: "neutral",
} as const;

/**
 * Configurações → Sugestões (docs/SUGESTOES.md): o que a equipe pediu pelo
 * Modo Sugestão. O administrador marca "em análise" ou descarta; resolvido e
 * a resolução voltam da avaliação. Só o administrador, porque a foto mostra a
 * tela como quem sugeriu a via.
 */
export default async function SuggestionsPage({
  searchParams,
}: PageProps<"/app/settings/suggestions">) {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${PATH}`);
  requireScreen(user, "settings");
  if (user.role !== "admin") redirect("/app/settings");
  const [t, sp, rows] = await Promise.all([
    getT(),
    searchParams,
    listSuggestions(),
  ]);
  const profiles = new Map(
    rows.some((s) => s.viewProfile)
      ? (await listViewProfiles(t)).map((p) => [p.key, p.label])
      : [],
  );
  const tab: SuggestionTab =
    SUGGESTION_TABS.find((key) => key === sp.tab) ?? "open";
  const inTab = (key: SuggestionTab) =>
    key === "all" ? rows : rows.filter((s) => suggestionTab(s) === key);
  const shown = inTab(tab);

  return (
    <>
      <PageHeader
        title={t("suggestions.title")}
        subtitle={t("suggestions.subtitle")}
      />
      {typeof sp.error === "string" && sp.error ? (
        <ActionError t={t}>{t("common.error")}</ActionError>
      ) : null}
      <LinkTabs
        label={t("suggestions.tabs")}
        tabs={SUGGESTION_TABS.map((key) => ({
          id: key,
          label: t(`suggestions.tab.${key}`),
          href: key === "open" ? PATH : `${PATH}?tab=${key}`,
          count: inTab(key).length,
          active: key === tab,
        }))}
      />
      <Card className="mt-3">
        {shown.length ? (
          <Table>
            <thead>
              <tr>
                <Th>{t("suggestions.col.when")}</Th>
                <Th>{t("suggestions.col.who")}</Th>
                <Th>{t("suggestions.col.part")}</Th>
                <Th>{t("suggestions.col.body")}</Th>
                <Th>{t("suggestions.col.triage")}</Th>
                <Th>{t("suggestions.col.resolved")}</Th>
                <Th>{t("suggestions.col.resolution")}</Th>
                <ActionsTh label={t("suggestions.col.actions")} />
              </tr>
            </thead>
            <tbody>
              {shown.map((s) => (
                <tr key={s.id} data-suggestion-row={s.id}>
                  <Td className="whitespace-nowrap tabular-nums">
                    {formatDateTime(s.createdAt, t.intl)}
                  </Td>
                  <Td>
                    <span className="block whitespace-nowrap">
                      {s.userName}
                    </span>
                    {s.viewProfile ? (
                      <span className="block text-xs text-zinc-500">
                        {t("suggestions.view", {
                          profile: profiles.get(s.viewProfile) ?? s.viewProfile,
                        })}
                      </span>
                    ) : null}
                  </Td>
                  <Td>
                    <Detail s={s} t={t} />
                    <TextLink href={s.path} className="mt-1 block">
                      {s.pageTitle || s.path}
                    </TextLink>
                    <span
                      className="block max-w-44 truncate font-mono text-xs text-zinc-500"
                      title={s.selector}
                      data-no-translate
                    >
                      {s.selector}
                    </span>
                  </Td>
                  <Td className="min-w-44 max-w-80">
                    <div className="flex items-start gap-1">
                      <div className="min-w-0 flex-1">
                        {" "}
                        {s.body ? (
                          <ClampText
                            text={s.body}
                            lines={2}
                            preserveLines
                            more={t("suggestions.more")}
                            less={t("suggestions.less")}
                          />
                        ) : (
                          <Badge>{t("suggestions.voiceOnly")}</Badge>
                        )}
                      </div>
                      <EditButton s={s} t={t} />
                    </div>
                    {s.audioKey ? (
                      <audio
                        controls
                        preload="none"
                        src={fileOf(s, "audio")}
                        className="mt-1 h-8 w-44 max-w-full"
                      />
                    ) : null}
                  </Td>
                  <Td data-suggestion-triage={s.triage ?? "new"}>
                    <Badge tone={TRIAGE_TONE[s.triage ?? "new"]}>
                      {t(`suggestions.triage.${s.triage ?? "new"}`)}
                    </Badge>
                  </Td>
                  <Td data-suggestion-resolved={s.resolved ? "yes" : "no"}>
                    <Badge tone={s.resolved ? "success" : "neutral"}>
                      {t(`suggestions.resolved.${s.resolved ? "yes" : "no"}`)}
                    </Badge>
                  </Td>
                  <Td data-suggestion-resolution={s.resolution ?? ""}>
                    {s.resolution ? (
                      <Badge tone={RESOLUTION_TONE[s.resolution]}>
                        {t(`suggestions.resolution.${s.resolution}`)}
                      </Badge>
                    ) : (
                      "—"
                    )}
                    {s.resolutionNote ? (
                      <ClampText
                        text={s.resolutionNote}
                        lines={2}
                        className="mt-1 max-w-64 text-xs text-zinc-600"
                        more={t("suggestions.more")}
                        less={t("suggestions.less")}
                      />
                    ) : null}
                  </Td>
                  <ActionsTd>
                    {s.triage !== "analyzing" ? (
                      <TriageButton s={s} t={t} triage="analyzing" />
                    ) : null}
                    {s.triage !== "discarded" ? (
                      <TriageButton s={s} t={t} triage="discarded" />
                    ) : null}
                    {s.triage ? (
                      <TriageButton s={s} t={t} triage={null} />
                    ) : null}
                  </ActionsTd>
                </tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <Empty>{t("suggestions.empty")}</Empty>
        )}
      </Card>
    </>
  );
}

/** O lápis abre o texto para editar; as fotos e a voz não mudam. */
function EditButton({ s, t }: { s: Suggestion; t: Translate }) {
  return (
    <QuickDialog
      // Gravou: a linha volta com outra data, e a caixa fecha.
      key={s.updatedAt}
      label={<PencilIcon />}
      hint={t("suggestions.edit")}
      title={t("suggestions.edit")}
      closeLabel={t("suggestions.close")}
      size="md"
      lazy
      closeOnSubmit={false}
      className="-mt-1 h-7 w-7 shrink-0 border-0! p-0! text-zinc-500 hover:text-brand-700"
      data-suggestion-edit={s.id}
    >
      <ActionForm
        action={editSuggestionAction}
        errors={{ suggestion_empty: t("suggestions.edit.empty") }}
        fallbackError={t("common.error")}
        className="whitespace-normal"
      >
        <div className="space-y-3">
          <input type="hidden" name="id" value={s.id} />
          <Field
            label={t("suggestions.col.body")}
            hint={s.audioKey ? t("suggestions.edit.voice") : undefined}
          >
            <Textarea
              name="body"
              defaultValue={s.body ?? ""}
              rows={6}
              maxLength={5000}
              required={!s.audioKey}
              data-suggestion-edit-body=""
            />
          </Field>
          {s.audioKey ? (
            <audio
              controls
              preload="none"
              src={fileOf(s, "audio")}
              className="h-8 w-full"
            />
          ) : null}
          <div className="flex justify-end">
            <SubmitButton data-suggestion-edit-save="">
              {t("common.save")}
            </SubmitButton>
          </div>
        </div>
      </ActionForm>
    </QuickDialog>
  );
}

function TriageButton({
  s,
  t,
  triage,
}: {
  s: Suggestion;
  t: Translate;
  triage: SuggestionTriage | null;
}) {
  return (
    <form action={triageSuggestionAction}>
      <input type="hidden" name="id" value={s.id} />
      <input type="hidden" name="triage" value={triage ?? ""} />
      <SubmitButton
        variant={triage ? "secondary" : "ghost"}
        className="min-h-0! px-2! py-1! text-xs!"
        data-suggestion-act={triage ?? "undo"}
      >
        {t(
          triage === "analyzing"
            ? "suggestions.act.analyze"
            : triage === "discarded"
              ? "suggestions.act.discard"
              : "suggestions.act.undo",
        )}
      </SubmitButton>
    </form>
  );
}

/** A foto da parte abre a caixa com a tela inteira e o identificador. */
function Detail({ s, t }: { s: Suggestion; t: Translate }) {
  const lines: [string, string | null | undefined][] = [
    [t("suggestions.detail.url"), s.path],
    [t("suggestions.detail.selector"), s.selector],
    [t("suggestions.detail.tag"), s.elementTag],
    [t("suggestions.detail.viewport"), s.viewport],
  ];
  return (
    <QuickDialog
      title={t("suggestions.detail")}
      closeLabel={t("suggestions.close")}
      hint={t("suggestions.detail")}
      size="wide"
      lazy
      className="h-auto! p-1!"
      label={
        s.elementPhotoKey ? (
          // eslint-disable-next-line @next/next/no-img-element -- foto protegida, servida pela rota
          <img
            src={fileOf(s, "element")}
            alt={s.elementText ?? ""}
            loading="lazy"
            className="max-h-16 max-w-36 object-contain"
          />
        ) : (
          t("suggestions.detail")
        )
      }
    >
      <div className="space-y-3 whitespace-normal">
        {s.body ? (
          <p className="whitespace-pre-line text-sm">{s.body}</p>
        ) : null}
        {s.pagePhotoKey ? (
          // eslint-disable-next-line @next/next/no-img-element -- foto protegida, servida pela rota
          <img
            src={fileOf(s, "page")}
            alt={t("suggestions.detail.page")}
            // Só baixa com a caixa aberta.
            loading="lazy"
            className="w-full rounded-lg border border-zinc-200"
            data-photo-no-preview=""
            data-suggestion-page-photo=""
          />
        ) : null}
        <dl className="space-y-2 text-xs" data-no-translate>
          {lines.map(([label, value]) =>
            value ? (
              <div key={label}>
                <dt className="font-semibold text-zinc-600">{label}</dt>
                <dd className="break-all font-mono text-zinc-800">{value}</dd>
              </div>
            ) : null,
          )}
        </dl>
      </div>
    </QuickDialog>
  );
}
