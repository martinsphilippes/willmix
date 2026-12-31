import { notFound, redirect } from "next/navigation";
import { getT } from "@/i18n/server";
import { fallbackError } from "@/i18n/error-text";
import type { DictionaryKey } from "@/i18n/dictionaries";
import { lockDueText } from "@/lib/booking-locks";
import { requireScreen } from "@/lib/auth/guard";
import { isWellmix } from "@/lib/auth/permissions";
import { canOpen } from "@/lib/auth/screens";
import { getStore } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { productWorkMedia } from "@/lib/services/product-work-material";
import { worksInPool } from "@/lib/services/agency-lock";
import { photoRequestDetail } from "@/lib/services/commercial-photo-request";
import { reviewDecider } from "@/lib/services/agency-review";
import { ActionError } from "@/components/action-error";
import { PhotoInput } from "@/components/photo-input";
import { productManual } from "@/lib/services/identity-manuals";
import { ProductWorkMaterial } from "@/components/product-work-material";
import { SubmitButton } from "@/components/submit-button";
import {
  Alert,
  Badge,
  Card,
  Field,
  TextLink,
  PageHeader,
  Textarea,
  formatDate,
} from "@/components/ui";
import {
  decidePhotoRequestAction,
  startPhotoRequestAction,
  submitPhotoRequestAction,
} from "../../../../actions/commercial-photo-request";
import {
  PHOTO_STATUS_TONE,
  PhotoSankhyaState,
} from "../../../../products/_components/commercial-photo-request-card";
import { ItemLayout } from "@/components/item-layout";
import { itemHistoryCard, partyChatCard } from "@/components/item-side";

/*
 * Foto comercial sem pedido (dono, 22/12/2026; docs/AGENCY_POOL.md): o
 * produto, o que mudar, a foto de hoje e a nova. A agência (ou o Designer da
 * Wellmix) inicia e envia; o time da agência valida ou devolve.
 */

export const dynamic = "force-dynamic";

function Photo({ id, alt }: { id: string; alt: string }) {
  return (
    <a href={`/api/files/${id}`} target="_blank" rel="noopener">
      {/* eslint-disable-next-line @next/next/no-img-element -- arquivo protegido em /api/files */}
      <img
        src={`/api/files/${id}`}
        alt={alt}
        className="max-h-96 w-full rounded-lg border border-zinc-200 bg-zinc-50 object-contain"
      />
    </a>
  );
}

