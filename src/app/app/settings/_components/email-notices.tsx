import { LOCALES } from "@/lib/db/schema";
import { LOCALE_NAMES, type Translate } from "@/i18n";
import type { DictionaryKey } from "@/i18n/dictionaries";
import {
  EMAIL_BODY_MAX,
  EMAIL_SECURITY,
  EMAIL_SUBJECT_MAX,
  EMAIL_TEMPLATE_KINDS,
  EMAIL_TEMPLATE_VARS,
  hasMailbox,
  type EmailMissing,
} from "@/lib/email-notices";
import type { EmailSettingsView } from "@/lib/services/email-notices";
import {
  Alert,
  Badge,
  Card,
  Field,
  Input,
  Select,
  Textarea,
} from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { testEmailAction } from "../../actions/email-notices";

/*
 * E-mail dos avisos nas Configurações → Acesso e manutenção (dono,
 * 21/12/2026, D11; docs/SETTINGS.md, "E-mail dos avisos"). Só o
 * administrador vê. A chave, o provedor e os modelos ficam no formulário
 * único (o Salvar do pé grava, `saveSettingsAction`); a senha é só escrita.
 * O e-mail de teste tem formulário próprio, fora do principal.
 */

const when = (t: Translate, iso: string | null | undefined) =>
  iso
    ? new Date(iso).toLocaleString(t.intl, { timeZone: "America/Sao_Paulo" })
    : "";

const missingText = (t: Translate, missing: EmailMissing[]) =>
  missing.map((m) => t(`emailNotice.missing.${m}` as DictionaryKey)).join(", ");

