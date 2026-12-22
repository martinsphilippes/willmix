import type { Translate } from "@/i18n";
import type { WantedProductLabels } from "./wanted-product-search";

/** Textos do produto novo por foto na TS (docs/WANTED_PRODUCTS.md). */
export const wantedProductLabels = (t: Translate): WantedProductLabels => ({
  modes: t("wantedProduct.modes"),
  byCatalog: t("wantedProduct.byCatalog"),
  byPhoto: t("wantedProduct.byPhoto"),
  byPhotoHint: t("wantedProduct.byPhotoHint"),
  photo: t("wantedProduct.photo"),
  photoHint: t("wantedProduct.photoHint"),
  changePhoto: t("wantedProduct.changePhoto"),
  searching: t("wantedProduct.searching"),
  matches: t("wantedProduct.matches"),
  pick: t("wantedProduct.pick"),
  samePhoto: t("wantedProduct.samePhoto"),
  noMatches: t("wantedProduct.noMatches"),
  aiOff: t("wantedProduct.aiOff"),
  aiFailed: t("wantedProduct.aiFailed"),
  failed: t("wantedProduct.failed", { error: "{error}" }),
  name: t("wantedProduct.name"),
  nameHint: t("wantedProduct.nameHint"),
  namePlaceholder: t("wantedProduct.namePlaceholder"),
});
