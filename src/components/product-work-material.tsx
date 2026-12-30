import type { Translate } from "@/i18n";
import type { DictionaryKey } from "@/i18n/dictionaries";
import type { Product } from "@/lib/db";
import { isImage, isVideo } from "@/lib/product-media";
import type { WorkMediaGroup } from "@/lib/services/product-work-material";
import type { ProductManual } from "@/lib/services/identity-manuals";
import { Badge, Card, cx, linkClass } from "./ui";

/*
 * Dados e fotos do produto na tela do trabalho da agência (dono,
 * 23/12/2026; docs/AGENCY_POOL.md). Nunca o preço nem o fornecedor.
 */

/** Fotos de cada tipo antes do "ver mais". */
const SHOWN = 6;
const TILE =
  "size-20 rounded-lg border border-zinc-200 bg-zinc-50 object-contain";

const size = (...v: Array<number | null | undefined>) =>
  v.some((n) => n != null) ? `${v.map((n) => n ?? "—").join(" × ")} cm` : null;

function Files({ t, group }: { t: Translate; group: WorkMediaGroup }) {
  const name = t(`productMedia.group.${group.group}` as DictionaryKey);
  const list = (files: WorkMediaGroup["files"]) => (
    <ul className="flex flex-wrap gap-2">
      {files.map((f) => (
        <li key={f.id} className="min-w-0" data-work-media={f.id}>
          {isVideo(f.mime) ? (
            <video
              src={f.href}
              controls
              preload="none"
              playsInline
              className="h-20 w-32 rounded-lg border border-zinc-200 bg-black object-contain"
            />
          ) : (
            <a href={f.href} target="_blank" rel="noopener" className="block">
              {isImage(f.mime) ? (
                // eslint-disable-next-line @next/next/no-img-element -- arquivo servido pela API com controle de acesso
                <img src={f.href} alt={name} loading="lazy" className={TILE} />
              ) : (
                <span
                  className={cx(
                    TILE,
                    "flex items-center justify-center text-xs font-semibold text-zinc-600",
                  )}
                >
                  {t("productWork.file")}
                </span>
              )}
            </a>
          )}
          {f.old ? <Badge tone="neutral">{t("productMedia.old")}</Badge> : null}
        </li>
      ))}
    </ul>
  );
  return (
    <section className="min-w-0" data-work-media-group={group.group}>
      <h4 className="mb-1.5 text-xs font-semibold text-zinc-700">
        {name} ({group.files.length})
      </h4>
      {list(group.files.slice(0, SHOWN))}
      {group.files.length > SHOWN ? (
        <details className="mt-2">
          <summary className="cursor-pointer text-xs font-medium text-brand-700">
            {t("productMedia.more", { n: group.files.length - SHOWN })}
          </summary>
          <div className="mt-2">{list(group.files.slice(SHOWN))}</div>
        </details>
      ) : null}
    </section>
  );
}

export function ProductWorkMaterial({
  t,
  product,
  media,
  seal = null,
  manual = null,
}: {
  t: Translate;
  product: Product;
  /** De `productWorkMedia`, com os endereços do trabalho. */
  media: WorkMediaGroup[];
  /** A arte leva o selo da certificação (nulo: não se aplica). */
  seal?: boolean | null;
  /** O Manual de identidade visual do layout do produto (dono, 30/12/2026). */
  manual?: ProductManual | null;
}) {
  const pantones = product.colorPantones?.length
    ? product.colorPantones.map((c) => c.code)
    : [product.pantone];
  const facts: Array<[DictionaryKey, string | null]> = [
    [
      "productWork.code",
      [product.sku, product.sankhyaCode].filter(Boolean).join(" · "),
    ],
    ["productWork.ean", product.ean ?? null],
    ["productWork.brand", product.brand ?? null],
    ["productWork.material", product.material],
    [
      "artBrief.col.colors",
      [product.color, ...pantones].filter(Boolean).join(" · "),
    ],
    [
      "artBrief.piece",
      size(product.lengthCm, product.widthCm, product.heightCm),
    ],
    [
      "productWork.pack",
      size(product.packLengthCm, product.packWidthCm, product.packHeightCm),
    ],
    [
      "artBrief.box",
      size(product.boxLengthCm, product.boxWidthCm, product.boxHeightCm),
    ],
    [
      "productWork.perBox",
      product.masterBoxQty || product.innerBoxQty
        ? t("artBrief.perBox", {
            master: String(product.masterBoxQty ?? "—"),
            inner: String(product.innerBoxQty ?? "—"),
          })
        : null,
    ],
    [
      "productWork.weight",
      product.netWeightKg
        ? `${product.netWeightKg.toLocaleString(t.intl)} kg`
        : null,
    ],
    [
      "productWork.dun",
      [product.dun14Master, product.dun14Inner].filter(Boolean).join(" · "),
    ],
    [
      "artBrief.col.seal",
      seal === null ? null : t(seal ? "artBrief.seal.yes" : "artBrief.seal.no"),
    ],
  ];
  // Só a descrição que já é pública (vai ao e-commerce), nunca a observação
  // interna.
  const description = product.notesToEcommerce ? product.notes?.trim() : null;
  return (
    <div data-product-work-material={product.id}>
      <Card title={t("productWork.title")}>
        <dl
          className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2 lg:grid-cols-3"
          data-step-product-facts
        >
          {facts.map(([label, value]) =>
            label === "artBrief.col.seal" && !value ? null : (
              <div key={label}>
                <dt className="text-xs text-zinc-500">{t(label)}</dt>
                <dd className="text-zinc-900">
                  {value || (
                    <span className="text-zinc-400">
                      {t("productWork.missing")}
                    </span>
                  )}
                </dd>
              </div>
            ),
          )}
        </dl>
        {description ? (
          <div className="mt-3 text-sm">
            <h4 className="text-xs text-zinc-500">
              {t("productWork.description")}
            </h4>
            <p className="whitespace-pre-line text-zinc-900">{description}</p>
          </div>
        ) : null}
        {manual ? (
          <div
            className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg bg-brand-50 px-3 py-2 text-sm"
            data-work-manual
          >
            <span className="font-medium text-zinc-900">
              {t("identityManual.one")}: {manual.name}
            </span>
            <span className="text-xs text-zinc-600">
              {t("identityManual.work", { layout: manual.layout })}
            </span>
            {manual.href ? (
              <a
                href={manual.href}
                target="_blank"
                rel="noopener"
                className={linkClass}
              >
                {t("identityManual.open")}
              </a>
            ) : (
              <span className="text-xs text-zinc-500">
                {t("identityManual.noFile")}
              </span>
            )}
          </div>
        ) : null}
        {/* Os tipos de foto lado a lado, em miniatura (dono, 30/12/2026). */}
        <div className="mt-4 flex flex-wrap gap-x-6 gap-y-4 border-t border-zinc-100 pt-4">
          {media.length ? (
            media.map((g) => <Files key={g.group} t={t} group={g} />)
          ) : (
            <p className="text-sm text-zinc-500">{t("productWork.noMedia")}</p>
          )}
        </div>
      </Card>
    </div>
  );
}
