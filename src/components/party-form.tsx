import { SaveBar } from "./save-bar";
import type { Party } from "@/lib/db";
import type { Translate } from "@/i18n";
import { savePartyAction } from "@/app/app/actions";
import { quickPartnerTypeAction } from "@/app/app/actions/partner-types";
import { FormDraftAutosave } from "@/components/form-draft-autosave";
import { refreshRcaListAction } from "@/app/app/actions/customer-rca";
import type { RcaSeller } from "@/lib/services/rca";
import { PARTY_DRAFT_FIELDS, type PartyDraft } from "@/lib/party-draft";
import { Field, Input, Select, Textarea } from "./ui";
import { SubmitButton } from "./submit-button";
import { formatDate } from "@/lib/dates";

/*
 * Cadastro do parceiro. Grade pela largura do cartão (@container): no cartão
 * estreito, dois campos por linha; no largo, seis colunas com o campo do
 * tamanho do conteúdo (tipo e país curtos, nome e e-mail mais largos).
 */
export interface PartyTypeOption {
  value: string;
  label: string;
}

/** RCA responsável do cliente (docs/CUSTOMER_RCA.md): vendedores do Sankhya. */
export interface PartyRcaField {
  /** Código do RCA atual (nulo = sem RCA). */
  current: string | null;
  sellers: RcaSeller[];
  /** Quando a lista veio do Sankhya (nulo = ainda não veio). */
  syncedAt: string | null;
  /** Lista de demonstração (modo memória), não veio do Sankhya. */
  demo?: boolean;
}

