/**
 * Dicionário do módulo "inquiry-order" (dono, 29/11/2026;
 * docs/INQUIRY_ORDER.md): o quadro "Pedido da consulta" na Consulta e a
 * página de conferência que cria o pedido de compra e o inclui no Sankhya.
 * Mesmas chaves em pt, en e zh.
 */
export const pt = {
  "inquiryOrder.title": "Confirmar o pedido da consulta nº {n}",
  "inquiryOrder.back": "Voltar à consulta",
  "inquiryOrder.open": "Criar pedido",
  "inquiryOrder.review": "Ver os pedidos desta consulta ({n})",
  "inquiryOrder.pending": "Enviando…",
  "inquiryOrder.submit": "Criar pedido no Sankhya",
  "inquiryOrder.submitPortal": "Criar pedido",
  "inquiryOrder.submitHint":
    "Cria o pedido de compra no portal com os itens marcados e inclui o pedido no Sankhya (com programação, um pedido por entrega, quando cada uma nasce). O pedido segue no bloco Pedido.",
  "inquiryOrder.submitHintOff":
    "A execução no Sankhya está desligada: o pedido é criado só no portal e pode ser enviado ao Sankhya depois, nesta mesma página.",
  "inquiryOrder.summary.title": "Pedido da consulta",
  "inquiryOrder.summary.items": "{n} itens",
  "inquiryOrder.summary.approved": "{n} aprovados",
  "inquiryOrder.summary.registered": "{n} cadastrados",
  "inquiryOrder.summary.missing": "{n} sem cadastro",
  "inquiryOrder.summary.waitingSample": "{n} aguardando amostra",
  "inquiryOrder.summary.undecided": "{n} sem decisão",
  "inquiryOrder.summary.declined": "{n} recusados",
  "inquiryOrder.summary.ordered": "{n} em pedido",
  "inquiryOrder.summary.pendingTitle": "O que falta para criar o pedido",
  "inquiryOrder.state.undecided": "sem decisão (aprovar ou recusar)",
  "inquiryOrder.state.declined": "recusado ou cancelado: fora do pedido",
  "inquiryOrder.state.ordered": "já está num pedido de compra",
  "inquiryOrder.state.waiting_sample": "aguardando a amostra aprovada",
  "inquiryOrder.state.missing_product": "falta cadastrar o produto",
  "inquiryOrder.state.missing_code":
    "produto sem o código do Sankhya (CODPROD): falta enviar o cadastro",
  "inquiryOrder.state.ready": "pronto para o pedido",
  "inquiryOrder.blocked.pending":
    "O pedido só pode ser criado com a decisão de todos os itens tomada e os aprovados cadastrados.",
  "inquiryOrder.blocked.ordered":
    "Todos os itens aprovados já estão em pedido.",
  "inquiryOrder.blocked.none":
    "Nenhum item aprovado: esta consulta não vira pedido.",
  "inquiryOrder.terms.title": "Fornecedor e condições",
  "inquiryOrder.terms.supplier": "Fornecedor",
  "inquiryOrder.terms.supplierCode": "Código no Sankhya (CODPARC)",
  "inquiryOrder.terms.buyer": "Comprador",
  "inquiryOrder.terms.origin": "Origem",
  "inquiryOrder.terms.currency": "Moeda",
  "inquiryOrder.terms.incoterm": "Incoterm",
  "inquiryOrder.terms.top": "TOP do pedido de compra",
  "inquiryOrder.terms.sankhya": "Envio ao Sankhya",
  "inquiryOrder.terms.sankhyaOn": "Ligado: o pedido é incluído no Sankhya",
  "inquiryOrder.terms.sankhyaOff":
    "Execução no Sankhya desligada (Configurações → Sankhya)",
  "inquiryOrder.terms.sankhyaNone": "Sankhya sem credencial neste ambiente",
  "inquiryOrder.terms.currencyNote":
    "A moeda da consulta é diferente da moeda das Configurações do Sankhya ({currency}): o código da moeda do pedido sai da tabela de moedas do Sankhya.",
  "inquiryOrder.orders.title": "Pedidos desta consulta",
  "inquiryOrder.orders.order": "Pedido",
  "inquiryOrder.orders.items": "Itens",
  "inquiryOrder.orders.sankhya": "Sankhya",
  "inquiryOrder.orders.detail": "Último envio",
  "inquiryOrder.orders.synced": "No Sankhya: {nunota}",
  "inquiryOrder.orders.failed": "O envio falhou",
  "inquiryOrder.orders.pending": "Só no portal",
  "inquiryOrder.orders.resend": "Enviar ao Sankhya de novo",
  "inquiryOrder.lines.title": "Itens do pedido",
  "inquiryOrder.lines.hint":
    "Confira o que foi combinado na consulta e faça os últimos ajustes de quantidade. Desmarque o item que deve ficar para outro pedido. Caixas, cubagem e valor acompanham a quantidade.",
  "inquiryOrder.lines.none": "Nenhum item pronto para o pedido ainda.",
  "inquiryOrder.lines.totals": "Total",
  "inquiryOrder.lines.picked": "{n} itens marcados",
  "inquiryOrder.lines.delivery": "Entrega {n}",
  "inquiryOrder.lines.roundsLocked":
    "Com variações de cor, as peças de cada entrega se ajustam na consulta.",
  "inquiryOrder.lines.belowMoq": "Abaixo do pedido mínimo combinado.",
  "inquiryOrder.line.set": "set de {n} peças",
  "inquiryOrder.col.number": "Nº",
  "inquiryOrder.col.incoterm": "Incoterm",
  "inquiryOrder.col.perCarton": "Peças/caixa",
  "inquiryOrder.col.cartons": "Caixas",
  "inquiryOrder.col.cbm": "CBM",
  "inquiryOrder.col.total": "Valor",
  "inquiryOrder.outside.title": "Fora deste pedido",
  "inquiryOrder.outside.state": "Situação",
  "inquiryOrder.notice.created": "Pedido de compra #{n} criado.",
  "inquiryOrder.notice.sankhyaDone": "Incluído no Sankhya: {nunota}.",
  "inquiryOrder.notice.sankhyaError":
    'O envio ao Sankhya falhou: veja o motivo em "Pedidos desta consulta" e envie de novo.',
  "inquiryOrder.notice.sankhyaOff":
    "A execução no Sankhya está desligada: o pedido ficou só no portal.",
  "inquiryOrder.notice.openOrder": "Abrir o pedido",
  "inquiryOrder.error.inquiry_order_undecided":
    "Ainda há item sem decisão nesta consulta: aprove ou recuse cada um antes de criar o pedido.",
  "inquiryOrder.error.inquiry_order_not_ready":
    "Há item aprovado sem cadastro ou sem a amostra aprovada: o pedido só sai com todos prontos.",
  "inquiryOrder.error.inquiry_order_supplier_code":
    "O fornecedor não tem o código do Sankhya (CODPARC): sem ele o pedido não vai ao Sankhya. Confira o cadastro do fornecedor.",
  "inquiryOrder.notice.sankhyaRounds":
    "É o pedido pai da programação: no Sankhya, cada entrega é um pedido próprio, incluído quando o pedido da entrega nasce.",
  "inquiryOrder.orders.round": "Programação {n} do pedido pai #{parent}",
  "inquiryOrder.orders.byRound":
    "Pedido pai: um pedido por entrega ({done} de {total} nascidos)",
  "inquiryOrder.orders.track": "track {track}",
};

