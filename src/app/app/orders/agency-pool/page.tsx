import { redirect } from "next/navigation";
import { AGENCY_POOL_HREF } from "@/lib/assign-href";

/*
 * Endereço antigo do Bolsão das agências: os trabalhos ficam na aba
 * Pendências do passo Artwork (dono, 23/12/2026; docs/AGENCY_POOL.md). Os
 * avisos enviados antes ainda trazem este endereço.
 */
export default function AgencyPoolPage() {
  redirect(AGENCY_POOL_HREF);
}
