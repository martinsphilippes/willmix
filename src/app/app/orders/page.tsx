import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { requireScreen } from "@/lib/auth/guard";
import { isWellmix } from "@/lib/auth/permissions";
import { getT } from "@/i18n/server";
import { AGENCY_POOL_HREF } from "@/lib/assign-href";
import {
  FLOW_ORDERS_HREF,
  ordersTabStep,
  stepHref,
  usesFlowOrders,
} from "@/lib/flow";
import { PageHeader } from "@/components/ui";
import { CreateOrderButton } from "@/components/create-order-button";
import { OrdersViewToggle } from "@/components/orders-view-toggle";
import { OrdersList } from "./_list/orders-list";

/*
 * Pedidos: todos os pedidos (em andamento, bloqueados, concluídos e
 * cancelados, este com a etapa em que parou) e, para a Wellmix, também as
 * solicitações que ainda não viraram pedido. Filtro em todas as colunas.
 *
 * Uma tela só de pedidos (dono, 17/12/2026): quem tem o passo Pedidos no
 * menu (a Wellmix e o fornecedor) vê esta lista na aba "Todos os pedidos" de
 * Pedido → Pedidos; os outros parceiros, na mesma aba do passo deles (dono,
 * 23/12/2026). O endereço antigo leva para lá com os mesmos filtros; a tela
 * daqui é do cliente e do jurídico.
 */
export default async function OrdersPage({
  searchParams,
}: PageProps<"/app/orders">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  requireScreen(user, "orders");
  const params = await searchParams;
  const own = ordersTabStep(user.role);
  if (own || usesFlowOrders(user, isWellmix(user))) {
    // Os filtros da lista antiga que a aba tem: marco, com quem está e
    // situação; nº, produto, cliente e fornecedor viram a busca.
    const query = new URLSearchParams({ tab: "list" });
    for (const k of ["ph", "w", "st"] as const) {
      const v = params[k];
      if (typeof v === "string" && v) query.set(k, v);
    }
    const text = (["n", "p", "c", "s"] as const)
      .map((k) => params[k])
      .filter((v): v is string => typeof v === "string" && !!v.trim())
      .join(" ");
    if (text) query.set("q", text);
    redirect(`${own ? stepHref(own) : FLOW_ORDERS_HREF}?${query.toString()}`);
  }
  // A agência (dono, 23/12/2026): os pedidos dela ficam no passo Artwork.
  if (user.role === "agency") redirect(`${AGENCY_POOL_HREF}?tab=all`);
  const t = await getT();
  return (
    <>
      <PageHeader
        title={t("orders.title")}
        actions={
          <>
            <OrdersViewToggle view="list" t={t} />
            <CreateOrderButton user={user} t={t} />
          </>
        }
      />
      <OrdersList user={user} params={params} t={t} />
    </>
  );
}