export const en: Record<keyof typeof pt, string> = {
  "inquiryOrder.title": "Confirm the order of inquiry no. {n}",
  "inquiryOrder.back": "Back to the inquiry",
  "inquiryOrder.open": "Create order",
  "inquiryOrder.review": "See this inquiry's orders ({n})",
  "inquiryOrder.pending": "Sending…",
  "inquiryOrder.submit": "Create order in Sankhya",
  "inquiryOrder.submitPortal": "Create order",
  "inquiryOrder.submitHint":
    "Creates the purchase order in the portal with the checked items and adds the order to Sankhya. The order continues in the Order block.",
  "inquiryOrder.submitHintOff":
    "Sankhya execution is off: the order is created in the portal only and can be sent to Sankhya later, on this same page.",
  "inquiryOrder.summary.title": "Inquiry order",
  "inquiryOrder.summary.items": "{n} items",
  "inquiryOrder.summary.approved": "{n} approved",
  "inquiryOrder.summary.registered": "{n} registered",
  "inquiryOrder.summary.missing": "{n} not registered",
  "inquiryOrder.summary.waitingSample": "{n} waiting for the sample",
  "inquiryOrder.summary.undecided": "{n} undecided",
  "inquiryOrder.summary.declined": "{n} declined",
  "inquiryOrder.summary.ordered": "{n} in an order",
  "inquiryOrder.summary.pendingTitle": "What is missing to create the order",
  "inquiryOrder.state.undecided": "undecided (approve or decline)",
  "inquiryOrder.state.declined": "declined or cancelled: not in the order",
  "inquiryOrder.state.ordered": "already in a purchase order",
  "inquiryOrder.state.waiting_sample": "waiting for the approved sample",
  "inquiryOrder.state.missing_product": "the product is not registered yet",
  "inquiryOrder.state.missing_code":
    "product without the Sankhya code (CODPROD): the registration was not sent yet",
  "inquiryOrder.state.ready": "ready for the order",
  "inquiryOrder.blocked.pending":
    "The order can only be created once every item is decided and the approved ones are registered.",
  "inquiryOrder.blocked.ordered": "Every approved item is already in an order.",
  "inquiryOrder.blocked.none":
    "No approved item: this inquiry does not become an order.",
  "inquiryOrder.terms.title": "Supplier and terms",
  "inquiryOrder.terms.supplier": "Supplier",
  "inquiryOrder.terms.supplierCode": "Sankhya code (CODPARC)",
  "inquiryOrder.terms.buyer": "Buyer",
  "inquiryOrder.terms.origin": "Origin",
  "inquiryOrder.terms.currency": "Currency",
  "inquiryOrder.terms.incoterm": "Incoterm",
  "inquiryOrder.terms.top": "Purchase order TOP",
  "inquiryOrder.terms.sankhya": "Sending to Sankhya",
  "inquiryOrder.terms.sankhyaOn": "On: the order is added to Sankhya",
  "inquiryOrder.terms.sankhyaOff":
    "Sankhya execution is off (Settings → Sankhya)",
  "inquiryOrder.terms.sankhyaNone":
    "No Sankhya credentials in this environment",
  "inquiryOrder.terms.currencyNote":
    "The inquiry currency differs from the Sankhya settings currency ({currency}): the order's currency code comes from Sankhya's currency table.",
  "inquiryOrder.orders.title": "Orders of this inquiry",
  "inquiryOrder.orders.order": "Order",
  "inquiryOrder.orders.items": "Items",
  "inquiryOrder.orders.sankhya": "Sankhya",
  "inquiryOrder.orders.detail": "Last sending",
  "inquiryOrder.orders.synced": "In Sankhya: {nunota}",
  "inquiryOrder.orders.failed": "Sending failed",
  "inquiryOrder.orders.pending": "Portal only",
  "inquiryOrder.orders.resend": "Send to Sankhya again",
  "inquiryOrder.lines.title": "Order items",
  "inquiryOrder.lines.hint":
    "Check what was agreed in the inquiry and make the last quantity adjustments. Uncheck an item that should go in another order. Cartons, volume and value follow the quantity.",
  "inquiryOrder.lines.none": "No item is ready for the order yet.",
  "inquiryOrder.lines.totals": "Total",
  "inquiryOrder.lines.picked": "{n} items checked",
  "inquiryOrder.lines.delivery": "Delivery {n}",
  "inquiryOrder.lines.roundsLocked":
    "With color variations, the pieces of each delivery are adjusted in the inquiry.",
  "inquiryOrder.lines.belowMoq": "Below the agreed minimum order.",
  "inquiryOrder.line.set": "set of {n} pieces",
  "inquiryOrder.col.number": "No.",
  "inquiryOrder.col.incoterm": "Incoterm",
  "inquiryOrder.col.perCarton": "Pieces/carton",
  "inquiryOrder.col.cartons": "Cartons",
  "inquiryOrder.col.cbm": "CBM",
  "inquiryOrder.col.total": "Value",
  "inquiryOrder.outside.title": "Not in this order",
  "inquiryOrder.outside.state": "Status",
  "inquiryOrder.notice.created": "Purchase order #{n} created.",
  "inquiryOrder.notice.sankhyaDone": "Added to Sankhya: {nunota}.",
  "inquiryOrder.notice.sankhyaError":
    'Sending to Sankhya failed: see the reason under "Orders of this inquiry" and send again.',
  "inquiryOrder.notice.sankhyaOff":
    "Sankhya execution is off: the order exists in the portal only.",
  "inquiryOrder.notice.openOrder": "Open the order",
  "inquiryOrder.error.inquiry_order_undecided":
    "There are still undecided items in this inquiry: approve or decline each one before creating the order.",
  "inquiryOrder.error.inquiry_order_not_ready":
    "An approved item is not registered or its sample is not approved: the order needs all of them ready.",
  "inquiryOrder.error.inquiry_order_supplier_code":
    "The supplier has no Sankhya code (CODPARC): without it the order cannot go to Sankhya. Check the supplier's record.",
  "inquiryOrder.notice.sankhyaRounds":
    "This is the parent order of the schedule: in Sankhya each delivery is its own order, added when the delivery's order is created.",
  "inquiryOrder.orders.round": "Delivery {n} of parent order #{parent}",
  "inquiryOrder.orders.byRound":
    "Parent order: one order per delivery ({done} of {total} created)",
  "inquiryOrder.orders.track": "track {track}",
};

