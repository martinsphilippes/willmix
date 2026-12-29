import { ActionError } from "@/components/action-error";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { requireScreen } from "@/lib/auth/guard";
import { isAdmin } from "@/lib/auth/permissions";
import { getStore } from "@/lib/db";
import { getT } from "@/i18n/server";
import { dictionaries, type DictionaryKey } from "@/i18n/dictionaries";
import {
  foldTypeText,
  partnerTypeName,
  partyTypeValue,
  type PartnerTypeEntry,
} from "@/lib/partner-types";
import { OTHER_PARTY_TYPES, isOtherPartyType } from "@/lib/party-types";
import { ACCESS_BASE, profileHref } from "@/lib/partner-access-view";
import {
  editableTypeNames,
  getPartnerTypeCatalog,
} from "@/lib/services/partner-types";
import {
  editPartnerTypeAction,
  renamePartnerTypeAction,
  savePartnerTypeAction,
  setPartnerTypeActiveAction,
} from "../../actions/partner-types";
import {
  Alert,
  Badge,
  Card,
  Empty,
  Field,
  Input,
  LinkButton,
  OpenLink,
  Table,
  Td,
  Textarea,
  Th,
  rowClass,
} from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { AutoApply } from "@/components/auto-apply";
import { RowMenu } from "@/components/row-menu";
import { SidePanel } from "@/components/side-panel";
import { PartiesHeader } from "../_components/parties-header";
import { pinnedColumns } from "@/components/pinned-columns";
import { ActionsTd, ActionsTh } from "@/components/table-parts";

/*
 * Tipos de parceiro (docs/PARTNER_TYPES.md), aba de Cadastros → Parceiros
 * (dono, 14/11/2026): tabela compacta (tipo, situação, login, parceiros),
 * "+ Novo tipo" num painel lateral e Editar, Renomear e Inativar no menu ⋯ de
 * cada linha. Quem abre Cadastros vê; só o administrador cria e altera (as
 * ações e o serviço conferem de novo). "Configurar telas" abre Acessos
 * externos já no perfil do tipo.
 *
 * Uma informação por coluna (dono, 06/12/2026): Tipo | Chave | Origem |
 * Descrição | Situação | Login | Parceiros | Perfil, na tabela padrão
 * (`Table`), com o Tipo fixo na rolagem e "Configurar telas" como ícone na
 * coluna de ações.
 */

const TYPES = "/app/parties/types";
const PANELS = ["new", "edit", "rename"] as const;
type Panel = (typeof PANELS)[number];

