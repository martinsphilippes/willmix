import type { getT } from "@/i18n/server";
import type { Order, OrderItem, User } from "@/lib/db";
import { isOrderOpen } from "@/lib/order-status";
import {
  COMMERCIAL_PHOTO_MAX,
  canSendCommercialPhoto,
} from "@/lib/services/commercial-photo";
import { lockedFiles, tookOverArt } from "@/lib/services/file-owner";
import { Badge, Card } from "@/components/ui";
import { ConfirmDeleteButton } from "@/components/confirm-delete-button";
import { PhotoInput } from "@/components/photo-input";
import {
  addCommercialPhotoAction,
  removeCommercialPhotoAction,
} from "@/app/app/actions/commercial-photo";

type T = Awaited<ReturnType<typeof getT>>;

/*
 * Foto comercial do produto no passo Artwork (dono, 20/12/2026;
 * docs/INSPECTION_SHEET.md, seção 10.8): a agência envia, além do artwork, a
 * foto comercial padrão do produto. Ela vira a foto 7 da inspeção (o
 * Supplier e a Wellmix conferem se é o mesmo produto). Não segura o passo; segura o login de quem fez a arte (docs/AGENCY_POOL.md).
 */
export async function CommercialPhotoCard({
  t,
  user,
  order,
  item,
  returnTo,
}: {
  t: T;
  user: User;
  order: Order;
  item: OrderItem;
  returnTo: string;
}) {
  const photos = item.commercialPhotoIds ?? [];
  const canSend =
    canSendCommercialPhoto(user, order) && isOrderOpen(order.status);
  // A que veio da agência, a Wellmix só vê (dono, 31/12/2026).
  const locked = tookOverArt(user, order)
    ? new Set<string>()
    : await lockedFiles(user, photos);
  const hidden = (
    <>
      <input type="hidden" name="orderId" value={order.id} />
      <input type="hidden" name="itemId" value={item.id} />
      <input type="hidden" name="returnTo" value={returnTo} />
    </>
  );
  return (
    <div data-commercial-photo={item.id}>
      <Card
        title={t("commercialPhoto.title")}
        actions={
          photos.length ? (
            <Badge tone="success">{t("commercialPhoto.sent")}</Badge>
          ) : (
            <Badge tone="neutral">{t("commercialPhoto.waiting")}</Badge>
          )
        }
      >
        <p className="mb-3 max-w-3xl text-xs leading-relaxed text-zinc-500">
          {t("commercialPhoto.hint")}
        </p>
        {photos.length ? (
          <div className="flex flex-wrap gap-3" data-commercial-photo-list>
            {photos.map((id, index) => (
              <span
                key={id}
                className="relative"
                data-commercial-photo-doc={id}
              >
                <a href={`/api/files/${id}`} target="_blank" rel="noopener">
                  {/* eslint-disable-next-line @next/next/no-img-element -- arquivo protegido em /api/files */}
                  <img
                    src={`/api/files/${id}`}
                    alt={t("commercialPhoto.title")}
                    loading="lazy"
                    className="h-28 w-28 rounded-lg border border-zinc-200 bg-zinc-50 object-cover"
                  />
                </a>
                {index === photos.length - 1 ? (
                  <span className="mt-1 block text-center text-[11px] font-medium text-emerald-700">
                    {t("commercialPhoto.current")}
                  </span>
                ) : null}
                {canSend && !locked.has(id) ? (
                  <form
                    action={removeCommercialPhotoAction}
                    className="absolute -top-2 -right-2"
                  >
                    {hidden}
                    <input type="hidden" name="documentId" value={id} />
                    <ConfirmDeleteButton
                      label={t("commercialPhoto.remove")}
                      confirmText={t("commercialPhoto.removeConfirm")}
                      className="h-7! w-7! bg-white"
                    />
                  </form>
                ) : null}
              </span>
            ))}
          </div>
        ) : (
          <p className="text-sm text-zinc-500">{t("commercialPhoto.empty")}</p>
        )}
        {canSend && !locked.size && photos.length < COMMERCIAL_PHOTO_MAX ? (
          <form
            action={addCommercialPhotoAction}
            className="mt-3 max-w-xs"
            data-commercial-photo-add
          >
            {hidden}
            <PhotoInput
              name="photo"
              multiple={false}
              autoSubmit
              direct
              compact
              className="min-h-11 w-full"
              label={t("commercialPhoto.add")}
              pendingLabel={t("requirement.sending")}
              uploadingLabel={t("photo.uploading")}
              failedLabel={t("photo.failed")}
            />
          </form>
        ) : null}
      </Card>
    </div>
  );
}
