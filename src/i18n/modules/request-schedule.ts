/**
 * Dicionário do módulo "request-schedule" (programação de entregas pedida
 * pelo cliente na solicitação): mesmas chaves em pt, en e zh.
 */
export const pt = {
  "reqSchedule.title": "Programação de compra",
  "reqSchedule.quantity": "Quantidade",
  "reqSchedule.expected": "Data",
  // Caixas, cubagem e containers de cada programação (dono, 22/11/2026).
  "reqSchedule.boxes": "Caixas master",
  "reqSchedule.cbm": "Cubagem (m³)",
  "reqSchedule.containers": "Containers ({code})",
  "reqSchedule.manual": "ajustada à mão",
  "reqSchedule.gen.chooseProduct": "Escolha o produto no campo acima",
  "reqSchedule.gen.noPieces":
    "O produto escolhido não tem peças por caixa master no cadastro (nem na ficha mestre): não dá para converter caixas em peças. Informe a quantidade em peças ou use “+ Programação de compra” e informe as peças de cada programação.",
  "reqSchedule.gen.noCarton":
    "O produto escolhido não tem o CBM da caixa master (nem as medidas da caixa) no cadastro: sem ele não há conta de containers. As caixas são divididas igualmente pelas programações.",
  "reqSchedule.gen.noData":
    "O produto escolhido não tem peças por caixa master nem o CBM da caixa master (nem as medidas da caixa) no cadastro: sem eles não dá para converter caixas em peças nem calcular containers. Informe a quantidade em peças ou use “+ Programação de compra” e informe as peças de cada programação.",
  "reqSchedule.gen.outside":
    "Produto fora do catálogo: sem caixa master cadastrada, não dá para converter caixas em peças. Informe a quantidade em peças ou use “+ Programação de compra” e informe as peças de cada programação.",
  "reqSchedule.gen.regenerate":
    "O produto mudou: a programação gerada para o produto anterior saiu. Gere a programação de novo.",
  "reqBatch.error.schedule_product_changed":
    "A programação de um produto foi gerada para outro produto. Gere a programação de novo e envie.",
  "reqSchedule.pieces": "Quantidade (peças)",
  "reqSchedule.piecesHint":
    "Digite as caixas: as peças saem delas (caixas × peças por caixa master). Sem programação, vai num pedido único.",
  "reqSchedule.summary":
    "{n} programações a cada {days} dias, a partir de {date}",
};

export const en: Record<keyof typeof pt, string> = {
  "reqSchedule.title": "Purchase schedule",
  "reqSchedule.quantity": "Quantity",
  "reqSchedule.expected": "Date",
  "reqSchedule.boxes": "Master cartons",
  "reqSchedule.cbm": "Cubage (m³)",
  "reqSchedule.containers": "Containers ({code})",
  "reqSchedule.manual": "set by hand",
  "reqSchedule.gen.chooseProduct": "Choose the product in the field above",
  "reqSchedule.gen.noPieces":
    "The chosen product has no pieces per master carton in the catalog (nor in the master sheet): cartons cannot be converted into pieces. Enter the quantity in pieces or use “+ Purchase schedule” and enter the pieces of each round.",
  "reqSchedule.gen.noCarton":
    "The chosen product has no master carton CBM (nor carton dimensions) in the catalog: without it there is no container count. Cartons are split evenly across the schedules.",
  "reqSchedule.gen.noData":
    "The chosen product has neither pieces per master carton nor master carton CBM (nor carton dimensions) in the catalog: without them cartons cannot be converted into pieces and containers cannot be calculated. Enter the quantity in pieces or use “+ Purchase schedule” and enter the pieces of each round.",
  "reqSchedule.gen.outside":
    "Product not in the catalog: with no master carton on file, cartons cannot be converted into pieces. Enter the quantity in pieces or use “+ Purchase schedule” and enter the pieces of each round.",
  "reqSchedule.gen.regenerate":
    "The product changed: the schedule generated for the previous product was removed. Generate the schedule again.",
  "reqBatch.error.schedule_product_changed":
    "A product schedule was generated for another product. Generate the schedule again and send.",
  "reqSchedule.pieces": "Quantity (pieces)",
  "reqSchedule.piecesHint":
    "Type the cartons: the pieces come from them (cartons × pieces per master carton). Without a schedule, it goes in a single order.",
  "reqSchedule.summary": "{n} rounds every {days} days, starting {date}",
};

export const zh: Record<keyof typeof pt, string> = {
  "reqSchedule.title": "采购计划",
  "reqSchedule.quantity": "数量",
  "reqSchedule.expected": "日期",
  "reqSchedule.boxes": "外箱数",
  "reqSchedule.cbm": "体积（m³）",
  "reqSchedule.containers": "集装箱（{code}）",
  "reqSchedule.manual": "手动设定",
  "reqSchedule.gen.chooseProduct": "请在上方字段中选择产品",
  "reqSchedule.gen.noPieces":
    "所选产品在资料（及主资料表）中没有每外箱件数：无法把箱数换算成件数。请以件为单位填写数量，或使用“+ 采购计划”并填写每批的件数。",
  "reqSchedule.gen.noCarton":
    "所选产品在资料中没有外箱体积（也没有外箱尺寸）：无法计算集装箱。箱数在各批次间平均分配。",
  "reqSchedule.gen.noData":
    "所选产品在资料中既没有每外箱件数，也没有外箱体积（或外箱尺寸）：无法把箱数换算成件数，也无法计算集装箱。请以件为单位填写数量，或使用“+ 采购计划”并填写每批的件数。",
  "reqSchedule.gen.outside":
    "产品不在目录中：没有登记外箱，无法把箱数换算成件数。请以件为单位填写数量，或使用“+ 采购计划”并填写每批的件数。",
  "reqSchedule.gen.regenerate":
    "产品已更换：为原产品生成的计划已移除。请重新生成计划。",
  "reqBatch.error.schedule_product_changed":
    "某产品的计划是为另一个产品生成的。请重新生成计划后再发送。",
  "reqSchedule.pieces": "数量（件）",
  "reqSchedule.piecesHint":
    "请填写箱数：件数由箱数计算（箱数 × 每外箱件数）。不分批时为单次订单。",
  "reqSchedule.summary": "共 {n} 批，每 {days} 天一批，自 {date} 起",
};
