import Link from "next/link";
import type { getT } from "@/i18n/server";
import { PhotoGallery } from "./photo-gallery";
import { galleryProps } from "./photo-gallery-props";
import { productNameText } from "@/i18n";
import type { DictionaryKey } from "@/i18n/dictionaries";
import { errorTextFor } from "@/i18n/error-text";
import { getStore } from "@/lib/db";
import {
  INSPECTION_CURRENCIES,
  INSPECTION_DATA_FIELDS,
  INSPECTION_FIELD_RULES,
  INSPECTION_LEAD_FIELDS,
  INSPECTION_PHOTO_COLUMNS,
  INSPECTION_SLOT_MAX,
  sheetEditable,
  type InspectionField,
} from "@/lib/inspection-sheet";
import type {
  InspectionSheetLine,
  InspectionSheetView,
} from "@/lib/services/inspection-sheet";
import {
  Alert,
  Badge,
  Card,
  Input,
  OpenLink,
  Select,
  Table,
  Td,
  TextLink,
  Textarea,
  Th,
  cx,
  formatDate,
  intlOf,
} from "@/components/ui";
import { ActionError } from "@/components/action-error";
import { ConfirmDeleteButton } from "@/components/confirm-delete-button";
import { FileAutoInput } from "@/components/file-auto-input";
import { PhotoInput } from "@/components/photo-input";
import { SubmitButton } from "@/components/submit-button";
import {
  addInspectionPhotoAction,
  rejectInspectionProductAction,
  removeInspectionPhotoAction,
  reviewInspectionSheetAction,
  saveInspectionSheetAction,
} from "@/app/app/actions/inspection-sheet";

type T = Awaited<ReturnType<typeof getT>>;

const FORM_ID = "inspection-sheet-form";
const PRICE_FIELDS: InspectionField[] = ["currency", "price"];

export const inspectionStatusTone = {
  draft: "neutral",
  submitted: "warning",
  approved: "success",
  rejected: "danger",
} as const;

/*
 * A tabela do relatório de inspeção por produto (docs/INSPECTION_SHEET.md):
 * uma linha por produto do pedido, com as colunas da planilha FOR-CI-0001.
 * É o passo Inspeção: aparece na tela do passo (Wellmix e fornecedor) e na
 * página do relatório. `returnTo` é a tela do passo, para as ações voltarem
 * a ela.
 *
 * Abrir o produto (dono, 19/12/2026; docs/INSPECTION_SHEET.md, seção 9): com
 * `hrefOf`, o nome e o ícone padrão no fim da linha levam à tela só daquele
 * produto (`InspectionProductCard`). Com `phoneList` (a tela do passo), o
 * celular em pé vê a lista dos produtos no lugar da tabela larga; a tabela
 * inteira continua em "Abrir em tela cheia".
 */
