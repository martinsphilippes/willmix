import { redirect } from "next/navigation";

/*
 * A ficha do fornecedor em Fornecedores saiu (dono, 21/12/2026, D7a de
 * docs/LIMPEZA_GO_LIVE.md): o endereço antigo (avisos, Estratégia, links
 * guardados) leva à ficha de Parceiros, com as famílias, as condições e o
 * acesso.
 */
const ID = /^[A-Za-z0-9_-]{1,64}$/;

export default async function SupplierMovedPage({
  params,
}: PageProps<"/app/suppliers/[id]">) {
  const { id } = await params;
  redirect(ID.test(id) ? `/app/parties/${id}` : "/app/parties?type=supplier");
}