export function PartyForm({
  party,
  t,
  types,
  selected,
  draft,
  quickType,
  rca,
  autosave,
  embedded,
}: {
  party?: Party | null;
  t: Translate;
  /** Tipos oferecidos neste fluxo (do catálogo, docs/PARTNER_TYPES.md). */
  types: PartyTypeOption[];
  /** Tipo já escolhido; vazio = o usuário escolhe (nada vem marcado). */
  selected: string;
  /** O que já estava digitado antes de criar um tipo pelo atalho. */
  draft?: PartyDraft;
  /** Atalho "+ Novo tipo" ao lado do campo (só o administrador). */
  quickType?: boolean;
  /** Só no cadastro de cliente: o campo "RCA responsável". */
  rca?: PartyRcaField;
  /**
   * Cadastro novo: o rascunho no banco, por login (D11), guardado sozinho
   * enquanto a pessoa digita.
   */
  autosave?: { form: string; savedText: string };
  /**
   * Só os campos, dentro do formulário da ficha em abas (dono, 06/12/2026):
   * sem o `<form>` próprio, sem o id (a ficha manda) e sem o Salvar (o da
   * barra fixa no pé grava tudo).
   */
  embedded?: boolean;
}) {
  const value = (field: keyof PartyDraft, saved: string | null | undefined) =>
    draft?.[field] ?? saved ?? "";
  const body = (
    <>
      {party && !embedded ? (
        <input type="hidden" name="id" value={party.id} />
      ) : null}
      <div className="grid gap-3 @sm:grid-cols-2 @lg:grid-cols-6">
        <div className="min-w-0 @lg:col-span-2">
          <Field label={t("parties.type")}>
            <Select
              search
              name="type"
              required
              defaultValue={selected}
              data-party-type
            >
              {selected ? null : (
                <option value="" disabled>
                  {t("partnerTypes.choose")}
                </option>
              )}
              {types.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <div className="min-w-0 @lg:col-span-4">
          <Field label={t("common.name")}>
            <Input
              name="name"
              required
              defaultValue={value("name", party?.name)}
            />
          </Field>
        </div>
        <div className="min-w-0 @lg:col-span-2">
          <Field label={t("parties.country")}>
            <Input
              name="country"
              defaultValue={value("country", party?.country)}
              placeholder={t("ph.party.country")}
            />
          </Field>
        </div>
        <div className="min-w-0 @lg:col-span-4">
          <Field label={t("common.email")}>
            <Input
              name="email"
              type="email"
              defaultValue={value("email", party?.email)}
            />
          </Field>
        </div>
        <div className="min-w-0 @lg:col-span-3">
          <Field label={t("parties.phone")}>
            <Input name="phone" defaultValue={value("phone", party?.phone)} />
          </Field>
        </div>
        <div className="min-w-0 @lg:col-span-3">
          <Field label={t("parties.taxId")}>
            <Input name="taxId" defaultValue={value("taxId", party?.taxId)} />
          </Field>
        </div>
        {rca ? (
          <div
            id="party-rca"
            className="min-w-0 scroll-mt-24 @sm:col-span-2 @lg:col-span-6"
            data-party-rca
          >
            <Field label={t("rca.field")} hint={t("rca.hint")}>
              <Select
                search
                name="rcaCode"
                defaultValue={rca.current ?? "0"}
                data-party-rca-select
              >
                <option value="0">{t("rca.none")}</option>
                {rca.current &&
                !rca.sellers.some((s) => s.code === rca.current) ? (
                  <option value={rca.current}>
                    {t("rca.unknown", { code: rca.current })}
                  </option>
                ) : null}
                {rca.sellers
                  .filter((s) => s.active || s.code === rca.current)
                  .map((s) => (
                    <option key={s.code} value={s.code}>
                      {/* "CODPARC - APELIDO" (dono, 16/11/2026): o
                          CODVEND é interno do Sankhya e não aparece. */}
                      {(s.partnerCode ? `${s.partnerCode} - ` : "") +
                        (s.active
                          ? s.name
                          : t("rca.inactive", { name: s.name }))}
                    </option>
                  ))}
              </Select>
            </Field>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-zinc-500">
              <span data-party-rca-list>
                {rca.demo
                  ? t("rca.listDemo", { n: rca.sellers.length })
                  : rca.syncedAt
                    ? t("rca.listDate", {
                        date: formatDate(rca.syncedAt, t),
                        n: rca.sellers.length,
                      })
                    : t("rca.listEmpty")}
              </span>
              <SubmitButton
                variant="secondary"
                formAction={refreshRcaListAction}
                formNoValidate
                pendingText={t("rca.refreshing")}
                className="px-2.5 py-1 text-xs"
                data-party-rca-refresh
              >
                {t("rca.refresh")}
              </SubmitButton>
            </div>
          </div>
        ) : null}
      </div>
      {quickType ? (
        <details
          className="rounded-lg border border-dashed border-zinc-300 bg-zinc-50/60 px-3 py-2 text-sm"
          data-party-quick-type
        >
          <summary className="w-fit cursor-pointer font-medium text-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600">
            {t("partnerTypes.quick.open")}
          </summary>
          <div className="mt-2 flex flex-wrap items-end gap-2">
            <div className="min-w-0 flex-1 basis-56">
              <Field label={t("partnerTypes.quick.label")}>
                <Input name="newTypeName" maxLength={120} />
              </Field>
            </div>
            <SubmitButton
              variant="secondary"
              formAction={quickPartnerTypeAction}
              formNoValidate
              data-party-quick-type-submit
            >
              {t("partnerTypes.quick.submit")}
            </SubmitButton>
          </div>
          <p className="mt-1.5 text-xs text-zinc-500">
            {t("partnerTypes.quick.hint")}
          </p>
        </details>
      ) : null}
      <Field label={t("common.note")}>
        <Textarea
          name="notes"
          rows={2}
          defaultValue={value("notes", party?.notes)}
        />
      </Field>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {party ? (
          <label className="flex w-fit cursor-pointer items-center gap-2 text-sm font-medium text-zinc-800">
            <input type="hidden" name="active" value={"off"} />
            <input
              type="checkbox"
              name="active"
              value="on"
              defaultChecked={party.active}
              className="h-4 w-4 cursor-pointer accent-brand-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
            />{" "}
            {t("common.status")}: {t("common.yes")}
          </label>
        ) : null}
      </div>
      {embedded ? null : (
        <SaveBar
          place="card"
          start={
            autosave && !party ? (
              <div className="mr-auto text-xs text-zinc-500">
                {/* O tipo escolhido decide qual rascunho (cliente, fornecedor
                ou parceiro); cada um guarda o dele. */}
                <input type="hidden" name="draftForm" value={autosave.form} />
                <FormDraftAutosave
                  form={autosave.form}
                  fields={PARTY_DRAFT_FIELDS}
                  savedText={autosave.savedText}
                />
              </div>
            ) : null
          }
        >
          <SubmitButton>{t("common.save")}</SubmitButton>
        </SaveBar>
      )}
    </>
  );
  return embedded ? (
    <div className="@container space-y-3" data-party-form-fields>
      {body}
    </div>
  ) : (
    <form action={savePartyAction} className="@container space-y-3">
      {body}
    </form>
  );
}
