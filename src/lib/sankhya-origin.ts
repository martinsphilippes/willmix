/*
 * De onde veio o pedido. O pedido que a carga do Sankhya criou (id `snk-…`;
 * docs/SANKHYA_INTEGRACAO.md, seção 9) é espelho do ERP: nasceu lá, o portal
 * não reescreve os itens dele e, por padrão, não manda lembrete de prazo
 * dele (dono, 02/12/2026; docs/REMINDERS.md, seção 4). O pedido que nasceu
 * no portal e foi enviado ao Sankhya tem o track, mas não é deste tipo.
 */
export const fromSankhyaLoad = (order: { id: string }) =>
  order.id.startsWith("snk-");
