import type { Product, ProductPhoto } from "@/lib/db";
import type { Translate } from "@/i18n";
import type { DictionaryKey } from "@/i18n/dictionaries";
import { orderKindLabel } from "@/lib/order-kind";
import {
  EXPECTED_GROUPS,
  OUTSIDE_MASTER,
  isImage,
  isVideo,
} from "@/lib/product-media";
import { productMedia, type MediaItem } from "@/lib/services/product-media";
import { Badge, Empty, TextLink, formatDate } from "@/components/ui";
import { SubmitTextButton } from "@/components/submit-button";
import { setPrimaryPhotoAction } from "../../actions/catalog";
import { SheetPhotoChecklist } from "./sheet-photo-checklist";

/*
 * As fotos e os vídeos do produto por tipo (dono, 23/12/2026;
 * docs/PRODUCT_MEDIA.md): o que cada passo juntou, com a etapa, o pedido e a
 * data. A coleção é montada na hora (`productMedia`).
 */

/** Quantos aparecem de cada tipo antes do "Ver mais". */
const SHOWN = 10;

function Tile({
  t,
  item,
  productId,
}: {
  t: Translate;
  item: MediaItem;
  productId: string;
}) {
  const { document: doc, photo, order, source } = item;
  const href = `/api/files/${doc.id}`;
  const kind = order ? orderKindLabel(t, order) : null;
  return (
    <li
      className="min-w-0 space-y-1"
      data-product-media={source}
      data-product-media-old={item.old ? "true" : undefined}
    >
      {isVideo(doc.mime) ? (
        <video
          src={href}
          controls
          preload="none"
          playsInline
          className="aspect-square w-full rounded-lg border border-zinc-200 bg-black object-contain"
        />
      ) : (
        <a href={href} target="_blank" rel="noopener" className="block">
          {isImage(doc.mime) ? (
            // eslint-disable-next-line @next/next/no-img-element -- arquivo servido pela API com controle de acesso
            <img
              src={href}
              alt={photo?.caption ?? doc.name}
              loading="lazy"
              className="aspect-square w-full rounded-lg border border-zinc-200 bg-zinc-50 object-cover"
            />
          ) : (
            <span
              className="flex aspect-square w-full items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 text-sm font-semibold uppercase text-zinc-600"
              data-no-translate
            >
              {doc.name.split(".").pop()?.slice(0, 5)}
            </span>
          )}
        </a>
      )}
      <p className="text-xs leading-4 text-zinc-700">
        {t(`productMedia.source.${source}` as DictionaryKey)}
        <span className="block text-zinc-500">
          {formatDate(photo?.takenAt ?? doc.createdAt, t)}
        </span>
      </p>
      {order ? (
        <p className="text-xs leading-4">
          <TextLink href={`/app/orders/${order.id}`}>
            {t("productMedia.order", { n: String(order.number) })}
          </TextLink>
          {kind ? <span className="text-zinc-500"> · {kind}</span> : null}
        </p>
      ) : null}
      <div
        className="flex flex-wrap gap-1"
        data-photo-origin={source === "sankhya" ? "sankhya" : "portal"}
      >
        {photo?.isPrimary ? (
          <Badge tone="brand">{t("catalog.photos.primary")}</Badge>
        ) : null}
        {item.old ? (
          <Badge tone="neutral">{t("productMedia.old")}</Badge>
        ) : null}
        {item.shared ? (
          <Badge tone="neutral">{t("productMedia.shared")}</Badge>
        ) : null}
      </div>
      {/* A foto na balança nunca é a capa (dono, 04/12/2026). */}
      {photo && !photo.isPrimary && photo.kind !== "weight_scale" ? (
        <form action={setPrimaryPhotoAction}>
          <input type="hidden" name="productId" value={productId} />
          <input type="hidden" name="photoId" value={photo.id} />
          <SubmitTextButton className="text-xs">
            {t("catalog.photos.setPrimary")}
          </SubmitTextButton>
        </form>
      ) : null}
    </li>
  );
}

export async function ProductMediaCard({
  t,
  product,
  photos,
  process,
}: {
  t: Translate;
  product: Product;
  photos: ProductPhoto[];
  /** A Wellmix vê o processo todo; quem é de fora, só as fotos do cadastro. */
  process: boolean;
}) {
  const groups = await productMedia(product, photos, process);
  // As fotos da ficha mestre, com a etapa que traz a que falta.
  const checklist = process ? (
    <SheetPhotoChecklist t={t} productId={product.id} groups={groups} />
  ) : null;
  if (!groups.length)
    return (
      <>
        {checklist}
        <Empty>{t("catalog.photos.empty")}</Empty>
      </>
    );
  // Quem é de fora vê as fotos do cadastro como antes, sem a separação.
  const outside = process
    ? groups.filter((g) => OUTSIDE_MASTER.includes(g.group))
    : [];
  const inside = groups.filter((g) => !outside.includes(g));
  const total = groups.reduce((n, g) => n + g.items.length, 0);
  const missing = EXPECTED_GROUPS.filter(
    (g) => !groups.some((x) => x.group === g),
  );
  const list = "grid grid-cols-3 gap-2 sm:grid-cols-5";
  const section = ({ group, items }: (typeof groups)[number]) => (
    <section key={group} data-product-media-group={group} data-photo-group="">
      <h4 className="mb-1.5 text-xs font-semibold text-zinc-700">
        {t(`productMedia.group.${group}` as DictionaryKey)} ({items.length})
      </h4>
      <ul className={list}>
        {items.slice(0, SHOWN).map((item) => (
          <Tile
            key={item.document.id}
            t={t}
            item={item}
            productId={product.id}
          />
        ))}
      </ul>
      {items.length > SHOWN ? (
        <details className="mt-2">
          <summary className="cursor-pointer text-xs font-medium text-brand-700">
            {t("productMedia.more", { n: items.length - SHOWN })}
          </summary>
          <ul className={`${list} mt-2`}>
            {items.slice(SHOWN).map((item) => (
              <Tile
                key={item.document.id}
                t={t}
                item={item}
                productId={product.id}
              />
            ))}
          </ul>
        </details>
      ) : null}
    </section>
  );
  return (
    <div className="space-y-4" data-product-media-total={total}>
      {checklist}
      <div className="space-y-1">
        <h3 className="text-sm font-semibold text-zinc-900">
          {t("productMedia.title", { n: total })}
        </h3>
        {process ? (
          <p className="text-xs leading-relaxed text-zinc-600">
            {t("productMedia.hint")}
          </p>
        ) : null}
        {process && missing.length ? (
          <p className="text-xs text-zinc-600" data-product-media-missing>
            {t("productMedia.missing", {
              list: missing
                .map((g) => t(`productMedia.group.${g}` as DictionaryKey))
                .join(", "),
            })}
          </p>
        ) : null}
      </div>
      {inside.map(section)}
      {outside.length ? (
        <details data-product-media-outside>
          <summary className="cursor-pointer text-sm font-semibold text-zinc-700">
            {t("productMedia.outside", {
              n: outside.reduce((n, g) => n + g.items.length, 0),
            })}
          </summary>
          <p className="mt-1 text-xs text-zinc-600">
            {t("productMedia.outside.hint")}
          </p>
          <div className="mt-3 space-y-4">{outside.map(section)}</div>
        </details>
      ) : null}
    </div>
  );
}
