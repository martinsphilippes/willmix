import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { requireScreen } from "@/lib/auth/guard";
import { isWellmix } from "@/lib/auth/permissions";
import { getT } from "@/i18n/server";
import { FLOW_ORDERS_HREF, usesFlowOrders } from "@/lib/flow";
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
 * Pedido → Pedidos; o endereço antigo leva para lá com os mesmos filtros.
 */
export default async function OrdersPage({
  searchParams,
}: PageProps<"/app/orders">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  requireScreen(user, "orders");
  const params = await searchParams;
  if (usesFlowOrders(user, isWellmix(user))) {
    const query = new URLSearchParams({ tab: "list" });
    for (const [k, v] of Object.entries(params))
      if (typeof v === "string" && k !== "tab") query.set(k, v);
    redirect(`${FLOW_ORDERS_HREF}?${query.toString()}`);
  }
  const t = await getT();
  return (
    <>
      <PageHeader
        help={{ body: "help.orders.body" }}
        t={t}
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
