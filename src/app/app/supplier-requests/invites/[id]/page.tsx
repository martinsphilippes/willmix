import { redirect } from "next/navigation";

/*
 * O convite de book concorrente saiu (dono, 21/12/2026, D6a de
 * docs/LIMPEZA_GO_LIVE.md). O endereço de um convite (avisos e e-mails já
 * enviados) leva à Pre-order (Wellmix) ou às Consultas (parceiro).
 */
export default function BookingInviteAnswerMovedPage() {
  redirect("/app/supplier-requests");
}
