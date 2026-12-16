import Link from "next/link";
import type { DictionaryKey } from "@/i18n/dictionaries";
import type { Translate } from "@/i18n";
import {
  MULTI_NAME_SEPARATOR,
  VARIANT_FIELDS,
  multiCodes,
  nameKey,
  variantFieldId,
  variationDescription,
  type RegistrationValues,
} from "@/lib/product-registration";
import type { RegistrationVariantRow } from "@/lib/services/product-registration";
import type {
  ListKind,
  RegistrationLookups,
} from "@/lib/services/sankhya-lookups";
import { Badge, Card, Input, linkClass } from "@/components/ui";
import { MultiField } from "./lookup-fields";
import { FreeTextField, freeTextShown } from "./free-text-field";
import type { GroupLabels, MultiCreate } from "./lookup-fields";
import { CellText } from "@/components/cell-text";

/*
 * Produto pai e produtos filhos (dono, 11/12/2026): o formulário de cima é o
 * do pai e vale para todas as variações; aqui, uma linha por variação com a
 * descrição que o filho terá, a cor solicitada e o Pantone dele. O que veio
 * pronto da Seleção (achado na lista do Sankhya) só aparece; o que falta
 * abre os dois campos para escolher.
 */

const LOOKUP: Record<(typeof VARIANT_FIELDS)[number], ListKind> = {
  requestedColor: "color",
  pantone: "pantone",
};

const TONE = {
  waiting_sample: "neutral",
  to_register: "warning",
  to_send: "info",
  done: "success",
} as const;

/**
 * Os dois campos da variação vieram prontos: a cor com o código da lista e
 * o Pantone com o texto (texto aberto, achado ou criado no envio).
 */
const complete = (values: RegistrationValues) =>
  VARIANT_FIELDS.every((id) =>
    id === "pantone"
      ? !!(values[nameKey(id)]?.trim() || multiCodes(values[id]).length)
      : multiCodes(values[id]).length > 0,
  );

function names(values: RegistrationValues, id: string): string {
  return values[nameKey(id)] ?? "";
}

function VariantField({
  row,
  fieldId,
  lists,
  picker,
  colorCreate,
  t,
}: {
  row: RegistrationVariantRow;
  fieldId: (typeof VARIANT_FIELDS)[number];
  lists: RegistrationLookups["lists"];
  picker: GroupLabels["picker"];
  colorCreate: MultiCreate | null;
  t: Translate;
}) {
  const id = variantFieldId(row.request.id, fieldId);
  const label = `${t(`productRegistration.field.${fieldId}` as DictionaryKey)} · ${row.variation}`;
  const choices = lists[LOOKUP[fieldId]]?.options ?? [];
  // Pantone em texto aberto (dono, 11/12/2026).
  if (fieldId === "pantone")
    return (
      <FreeTextField
        fieldId={id}
        shown={freeTextShown(
          row.values[nameKey(fieldId)],
          row.values[fieldId],
          choices,
        )}
        options={choices}
        placeholder={t("productRegistration.freeText.placeholder")}
        ariaLabel={label}
      />
    );
  const typed = names(row.values, fieldId);
  const typedNames = typed.split(MULTI_NAME_SEPARATOR);
  const codes = multiCodes(row.values[fieldId]);
  if (choices.length || codes.length)
    return (
      <MultiField
        fieldId={id}
        options={choices}
        initial={codes.map((code, i) => ({
          code,
          name:
            choices.find((o) => o.code === code)?.name ??
            typedNames[i]?.trim() ??
            code,
        }))}
        pending={codes.length ? null : typed || null}
        labels={{
          picker,
          remove: t("productRegistration.multi.remove"),
          unmatched: t("productRegistration.multi.unmatched"),
        }}
        ariaLabel={label}
        create={fieldId === "requestedColor" ? colorCreate : null}
      />
    );
  // Sem a lista do Sankhya: só o nome, que fica no portal.
  return (
    <Input
      name={`f.${nameKey(id)}`}
      defaultValue={typed}
      maxLength={300}
      aria-label={label}
    />
  );
}

