import type { ReactNode } from "react";
import type { getT } from "@/i18n/server";
import { productNameText } from "@/i18n";
import type { DictionaryKey } from "@/i18n/dictionaries";
import { errorTextFor, errorTextsFor } from "@/i18n/error-text";
import {
  INNER_SIZE_FIELDS,
  INSPECTION_CURRENCIES,
  INSPECTION_FIELDS,
  INSPECTION_FIELD_RULES,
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
  LinkButton,
  Select,
  TextLink,
  Textarea,
  cx,
  intlOf,
} from "@/components/ui";
import { ActionError } from "@/components/action-error";
import { ActionForm } from "@/components/action-form";
import { ConfirmDeleteButton } from "@/components/confirm-delete-button";
import { FileAutoInput } from "@/components/file-auto-input";
import { PhotoGallery } from "@/components/photo-gallery";
import { galleryProps } from "@/components/photo-gallery-props";
import { PhotoInput } from "@/components/photo-input";
import { SubmitButton } from "@/components/submit-button";
import {
  ReviewCell,
  inspectionStatusTone,
} from "@/components/inspection-sheet-card";
import {
  addInspectionPhotoAction,
  removeInspectionPhotoAction,
  saveInspectionSheetStateAction,
} from "@/app/app/actions/inspection-sheet";

type T = Awaited<ReturnType<typeof getT>>;

const PRICE_FIELDS: InspectionField[] = ["currency", "price"];

/*
 * O produto no passo Inspeção (dono, 19/12/2026; docs/INSPECTION_SHEET.md,
 * seção 9): a linha do relatório de um produto numa tela só dela, aberta
 * pelo ícone padrão da tabela. Feita para o celular na fábrica: cada grupo
 * de foto e cada dado fica um embaixo do outro (a pessoa tira a foto, ela
 * grava na hora, e a próxima está logo abaixo); em tela larga, lado a lado
 * pela largura do quadro. As mesmas regras, ações e campos da tabela: nada
 * muda no que se grava.
 */
