import Link from "next/link";
import type { DictionaryKey } from "@/i18n/dictionaries";
import type { Translate } from "@/i18n";
import {
  CHILD_FIELDS,
  MULTI_NAME_SEPARATOR,
  VARIANT_FIELDS,
  multiCodes,
  nameKey,
  variantFieldId,
  variationDescription,
  type ChildField,
  type RegistrationValues,
} from "@/lib/product-registration";
import type { RegistrationVariantRow } from "@/lib/services/product-registration";
import type {
  ListKind,
  RegistrationLookups,
} from "@/lib/services/sankhya-lookups";
import {
  Badge,
  Card,
  Input,
  linkClass,
  Table,
  Td,
  Textarea,
  Th,
} from "@/components/ui";
import { ChildDescription } from "./child-description";
import { MultiField } from "./lookup-fields";
import { FreeTextField, freeTextShown } from "./free-text-field";
import type { GroupLabels, MultiCreate } from "./lookup-fields";

/*
 * Produto pai e produtos filhos (dono, 11/12/2026): o formulário de cima é o
 * do pai e vale para todas as variações; aqui, uma linha por variação com o
 * modelo (o Sortimento modelo do Sankhya), a descrição e a descrição B2C do
 * filho, abertas para editar (dono, 30/12/2026), a cor solicitada e o Pantone
 * dele. O que veio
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
          <Table dense>
            <thead>
              <tr>
                <Th>{t("productRegistration.family.col.number")}</Th>
                <Th>{t("productRegistration.family.col.variation")}</Th>
                <Th title={t("productRegistration.family.modelHint")}>
                  {t("productRegistration.family.col.model")}
                </Th>
                <Th className="min-w-56">
                  {t("productRegistration.family.col.description")}
                </Th>
                <Th className="min-w-56">{field("descrSale")}</Th>
                <Th className="min-w-56">{field("requestedColor")}</Th>
                <Th className="min-w-56">{field("pantone")}</Th>
                <Th>{t("productRegistration.family.col.product")}</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const ready = complete(row.values);
                const editable = !readOnly && !ready;
                const own = (id: ChildField) =>
                  `f.${variantFieldId(row.request.id, id)}`;
                return (
                  <tr
                    key={row.request.id}
                    className="align-top"
                    data-registration-variant={row.variation}
                    data-registration-variant-ready={ready ? "1" : "0"}
                  >
                    <Td className="whitespace-nowrap tabular-nums">
                      <Link
                        href={`/app/product-registration/${row.request.id}?single=1`}
                        className={linkClass}
                      >
                        {row.request.number}
                      </Link>
                    </Td>
                    <Td className="font-medium">
                      {row.variation}
                      {row.selectionPantone ? (
                        <span className="block text-xs font-normal text-zinc-500">
                          Pantone {row.selectionPantone} ·{" "}
                          {t("productRegistration.family.fromSelection")}
                        </span>
                      ) : null}
                    </Td>
                    <Td data-registration-variant-model>
                      {readOnly ? (
                        t(
                          row.values.childModel === "S"
                            ? "productRegistration.yes"
                            : "productRegistration.no",
                        )
                      ) : (
                        <>
                          {/* Desmarcada, vai N; marcada, o S vale por cima. */}
                          <input
                            type="hidden"
                            name={own("childModel")}
                            value="N"
                          />
                          <label className="flex min-h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap">
                            <input
                              type="checkbox"
                              name={own("childModel")}
                              value="S"
                              defaultChecked={row.values.childModel === "S"}
                              className="size-4 accent-brand-600"
                              aria-label={`${t("productRegistration.family.col.model")} · ${row.variation}`}
                            />
                            {t("productRegistration.yes")}
                          </label>
                        </>
                      )}
                    </Td>
                    <Td data-registration-variant-description>
                      {readOnly ? (
                        (row.values.childDescr ??
                        variationDescription(
                          parentDescription,
                          row.variation,
                        ) ??
                        "—")
                      ) : (
                        <ChildDescription
                          name={own("childDescr")}
                          parent={parentDescription ?? ""}
                          variation={row.variation}
                          saved={row.values.childDescr ?? ""}
                          labels={{
                            field: `${t("productRegistration.family.col.description")} · ${row.variation}`,
                            reset: t(
                              "productRegistration.family.autoDescription",
                            ),
                          }}
                        />
                      )}
                    </Td>
                    <Td data-registration-variant-b2c>
                      {readOnly ? (
                        <span className="whitespace-pre-line">
                          {row.values.childDescrSale ||
                            t("productRegistration.family.b2cParent")}
                        </span>
                      ) : (
                        <Textarea
                          dense
                          rows={2}
                          name={own("childDescrSale")}
                          defaultValue={row.values.childDescrSale ?? ""}
                          maxLength={CHILD_FIELDS.childDescrSale.max}
                          placeholder={t(
                            "productRegistration.family.b2cParent",
                          )}
                          aria-label={`${field("descrSale")} · ${row.variation}`}
                        />
                      )}
                    </Td>
                    {VARIANT_FIELDS.map((id) => (
                      <Td
                        key={id}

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
                      </Td>
                    ))}
                    <Td className="whitespace-nowrap">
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
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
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
