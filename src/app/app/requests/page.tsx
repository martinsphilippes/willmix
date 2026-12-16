import { RequestsList } from "./_list/requests-list";

/**
 * Trade Sales para a Wellmix (rascunhos e o que espera o cliente confirmar) e
 * Encomendas para o cliente; o confirmado vai para Vendas TS
 * (`/app/sales-ts`; dono, 16/12/2026, src/lib/request-stage.ts).
 */
export default function RequestsPage({
  searchParams,
}: PageProps<"/app/requests">) {
  return <RequestsList searchParams={searchParams} stage="trade" />;
}