export default async function PhotoRequestPage({
  params,
  searchParams,
}: PageProps<"/app/orders/agency-pool/photo/[id]">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  requireScreen(user, "orders");
  const { id } = await params;
  const { error } = await searchParams;
  const row = await photoRequestDetail(user, id);
  if (!row) notFound();
  const t = await getT();
  const { request, product } = row;
  const errorText = (() => {
    if (typeof error !== "string" || !error) return null;
    for (const prefix of ["photoRequest.error", "agencyPool.error"]) {
      const key = `${prefix}.${error}` as DictionaryKey;
      const text = t(key);
      if (text !== key) return text;
    }
    return fallbackError(t, error);
  })();
  const full =
    isWellmix(user) || (row.mine && request.status !== "approved")
      ? await getStore().get("products", product.id)
      : null;
  const canStart = request.status === "pool" && (await worksInPool(user));
  const canSend = request.status === "in_progress" && row.mine;
  const decides =
    request.status === "submitted" && (await reviewDecider(user)).can(request);
  const hidden = <input type="hidden" name="id" value={request.id} />;
  return (
    <div data-photo-request={request.status}>
      <PageHeader
        title={t("photoRequest.page.title", { product: product.name })}
        subtitle={[product.sku, product.sankhyaCode]
          .filter(Boolean)
          .join(" · ")}
        actions={
          isWellmix(user) && canOpen(user, "products") ? (
            <TextLink href={`/app/products/${product.id}#commercial-photo`}>
              {t("photoRequest.page.product")}
            </TextLink>
          ) : undefined
        }
      />
      <ItemLayout
        name="photoRequest"
        side={
          <>
            {await itemHistoryCard({
              t,
              user,
              screen: "photoRequest",
              entity: "product",
              entityIds: [product.id],
              since: request.createdAt,
            })}
            {await partyChatCard({ t, user, partyId: request.agencyId })}
          </>
        }
      >
        {errorText ? <ActionError t={t}>{errorText}</ActionError> : null}
        <Card
          title={t("photoRequest.pool.brief")}
          actions={
            <Badge tone={PHOTO_STATUS_TONE[request.status]}>
              {t(`photoRequest.status.${request.status}` as DictionaryKey)}
            </Badge>
          }
        >
          <div className="space-y-2">
            <p className="whitespace-pre-line text-sm text-zinc-900">
              {request.brief}
            </p>
            <p className="text-xs text-zinc-500">
              {t("photoRequest.by", {
                name: row.requesterName,
                d: formatDate(request.createdAt),
              })}
              {request.status === "in_progress" && request.dueAt
                ? ` · ${t("photoRequest.with", {
                    name: [row.workerName, row.agencyName]
                      .filter(Boolean)
                      .join(" · "),
                    d: lockDueText(request.dueAt, 0),
                  })}`
                : ""}
            </p>
            {request.status === "in_progress" && request.decisionNote ? (
              <Alert tone="warning">
                {t("photoRequest.page.returned", {
                  note: request.decisionNote,
                })}
              </Alert>
            ) : null}
            {canStart ? (
              <form action={startPhotoRequestAction}>
                {hidden}
                <SubmitButton>{t("photoRequest.start")}</SubmitButton>
              </form>
            ) : null}
            {isWellmix(user) ? (
              <PhotoSankhyaState
                t={t}
                request={request}
                hasCode={!!product.sankhyaCode}
              />
            ) : null}
          </div>
        </Card>
        <div className="mt-3 grid gap-3 lg:grid-cols-2 lg:items-start">
          {/* Depois de aprovada, a de hoje é a nova: um quadro só. */}
          {request.status === "approved" ? null : (
            <Card title={t("photoRequest.page.current")}>
              {product.primaryPhotoDocumentId ? (
                <Photo id={product.primaryPhotoDocumentId} alt={product.name} />
              ) : (
                <p className="text-sm text-zinc-500">
                  {t("photoRequest.page.noCurrent")}
                </p>
              )}
            </Card>
          )}
          <Card title={t("photoRequest.page.new")}>
            <div className="space-y-3">
              {request.documentId &&
              (isWellmix(user) || row.mine || decides) ? (
                <Photo
                  id={request.documentId}
                  alt={t("photoRequest.page.new")}
                />
              ) : (
                <p className="text-sm text-zinc-500">
                  {t("photoRequest.page.none")}
                </p>
              )}
              {canSend ? (
                <form action={submitPhotoRequestAction} className="max-w-xs">
                  {hidden}
                  <PhotoInput
                    name="photo"
                    multiple={false}
                    autoSubmit
                    direct
                    compact
                    maxDimension={3000}
                    quality={0.92}
                    className="min-h-11 w-full"
                    label={t("photoRequest.page.upload")}
                    hint={t("photoRequest.page.uploadHint")}
                    pendingLabel={t("requirement.sending")}
                    uploadingLabel={t("photo.uploading")}
                    failedLabel={t("photo.failed")}
                  />
                </form>
              ) : null}
              {decides ? (
                <>
                  <form action={decidePhotoRequestAction} className="space-y-1">
                    {hidden}
                    <input type="hidden" name="decision" value="approve" />
                    <SubmitButton>
                      {t("photoRequest.page.approve")}
                    </SubmitButton>
                    <p className="text-xs text-zinc-500">
                      {t("photoRequest.page.approveHint")}
                    </p>
                  </form>
                  <form action={decidePhotoRequestAction} className="space-y-2">
                    {hidden}
                    <input type="hidden" name="decision" value="return" />
                    <Field label={t("photoRequest.page.note")}>
                      <Textarea
                        name="note"
                        rows={2}
                        minLength={10}
                        maxLength={1000}
                        required
                      />
                    </Field>
                    <SubmitButton variant="secondary">
                      {t("photoRequest.page.return")}
                    </SubmitButton>
                  </form>
                </>
              ) : null}
            </div>
          </Card>
        </div>
        {/* Com o trabalho iniciado, os dados e as fotos do produto. */}
        {full ? (
          <div className="mt-3">
            <ProductWorkMaterial
              t={t}
              user={user}
              work={{ agencyId: request.agencyId }}
              product={full}
              media={await productWorkMedia(full, {
                kind: "photo",
                id: request.id,
              })}
              manual={await productManual(full, {
                kind: "photo",
                id: request.id,
              })}
            />
          </div>
        ) : null}
      </ItemLayout>
    </div>
  );
}
