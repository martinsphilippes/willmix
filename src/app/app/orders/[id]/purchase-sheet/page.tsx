import { redirect } from "next/navigation";

/*
 * A ficha de compra do pedido (planilha COMPRAS da Preparação) saiu (dono,
 * 21/12/2026, D7b de docs/LIMPEZA_GO_LIVE.md): não nasce mais nos pedidos e
 * os dados técnicos ficam no Relatório de inspeção. O endereço antigo
 * (avisos e links guardados) leva ao pedido.
 */
const ID = /^[A-Za-z0-9_-]{1,64}$/;

export default async function PurchaseSheetMovedPage({
  params,
}: PageProps<"/app/orders/[id]/purchase-sheet">) {
  const { id } = await params;
  redirect(ID.test(id) ? `/app/orders/${id}` : "/app/orders");
}
