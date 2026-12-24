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
 * criou ficam ocultos (nada é apagado), também pelo endereço (dono,
 * 24/12/2026: a tela, o arquivo e as ações do pedido respondem "não
 * encontrado"), e a rodada diária não carrega pedidos (só os cadastros).
 * Voltar: a variável `SANKHYA_LOAD_ORDERS=on` na Vercel
 * (os testes da carga ligam assim), ou tirar esta regra.
 */
export const sankhyaLoadOrdersHidden = () =>
  process.env.SANKHYA_LOAD_ORDERS !== "on";

/** O pedido da carga, enquanto ela está oculta: nenhuma rotina mexe nele. */
export const isHiddenLoadOrder = (orderId: string) =>
  sankhyaLoadOrdersHidden() && fromSankhyaLoad({ id: orderId });

/** Prefixo das linhas da carga dos pedidos (pedido, resumo, container). */
const LOAD_PREFIX = "snk-";

/**
 * Tabelas com linhas da carga e as colunas que as denunciam: o próprio id, ou
 * o pedido (e o container) a que a linha está presa, que somem junto.
 */
const LOAD_COLUMNS: Readonly<Record<string, readonly string[]>> = {
  orders: ["id"],
  order_summaries: ["id"],
  containers: ["id"],
  order_items: ["orderId"],
  order_milestones: ["orderId"],
  requirements: ["orderId"],
  stages: ["orderId"],
  container_items: ["orderId", "containerId"],
};

/**
 * A leitura desta tabela (lista, contagem ou por id) esconde as linhas da
 * carga? (Ver `isLoadRow`.) Só a própria carga vê (`includeSankhyaLoad`).
 */
export function hidesSankhyaLoad(
  table: string,
  options: { includeSankhyaLoad?: boolean } = {},
): boolean {
  if (!sankhyaLoadOrdersHidden() || options.includeSankhyaLoad) return false;
  return table in LOAD_COLUMNS;
}

/** Linha da carga dos pedidos do Sankhya (pedido, resumo, container ou filha). */
export function isLoadRow(table: string, row: object): boolean {
  const r = row as Record<string, unknown>;
  return (LOAD_COLUMNS[table] ?? []).some((column) => {
    const value = r[column];
    return typeof value === "string" && value.startsWith(LOAD_PREFIX);
  });
}

/**
 * A mesma regra em parâmetros do PostgREST, para o banco já devolver só as
 * linhas de fora da carga (dono, 24/12/2026): ler os 3.327 pedidos e jogar
 * fora aqui custava quase todo o tempo das listas. Linha sem pedido (nulo)
 * continua aparecendo; por isso o `is.null`, que o `not.like` não cobre.
 */
export function withoutLoadParams(table: string): string[] {
  return (LOAD_COLUMNS[table] ?? []).map((column) =>
    column === "id"
      ? `id=not.like.${LOAD_PREFIX}*`
      : `or=${encodeURIComponent(`(${column}.is.null,${column}.not.like.${LOAD_PREFIX}*)`)}`,
  );
}
