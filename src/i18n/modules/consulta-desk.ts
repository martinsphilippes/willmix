/**
 * Dicionário do módulo "consulta-desk": a tabela de gestão da consulta na
 * aba "Com Solicitação Aberta" da Seleção de itens, a data da 1ª
 * programação e o intervalo de todos os itens da consulta e o percentual do
 * container linha a linha (dono, 10/12/2026; docs/SUPPLIER_REQUESTS.md,
 * "Gestão da consulta e ajuste dos containers"). Mesmas chaves em pt, en e zh.
 */
export const pt = {
  "consultaDesk.filter": "Pre-order",
  "consultaDesk.all": "Todas as Pre-orders",
  "consultaDesk.consultaN": "Pre-order nº {n}",
  "consultaDesk.summary": "{n} produto(s) · {cartons} cx · {cbm} m³",
  "consultaDesk.containersN": "{n} × {type}",
  "consultaDesk.col.group": "Escolha",
  "consultaDesk.col.chosen": "Escolhido",
  "consultaDesk.pickToAdjust":
    "Escolha uma Pre-order no filtro para mudar a data da 1ª programação e o intervalo de todos os itens dela.",
  "consultaDesk.col.consulta": "Pre-order",
  "consultaDesk.col.cartons": "Caixas",
  "consultaDesk.col.cbm": "CBM",
  "consultaDesk.col.containers": "Containers",
  "consultaDesk.col.rounds": "Programações",
  "consultaDesk.col.firstDate": "Data da 1ª programação",
  "consultaDesk.col.price": "Preço",
  "consultaSchedule.firstDate": "Data da 1ª programação (todos os itens)",
  "consultaSchedule.interval": "Intervalo entre programações (todos os itens)",
  "consultaSchedule.days": "dias",
  "consultaSchedule.apply": "Aplicar",
  "consultaSchedule.applying": "Aplicando…",
  "consultaSchedule.hint":
    "Muda as datas das programações de todos os itens da Pre-order, sem mudar as quantidades, para os containers saírem juntos. O fornecedor é avisado, mas a resposta e a aprovação de cada item continuam; o de entrega única fica como está.",
  "consultaSchedule.saved":
    "Datas gravadas: {n} item(ns) mudaram, com a resposta e a aprovação mantidas ({single} de entrega única ficaram como estavam).",
  "consultaContainers.share": "% do container",
  "consultaContainers.shareOf": "{product}: % do container em cada programação",
  "consultaContainers.shareVaries": "varia",
};

export const en: Record<keyof typeof pt, string> = {
  "consultaDesk.filter": "Pre-order",
  "consultaDesk.all": "All Pre-orders",
  "consultaDesk.consultaN": "Pre-order no. {n}",
  "consultaDesk.summary": "{n} product(s) · {cartons} ctn · {cbm} m³",
  "consultaDesk.containersN": "{n} × {type}",
  "consultaDesk.col.group": "Choice",
  "consultaDesk.col.chosen": "Chosen",
  "consultaDesk.pickToAdjust":
    "Pick a Pre-order in the filter to change the date of the 1st schedule and the interval of all its items.",
  "consultaDesk.col.consulta": "Pre-order",
  "consultaDesk.col.cartons": "Cartons",
  "consultaDesk.col.cbm": "CBM",
  "consultaDesk.col.containers": "Containers",
  "consultaDesk.col.rounds": "Schedules",
  "consultaDesk.col.firstDate": "1st schedule date",
  "consultaDesk.col.price": "Price",
  "consultaSchedule.firstDate": "1st schedule date (all items)",
  "consultaSchedule.interval": "Interval between schedules (all items)",
  "consultaSchedule.days": "days",
  "consultaSchedule.apply": "Apply",
  "consultaSchedule.applying": "Applying…",
  "consultaSchedule.hint":
    "Changes the schedule dates of all items of the Pre-order, without changing the quantities, so the containers ship together. The supplier is notified, but each item's answer and approval stay; a single-delivery item stays as it is.",
  "consultaSchedule.saved":
    "Dates saved: {n} item(s) changed, keeping the answer and approval ({single} single-delivery item(s) stayed as they were).",
  "consultaContainers.share": "% of the container",
  "consultaContainers.shareOf":
    "{product}: % of the container in each schedule",
  "consultaContainers.shareVaries": "varies",
};

export const zh: Record<keyof typeof pt, string> = {
  "consultaDesk.filter": "Pre-order",
  "consultaDesk.all": "全部 Pre-order",
  "consultaDesk.consultaN": "Pre-order {n} 号",
  "consultaDesk.summary": "{n} 个产品 · {cartons} 箱 · {cbm} m³",
  "consultaDesk.containersN": "{n} × {type}",
  "consultaDesk.col.group": "选择",
  "consultaDesk.col.chosen": "已选",
  "consultaDesk.pickToAdjust":
    "在筛选中选择一个 Pre-order，即可修改其所有产品的第 1 次交货日期和交货间隔。",
  "consultaDesk.col.consulta": "Pre-order",
  "consultaDesk.col.cartons": "箱数",
  "consultaDesk.col.cbm": "CBM",
  "consultaDesk.col.containers": "集装箱",
  "consultaDesk.col.rounds": "交货计划",
  "consultaDesk.col.firstDate": "第 1 次交货日期",
  "consultaDesk.col.price": "价格",
  "consultaSchedule.firstDate": "第 1 次交货日期（所有产品）",
  "consultaSchedule.interval": "交货间隔（所有产品）",
  "consultaSchedule.days": "天",
  "consultaSchedule.apply": "应用",
  "consultaSchedule.applying": "正在应用…",
  "consultaSchedule.hint":
    "修改 Pre-order 中所有产品的交货日期，数量不变，使集装箱一起出货。会通知供应商，但每个产品的答复和批准保持不变；一次交货的产品保持不变。",
  "consultaSchedule.saved":
    "日期已保存：{n} 个产品已修改，答复和批准保持不变（{single} 个一次交货的产品保持不变）。",
  "consultaContainers.share": "集装箱占比 %",
  "consultaContainers.shareOf": "{product}：每个交货计划的集装箱占比 %",
  "consultaContainers.shareVaries": "不同",
};
