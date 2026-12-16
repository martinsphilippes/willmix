import type { Translate } from "@/i18n";
import type { BookingItemVideoLabels } from "@/components/booking-item-video";

/** Textos da célula Vídeo do item (tela da Wellmix e do parceiro). */
export const bookingVideoLabels = (t: Translate): BookingItemVideoLabels => ({
  add: t("bookingLots.video.add"),
  open: t("bookingLots.video.open"),
  replace: t("bookingLots.video.replace"),
  remove: t("bookingLots.video.remove"),
  preparing: t("bookingLots.video.preparing"),
  uploading: t("bookingLots.video.uploading"),
  notVideo: t("bookingLots.video.notVideo"),
  tooBig: t("bookingLots.video.tooBig"),
  tooLong: t("bookingLots.video.tooLong"),
  failed: t("bookingLots.video.failed"),
});