export function InspectionProductCard({
  t,
  view,
  line,
  hrefOf,
  allHref,
  returnTo = null,
  error = null,
  done = null,
}: {
  t: T;
  view: InspectionSheetView;
  line: InspectionSheetLine;
  /** A tela de outro produto do pedido (anterior e próximo). */
  hrefOf: (itemId: string) => string;
  /** Todos os produtos do pedido (a tabela). */
  allHref: string;
  /** A tela do passo com este produto aberto; nulo: a página do relatório. */
  returnTo?: string | null;
  error?: string | null;
  done?: string | null;
}) {
  const { order, lines, canFill, canReview, showPrice } = view;
  const index = lines.findIndex((l) => l.item.id === line.item.id);
  const prev = index > 0 ? lines[index - 1] : null;
  const next = index >= 0 && index < lines.length - 1 ? lines[index + 1] : null;
  const editable = canFill && sheetEditable(line.row.status);
  const name = productNameText(t, line.item.name);
  const errorCode = error ?? "";
  const errorText = errorCode
    ? errorTextFor(t, errorCode, [
        "inspectionSheet.error",
        "production.error",
        "orders.error",
      ])
    : null;
  const doneKey = `inspectionSheet.done.${done ?? ""}` as DictionaryKey;
  const number = (value: number) =>
    value.toLocaleString(intlOf(t), { maximumFractionDigits: 4 });

  const fields = INSPECTION_FIELDS.filter(
    (f) => showPrice || !PRICE_FIELDS.includes(f),
  );
  // Primeiro o que falta informar; o que o portal já tem vem depois.
  const toFill = editable
    ? fields.filter((f) => line.row.cells[f].fillable)
    : [];
  const known = fields.filter((f) => !toFill.includes(f));
  const slots = INSPECTION_PHOTO_COLUMNS.flatMap((column) =>
    column.slots.map((slot) => ({ column: column.key, slot })),
  );
  const missingPhotos = line.row.missingSlots.length;
  const missingFields = line.row.missingFields.filter((f) =>
    fields.includes(f),
  ).length;

  const hidden = (
    <>
      <input type="hidden" name="orderId" value={order.id} />
      <input type="hidden" name="itemId" value={line.item.id} />
      <input type="hidden" name="focusItem" value={line.item.id} />
      {returnTo ? (
        <input type="hidden" name="returnTo" value={returnTo} />
      ) : null}
    </>
  );
  const position = (
    <span className="text-xs font-medium tabular-nums text-zinc-500">
      {t("inspectionSheet.product.position", {
        n: String(index + 1),
        total: String(lines.length),
      })}
    </span>
  );
  // Sem nada a gravar, o anterior e o próximo são links; com campos abertos,
  // são botões do formulário (gravam antes de mudar de produto).
  const navLinks = (
    <nav
      className="grid grid-cols-[1fr_auto_1fr] items-center gap-2"
      data-inspection-product-nav="links"
    >
      <span>
        {prev ? (
          <LinkButton
            href={hrefOf(prev.item.id)}
            className="min-h-11 w-full sm:w-auto"
            data-inspection-product-prev
          >
            {t("inspectionSheet.product.prev")}
          </LinkButton>
        ) : null}
      </span>
      {position}
      <span className="text-right">
        {next ? (
          <LinkButton
            href={hrefOf(next.item.id)}
            variant="primary"
            className="min-h-11 w-full sm:w-auto"
            data-inspection-product-next
          >
            {t("inspectionSheet.product.next")}
          </LinkButton>
        ) : (
          <LinkButton
            href={allHref}
            className="min-h-11 w-full sm:w-auto"
            data-inspection-product-all
          >
            {t("inspectionSheet.product.all")}
          </LinkButton>
        )}
      </span>
    </nav>
  );

  const fieldGrid = (list: InspectionField[]) => (
    <div className="grid gap-2.5 @xl:grid-cols-2 @4xl:grid-cols-3">
      {list.map((f) => (
        <ProductField
          key={f}
          t={t}
          line={line}
          field={f}
          editable={editable}
          number={number}
        />
      ))}
    </div>
  );

  return (
    <div
      id="inspection-sheet"
      className="@container scroll-mt-24 space-y-3"
      data-inspection-product={line.item.id}
      data-inspection-sheet-status={line.row.status}
    >
      <ActionError t={t} code={errorCode} text={errorText} fields={null} />
      {t(doneKey) !== doneKey ? (
        <Alert tone="success">
          <span data-inspection-product-done={done ?? undefined}>
            {t(doneKey)}
          </span>
        </Alert>
      ) : null}
      {view.doneOutside ? (
        <Alert tone="info">{t("inspectionSheet.doneOutside")}</Alert>
      ) : null}

      {/* Um quadro só no alto (o celular não gasta a primeira tela com
          cabeçalhos): o produto, a situação, onde ele está no pedido e a
          volta para todos os produtos. */}
      <Card
        title={t("stepProducts.focus", { n: String(index + 1), name })}
        actions={
          <Badge tone={inspectionStatusTone[line.row.status]}>
            {t(`inspectionSheet.status.${line.row.status}` as DictionaryKey)}
          </Badge>
        }
      >
        <div className="flex items-start gap-3">
          <PhotoGallery
            name={name}
            className="h-14 w-14 shrink-0"
            {...galleryProps(
              t,
              line.photoId ? [{ documentId: line.photoId, kind: null }] : [],
            )}
          />
          <div className="min-w-0 space-y-1.5">
            <p className="text-xs leading-snug text-zinc-500">
              {t("inspectionSheet.title", { n: String(order.number) })}
              {" · "}
              {t("inspectionSheet.product.title", {
                n: String(index + 1),
                total: String(lines.length),
              })}
            </p>
            <p>
              <TextLink href={allHref} data-flow-order-all>
                {t("stepProducts.back", { n: order.number })}
              </TextLink>
            </p>
          </div>
        </div>
        {line.row.status === "rejected" && line.sheet?.reviewNote ? (
          <p
            className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800"
            data-inspection-sheet-note
          >
            {t("inspectionSheet.review.returned", {
              note: line.sheet.reviewNote,
            })}
          </p>
        ) : null}
        {line.inspection?.result === "rejected" ? (
          <p
            className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-800"
            data-inspection-sheet-quality="rejected"
          >
            {t("inspectionSheet.quality.rejected", {
              n: String(line.inspection.round),
            })}
            {line.inspection.supplierAction ? (
              <span className="mt-0.5 block font-normal text-zinc-700">
                {t("inspectionSheet.quality.fixed", {
                  text: line.inspection.supplierAction,
                })}
              </span>
            ) : null}
          </p>
        ) : null}
        {editable ? (
          <p
            className={cx(
              "mt-3 rounded-lg px-3 py-2 text-sm",
              line.row.complete
                ? "bg-emerald-50 text-emerald-900"
                : "bg-amber-50 text-amber-900",
            )}
            data-inspection-product-missing={
              line.row.complete ? "0" : String(missingPhotos + missingFields)
            }
          >
            {line.row.complete
              ? t("inspectionSheet.product.ready")
              : t("inspectionSheet.product.missing", {
                  photos: String(missingPhotos),
                  fields: String(missingFields),
                })}
            {line.row.weightIssue ? (
              <span className="mt-0.5 block">
                {t("inspectionSheet.product.weights")}
              </span>
            ) : null}
          </p>
        ) : null}
      </Card>

      <Card title={t("inspectionSheet.product.photos")}>
        {editable ? (
          <p className="mb-3 text-xs leading-relaxed text-zinc-500">
            {t("inspectionSheet.product.photosHint")}
          </p>
        ) : null}
        <div
          className="grid gap-3 @xl:grid-cols-2 @4xl:grid-cols-3"
          data-inspection-product-photos
        >
          {slots.map(({ column, slot }, position) => (
            <ProductPhotoSlot
              key={slot.key}
              t={t}
              hidden={hidden}
              line={line}
              column={column}
              slot={slot.key}
              step={t("inspectionSheet.product.photoStep", {
                n: String(position + 1),
                total: String(slots.length),
              })}
              file={!!slot.file}
              required={
                slot.required === true ||
                (slot.required === "assortment" && line.row.assortment)
              }
              editable={editable}
            />
          ))}
        </div>
      </Card>

      {editable ? (
        <Card title={t("inspectionSheet.product.fill")}>
          <ActionForm
            action={saveInspectionSheetStateAction}
            errors={errorTextsFor(t, [
              "inspectionSheet.error",
              "production.error",
              "orders.error",
            ])}
            fallbackError={`${t("common.error")} ({code})`}
            pendingLabel={t("requirement.sending")}
            data-inspection-product-form
          >
            <div className="space-y-4">
              {hidden}
              {prev ? (
                <input type="hidden" name="prevItem" value={prev.item.id} />
              ) : null}
              {next ? (
                <input type="hidden" name="nextItem" value={next.item.id} />
              ) : null}
              {line.needsFix ? (
                <label className="block space-y-1">
                  <span className="block text-sm font-medium text-zinc-800">
                    {t("inspectionSheet.quality.fixLabel")}
                  </span>
                  <Textarea
                    name={`fix_${line.item.id}`}
                    maxLength={1000}
                    className="min-h-20 border-amber-400 bg-amber-50"
                    data-inspection-sheet-fix
                  />
                </label>
              ) : null}
              {toFill.length ? (
                <div className="space-y-2">
                  <p className="text-xs leading-relaxed text-zinc-500">
                    {t("inspectionSheet.product.fillHint")}
                  </p>
                  {fieldGrid(toFill)}
                </div>
              ) : null}
              {known.length ? (
                <div
                  className={cx(
                    "space-y-2",
                    toFill.length > 0 && "border-t border-zinc-200 pt-3",
                  )}
                >
                  <h3 className="text-sm font-semibold text-zinc-900">
                    {t("inspectionSheet.product.portal")}
                  </h3>
                  <p className="text-xs leading-relaxed text-zinc-500">
                    {t("inspectionSheet.product.portalHint")}
                  </p>
                  {fieldGrid(known)}
                </div>
              ) : null}
              <div className="flex flex-col gap-2 border-t border-zinc-200 pt-3 sm:flex-row sm:flex-wrap sm:items-center">
                <SubmitButton
                  variant="secondary"
                  name="intent"
                  value="save"
                  pendingText={t("requirement.sending")}
                  className="min-h-11"
                  data-inspection-product-save
                >
                  {t("inspectionSheet.save")}
                </SubmitButton>
                <SubmitButton
                  name="intent"
                  value="submit"
                  pendingText={t("requirement.sending")}
                  className="min-h-11"
                  data-inspection-product-submit
                >
                  {t("inspectionSheet.product.submit")}
                </SubmitButton>
                <p className="text-xs text-zinc-500 sm:max-w-md">
                  {t("inspectionSheet.product.submitHint")}
                </p>
              </div>
              <div className="space-y-1.5 border-t border-zinc-200 pt-3">
                <div
                  className="grid grid-cols-[1fr_auto_1fr] items-center gap-2"
                  data-inspection-product-nav="save"
                >
                  <span>
                    {prev ? (
                      <SubmitButton
                        variant="secondary"
                        name="intent"
                        value="prev"
                        pendingText={t("requirement.sending")}
                        className="min-h-11 w-full sm:w-auto"
                        data-inspection-product-prev
                      >
                        {t("inspectionSheet.product.prev")}
                      </SubmitButton>
                    ) : null}
                  </span>
                  {position}
                  <span className="text-right">
                    {next ? (
                      <SubmitButton
                        name="intent"
                        value="next"
                        pendingText={t("requirement.sending")}
                        className="min-h-11 w-full sm:w-auto"
                        data-inspection-product-next
                      >
                        {t("inspectionSheet.product.next")}
                      </SubmitButton>
                    ) : (
                      <LinkButton
                        href={allHref}
                        className="min-h-11 w-full sm:w-auto"
                        data-inspection-product-all
                      >
                        {t("inspectionSheet.product.all")}
                      </LinkButton>
                    )}
                  </span>
                </div>
                <p className="text-center text-xs text-zinc-500">
                  {t("inspectionSheet.product.navHint")}
                </p>
              </div>
            </div>
          </ActionForm>
        </Card>
      ) : (
        <Card title={t("inspectionSheet.product.data")}>
          {fieldGrid(known)}
        </Card>
      )}

      {canReview ? (
        <Card title={t("inspectionSheet.col.review")}>
          <div data-inspection-product-review>
            <ReviewCell
              t={t}
              orderId={order.id}
              returnTo={returnTo}
              line={line}
              awaitingConformity={view.awaitingConformity}
              gated={view.gated}
              wide
            />
          </div>
        </Card>
      ) : null}

      {editable ? null : navLinks}
    </div>
  );
}

