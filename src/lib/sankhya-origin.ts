/*
 * De onde veio o pedido. O pedido que a carga do Sankhya criou (id `snk-…`;
 * docs/SANKHYA_INTEGRACAO.md, seção 9) é espelho do ERP: nasceu lá, o portal
 * não reescreve os itens dele e, por padrão, não manda lembrete de prazo
 * dele (dono, 02/12/2026; docs/REMINDERS.md, seção 4). O pedido que nasceu
 * no portal e foi enviado ao Sankhya tem o track, mas não é deste tipo.
 */
export const fromSankhyaLoad = (order: { id: string }) =>
  order.id.startsWith("snk-");

/**
 * Pedidos do Sankhya fora do portal (dono, 15/12/2026;
 * docs/SANKHYA_INTEGRACAO.md, seção 9.7): o Sankhya deixou de marcar a etapa
 * do pedido pela TOP (a situação vai para um campo próprio, ainda sem de-para
 * com os marcos do portal). Até o de-para existir, os pedidos que a carga
 * criou ficam ocultos (nada é apagado) e a rodada diária não carrega pedidos
 * (só os cadastros). Voltar: a variável `SANKHYA_LOAD_ORDERS=on` na Vercel
 * (os testes da carga ligam assim), ou tirar esta regra.
 */
export const sankhyaLoadOrdersHidden = () =>
  process.env.SANKHYA_LOAD_ORDERS !== "on";

/** Prefixo das linhas da carga dos pedidos (pedido, resumo, container). */
const LOAD_PREFIX = "snk-";

/** Tabelas cujas linhas da carga têm o id `snk-…`. */
const LOAD_ID_TABLES: ReadonlySet<string> = new Set([
  "orders",
  "order_summaries",
  "containers",
]);

/** Tabelas presas ao pedido pelo `orderId`: as do pedido da carga somem junto. */
const LOAD_ORDER_TABLES: ReadonlySet<string> = new Set([
  "order_items",
  "order_milestones",
  "requirements",
  "stages",
  "container_items",
]);

/** A lista desta tabela esconde as linhas da carga? (Ver `isLoadRow`.) */
export function hidesSankhyaLoad(
  table: string,
  options: { filter?: object; includeSankhyaLoad?: boolean } = {},
): boolean {
  if (!sankhyaLoadOrdersHidden() || options.includeSankhyaLoad) return false;
  if (!LOAD_ID_TABLES.has(table) && !LOAD_ORDER_TABLES.has(table))
    return false;
  // Leitura de linhas já escolhidas (o pedido aberto pelo endereço, os itens
  // de um pedido): vê tudo, como a leitura por id (`get`).
  const filter = (options.filter ?? {}) as Record<string, unknown>;
  return !["id", "orderId", "containerId"].some((k) => k in filter);
}

/** Linha da carga dos pedidos do Sankhya (pedido, resumo, container ou filha). */
export function isLoadRow(table: string, row: object): boolean {
  const r = row as { id?: unknown; orderId?: unknown; containerId?: unknown };
  const starts = (v: unknown) =>
    typeof v === "string" && v.startsWith(LOAD_PREFIX);
  if (LOAD_ID_TABLES.has(table)) return starts(r.id);
  return starts(r.orderId) || starts(r.containerId);
}
