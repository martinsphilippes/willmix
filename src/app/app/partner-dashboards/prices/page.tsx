import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { requireScreen } from "@/lib/auth/guard";
import { isWellmix } from "@/lib/auth/permissions";
import { getStore, type PartnerServicePrice } from "@/lib/db";
import { listByIds, listColumns } from "@/lib/db/lookup";
import { formatDate } from "@/lib/dates";
import { familyLabel } from "@/lib/families";
import { findStep, stepLabelKey } from "@/lib/flow";
import {
  SERVICE_ROLES,
  isServiceRole,
  partyTypesOf,
} from "@/lib/partner-roles";
import { listFamilies } from "@/lib/services/families";
import {
  PRICE_CURRENCIES,
  listServicePrices,
  servicesOf,
} from "@/lib/services/partner-service-prices";
import { getT } from "@/i18n/server";
import type { DictionaryKey } from "@/i18n/dictionaries";
import { ActionError } from "@/components/action-error";
import { ActionForm } from "@/components/action-form";
import { ConfirmDeleteButton } from "@/components/confirm-delete-button";
import { LinkTabs } from "@/components/link-tabs";
import { PartyPicker } from "@/components/party-picker";
import { partyPickerLabels } from "@/components/party-picker-labels";
import { QuickDialog } from "@/components/quick-dialog";
import { SaveBar } from "@/components/save-bar";
import { SubmitButton } from "@/components/submit-button";
import { ActionsTd, ActionsTh, PencilIcon } from "@/components/table-parts";
import {
  Alert,
  Card,
  Empty,
  Field,
  Input,
  PageHeader,
  Select,
  Table,
  Td,
  Th,
  formatMoney,
} from "@/components/ui";
import {
  retireServicePriceAction,
  saveServicePriceStateAction,
} from "../../actions/partner-dashboards";
import { one } from "../_components/scope";

const PATH = "/app/partner-dashboards/prices";

/**
 * Tabela de preços dos serviços dos parceiros (dono, 30/12/2026;
 * docs/PARTNER_DASHBOARDS.md): o preço de cada serviço por parceiro, serviço,
 * família, grupo e Supplier do pedido. Campo vazio vale para todos; entre as
 * linhas que servem, vence a mais específica. Só quem abre o financeiro.
 */
