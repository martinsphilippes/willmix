/**
 * Dicionário do módulo "entity-links" (ligações entre book, seleção,
 * produto e pedido, fase 4b; docs/MILESTONES.md): mesmas chaves em pt, en
 * e zh. Book é a planilha do fornecedor; booking só a reserva no navio.
 */
export const pt = {
  "entityLinks.orderTitle": "Origem do pedido",
  "entityLinks.consulta": "Pre-order nº {n}",
  "entityLinks.parentOrder": "Master control #{n}",
  "entityLinks.col": "Ligações",
  "entityLinks.book": "Book nº {n}",
  "entityLinks.selection": "Seleção",
  "entityLinks.cycle.book": "Book e Pre-orders",
  "entityLinks.cycle.empty":
    "Este produto não veio de um book nem de uma Pre-order.",
  "entityLinks.cycle.item": "Item: {name}",
};

export const en: Record<keyof typeof pt, string> = {
  "entityLinks.orderTitle": "Order origin",
  "entityLinks.consulta": "Pre-order no. {n}",
  "entityLinks.parentOrder": "Master control #{n}",
  "entityLinks.col": "Links",
  "entityLinks.book": "Book no. {n}",
  "entityLinks.selection": "Selection",
  "entityLinks.cycle.book": "Book and Pre-orders",
  "entityLinks.cycle.empty":
    "This product did not come from a book or a Pre-order.",
  "entityLinks.cycle.item": "Item: {name}",
};

export const zh: Record<keyof typeof pt, string> = {
  "entityLinks.orderTitle": "订单来源",
  "entityLinks.consulta": "Pre-order {n} 号",
  "entityLinks.parentOrder": "Master control #{n}",
  "entityLinks.col": "关联",
  "entityLinks.book": "Book 第 {n} 号",
  "entityLinks.selection": "条目筛选",
  "entityLinks.cycle.book": "Book 与 Pre-order",
  "entityLinks.cycle.empty": "该产品不是来自 Book 或 Pre-order。",
  "entityLinks.cycle.item": "条目：{name}",
};
