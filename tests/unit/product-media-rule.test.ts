import { execSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { PHOTO_KINDS, TABLES } from "@/lib/db/schema";
import { INSPECTION_UPLOAD_SLOTS } from "@/lib/inspection-sheet";
import {
  EXPECTED_GROUPS,
  MASTER_PHOTOS,
  MASTER_PHOTO_KIND,
  OUTSIDE_MASTER,
  INSPECTION_SLOT_GROUP,
  MEDIA_GROUPS,
  MEDIA_SOURCES,
  PHOTO_KIND_GROUP,
  STEP_KEY_GROUP,
} from "@/lib/product-media";
import { SAMPLE_MEDIA_KEYS } from "@/lib/purchase-lanes";
import * as texts from "@/i18n/modules/product-media";

/*
 * Nenhuma imagem ou vídeo do produto se perde no processo (dono, 23/12/2026;
 * docs/PRODUCT_MEDIA.md). Ponto novo de envio, ou coluna nova que guarda um
 * arquivo: se é do produto, `productMedia` tem de lê-lo; se não é, a razão
 * entra aqui.
 */

/** Quem grava arquivo: "produto" (a coleção lê) ou por que não é do produto. */
const UPLOADS: Record<string, string> = {
  "src/app/app/actions.ts": "produto",
  "src/app/app/actions/artwork.ts": "produto",
  "src/app/app/actions/catalog.ts": "produto",
  "src/app/app/actions/commercial-photo-request.ts": "produto",
  "src/app/app/actions/commercial-photo.ts": "produto",
  "src/app/app/actions/customer-payment.ts": "comprovante",
  "src/app/app/actions/divergence-lots.ts": "produto",
  "src/app/app/actions/freight-booking.ts": "documento do frete",
  "src/app/app/actions/import-flow.ts": "documento de embarque",
  "src/app/app/actions/inspection-sheet.ts": "produto",
  "src/app/app/actions/order-shipping.ts": "produto",
  "src/app/app/actions/receiving.ts": "lacre, container, RIC e devolução",
  "src/app/app/actions/sales-orders.ts": "nota e comprovante",
  "src/app/app/actions/sample-flow.ts": "produto",
  "src/app/app/actions/shipping-docs.ts": "documento de embarque",
  "src/app/app/actions/sourcing.ts": "produto",
  "src/lib/services/booking-lots.ts": "produto",
  "src/lib/services/compliance.ts": "certificado",
  "src/lib/services/die-cut-step.ts": "produto",
  "src/lib/services/documents.ts": "a peça de envio",
  "src/lib/services/freight-tariff.ts": "tabela de frete",
  "src/lib/services/gp-book.ts": "produto",
  "src/lib/services/identity-manuals.ts": "manual de identidade visual",
  "src/lib/services/layout-files.ts": "PDF do layout, do cadastro de layouts",
  "src/lib/services/marketing.ts": "produto",
  "src/lib/services/messages.ts": "conversa do pedido ou da empresa",
  "src/lib/services/order-signature.ts": "contrato assinado",
  "src/lib/services/portfolio.ts": "visita ao cliente",
  "src/lib/services/product-chat.ts": "produto",
  "src/lib/services/product-sheet-import.ts": "produto",
  "src/lib/services/purchase-quote.ts": "produto",
  "src/lib/services/purchase-sheet.ts": "produto",
  "src/lib/services/quote-negotiation.ts": "produto",
  "src/lib/services/quote-sampling.ts": "produto",
  "src/lib/services/selection-draft.ts": "produto",
  "src/lib/services/selection-groups.ts": "produto",
  "src/lib/services/sheet-reading.ts": "produto",
  "src/lib/services/sourcing.ts": "produto",
  "src/lib/services/step-bulk-fill.ts": "produto",
  "src/lib/services/supplier-payment.ts": "comprovante",
  "src/lib/services/supplier-request-negotiation.ts": "produto",
  "src/lib/services/supplier-request-product.ts": "produto",
  "src/lib/services/supplier-request-sampling.ts": "produto",
  "src/lib/services/supplier-request-terms.ts": "produto",
  "src/lib/services/trade-plan.ts": "atividade de trade no cliente",
  "src/lib/services/wanted-product.ts": "produto",
};

/** Colunas que guardam arquivo. */
const COLUMNS: Record<string, string> = {};
const reason = (why: string, ...columns: string[]) => {
  for (const c of columns) COLUMNS[c] = why;
};
reason(
  "produto",
  "requests.wantedPhotoId",
  "order_items.commercialPhotoIds",
  "requirements.documentId",
  "product_photos.documentId",
  "products.primaryPhotoDocumentId",
  "measurements.photoDocumentId",
  "product_variants.photoDocumentId",
  "marketing_kits.previewDocumentIds",
  "marketing_kits.releasedDocumentIds",
  "sheet_readings.documentId",
  "product_chat_messages.attachmentDocumentId",
  "real_media.documentIds",
  "showroom_receipts.documentId",
  "inspection_sheets.photos",
  "art_issues.documentId",
  "art_issues.fixDocumentId",
  "commercial_photo_requests.documentId",
  "commercial_photo_requests.photoId",
  "booking_items.photoDocumentId",
  "booking_items.extraPhotoDocumentIds",
  "booking_items.videoDocumentId",
  "booking_items.artDocumentId",
  "supplier_product_sheets.scalePhotoDocumentId",
);
reason(
  "aponta para um arquivo já lido em outra tabela",
  "documents.previousDocumentId",
  "sourcing_items.primaryPhotoDocumentId",
  "product_photos.derivedFromPhotoId",
  "purchase_snapshots.photoDocumentIds",
);
reason(
  "a busca no site ou a leitura por IA usa uma foto já do produto",
  "ai_suggestions.imageDocumentId",
);
reason(
  "cartão de visita do fornecedor",
  "manufacturer_cards.documentId",
  "booking_items.cardDocumentId",
);
reason(
  "container e lacre do pedido inteiro",
  "receivings.sealPhotoDocumentId",
  "receivings.containerPhotoDocumentIds",
  "receivings.ricDocumentId",
  "receivings.containerReturnDocumentId",
);
reason(
  "espera a validação da agência; validada, entra pelo pedido",
  "agency_reviews.documentId",
);
reason(
  "documento, comprovante, planilha ou visita",
  "product_lines.manualDocumentId",
  "identity_manuals.documentId",
  "payments.proofDocumentId",
  "penalties.evidenceDocumentId",
  "import_batches.fileDocumentId",
  "certifications.documentId",
  "customer_attendances.documentIds",
  "trade_activities.documentIds",
  "freight_tariffs.fileDocumentId",
  "messages.attachmentDocumentId",
  "shipping_docs.documentId",
  "sales_orders.invoiceDocumentId",
  "sales_orders.proofDocumentId",
  "sales_orders.freightProofDocumentId",
  "sales_returns.invoiceDocumentId",
  "import_steps.documentId",
  "freight_bookings.packingListDocumentId",
  "freight_bookings.invoiceDocumentId",
  "freight_bookings.blDocumentId",
  "booking_lots.fileDocumentId",
  "commission_payments.documentId",
  "commission_events.documentId",
);
reason("quem assistiu ao vídeo", "video_watches.documentId");

describe("fotos e vídeos do produto: nada fica fora do mapa", () => {
  it("todo ponto de envio está classificado", () => {
    const files = execSync(
      String.raw`grep -rlE "(uploadDocument|storePhotoDocument|registerUploaded\w*|addPhotos)\(" src --include=*.ts --include=*.tsx`,
    )
      .toString()
      .split("\n")
      .filter(Boolean)
      .sort();
    expect(files).toEqual(Object.keys(UPLOADS).sort());
  });

  it("toda coluna que guarda arquivo está classificada", () => {
    const found = Object.entries(TABLES).flatMap(([table, def]) =>
      Object.keys(def.columns)
        .filter((c) => /documentIds?$|photoIds?$|^photos$/i.test(c))
        .map((c) => `${table}.${c}`),
    );
    expect(found.filter((c) => !COLUMNS[c])).toEqual([]);
    expect(Object.keys(COLUMNS).filter((c) => !found.includes(c))).toEqual([]);
  });

  it("toda foto da inspeção, da amostra e do cadastro tem o seu tipo", () => {
    for (const slot of INSPECTION_UPLOAD_SLOTS)
      expect(INSPECTION_SLOT_GROUP[slot.key], slot.key).toBeTruthy();
    for (const key of SAMPLE_MEDIA_KEYS)
      expect(STEP_KEY_GROUP[key], key).toBeTruthy();
    for (const kind of PHOTO_KINDS)
      expect(PHOTO_KIND_GROUP[kind], kind).not.toBeUndefined();
    // Ficha mestre, outros esperados e fora da ficha: um tipo num lugar só.
    const split = [...MASTER_PHOTOS, ...EXPECTED_GROUPS, ...OUTSIDE_MASTER];
    expect(split.every((g) => MEDIA_GROUPS.includes(g))).toBe(true);
    expect(new Set(split).size).toBe(split.length);
    // O envio à mão da ficha grava num tipo que conta para ela.
    for (const g of MASTER_PHOTOS) {
      const kind = MASTER_PHOTO_KIND[g];
      if (kind) expect(PHOTO_KIND_GROUP[kind]).toBe(g);
    }
  });

  it("todo tipo e toda etapa têm nome nas três línguas", () => {
    for (const lang of [texts.pt, texts.en, texts.zh] as Array<
      Record<string, string>
    >) {
      for (const g of MEDIA_GROUPS)
        expect(lang[`productMedia.group.${g}`]).toBeTruthy();
      for (const s of MEDIA_SOURCES)
        expect(lang[`productMedia.source.${s}`]).toBeTruthy();
    }
  });
});
