import type { Translate } from "@/i18n";
import type { DictionaryKey } from "@/i18n/dictionaries";
import type { CommercialPhotoRequest, User } from "@/lib/db";
import { lockDueText } from "@/lib/booking-locks";
import {
  OPEN_PHOTO_STATUSES,
  photoRequestOf,
  photoRequestPath,
  photoRequestRows,
} from "@/lib/services/commercial-photo-request";
import { Badge, Field, TextLink, Textarea, formatDate } from "@/components/ui";
import { ConfirmDeleteButton } from "@/components/confirm-delete-button";
import { SubmitButton } from "@/components/submit-button";
import {
  cancelPhotoRequestAction,
  requestCommercialPhotoAction,
  sendPhotoToSankhyaAction,
} from "../../actions/commercial-photo-request";

/*
 * Pedido de nova foto comercial na aba Fotos e medições (dono, 22/12/2026;
 * docs/AGENCY_POOL.md, "Foto comercial sem pedido"): pedir, acompanhar e
 * ver se a aprovada já chegou ao Sankhya.
 */

export const PHOTO_STATUS_TONE = {
  pool: "warning",
  in_progress: "info",
  submitted: "warning",
  approved: "success",
  cancelled: "neutral",
} as const;

/** A foto aprovada no Sankhya: a situação e o envio de novo. */
export function PhotoSankhyaState({
  t,
  request,
  productId,
  hasCode,
}: {
  t: Translate;
  request: CommercialPhotoRequest;
  /** Na ficha do produto, a ação volta para ela. */
  productId?: string;
  hasCode: boolean;
}) {
  const status = request.sankhyaStatus;
  if (request.status !== "approved" || !status) return null;
  const missing = status === "pending" || status === "failed";
  return (
    <div className="space-y-1 text-xs" data-photo-sankhya={status}>
      <Badge
        tone={
          status === "sent"
            ? "success"
            : status === "failed"
              ? "danger"
              : status === "pending"
                ? "warning"
                : "neutral"
        }
      >
        {t(`photoRequest.sankhya.${status}` as DictionaryKey)}
      </Badge>
      {status === "failed" && request.sankhyaDetail ? (
        <p className="break-words text-zinc-600" data-no-translate>
          {request.sankhyaDetail}
        </p>
      ) : null}
      {missing && !hasCode ? (
        <p className="text-zinc-600">{t("photoRequest.sankhya.noCode")}</p>
      ) : null}
      {missing && hasCode ? (
        <form action={sendPhotoToSankhyaAction}>
          <input type="hidden" name="id" value={request.id} />
          {productId ? (
            <input type="hidden" name="productId" value={productId} />
          ) : null}
          <SubmitButton variant="secondary">
            {t("photoRequest.sankhya.send")}
          </SubmitButton>
        </form>
      ) : null}
    </div>
  );
}

export async function CommercialPhotoRequestCard({
  t,
  user,
  productId,
  hasCode,
}: {
  t: Translate;
  user: User;
  productId: string;
  hasCode: boolean;
}) {
  const last = await photoRequestOf(productId);
  const [row] = last ? await photoRequestRows(user, [last]) : [];
  const open = !!last && OPEN_PHOTO_STATUSES.includes(last.status);
  return (
    <div
      id="commercial-photo"
      className="mb-3 scroll-mt-24 space-y-2 rounded-lg border border-zinc-200 p-3"
      data-commercial-photo-request={last?.status ?? "none"}
    >
      <h3 className="text-sm font-semibold text-zinc-900">
        {t("photoRequest.title")}
      </h3>
      <p className="text-xs leading-relaxed text-zinc-600">
        {t("photoRequest.hint")}
      </p>
      {row ? (
        <div className="space-y-1 text-xs text-zinc-600">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={PHOTO_STATUS_TONE[row.request.status]}>
              {t(`photoRequest.status.${row.request.status}` as DictionaryKey)}
            </Badge>
            <TextLink href={photoRequestPath(row.request.id)}>
              {t("photoRequest.open")}
            </TextLink>
            {open ? (
              <form action={cancelPhotoRequestAction}>
                <input type="hidden" name="id" value={row.request.id} />
                <input type="hidden" name="productId" value={productId} />
                <ConfirmDeleteButton
                  label={t("photoRequest.cancel")}
                  confirmText={t("photoRequest.cancelConfirm")}
                />
              </form>
            ) : null}
          </div>
          <p>
            {t("photoRequest.by", {
              name: row.requesterName,
              d: formatDate(row.request.createdAt),
            })}
          </p>
          <p className="whitespace-pre-line text-zinc-800">
            {row.request.brief}
          </p>
          {row.request.status === "in_progress" && row.request.dueAt ? (
            <p>
              {t("photoRequest.with", {
                name: [row.workerName, row.agencyName]
                  .filter(Boolean)
                  .join(" · "),
                d: lockDueText(row.request.dueAt, 0),
              })}
            </p>
          ) : null}
          <PhotoSankhyaState
            t={t}
            request={row.request}
            productId={productId}
            hasCode={hasCode}
          />
        </div>
      ) : null}
      {open ? null : (
        <form
          action={requestCommercialPhotoAction}
          className="space-y-2"
          data-photo-request-form
        >
          <input type="hidden" name="productId" value={productId} />
          <Field
            label={t("photoRequest.brief")}
            hint={t("photoRequest.briefHint")}
          >
            <Textarea
              name="brief"
              rows={2}
              minLength={10}
              maxLength={1000}
              required
              dense
            />
          </Field>
          <SubmitButton>{t("photoRequest.ask")}</SubmitButton>
        </form>
      )}
    </div>
  );
}
