/**
 * Dicionário do módulo "strategy-block" (a Estratégia de compra em blocos
 * por fornecedor e família, dono, 23/12/2026; docs/PURCHASE_DEMAND.md,
 * "Reposição em blocos por fornecedor e família"). Mesmas chaves em pt, en e
 * zh.
 */
export const pt = {
  "strategyBlock.supplier": "Fornecedor",
  "strategyBlock.family": "Família",
  "strategyBlock.products": "Produtos",
  "strategyBlock.rounds": "Programações",
  "strategyBlock.first": "1ª data",
  "strategyBlock.last": "Última data",
  "strategyBlock.demands": "Reposições",
  "strategyBlock.boxes": "Caixas master",
  "strategyBlock.containers": "Containers",
  "strategyBlock.noSupplier": "Sem fornecedor",
  "strategyBlock.noFamily": "Sem família",
  "strategyBlock.empty": "Nenhuma reposição esperando a Pre-order.",
  "strategyBlock.requestsTitle": "Trade Sales ({n})",
  "strategyBlock.subtitle":
    "Cada linha é um produto e cada coluna, uma programação de compra: a data das reposições. A Pre-order sai do bloco.",
  "strategyBlock.gone":
    "Este bloco não está mais na fila: as reposições dele já foram para a Pre-order ou mudaram.",
  "strategyBlock.price": "Preço da reposição",
  "strategyBlock.include": "Incluir a {round} na Pre-order",
  "strategyBlock.dateOf": "Data da {round}",
  "strategyBlock.past": "Data já passou: troque para incluir",
  "strategyBlock.noDate": "Sem data",
  "strategyBlock.demandsN": "{n} reposição(ões)",
  "strategyBlock.noBox":
    "Sem caixa master ou CBM: fora da conta dos containers",
  "strategyBlock.hint":
    "Marque as programações que vão para a Pre-order e acerte as caixas até cada container fechar (98% no mínimo). O que ficar de fora continua na fila. O ajuste vale para a Pre-order e o pedido; a reposição original não muda.",
  "strategyBlock.firstDate": "Data da 1ª programação",
  "strategyBlock.interval": "Intervalo (dias)",
  "strategyBlock.applyDates": "Aplicar às marcadas",
  "strategyBlock.partial":
    "Estas reposições têm entregas em mais de uma programação e vão inteiras: marque todas as datas delas, ou zere o produto. {list}",
  "strategyBlock.outside": "Sem reposição inteira nas programações marcadas",
  "strategyBlock.recipientsTitle": "Quem recebe a Pre-order",
  "strategyBlock.supplierBadge": "Fornecedor do bloco",
  "strategyBlock.markAll": "Marcar todos ({n})",
  "strategyBlock.noSupplierHint":
    "As reposições deste bloco não têm fornecedor no cadastro: escolha quem recebe na busca.",
  "strategyBlock.others": "Outros parceiros da família ({n})",
  "strategyBlock.noOk":
    "Nenhum dos marcados pode receber: gere o login ou escolha outro parceiro.",
  "strategyBlock.missing": "Marque quem recebe a Pre-order.",
  "strategyBlock.nothing": "Marque ao menos uma programação com produto.",
  "strategyBlock.summary":
    "Vão para a Pre-order: {products} produto(s), {rounds} programação(ões), {demands} reposição(ões). Ficam na fila: {left}.",
  "strategyBlock.submit": "Enviar a Pre-order",
  "strategyBlock.working": "Enviando…",
  "strategyBlock.sent": "Bloco {supplier} · {family}",
  "strategy.task.block.title": "Pre-order da reposição: {supplier} · {family}",
  "strategy.task.block.detail":
    "{products} produto(s), {demands} reposição(ões)",
  "strategy.error.strategy_block_changed":
    "As reposições deste bloco mudaram desde que a tela abriu. Abra o bloco de novo.",
  "strategy.error.strategy_block_empty":
    "Nenhum produto com quantidade nas programações marcadas.",
  "strategy.error.strategy_block_partial":
    "Uma reposição com mais de uma entrega vai inteira: marque todas as datas dela, ou zere o produto.",
  "strategy.error.strategy_block_date": "Confira as datas das programações.",
  "strategy.error.strategy_block_past":
    "Há programação com data que já passou. Escolha uma data de hoje em diante.",
  "strategy.error.container_occupancy":
    "A Pre-order não foi enviada: cada container de cada programação precisa ter no mínimo 98% de ocupação. Veja a Composição de containers e ajuste as caixas.",
};

