import "server-only";

import { getStore, type Order } from "@/lib/db";

/*
 * Pedido de importação (docs/INQUIRY_ORDER.md, seção 13): o pedido que nasceu
 * pela tela de criação do pedido da Consulta guarda os dados do pedido em
 * `orders.importTerms`; o pedido de uma entrega da programação não os tem (são
 * do pedido pai). Para o Sankhya, os dois só vão como pedido de importação
 * (`buildImportNote`, com os dados do pedido): nunca pela nota genérica do
 * adaptador nem pelas regras de Processos.
 */

/**
 * O pedido que guarda os dados do pedido de importação: o próprio, ou o pai
 * da entrega. Nulo: não é pedido de importação.
 */
export async function importOrderOf(
  order: Pick<Order, "importTerms" | "parentOrderId"> | null | undefined,
): Promise<Order | null> {
  if (!order) return null;
  if (order.importTerms) return order as Order;
  if (!order.parentOrderId) return null;
  const parent = await getStore().get("orders", order.parentOrderId);
  return parent?.importTerms ? parent : null;
}

/** Motivo gravado quando um caminho genérico encontra um pedido de importação. */
/** Motivo gravado quando uma regra de Processos mandaria o pedido de importação para outra TOP. */
export const IMPORT_ORDER_NO_ADVANCE =
  "pedido de importação: a etapa não passa pela TOP no Sankhya (o pedido fica na TOP em que nasceu)";

export const IMPORT_ORDER_ONLY =
  "pedido de importação: só vai ao Sankhya pela tela de criação do pedido (Enviar ao Sankhya de novo)";
