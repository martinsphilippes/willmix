import { redirect } from "next/navigation";

/*
 * O convite de book concorrente saiu (dono, 21/12/2026, D6a de
 * docs/LIMPEZA_GO_LIVE.md). A lista antiga dos convites leva à Pre-order
 * (Wellmix) ou às Consultas (parceiro), no mesmo endereço.
 */
export default function BookingInvitesMovedPage() {
  redirect("/app/supplier-requests");
}
