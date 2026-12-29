import type { Translate } from "@/i18n";
import type { DictionaryKey } from "@/i18n/dictionaries";
import {
  MASTER_PHOTOS,
  MASTER_PHOTO_KIND,
  type MediaGroup,
} from "@/lib/product-media";
import type { MediaItem } from "@/lib/services/product-media";
import { addProductPhotosAction } from "../../actions/catalog";
import { PhotoInput } from "@/components/photo-input";
import { cx } from "@/components/ui";

/**
 * Fotos da ficha mestre (dono, 23/12/2026): balança, alta resolução,
 * embalagem e etiqueta, contadas do que os passos já juntaram. Verde quando
 * tem, âmbar quando falta, com a etapa de onde vem. É aviso: não segura o
 * pedido. O envio à mão serve ao produto que não passou pelo processo.
 */
export function SheetPhotoChecklist({
  t,
  productId,
  groups,
}: {
  t: Translate;
  productId: string;
  groups: { group: MediaGroup; items: MediaItem[] }[];
}) {
  const rows = MASTER_PHOTOS.map((group) => ({
    group,
    kind: MASTER_PHOTO_KIND[group],
    count:
      groups.find((g) => g.group === group)?.items.filter((i) => !i.old)
        .length ?? 0,
  }));
  const done = rows.filter((r) => r.count > 0).length;
  return (
    <div
      id="sheet-photos"
      className="@container mb-3 scroll-mt-24 rounded-lg border border-zinc-200 bg-zinc-50/60 p-3"
      data-sheet-photo-checklist={`${done}/${rows.length}`}
    >
      <div className="mb-1 flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold text-zinc-900">
          {t("productPhotos.sheet.title")}
        </h3>
        <span
          className={cx(
            "text-xs font-semibold",
            done === rows.length ? "text-emerald-700" : "text-amber-800",
          )}
        >
          {t("productPhotos.sheet.status", { done, total: rows.length })}
        </span>
      </div>
      <p className="mb-2 text-xs leading-relaxed text-zinc-600">
        {t("productPhotos.sheet.hint")}
      </p>
      {/* Duas colunas quando o cartão é largo (iPad em pé, tela cheia). */}
      <ul className="grid gap-1.5 @xl:grid-cols-2">
        {rows.map((row) => {
          const ok = row.count > 0;
          return (
            <li
              key={row.group}
              data-sheet-photo={row.group}
              className={cx(
                "flex scroll-mt-24 flex-wrap items-center justify-between gap-x-3 gap-y-1.5 rounded-lg border px-2.5 py-1.5",
                ok
                  ? "border-emerald-300 bg-emerald-50"
                  : "border-amber-300 bg-amber-50",
              )}
            >
              <div className="flex min-w-0 items-center gap-2">
                <span
                  aria-hidden
                  className={cx(
                    "flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold",
                    ok
                      ? "bg-emerald-600 text-white"
                      : "border-2 border-amber-400 bg-white text-amber-700",
                  )}
                >
                  {ok ? "✓" : "!"}
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-zinc-900">
                    {t(`productMedia.group.${row.group}` as DictionaryKey)}
                  </p>
                  <p
                    className={cx(
                      "text-[11px] leading-4",
                      ok
                        ? "font-medium text-emerald-800"
                        : "font-semibold text-amber-800",
                    )}
                  >
                    {ok
                      ? t("sheet.photos.count", { n: String(row.count) })
                      : t(`productPhotos.from.${row.group}` as DictionaryKey)}
                  </p>
                </div>
              </div>
              {row.kind ? (
                <form action={addProductPhotosAction} className="shrink-0">
                  <input type="hidden" name="productId" value={productId} />
                  <input type="hidden" name="kind" value={row.kind} />
                  {/* Envia sozinho ao escolher ou tirar a foto (sem botão Enviar). */}
                  <PhotoInput
                    name="photos"
                    label={ok ? t("sheet.photos.more") : t("sheet.photos.add")}
                    pendingLabel={t("sheet.photos.sending")}
                    maxDimension={1400}
                    quality={0.78}
                    autoSubmit
                    compact
                    dense
                    direct
                    uploadingLabel={t("photo.uploading")}
                    failedLabel={t("photo.failed")}
                  />
                </form>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