export const en = {
  "strategyBlock.supplier": "Supplier",
  "strategyBlock.family": "Family",
  "strategyBlock.products": "Products",
  "strategyBlock.rounds": "Schedules",
  "strategyBlock.first": "First date",
  "strategyBlock.last": "Last date",
  "strategyBlock.demands": "Replenishments",
  "strategyBlock.boxes": "Master cartons",
  "strategyBlock.containers": "Containers",
  "strategyBlock.noSupplier": "No supplier",
  "strategyBlock.noFamily": "No family",
  "strategyBlock.empty": "No replenishment waiting for a Pre-order.",
  "strategyBlock.requestsTitle": "Trade Sales ({n})",
  "strategyBlock.subtitle":
    "Each row is a product and each column a purchase schedule: the replenishment date. The Pre-order comes from the block.",
  "strategyBlock.gone":
    "This block is no longer in the queue: its replenishments already went to a Pre-order or changed.",
  "strategyBlock.price": "Replenishment price",
  "strategyBlock.include": "Include {round} in the Pre-order",
  "strategyBlock.dateOf": "Date of {round}",
  "strategyBlock.past": "Date has passed: change it to include",
  "strategyBlock.noDate": "No date",
  "strategyBlock.demandsN": "{n} replenishment(s)",
  "strategyBlock.noBox":
    "No master carton or CBM: left out of the container count",
  "strategyBlock.hint":
    "Tick the schedules that go to the Pre-order and adjust the cartons until each container is full (98% minimum). What is left out stays in the queue. The adjustment applies to the Pre-order and the order; the original replenishment does not change.",
  "strategyBlock.firstDate": "Date of the first schedule",
  "strategyBlock.interval": "Interval (days)",
  "strategyBlock.applyDates": "Apply to ticked",
  "strategyBlock.partial":
    "These replenishments have deliveries in more than one schedule and go whole: tick all their dates, or set the product to zero. {list}",
  "strategyBlock.outside": "No whole replenishment in the ticked schedules",
  "strategyBlock.recipientsTitle": "Who receives the Pre-order",
  "strategyBlock.supplierBadge": "Block supplier",
  "strategyBlock.markAll": "Tick all ({n})",
  "strategyBlock.noSupplierHint":
    "The replenishments in this block have no registered supplier: use the search to choose who receives it.",
  "strategyBlock.others": "Other partners of the family ({n})",
  "strategyBlock.noOk":
    "None of the ticked partners can receive it: create the login or choose another partner.",
  "strategyBlock.missing": "Tick who receives the Pre-order.",
  "strategyBlock.nothing": "Tick at least one schedule with a product.",
  "strategyBlock.summary":
    "Going to the Pre-order: {products} product(s), {rounds} schedule(s), {demands} replenishment(s). Staying in the queue: {left}.",
  "strategyBlock.submit": "Send the Pre-order",
  "strategyBlock.working": "Sending…",
  "strategyBlock.sent": "Block {supplier} · {family}",
  "strategy.task.block.title": "Replenishment Pre-order: {supplier} · {family}",
  "strategy.task.block.detail":
    "{products} product(s), {demands} replenishment(s)",
  "strategy.error.strategy_block_changed":
    "The replenishments in this block changed since the screen opened. Open the block again.",
  "strategy.error.strategy_block_empty":
    "No product with a quantity in the ticked schedules.",
  "strategy.error.strategy_block_partial":
    "A replenishment with more than one delivery goes whole: tick all its dates, or set the product to zero.",
  "strategy.error.strategy_block_date": "Check the schedule dates.",
  "strategy.error.strategy_block_past":
    "A schedule has a date that has passed. Choose today or later.",
  "strategy.error.container_occupancy":
    "The Pre-order was not sent: each container of each schedule must be at least 98% full. See the container composition and adjust the cartons.",
};

