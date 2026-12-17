import type { Metadata } from "next";
import { WellmixLogo } from "@/components/brand";
import { getT } from "@/i18n/server";
import type { DictionaryKey } from "@/i18n/dictionaries";
import {
  productGalleryFiles,
  readGalleryToken,
} from "@/lib/services/product-gallery";

/*
 * Imagens do produto por link público (dono, 17/12/2026): o "Link Artwork" do
 * PDF e do Excel do contrato. Sem login; o link é assinado pelo servidor
 * (src/lib/services/product-gallery.ts) e só abre as imagens daquele produto
 * naquele pedido.
 */

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return {
    title: t("productGallery.title"),
    robots: { index: false, follow: false },
  };
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return "";
  }
}

export default async function ProductGalleryPage({
  params,
}: PageProps<"/imagens/[token]">) {
  const t = await getT();
  const { token: raw } = await params;
  const token = safeDecode(raw);
  const found = readGalleryToken(token);
  const gallery = found
    ? await productGalleryFiles(found.orderId, found.productId)
    : null;
  return (
    <main className="mx-auto max-w-6xl space-y-6 p-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <WellmixLogo />
        {gallery?.productName ? (
          <div className="text-right">
            <h1 className="text-xl font-semibold text-zinc-900">
              {gallery.productName}
            </h1>
            <p className="text-sm text-zinc-600">
              {t("productGallery.order", { n: String(gallery.orderNumber) })}
            </p>
          </div>
        ) : null}
      </header>
      {!gallery ? (
        <p className="text-sm text-zinc-700">{t("productGallery.invalid")}</p>
      ) : !gallery.files.length ? (
        <p className="text-sm text-zinc-700">{t("productGallery.empty")}</p>
      ) : (
        <ul
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
          data-product-gallery
        >
          {gallery.files.map(({ document: doc, source }) => {
            const href = `/imagens/${encodeURIComponent(token)}/${doc.id}`;
            const mime = doc.mime.toLowerCase();
            return (
              <li
                key={doc.id}
                className="overflow-hidden rounded-xl border border-zinc-200 bg-white"
                data-product-gallery-file={source}
              >
                <a href={href} target="_blank" rel="noreferrer">
                  {mime.startsWith("image/") ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={href}
                      alt={doc.name}
                      loading="lazy"
                      className="h-64 w-full bg-zinc-50 object-contain"
                    />
                  ) : mime.startsWith("video/") ? (
                    <video
                      src={href}
                      controls
                      preload="metadata"
                      className="h-64 w-full bg-black"
                    />
                  ) : (
                    <span className="flex h-64 items-center justify-center bg-zinc-50 text-sm font-medium text-zinc-700">
                      PDF
                    </span>
                  )}
                </a>
                <div className="flex items-center justify-between gap-2 p-2 text-xs text-zinc-600">
                  <span className="truncate" title={doc.name}>
                    {t(`productGallery.source.${source}` as DictionaryKey)}
                  </span>
                  <a
                    href={`${href}?download=1`}
                    className="font-medium text-brand-700 underline"
                  >
                    {t("productGallery.download")}
                  </a>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
