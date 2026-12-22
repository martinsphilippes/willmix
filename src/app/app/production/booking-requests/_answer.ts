import type { FreightBooking } from "@/lib/db";
import type { BookingAnswerState } from "@/lib/freight-booking";

/** O texto da situação: na enviada, a resposta do agente de carga. */
export const answerLabel = (
  booking: Pick<FreightBooking, "status" | "declinedAt">,
  answer: BookingAnswerState | null,
  rejected: boolean,
) =>
  booking.status === "draft" && booking.declinedAt
    ? "freightAnswer.state.declined"
    : !answer
      ? `freightBooking.status.${booking.status}`
      : answer === "answer" && rejected
        ? "freightAnswer.state.redo"
        : `freightAnswer.state.${answer}`;

export const answerTone = (
  booking: Pick<FreightBooking, "status" | "declinedAt">,
  answer: BookingAnswerState | null,
  overdue: boolean,
) =>
  overdue || (booking.status === "draft" && booking.declinedAt)
    ? ("danger" as const)
    : answer === "confirmed"
      ? ("success" as const)
      : booking.status === "cancelled"
        ? ("neutral" as const)
        : answer === "review"
          ? ("info" as const)
          : ("warning" as const);
