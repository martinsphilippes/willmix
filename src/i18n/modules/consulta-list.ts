/**
 * Dicionário do módulo "consulta-list": as colunas da lista de Consultas
 * (dono, 10/12/2026; docs/SUPPLIER_REQUESTS.md, "Colunas da lista de
 * Consultas"). Mesmas chaves em pt, en e zh.
 */
export const pt = {
  "consultaList.col.number": "Nº da Pre-order",
  "consultaList.col.openedAt": "Aberta em",
  "consultaList.col.family": "Família",
  "consultaList.col.book": "Book",
  "consultaList.col.items": "Itens",
  "consultaList.col.rounds": "Programações",
  "consultaList.col.deadline": "Prazo de entrega",
  "consultaList.col.containers": "Containers",
  "consultaList.col.cbm": "Total CBM",
  "consultaList.col.value": "Valor total",
  "consultaList.hint.items":
    "Itens vivos da Pre-order (cada variação e embalagem é um item); cancelados e recusados ficam de fora.",
  "consultaList.hint.rounds":
    "Programações pelas datas: a mesma data em vários itens é uma programação só.",
  "consultaList.hint.deadline": "Data da primeira e da última programação.",
  "consultaList.hint.containers":
    "Containers de referência somando as programações, enchidos pelas caixas master, e a ocupação média.",
  "consultaList.hint.value":
    "Valor de compra: o preço respondido pelo fornecedor ou, sem resposta, o do Book, × as peças.",
  "consultaList.partial": "Parcial: {n} item(ns) sem caixa master ou CBM.",
  "consultaList.unpriced": "Parcial: {n} item(ns) sem preço.",
} as const;

export const en: Record<keyof typeof pt, string> = {
  "consultaList.col.number": "Pre-order no.",
  "consultaList.col.openedAt": "Opened",
  "consultaList.col.family": "Family",
  "consultaList.col.book": "Book",
  "consultaList.col.items": "Items",
  "consultaList.col.rounds": "Shipments",
  "consultaList.col.deadline": "Delivery deadline",
  "consultaList.col.containers": "Containers",
  "consultaList.col.cbm": "Total CBM",
  "consultaList.col.value": "Total value",
  "consultaList.hint.items":
    "Live items of the Pre-order (each variation and packing is an item); cancelled and declined ones are left out.",
  "consultaList.hint.rounds":
    "Shipments by date: the same date on several items is a single shipment.",
  "consultaList.hint.deadline": "Date of the first and the last shipment.",
  "consultaList.hint.containers":
    "Reference containers across the shipments, filled by master cartons, and the average occupancy.",
  "consultaList.hint.value":
    "Purchase value: the supplier's answered price or, without an answer, the Book price, × the pieces.",
  "consultaList.partial": "Partial: {n} item(s) without master carton or CBM.",
  "consultaList.unpriced": "Partial: {n} item(s) without a price.",
};

export const zh: Record<keyof typeof pt, string> = {
  "consultaList.col.number": "Pre-order 编号",
  "consultaList.col.openedAt": "创建日期",
  "consultaList.col.family": "产品家族",
  "consultaList.col.book": "Book",
  "consultaList.col.items": "项目",
  "consultaList.col.rounds": "批次",
  "consultaList.col.deadline": "交货期限",
  "consultaList.col.containers": "集装箱",
  "consultaList.col.cbm": "总体积 (CBM)",
  "consultaList.col.value": "总金额",
  "consultaList.hint.items":
    "Pre-order 中的有效项目（每个款式和包装为一个项目）；已取消和已拒绝的不计入。",
  "consultaList.hint.rounds": "按日期计算批次：多个项目的同一日期算一个批次。",
  "consultaList.hint.deadline": "第一个和最后一个批次的日期。",
  "consultaList.hint.containers":
    "各批次合计的参考集装箱数量（按外箱装载）及平均装载率。",
  "consultaList.hint.value":
    "采购金额：供应商回复的价格（未回复时为 Book 价格）× 件数。",
  "consultaList.partial": "部分：{n} 个项目缺少外箱或体积。",
  "consultaList.unpriced": "部分：{n} 个项目没有价格。",
};
