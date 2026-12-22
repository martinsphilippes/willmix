import { renderNewRequest } from "../../_new-request/new-request-screen";

/** A busca de produtos parecidos pela foto (IA) passa do tempo padrão. */
export const maxDuration = 120;

/**
 * TS - Trading Sales (dono, 16/11/2026; docs/REQUEST_SCREENS.md): a Nova
 * solicitação da Wellmix com o tipo de operação TS fixo pela tela.
 */
export default async function TradingSalesRequestPage({
  searchParams,
}: PageProps<"/app/new-request/ts">) {
  return renderNewRequest({ mode: "ts", query: await searchParams });
}
