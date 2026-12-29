import { redirect } from "next/navigation";

/*
 * O pedido de compra em lista da ficha do fornecedor saiu com ela (dono,
 * 21/12/2026, D7a de docs/LIMPEZA_GO_LIVE.md): o endereço antigo leva ao
 * pedido.
 */
const ID = /^[A-Za-z0-9_-]{1,64}$/;

export default async function SupplierOrderMovedPage({
  params,
}: PageProps<"/app/suppliers/[id]/orders/[orderId]">) {
  const { orderId } = await params;
  redirect(ID.test(orderId) ? `/app/orders/${orderId}` : "/app/orders");
}