export async function InspectionSheetCard({
  t,
  view,
  returnTo = null,
  error = null,
  done = null,
  hrefOf = null,
  phoneList = false,
}: {
  t: T;
  view: InspectionSheetView;
  returnTo?: string | null;
  error?: string | null;
  done?: string | null;
  /** A tela do produto (item do pedido); nulo: a linha não abre. */
  hrefOf?: ((itemId: string) => string) | null;
  /** No celular em pé, a lista dos produtos no lugar da tabela. */
  phoneList?: boolean;
}) {
  const { order, lines, progress, canFill, canReview, showPrice } = view;
  const awaitingConformity = view.awaitingConformity;
  const errorCode = error ?? "";
  const errorText = errorCode
    ? errorTextFor(t, errorCode, [
        "inspectionSheet.error",
        "production.error",
        "orders.error",
      ])
    : null;
  const doneKey = `inspectionSheet.done.${done ?? ""}` as DictionaryKey;

  const senderIds = [
    ...new Set(
      lines.map((l) => l.sheet?.submittedByUserId).filter(Boolean) as string[],
    ),
  ];
  const senders = new Map(
    (senderIds.length
      ? await getStore().list("users", { filter: { id: senderIds } })
      : []
    ).map((u) => [u.id, u.name]),
  );

  const dataFields = INSPECTION_DATA_FIELDS.filter(
    (f) => showPrice || !PRICE_FIELDS.includes(f),
  );
  const editableLines = lines.filter(
    (l) => canFill && sheetEditable(l.row.status),
  );
  const submitted = lines.filter((l) => l.row.status === "submitted");
  const number = (value: number) =>
    value.toLocaleString(intlOf(t), { maximumFractionDigits: 4 });
  const back = returnTo ? (
    <input type="hidden" name="returnTo" value={returnTo} />
  ) : null;
  // A lista do celular só existe com a tela do produto para abrir.
  const phoneOnly = phoneList && !!hrefOf && lines.length > 0;

  return (
    <div id="inspection-sheet" className="scroll-mt-24 space-y-3">
      <ActionError t={t} code={errorCode} text={errorText} fields={null} />
      {t(doneKey) !== doneKey ? (
        <Alert tone="success">{t(doneKey)}</Alert>
      ) : null}
      {view.doneOutside ? (
        <Alert tone="info">
          <span data-inspection-sheet-outside>
            {t("inspectionSheet.doneOutside")}
          </span>
        </Alert>
      ) : null}
      {progress.approvedAll ? (
        <Alert tone="success">
          <span data-inspection-sheet-concluded>
            {t("inspectionSheet.review.concluded")}
          </span>
        </Alert>
      ) : null}

      <Card
        title={t("inspectionSheet.open")}
        actions={
          <span className="flex flex-wrap items-center gap-3">
            <span
              className="text-xs text-zinc-500"
              data-inspection-sheet-progress
            >
              {t("inspectionSheet.orderProgress", {
                approved: String(progress.approved),
                total: String(progress.total),
                submitted: String(progress.submitted),
              })}
            </span>
            {returnTo ? (
              <TextLink
                href={`/app/orders/${order.id}/inspection-sheet`}
                data-inspection-sheet-full
              >
                {t("inspectionSheet.fullScreen")}
              </TextLink>
            ) : null}
          </span>
        }
      >
        <p
          className={cx(
            "mb-3 max-w-4xl text-xs leading-relaxed text-zinc-500",
            phoneOnly && "hidden sm:block",
          )}
        >
          {t("inspectionSheet.legend")}
        </p>
        {phoneOnly && hrefOf ? (
          <ProductPhoneList t={t} lines={lines} hrefOf={hrefOf} />
        ) : null}
        {lines.length === 0 ? (
          <p className="text-sm text-zinc-500">
            {t("inspectionSheet.noProducts")}
          </p>
        ) : (
          <Table
            tools={false}
            className={cx(
              "max-h-[75vh] overflow-y-auto",
              phoneOnly && "hidden sm:block",
            )}
          >
            <thead className="sticky top-0 z-20">
              <tr>
                {/* Foto primeiro e uma informação por coluna (dono,
                    05/12/2026). */}
                <Th className="sticky left-0 z-10 w-14 bg-zinc-50">
                  {t("stepProducts.col.photo")}
                </Th>
                <Th className="sticky left-14 z-10 min-w-48 bg-zinc-50">
                  {t("inspectionSheet.col.product")}
                </Th>
                <Th className="bg-zinc-50">{t("stepItems.col.status")}</Th>
                <Th className="min-w-48 bg-zinc-50">
                  {t("stepItems.col.note")}
                </Th>
                <Th className="bg-zinc-50">{t("stepItems.col.sentBy")}</Th>
                <Th className="bg-zinc-50">{t("stepItems.col.sentAt")}</Th>
                {INSPECTION_LEAD_FIELDS.map((f) => (
                  <Th key={f} className="min-w-28 bg-zinc-50 normal-case">
                    {t(`inspectionSheet.field.${f}` as DictionaryKey)}
                  </Th>
                ))}
                {INSPECTION_PHOTO_COLUMNS.map((c) => (
                  <Th key={c.key} className="bg-zinc-50 normal-case">
                    {t(`inspectionSheet.photo.${c.key}` as DictionaryKey)}
                  </Th>
                ))}
                {dataFields.map((f) => (
                  <Th key={f} className="min-w-28 bg-zinc-50 normal-case">
                    {t(`inspectionSheet.field.${f}` as DictionaryKey)}
                  </Th>
                ))}
                {canReview ? (
                  <Th className="min-w-56 bg-zinc-50">
                    {t("inspectionSheet.col.review")}
                  </Th>
                ) : null}
                {/* Abrir o produto: a coluna padrão das tabelas, no fim. Fica
                    presa à direita: a tabela é larga, e o ícone não pode
                    depender de rolar até o fim. */}
                {hrefOf ? (
                  <Th className="sticky right-0 bg-zinc-50">
                    <span className="sr-only">{t("stepProducts.open")}</span>
                  </Th>
                ) : null}
              </tr>
            </thead>
            <tbody>
              {lines.map((line, index) => {
                const editable = canFill && sheetEditable(line.row.status);
                return (
                  <tr
                    key={line.item.id}
                    id={`item-${line.item.id}`}
                    data-inspection-sheet-row={line.item.id}
                    data-inspection-sheet-status={line.row.status}
                    className="scroll-mt-24"
                  >
                    <Td className="sticky left-0 z-10 w-14 bg-white">
                      <PhotoGallery
                        name={productNameText(t, line.item.name)}
                        className="h-10 w-10"
                        {...galleryProps(
                          t,
                          line.photoId
                            ? [{ documentId: line.photoId, kind: null }]
                            : [],
                        )}
                      />
                    </Td>
                    <Td className="sticky left-14 z-10 bg-white">
                      {hrefOf ? (
                        <Link
                          href={hrefOf(line.item.id)}
                          className="font-medium text-zinc-900 hover:text-brand-700 hover:underline"
                          data-inspection-sheet-name
                        >
                          {index + 1}. {productNameText(t, line.item.name)}
                        </Link>
                      ) : (
                        <p className="font-medium text-zinc-900">
                          {index + 1}. {productNameText(t, line.item.name)}
                        </p>
                      )}
                    </Td>
                    <Td className="whitespace-nowrap">
                      <Badge tone={inspectionStatusTone[line.row.status]}>
                        {t(
                          `inspectionSheet.status.${line.row.status}` as DictionaryKey,
                        )}
                      </Badge>
                    </Td>
                    <Td className="min-w-48">
                      {line.row.status === "rejected" &&
                      line.sheet?.reviewNote ? (
                        <p
                          className="mt-1 text-xs text-red-700"
                          data-inspection-sheet-note
                        >
                          {t("inspectionSheet.review.returned", {
                            note: line.sheet.reviewNote,
                          })}
                        </p>
                      ) : null}
                      {line.inspection?.result === "rejected" ? (
                        <p
                          className="mt-1 text-xs font-medium text-red-700"
                          data-inspection-sheet-quality="rejected"
                        >
                          {t("inspectionSheet.quality.rejected", {
                            n: String(line.inspection.round),
                          })}
                          {line.inspection.supplierAction ? (
                            <span className="mt-0.5 block font-normal text-zinc-600">
                              {t("inspectionSheet.quality.fixed", {
                                text: line.inspection.supplierAction,
                              })}
                            </span>
                          ) : null}
                        </p>
                      ) : null}
                      {line.needsFix && editable ? (
                        <Textarea
                          dense
                          form={FORM_ID}
                          name={`fix_${line.item.id}`}
                          maxLength={1000}
                          aria-label={t("inspectionSheet.quality.fixLabel")}
                          placeholder={t("inspectionSheet.quality.fixLabel")}
                          className="mt-1 w-44 border-amber-400 bg-amber-50"
                          data-inspection-sheet-fix
                        />
                      ) : null}
                      {line.row.status !== "rejected" &&
                      line.inspection?.result !== "rejected" &&
                      !(line.needsFix && editable)
                        ? "—"
                        : null}
                    </Td>
                    {(() => {
                      const sent =
                        line.sheet?.submittedAt && line.row.status !== "draft";
                      return (
                        <>
                          <Td className="whitespace-nowrap">
                            {sent
                              ? (senders.get(
                                  line.sheet?.submittedByUserId ?? "",
                                ) ?? "—")
                              : "—"}
                          </Td>
                          <Td className="whitespace-nowrap">
                            {sent
                              ? formatDate(line.sheet?.submittedAt ?? null, t)
                              : "—"}
                          </Td>
                        </>
                      );
                    })()}
                    {INSPECTION_LEAD_FIELDS.map((f) => (
                      <ValueCell
                        key={f}
                        t={t}
                        line={line}
                        field={f}
                        editable={editable}
                        number={number}
                      />
                    ))}
                    {INSPECTION_PHOTO_COLUMNS.map((column) => (
                      <Td key={column.key} data-inspection-photo-column>
                        <div className="flex w-max gap-2">
                          {column.slots.map((slot) => (
                            <PhotoSlot
                              key={slot.key}
                              t={t}
                              orderId={order.id}
                              returnTo={returnTo}
                              line={line}
                              slot={slot.key}
                              file={!!slot.file}
                              required={
                                slot.required === true ||
                                (slot.required === "assortment" &&
                                  line.row.assortment)
                              }
                              editable={editable}
                            />
                          ))}
                        </div>
                      </Td>
                    ))}
                    {dataFields.map((f) => (
                      <ValueCell
                        key={f}
                        t={t}
                        line={line}
                        field={f}
                        editable={editable}
                        number={number}
                      />
                    ))}
                    {canReview ? (
                      <Td>
                        <ReviewCell
                          t={t}
                          orderId={order.id}
                          returnTo={returnTo}
                          line={line}
                          awaitingConformity={awaitingConformity}
                          gated={view.gated}
                        />
                      </Td>
                    ) : null}
                    {hrefOf ? (
                      <Td className="sticky right-0 z-10 border-l border-zinc-100 bg-white text-right">
                        <OpenLink
                          href={hrefOf(line.item.id)}
                          label={t("stepProducts.open")}
                          data-inspection-sheet-open
                        />
                      </Td>
                    ) : null}
                  </tr>
                );
              })}
            </tbody>
          </Table>
        )}

        {/* Os campos da tabela pertencem a este formulário (atributo `form`):
            as células de foto têm formulários próprios e não podem ficar
            dentro de outro. */}
        {editableLines.length ? (
          <form
            id={FORM_ID}
            action={saveInspectionSheetAction}
            className={cx(
              "mt-4 flex-col gap-2 sm:flex-row sm:items-center",
              // No celular em pé a tabela dá lugar à lista: os dados se
              // gravam na tela de cada produto.
              phoneOnly ? "hidden sm:flex" : "flex",
            )}
            data-inspection-sheet-form
          >
            <input type="hidden" name="orderId" value={order.id} />
            {back}
            {editableLines.map((l) => (
              <input
                key={l.item.id}
                type="hidden"
                name="itemId"
                value={l.item.id}
              />
            ))}
            <SubmitButton
              variant="secondary"
              name="intent"
              value="save"
              pendingText={t("requirement.sending")}
            >
              {t("inspectionSheet.save")}
            </SubmitButton>
            <SubmitButton
              name="intent"
              value="submit"
              pendingText={t("requirement.sending")}
              data-inspection-sheet-submit
            >
              {t("inspectionSheet.submit")}
            </SubmitButton>
            <p className="text-xs text-zinc-500 sm:max-w-xl">
              {t("inspectionSheet.submitHint")}
            </p>
          </form>
        ) : null}
        {canReview && submitted.length > 1 && !awaitingConformity ? (
          <form action={reviewInspectionSheetAction} className="mt-4">
            <input type="hidden" name="orderId" value={order.id} />
            {back}
            <input type="hidden" name="decision" value="approved" />
            {submitted.map((l) => (
              <input
                key={l.item.id}
                type="hidden"
                name="itemId"
                value={l.item.id}
              />
            ))}
            <SubmitButton
              pendingText={t("requirement.sending")}
              data-inspection-sheet-approve-all
            >
              {t("inspectionSheet.review.approveAll", {
                n: String(submitted.length),
              })}
            </SubmitButton>
          </form>
        ) : null}
      </Card>
    </div>
  );
}

