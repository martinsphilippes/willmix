/**
 * Dicionário do módulo "replenishment-sankhya" (Reposição vinda do Sankhya;
 * dono, 11/12/2026; docs/PURCHASE_DEMAND.md, "Reposição vinda do Sankhya"):
 * mesmas chaves em pt, en e zh.
 */
export const pt = {
  "repSnk.batch.title": "Reposição nº {number} · {n} produtos",
  "repSnk.batch.titleOne": "Reposição nº {number}",
  "repSnk.back": "Voltar para Reposição",
  "repSnk.backToBatch": "Voltar para a reposição",
  "repSnk.preOrder.title": "Pre-order do Sankhya",
  "repSnk.preOrder.hint":
    "O que veio da Pre-order 1100 do Sankhya. A data desejada e a programação são a chegada na Wellmix.",
  "repSnk.preOrder.track": "TRACK_ID",
  "repSnk.preOrder.nunota": "NUNOTA",
  "repSnk.preOrder.supplier": "Fornecedor da Pre-order",
  "repSnk.preOrder.orderedAt": "Data do pedido",
  "repSnk.preOrder.etd": "ETD (embarque)",
  "repSnk.preOrder.eta": "ETA (chegada ao porto)",
  "repSnk.preOrder.deliveryAt": "Chegada na Wellmix",
  "repSnk.preOrder.containers": "Containers do pedido",
  "repSnk.preOrder.terms": "Incoterm · moeda · preço",
  "repSnk.preOrder.boxes": "Caixas",
  "repSnk.preOrder.notRegistered": "não cadastrado no portal",
  "repSnk.next.title": "O que fazer agora",
  "repSnk.next.strategy":
    "Escolher a estratégia de compra: cotar com o fornecedor da Pre-order (já vem marcado) e com outros fornecedores. Quem faz: o Comprador.",
  "repSnk.next.strategyOpen": "Abrir a Estratégia de compra",
  "repSnk.next.inStrategy":
    "A estratégia de compra já foi escolhida. Acompanhe a cotação até a Pre-order e o pedido.",
  "repSnk.next.inStrategyOpen": "Ver na Estratégia de compra",
  "repSnk.next.ordered": "O pedido de compra já foi gerado.",
  "repSnk.next.flow":
    "Caminho: Reposição → Estratégia de compra → Cotação → Pre-order → Pedido. No Sankhya, a Pre-order vira pedido (1101) quando o pedido sai.",
  "repSnk.suppliers.title": "Fornecedores",
  "repSnk.suppliers.hint":
    "O da Pre-order primeiro (o principal); depois os do cadastro do produto. Eles conversam sobre esta reposição, sem abrir esta tela.",
  "repSnk.suppliers.preOrder": "Pre-order",
  "repSnk.suppliers.preferential": "Preferencial",
  "repSnk.suppliers.lastPurchase": "Última compra {date}",
  "repSnk.suppliers.noLogin": "Sem login",
  "repSnk.suppliers.openRecord": "Abrir o cadastro",
  "repSnk.suppliers.chat": "Conversar",
  "repSnk.suppliers.chatWith": "Conversar com {name}",
  "repSnk.suppliers.missing":
    "O fornecedor da Pre-order ({name}, código {code}) não está cadastrado no portal.",
  "repSnk.suppliers.empty": "Nenhum fornecedor no cadastro deste produto.",
  "repSnk.suppliers.adminLogin":
    "Só o administrador gera o login do fornecedor.",
  "repSnk.chat.supplier": "Conversar com o fornecedor",
};

