import { SaveBar } from "@/components/save-bar";
import type { ReactNode } from "react";
import type { ProductLine } from "@/lib/db/schema";
import type { DictionaryKey } from "@/i18n/dictionaries";
import type { Translate } from "@/i18n";
import {
  REGISTRATION_FIELDS,
  REGISTRATION_SECTIONS,
  MULTI_NAME_SEPARATOR,
  REQUIRED_IF,
  requiredIfActive,
  matchOption,
  multiCodes,
  nameKey,
  outsideProduct,
  type ColumnResolution,
  type RegistrationField,
  type RegistrationSection,
  type RegistrationState,
  type RegistrationValues,
} from "@/lib/product-registration";
import { Card, Input, Select, Textarea, cx } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { labelKey } from "@/lib/product-registration";
import type { RegistryLabels } from "@/lib/registry-labels";
import type { GroupParentTuple } from "@/lib/sankhya-registry";
import type {
  ListKind,
  RegistrationLookups,
} from "@/lib/services/sankhya-lookups";
import { registrationAction } from "../../actions/product-registration";
import { RequiredWatcher } from "./required-watcher";
import { RegistrationAutosave } from "./registration-autosave";
import { FreeTextField, freeTextShown } from "./free-text-field";
import {
  GroupField,
  LookupField,
  MultiField,
  PartnerField,
  type GroupLabels,
  type GroupTuple,
  type LookupChoice,
  type MultiCreate,
} from "./lookup-fields";

/** Uma coluna fiscal que vai (ou foi) pelo NCM. */
export interface FiscalRow {
  column: string;
  label: string;
  value: string;
  /** Em quantos dos produtos do NCM o valor aparece (só na prévia). */
  count: number | null;
}

/** Os campos fiscais pelo NCM (dono, 27/11/2026; src/lib/ncm-fiscal.ts). */
export type FiscalView =
  | {
      kind: "preview" | "sent";
      ncm: string;
      products: number;
      inactiveOnly: boolean;
      rows: FiscalRow[];
    }
  | { kind: "none"; ncm: string }
  | { kind: "no_ncm" }
  | { kind: "error"; error: string };

/** O que os campos com lista precisam (listas do Sankhya e os grupos). */
export interface FormExtras {
  /** Os campos fiscais pelo NCM (nulo: sem o Sankhya, nada a mostrar). */
  fiscal: FiscalView | null;
  lines: ProductLine[];
  lists: RegistrationLookups["lists"];
  groups: GroupTuple[];
  groupsFromSankhya: boolean;
  /** "Criar novo" Grupo, Cód. da Linha e Layout no Sankhya (01/12/2026). */
  registry: {
    canCreate: boolean;
    parents: GroupParentTuple[];
    labels: RegistryLabels;
    /** "Incluir na lista de cores do Sankhya" (15/12/2026); nulo: sem. */
    color?: MultiCreate | null;
  };
  family: { name: string; categories: readonly string[] } | null;
  groupLabels: GroupLabels;
  /**
   * Campos fora do formulário: no produto pai, a cor solicitada e o Pantone
   * vão por variação, no quadro dos filhos (dono, 11/12/2026).
   */
  hiddenFields?: readonly string[];
}

/*
 * O formulário do cadastro (docs/PRODUCT_REGISTRATION.md): os campos da tela
 * do Sankhya e da planilha de cadastro, por seção, cada um com a coluna do
 * Sankhya para onde vai (ou "Só no portal"). Um formulário só, com três
 * botões: gravar o rascunho, cadastrar o produto (sem produto ainda) ou
 * gravar e enviar ao Sankhya (com o produto).
 */

const fieldLabel = (t: Translate, id: string) =>
  t(`productRegistration.field.${id}` as DictionaryKey);

/** Atributos que o E2E e os testes já usavam no bloco antigo. */
const LEGACY_ATTR: Record<string, Record<string, string>> = {
  descrPt: { "data-request-product-name": "" },
  group: { "data-request-product-line": "" },
};