export default async function ServicePricesPage({
  searchParams,
}: PageProps<"/app/partner-dashboards/prices">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  requireScreen(user, "partnerFinance");
  if (!isWellmix(user)) redirect("/app/partner-dashboards/finance");
  const t = await getT();
  const sp = await searchParams;
  const asked = one(sp.role);
  // Abre no papel com mais serviço a preço: o fornecedor vende produto.
  const role = isServiceRole(asked) ? asked : "agency";
  const store = getStore();
  const [all, families, lines, partners] = await Promise.all([
    listServicePrices(),
    listFamilies(),
    listColumns(store, "product_lines", ["name", "active"]),
    // Os do Fornecedor são milhares: esses, pela busca.
    role === "supplier"
      ? []
      : listColumns(store, "parties", ["name", "active"], {
          filter: { type: [...partyTypesOf(role)] },
        }),
  ]);
  const active = all.filter((r) => r.active);
  const rows = active.filter((r) => r.role === role);
  const named = await listByIds(store, "parties", [
    ...new Set(rows.flatMap((r) => [r.partyId, r.supplierId]).filter(Boolean)),
  ] as string[]);
  const partyName = new Map(named.map((p) => [p.id, p.name]));
  const familyName = new Map(
    families.map((f) => [f.code, familyLabel(f, t.locale)]),
  );
  const lineName = new Map(lines.map((l) => [l.id, l.name]));
  const any = t("pdash.rates.any");
  const stepName = (id: string | null) => {
    if (!id) return any;
    const [block, key] = id.split("/");
    const step = findStep(block!, key!);
    return step ? t(stepLabelKey(step)) : t("pdash.step.negotiation");
  };
  const roleName = t(`role.${role}` as DictionaryKey);
  const errors = {
    invalid_input: t("pdash.error.invalid_input"),
    service_price_taken: t("pdash.error.service_price_taken"),
    not_found: t("pdash.error.not_found"),
    schema_outdated: t("pdash.error.schema_outdated"),
  };
  const error = one(sp.error);

  const form = (row: PartnerServicePrice | null) => {
    const option = (id: string | null | undefined) =>
      id ? { id, name: partyName.get(id) ?? id } : null;
    return (
      <ActionForm
        action={saveServicePriceStateAction}
        errors={errors}
        fallbackError={t("pdash.error.unexpected")}
        data-service-price-form={row?.id ?? "new"}
      >
        <input type="hidden" name="role" value={role} />
        {row ? <input type="hidden" name="id" value={row.id} /> : null}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label={t("pdash.rates.step")}>
            <Select name="step" search defaultValue={row?.step ?? ""}>
              <option value="">{any}</option>
              {servicesOf(role).map((s) => (
                <option key={s} value={s}>
                  {stepName(s)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t("pdash.partner")}>
            {role === "supplier" ? (
              <PartyPicker
                name="partyId"
                type="supplier"
                alsoTypes={partyTypesOf(role).filter((x) => x !== "supplier")}
                initial={option(row?.partyId)}
                labels={partyPickerLabels(t, true)}
                ariaLabel={t("pdash.partner")}
              />
            ) : (
              <Select name="partyId" search defaultValue={row?.partyId ?? ""}>
                <option value="">{any}</option>
                {partners
                  .filter((p) => p.active || p.id === row?.partyId)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
              </Select>
            )}
          </Field>
          <Field label={t("pdash.dim.family")}>
            <Select
              name="familyCode"
              search
              defaultValue={row?.familyCode ?? ""}
            >
              <option value="">{any}</option>
              {families.map((f) => (
                <option key={f.code} value={f.code}>
                  {familyName.get(f.code)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t("pdash.rates.line")}>
            <Select name="lineId" search defaultValue={row?.lineId ?? ""}>
              <option value="">{any}</option>
              {lines
                .filter((l) => l.active !== false || l.id === row?.lineId)
                .map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
            </Select>
          </Field>
          {role === "supplier" ? null : (
            <Field label={t("pdash.rates.supplier")}>
              <PartyPicker
                name="supplierId"
                type="supplier"
                initial={option(row?.supplierId)}
                labels={partyPickerLabels(t, true)}
                ariaLabel={t("pdash.rates.supplier")}
              />
            </Field>
          )}
          <Field label={t("pdash.rates.unit")}>
            <Select name="unit" defaultValue={row?.unit ?? "order"}>
              <option value="order">{t("pdash.rates.unit.order")}</option>
              <option value="activity">{t("pdash.rates.unit.activity")}</option>
            </Select>
          </Field>
          <Field label={t("pdash.col.currency")}>
            <Select name="currency" defaultValue={row?.currency ?? "BRL"}>
              {PRICE_CURRENCIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t("pdash.rates.price")}>
            <Input
              name="price"
              required
              inputMode="decimal"
              defaultValue={
                row
                  ? String(row.price).replace(
                      ".",
                      t.locale === "pt" ? "," : ".",
                    )
                  : ""
              }
            />
          </Field>
          <Field label={t("pdash.rates.from")}>
            <Input
              name="validFrom"
              type="date"
              defaultValue={row?.validFrom ?? ""}
            />
          </Field>
          <Field label={t("pdash.rates.to")}>
            <Input
              name="validTo"
              type="date"
              defaultValue={row?.validTo ?? ""}
            />
          </Field>
          <div className="sm:col-span-2">
            <Field label={t("pdash.rates.note")}>
              <Input
                name="note"
                maxLength={300}
                defaultValue={row?.note ?? ""}
              />
            </Field>
          </div>
        </div>
        <SaveBar place="card">
          <SubmitButton data-service-price-save="">
            {t("pdash.rates.save")}
          </SubmitButton>
        </SaveBar>
      </ActionForm>
    );
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title={t("pdash.rates.title")}
        subtitle={t("pdash.rates.intro")}
        actions={
          <QuickDialog
            key={rows.map((r) => r.updatedAt).join("|")}
            label={t("pdash.rates.new")}
            title={`${t("pdash.rates.new")} · ${roleName}`}
            closeLabel={t("pdash.close")}
            tone="primary"
            size="lg"
            closeOnSubmit={false}
            lazy
            data-service-price-new=""
          >
            {form(null)}
          </QuickDialog>
        }
      />
      <ActionError t={t}>
        {error
          ? (errors[error as keyof typeof errors] ??
            t("pdash.error.unexpected"))
          : null}
      </ActionError>
      {one(sp.saved) ? (
        <Alert tone="success">{t("pdash.rates.saved")}</Alert>
      ) : null}
      <LinkTabs
        label={t("pdash.rates.roles")}
        scroll={false}
        tabs={SERVICE_ROLES.map((r) => ({
          id: r,
          href: `${PATH}?role=${r}`,
          active: r === role,
          label: t(`role.${r}` as DictionaryKey),
          count: active.filter((x) => x.role === r).length || null,
        }))}
      />
      <Card>
        {rows.length ? (
          <Table data-service-prices="">
            <thead>
              <tr>
                <Th>{t("pdash.rates.step")}</Th>
                <Th>{t("pdash.partner")}</Th>
                <Th>{t("pdash.dim.family")}</Th>
                <Th>{t("pdash.rates.line")}</Th>
                <Th>{t("pdash.rates.supplier")}</Th>
                <Th>{t("pdash.rates.unit")}</Th>
                <Th className="text-right">{t("pdash.rates.price")}</Th>
                <Th>{t("pdash.rates.validity")}</Th>
                <ActionsTh label={t("tableParts.actions")} />
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} data-service-price={r.id}>
                  <Td>{stepName(r.step)}</Td>
                  <Td>{r.partyId ? (partyName.get(r.partyId) ?? "—") : any}</Td>
                  <Td>
                    {r.familyCode
                      ? (familyName.get(r.familyCode) ?? r.familyCode)
                      : any}
                  </Td>
                  <Td>{r.lineId ? (lineName.get(r.lineId) ?? "—") : any}</Td>
                  <Td>
                    {r.supplierId ? (partyName.get(r.supplierId) ?? "—") : any}
                  </Td>
                  <Td>{t(`pdash.rates.unit.${r.unit}` as DictionaryKey)}</Td>
                  <Td className="text-right">
                    {formatMoney(r.price, r.currency, t.intl)}
                  </Td>
                  <Td>
                    {r.validFrom || r.validTo
                      ? `${formatDate(r.validFrom, t.intl)} – ${formatDate(r.validTo, t.intl)}`
                      : t("pdash.rates.always")}
                  </Td>
                  <ActionsTd>
                    <QuickDialog
                      key={r.updatedAt}
                      label={<PencilIcon />}
                      hint={t("pdash.rates.edit")}
                      name={`${t("pdash.rates.edit")}: ${stepName(r.step)}`}
                      title={`${t("pdash.rates.edit")} · ${roleName}`}
                      closeLabel={t("pdash.close")}
                      size="lg"
                      lazy
                      closeOnSubmit={false}
                      className="h-7 w-7 border-0! p-0! text-zinc-500 hover:text-brand-700"
                      data-service-price-edit={r.id}
                    >
                      {form(r)}
                    </QuickDialog>
                    <form action={retireServicePriceAction}>
                      <input type="hidden" name="role" value={role} />
                      <input type="hidden" name="id" value={r.id} />
                      <ConfirmDeleteButton
                        label={t("pdash.rates.retire")}
                        confirmText={t("pdash.rates.retireConfirm")}
                      />
                    </form>
                  </ActionsTd>
                </tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <Empty>{t("pdash.rates.empty", { role: roleName })}</Empty>
        )}
      </Card>
    </div>
  );
}
