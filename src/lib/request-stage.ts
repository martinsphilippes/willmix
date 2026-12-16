import type { Request } from "@/lib/db/schema";

/**
 * Trade Sales e Vendas TS (dono, 16/12/2026; docs/FLOW_MENU.md, "Vendas TS"):
 * a lista de encomendas em duas telas para a Wellmix. Trade Sales
 * (`/app/requests`, em Vendas) fica com os rascunhos e o que espera o cliente
 * confirmar; Vendas TS (`/app/sales-ts`, em Compras, abaixo da Reposição)
 * recebe o pedido que o cliente confirmou (e a encomenda aberta pelo próprio
 * cliente). A cotação continua nascendo sozinha na confirmação. O cliente vê
 * tudo junto em Encomendas, como antes.
 */
export type RequestsStage = "trade" | "confirmed";

export const SALES_TS_PATH = "/app/sales-ts";

export const REQUESTS_STAGE_PATH: Record<RequestsStage, string> = {
  trade: "/app/requests",
  confirmed: SALES_TS_PATH,
};

export const requestsStageOf = (value: unknown): RequestsStage =>
  value === "confirmed" ? "confirmed" : "trade";

/** O pedido ainda é do Trade Sales: espera o cliente confirmar. */
export const inTradeStage = (r: Pick<Request, "status">) =>
  r.status === "AWAITING_CUSTOMER";

/** A encomenda aparece na tela da etapa (Trade Sales ou Vendas TS). */
export const inRequestsStage = (
  stage: RequestsStage,
  r: Pick<Request, "status">,
) => (stage === "trade" ? inTradeStage(r) : !inTradeStage(r));