/**
 * O escolhido de partida numa lista: o código gravado; sem ele, a opção com
 * o mesmo nome do que o processo trouxe (ex.: a embalagem do book "COLOR
 * BOX"); fora da lista, o código como está.
 */
function initialChoice(
  options: readonly LookupChoice[],
  code: string,
  name: string,
): LookupChoice | null {
  if (code) {
    const hit = options.find((o) => o.code === code);
    return hit ?? { code, name: name || code };
  }
  if (!name) return null;
  const key = labelKey(name);
  return options.find((o) => labelKey(o.name) === key) ?? null;
}

function ColumnHint({
  field,
  resolution,
  t,
}: {
  field: RegistrationField;
  resolution: ColumnResolution | undefined;
  t: Translate;
}) {
  // Lido do Sankhya (dono, 15/12/2026): o DUN-14 das caixas, que o
  // Sankhya gera e a consulta de produto traz; o portal não envia.
  if (field.readFrom) {
    const read = t("productRegistration.column.read", {
      column: field.readFrom,
    });
    return (
      <span
        className="block truncate text-[11px] leading-4 text-zinc-400"
        data-registration-column={field.readFrom}
        title={read}
      >
        {read}
      </span>
    );
  }
  // Fora da TGFPRO (técnico, 28/11/2026): a sub-aba do produto ou a caixa.
  const elsewhere =
    outsideProduct(field) && !resolution?.column
      ? field.subEntity
        ? t("productRegistration.column.subTab", { entity: field.subEntity })
        : field.target
          ? t("productRegistration.column", { column: field.target })
          : null
      : null;
  if (elsewhere)
    return (
      <span
        className="block truncate text-[11px] leading-4 text-zinc-400"
        data-registration-column={field.subEntity ?? field.target ?? ""}
        title={elsewhere}
      >
        {elsewhere}
      </span>
    );
  const text = resolution?.column
    ? t("productRegistration.column", { column: resolution.column })
    : resolution?.source === "off"
      ? t("productRegistration.column.off")
      : t("productRegistration.column.none");
  return (
    <span
      className={cx(
        "block truncate text-[11px] leading-4",
        resolution?.column ? "text-zinc-400" : "text-amber-700",
      )}
      data-registration-column={resolution?.column ?? ""}
      title={text}
    >
      {text}
    </span>
  );
}

function OptionSelect({
  name,
  value,
  options,
  t,
  attrs,
}: {
  name: string;
  value: string;
  options: ColumnResolution["options"];
  t: Translate;
  attrs?: Record<string, string>;
}) {
  // Só as opções do Sankhya: o que não é opção não aparece nem é gravado.
  const current = value ? (matchOption(options, value) ?? "") : "";
  return (
    <Select search name={name} defaultValue={current} {...attrs}>
      <option value="">{t("common.select")}</option>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.value === o.label ? o.label : `${o.value} - ${o.label}`}
        </option>
      ))}
    </Select>
  );
}

