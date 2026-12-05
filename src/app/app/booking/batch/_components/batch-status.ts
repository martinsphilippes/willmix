import type { Tone } from "@/components/ui";
import type { BookingBatchBookStatus } from "@/lib/booking-batch";
import type { BookingBatchStatus } from "@/lib/db/schema";

export const BATCH_STATUS_TONE: Record<BookingBatchStatus, Tone> = {
  ready: "info",
  running: "warning",
  done: "success",
  cancelled: "neutral",
};

export const BATCH_BOOK_TONE: Record<BookingBatchBookStatus, Tone> = {
  pending: "neutral",
  running: "warning",
  done: "success",
  error: "danger",
  skipped: "neutral",
};