export const zh = {
  "strategyBlock.supplier": "供应商",
  "strategyBlock.family": "品类",
  "strategyBlock.products": "产品",
  "strategyBlock.rounds": "交货计划",
  "strategyBlock.first": "首个日期",
  "strategyBlock.last": "最后日期",
  "strategyBlock.demands": "补货",
  "strategyBlock.boxes": "外箱",
  "strategyBlock.containers": "集装箱",
  "strategyBlock.noSupplier": "无供应商",
  "strategyBlock.noFamily": "无品类",
  "strategyBlock.empty": "没有等待 Pre-order 的补货。",
  "strategyBlock.requestsTitle": "Trade Sales ({n})",
  "strategyBlock.subtitle":
    "每行是一个产品，每列是一个采购计划：补货日期。Pre-order 按整块发出。",
  "strategyBlock.gone":
    "该采购块已不在队列中：其补货已进入 Pre-order 或已变更。",
  "strategyBlock.price": "补货价格",
  "strategyBlock.include": "将{round}纳入 Pre-order",
  "strategyBlock.dateOf": "{round}的日期",
  "strategyBlock.past": "日期已过：修改后才能纳入",
  "strategyBlock.noDate": "无日期",
  "strategyBlock.demandsN": "{n} 个补货",
  "strategyBlock.noBox": "缺少外箱或体积：不计入集装箱",
  "strategyBlock.hint":
    "勾选要 Pre-order 的交货计划，并调整箱数，直到每个集装箱装满（至少 98%）。未纳入的继续留在队列中。调整只用于 Pre-order 和订单；原补货不变。",
  "strategyBlock.firstDate": "首个计划日期",
  "strategyBlock.interval": "间隔（天）",
  "strategyBlock.applyDates": "应用到已勾选",
  "strategyBlock.partial":
    "这些补货分布在多个交货计划中，必须整体纳入：请勾选其所有日期，或将该产品设为零。{list}",
  "strategyBlock.outside": "已勾选的计划中没有该产品的完整补货",
  "strategyBlock.recipientsTitle": "Pre-order 接收方",
  "strategyBlock.supplierBadge": "本块供应商",
  "strategyBlock.markAll": "全部勾选（{n}）",
  "strategyBlock.noSupplierHint":
    "本块的补货没有登记的供应商：请通过搜索选择接收方。",
  "strategyBlock.others": "该品类的其他合作伙伴（{n}）",
  "strategyBlock.noOk":
    "已勾选的合作伙伴都无法接收：请创建登录账号或选择其他合作伙伴。",
  "strategyBlock.missing": "请勾选 Pre-order 接收方。",
  "strategyBlock.nothing": "请至少勾选一个有产品的交货计划。",
  "strategyBlock.summary":
    "进入 Pre-order：{products} 个产品，{rounds} 个交货计划，{demands} 个补货。留在队列：{left}。",
  "strategyBlock.submit": "发送 Pre-order",
  "strategyBlock.working": "正在发送…",
  "strategyBlock.sent": "采购块 {supplier} · {family}",
  "strategy.task.block.title": "补货 Pre-order：{supplier} · {family}",
  "strategy.task.block.detail": "{products} 个产品，{demands} 个补货",
  "strategy.error.strategy_block_changed":
    "打开页面后，本块的补货已变更。请重新打开。",
  "strategy.error.strategy_block_empty": "已勾选的交货计划中没有带数量的产品。",
  "strategy.error.strategy_block_partial":
    "有多次交货的补货必须整体纳入：请勾选其所有日期，或将该产品设为零。",
  "strategy.error.strategy_block_date": "请检查交货计划的日期。",
  "strategy.error.strategy_block_past":
    "有交货计划的日期已过。请选择今天或之后的日期。",
  "strategy.error.container_occupancy":
    "未发送 Pre-order：每个交货计划的每个集装箱至少需装满 98%。请查看集装箱组成并调整箱数。",
};
