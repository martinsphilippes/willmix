import { ActionError } from "@/components/action-error";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { getT } from "@/i18n/server";
import { LOCALE_NAMES } from "@/i18n";
import { loginLabel } from "@/lib/auth/login-id";
import { allowedLocales, pickLocale } from "@/lib/locale-policy";
import { companyLogins, isCompanyMaster } from "@/lib/services/company-team";
import {
  PORTAL_MIN_PASSWORD,
  suggestPassword,
} from "@/lib/services/portal-access";
import {
  Alert,
  Badge,
  Card,
  Field,
  Input,
  PageHeader,
  Table,
  Td,
  Th,
  formatDate,
} from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { errorTextFor } from "@/i18n/error-text";
import {
  changeLoginEmailAction,
  setPartnerLoginActiveAction,
} from "@/app/app/actions/access-state";
import {
  setArtValidatorAction,
  setCompanyLoginAccessAction,
} from "@/app/app/actions/company-team";
import { SCREEN_LABEL } from "@/lib/auth/screens";
import { QuickDialog } from "@/components/quick-dialog";
import { CompanyUserForm } from "@/components/company-user-form";
import { CompanyUserPassword } from "@/components/company-user-password";

/**
 * Usuários da empresa (dono, 19/12/2026; docs/EQUIPE_ACESSOS.md, seção 15):
 * só o master do parceiro (o primeiro login da empresa) abre. Lista os
 * logins da empresa, cria os novos (com os mesmos acessos dele, menos esta
 * tela) e define o que cada pessoa vê e faz (dono, 02/01/2027).
 */
