import { redirect } from "next/navigation";

/*
 * Um lote da importação genérica (saiu em 21/12/2026, D7a de
 * docs/LIMPEZA_GO_LIVE.md): o endereço antigo leva à importação de produtos,
 * que lista os lotes da ficha técnica.
 */
export default function ImportBatchMovedPage() {
  redirect("/app/products/import");
}