/**
 * Celular em pé: os produtos do pedido numa lista, no lugar da tabela larga.
 * O toque na linha abre a tela do produto, onde as fotos e os dados ficam um
 * embaixo do outro.
 */
function ProductPhoneList({
  t,
  lines,
  hrefOf,
}: {
  t: T;
  lines: InspectionSheetLine[];
  hrefOf: (itemId: string) => string;
}) {
  return (
    <div className="sm:hidden" data-inspection-phone-list>
      <p className="mb-2 text-xs leading-relaxed text-zinc-500">
        {t("inspectionSheet.phone.hint")}
      </p>
      <ul className="-mx-1 divide-y divide-zinc-200/80">
        {lines.map((line, index) => {
          const name = productNameText(t, line.item.name);
          const missing =
            line.row.missingSlots.length + line.row.missingFields.length;
          return (
            <li key={line.item.id}>
              <Link
                href={hrefOf(line.item.id)}
                className="flex min-h-14 items-center gap-3 rounded-lg px-1 py-2 active:bg-brand-50"
                data-inspection-phone-row={line.item.id}
              >
                {line.photoId ? (
                  /* eslint-disable-next-line @next/next/no-img-element -- arquivo protegido em /api/files */
                  <img
                    src={`/api/files/${line.photoId}`}
                    alt=""
                    loading="lazy"
                    className="h-11 w-11 shrink-0 rounded-md border border-zinc-200 bg-zinc-50 object-cover"
                  />
                ) : (
                  <span
                    aria-hidden
                    className="h-11 w-11 shrink-0 rounded-md border border-zinc-200 bg-zinc-50"
                  />
                )}
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium leading-snug text-zinc-900">
                    {index + 1}. {name}
                  </span>
                  <span className="mt-1 flex flex-wrap items-center gap-1.5">
                    <Badge tone={inspectionStatusTone[line.row.status]}>
                      {t(
                        `inspectionSheet.status.${line.row.status}` as DictionaryKey,
                      )}
                    </Badge>
                    {sheetEditable(line.row.status) && missing ? (
                      <span className="text-xs text-amber-700">
                        {t("inspectionSheet.product.missingCount", {
                          n: String(missing),
                        })}
                      </span>
                    ) : null}
                  </span>
                </span>
                <span aria-hidden className="shrink-0 text-lg text-zinc-400">
                  ›
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Uma coluna de dado: o que o portal tem, ou o campo do fornecedor. */
function ValueCell({
  t,
  line,
  field,
  editable,
  number,
}: {
  t: T;
  line: InspectionSheetLine;
  field: InspectionField;
  editable: boolean;
  number: (value: number) => string;
}) {
  const cell = line.row.cells[field];
  const rule = INSPECTION_FIELD_RULES[field];
  const label = t(`inspectionSheet.field.${field}` as DictionaryKey);
  const missing =
    cell.fillable && !rule.optional && cell.value === null && editable;
  const shown =
    cell.value === null
      ? "—"
      : typeof cell.value === "number"
        ? number(cell.value)
        : cell.value;
  if (!(cell.fillable && editable)) {
    const contest = cell.contestable && editable;
    return (
      <Td
        className={cx(
          "whitespace-nowrap",
          rule.kind !== "text" && rule.kind !== "currency" && "text-right",
          cell.from === "calc" && "text-zinc-500",
        )}
        data-inspection-field={field}
        data-inspection-divergent={cell.measured !== null ? "yes" : undefined}
      >
        <span
          title={
            cell.from === "supplier"
              ? t("inspectionSheet.fromSupplier")
              : undefined
          }
          className={cx(cell.from === "supplier" && "text-brand-700")}
        >
          {shown}
        </span>
        {contest ? (
          <Input
            dense
            form={FORM_ID}
            name={`m_${field}_${line.item.id}`}
            aria-label={`${label}: ${t("inspectionSheet.measured.label")}`}
            title={t("inspectionSheet.measured.label")}
            inputMode={
              rule.kind === "text"
                ? "text"
                : rule.kind === "decimal"
                  ? "decimal"
                  : "numeric"
            }
            maxLength={rule.kind === "text" ? 60 : 20}
            defaultValue={cell.measured === null ? "" : String(cell.measured)}
            placeholder={t("inspectionSheet.measured.placeholder")}
            className={cx(
              "mt-1 block w-24 text-xs",
              rule.kind !== "text" && "ml-auto text-right",
            )}
          />
        ) : cell.measured !== null ? (
          <span className="mt-0.5 block text-xs font-medium text-red-700">
            {t("inspectionSheet.measured.shown", {
              value:
                typeof cell.measured === "number"
                  ? number(cell.measured)
                  : cell.measured,
            })}
          </span>
        ) : null}
      </Td>
    );
  }
  const name = `${field}_${line.item.id}`;
  const className = cx(
    "w-28",
    rule.kind !== "text" && "text-right",
    missing && "border-amber-400 bg-amber-50",
  );
  return (
    <Td data-inspection-field={field} data-missing={missing || undefined}>
      {rule.kind === "currency" ? (
        <Select
          dense
          form={FORM_ID}
          name={name}
          aria-label={label}
          defaultValue={String(cell.value ?? "")}
          className={className}
        >
          <option value="">—</option>
          {INSPECTION_CURRENCIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </Select>
      ) : (
        <Input
          dense
          form={FORM_ID}
          name={name}
          aria-label={label}
          inputMode={
            rule.kind === "text"
              ? "text"
              : rule.kind === "decimal"
                ? "decimal"
                : "numeric"
          }
          maxLength={rule.kind === "text" ? 60 : 20}
          defaultValue={cell.value === null ? "" : String(cell.value)}
          placeholder={
            rule.optional
              ? t("inspectionSheet.photo.optional")
              : t("inspectionSheet.value.missing")
          }
          className={className}
        />
      )}
    </Td>
  );
}

/** Um grupo de fotos de uma coluna: miniaturas, tirar e acrescentar. */
function PhotoSlot({
  t,
  orderId,
  returnTo,
  line,
  slot,
  file,
  required,
  editable,
}: {
  t: T;
  orderId: string;
  returnTo: string | null;
  line: InspectionSheetLine;
  slot: string;
  file: boolean;
  required: boolean;
  editable: boolean;
}) {
  const docs = line.photos[slot] ?? [];
  const label = t(`inspectionSheet.slot.${slot}` as DictionaryKey);
  const missing = required && docs.length === 0;
  const hidden = (
    <>
      <input type="hidden" name="orderId" value={orderId} />
      <input type="hidden" name="itemId" value={line.item.id} />
      <input type="hidden" name="slot" value={slot} />
      {returnTo ? (
        <input type="hidden" name="returnTo" value={returnTo} />
      ) : null}
    </>
  );
  return (
    <div
      data-inspection-slot={slot}
      data-missing={missing || undefined}
      className={cx(
        "w-36 shrink-0 rounded-lg border px-2 py-1.5",
        missing && editable
          ? "border-amber-300 bg-amber-50"
          : "border-zinc-200 bg-white",
      )}
    >
      <p className="text-[11px] font-medium text-zinc-600">
        {label}
        {missing ? (
          <span className="ml-1 text-amber-700">
            ({t("inspectionSheet.photo.missing")})
          </span>
        ) : !required && docs.length === 0 ? (
          <span className="ml-1 text-zinc-400">
            ({t("inspectionSheet.photo.optional")})
          </span>
        ) : null}
      </p>
      <div className="mt-1 flex flex-wrap items-center gap-1.5">
        {docs.map((d) => (
          <span key={d.id} className="relative" data-inspection-photo={d.id}>
            <a
              href={`/api/files/${d.id}`}
              target="_blank"
              title={d.name}
              className="block"
            >
              {d.mime.startsWith("image/") &&
              d.mime !== "image/vnd.adobe.photoshop" ? (
                /* eslint-disable-next-line @next/next/no-img-element -- arquivo protegido em /api/files */
                <img
                  src={`/api/files/${d.id}`}
                  alt={label}
                  loading="lazy"
                  className="h-14 w-14 rounded-md border border-zinc-200 bg-zinc-50 object-cover"
                />
              ) : (
                <span className="flex h-14 w-14 items-center justify-center rounded-md border border-zinc-200 bg-zinc-50 px-1 text-center text-[10px] break-all text-zinc-600">
                  {d.name.slice(-12)}
                </span>
              )}
            </a>
            {editable ? (
              <form
                action={removeInspectionPhotoAction}
                className="absolute -top-1.5 -right-1.5"
              >
                {hidden}
                <input type="hidden" name="documentId" value={d.id} />
                <ConfirmDeleteButton
                  label={t("inspectionSheet.photo.remove")}
                  confirmText={t("inspectionSheet.photo.removeConfirm")}
                  className="h-5! w-5! bg-white"
                />
              </form>
            ) : null}
          </span>
        ))}
        {editable && docs.length < INSPECTION_SLOT_MAX ? (
          <form action={addInspectionPhotoAction} data-inspection-add={slot}>
            {hidden}
            {file ? (
              <FileAutoInput
                name="photo"
                accept=".png,.psd,image/png,image/vnd.adobe.photoshop"
                label={t("inspectionSheet.photo.addFile")}
                pendingLabel={t("requirement.sending")}
                uploadingLabel={t("requirement.file.uploading")}
                tooBigLabel={t("requirement.file.tooBig")}
                serverOnlyLabel={t("requirement.file.serverOnly")}
                failedLabel={t("requirement.file.failed")}
              />
            ) : (
              <PhotoInput
                name="photo"
                multiple
                capture={false}
                autoSubmit
                compact
                plus
                direct
                label={`${t("inspectionSheet.photo.add")}: ${label}`}
                pendingLabel={t("requirement.sending")}
                uploadingLabel={t("photo.uploading")}
                failedLabel={t("photo.failed")}
              />
            )}
          </form>
        ) : null}
      </div>
    </div>
  );
}

/**
 * Wellmix: valida a linha enviada (e aprova o SKU) ou devolve com o que
 * corrigir. `wide`: na tela do produto, os campos ocupam a largura do quadro
 * e a ação volta para o produto (`focusItem`).
 */
export function ReviewCell({
  t,
  orderId,
  returnTo,
  line,
  awaitingConformity,
  gated,
  wide = false,
}: {
  t: T;
  orderId: string;
  returnTo: string | null;
  line: InspectionSheetLine;
  awaitingConformity: boolean;
  gated: boolean;
  wide?: boolean;
}) {
  if (line.row.status !== "submitted")
    return (
      <span className="text-xs text-zinc-500">
        {line.row.status === "approved"
          ? t("inspectionSheet.status.approved")
          : t("inspectionSheet.review.waiting")}
      </span>
    );
  const hidden = (
    <>
      <input type="hidden" name="orderId" value={orderId} />
      <input type="hidden" name="itemId" value={line.item.id} />
      {wide ? (
        <input type="hidden" name="focusItem" value={line.item.id} />
      ) : null}
      {returnTo ? (
        <input type="hidden" name="returnTo" value={returnTo} />
      ) : null}
    </>
  );
  const divergent = line.row.divergent.length;
  const noteClass = wide ? "w-full sm:max-w-xl" : "w-52";
  const hintClass = cx(
    "text-[11px] text-zinc-500",
    wide ? "max-w-xl" : "max-w-52",
  );
  return (
    <div className="space-y-2">
      {awaitingConformity ? (
        <p className="text-xs text-amber-700" data-inspection-sheet-conformity>
          {t("inspectionSheet.review.awaitingConformity")}
        </p>
      ) : (
        <form action={reviewInspectionSheetAction} className="space-y-1">
          {hidden}
          <input type="hidden" name="decision" value="approved" />
          {divergent && line.product ? (
            <label className="flex items-start gap-1.5 text-xs text-zinc-700">
              <input
                type="checkbox"
                name="useMeasured"
                value="yes"
                className="mt-0.5"
                data-inspection-sheet-use-measured
              />
              <span>
                {t("inspectionSheet.review.useMeasured", {
                  n: String(divergent),
                })}
              </span>
            </label>
          ) : null}
          <SubmitButton
            pendingText={t("requirement.sending")}
            data-inspection-sheet-approve
          >
            {t("inspectionSheet.review.approve")}
          </SubmitButton>
          {gated ? (
            <p className={hintClass}>
              {t("inspectionSheet.review.approveHint")}
            </p>
          ) : null}
        </form>
      )}
      <details>
        <summary className="cursor-pointer text-xs font-medium text-red-700">
          {t("inspectionSheet.review.return")}
        </summary>
        <form action={reviewInspectionSheetAction} className="mt-1 space-y-1">
          {hidden}
          <input type="hidden" name="decision" value="rejected" />
          <Textarea
            dense
            name="note"
            required
            maxLength={1000}
            aria-label={t("inspectionSheet.review.note")}
            placeholder={t("inspectionSheet.review.note")}
            className={noteClass}
          />
          <SubmitButton
            variant="secondary"
            pendingText={t("requirement.sending")}
            data-inspection-sheet-return
          >
            {t("inspectionSheet.review.returnSubmit")}
          </SubmitButton>
        </form>
      </details>
      {/* Qualidade: reprova o produto (conta tentativa; docs/PRODUCTION.md). */}
      <details>
        <summary className="cursor-pointer text-xs font-medium text-red-700">
          {t("inspectionSheet.review.rejectProduct")}
        </summary>
        <form action={rejectInspectionProductAction} className="mt-1 space-y-1">
          {hidden}
          <p className={hintClass}>
            {t("inspectionSheet.review.rejectProductHint")}
          </p>
          <Textarea
            dense
            name="note"
            required
            maxLength={1000}
            aria-label={t("inspectionSheet.review.rejectProductNote")}
            placeholder={t("inspectionSheet.review.rejectProductNote")}
            className={noteClass}
          />
          <SubmitButton
            variant="danger"
            pendingText={t("requirement.sending")}
            data-inspection-sheet-reject-product
          >
            {t("inspectionSheet.review.rejectProductSubmit")}
          </SubmitButton>
        </form>
      </details>
    </div>
  );
}
