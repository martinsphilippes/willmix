import { redirect } from "next/navigation";

/*
 * A lista de Fornecedores com a conta de cada um saiu (dono, 21/12/2026, D7a
 * de docs/LIMPEZA_GO_LIVE.md: duas fichas do mesmo fornecedor). O endereço
 * antigo leva à aba Fornecedor de Parceiros; o que falta pagar fica em
 * Contas a pagar e a avaliação segue em /app/suppliers/scorecard.
 */
export default function SuppliersMovedPage() {
  redirect("/app/parties?type=supplier");
}