export const en: typeof pt = {
  "repSnk.batch.title": "Replenishment no. {number} · {n} products",
  "repSnk.batch.titleOne": "Replenishment no. {number}",
  "repSnk.back": "Back to Replenishment",
  "repSnk.backToBatch": "Back to the replenishment",
  "repSnk.preOrder.title": "Sankhya pre-order",
  "repSnk.preOrder.hint":
    "What came from the Sankhya pre-order 1100. The desired date and the schedule are the arrival at Wellmix.",
  "repSnk.preOrder.track": "TRACK_ID",
  "repSnk.preOrder.nunota": "NUNOTA",
  "repSnk.preOrder.supplier": "Pre-order supplier",
  "repSnk.preOrder.orderedAt": "Order date",
  "repSnk.preOrder.etd": "ETD (departure)",
  "repSnk.preOrder.eta": "ETA (arrival at port)",
  "repSnk.preOrder.deliveryAt": "Arrival at Wellmix",
  "repSnk.preOrder.containers": "Order containers",
  "repSnk.preOrder.terms": "Incoterm · currency · price",
  "repSnk.preOrder.boxes": "Cartons",
  "repSnk.preOrder.notRegistered": "not registered in the portal",
  "repSnk.next.title": "What to do now",
  "repSnk.next.strategy":
    "Choose the purchase strategy: quote with the pre-order supplier (already checked) and with other suppliers. Who does it: the Buyer.",
  "repSnk.next.strategyOpen": "Open the Purchase strategy",
  "repSnk.next.inStrategy":
    "The purchase strategy has been chosen. Follow the quotation up to the Pre-order and the order.",
  "repSnk.next.inStrategyOpen": "See it in the Purchase strategy",
  "repSnk.next.ordered": "The purchase order has been created.",
  "repSnk.next.flow":
    "Path: Replenishment → Purchase strategy → Quotation → Pre-order → Order. In Sankhya, the pre-order becomes an order (1101) when the order is created.",
  "repSnk.suppliers.title": "Suppliers",
  "repSnk.suppliers.hint":
    "The pre-order supplier first (the main one); then the suppliers in the product record. They chat about this replenishment without opening this screen.",
  "repSnk.suppliers.preOrder": "Pre-order",
  "repSnk.suppliers.preferential": "Preferred",
  "repSnk.suppliers.lastPurchase": "Last purchase {date}",
  "repSnk.suppliers.noLogin": "No login",
  "repSnk.suppliers.openRecord": "Open the record",
  "repSnk.suppliers.chat": "Chat",
  "repSnk.suppliers.chatWith": "Chat with {name}",
  "repSnk.suppliers.missing":
    "The pre-order supplier ({name}, code {code}) is not registered in the portal.",
  "repSnk.suppliers.empty": "No supplier in this product's record.",
  "repSnk.suppliers.adminLogin":
    "Only the administrator creates the supplier's login.",
  "repSnk.chat.supplier": "Chat with the supplier",
};

export const zh: typeof pt = {
  "repSnk.batch.title": "补货单 {number} · {n} 个产品",
  "repSnk.batch.titleOne": "补货单 {number}",
  "repSnk.back": "返回补货",
  "repSnk.backToBatch": "返回该补货单",
  "repSnk.preOrder.title": "Sankhya 预订单",
  "repSnk.preOrder.hint":
    "来自 Sankhya 预订单 1100 的信息。期望日期和排期为到达 Wellmix 的日期。",
  "repSnk.preOrder.track": "TRACK_ID",
  "repSnk.preOrder.nunota": "NUNOTA",
  "repSnk.preOrder.supplier": "预订单供应商",
  "repSnk.preOrder.orderedAt": "下单日期",
  "repSnk.preOrder.etd": "ETD（出运）",
  "repSnk.preOrder.eta": "ETA（到港）",
  "repSnk.preOrder.deliveryAt": "到达 Wellmix",
  "repSnk.preOrder.containers": "订单集装箱",
  "repSnk.preOrder.terms": "贸易条款 · 币种 · 价格",
  "repSnk.preOrder.boxes": "箱数",
  "repSnk.preOrder.notRegistered": "未在门户登记",
  "repSnk.next.title": "下一步",
  "repSnk.next.strategy":
    "选择采购策略：向预订单供应商（已勾选）和其他供应商 Pre-order。负责人：采购员。",
  "repSnk.next.strategyOpen": "打开采购策略",
  "repSnk.next.inStrategy":
    "采购策略已选定。请跟进报价，直至 Pre-order 和订单。",
  "repSnk.next.inStrategyOpen": "在采购策略中查看",
  "repSnk.next.ordered": "采购订单已生成。",
  "repSnk.next.flow":
    "流程：补货 → 采购策略 → 报价 → Pre-order → 订单。在 Sankhya 中，订单生成后预订单变为订单（1101）。",
  "repSnk.suppliers.title": "供应商",
  "repSnk.suppliers.hint":
    "先是预订单供应商（主要供应商），然后是产品档案中的供应商。他们可就此补货单沟通，但无法打开本页面。",
  "repSnk.suppliers.preOrder": "预订单",
  "repSnk.suppliers.preferential": "首选",
  "repSnk.suppliers.lastPurchase": "最近采购 {date}",
  "repSnk.suppliers.noLogin": "无登录",
  "repSnk.suppliers.openRecord": "打开档案",
  "repSnk.suppliers.chat": "沟通",
  "repSnk.suppliers.chatWith": "与 {name} 沟通",
  "repSnk.suppliers.missing":
    "预订单供应商（{name}，代码 {code}）未在门户登记。",
  "repSnk.suppliers.empty": "该产品档案中没有供应商。",
  "repSnk.suppliers.adminLogin": "只有管理员可以为供应商创建登录。",
  "repSnk.chat.supplier": "与供应商沟通",
};