function FieldControl({
  field,
  values,
  resolution,
  extras,
  t,
}: {
  field: RegistrationField;
  values: RegistrationValues;
  resolution: ColumnResolution | undefined;
  extras: FormExtras;
  t: Translate;
}) {
  const name = `f.${field.id}`;
  const value = values[field.id] ?? "";
  const attrs = LEGACY_ATTR[field.id] ?? {};
  const options = resolution?.options ?? [];
  const unit = field.unit
    ? t(`productRegistration.unit.${field.unit}` as DictionaryKey)
    : null;
  const label = fieldLabel(t, field.id);
  // Gerado na inclusão (o SKU): só mostrado, sem campo para digitar.
  if (field.generated)
    return (
      <p
        className="min-h-9 rounded-md border border-dashed border-zinc-300 bg-zinc-50 px-2 py-1.5 text-sm text-zinc-700"
        data-registration-generated={field.id}
      >
        {value || (
          <span className="text-xs text-zinc-500">
            {t("productRegistration.generated.pending")}
          </span>
        )}
      </p>
    );
  if (field.type === "lookup" && field.lookup === "group") {
    // Sem a árvore do Sankhya: as linhas do portal (o grupo delas vai).
    if (!extras.groupsFromSankhya)
      return (
        <div className="space-y-1">
          <Select
            search
            name={name}
            defaultValue={value}
            aria-label={label}
            {...attrs}
          >
            <option value="">{t("common.select")}</option>
            {extras.lines.map((l) => (
              <option key={l.id} value={l.id}>
                {l.sankhyaCode
                  ? `${l.name} · ${l.sankhyaCode}`
                  : `${l.name} (${t("productRegistration.lineNoGroup")})`}
              </option>
            ))}
          </Select>
          <p className="text-xs text-amber-700">
            {t("productRegistration.groupFallback")}
          </p>
        </div>
      );
    return (
      <GroupField
        groups={extras.groups}
        initial={value || null}
        family={extras.family}
        labels={extras.groupLabels}
        ariaLabel={label}
        create={
          extras.registry.canCreate
            ? {
                labels: extras.registry.labels,
                parents: extras.registry.parents,
              }
            : null
        }
      />
    );
  }
  if (field.type === "partner") {
    const typed = values[nameKey(field.id)] ?? "";
    return (
      <PartnerField
        fieldId={field.id}
        initial={value ? { code: value, name: typed || value } : null}
        labels={extras.groupLabels.picker}
        ariaLabel={label}
      />
    );
  }
  if (field.type === "multi" && field.lookup && field.freeText) {
    const choices = extras.lists[field.lookup as ListKind]?.options ?? [];
    return (
      <FreeTextField
        fieldId={field.id}
        shown={freeTextShown(values[nameKey(field.id)], value, choices)}
        options={choices}
        placeholder={t("productRegistration.freeText.placeholder")}
        ariaLabel={label}
      />
    );
  }
  if (field.type === "multi" && field.lookup) {
    const choices = extras.lists[field.lookup as ListKind]?.options ?? [];
    const typed = values[nameKey(field.id)] ?? "";
    const names = typed.split(MULTI_NAME_SEPARATOR);
    const codes = multiCodes(value);
    if (choices.length || codes.length)
      return (
        <MultiField
          fieldId={field.id}
          options={choices}
          initial={codes.map((code, i) => ({
            code,
            name:
              choices.find((o) => o.code === code)?.name ??
              names[i]?.trim() ??
              code,
          }))}
          pending={codes.length ? null : typed || null}
          labels={{
            picker: extras.groupLabels.picker,
            remove: t("productRegistration.multi.remove"),
            unmatched: t("productRegistration.multi.unmatched"),
          }}
          ariaLabel={label}
          create={field.lookup === "color" ? extras.registry.color : null}
        />
      );
    // Sem a lista do Sankhya: só o nome, que fica no portal.
    return (
      <Input
        name={`f.${nameKey(field.id)}`}
        defaultValue={typed}
        maxLength={300}
        aria-label={label}
      />
    );
  }
  if (field.type === "lookup" && field.lookup) {
    const choices = extras.lists[field.lookup as ListKind]?.options ?? [];
    // Cód. da Linha e Layout: "criar novo" na lista (a do layout começa
    // vazia; com o criar, o campo abre a busca mesmo sem opções).
    const creatable =
      extras.registry.canCreate &&
      (field.lookup === "line" || field.lookup === "layout")
        ? field.lookup
        : null;
    if (choices.length || creatable)
      return (
        <LookupField
          fieldId={field.id}
          options={choices}
          initial={initialChoice(
            choices,
            value,
            values[nameKey(field.id)] ?? "",
          )}
          labels={extras.groupLabels.picker}
          ariaLabel={label}
          create={
            creatable
              ? {
                  kind: creatable,
                  labels: extras.registry.labels,
                  data: { brands: extras.lists.brandWellmix?.options ?? [] },
                }
              : null
          }
        />
      );
  }
  switch (field.type) {
    case "yesno":
      return (
        // A pergunta do memorial começa sem resposta (dono, 06/12/2026).
        <Select
          name={name}
          defaultValue={value || (field.memorial ? "" : "N")}
          {...attrs}
        >
          {field.memorial ? <option value="">—</option> : null}
          <option value="S">{t("productRegistration.yes")}</option>
          <option value="N">{t("productRegistration.no")}</option>
        </Select>
      );
    case "longtext":
      return (
        <Textarea
          name={name}
          defaultValue={value}
          maxLength={field.max}
          rows={4}
          {...attrs}
        />
      );
    case "date":
      return <Input type="date" name={name} defaultValue={value} {...attrs} />;
    case "code":
    case "lookup":
      // Sem a lista do Sankhya: o código e o nome digitados.
      return (
        <div className="flex gap-1.5">
          {options.length ? (
            <OptionSelect
              name={name}
              value={value}
              options={options}
              t={t}
              attrs={attrs}
            />
          ) : (
            <>
              <Input
                name={name}
                defaultValue={value}
                maxLength={field.max}
                className="w-24 shrink-0"
                aria-label={fieldLabel(t, field.id)}
                {...attrs}
              />
              <Input
                name={`f.${nameKey(field.id)}`}
                defaultValue={values[nameKey(field.id)] ?? ""}
                maxLength={120}
                placeholder={t("productRegistration.codeName")}
                aria-label={`${fieldLabel(t, field.id)} · ${t("productRegistration.codeName")}`}
              />
            </>
          )}
        </div>
      );
    case "number":
    case "int":
      return (
        <div className="flex items-center gap-1.5">
          <Input
            name={name}
            defaultValue={value}
            inputMode={field.type === "int" ? "numeric" : "decimal"}
            maxLength={20}
            {...attrs}
          />
          {unit ? (
            <span className="shrink-0 text-xs text-zinc-500">{unit}</span>
          ) : null}
        </div>
      );
    default:
      return options.length ? (
        <OptionSelect
          name={name}
          value={value}
          options={options}
          t={t}
          attrs={attrs}
        />
      ) : (
        <Input
          name={name}
          defaultValue={value}
          maxLength={field.max}
          {...attrs}
        />
      );
  }
}

