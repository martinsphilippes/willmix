import "server-only";

import { getStore, type Product } from "@/lib/db";
import { layoutDocumentId } from "@/lib/sankhya-registry";
import { workFileHref, type WorkRef } from "./product-work-material";
import type { LayoutRow } from "./sankhya-registry";

/*
 * O Manual de identidade visual do produto (dono, 02/01/2027;
 * docs/PRODUCT_REGISTRATION.md, "Layouts de embalagem"): é o arquivo (PDF) do
 * layout de embalagem do produto.
 */

export interface ProductManual {
  /** O nome do layout do produto. */
  layout: string;
  /** O arquivo, aberto pelo trabalho; nulo: layout sem o manual. */
  href: string | null;
}

/** Os layouts do Sankhya lidos há pouco: o link que o portal não tem. */
const FRESH_MS = 5 * 60 * 1000;
let copy: { at: number; rows: LayoutRow[] } | null = null;

async function layoutOf(
  code: string,
): Promise<{ name: string; link: string | null } | null> {
  const [own] = await getStore().list("packaging_layouts", {
    filter: { sankhyaCode: code },
    limit: 1,
  });
  if (own?.link) return { name: own.name, link: own.link };
  if (!copy || Date.now() - copy.at > FRESH_MS) {
    const { listLayouts } = await import("./sankhya-registry");
    // Fora do ar também conta: a tela do trabalho não espera de novo.
    copy = { at: Date.now(), rows: (await listLayouts()).rows };
  }
  return (
    copy.rows.find((l) => l.code === code) ??
    (own ? { name: own.name, link: null } : null)
  );
}

/** O código do layout do produto, com o nome gravado junto. */
async function productLayout(
  product: Pick<Product, "id"> & Partial<Product>,
): Promise<{ code: string; name?: string | null } | null> {
  const requests = await getStore().list("supplier_requests", {
    filter: { productId: product.id },
  });
  const values = requests
    .filter((r) => r.registration?.values?.packageLayout)
    .sort((a, b) =>
      (b.registration!.savedAt ?? "").localeCompare(
        a.registration!.savedAt ?? "",
      ),
    )[0]?.registration?.values;
  if (values?.packageLayout)
    return { code: values.packageLayout, name: values["packageLayout:name"] };
  if (product.packageLayoutCode)
    return { code: product.packageLayoutCode, name: product.packageLayoutName };
  if (!product.sankhyaCode) return null;
  const { sankhyaLayout } = await import("./service-order");
  return sankhyaLayout(product as Product);
}

/**
 * O manual do layout do produto, para a agência: o layout é o do Cadastrar
 * produto mais recente dele ou, sem ele, o da ficha ou o do Sankhya; o arquivo
 * abre pelo trabalho (`?work=`), como as fotos. Nulo: produto sem layout.
 */
export async function productManual(
  product: Pick<Product, "id"> & Partial<Product>,
  work: WorkRef,
): Promise<ProductManual | null> {
  try {
    const found = await productLayout(product);
    if (!found) return null;
    const layout = await layoutOf(found.code);
    const link = layout?.link ?? null;
    const documentId = layoutDocumentId(link);
    const doc = documentId
      ? await getStore().get("documents", documentId)
      : null;
    return {
      layout: layout?.name || found.name || found.code,
      href: doc
        ? // O link vem do Sankhya: só o arquivo do cadastro de layouts abre
          // pelo trabalho, nunca o documento de um pedido.
          doc.orderId || doc.requestId || doc.type !== "art"
          ? null
          : workFileHref(work, doc.id)
        : !documentId && link && /^https?:\/\//i.test(link)
          ? link
          : null,
    };
  } catch (error) {
    // Sem o manual, o trabalho continua (como as fotos do produto).
    console.error("productManual", product.id, error);
    return null;
  }
}
