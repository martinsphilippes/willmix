import { Suspense } from "react";
import type { Translate } from "@/i18n";
import type { DictionaryKey } from "@/i18n/dictionaries";
import type { Order, Product, User } from "@/lib/db";
import { MULTI_NAME_SEPARATOR } from "@/lib/product-registration";
import {
  productServiceOrder,
  type ServiceOrder,
} from "@/lib/services/service-order";
import { isImage, isVideo } from "@/lib/product-media";
import type { WorkMediaGroup } from "@/lib/services/product-work-material";
import type { ProductManual } from "@/lib/services/layout-manual";
import { Badge, Card, cx, formatDate, formatMoney, linkClass } from "./ui";

/*
 * Dados e fotos do produto na tela do trabalho da agência (dono,
 * 23/12/2026; docs/AGENCY_POOL.md), com os dados da ordem de serviço do
 * marketing (dono, 31/12/2026; docs/ARTWORK.md). Nunca o preço de compra nem o
 * nome do fornecedor.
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

/** Medidas do Sankhya, em metros: altura × largura × espessura. */
const meters = (...v: Array<string | undefined>) =>
  v.some(Boolean) ? `${v.map((n) => n ?? "—").join(" × ")} m` : null;

function Facts({
  t,
  product,
  seal,
  order,
}: {
  t: Translate;
  product: Product;
  seal: boolean | null;
  /** Nulo enquanto o cadastro do Sankhya não chegou. */
  order: ServiceOrder | null;
}) {
  const v = order?.values ?? {};
  const pantones = product.colorPantones?.length
    ? product.colorPantones.map((c) => c.code)
    : [product.pantone];
  // Listas do cadastro ("BAMBU | TECIDO") lidas como texto.
  const list = (text: string | undefined) =>
    text?.split(MULTI_NAME_SEPARATOR).join(" / ") ?? null;
  const yes = (text: string | undefined) =>
    text === "S" || text === "N"
      ? t(text === "S" ? "serviceOrder.yes" : "serviceOrder.no")
      : null;
  const facts: Array<[DictionaryKey, string | null]> = [
    [
      "productWork.code",
      [product.sku, product.sankhyaCode].filter(Boolean).join(" · "),
    ],
    ["serviceOrder.description", v.descrPt ?? product.name],
    ["productWork.ean", product.ean ?? null],
    ["serviceOrder.innerEan", v.dunInner ?? product.dun14Inner ?? null],
    ["serviceOrder.lot", order?.lot ?? null],
    [
      "serviceOrder.service",
      [v.packageType, v.packageStatus].filter(Boolean).join(" · "),
    ],
    [
      "serviceOrder.price",
      order?.price
        ? formatMoney(order.price.amount, order.price.currency, t)
        : null,
    ],
    ["productWork.brand", v.brandWellmix ?? v.brand ?? product.brand ?? null],
    ["serviceOrder.composition", list(v.composition) ?? product.material],
    ["serviceOrder.colors", list(v.requestedColor) ?? product.color],
    [
      "serviceOrder.pantone",
      list(v.pantone) ?? pantones.filter(Boolean).join(" · "),
    ],
    ["serviceOrder.piecesPerPackage", v.piecesPerPackage ?? null],
    ["serviceOrder.piecesPerDisplay", v.piecesPerDisplay ?? null],
    ["serviceOrder.assortment", v.assortmentQty ?? null],
    [
      "serviceOrder.pieceMeasures",
      meters(v.height, v.width, v.depth) ??
        size(product.heightCm, product.widthCm, product.lengthCm),
    ],
    [
      "serviceOrder.packMeasures",
      meters(v.packHeight, v.packWidth, v.packDepth) ??
        size(product.packHeightCm, product.packWidthCm, product.packLengthCm),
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
    ["serviceOrder.dunMaster", product.dun14Master ?? null],
    ["serviceOrder.power", v.powerType ?? null],
    ["serviceOrder.battery", v.batteryType ?? null],
    ["serviceOrder.batteryQty", v.batteryQty ?? null],
    ["serviceOrder.accessoryPower", v.accessoryPowerType ?? null],
    ["serviceOrder.accessoryBattery", v.accessoryBatteryType ?? null],
    ["serviceOrder.accessoryBatteryQty", v.accessoryBatteryQty ?? null],
    ["serviceOrder.sound", yes(v.sound)],
    ["serviceOrder.light", yes(v.light)],
    ["serviceOrder.movement", yes(v.movement)],
    ["serviceOrder.certNumber", v.certNumber ?? null],
    ["serviceOrder.certRegistration", v.certRegistration ?? null],
    [
      "serviceOrder.certValidUntil",
      v.certValidUntil ? formatDate(v.certValidUntil, t) : null,
    ],
    ["serviceOrder.certAnatelHomolog", v.certAnatelHomolog ?? null],
    ["serviceOrder.certAnatel", v.certAnatel ?? null],
    ["serviceOrder.country", v.country ?? null],
    ["serviceOrder.trackId", order?.trackId ?? null],
    ["serviceOrder.sankhyaNumber", order?.sankhyaNumber ?? null],
    [
      "artBrief.col.seal",
      seal === null ? null : t(seal ? "artBrief.seal.yes" : "artBrief.seal.no"),
    ],
  ];
  const texts: Array<[DictionaryKey, string | null | undefined]> = [
    ["serviceOrder.characteristics", v.descrSale],
    ["serviceOrder.importedBy", order?.importedBy],
  ];
  return (
    <div data-service-order={order ? "ready" : "loading"}>
      <dl
        className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2 lg:grid-cols-4"
        data-step-product-facts
      >
        {facts.map(([label, value]) =>
          label === "artBrief.col.seal" && !value ? null : (
            <div key={label} data-service-fact={label}>
              <dt className="text-xs text-zinc-500">{t(label)}</dt>
              <dd className="break-words text-zinc-900">
                {value || (
                  <span className="text-zinc-400">
                    {t(order ? "productWork.missing" : "serviceOrder.loading")}
                  </span>
                )}
              </dd>
            </div>
          ),
        )}
      </dl>
      {texts.map(([label, value]) =>
        value ? (
          <div key={label} className="mt-3 text-sm" data-service-fact={label}>
            <h4 className="text-xs text-zinc-500">{t(label)}</h4>
            <p className="whitespace-pre-line text-zinc-900">{value}</p>
          </div>
        ) : null,
      )}
    </div>
  );
}

async function ServiceOrderFacts({
  t,
  user,
  product,
  seal,
  work,
}: {
  t: Translate;
  user: User;
  product: Product;
  seal: boolean | null;
  work: { order?: Order | null; agencyId?: string | null };
}) {
  const order = await productServiceOrder(user, product, work);
  return <Facts t={t} product={product} seal={seal} order={order} />;
}

/** O Manual de identidade visual do layout do produto, para quem faz a arte. */
export function ManualFile({
  t,
  manual,
}: {
  t: Translate;
  /** Nulo: o produto não tem layout no cadastro. */
  manual: ProductManual | null;
}) {
  if (!manual)
    return (
      <p className="text-sm text-zinc-500" data-manual-file="no-layout">
        {t("identityManual.noLayout")}
      </p>
    );
  return (
    <div
      className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm"
      data-manual-file={manual.href ? "open" : "no-file"}
    >
      <span className="text-zinc-900">
        {t("identityManual.layout")}{" "}
        <span data-no-translate>{manual.layout}</span>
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
        <span className="text-zinc-500">{t("identityManual.noFile")}</span>
      )}
    </div>
  );
}