/*
 * Tamanho dos campos (dono, 29/11/2026): numa grade de 12 colunas, cada
 * campo ocupa só o que o maior valor, o rótulo ou a legenda pedem, de 4 a 6
 * por linha; assuntos correlatos (altura, largura, profundidade) ficam na
 * mesma linha.
 */
type Span = 2 | 3 | 4 | 5 | 6 | 8 | 12;
const SPAN_CLASS: Record<Span, string> = {
  2: "col-span-1 sm:col-span-2 lg:col-span-2",
  3: "col-span-2 sm:col-span-3 lg:col-span-3",
  4: "col-span-2 sm:col-span-3 lg:col-span-4",
  5: "col-span-2 sm:col-span-6 lg:col-span-5",
  6: "col-span-2 sm:col-span-6 lg:col-span-6",
  8: "col-span-2 sm:col-span-6 lg:col-span-8",
  12: "col-span-2 sm:col-span-6 lg:col-span-12",
};
const TYPE_SPAN: Record<RegistrationField["type"], Span> = {
  text: 3,
  longtext: 12,
  number: 2,
  int: 2,
  yesno: 2,
  date: 2,
  code: 3,
  lookup: 3,
  multi: 4,
  partner: 4,
};
const FIELD_SPAN: Record<string, Span> = {
  descrPt: 6,
  descrEn: 6,
  // Gerente, sazonalidade, hotsell e combate na mesma linha.
  seasonality: 5,
  group: 8,
  productLine: 4,
  supplierRef: 2,
  discontinuedReason: 4,
  capacity: 2,
  packageLayout: 2,
  ncm: 2,
  // Os três códigos na primeira linha de Identificação.
  sankhyaCode: 3,
  factoryCode: 4,
};
/**
 * Marcas do obrigatório no quadro do campo: sempre, ou conforme outro campo
 * (`data-required-if`); `data-missing` no vazio. O `RequiredWatcher` refaz
 * as marcas enquanto a pessoa preenche.
 */
