import { loginLabel } from "@/lib/auth/login-id";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { requireScreen } from "@/lib/auth/guard";
import { isAdmin } from "@/lib/auth/permissions";
import { WELLMIX_BASE } from "@/lib/auth/screens";
import { loadFunctionDefs } from "@/lib/services/team-functions";
import { listTeamAreas } from "@/lib/services/team-areas";
import { listTeamPositions } from "@/lib/services/team-positions";
import { getT } from "@/i18n/server";
import type { DictionaryKey } from "@/i18n/dictionaries";
import {
  Alert,
  Badge,
  Button,
  Input,
  PageHeader,
  TextLink,
} from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import {
  sendTeamInviteAction,
  setTeamLoginActiveAction,
} from "../../actions/access-state";
import { inviteBlock } from "@/lib/services/team-invite";
import { QuickDialog } from "@/components/quick-dialog";
import { teamMemberRemoval, wellmixTeam } from "@/lib/services/team";
import { removeTeamMemberAction } from "../../actions/team";
import { saveSellerCodeAction } from "../../actions/portfolio";
import { TeamAccessEditor } from "../_components/team-access-editor";
import {
  editorFunctions,
  editorMember,
  editorOptions,
  editorTexts,
  permissionGroups,
} from "../_components/access-payload";

/*
 * Acessos de uma pessoa da equipe (só o administrador), na página própria: o
 * mesmo editor do painel lateral da lista (TeamAccessEditor; dono,
 * 14/11/2026): cargo, funções, divisão, "Responde a", o modo das telas e a
 * prévia de "Acessos efetivos" (telas e ações, com a origem de cada uma).
 * Regra em docs/ACCESS.md.
 *
 * "Excluir acesso" (pedido do dono, 13/11/2026), só para o administrador:
 * abre a confirmação com o nome e o login da pessoa; confirmado, o login sai
 * da equipe e não entra mais, sem apagar histórico nem autoria. Não exclui o
 * próprio acesso nem o último administrador ativo (o servidor confere).
 */