export const zh: Record<keyof typeof pt, string> = {
  "inquiryOrder.title": "确认咨询单 {n} 的订单",
  "inquiryOrder.back": "返回咨询单",
  "inquiryOrder.open": "创建订单",
  "inquiryOrder.review": "查看本咨询单的订单（{n}）",
  "inquiryOrder.pending": "发送中…",
  "inquiryOrder.submit": "在 Sankhya 中创建订单",
  "inquiryOrder.submitPortal": "创建订单",
  "inquiryOrder.submitHint":
    "用勾选的产品在门户中创建采购订单，并写入 Sankhya。订单随后进入“订单”环节。",
  "inquiryOrder.submitHintOff":
    "Sankhya 执行已关闭：订单仅在门户中创建，之后可在本页发送到 Sankhya。",
  "inquiryOrder.summary.title": "咨询单的订单",
  "inquiryOrder.summary.items": "{n} 个产品",
  "inquiryOrder.summary.approved": "{n} 个已批准",
  "inquiryOrder.summary.registered": "{n} 个已建档",
  "inquiryOrder.summary.missing": "{n} 个未建档",
  "inquiryOrder.summary.waitingSample": "{n} 个等待样品",
  "inquiryOrder.summary.undecided": "{n} 个未决定",
  "inquiryOrder.summary.declined": "{n} 个已拒绝",
  "inquiryOrder.summary.ordered": "{n} 个已在订单中",
  "inquiryOrder.summary.pendingTitle": "创建订单还缺什么",
  "inquiryOrder.state.undecided": "未决定（批准或拒绝）",
  "inquiryOrder.state.declined": "已拒绝或取消：不进入订单",
  "inquiryOrder.state.ordered": "已在采购订单中",
  "inquiryOrder.state.waiting_sample": "等待样品批准",
  "inquiryOrder.state.missing_product": "产品尚未建档",
  "inquiryOrder.state.missing_code":
    "产品没有 Sankhya 代码（CODPROD）：建档尚未发送",
  "inquiryOrder.state.ready": "可进入订单",
  "inquiryOrder.blocked.pending":
    "所有产品都已决定且已批准的产品都已建档后，才能创建订单。",
  "inquiryOrder.blocked.ordered": "所有已批准的产品都已在订单中。",
  "inquiryOrder.blocked.none": "没有已批准的产品：本咨询单不会生成订单。",
  "inquiryOrder.terms.title": "供应商与条件",
  "inquiryOrder.terms.supplier": "供应商",
  "inquiryOrder.terms.supplierCode": "Sankhya 代码（CODPARC）",
  "inquiryOrder.terms.buyer": "买方",
  "inquiryOrder.terms.origin": "来源",
  "inquiryOrder.terms.currency": "币种",
  "inquiryOrder.terms.incoterm": "贸易术语",
  "inquiryOrder.terms.top": "采购订单 TOP",
  "inquiryOrder.terms.sankhya": "发送到 Sankhya",
  "inquiryOrder.terms.sankhyaOn": "已开启：订单写入 Sankhya",
  "inquiryOrder.terms.sankhyaOff": "Sankhya 执行已关闭（设置 → Sankhya）",
  "inquiryOrder.terms.sankhyaNone": "此环境没有 Sankhya 凭据",
  "inquiryOrder.terms.currencyNote":
    "咨询单的币种与 Sankhya 设置的币种（{currency}）不同：订单的币种代码取自 Sankhya 的币种表。",
  "inquiryOrder.orders.title": "本咨询单的订单",
  "inquiryOrder.orders.order": "订单",
  "inquiryOrder.orders.items": "产品数",
  "inquiryOrder.orders.sankhya": "Sankhya",
  "inquiryOrder.orders.detail": "最近一次发送",
  "inquiryOrder.orders.synced": "已在 Sankhya：{nunota}",
  "inquiryOrder.orders.failed": "发送失败",
  "inquiryOrder.orders.pending": "仅在门户",
  "inquiryOrder.orders.resend": "重新发送到 Sankhya",
  "inquiryOrder.lines.title": "订单产品",
  "inquiryOrder.lines.hint":
    "核对咨询单中商定的内容，并做最后的数量调整。应留到其他订单的产品请取消勾选。箱数、体积和金额随数量变化。",
  "inquiryOrder.lines.none": "尚无可进入订单的产品。",
  "inquiryOrder.lines.totals": "合计",
  "inquiryOrder.lines.picked": "已勾选 {n} 个产品",
  "inquiryOrder.lines.delivery": "第 {n} 批",
  "inquiryOrder.lines.roundsLocked":
    "有颜色变体时，每批的数量请在咨询单中调整。",
  "inquiryOrder.lines.belowMoq": "低于商定的最小起订量。",
  "inquiryOrder.line.set": "每套 {n} 件",
  "inquiryOrder.col.number": "编号",
  "inquiryOrder.col.incoterm": "贸易术语",
  "inquiryOrder.col.perCarton": "每箱件数",
  "inquiryOrder.col.cartons": "箱数",
  "inquiryOrder.col.cbm": "体积（CBM）",
  "inquiryOrder.col.total": "金额",
  "inquiryOrder.outside.title": "不在本订单中",
  "inquiryOrder.outside.state": "状态",
  "inquiryOrder.notice.created": "采购订单 #{n} 已创建。",
  "inquiryOrder.notice.sankhyaDone": "已写入 Sankhya：{nunota}。",
  "inquiryOrder.notice.sankhyaError":
    "发送到 Sankhya 失败：请在“本咨询单的订单”中查看原因并重新发送。",
  "inquiryOrder.notice.sankhyaOff": "Sankhya 执行已关闭：订单仅在门户中。",
  "inquiryOrder.notice.openOrder": "打开订单",
  "inquiryOrder.error.inquiry_order_undecided":
    "本咨询单还有未决定的产品：请先逐一批准或拒绝，再创建订单。",
  "inquiryOrder.error.inquiry_order_not_ready":
    "有已批准的产品尚未建档或样品未批准：全部就绪后才能生成订单。",
  "inquiryOrder.error.inquiry_order_supplier_code":
    "供应商没有 Sankhya 代码（CODPARC）：没有它订单无法发送到 Sankhya。请检查供应商档案。",
  "inquiryOrder.notice.sankhyaRounds":
    "这是采购计划的父订单：在 Sankhya 中每一批都是独立订单，在该批订单生成时写入。",
  "inquiryOrder.orders.round": "父订单 #{parent} 的第 {n} 批",
  "inquiryOrder.orders.byRound":
    "父订单：每批一张订单（已生成 {done}/{total}）",
  "inquiryOrder.orders.track": "track {track}",
};
