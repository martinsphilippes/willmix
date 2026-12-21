import { redirect } from "next/navigation";

/*
 * O convite de book concorrente saiu (dono, 21/12/2026, D6a de
 * docs/LIMPEZA_GO_LIVE.md: "acabou"). O item do book segue pela Seleção de
 * itens ("Abrir Pre-order"); o endereço antigo leva para lá.
 */
export default function BookingInviteMovedPage() {
  redirect("/app/booking/selection");
}