function requiredAttrs(
  field: RegistrationField,
  values: RegistrationValues,
): Record<string, string> {
  const rule = REQUIRED_IF[field.id];
  if (!field.required && !rule) return {};
  const on = !!field.required || requiredIfActive(field.id, values);
  const filled =
    !!values[field.id] || (!!field.sendName && !!values[nameKey(field.id)]);
  return {
    "data-registration-required": field.id,
    ...(rule && !field.required
      ? {
          "data-required-if": rule.field,
          ...(rule.equals ? { "data-required-equals": rule.equals } : {}),
        }
      : {}),
    ...(on ? {} : { "data-required-off": "1" }),
    ...(on && !filled ? { "data-missing": "1" } : {}),
  };
}

/** Campos que começam uma linha nova (o assunto correlato fica junto). */
const ROW_START = new Set([
  "descrPt",
  "brand",
  "group",
  "seasonality",
  "country",
  "discontinued",
  "requestsPurchase",
  "packHeight",
  "composition",
  "assortmentQty",
  "accessoryPowerType",
  "masterQty",
  "innerQty",
]);

/**
 * Ordem dos campos dentro do bloco, quando não é a do catálogo (dono,
 * 30/11/2026): em Identificação, primeiro os códigos (Wellmix, Sankhya e o
 * do item na fábrica), depois as descrições, a marca, o Grupo e a linha.
 */
const SECTION_ORDER: Partial<Record<RegistrationSection, string[]>> = {
  identity: [
    "supplierRef",
    "sankhyaCode",
    "factoryCode",
    "descrPt",
    "descrEn",
    "descrSale",
    "brand",
    "brandWellmix",
    "group",
    "productLine",
    "seasonality",
    "hotsell",
    "combat",
  ],
};

/**
 * Os campos do bloco na tela: sem os fixos (unidades), o do cabeçalho (GP) e
 * os do Relatório de inspeção (medidas da master; dono, 11/12/2026).
 */
export function sectionFields(section: RegistrationSection) {
  const fields = REGISTRATION_FIELDS.filter(
    (x) =>
      x.section === section &&
      !x.fixed &&
      !x.header &&
      !x.inspectionOnly &&
      !x.fromBook,
  );
  const order = SECTION_ORDER[section];
  if (!order) return fields;
  const rank = (id: string) => {
    const i = order.indexOf(id);
    return i < 0 ? order.length : i;
  };
  return [...fields].sort((a, b) => rank(a.id) - rank(b.id));
}

/** Um campo do cadastro: o rótulo, o campo e a coluna do Sankhya embaixo. */
function FieldCell({
  field,
  values,
  columns,
  extras,
  t,
  className,
}: {
  field: RegistrationField;
  values: RegistrationValues;
  columns: Record<string, ColumnResolution>;
  extras: FormExtras;
  t: Translate;
  className?: string;
}) {
  return (
    <div
      className={cx(
        "group/field min-w-0",
        className,
        // Obrigatório vazio: rótulo e campo em vermelho.
        (field.required || REQUIRED_IF[field.id]) &&
          "data-[missing]:[&_[data-field-label]]:text-red-700 data-[missing]:[&_input:not([type=hidden])]:border-red-500 data-[missing]:[&_select]:border-red-500 data-[missing]:[&_textarea]:border-red-500",
      )}
      data-registration-field={field.id}
      {...requiredAttrs(field, values)}
    >
      {/* Rótulo com o campo dentro: o aviso de erro acha o nome. */}
      <FieldBox
        list={
          field.type === "lookup" ||
          field.type === "multi" ||
          field.type === "partner"
        }
      >
        <span
          className="block truncate text-xs font-medium leading-5 text-zinc-700"
          title={fieldLabel(t, field.id)}
          data-field-label=""
        >
          {fieldLabel(t, field.id)}
          {field.required || REQUIRED_IF[field.id] ? (
            <span
              className="text-red-600 group-data-[required-off]/field:hidden"
              aria-hidden
            >
              {" *"}
            </span>
          ) : null}
        </span>
        <FieldControl
          field={field}
          values={values}
          resolution={columns[field.id]}
          extras={extras}
          t={t}
        />
      </FieldBox>
      <ColumnHint field={field} resolution={columns[field.id]} t={t} />
    </div>
  );
}