/** Os campos do quadro, dentro do formulário das Configurações. */
export function EmailNoticesGroup({
  t,
  view,
}: {
  t: Translate;
  view: EmailSettingsView;
}) {
  const p = view.provider;
  const grid = "field-grid @sm:grid-cols-2 @3xl:grid-cols-3 @5xl:grid-cols-4";
  return (
    <Card
      title={
        <span className="inline-flex flex-wrap items-center gap-2">
          {t("emailNotice.group")}
          <Badge tone={view.enabled ? "success" : "neutral"}>
            {t(view.enabled ? "emailNotice.state.on" : "emailNotice.state.off")}
          </Badge>
          <Badge tone={view.missing.length ? "warning" : "success"}>
            {view.missing.length
              ? t("emailNotice.state.missing", {
                  list: missingText(t, view.missing),
                })
              : t("emailNotice.state.complete")}
          </Badge>
        </span>
      }
      className="@container"
    >
      <div id="email-notices" className="scroll-mt-24" />
      <input type="hidden" name="email.__form" value="1" />
      <div className="space-y-4" data-settings-email>
        <p className="-mt-1 text-xs leading-relaxed text-zinc-500">
          {t("emailNotice.hint")}
        </p>
        <div className={grid}>
          <Field
            label={t("emailNotice.enabled")}
            hint={t("emailNotice.enabledHint")}
          >
            <Select
              name="emailEnabled"
              defaultValue={String(view.enabled)}
              data-setting-email-enabled
            >
              <option value="true">{t("common.yes")}</option>
              <option value="false">{t("common.no")}</option>
            </Select>
          </Field>
        </div>

        <div className="space-y-2">
          <p className="text-sm font-semibold text-zinc-900">
            {t("emailNotice.provider.title")}
          </p>
          <p className="text-xs leading-relaxed text-zinc-500">
            {t("emailNotice.provider.hint")}
          </p>
          <div className={grid} data-settings-email-provider>
            <Field label={t("emailNotice.host")}>
              <Input
                name="email.host"
                defaultValue={p.host}
                maxLength={255}
                autoComplete="off"
                spellCheck={false}
                placeholder="smtp.exemplo.com"
              />
            </Field>
            <Field label={t("emailNotice.port")}>
              <Input
                name="email.port"
                type="number"
                min={1}
                max={65535}
                step="1"
                defaultValue={p.port ?? ""}
              />
            </Field>
            <Field label={t("emailNotice.security")}>
              <Select name="email.security" defaultValue={p.security}>
                {EMAIL_SECURITY.map((s) => (
                  <option key={s} value={s}>
                    {t(`emailNotice.security.${s}` as DictionaryKey)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t("emailNotice.user")}>
              <Input
                name="email.user"
                defaultValue={p.user}
                maxLength={255}
                autoComplete="off"
                spellCheck={false}
              />
            </Field>
            <Field
              label={t("emailNotice.password")}
              hint={
                !view.passwordUsable
                  ? t("emailNotice.password.unusable")
                  : view.passwordSet
                    ? t("emailNotice.password.set", {
                        date: when(t, p.passwordSetAt),
                      })
                    : t("emailNotice.password.none")
              }
            >
              {/* Só escrita: o valor gravado nunca volta para a tela. */}
              <Input
                name="email.password"
                type="password"
                autoComplete="new-password"
                spellCheck={false}
                maxLength={500}
                placeholder={
                  view.passwordSet
                    ? t("emailNotice.password.placeholder")
                    : undefined
                }
                data-setting-email-password
              />
            </Field>
            <Field label={t("emailNotice.fromName")}>
              <Input
                name="email.fromName"
                defaultValue={p.fromName}
                maxLength={120}
              />
            </Field>
            <Field label={t("emailNotice.fromAddress")}>
              <Input
                name="email.fromAddress"
                type="email"
                defaultValue={p.fromAddress}
                maxLength={255}
                autoComplete="off"
              />
            </Field>
            <Field
              label={t("emailNotice.portalUrl")}
              hint={
                view.defaultOrigin
                  ? t("emailNotice.portalUrl.hint", {
                      url: view.defaultOrigin,
                    })
                  : t("emailNotice.portalUrl.hintNone")
              }
            >
              <Input
                name="email.portalUrl"
                type="url"
                defaultValue={p.portalUrl}
                maxLength={255}
                placeholder={view.defaultOrigin || "https://"}
              />
            </Field>
          </div>
          {view.passwordSet ? (
            <label className="inline-flex items-center gap-2 text-xs text-zinc-600">
              <input type="checkbox" name="email.passwordClear" value="1" />
              {t("emailNotice.password.clear")}
            </label>
          ) : null}
        </div>

        {/* Modelos: o texto do portal (variáveis entre chaves), sem a
            tradução automática da tela. */}
        <div
          className="space-y-2"
          data-no-translate
          data-settings-email-templates
        >
          <p className="text-sm font-semibold text-zinc-900">
            {t("emailNotice.templates.title")}
          </p>
          <p className="text-xs leading-relaxed text-zinc-500">
            {t("emailNotice.templates.hint")}
          </p>
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-600">
            <li className="font-medium text-zinc-700">
              {t("emailNotice.templates.vars")}
            </li>
            {EMAIL_TEMPLATE_VARS.map((v) => (
              <li key={v}>
                <code className="rounded bg-zinc-100 px-1 font-mono">{`{${v}}`}</code>{" "}
                {t(`emailNotice.var.${v}` as DictionaryKey)}
              </li>
            ))}
          </ul>
          <div className="space-y-2">
            {EMAIL_TEMPLATE_KINDS.map((kind) => {
              const custom = LOCALES.some(
                (l) => view.templates[kind][l].custom,
              );
              return (
                <details
                  key={kind}
                  className="rounded-lg border border-zinc-200 px-3 py-2"
                  data-email-template={kind}
                >
                  <summary className="cursor-pointer text-sm font-medium text-zinc-800">
                    {t(`notif.kind.${kind}` as DictionaryKey)}{" "}
                    <Badge tone={custom ? "brand" : "neutral"}>
                      {t(
                        custom
                          ? "emailNotice.templates.custom"
                          : "emailNotice.templates.default",
                      )}
                    </Badge>
                  </summary>
                  <div className="mt-2 grid gap-3 @3xl:grid-cols-3">
                    {LOCALES.map((locale) => {
                      const tpl = view.templates[kind][locale];
                      const name = `email.tpl.${kind}.${locale}`;
                      return (
                        <div key={locale} className="min-w-0 space-y-2">
                          <p className="text-xs font-semibold text-zinc-700">
                            {LOCALE_NAMES[locale]}
                          </p>
                          <Field label={t("emailNotice.templates.subject")}>
                            <Input
                              name={`${name}.subject`}
                              defaultValue={tpl.subject}
                              maxLength={EMAIL_SUBJECT_MAX}
                            />
                          </Field>
                          <Field label={t("emailNotice.templates.body")}>
                            <Textarea
                              name={`${name}.body`}
                              defaultValue={tpl.body}
                              rows={9}
                              maxLength={EMAIL_BODY_MAX}
                            />
                          </Field>
                        </div>
                      );
                    })}
                  </div>
                </details>
              );
            })}
          </div>
        </div>
      </div>
    </Card>
  );
}

/** "Enviar um e-mail de teste", fora do formulário das Configurações. */
export function EmailTestCard({
  t,
  view,
  email,
}: {
  t: Translate;
  view: EmailSettingsView;
  email: string;
}) {
  const last = view.lastTest;
  const lastText = last
    ? t(`emailNotice.test.result.${last.code}` as DictionaryKey, {
        date: when(t, last.at),
        to: last.to ?? "",
        error: last.error ?? "",
        list: missingText(t, last.missing ?? []),
      })
    : null;
  return (
    <Card title={t("emailNotice.test.title")}>
      <div id="email-test" className="scroll-mt-24" />
      <p className="mb-3 text-sm text-zinc-600">
        {hasMailbox(email)
          ? t("emailNotice.test.hint", { email })
          : t("emailNotice.test.hintNoAddress")}
      </p>
      {lastText ? (
        <div className="mb-3" data-email-test-result={last?.code}>
          <Alert tone={last?.code === "ok" ? "success" : "warning"}>
            {lastText}
          </Alert>
        </div>
      ) : null}
      {view.lastFailure ? (
        <p className="mb-3 text-xs text-amber-800" data-email-last-failure>
          {t("emailNotice.lastFailure", {
            date: when(t, view.lastFailure.at),
            error: view.lastFailure.error,
          })}
        </p>
      ) : null}
      <form action={testEmailAction}>
        <SubmitButton variant="secondary" pendingText="…" data-email-test>
          {t("emailNotice.test.button")}
        </SubmitButton>
      </form>
    </Card>
  );
}
