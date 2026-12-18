import { redirect } from "next/navigation";
import { dieCutHref } from "@/lib/die-cut-step";

/*
 * O quadro Die Cut saiu do portal (dono, 17/12/2026: "deve ser removida
 * definitivamente do portal, não faz sentido nenhum"). O fornecedor envia a
 * faca, a foto em alta, o pedido mínimo e o prazo na tela do pedido no passo
 * Embalagem; o endereço antigo (avisos e e-mails já enviados) só leva até lá,
 * no mesmo produto.
 */
const ID = /^[A-Za-z0-9_-]{1,64}$/;

export default async function DieCutMovedPage({
  params,
  searchParams,
}: PageProps<"/app/orders/[id]/die-cut">) {
  const { id } = await params;
  const item = (await searchParams).item;
  if (!ID.test(id)) redirect("/app/flow/order/art-material");
  redirect(
    dieCutHref(id, typeof item === "string" && ID.test(item) ? item : null),
  );
}