/**
 * Os campos de um bloco numa coluna estreita (a ficha do produto, dono,
 * 18/12/2026: as Características ao lado do quadro Fornecedor e
 * negociação): os mesmos campos do Cadastrar produto, três por linha, e as
 * listas na linha inteira.
 */
export function CompactRegistrationFields({
  fields,
  values,
  columns,
  extras,
  t,
}: {
  fields: readonly RegistrationField[];
  values: RegistrationValues;
  columns: Record<string, ColumnResolution>;
  extras: FormExtras;
  t: Translate;
}) {
  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-2.5 sm:grid-cols-3">
      {fields.map((field) => (
        <FieldCell
          key={field.id}
          field={field}
          values={values}
          columns={columns}
          extras={extras}
          t={t}
          className={cx(
            field.type === "multi" ? "col-span-full" : "col-span-1",
            ROW_START.has(field.id) && "col-start-1",
          )}
        />
      ))}
    </div>
  );
}

/** Os textos da busca nas listas e do quadro do Grupo. */
export function registrationGroupLabels(t: Translate): GroupLabels {
  return {
    picker: {
      placeholder: t("productRegistration.picker.placeholder"),
      typeMore: t("productRegistration.picker.typeMore"),
      none: t("productRegistration.picker.none"),
      loading: t("productRegistration.picker.loading"),
      pick: t("productRegistration.picker.pick"),
      clear: t("productRegistration.picker.clear"),
    },
    group: t("productRegistration.groupInfo.group"),
    subgroup: t("productRegistration.groupInfo.subgroup"),
    collection: t("productRegistration.groupInfo.collection"),
    category: t("productRegistration.groupInfo.category"),
    fromFamily: t("productRegistration.groupInfo.fromFamily"),
    otherFamilies: t("productRegistration.groupInfo.otherFamilies"),
    mismatch: t("productRegistration.groupInfo.mismatch"),
    family: t("productRegistration.groupInfo.family"),
  };
}

/** "Incluir na lista de cores do Sankhya" (dono, 15/12/2026): os textos. */
export function colorCreateLabels(t: Translate): MultiCreate {
  return {
    label: t("productRegistration.multi.createColor"),
    busy: t("productRegistration.multi.creatingColor"),
    errors: {
      forbidden: t("registry.error.forbidden"),
      sankhya_off: t("registry.error.sankhya_off"),
      invalid: t("productRegistration.multi.colorInvalid"),
      failed: t("registry.error.failed"),
    },
  };
}