export default async function CompanyUsersPage({
  searchParams,
}: PageProps<"/app/company-users">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/app/company-users");
  if (!(await isCompanyMaster(user))) notFound();
  const [t, { party, logins }] = await Promise.all([
    getT(),
    companyLogins(user),
  ]);
  // Idioma pelo país da empresa (docs/ARQUITETURA.md, "Idioma pelo país").
  const locales = allowedLocales(
    { role: user.role, partyId: party.id },
    party.country,
  );
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) =>
    (Array.isArray(v) ? v[0] : v) ?? "";
  const saved = one(sp.saved);
  const error = one(sp.error);
  const notice =
    saved === "login_on" || saved === "login_off"
      ? t(
          saved === "login_off"
            ? "access.login.saved.off"
            : "access.login.saved.on",
          { name: one(sp.login) },
        )
      : saved === "access"
        ? t("companyUsers.access.saved", { name: one(sp.who) })
        : saved === "login_email"
          ? t("access.login.email.saved", {
              name: one(sp.who),
              login: one(sp.login),
            })
          : null;
  const screensText = (l: (typeof logins)[number]) => {
    const open = l.screens.filter((s) => s.open).length;
    return open === l.screens.length
      ? t("companyUsers.access.all")
      : t("companyUsers.access.some", { n: open, total: l.screens.length });
  };
  const choiceClass =
    "flex min-h-8 cursor-pointer items-center gap-2 text-sm text-zinc-800";
  return (
    <>
      <PageHeader
        title={t("companyUsers.title")}
        subtitle={t("companyUsers.subtitle", { company: party.name })}
      />
      <div className="space-y-4">
        {notice ? (
          <div data-company-users-saved>
            <Alert tone="success">{notice}</Alert>
          </div>
        ) : null}
        {error ? (
          <div data-company-users-error>
            <ActionError t={t}>
              {errorTextFor(t, error, ["companyUsers.error", "catalog.error"])}
            </ActionError>
          </div>
        ) : null}
        <Card title={t("companyUsers.new.title")}>
          <p className="mb-3 text-sm text-zinc-600">
            {t("companyUsers.new.hint")}
          </p>
          <CompanyUserForm
            suggestedPassword={suggestPassword()}
            defaultLocale={pickLocale(locales, user.locale)}
            minPassword={PORTAL_MIN_PASSWORD}
            texts={{
              login: t("companyUsers.login"),
              loginHint: t("companyUsers.loginHint"),
              name: t("companyUsers.name"),
              password: t("companyUsers.password"),
              passwordHint: t("companyUsers.passwordHint", {
                n: PORTAL_MIN_PASSWORD,
              }),
              locale: t("companyUsers.locale"),
              localeNames: Object.fromEntries(
                locales.map((l) => [l, LOCALE_NAMES[l]]),
              ),
              submit: t("companyUsers.submit"),
              working: t("companyUsers.working"),
              done: t("companyUsers.done"),
              changeHint: t("companyUsers.changeHint"),
              portal: t("companyUsers.portal"),
              loginLabel: t("companyUsers.login"),
              passwordLabel: t("companyUsers.password"),
              copy: t("companyUsers.copy"),
              copied: t("companyUsers.copied"),
              copyFailed: t("companyUsers.copyFailed"),
              another: t("companyUsers.another"),
            }}
          />
        </Card>
        <Table searchable={false} paginated={false}>
          <thead>
            <tr>
              <Th>{t("companyUsers.name")}</Th>
              <Th>{t("companyUsers.login")}</Th>
              <Th>{t("companyUsers.col.kind")}</Th>
              <Th>{t("companyUsers.col.status")}</Th>
              <Th>{t("companyUsers.col.access")}</Th>
              {party.type === "agency" ? (
                <Th>{t("companyUsers.col.validator")}</Th>
              ) : null}
              <Th>{t("companyUsers.col.created")}</Th>
              <Th>{t("companyUsers.col.manage")}</Th>
            </tr>
          </thead>
          <tbody>
            {logins.map((l) => (
              <tr key={l.id} data-company-user={l.id}>
                <Td>{l.name}</Td>
                <Td className="font-mono" data-no-translate>
                  {loginLabel(l.email)}
                </Td>
                <Td>
                  {l.master ? (
                    <Badge tone="info">{t("companyUsers.kind.master")}</Badge>
                  ) : (
                    t("companyUsers.kind.user")
                  )}
                </Td>
                <Td>
                  {!l.active
                    ? t("companyUsers.status.off")
                    : l.mustChangePassword
                      ? t("companyUsers.status.provisional")
                      : t("companyUsers.status.on")}
                </Td>
                <Td data-company-user-access={l.viewOnly ? "view" : "act"}>
                  {l.master ? (
                    t("companyUsers.access.master")
                  ) : (
                    <>
                      <span className="block">{screensText(l)}</span>
                      <span className="block text-xs text-zinc-500">
                        {t(
                          l.viewOnly
                            ? "companyUsers.access.view"
                            : "companyUsers.access.act",
                        )}
                      </span>
                    </>
                  )}
                </Td>
                {party.type === "agency" ? (
                  <Td>
                    {l.master ? (
                      t("companyUsers.validator.master")
                    ) : (
                      <form
                        action={setArtValidatorAction}
                        className="flex items-center gap-2"
                      >
                        <input type="hidden" name="userId" value={l.id} />
                        <input
                          type="hidden"
                          name="on"
                          value={l.artValidator ? "0" : "1"}
                        />
                        <span>
                          {t(
                            l.artValidator
                              ? "companyUsers.validator.on"
                              : "companyUsers.validator.off",
                          )}
                        </span>
                        {l.viewOnly ? null : (
                          <SubmitButton
                            variant="secondary"
                            className="px-2.5 py-1 text-xs"
                            data-company-user-validator={
                              l.artValidator ? "off" : "on"
                            }
                          >
                            {t(
                              l.artValidator
                                ? "companyUsers.validator.remove"
                                : "companyUsers.validator.allow",
                            )}
                          </SubmitButton>
                        )}
                      </form>
                    )}
                  </Td>
                ) : null}
                <Td>{formatDate(l.createdAt, t)}</Td>
                <Td wrap>
                  {l.master ? (
                    "—"
                  ) : (
                    <div className="flex flex-wrap items-start gap-2">
                      <QuickDialog
                        label={t("companyUsers.access.open")}
                        title={t("companyUsers.access.title", { name: l.name })}
                        closeLabel={t("internalTeam.panel.close")}
                        data-company-user-access-open=""
                      >
                        <form
                          action={setCompanyLoginAccessAction}
                          className="space-y-4"
                          data-company-user-access-form={l.id}
                        >
                          <input type="hidden" name="userId" value={l.id} />
                          <fieldset>
                            <legend className="text-sm font-semibold text-zinc-800">
                              {t("companyUsers.access.screens")}
                            </legend>
                            <p className="text-xs text-zinc-500">
                              {t("companyUsers.access.hint")}
                            </p>
                            <div className="mt-2 grid gap-x-4 gap-y-1 sm:grid-cols-2">
                              {l.screens.map((s) => (
                                <label key={s.screen} className={choiceClass}>
                                  <input
                                    type="checkbox"
                                    name="screen"
                                    value={s.screen}
                                    defaultChecked={s.open}
                                  />
                                  {t(SCREEN_LABEL[s.screen])}
                                </label>
                              ))}
                            </div>
                          </fieldset>
                          <fieldset>
                            <legend className="text-sm font-semibold text-zinc-800">
                              {t("companyUsers.access.mode")}
                            </legend>
                            <div className="mt-1 flex flex-wrap gap-4">
                              {(["act", "view"] as const).map((mode) => (
                                <label key={mode} className={choiceClass}>
                                  <input
                                    type="radio"
                                    name="mode"
                                    value={mode}
                                    defaultChecked={
                                      l.viewOnly === (mode === "view")
                                    }
                                  />
                                  {t(`companyUsers.access.${mode}`)}
                                </label>
                              ))}
                            </div>
                            <p className="text-xs text-zinc-500">
                              {t("companyUsers.access.viewHint")}
                            </p>
                          </fieldset>
                          <SubmitButton data-company-user-access-save="">
                            {t("companyUsers.access.save")}
                          </SubmitButton>
                        </form>
                      </QuickDialog>
                      <form action={setPartnerLoginActiveAction}>
                        <input type="hidden" name="userId" value={l.id} />
                        <input
                          type="hidden"
                          name="active"
                          value={l.active ? "0" : "1"}
                        />
                        <input
                          type="hidden"
                          name="back"
                          value="/app/company-users"
                        />
                        <SubmitButton
                          variant="secondary"
                          className="px-2.5 py-1 text-xs"
                          confirmText={
                            l.active
                              ? t("access.login.confirmOff", { name: l.name })
                              : undefined
                          }
                          data-company-user-toggle={l.active ? "off" : "on"}
                        >
                          {l.active
                            ? t("access.login.deactivate")
                            : t("access.login.reactivate")}
                        </SubmitButton>
                      </form>
                      <details data-company-user-email>
                        <summary className="cursor-pointer rounded-lg border border-zinc-300 px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-50">
                          {t("companyUsers.changeLogin")}
                        </summary>
                        <form
                          action={changeLoginEmailAction}
                          className="mt-2 flex flex-wrap items-end gap-2"
                        >
                          <input type="hidden" name="userId" value={l.id} />
                          <input
                            type="hidden"
                            name="back"
                            value="/app/company-users"
                          />
                          <Field
                            label={t("access.login.email.new")}
                            hint={t("access.login.email.hint")}
                          >
                            <Input
                              name="login"
                              required
                              minLength={3}
                              maxLength={254}
                              autoComplete="off"
                              autoCapitalize="none"
                              spellCheck={false}
                            />
                          </Field>
                          <SubmitButton
                            variant="primary"
                            className="px-2.5 py-1 text-xs"
                            confirmText={t("access.login.email.confirm", {
                              name: l.name,
                            })}
                          >
                            {t("access.login.email.save")}
                          </SubmitButton>
                        </form>
                      </details>
                      <CompanyUserPassword
                        userId={l.id}
                        suggestedPassword={suggestPassword()}
                        minPassword={PORTAL_MIN_PASSWORD}
                        texts={{
                          open: t("companyUsers.reset.open"),
                          password: t("companyUsers.password"),
                          passwordHint: t("companyUsers.passwordHint", {
                            n: PORTAL_MIN_PASSWORD,
                          }),
                          submit: t("companyUsers.reset.submit"),
                          working: t("companyUsers.reset.working"),
                          confirm: t("companyUsers.reset.confirm", {
                            name: l.name,
                          }),
                          done: t("companyUsers.reset.done"),
                          loginLabel: t("companyUsers.login"),
                        }}
                      />
                    </div>
                  )}
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </div>
    </>
  );
}
