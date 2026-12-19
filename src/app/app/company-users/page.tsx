import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { getT } from "@/i18n/server";
import { LOCALE_NAMES } from "@/i18n";
import { loginLabel } from "@/lib/auth/login-id";
import { companyLogins, isCompanyMaster } from "@/lib/services/company-team";
import {
  PORTAL_MIN_PASSWORD,
  suggestPassword,
} from "@/lib/services/portal-access";
import { Badge, Card, PageHeader, Table, formatDate } from "@/components/ui";
import { CompanyUserForm } from "@/components/company-user-form";

/**
 * Usuários da empresa (dono, 19/12/2026; docs/EQUIPE_ACESSOS.md, seção 15):
 * só o master do parceiro (o primeiro login da empresa) abre. Lista os
 * logins da empresa e cria os novos, com os mesmos acessos dele, menos esta
 * tela.
 */
export default async function CompanyUsersPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/app/company-users");
  if (!(await isCompanyMaster(user))) notFound();
  const [t, { party, logins }] = await Promise.all([
    getT(),
    companyLogins(user),
  ]);
  return (
    <>
      <PageHeader
        t={t}
        title={t("companyUsers.title")}
        subtitle={t("companyUsers.subtitle", { company: party.name })}
      />
      <div className="space-y-4">
        <Card title={t("companyUsers.new.title")}>
          <p className="mb-3 text-sm text-zinc-600">
            {t("companyUsers.new.hint")}
          </p>
          <CompanyUserForm
            suggestedPassword={suggestPassword()}
            defaultLocale={user.locale}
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
              localeNames: LOCALE_NAMES,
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
        <Table>
          <thead>
            <tr>
              <th>{t("companyUsers.name")}</th>
              <th>{t("companyUsers.login")}</th>
              <th>{t("companyUsers.col.kind")}</th>
              <th>{t("companyUsers.col.status")}</th>
              <th>{t("companyUsers.col.created")}</th>
            </tr>
          </thead>
          <tbody>
            {logins.map((l) => (
              <tr key={l.id} data-company-user={l.id}>
                <td>{l.name}</td>
                <td className="font-mono" data-no-translate>
                  {loginLabel(l.email)}
                </td>
                <td>
                  {l.master ? (
                    <Badge tone="info">{t("companyUsers.kind.master")}</Badge>
                  ) : (
                    t("companyUsers.kind.user")
                  )}
                </td>
                <td>
                  {!l.active
                    ? t("companyUsers.status.off")
                    : l.mustChangePassword
                      ? t("companyUsers.status.provisional")
                      : t("companyUsers.status.on")}
                </td>
                <td>{formatDate(l.createdAt, t)}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      </div>
    </>
  );
}