export default async function PartnerTypesPage({
  searchParams,
}: PageProps<"/app/parties/types">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  requireScreen(user, "parties");
  const t = await getT();
  const query = await searchParams;
  const one = (key: string) =>
    typeof query[key] === "string" ? (query[key] as string) : "";
  const admin = isAdmin(user);
  const [catalog, parties] = await Promise.all([
    getPartnerTypeCatalog(),
    // Só os tipos contados aqui (antes: os ~32 mil parceiros, clientes e
    // fornecedores do Sankhya inclusive).
    getStore().list("parties", {
      filter: { type: [...OTHER_PARTY_TYPES, "partner"] },
    }),
  ]);
  const count = new Map<string, number>();
  for (const p of parties)
    if (isOtherPartyType(p.type)) {
      const value = partyTypeValue(p);
      count.set(value, (count.get(value) ?? 0) + 1);
    }
  const error = one("error");
  const errorText = (code: string) => {
    const key = `partnerTypes.error.${code}`;
    return key in dictionaries.pt ? t(key as DictionaryKey) : t("common.error");
  };
  const saved = one("saved");
  const savedText: Record<string, DictionaryKey> = {
    new: "partnerTypes.created",
    "1": "partnerTypes.saved",
    renamed: "partnerTypes.renamed",
    activated: "partnerTypes.activated",
    deactivated: "partnerTypes.deactivated",
  };
  // Perfil de login de cada tipo (R6): o próprio do tipo, o do papel (tipos
  // de antes) ou nenhum (tipo sem classe de login).
  const profileText = (key: string | null) =>
    !key
      ? t("partnerTypes.profile.none")
      : key.startsWith("type:")
        ? t("partnerTypes.profile.own")
        : t("partnerTypes.profile.role", {
            role: t(`role.${key.slice(5)}` as DictionaryKey),
          });
  const optional = (label: string) =>
    `${label} (${t("partnerTypes.optional")})`;

  // Busca por nome (em qualquer idioma) ou identificador.
  const q = one("q").trim().slice(0, 120);
  const wanted = foldTypeText(q);
  const rows = wanted
    ? catalog.filter((e) =>
        [
          e.key,
          ...(["pt", "en", "zh"] as const).map((l) => partnerTypeName(e, l)),
        ]
          .map(foldTypeText)
          .some((text) => text.includes(wanted)),
      )
    : catalog;

  // Painel lateral (só o administrador): novo tipo, editar ou renomear.
  const rawPanel = one("panel");
  const panel: Panel | null =
    admin && (PANELS as readonly string[]).includes(rawPanel)
      ? (rawPanel as Panel)
      : null;
  const target =
    panel && panel !== "new"
      ? (catalog.find((e) => e.value === one("type")) ?? null)
      : null;
  const listHref = q ? `${TYPES}?q=${encodeURIComponent(q)}` : TYPES;
  const panelHref = (name: Panel, entry?: PartnerTypeEntry) => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    p.set("panel", name);
    if (entry) p.set("type", entry.value);
    return `${TYPES}?${p.toString()}`;
  };
  const panelError = panel && error ? errorText(error) : null;

  const names = target ? editableTypeNames(target) : null;
  const nameFields = (entry: PartnerTypeEntry | null) => (
    <>
      <Field label={t("partnerTypes.name")}>
        <Input
          name="name"
          required
          minLength={2}
          maxLength={120}
          defaultValue={entry && names ? names.pt : ""}
          data-partner-type-field="name"
        />
      </Field>
      <Field label={optional(t("partnerTypes.nameEn"))}>
        <Input
          name="nameEn"
          maxLength={120}
          defaultValue={entry && names ? (names.en ?? "") : ""}
          data-partner-type-field="nameEn"
        />
      </Field>
      <Field label={optional(t("partnerTypes.nameZh"))}>
        <Input
          name="nameZh"
          maxLength={120}
          defaultValue={entry && names ? (names.zh ?? "") : ""}
          data-partner-type-field="nameZh"
        />
      </Field>
    </>
  );
  const loginBox = (checked: boolean) => (
    <label className="flex w-fit cursor-pointer items-start gap-2 text-sm text-zinc-800">
      <input type="hidden" name="allowLogin" value="off" />
      <input
        type="checkbox"
        name="allowLogin"
        value="on"
        defaultChecked={checked}
        className="mt-0.5 h-4 w-4 cursor-pointer accent-brand-600"
      />
      <span>
        <span className="block font-medium">
          {t("partnerTypes.allowLogin")}
        </span>
        <span className="block text-xs text-zinc-500">
          {t("partnerTypes.allowLoginHint")}
        </span>
      </span>
    </label>
  );
  const closeLink = (
    <LinkButton href={listHref} replace scroll={false}>
      {t("common.cancel")}
    </LinkButton>
  );

  const pin = pinnedColumns(["10rem"]);

  return (
    <>
      <PartiesHeader
        t={t}
        user={user}
        active="types"
        subtitle={t("partnerTypes.subtitle")}
        actions={
          admin ? (
            <LinkButton
              href={panelHref("new")}
              scroll={false}
              variant="primary"
              data-partner-type-new-open
            >
              {t("partnerTypes.quick.open")}
            </LinkButton>
          ) : null
        }
      />
      <div className="mb-3 space-y-2">
        {error && !panel ? (
          <ActionError t={t}>{errorText(error)}</ActionError>
        ) : null}
        {saved && savedText[saved] ? (
          <div data-partner-type-saved={saved}>
            <Alert tone="success">{t(savedText[saved])}</Alert>
          </div>
        ) : null}
        {admin ? null : (
          <Alert tone="info">{t("partnerTypes.adminOnly")}</Alert>
        )}
      </div>

      <Card>
        <form
          method="get"
          action={TYPES}
          className="mb-3 flex flex-wrap items-end gap-3"
        >
          <div className="min-w-0 flex-1 sm:max-w-sm">
            <Field label={t("partnerTypes.search")}>
              <Input
                name="q"
                type="search"
                defaultValue={q}
                placeholder={t("partnerTypes.searchPlaceholder")}
                data-partner-type-search
              />
            </Field>
          </div>
          <AutoApply />
        </form>
        {rows.length === 0 ? (
          <Empty>{t("tableTools.none")}</Empty>
        ) : (
          <div data-partner-type-list>
            <Table searchable={false} paginated={false}>
              <thead>
                <tr>
                  <Th className={pin.cell(0, true)} style={pin.style(0)}>
                    {t("partnerTypes.col.type")}
                  </Th>
                  <Th>{t("partnerTypes.col.key")}</Th>
                  <Th>{t("partnerTypes.col.origin")}</Th>
                  <Th>{t("partnerTypes.col.description")}</Th>
                  <Th>{t("common.status")}</Th>
                  <Th>{t("partnerTypes.col.login")}</Th>
                  <Th className="text-right">{t("partnerTypes.parties")}</Th>
                  {/* Tipo e perfil de login são coisas diferentes (dono,
                      17/11/2026; docs/EQUIPE_ACESSOS.md, R6): o perfil que
                      os logins do tipo usam; o atalho para as telas fica no
                      ícone da coluna de ações. */}
                  <Th>{t("partnerTypes.col.profile")}</Th>
                  {admin ? <ActionsTh label={t("tableParts.actions")} /> : null}
                </tr>
              </thead>
              <tbody>
                {rows.map((entry) => {
                  const name = partnerTypeName(entry, t.locale);
                  const used = count.get(entry.value) ?? 0;
                  // O ícone de abrir da linha (Configurar telas), só do
                  // administrador e com o perfil do tipo; o nome leva ao
                  // mesmo lugar, na mesma condição (P16).
                  const openHref =
                    admin && entry.profileKey
                      ? `/app/parties/access?profile=${encodeURIComponent(entry.profileKey)}`
                      : null;
                  return (
                    <tr
                      key={entry.value}
                      className={`${rowClass} ${pin.row}`}
                      data-partner-type={entry.key}
                      data-partner-type-active={entry.active ? "1" : "0"}
                    >
                      <Td className={pin.cell(0)} style={pin.style(0)}>
                        <span
                          style={pin.box(0)}
                          className="block whitespace-normal font-semibold text-zinc-900"
                        >
                          {openHref ? (
                            <Link
                              href={openHref}
                              className="hover:text-brand-700 hover:underline"
                            >
                              {name}
                            </Link>
                          ) : (
                            name
                          )}
                        </span>
                      </Td>
                      <Td className="text-xs text-zinc-600">{entry.key}</Td>
                      <Td>
                        {t(
                          entry.builtin
                            ? "partnerTypes.origin.builtin"
                            : "partnerTypes.origin.custom",
                        )}
                      </Td>
                      <Td className="min-w-48 whitespace-normal text-zinc-600">
                        {entry.description || "—"}
                      </Td>
                      <Td>
                        <Badge tone={entry.active ? "success" : "neutral"}>
                          {t(
                            entry.active
                              ? "partnerTypes.active"
                              : "partnerTypes.inactive",
                          )}
                        </Badge>
                      </Td>
                      <Td>{t(entry.loginRole ? "common.yes" : "common.no")}</Td>
                      <Td
                        className="text-right tabular-nums"
                        data-partner-type-count={used}
                      >
                        {used}
                      </Td>
                      <Td data-partner-type-profile={entry.profileKey ?? ""}>
                        {profileText(entry.profileKey)}
                      </Td>
                      {admin ? (
                        <>
                          <ActionsTd className="focus-within:z-20">
                            {/* "Configurar telas" (antes um link na coluna
                                Perfil; dono, 06/12/2026): o ícone de abrir,
                                já no perfil do tipo em Acessos externos. O
                                menu "⋯" aberto fica por cima das linhas de
                                baixo (focus-within). */}
                            {openHref ? (
                              <OpenLink
                                href={openHref}
                                label={t("partnerAccess.configure")}
                                data-partner-type-access={entry.key}
                              />
                            ) : null}
                            <RowMenu
                              label={t("partnerTypes.menu", { name })}
                              data-partner-type-menu={entry.key}
                            >
                              <Link
                                href={panelHref("edit", entry)}
                                scroll={false}
                                role="menuitem"
                                data-partner-type-edit={entry.key}
                              >
                                {t("partnerTypes.edit")}
                              </Link>
                              <Link
                                href={panelHref("rename", entry)}
                                scroll={false}
                                role="menuitem"
                                data-partner-type-rename={entry.key}
                              >
                                {t("partnerTypes.menu.rename")}
                              </Link>
                              <form action={setPartnerTypeActiveAction}>
                                <input
                                  type="hidden"
                                  name="value"
                                  value={entry.value}
                                />
                                <input
                                  type="hidden"
                                  name="active"
                                  value={entry.active ? "off" : "on"}
                                />
                                <SubmitButton
                                  variant="ghost"
                                  role="menuitem"
                                  className="justify-start rounded-none font-normal"
                                  confirmText={t(
                                    entry.active
                                      ? "partnerTypes.deactivate.confirm"
                                      : "partnerTypes.activate.confirm",
                                    { name, n: used },
                                  )}
                                  data-partner-type-toggle={entry.key}
                                >
                                  {t(
                                    entry.active
                                      ? "partnerTypes.menu.deactivate"
                                      : "partnerTypes.menu.activate",
                                  )}
                                </SubmitButton>
                              </form>
                            </RowMenu>
                          </ActionsTd>
                        </>
                      ) : null}
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          </div>
        )}
        {/* O que a coluna Parceiros conta (dono, 16/11/2026): cadastros de
            empresa, não logins; logins e telas ficam em Acessos externos. */}
        <p className="mt-3 text-xs text-zinc-500" data-partner-type-count-hint>
          {t("partnerTypes.countHint")}
          {admin ? (
            <>
              {" "}
              <Link
                href={ACCESS_BASE}
                className="font-medium text-brand-700 underline decoration-brand-200 underline-offset-2 hover:decoration-brand-600"
                data-partner-type-count-access
              >
                {t("partnerTypes.countHint.access")}
              </Link>
            </>
          ) : null}
        </p>
      </Card>

      {panel === "new" ? (
        <SidePanel
          title={t("partnerTypes.new")}
          closeHref={listHref}
          closeLabel={t("partnerTypes.close")}
          data-partner-type-panel="new"
          footer={
            <>
              {closeLink}
              <SubmitButton form="partner-type-new" data-partner-type-create>
                {t("partnerTypes.create")}
              </SubmitButton>
            </>
          }
        >
          {panelError ? (
            <div className="mb-3">
              <ActionError t={t}>{panelError}</ActionError>
            </div>
          ) : null}
          <form
            id="partner-type-new"
            action={savePartnerTypeAction}
            className="space-y-3"
            data-partner-type-new
          >
            <input type="hidden" name="panel" value="new" />
            {nameFields(null)}
            <Field label={optional(t("partnerTypes.description"))}>
              <Textarea name="description" rows={3} maxLength={500} />
            </Field>
            {loginBox(true)}
          </form>
        </SidePanel>
      ) : null}

      {(panel === "edit" || panel === "rename") && target ? (
        <SidePanel
          title={t(
            panel === "edit"
              ? "partnerTypes.edit.title"
              : "partnerTypes.rename.title",
            { name: partnerTypeName(target, t.locale) },
          )}
          subtitle={`${t("partnerTypes.key")}: ${target.key} · ${t(
            target.builtin
              ? "partnerTypes.origin.builtin"
              : "partnerTypes.origin.custom",
          )}`}
          closeHref={listHref}
          closeLabel={t("partnerTypes.close")}
          data-partner-type-panel={panel}
          footer={
            <>
              {closeLink}
              <SubmitButton
                form="partner-type-panel"
                data-partner-type-panel-save
              >
                {t("partnerTypes.save")}
              </SubmitButton>
            </>
          }
        >
          {panelError ? (
            <div className="mb-3">
              <ActionError t={t}>{panelError}</ActionError>
            </div>
          ) : null}
          <form
            id="partner-type-panel"
            action={
              panel === "edit" ? editPartnerTypeAction : renamePartnerTypeAction
            }
            className="space-y-3"
          >
            <input type="hidden" name="value" value={target.value} />
            {nameFields(target)}
            {panel === "edit" ? (
              <>
                <Field label={optional(t("partnerTypes.description"))}>
                  <Textarea
                    name="description"
                    rows={3}
                    maxLength={500}
                    defaultValue={target.description ?? ""}
                  />
                </Field>
                {target.builtin ? null : loginBox(!!target.loginRole)}
              </>
            ) : (
              <p className="text-xs text-zinc-500">
                {t("partnerTypes.rename.hint")}
              </p>
            )}
          </form>
          {/* Do tipo para as telas dos logins dele (dono, 16/11/2026). */}
          {target.profileKey ? (
            <p
              className="mt-4 border-t border-zinc-100 pt-3 text-sm"
              data-partner-type-panel-access-row
            >
              <span className="block text-xs text-zinc-500">
                {t("partnerTypes.panel.access")}
              </span>
              <Link
                href={profileHref(target.profileKey)}
                className="font-medium text-brand-700 underline decoration-brand-200 underline-offset-2 hover:decoration-brand-600"
                data-partner-type-panel-access={target.key}
              >
                {t("partnerAccess.configure")}
              </Link>
            </p>
          ) : null}
        </SidePanel>
      ) : null}
    </>
  );
}