function SectionCard({
  section,
  values,
  columns,
  extras,
  t,
}: {
  section: RegistrationSection;
  values: RegistrationValues;
  columns: Record<string, ColumnResolution>;
  extras: FormExtras;
  t: Translate;
}) {
  const hidden = new Set(extras.hiddenFields ?? []);
  const fields = sectionFields(section).filter((x) => !hidden.has(x.id));
  if (!fields.length) return null;
  return (
    <Card
      dense
      title={t(`productRegistration.section.${section}` as DictionaryKey)}
    >
      <div
        className="grid grid-cols-2 gap-x-3 gap-y-2.5 sm:grid-cols-6 lg:grid-cols-12"
        data-registration-section={section}
      >
        {fields.map((field) => (
          <FieldCell
            key={field.id}
            field={field}
            values={values}
            columns={columns}
            extras={extras}
            t={t}
            className={cx(
              SPAN_CLASS[FIELD_SPAN[field.id] ?? TYPE_SPAN[field.type]],
              ROW_START.has(field.id) && "lg:col-start-1",
            )}
          />
        ))}
      </div>
      {section === "identity" ? (
        <p className="mt-2 text-xs text-zinc-500">
          {t("productRegistration.groupHint")}
        </p>
      ) : null}
      {section === "measures" ? (
        <p className="mt-2 text-xs text-zinc-500" data-registration-m3-hint>
          {t("productRegistration.m3.hint")}
        </p>
      ) : null}
      {section === "fiscal" && extras.fiscal ? (
        <NcmFiscalBox view={extras.fiscal} t={t} />
      ) : null}
    </Card>
  );
}

/** Os campos fiscais que vão (ou foram) na inclusão pelo NCM. */
function NcmFiscalBox({ view, t }: { view: FiscalView; t: Translate }) {
  return (
    <div
      className="mt-3 rounded-lg border border-zinc-200 bg-zinc-50 p-2.5 text-xs text-zinc-700"
      data-registration-ncm-fiscal={view.kind}
    >
      {view.kind === "preview" || view.kind === "sent" ? (
        <>
          <p className="font-medium text-zinc-800">
            {t(
              view.kind === "preview"
                ? "productRegistration.ncmFiscal.title"
                : "productRegistration.ncmFiscal.sent",
              { ncm: view.ncm, n: view.products },
            )}
          </p>
          <p className="mt-0.5 text-zinc-500">
            {view.kind === "preview"
              ? t("productRegistration.ncmFiscal.intro")
              : t("productRegistration.ncmFiscal.sentIntro")}
            {view.inactiveOnly
              ? ` ${t("productRegistration.ncmFiscal.inactiveOnly")}`
              : ""}
          </p>
          <dl className="mt-2 grid gap-x-4 gap-y-1 sm:grid-cols-2 lg:grid-cols-3">
            {view.rows.map((row) => (
              <div
                key={row.column}
                className="flex min-w-0 flex-wrap items-baseline gap-x-1.5"
                data-registration-ncm-fiscal-column={row.column}
              >
                <dt className="text-zinc-500">
                  {row.label}{" "}
                  <span className="font-mono text-[10px] text-zinc-400">
                    {row.column}
                  </span>
                </dt>
                <dd className="font-medium text-zinc-900">
                  {row.value}
                  {row.count !== null && view.products ? (
                    <span className="ml-1 font-normal text-zinc-400">
                      {t("productRegistration.ncmFiscal.share", {
                        count: row.count,
                        n: view.products,
                      })}
                    </span>
                  ) : null}
                </dd>
              </div>
            ))}
          </dl>
        </>
      ) : view.kind === "none" ? (
        <p>{t("productRegistration.ncmFiscal.none", { ncm: view.ncm })}</p>
      ) : view.kind === "no_ncm" ? (
        <p>{t("productRegistration.ncmFiscal.noNcm")}</p>
      ) : view.kind === "error" ? (
        <p className="text-amber-800">
          {t("productRegistration.ncmFiscal.error", { error: view.error })}
        </p>
      ) : null}
    </div>
  );
}

/** Rótulo em volta do campo; nas listas com busca, um bloco (o rótulo não abre a lista). */
function FieldBox({ list, children }: { list: boolean; children: ReactNode }) {
  return list ? (
    <div className="block min-w-0 space-y-1">{children}</div>
  ) : (
    <label className="block min-w-0 space-y-1">{children}</label>
  );
}