export function ProductWorkMaterial({
  t,
  user,
  work,
  product,
  media,
  seal = null,
  manual = null,
}: {
  t: Translate;
  user: User;
  /** O trabalho: o pedido, ou a agência da atualização do produto. */
  work: { order?: Order | null; agencyId?: string | null };
  product: Product;
  /** De `productWorkMedia`, com os endereços do trabalho. */
  media: WorkMediaGroup[];
  /** A arte leva o selo da certificação (nulo: não se aplica). */
  seal?: boolean | null;
  /** O manual do layout do produto; sem ele, a tela o mostra em outro quadro. */
  manual?: ProductManual | null;
}) {
  // Só a descrição que já é pública (vai ao e-commerce), nunca a observação
  // interna.
  const description = product.notesToEcommerce ? product.notes?.trim() : null;
  return (
    <div data-product-work-material={product.id}>
      <Card title={t("productWork.title")}>
        {/* O cadastro vem do Sankhya: a tela abre com o do portal e completa. */}
        <Suspense
          fallback={<Facts t={t} product={product} seal={seal} order={null} />}
        >
          <ServiceOrderFacts
            t={t}
            user={user}
            product={product}
            seal={seal}
            work={work}
          />
        </Suspense>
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
            className="mt-3 rounded-lg bg-brand-50 px-3 py-2"
            data-work-manual
          >
            <div className="text-xs font-medium text-zinc-600">
              {t("identityManual.one")}
            </div>
            <ManualFile t={t} manual={manual} />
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