export default async function TeamMemberPage({
  params,
  searchParams,
}: PageProps<"/app/team/[id]">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  requireScreen(user, "team");
  const t = await getT();
  const { id } = await params;
  const { error, created, saved, login } = await searchParams;
  const [team, defs, areas, positions] = await Promise.all([
    wellmixTeam(),
    loadFunctionDefs(),
    listTeamAreas(),
    listTeamPositions(),
  ]);
  const member = team.find((m) => m.id === id);
  // Já excluído (por outra pessoa, ou na tentativa que voltou com erro): a
  // lista mostra o motivo, sem cair na página de "não encontrado".
  if (!member) {
    if (typeof error === "string" && error)
      redirect(`/app/team?error=${encodeURIComponent(error.slice(0, 60))}`);
    notFound();
  }
  const groups = permissionGroups(t);
  const inviteState = inviteBlock(member);
  // Erro da equipe; o do código do vendedor vem da carteira (portfolio.error.*).
  const errorText =
    typeof error === "string" && error
      ? ([`team.error.${error}`, `portfolio.error.${error}`]
          .map((k) =>
            t(k as DictionaryKey) !== k ? t(k as DictionaryKey) : null,
          )
          .find(Boolean) ?? t("common.error"))
      : null;
  // Excluir acesso: só o administrador vê; o próprio acesso e o último
  // administrador ativo aparecem desligados, com o motivo.
  const removal = isAdmin(user) ? await teamMemberRemoval(member, team) : null;
  const blockedReason = !removal
    ? null
    : member.id === user.id
      ? t("team.delete.self")
      : removal.lastAdmin
        ? t("team.delete.lastAdmin")
        : null;

  return (
    <>
      <PageHeader
        t={t}
        title={t("team.person.title", { name: member.name })}
        subtitle={`${t(`role.${member.role}` as DictionaryKey)} · ${loginLabel(member.email)}`}
        actions={
          <>
            {removal ? (
              <span
                className="flex flex-col items-end gap-0.5"
                data-team-delete={blockedReason ? "blocked" : "on"}
              >
                <QuickDialog
                  label={t("team.delete.open")}
                  title={t("team.delete.title")}
                  closeLabel={t("team.delete.close")}
                  tone="danger"
                  disabled={!!blockedReason}
                  data-team-delete-open=""
                >
                  <div
                    className="space-y-3 text-sm text-zinc-700"
                    data-team-delete-dialog
                  >
                    <p
                      className="font-semibold text-zinc-900"
                      data-team-delete-who
                    >
                      {member.name} · {loginLabel(member.email)}
                    </p>
                    <p>{t("team.delete.body")}</p>
                    {/* Opções (marcadas por padrão): os subordinados vão para o
                        chefe dela e as pendências, para a divisão. Desmarcada,
                        aparece o que fazer depois. Sem chefe ativo, só o aviso. */}
                    {removal.reports && removal.moveTo ? (
                      <div className="group space-y-1" data-team-delete-reports>
                        <label className="flex items-start gap-2 font-medium text-zinc-800">
                          <input
                            type="checkbox"
                            name="moveReports"
                            form="team-delete-form"
                            defaultChecked
                            className="mt-0.5 h-4 w-4 shrink-0 accent-brand-600"
                            data-team-delete-move
                          />
                          <span>
                            {t("team.delete.moveReports", {
                              n: removal.reports,
                              name: removal.moveTo.name,
                            })}
                          </span>
                        </label>
                        <p className="pl-6 text-amber-800 group-has-[:checked]:hidden">
                          {t("team.delete.reports", { n: removal.reports })}
                        </p>
                      </div>
                    ) : removal.reports ? (
                      <p className="text-amber-800" data-team-delete-reports>
                        {t("team.delete.reports", { n: removal.reports })}
                      </p>
                    ) : null}
                    {removal.openWork ? (
                      <div
                        className="group space-y-1"
                        data-team-delete-open-work
                      >
                        <label className="flex items-start gap-2 font-medium text-zinc-800">
                          <input
                            type="checkbox"
                            name="redistribute"
                            form="team-delete-form"
                            defaultChecked
                            className="mt-0.5 h-4 w-4 shrink-0 accent-brand-600"
                            data-team-delete-redistribute
                          />
                          <span>
                            {t("team.delete.redistribute", {
                              n: removal.openWork,
                            })}
                          </span>
                        </label>
                        <p className="pl-6 text-amber-800 group-has-[:checked]:hidden">
                          {t("team.delete.openWork", { n: removal.openWork })}
                        </p>
                      </div>
                    ) : null}
                    <div className="flex flex-wrap justify-end gap-2 pt-1">
                      <form method="dialog">
                        <Button
                          type="submit"
                          variant="secondary"
                          data-team-delete-cancel
                        >
                          {t("common.cancel")}
                        </Button>
                      </form>
                      <form
                        id="team-delete-form"
                        action={removeTeamMemberAction}
                      >
                        <input type="hidden" name="userId" value={member.id} />
                        <SubmitButton variant="danger" data-team-delete-confirm>
                          {t("team.delete.confirm")}
                        </SubmitButton>
                      </form>
                    </div>
                  </div>
                </QuickDialog>
                {blockedReason ? (
                  <span
                    className="max-w-60 text-right text-[11px] leading-tight text-zinc-500"
                    data-team-delete-why
                  >
                    {blockedReason}
                  </span>
                ) : null}
              </span>
            ) : null}
            <TextLink href="/app/team">{t("team.person.back")}</TextLink>
          </>
        }
      />
      {errorText ? (
        <div className="mb-3">
          <Alert tone="danger">{errorText}</Alert>
        </div>
      ) : null}
      {saved === "login_off" || saved === "login_on" ? (
        <div className="mb-3" data-team-login-saved={saved}>
          <Alert tone="success">
            {t(
              saved === "login_off"
                ? "team.login.saved.off"
                : "team.login.saved.on",
              {
                name:
                  typeof login === "string" ? login.slice(0, 120) : member.name,
              },
            )}
          </Alert>
        </div>
      ) : null}
      {saved === "invite" ? (
        <div className="mb-3" data-team-invite-saved>
          <Alert tone="success">
            {t("team.invite.saved", {
              login:
                typeof login === "string"
                  ? login.slice(0, 254)
                  : loginLabel(member.email),
            })}
          </Alert>
        </div>
      ) : null}
      {saved === "seller_code" ? (
        <div className="mb-3" data-team-seller-saved>
          <Alert tone="success">{t("portfolio.seller.saved")}</Alert>
        </div>
      ) : null}
      {/* Login da pessoa (D8): suspender e reativar sem tirar da equipe. Só
          o administrador; o próprio login, não. */}
      {isAdmin(user) ? (
        <div
          className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm"
          data-team-login={member.loginSuspended ? "suspended" : "active"}
        >
          <span className="font-semibold text-zinc-900">
            {t("team.login.title")}
          </span>
          <Badge tone={member.loginSuspended ? "warning" : "success"}>
            {member.loginSuspended
              ? t("team.login.suspended")
              : t("team.login.active")}
          </Badge>
          {member.id === user.id ? (
            <span className="text-xs text-zinc-500" data-team-login-self>
              {t("team.login.self")}
            </span>
          ) : (
            <form action={setTeamLoginActiveAction}>
              <input type="hidden" name="userId" value={member.id} />
              <input
                type="hidden"
                name="active"
                value={member.loginSuspended ? "1" : "0"}
              />
              <input
                type="hidden"
                name="back"
                value={`/app/team/${member.id}`}
              />
              <SubmitButton
                variant="secondary"
                className="px-2.5 py-1 text-xs"
                confirmText={
                  member.loginSuspended ? undefined : t("team.login.confirmOff")
                }
                data-team-login-toggle={member.loginSuspended ? "on" : "off"}
              >
                {member.loginSuspended
                  ? t("team.login.reactivate")
                  : t("team.login.suspend")}
              </SubmitButton>
            </form>
          )}
          <span className="basis-full text-xs text-zinc-500">
            {t("team.login.hint")}
          </span>
          {/* Convite de primeiro acesso (dono, 15/12/2026;
              docs/EQUIPE_ACESSOS.md, seção 14): o e-mail com o link para
              definir a senha, também para reenviar. */}
          <div
            className="flex basis-full flex-wrap items-center gap-x-3 gap-y-1 border-t border-zinc-100 pt-2"
            data-team-invite={inviteState ?? "ready"}
          >
            {inviteState ? (
              <span className="text-xs text-zinc-500">
                {t(
                  inviteState === "invite_no_email"
                    ? "team.invite.noEmail"
                    : "team.invite.suspended",
                )}
              </span>
            ) : (
              <form action={sendTeamInviteAction}>
                <input type="hidden" name="userId" value={member.id} />
                <input
                  type="hidden"
                  name="back"
                  value={`/app/team/${member.id}`}
                />
                <SubmitButton
                  variant="secondary"
                  className="px-2.5 py-1 text-xs"
                  confirmText={t("team.invite.confirm", {
                    login: loginLabel(member.email),
                  })}
                  data-team-invite-send
                >
                  {t("team.invite.send")}
                </SubmitButton>
              </form>
            )}
            <span className="text-xs text-zinc-500">
              {t("team.invite.hint")}
            </span>
          </div>
        </div>
      ) : null}
      {/* Código do vendedor no Sankhya (CODVEND): liga a carteira dos
          clientes desse RCA à pessoa (docs/TRADE_COMERCIAL.md). Só o
          administrador. */}
      {isAdmin(user) ? (
        <form
          action={saveSellerCodeAction}
          id="seller"
          className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm"
          data-team-seller
        >
          <input type="hidden" name="userId" value={member.id} />
          <span className="font-semibold text-zinc-900">
            {t("portfolio.seller.title")}
          </span>
          <Input
            name="sellerCode"
            defaultValue={member.sellerCode ?? ""}
            inputMode="numeric"
            pattern="[0-9]{1,10}"
            maxLength={10}
            className="w-28"
            aria-label={t("portfolio.seller.title")}
            data-team-seller-code
          />
          <SubmitButton
            variant="secondary"
            className="px-2.5 py-1 text-xs"
            data-team-seller-save
          >
            {t("portfolio.seller.save")}
          </SubmitButton>
          <span className="basis-full text-xs text-zinc-500">
            {t("portfolio.seller.hint")}
          </span>
        </form>
      ) : null}
      {typeof created === "string" && created ? (
        <div className="mb-3" data-team-created>
          <Alert tone="success">
            {t("team.new.created", { login: created.slice(0, 254) })}
          </Alert>
        </div>
      ) : null}
      {/* O mesmo editor do painel lateral da lista (dono, 14/11/2026). */}
      <section
        className="rounded-2xl border border-zinc-200/80 bg-white p-3.5 shadow-sm shadow-zinc-900/[0.03] sm:p-4"
        data-team-form
      >
        <TeamAccessEditor
          member={editorMember(member, team, defs)}
          functions={editorFunctions(defs, t)}
          screenGroups={groups.screens}
          actionGroups={groups.actions}
          base={[...WELLMIX_BASE]}
          options={editorOptions(team, t, areas, positions, defs)}
          texts={editorTexts(t)}
          mode="page"
        />
      </section>
    </>
  );
}