export function RegistrationForm({
  requestId,
  values,
  columns,
  extras,
  state,
  items,
  readOnly = false,
  family = null,
  t,
}: {
  requestId: string;
  values: RegistrationValues;
  columns: Record<string, ColumnResolution>;
  extras: FormExtras;
  state: RegistrationState;
  /** Os itens do book a ligar (só antes de o produto existir). */
  items?: ReactNode;
  /** O GP sem a tela Cadastrar produto: os campos só para ver, sem botões. */
  readOnly?: boolean;
  /**
   * Pelo produto pai (dono, 11/12/2026): o quadro dos filhos, quantos são e
   * se todos já têm produto (os botões cadastram ou enviam todos).
   */
  family?: { node: ReactNode; count: number; allHaveProduct: boolean } | null;
  t: Translate;
}) {
  const hasProduct = family
    ? family.allHaveProduct
    : state === "to_send" || state === "done";
  if (readOnly)
    return (
      <fieldset
        disabled
        className={cx(
          "min-w-0 space-y-3",
          // Só leitura (dono, 01/12/2026): os campos acinzentados, sem o
          // vermelho do obrigatório (o GP não preenche).
          "[&_input:not([type=hidden])]:!border-zinc-200 [&_input:not([type=hidden])]:!bg-zinc-100 [&_input:not([type=hidden])]:!text-zinc-600",
          "[&_select]:!border-zinc-200 [&_select]:!bg-zinc-100 [&_select]:!text-zinc-600",
          "[&_textarea]:!border-zinc-200 [&_textarea]:!bg-zinc-100 [&_textarea]:!text-zinc-600",
          "[&_[data-field-label]]:!text-zinc-600 [&_[data-registration-generated]]:!bg-zinc-100",
        )}
        data-registration-form="read-only"
      >
        {REGISTRATION_SECTIONS.map((section) => (
          <SectionCard
            key={section}
            section={section}
            values={values}
            columns={columns}
            extras={extras}
            t={t}
          />
        ))}
        {family?.node}
      </fieldset>
    );
  return (
    <form
      action={registrationAction}
      className="space-y-3"
      id="cadastro"
      data-registration-form
    >
      <input type="hidden" name="id" value={requestId} />
      {family ? <input type="hidden" name="family" value="1" /> : null}
      {items}
      {REGISTRATION_SECTIONS.map((section) => (
        <SectionCard
          key={section}
          section={section}
          values={values}
          columns={columns}
          extras={extras}
          t={t}
        />
      ))}
      {family?.node}
      <RequiredWatcher formId="cadastro" />
      <SaveBar
        start={
          <div className="mr-auto flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="text-xs text-zinc-600" data-registration-legend>
              <span className="text-red-600">*</span>{" "}
              {t("productRegistration.requiredLegend")}
            </span>
            <RegistrationAutosave
              formId="cadastro"
              labels={{
                saving: t("productRegistration.autosave.saving"),
                saved: t("productRegistration.autosave.saved"),
                failed: t("productRegistration.autosave.failed"),
              }}
            />
          </div>
        }
      >
        <SubmitButton
          name="intent"
          value="draft"
          variant="secondary"
          pendingText={t("productRegistration.pending")}
          data-registration-submit="draft"
        >
          {t("productRegistration.saveDraft")}
        </SubmitButton>
        {hasProduct ? (
          <SubmitButton
            name="intent"
            value="send"
            pendingText={t("productRegistration.pending")}
            data-registration-submit="send"
          >
            {family
              ? t("productRegistration.family.send", { n: family.count })
              : t("productRegistration.send")}
          </SubmitButton>
        ) : (
          <SubmitButton
            name="intent"
            value="register"
            disabled={state === "waiting_sample"}
            pendingText={t("productRegistration.pending")}
            data-registration-submit="register"
            data-request-product-create
          >
            {family
              ? t("productRegistration.family.register", { n: family.count })
              : t("productRegistration.register")}
          </SubmitButton>
        )}
      </SaveBar>
    </form>
  );
}