/** Um dado do produto: o rótulo em cima e, embaixo, o valor ou o campo. */
function ProductField({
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
  const inputMode =
    rule.kind === "text"
      ? "text"
      : rule.kind === "decimal"
        ? "decimal"
        : "numeric";
  const box = (missing: boolean, children: ReactNode) => (
    <div
      className={cx(
        "min-w-0 rounded-lg border px-3 py-2",
        missing ? "border-amber-300 bg-amber-50" : "border-zinc-200 bg-white",
      )}
      data-inspection-field={field}
      data-missing={missing || undefined}
      data-inspection-divergent={cell.measured !== null ? "yes" : undefined}
    >
      {children}
    </div>
  );
  if (cell.fillable && editable) {
    const name = `${field}_${line.item.id}`;
    // As medidas da caixa inner são exigidas com peças na inner.
    const required =
      !rule.optional ||
      (INNER_SIZE_FIELDS.includes(field) &&
        Number(line.row.cells.innerQty.value) > 0);
    const missing = required && cell.value === null;
    return box(
      missing,
      <label className="block space-y-1">
        <span className="block text-sm font-medium leading-snug text-zinc-800">
          {label}
          {required ? null : (
            <span className="ml-1 text-xs font-normal text-zinc-500">
              ({t("inspectionSheet.photo.optional")})
            </span>
          )}
        </span>
        {rule.kind === "currency" ? (
          <Select
            name={name}
            defaultValue={String(cell.value ?? "")}
            className="min-h-11"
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
            name={name}
            inputMode={inputMode}
            maxLength={rule.kind === "text" ? 60 : 20}
            defaultValue={cell.value === null ? "" : String(cell.value)}
            placeholder={required ? t("inspectionSheet.value.missing") : ""}
            className="min-h-11"
          />
        )}
      </label>,
    );
  }
  const shown =
    cell.value === null
      ? "—"
      : typeof cell.value === "number"
        ? number(cell.value)
        : cell.value;
  const contest = cell.contestable && editable;
  return box(
    false,
    <>
      <p className="text-xs leading-snug text-zinc-500">{label}</p>
      <p
        className={cx(
          "mt-0.5 text-sm font-semibold tabular-nums break-words text-zinc-900",
          cell.from === "supplier" && "text-brand-700",
          cell.from === "calc" && "font-medium text-zinc-600",
        )}
        title={
          cell.from === "supplier"
            ? t("inspectionSheet.fromSupplier")
            : undefined
        }
      >
        {shown}
      </p>
      {contest ? (
        <label className="mt-1.5 block space-y-1">
          <span className="block text-xs text-zinc-600">
            {t("inspectionSheet.measured.label")}
          </span>
          <Input
            name={`m_${field}_${line.item.id}`}
            inputMode={inputMode}
            maxLength={rule.kind === "text" ? 60 : 20}
            defaultValue={cell.measured === null ? "" : String(cell.measured)}
            placeholder={t("inspectionSheet.measured.placeholder")}
            className="min-h-11"
          />
        </label>
      ) : cell.measured !== null ? (
        <p className="mt-0.5 text-xs font-medium text-red-700">
          {t("inspectionSheet.measured.shown", {
            value:
              typeof cell.measured === "number"
                ? number(cell.measured)
                : cell.measured,
          })}
        </p>
      ) : null}
    </>,
  );
}

/**
 * Um grupo de fotos do produto, na largura toda: o que é, o que já foi
 * enviado e, embaixo, o botão de tirar a foto (no celular e no tablet, a
 * câmera abre direto) e o de escolher as que já estão no aparelho.
 */
function ProductPhotoSlot({
  t,
  hidden,
  line,
  column,
  slot,
  step,
  file,
  required,
  editable,
}: {
  t: T;
  hidden: ReactNode;
  line: InspectionSheetLine;
  column: string;
  slot: string;
  step: string;
  file: boolean;
  required: boolean;
  editable: boolean;
}) {
  const docs = line.photos[slot] ?? [];
  const label = t(`inspectionSheet.slot.${slot}` as DictionaryKey);
  const group = t(`inspectionSheet.photo.${column}` as DictionaryKey);
  const missing = required && docs.length === 0;
  return (
    <section
      data-inspection-slot={slot}
      data-missing={missing || undefined}
      className={cx(
        "min-w-0 rounded-xl border p-3",
        missing && editable
          ? "border-amber-300 bg-amber-50"
          : "border-zinc-200 bg-white",
      )}
    >
      <header className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[11px] font-medium tracking-wide text-zinc-500 uppercase">
            {step}
            {group === label ? null : ` · ${group}`}
          </p>
          <h3 className="mt-0.5 text-sm font-semibold leading-snug text-zinc-900">
            {label}
          </h3>
        </div>
        <span className="shrink-0 whitespace-nowrap">
          {docs.length ? (
            <Badge tone="success">
              {t("inspectionSheet.product.sent", { n: String(docs.length) })}
            </Badge>
          ) : missing ? (
            <Badge tone="warning">{t("inspectionSheet.photo.missing")}</Badge>
          ) : (
            <Badge tone="neutral">{t("inspectionSheet.photo.optional")}</Badge>
          )}
        </span>
      </header>
      {docs.length ? (
        <div className="mt-2.5 flex flex-wrap gap-2.5">
          {docs.map((d) => (
            <span key={d.id} className="relative" data-inspection-photo={d.id}>
              <a
                href={`/api/files/${d.id}`}
                target="_blank"
                rel="noopener"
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
                    className="h-20 w-20 rounded-lg border border-zinc-200 bg-zinc-50 object-cover"
                  />
                ) : (
                  <span className="flex h-20 w-20 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 px-1 text-center text-[11px] break-all text-zinc-600">
                    {d.name.slice(-16)}
                  </span>
                )}
              </a>
              {editable ? (
                <form
                  action={removeInspectionPhotoAction}
                  className="absolute -top-2 -right-2"
                >
                  {hidden}
                  <input type="hidden" name="slot" value={slot} />
                  <input type="hidden" name="documentId" value={d.id} />
                  <ConfirmDeleteButton
                    label={t("inspectionSheet.photo.remove")}
                    confirmText={t("inspectionSheet.photo.removeConfirm")}
                    className="h-7! w-7! bg-white"
                  />
                </form>
              ) : null}
            </span>
          ))}
        </div>
      ) : null}
      {editable && docs.length < INSPECTION_SLOT_MAX ? (
        file ? (
          <form
            action={addInspectionPhotoAction}
            className="mt-2.5"
            data-inspection-add={slot}
          >
            {hidden}
            <input type="hidden" name="slot" value={slot} />
            <FileAutoInput
              name="photo"
              accept=".png,.psd,image/png,image/vnd.adobe.photoshop"
              label={t("inspectionSheet.photo.addFile")}
              pendingLabel={t("requirement.sending")}
              uploadingLabel={t("requirement.file.uploading")}
              tooBigLabel={t("requirement.file.tooBig")}
              serverOnlyLabel={t("requirement.file.serverOnly")}
              failedLabel={t("requirement.file.failed")}
              className="w-full"
            />
          </form>
        ) : (
          /* Tela de toque: "Tirar foto" abre a câmera direto, sem o menu do
             aparelho (uma foto por vez), ao lado de "Escolher fotos" (as que
             já estão no aparelho). Com mouse, só o seletor de arquivos. Um
             formulário para cada botão: a foto de um nunca vai junto com a
             do outro. */
          <div className="mt-2.5 grid gap-2 pointer-coarse:grid-cols-2">
            <form
              action={addInspectionPhotoAction}
              className="hidden pointer-coarse:block"
              data-inspection-camera={slot}
            >
              {hidden}
              <input type="hidden" name="slot" value={slot} />
              <PhotoInput
                name="photo"
                multiple={false}
                capture="environment"
                autoSubmit
                direct
                compact
                className="min-h-12 w-full border-brand-600! bg-brand-600! text-white!"
                label={t("inspectionSheet.product.take")}
                pendingLabel={t("requirement.sending")}
                uploadingLabel={t("photo.uploading")}
                failedLabel={t("photo.failed")}
              />
            </form>
            <form action={addInspectionPhotoAction} data-inspection-add={slot}>
              {hidden}
              <input type="hidden" name="slot" value={slot} />
              <PhotoInput
                name="photo"
                multiple
                capture={false}
                autoSubmit
                direct
                compact
                icon="🖼️"
                className="min-h-12 w-full"
                label={t("inspectionSheet.product.choose")}
                pendingLabel={t("requirement.sending")}
                uploadingLabel={t("photo.uploading")}
                failedLabel={t("photo.failed")}
              />
            </form>
          </div>
        )
      ) : null}
    </section>
  );
}