export function VariantFamily({
  rows,
  parentDescription,
  lists,
  picker,
  colorCreate,
  readOnly,
  singleHref,
  showProducts,
  t,
}: {
  rows: RegistrationVariantRow[];
  /** A descrição do pai (o formulário de cima). */
  parentDescription: string | undefined;
  lists: RegistrationLookups["lists"];
  picker: GroupLabels["picker"];
  /** "Incluir na lista de cores do Sankhya" (15/12/2026). */
  colorCreate: MultiCreate | null;
  readOnly: boolean;
  /** "Cadastrar cada variação separada" (`?single=1`). */
  singleHref: string;
  showProducts: boolean;
  t: Translate;
}) {
  const field = (id: string) =>
    t(`productRegistration.field.${id}` as DictionaryKey);
  return (
    <div id="variacoes">
      <Card dense title={t("productRegistration.family.title")}>
        <div data-registration-family={rows.length}>
          <p className="mb-2 text-xs text-zinc-600">
            {t("productRegistration.family.intro", { n: rows.length })}
          </p>
          <div className="overflow-x-auto rounded-lg border border-zinc-200">
            <table className="w-full min-w-0 text-left text-sm">
              <thead className="bg-zinc-50 text-xs font-semibold text-zinc-600">
                <tr>
                  <th className="px-2 py-1.5">
                    <CellText max="">
                      {t("productRegistration.family.col.number")}
                    </CellText>
                  </th>
                  <th className="px-2 py-1.5">
                    <CellText max="">
                      {t("productRegistration.family.col.variation")}
                    </CellText>
                  </th>
                  <th className="px-2 py-1.5">
                    <CellText max="">
                      {t("productRegistration.family.col.description")}
                    </CellText>
                  </th>
                  <th className="min-w-56 px-2 py-1.5">
                    <CellText max="">{field("requestedColor")}</CellText>
                  </th>
                  <th className="min-w-56 px-2 py-1.5">
                    <CellText max="">{field("pantone")}</CellText>
                  </th>
                  <th className="px-2 py-1.5">
                    <CellText max="">
                      {t("productRegistration.family.col.product")}
                    </CellText>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const ready = complete(row.values);
                  const editable = !readOnly && !ready;
                  return (
                    <tr
                      key={row.request.id}
                      className="border-t border-zinc-100 align-top"
                      data-registration-variant={row.variation}
                      data-registration-variant-ready={ready ? "1" : "0"}
                    >
                      <td className="whitespace-nowrap px-2 py-1.5 tabular-nums">
                        <Link
                          href={`/app/product-registration/${row.request.id}?single=1`}
                          className={linkClass}
                        >
                          {row.request.number}
                        </Link>
                      </td>
                      <td className="px-2 py-1.5 font-medium text-zinc-900">
                        {row.variation}
                        {row.selectionPantone ? (
                          <span className="block text-xs font-normal text-zinc-500">
                            Pantone {row.selectionPantone} ·{" "}
                            {t("productRegistration.family.fromSelection")}
                          </span>
                        ) : null}
                      </td>
                      <td className="px-2 py-1.5 text-xs text-zinc-700">
                        <CellText>
                          {variationDescription(
                            parentDescription,
                            row.variation,
                          ) ?? "—"}
                        </CellText>
                      </td>
                      {VARIANT_FIELDS.map((id) => (
                        <td
                          key={id}
                          className="px-2 py-1.5"
                          data-registration-variant-field={id}
                        >
                          {editable ? (
                            <VariantField
                              row={row}
                              fieldId={id}
                              lists={lists}
                              picker={picker}
                              colorCreate={colorCreate}
                              t={t}
                            />
                          ) : (
                            <>
                              <span className="text-zinc-800">
                                {names(row.values, id) || "—"}
                              </span>
                              {/* Pronto da Seleção: vai como está. */}
                              {readOnly ? null : (
                                <>
                                  <input
                                    type="hidden"
                                    name={`f.${variantFieldId(row.request.id, id)}`}
                                    value={row.values[id] ?? ""}
                                  />
                                  <input
                                    type="hidden"
                                    name={`f.${nameKey(variantFieldId(row.request.id, id))}`}
                                    value={names(row.values, id)}
                                  />
                                </>
                              )}
                            </>
                          )}
                        </td>
                      ))}
                      <td className="whitespace-nowrap px-2 py-1.5 text-xs">
                        <span data-registration-variant-state={row.state}>
                          <Badge tone={TONE[row.state]}>
                            {t(`productRegistration.state.${row.state}`)}
                          </Badge>
                        </span>
                        {row.product ? (
                          <span className="mt-0.5 block text-zinc-600">
                            {showProducts ? (
                              <Link
                                href={`/app/products/${row.product.id}`}
                                className={linkClass}
                              >
                                {row.product.sankhyaCode
                                  ? `CODPROD ${row.product.sankhyaCode}`
                                  : row.product.name}
                              </Link>
                            ) : row.product.sankhyaCode ? (
                              `CODPROD ${row.product.sankhyaCode}`
                            ) : (
                              row.product.name
                            )}
                          </span>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {!readOnly && rows.some((r) => !complete(r.values)) ? (
            <p
              className="mt-2 text-xs text-amber-800"
              data-registration-family-hint
            >
              {t("productRegistration.family.fillHint")}
            </p>
          ) : null}
          <p className="mt-2 text-right">
            <Link
              href={singleHref}
              className="text-xs text-zinc-500 underline-offset-2 hover:text-zinc-700 hover:underline"
              data-registration-family-single
            >
              {t("productRegistration.family.single")}
            </Link>
          </p>
        </div>
      </Card>
    </div>
  );
}
