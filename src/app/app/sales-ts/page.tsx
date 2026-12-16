import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { isWellmix } from "@/lib/auth/permissions";
import { RequestsList } from "../requests/_list/requests-list";

/**
 * Vendas TS (dono, 16/12/2026; docs/FLOW_MENU.md, "Vendas TS"): o pedido do
 * Trade Sales que o cliente confirmou, em Compras, abaixo da Reposição. A
 * mesma lista de Trade Sales, só com o confirmado (src/lib/request-stage.ts).
 * O cliente segue com tudo em Encomendas.
 */
export default async function SalesTsPage({
  searchParams,
}: PageProps<"/app/sales-ts">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!isWellmix(user)) redirect("/app/requests");
  return <RequestsList searchParams={searchParams} stage="confirmed" />;
}
