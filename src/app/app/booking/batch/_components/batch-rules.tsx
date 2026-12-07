import type { Translate } from "@/i18n";
import { SHEET_CURRENCIES } from "@/lib/db/schema";
import { Field, Input, Select } from "@/components/ui";
import { BookIncotermFields } from "@/components/book-incoterm-fields";
import { bookIncotermLabels } from "../../_components/book-meta-fields";
import {
  DEFAULT_BATCH_RULES,
  type BookingBatchRules,
} from "@/lib/booking-batch";

/*
 * Regras de uma carga de vários books (docs/BOOKING.md, "Importar vários
 * books"): molde do nome, partes, o que forma o mesmo book, moeda e FOB/EXW.
 * As mesmas na nova carga e no "Mudar as regras" antes de começar.
 */
export function BatchRulesFields({
  t,
  rules = DEFAULT_BATCH_RULES,
  suppliers,
}: {
  t: Translate;
  rules?: BookingBatchRules;
  /** Os Supplier/Trading ativos do cadastro (`bookingPartnerOptions`). */
  suppliers: ReadonlyArray<{ id: string; name: string }>;
}) {
  const check = (name: string, label: string, on: boolean) => (
    <label className="flex items-center gap-2 text-sm text-zinc-800">
      <input
        type="checkbox"
        name={name}
        defaultChecked={on}
        className="h-4 w-4 rounded border-zinc-300"
        data-batch-rule={name}
      />
      {label}
    </label>
  );
  return (
    <div className="space-y-3.5" data-batch-rules>
      <Field
        label={t("bookingBatch.template")}
        hint={
          <span className="text-zinc-600">
            {t("bookingBatch.templateHint")}
          </span>
        }
      >
        <Input
          name="nameTemplate"
          defaultValue={rules.nameTemplate}
          maxLength={120}
          pattern="[A-Za-z_ ]*"
          className="font-mono"
          data-batch-template
        />
      </Field>
      {check("joinParts", t("bookingBatch.joinParts"), rules.joinParts)}
      <fieldset className="space-y-1.5">
        <legend className="text-xs font-medium text-zinc-700">
          {t("bookingBatch.groupBy")}
        </legend>
        <div className="flex flex-wrap gap-x-5 gap-y-1.5">
          {check(
            "groupByStore",
            t("bookingBatch.groupByStore"),
            rules.groupByStore,
          )}
          {check("groupByDay", t("bookingBatch.groupByDay"), rules.groupByDay)}
          {check(
            "groupByType",
            t("bookingBatch.groupByType"),
            rules.groupByType,
          )}
        </div>
        <p className="text-xs text-zinc-600">{t("bookingBatch.groupByHint")}</p>
      </fieldset>
      {/* Supplier à esquerda da moeda (dono, 05/12/2026): o mesmo para
          todos os books da carga; vazio, o de dentro de cada planilha. */}
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1.3fr)_140px] lg:grid-cols-[minmax(0,1.3fr)_140px_minmax(0,1fr)]">
        <Field
          label={t("bookingBatch.supplier")}
          hint={
            <span className="text-zinc-600">
              {t("bookingBatch.supplierHint")}
            </span>
          }
        >
          <Select
            search
            name="supplierId"
            defaultValue={rules.supplierId ?? ""}
            data-batch-supplier
          >
            <option value="">{t("bookingBatch.supplierFromSheet")}</option>
            {/* O já escolhido que saiu do cadastro ativo continua à vista. */}
            {rules.supplierId &&
            !suppliers.some((s) => s.id === rules.supplierId) ? (
              <option value={rules.supplierId}>
                {rules.supplierName ?? rules.supplierId}
              </option>
            ) : null}
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
        </Field>
        {/* FOB/EXW antes da moeda (dono, 07/12/2026). */}
        <BookIncotermFields
          required
          compact
          incoterm={rules.incoterm}
          exwValue={rules.exwValue === null ? "" : String(rules.exwValue)}
          labels={bookIncotermLabels(t)}
        />
        <Field label={t("bookingBatch.currency")}>
          <Select
            name="currency"
            defaultValue={rules.currency ?? "RMB"}
            data-batch-currency
          >
            {SHEET_CURRENCIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
        </Field>
      </div>
    </div>
  );
}

/** Uma linha com as regras da carga, para o cabeçalho. */
export function rulesSummary(t: Translate, rules: BookingBatchRules) {
  const group = [
    rules.groupByStore ? t("bookingBatch.groupByStore") : null,
    rules.groupByDay ? t("bookingBatch.groupByDay") : null,
    rules.groupByType ? t("bookingBatch.groupByType") : null,
  ].filter(Boolean);
  return t("bookingBatch.rulesSummary", {
    template: rules.nameTemplate,
    parts: rules.joinParts ? t("bookingBatch.yes") : t("bookingBatch.no"),
    group: group.length ? group.join(", ") : t("bookingBatch.none"),
    currency: rules.currency ?? "—",
    supplier: rules.supplierName || t("bookingBatch.supplierFromSheetShort"),
    incoterm:
      rules.incoterm === "EXW" && rules.exwValue !== null
        ? `EXW ${rules.currency ?? ""} ${rules.exwValue}`.replace("  ", " ")
        : rules.incoterm,
  });
}
