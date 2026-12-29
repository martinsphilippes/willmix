import { redirect } from "next/navigation";

/*
 * A importação genérica de planilhas (parceiros, produtos, itens de sourcing
 * e linhas) saiu (dono, 21/12/2026, D7a de docs/LIMPEZA_GO_LIVE.md):
 * parceiros, clientes e produtos vêm do Sankhya toda noite e as Linhas
 * saíram em 03/12/2026. Fica a importação de produtos (ficha técnica); o
 * endereço antigo leva para lá.
 */
export default function ImportMovedPage() {
  redirect("/app/products/import");
}
