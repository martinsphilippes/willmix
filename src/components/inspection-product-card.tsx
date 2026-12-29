import type { ReactNode } from "react";
import type { getT } from "@/i18n/server";
import { productNameText } from "@/i18n";
import type { DictionaryKey } from "@/i18n/dictionaries";
import { errorTextFor, errorTextsFor } from "@/i18n/error-text";
import {
  AI_READ_TARGETS,
  COMMERCIAL_KEY,
  INSPECTION_CHECK_FIELDS,
  INSPECTION_FIELD_RULES,
  INSPECTION_MEASURE_FIELDS,
  INSPECTION_PHOTO_SLOTS,
  INSPECTION_VIDEO_SLOT,
  canEditEvidence,
  fieldEvidence,
  slotMax,
  type InspectionField,
  type PhotoSlot,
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
import { InspectionToleranceWatch } from "@/components/inspection-tolerance-watch";
import { inspectionStatusTone } from "@/components/inspection-sheet-card";
import {
  codeAndName,
  sheetValueMessages,
  toleranceProps,
} from "@/components/inspection-field-props";
import {
  addInspectionPhotoAction,
  rejectInspectionProductAction,
  removeInspectionPhotoAction,
  reviewInspectionEvidenceAction,
  reviewInspectionSheetAction,
  saveInspectionSheetStateAction,
} from "@/app/app/actions/inspection-sheet";
import { isPlayableVideo } from "@/lib/file-kinds";

type T = Awaited<ReturnType<typeof getT>>;
const k = (key: string) => key as DictionaryKey;

/*
 * O produto no passo Inspeção (docs/INSPECTION_SHEET.md, seção 10; dono,
 * 20/12/2026): tudo o que o mapa pede, na ordem dele, um embaixo do outro
 * (feito para o celular na fábrica). Cada evidência tem a âncora `#ev-<chave>`:
 * o aviso do Não leva o Supplier direto a ela. A Wellmix (ou o GP) diz Sim
 * ou Não em cada uma, no mesmo lugar.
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
  hrefOf: (itemId: string) => string;
  allHref: string;
  returnTo?: string | null;
  error?: string | null;
  done?: string | null;
}) {
  const { order, lines, canFill, canReview } = view;
  const { row } = line;
  const index = lines.findIndex((l) => l.item.id === line.item.id);
  const prev = index > 0 ? lines[index - 1] : null;
  const next = index >= 0 && index < lines.length - 1 ? lines[index + 1] : null;
  const editing =
    canFill && (row.status === "draft" || row.status === "rejected");
  const reviewing = canReview && row.status === "submitted";
  const formId = `inspection-fill-${line.item.id}`;
  const reviewId = `inspection-review-${line.item.id}`;
  const name = productNameText(t, line.item.name);
  const errorCode = error ?? "";
  const errorText = errorCode
    ? errorTextFor(t, errorCode, [
        "inspectionSheet.error",
        "production.error",
        "orders.error",
      ])
    : null;
  const doneKey = k(`inspectionSheet.done.${done ?? ""}`);
  const number = (value: number) =>
    value.toLocaleString(intlOf(t), { maximumFractionDigits: 4 });
  const shown = (v: string | number | null) =>
    v === null ? "—" : typeof v === "number" ? number(v) : v;
  const ctx: EvidenceCtx = {
    t,
    line,
    blind: view.blind,
    orderId: order.id,
    editing,
    reviewing,
    formId,
    reviewId,
    hidden: (
      <>
        <input type="hidden" name="orderId" value={order.id} />
        <input type="hidden" name="itemId" value={line.item.id} />
        <input type="hidden" name="focusItem" value={line.item.id} />
        {returnTo ? (
          <input type="hidden" name="returnTo" value={returnTo} />
        ) : null}
      </>
    ),
  };
  const slots = INSPECTION_PHOTO_SLOTS.filter((s) =>
    row.evidence.includes(s.key),
  );
  const checkFields = INSPECTION_CHECK_FIELDS.filter((f) =>
    row.evidence.includes(fieldEvidence(f)),
  );
  const measureFields = INSPECTION_MEASURE_FIELDS.filter(
    (f) => !INSPECTION_FIELD_RULES[f].inner || row.inner,
  );
  const labelOf = (key: string) => {
    const field = key.startsWith("f.") ? key.slice(2) : null;
    return field
      ? t(k(`inspectionV2.field.${field}`))
      : t(k(`inspectionV2.slot.${key}`));
  };
  const counts = {
    yes: row.evidence.filter((e) => row.reviews[e]?.ok === true).length,
    no: row.rejectedEvidence.length,
  };
  const differing = INSPECTION_CHECK_FIELDS.filter((f) => {
    const c = row.cells[f];
    return (
      c.informed !== null &&
      c.system !== null &&
      String(c.informed) !== String(c.system) &&
      f !== "dun14Master" &&
      f !== "dun14Inner"
    );
  }).length;

  const nav = (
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
      <span className="text-xs font-medium tabular-nums text-zinc-500">
        {t("inspectionSheet.product.position", {
          n: String(index + 1),
          total: String(lines.length),
        })}
      </span>
      <span className="text-right">
        <LinkButton
          href={next ? hrefOf(next.item.id) : allHref}
          variant={next ? "primary" : undefined}
          className="min-h-11 w-full sm:w-auto"
          data-inspection-product-next={next ? "" : undefined}
          data-inspection-product-all={next ? undefined : ""}
        >
          {next
            ? t("inspectionSheet.product.next")
            : t("inspectionSheet.product.all")}
        </LinkButton>
      </span>
    </nav>
  );

  return (
    <div
      id="inspection-sheet"
      className="@container scroll-mt-24 space-y-3"
      data-inspection-product={line.item.id}
      data-inspection-sheet-status={row.status}
    >
      <ActionError t={t}>{errorText}</ActionError>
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

      <Card
        title={t("stepProducts.focus", {
          n: String(index + 1),
          name: codeAndName(line, name),
        })}
        actions={
          <Badge tone={inspectionStatusTone[row.status]}>
            {t(k(`inspectionSheet.status.${row.status}`))}
          </Badge>
        }
      >
        <div className="flex items-start gap-3">
          {/* A foto do book no cabeçalho (dono, 20/12/2026): a mesma da linha
              da tabela; abre a galeria com as fotos do item no book. */}
          <span data-inspection-book-photo>
            <PhotoGallery
              name={name}
              className="h-14 w-14 shrink-0"
              {...galleryProps(
                t,
                (line.systemPhotoIds.length
                  ? line.systemPhotoIds
                  : line.photoId
                    ? [line.photoId]
                    : []
                ).map((documentId) => ({ documentId, kind: null })),
              )}
            />
          </span>
          <div className="min-w-0 space-y-1.5">
            <p className="text-xs leading-snug text-zinc-500">
              {t("inspectionSheet.title", { n: String(order.number) })}
              {line.items.length > 1
                ? ` · ${t("inspectionV2.variants", { n: String(line.items.length) })}`
                : null}
            </p>
            <p>
              <TextLink href={allHref} data-flow-order-all>
                {t("stepProducts.allOfOrder", { n: order.number })}
              </TextLink>
            </p>
          </div>
        </div>
        {row.rejectedEvidence.length ? (
          <div
            className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-900"
            data-inspection-redo
          >
            <p className="font-medium">{t("inspectionV2.redo.title")}</p>
            <p className="text-xs">
              {canFill
                ? t("inspectionV2.redo.hint")
                : t("inspectionV2.redo.wellmix")}
            </p>
            <ul className="mt-1.5 space-y-1">
              {row.rejectedEvidence.map((key) => (
                <li key={key}>
                  <a
                    href={`#ev-${key}`}
                    className="font-medium underline"
                    data-inspection-redo-link={key}
                  >
                    {labelOf(key)}
                  </a>
                  {row.reviews[key]?.note
                    ? `: ${row.reviews[key]!.note}`
                    : null}
                </li>
              ))}
            </ul>
          </div>
        ) : row.status === "rejected" && line.sheet?.reviewNote ? (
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
        {line.sheet?.alerts && row.status !== "draft" ? (
          <p
            className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900"
            data-inspection-sent-alert
          >
            {t("inspectionV2.alerts.sent", {
              n: String(
                line.sheet.alerts.fields.length +
                  (line.sheet.alerts.ai?.length ?? 0),
              ),
            })}
          </p>
        ) : null}
        {editing ? (
          <p
            className={cx(
              "mt-3 rounded-lg px-3 py-2 text-sm",
              row.complete
                ? "bg-emerald-50 text-emerald-900"
                : "bg-amber-50 text-amber-900",
            )}
            data-inspection-product-missing={
              row.complete
                ? "0"
                : String(row.missingSlots.length + row.missingFields.length)
            }
          >
            {row.complete
              ? t("inspectionSheet.product.ready")
              : t("inspectionV2.missing", {
                  photos: String(row.missingSlots.length),
                  fields: String(row.missingFields.length),
                })}
            {row.weightIssue ? (
              <span className="mt-0.5 block">{t("inspectionV2.weights")}</span>
            ) : null}
          </p>
        ) : null}
      </Card>

      <div
        className="grid gap-3 @3xl:grid-cols-2"
        data-inspection-product-photos
      >
        {slots.map((slot) => (
          <UploadEvidence key={slot.key} ctx={ctx} slot={slot} />
        ))}
        {row.evidence.includes(COMMERCIAL_KEY) && line.commercialPhotoId ? (
          <EvidenceBox ctx={ctx} evidenceKey={COMMERCIAL_KEY}>
            <p className="text-xs leading-relaxed text-zinc-500">
              {t("inspectionV2.hint.commercial")}
            </p>
            <div className="mt-2.5">
              <Thumb
                id={line.commercialPhotoId}
                alt={t("inspectionV2.slot.commercial")}
                large
              />
            </div>
          </EvidenceBox>
        ) : (
          <section
            id={`ev-${COMMERCIAL_KEY}`}
            className="min-w-0 rounded-xl border border-dashed border-zinc-300 bg-zinc-50 p-3"
            data-inspection-commercial-missing
          >
            <h3 className="text-sm font-semibold text-zinc-700">
              {t("inspectionV2.slot.commercial")}
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-zinc-500">
              {t("inspectionV2.commercial.missing")}
            </p>
          </section>
        )}
        <UploadEvidence ctx={ctx} slot={INSPECTION_VIDEO_SLOT} />
      </div>

      <Card title={t("inspectionV2.data.title")}>
        <p className="mb-3 text-xs leading-relaxed text-zinc-500">
          {t("inspectionV2.data.hint")}
        </p>
        <div
          className="grid gap-2.5 @xl:grid-cols-2 @4xl:grid-cols-3"
          data-inspection-data
        >
          {checkFields.map((field) => (
            <CheckField key={field} ctx={ctx} field={field} shown={shown} />
          ))}
        </div>
      </Card>

      <Card title={t("inspectionV2.measures.title")}>
        <p className="mb-3 text-xs leading-relaxed text-zinc-500">
          {t("inspectionV2.measures.hint")}
        </p>
        <div className="grid gap-2.5 @xl:grid-cols-3" data-inspection-measures>
          {measureFields.map((field) => {
            const cell = row.cells[field];
            const label = t(k(`inspectionV2.field.${field}`));
            const open =
              editing &&
              cell.fillable &&
              canEditEvidence(row, fieldEvidence(field));
            return (
              <div
                key={field}
                className={cx(
                  "min-w-0 rounded-lg border px-3 py-2",
                  open && cell.value === null
                    ? "field-missing"
                    : "border-zinc-200 bg-white",
                )}
                data-inspection-field={field}
              >
                {open ? (
                  <label className="block space-y-1">
                    <span className="block text-sm font-medium text-zinc-800">
                      {label}
                    </span>
                    <Input
                      form={formId}
                      name={`${field}_${line.item.id}`}
                      inputMode="decimal"
                      maxLength={20}
                      defaultValue={
                        cell.value === null ? "" : String(cell.value)
                      }
                      placeholder={t("inspectionSheet.value.missing")}
                      className="min-h-11"
                      data-sheet-field={field}
                    />
                    <span
                      className="block text-xs font-medium text-red-700"
                      data-field-error={`${field}_${line.item.id}`}
                      hidden
                    />
                  </label>
                ) : (
                  <>
                    <p className="text-xs text-zinc-500">{label}</p>
                    <p className="mt-0.5 text-sm font-semibold tabular-nums text-zinc-900">
                      {shown(cell.value)}
                    </p>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </Card>

      {editing ? (
        <Card title={t("inspectionV2.send.title")}>
          <InspectionToleranceWatch
            formId={formId}
            initial={row.aiAlerts.length > 0}
            messages={sheetValueMessages(t)}
          />
          <ActionForm
            id={formId}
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
            <div className="space-y-3">
              {ctx.hidden}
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
                    className="field-missing min-h-20"
                    data-inspection-sheet-fix
                  />
                </label>
              ) : null}
              <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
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
                <SubmitButton
                  variant="danger"
                  name="intent"
                  value="submit_anyway"
                  pendingText={t("requirement.sending")}
                  className="min-h-11"
                  hidden={!(row.alerts.length || row.aiAlerts.length)}
                  data-inspection-anyway
                >
                  {t("inspectionV2.anyway")}
                </SubmitButton>
              </div>
              <p className="text-xs text-zinc-500">
                {t("inspectionV2.send.hint")}
              </p>
              <div
                className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 border-t border-zinc-200 pt-3"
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
                <span className="text-xs tabular-nums text-zinc-500">
                  {t("inspectionSheet.product.position", {
                    n: String(index + 1),
                    total: String(lines.length),
                  })}
                </span>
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
            </div>
          </ActionForm>
        </Card>
      ) : null}

      {canReview && row.status === "submitted" ? (
        <Card title={t("inspectionSheet.col.review")}>
          <div className="space-y-3" data-inspection-product-review>
            <p className="text-sm text-zinc-700" data-inspection-review-summary>
              {t("inspectionV2.review.summary", {
                yes: String(counts.yes),
                no: String(counts.no),
                pending: String(row.pendingReview.length),
              })}
            </p>
            <form
              id={reviewId}
              action={reviewInspectionEvidenceAction}
              className="space-y-2"
            >
              {ctx.hidden}
              {differing ? (
                <label className="flex items-start gap-1.5 text-xs text-zinc-700">
                  <input
                    type="checkbox"
                    name="useInformed"
                    value="yes"
                    className="mt-0.5"
                    data-inspection-sheet-use-measured
                  />
                  <span>
                    {t("inspectionV2.review.useInformed", {
                      n: String(differing),
                    })}
                  </span>
                </label>
              ) : null}
              <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
                <SubmitButton
                  pendingText={t("requirement.sending")}
                  data-inspection-review-save
                >
                  {t("inspectionV2.review.save")}
                </SubmitButton>
                <p className="text-xs text-zinc-500 sm:max-w-md">
                  {t("inspectionV2.review.saveHint")}
                </p>
              </div>
            </form>
            {row.rejectedEvidence.length === 0 ? (
              <form action={reviewInspectionSheetAction}>
                {ctx.hidden}
                <input type="hidden" name="decision" value="approved" />
                <SubmitButton
                  variant="secondary"
                  pendingText={t("requirement.sending")}
                  data-inspection-sheet-approve
                >
                  {t("inspectionV2.review.approveAll")}
                </SubmitButton>
              </form>
            ) : null}
            <details>
              <summary className="cursor-pointer text-xs font-medium text-red-700">
                {t("inspectionSheet.review.rejectProduct")}
              </summary>
              <form
                action={rejectInspectionProductAction}
                className="mt-1 space-y-1"
              >
                {ctx.hidden}
                <p className="max-w-xl text-[11px] text-zinc-500">
                  {t("inspectionV2.review.rejectProductHint")}
                </p>
                <Textarea
                  dense
                  name="note"
                  required
                  maxLength={1000}
                  aria-label={t("inspectionSheet.review.rejectProductNote")}
                  placeholder={t("inspectionSheet.review.rejectProductNote")}
                  className="w-full sm:max-w-xl"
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
        </Card>
      ) : null}

      {editing ? null : nav}
    </div>
  );
}

interface EvidenceCtx {
  t: T;
  line: InspectionSheetLine;
  editing: boolean;
  reviewing: boolean;
  formId: string;
  reviewId: string;
  hidden: ReactNode;
  /** Conferência cega: sem o valor do portal (dono, 20/12/2026). */
  blind: boolean;
  orderId: string;
}

/** Miniatura de um arquivo do portal (foto) que abre em outra aba. */
function Thumb({
  id,
  alt,
  large = false,
}: {
  id: string;
  alt: string;
  large?: boolean;
}) {
  return (
    <a
      href={`/api/files/${id}`}
      target="_blank"
      rel="noopener"
      className="block"
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- arquivo protegido em /api/files */}
      <img
        src={`/api/files/${id}`}
        alt={alt}
        loading="lazy"
        className={cx(
          "rounded-lg border border-zinc-200 bg-zinc-50 object-cover",
          large ? "h-40 w-40" : "h-20 w-20",
        )}
      />
    </a>
  );
}

/**
 * Uma evidência (foto, vídeo, foto comercial ou dado): o título, a decisão
 * da Wellmix (Sim, Não com o motivo, ou aguardando), a resposta do Supplier
 * ao Não e, para quem valida, o Sim e o Não.
 */
function EvidenceBox({
  ctx,
  evidenceKey,
  title,
  missing = false,
  children,
}: {
  ctx: EvidenceCtx;
  evidenceKey: string;
  title?: string;
  missing?: boolean;
  children: ReactNode;
}) {
  const { t, line, editing, reviewing } = ctx;
  const review = line.row.reviews[evidenceKey];
  const refused = review?.ok === false;
  const pending = reviewing && line.row.pendingReview.includes(evidenceKey);
  // Já validado pelo portal (o dado bate): chega marcado Sim, e a Wellmix
  // ainda pode dizer Não (dono, 23/12/2026).
  const auto = review?.ok === true && !!review.auto;
  const deciding = pending || (reviewing && auto);
  const heading =
    title ??
    (evidenceKey.startsWith("f.")
      ? t(k(`inspectionV2.field.${evidenceKey.slice(2)}`))
      : t(k(`inspectionV2.slot.${evidenceKey}`)));
  const needsReply = refused && evidenceKey === COMMERCIAL_KEY;
  return (
    <section
      id={`ev-${evidenceKey}`}
      data-inspection-evidence={evidenceKey}
      data-review={
        review?.ok === true
          ? "yes"
          : refused
            ? "no"
            : pending
              ? "pending"
              : undefined
      }
      data-missing={missing || undefined}
      className={cx(
        "min-w-0 scroll-mt-24 rounded-xl border p-3 target:ring-2 target:ring-brand-500",
        refused
          ? "border-red-300 bg-red-50/60"
          : missing && editing
            ? "field-missing"
            : "border-zinc-200 bg-white",
      )}
    >
      <header className="flex items-start justify-between gap-2">
        <h3 className="text-sm font-semibold leading-snug text-zinc-900">
          {heading}
        </h3>
        <span className="shrink-0 whitespace-nowrap">
          {review?.ok === true ? (
            <Badge tone="success">
              {t(auto ? "inspectionV2.review.auto" : "inspectionV2.review.yes")}
            </Badge>
          ) : refused ? (
            <Badge tone="danger">{t("inspectionV2.review.no")}</Badge>
          ) : line.row.status === "submitted" ? (
            <Badge tone="warning">{t("inspectionV2.review.pending")}</Badge>
          ) : missing ? (
            <Badge tone="warning">{t("inspectionSheet.photo.missing")}</Badge>
          ) : null}
        </span>
      </header>
      {refused && review?.note ? (
        <p
          className="mt-1.5 text-sm font-medium text-red-800"
          data-evidence-note
        >
          {t("inspectionV2.review.refused", { note: review.note })}
        </p>
      ) : null}
      {review?.prevNote ? (
        <p className="mt-1.5 text-xs text-zinc-600">
          {t("inspectionV2.review.prev", { note: review.prevNote })}
          {review.reply ? (
            <span className="block">
              {t("inspectionV2.review.reply", { text: review.reply })}
            </span>
          ) : null}
        </p>
      ) : null}
      {review?.conflict && review.ok !== true ? (
        <p
          className="mt-1.5 text-sm font-medium text-red-800"
          data-evidence-conflict
        >
          {ctx.blind
            ? t("inspectionV2.review.conflictBlind")
            : t("inspectionV2.review.conflict", { code: review.conflict })}
        </p>
      ) : null}
      <div className="mt-2">{children}</div>
      {editing && refused ? (
        <label className="mt-2.5 block space-y-1">
          <span className="block text-xs font-medium text-zinc-700">
            {needsReply
              ? t("inspectionV2.review.replyRequired")
              : t("inspectionV2.review.replyLabel")}
          </span>
          <Textarea
            dense
            form={ctx.formId}
            name={`reply_${line.item.id}_${evidenceKey}`}
            maxLength={1000}
            className={cx("w-full", needsReply && "field-missing")}
            data-evidence-reply={evidenceKey}
          />
        </label>
      ) : null}
      {deciding ? (
        <fieldset
          className="mt-2.5 space-y-1.5 border-t border-zinc-200 pt-2"
          data-evidence-review={evidenceKey}
        >
          <legend className="sr-only">{heading}</legend>
          {/* Sem decisão, em amarelo: é o que falta fazer (dono, 28/12/2026). */}
          <div
            className={cx(
              "flex w-fit gap-4 rounded-md px-2 py-1 text-sm",
              pending && "field-missing",
            )}
          >
            <label className="flex items-center gap-1.5">
              <input
                type="radio"
                form={ctx.reviewId}
                name={`d.${evidenceKey}`}
                value="yes"
                defaultChecked={auto}
                data-evidence-yes={evidenceKey}
              />
              {t("inspectionV2.review.yes")}
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="radio"
                form={ctx.reviewId}
                name={`d.${evidenceKey}`}
                value="no"
                data-evidence-no={evidenceKey}
              />
              {t("inspectionV2.review.no")}
            </label>
          </div>
          <Textarea
            dense
            form={ctx.reviewId}
            name={`n.${evidenceKey}`}
            maxLength={1000}
            placeholder={t("inspectionV2.review.note")}
            aria-label={t("inspectionV2.review.note")}
            className="w-full"
            data-evidence-note-input={evidenceKey}
          />
        </fieldset>
      ) : null}
    </section>
  );
}

/** Uma foto (1 a 6) ou o vídeo: o que já subiu e os botões de enviar. */
function UploadEvidence({ ctx, slot }: { ctx: EvidenceCtx; slot: PhotoSlot }) {
  const { t, line, editing, hidden } = ctx;
  const docs = line.photos[slot.key] ?? [];
  const open = editing && canEditEvidence(line.row, slot.key);
  const missing = line.row.missingSlots.includes(slot.key);
  const label = t(k(`inspectionV2.slot.${slot.key}`));
  const ai = line.sheet?.aiCheck?.[slot.key];
  const aiShown =
    ai &&
    docs.some((d) => d.id === ai.documentId) &&
    slot.key in AI_READ_TARGETS;
  const informed =
    slot.key in AI_READ_TARGETS
      ? line.row.cells[AI_READ_TARGETS[slot.key] as InspectionField].informed
      : null;
  return (
    <EvidenceBox ctx={ctx} evidenceKey={slot.key} missing={missing}>
      <p className="text-xs leading-relaxed text-zinc-500">
        {t(k(`inspectionV2.hint.${slot.key}`))}
      </p>
      {docs.length ? (
        <div
          className="mt-2.5 flex flex-wrap gap-2.5"
          data-inspection-slot={slot.key}
        >
          {docs.map((d) => (
            <span key={d.id} className="relative" data-inspection-photo={d.id}>
              {slot.video && isPlayableVideo(d.mime) ? (
                <video
                  src={`/api/files/${d.id}`}
                  controls
                  preload="metadata"
                  className="h-32 w-56 rounded-lg border border-zinc-200 bg-black"
                />
              ) : d.mime.startsWith("image/") ? (
                <Thumb id={d.id} alt={label} />
              ) : (
                <a
                  href={`/api/files/${d.id}`}
                  target="_blank"
                  rel="noopener"
                  className="flex h-20 w-20 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 px-1 text-center text-[11px] break-all text-zinc-600"
                >
                  {d.name.slice(-16)}
                </a>
              )}
              {open ? (
                <form
                  action={removeInspectionPhotoAction}
                  className="absolute -top-2 -right-2"
                >
                  {hidden}
                  <input type="hidden" name="slot" value={slot.key} />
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
      ) : (
        <span data-inspection-slot={slot.key} />
      )}
      {aiShown ? (
        <p
          className={cx(
            "mt-2 text-xs",
            ai!.ok === false ? "font-medium text-red-700" : "text-zinc-600",
          )}
          data-inspection-ai={ai!.ok === false ? "mismatch" : "ok"}
        >
          {ai!.read === null
            ? t("inspectionV2.ai.unread")
            : ai!.ok === false
              ? t("inspectionV2.ai.mismatch", {
                  read: ai!.read,
                  value: String(informed ?? "—"),
                })
              : t("inspectionV2.ai.read", { read: ai!.read })}
        </p>
      ) : null}
      {open && docs.length < slotMax(slot.key) ? (
        slot.video ? (
          <form
            action={addInspectionPhotoAction}
            className="mt-2.5"
            data-inspection-add={slot.key}
          >
            {hidden}
            <input type="hidden" name="slot" value={slot.key} />
            <FileAutoInput
              name="photo"
              accept="video/mp4,video/quicktime,video/webm,video/x-m4v,video/*"
              label={t("inspectionV2.video.add")}
              pendingLabel={t("requirement.sending")}
              uploadingLabel={t("requirement.file.uploading")}
              tooBigLabel={t("requirement.file.tooBig")}
              serverOnlyLabel={t("requirement.file.serverOnly")}
              failedLabel={t("requirement.file.failed")}
              className="w-full"
            />
          </form>
        ) : (
          <div className="mt-2.5 grid gap-2 pointer-coarse:grid-cols-2">
            <form
              action={addInspectionPhotoAction}
              className="hidden pointer-coarse:block"
              data-inspection-camera={slot.key}
            >
              {hidden}
              <input type="hidden" name="slot" value={slot.key} />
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
            <form
              action={addInspectionPhotoAction}
              data-inspection-add={slot.key}
            >
              {hidden}
              <input type="hidden" name="slot" value={slot.key} />
              <PhotoInput
                name="photo"
                multiple
                camera={false}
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
    </EvidenceBox>
  );
}

/** Um dos nove dados: o que o portal tem, o informado e o alerta dos 5%. */
function CheckField({
  ctx,
  field,
  shown,
}: {
  ctx: EvidenceCtx;
  field: InspectionField;
  shown: (v: string | number | null) => string;
}) {
  const { t, line, editing, formId } = ctx;
  const cell = line.row.cells[field];
  const rule = INSPECTION_FIELD_RULES[field];
  const open =
    editing && cell.fillable && canEditEvidence(line.row, fieldEvidence(field));
  const name = `${field}_${line.item.id}`;
  const missing = line.row.missingFields.includes(field);
  // O peso que a IA escreveu pela balança (seção 10.9), enquanto é ele.
  const aiFilled = Object.entries(line.sheet?.aiCheck ?? {})
    .filter(
      ([, read]) =>
        read?.filled === field &&
        read.filledValue !== null &&
        read.filledValue !== undefined &&
        Number(cell.informed) === read.filledValue,
    )
    .map(([slot]) => t(k(`inspectionV2.slot.${slot}`)))[0];
  const inputMode = rule.kind === "decimal" ? "decimal" : "numeric";
  return (
    <EvidenceBox ctx={ctx} evidenceKey={fieldEvidence(field)} missing={missing}>
      <dl className="grid grid-cols-[auto_1fr] gap-x-2 gap-y-1 text-sm">
        {/* Conferência cega (dono, 20/12/2026): quem é de fora não vê o que
            o portal tem. */}
        {ctx.blind ? null : (
          <>
            <dt className="text-xs text-zinc-500">
              {t("inspectionV2.data.system")}
            </dt>
            <dd
              className="font-semibold tabular-nums break-all text-zinc-900"
              data-system-value
            >
              {shown(cell.system)}
            </dd>
          </>
        )}
        <dt className="text-xs text-zinc-500">
          {t("inspectionV2.data.informed")}
        </dt>
        <dd
          className={cx(
            "tabular-nums break-all",
            cell.outOfRange ? "font-semibold text-red-700" : "text-brand-700",
          )}
          data-informed-value
        >
          {open ? null : shown(cell.informed)}
        </dd>
      </dl>
      {open ? (
        <Input
          form={formId}
          name={name}
          inputMode={inputMode}
          maxLength={20}
          defaultValue={cell.informed === null ? "" : String(cell.informed)}
          placeholder={t("inspectionV2.data.placeholder")}
          aria-label={t(k(`inspectionV2.field.${field}`))}
          {...toleranceProps(ctx.blind, ctx.orderId, line, field)}
          className={cx(
            "mt-1.5 min-h-11",
            cell.outOfRange && "border-red-500 bg-red-50",
          )}
        />
      ) : null}
      {open ? (
        <p
          className="mt-1 text-xs font-medium text-red-700"
          data-field-error={name}
          hidden
        />
      ) : null}
      {aiFilled ? (
        <p className="mt-1 text-xs text-zinc-600" data-inspection-ai-filled>
          {t("inspectionV2.ai.filled", { photo: aiFilled })}
        </p>
      ) : null}
      {rule.tolerance ? (
        <p
          className="mt-1 text-xs font-medium text-red-700"
          data-tolerance-alert={name}
          hidden={!cell.outOfRange}
        >
          {rule.tolerance === "exact"
            ? t("inspectionV2.data.alertCode")
            : t("inspectionV2.data.alert")}
        </p>
      ) : null}
    </EvidenceBox>
  );
}
