/**
 * Dicionário do módulo "agency-pool" (dono, 18/12/2026; docs/AGENCY_POOL.md):
 * o bolsão das agências, a trava do pedido com prazo e a postergação. Mesmas
 * chaves em pt, en e zh.
 */
export const pt = {
  "agencyPool.title": "Bolsão das agências",
  "agencyPool.intro":
    'Aqui ficam os pedidos com arte por fazer. Clique em "Iniciar trabalho" para ficar com um pedido: ele trava para a sua agência e o prazo de {days} dia(s) começa a contar. Cada login trabalha um pedido por vez. No fim do prazo sem terminar, o pedido volta ao bolsão e a sua agência fica 24 h sem poder pegá-lo de novo.',
  "agencyPool.introWellmix":
    "A Wellmix não vincula mais a agência ao pedido. Toda agência cadastrada vê os pedidos com arte por fazer; a que inicia o trabalho fica com o pedido por {days} dia(s). Vencido o prazo, o pedido volta ao bolsão. A agência que fecha a arte de todos os produtos fica vinculada ao pedido.",
  "agencyPool.mine": "Pedido com você",
  "agencyPool.locksWellmix": "Pedidos travados pelas agências",
  "agencyPool.noMine":
    "Você não está com nenhum pedido. Escolha um no bolsão abaixo.",
  "agencyPool.noLocks": "Nenhuma agência está com pedido agora.",
  "agencyPool.pool": "No bolsão ({n})",
  "agencyPool.empty": "Nenhum pedido esperando agência.",
  "agencyPool.busy":
    "Você já está com um pedido. Termine a arte de todos os produtos dele para iniciar outro.",
  "agencyPool.start": "Iniciar trabalho",
  "agencyPool.blockedUntil":
    "O prazo venceu com a sua agência: disponível para ela de novo em {d}",
  "agencyPool.progress": "{done} de {total} artes feitas",
  "agencyPool.col.order": "Pedido",
  "agencyPool.col.agency": "Agência",
  "agencyPool.col.user": "Login",
  "agencyPool.col.since": "Início",
  "agencyPool.col.deadline": "Prazo",
  "agencyPool.col.progress": "Andamento",
  "agencyPool.col.extension": "Postergação",
  "agencyPool.col.group": "Grupo",
  "agencyPool.col.products": "Produtos com arte por fazer",
  "agencyPool.col.ready": "Prontos para começar",
  "agencyPool.col.ended": "Fim",
  "agencyPool.col.outcome": "Resultado",
  "agencyPool.history": "Histórico",
  "agencyPool.status.done": "Concluído: agência vinculada ao pedido",
  "agencyPool.status.expired": "Prazo vencido: voltou ao bolsão",
  "agencyPool.status.active": "Em andamento",
  "agencyPool.extension.days": "Dias a mais",
  "agencyPool.extension.reason": "Motivo",
  "agencyPool.extension.request": "Pedir postergação",
  "agencyPool.extension.window":
    "A postergação pode ser pedida quando faltarem menos de 24 h para o fim do prazo.",
  "agencyPool.extension.pending":
    "Pedido de mais {days} dia(s): aguardando a Wellmix",
  "agencyPool.extension.approved": "Mais {days} dia(s) autorizados",
  "agencyPool.extension.denied": "Mais {days} dia(s): não autorizado",
  "agencyPool.approve": "Autorizar",
  "agencyPool.deny": "Não autorizar",
  "agencyPool.done.started":
    "Trabalho iniciado: o pedido está com a sua agência e o prazo começou a contar.",
  "agencyPool.done.requested":
    "Postergação pedida. A Wellmix vai autorizar ou não.",
  "agencyPool.done.approved": "Postergação autorizada: o prazo foi estendido.",
  "agencyPool.done.denied":
    "Postergação não autorizada: o prazo continua o mesmo.",
  "agencyPool.error.forbidden": "Você não pode fazer isto.",
  "agencyPool.error.not_in_pool": "Este pedido não está mais no bolsão.",
  "agencyPool.error.taken":
    "Outra agência iniciou o trabalho deste pedido antes.",
  "agencyPool.error.user_busy":
    "Você já está com um pedido. Termine-o para iniciar outro.",
  "agencyPool.error.relock_blocked":
    "O prazo deste pedido venceu com a sua agência há menos de 24 h. Ela ainda não pode pegá-lo de novo.",
  "agencyPool.error.extension_days_invalid": "Informe de 1 a 30 dias.",
  "agencyPool.error.extension_too_early":
    "A postergação só pode ser pedida quando faltarem menos de 24 h para o fim do prazo.",
  "agencyPool.error.extension_pending":
    "Já existe um pedido de postergação aguardando a Wellmix.",
  "agencyPool.error.extension_not_pending":
    "Este pedido de postergação já foi decidido.",
  "agencyPool.error.lock_ended": "O prazo deste pedido já terminou.",
  "agencyPool.error.not_found": "Trava não encontrada.",
  "agencyPool.error.invalid_input": "Dados inválidos. Confira os campos.",
  "agencyPool.error.unexpected": "Não foi possível concluir. Tente de novo.",
  "agencyPool.link": "Bolsão das agências ({n})",
  "agencyPool.linkHint":
    "Pedidos com arte por fazer e sem agência. A agência que iniciar o trabalho fica com o pedido.",
  "agencyPool.inPool": "No bolsão das agências",
  "agencyPool.orderLocked": "Com a agência até {d}",
  "agencyPool.partnersNote":
    "A agência não é mais vinculada aqui: a que inicia o trabalho no bolsão fica com o pedido.",
  "agencyPool.task.extension": "Postergação pedida pela agência",
  "agencyPool.notify.started.subject":
    "Pedido #{n}: agência iniciou o trabalho",
  "agencyPool.notify.started.body":
    "{name} iniciou o trabalho de arte do pedido #{n}. O prazo começou a contar.",
  "agencyPool.notify.expired.subject": "Pedido #{n}: prazo da agência vencido",
  "agencyPool.notify.expired.body":
    "O prazo do pedido #{n} terminou sem a arte de todos os produtos. O pedido voltou ao bolsão e a sua agência só pode pegá-lo de novo depois de 24 h.",
  "agencyPool.notify.expiredWellmix.body":
    "O prazo da agência no pedido #{n} terminou sem a arte de todos os produtos. O pedido voltou ao bolsão das agências.",
  "agencyPool.notify.extension.subject":
    "Pedido #{n}: agência pede postergação",
  "agencyPool.notify.extension.body":
    "{name} pediu mais {days} dia(s) de prazo no pedido #{n}. Autorize ou não no Bolsão das agências.",
  "agencyPool.notify.approved.subject": "Pedido #{n}: postergação autorizada",
  "agencyPool.notify.approved.body":
    "A Wellmix autorizou mais {days} dia(s) de prazo no pedido #{n}.",
  "agencyPool.notify.denied.subject": "Pedido #{n}: postergação não autorizada",
  "agencyPool.notify.denied.body":
    "A Wellmix não autorizou mais {days} dia(s) no pedido #{n}. O prazo continua o mesmo.",
  "agencyPool.settings.sla": "Prazo da agência com o pedido travado (dias)",
  "agencyPool.settings.slaHint":
    'Contado de quando o login da agência clica em "Iniciar trabalho". No fim do prazo o pedido volta ao bolsão.',
  "settings.error.agency_lock_sla_invalid":
    "Prazo da agência inválido: use de 1 a 90 dias.",
};

export const en = {
  "agencyPool.title": "Agency pool",
  "agencyPool.intro":
    'Orders with artwork to do are listed here. Click "Start work" to take an order: it is locked to your agency and the {days}-day deadline starts. Each login works one order at a time. If the deadline ends before you finish, the order returns to the pool and your agency cannot take it again for 24 h.',
  "agencyPool.introWellmix":
    "Wellmix no longer assigns the agency to the order. Every registered agency sees the orders with artwork to do; the one that starts work keeps the order for {days} day(s). When the deadline ends, the order returns to the pool. The agency that finishes the artwork of every product stays linked to the order.",
  "agencyPool.mine": "Order with you",
  "agencyPool.locksWellmix": "Orders locked by agencies",
  "agencyPool.noMine": "You have no order. Pick one from the pool below.",
  "agencyPool.noLocks": "No agency holds an order now.",
  "agencyPool.pool": "In the pool ({n})",
  "agencyPool.empty": "No order waiting for an agency.",
  "agencyPool.busy":
    "You already have an order. Finish the artwork of all its products to start another.",
  "agencyPool.start": "Start work",
  "agencyPool.blockedUntil":
    "The deadline expired with your agency: available to it again on {d}",
  "agencyPool.progress": "{done} of {total} artworks done",
  "agencyPool.col.order": "Order",
  "agencyPool.col.agency": "Agency",
  "agencyPool.col.user": "Login",
  "agencyPool.col.since": "Start",
  "agencyPool.col.deadline": "Deadline",
  "agencyPool.col.progress": "Progress",
  "agencyPool.col.extension": "Extension",
  "agencyPool.col.group": "Group",
  "agencyPool.col.products": "Products with artwork to do",
  "agencyPool.col.ready": "Ready to start",
  "agencyPool.col.ended": "End",
  "agencyPool.col.outcome": "Outcome",
  "agencyPool.history": "History",
  "agencyPool.status.done": "Done: agency linked to the order",
  "agencyPool.status.expired": "Deadline expired: back to the pool",
  "agencyPool.status.active": "In progress",
  "agencyPool.extension.days": "Extra days",
  "agencyPool.extension.reason": "Reason",
  "agencyPool.extension.request": "Request extension",
  "agencyPool.extension.window":
    "The extension can be requested when less than 24 h remain before the deadline.",
  "agencyPool.extension.pending":
    "{days} extra day(s) requested: waiting for Wellmix",
  "agencyPool.extension.approved": "{days} extra day(s) approved",
  "agencyPool.extension.denied": "{days} extra day(s): not approved",
  "agencyPool.approve": "Approve",
  "agencyPool.deny": "Do not approve",
  "agencyPool.done.started":
    "Work started: the order is with your agency and the deadline is running.",
  "agencyPool.done.requested":
    "Extension requested. Wellmix will approve it or not.",
  "agencyPool.done.approved": "Extension approved: the deadline was extended.",
  "agencyPool.done.denied":
    "Extension not approved: the deadline stays the same.",
  "agencyPool.error.forbidden": "You cannot do this.",
  "agencyPool.error.not_in_pool": "This order is no longer in the pool.",
  "agencyPool.error.taken": "Another agency started work on this order first.",
  "agencyPool.error.user_busy":
    "You already have an order. Finish it to start another.",
  "agencyPool.error.relock_blocked":
    "The deadline of this order expired with your agency less than 24 h ago. It cannot take it again yet.",
  "agencyPool.error.extension_days_invalid": "Enter 1 to 30 days.",
  "agencyPool.error.extension_too_early":
    "The extension can only be requested when less than 24 h remain before the deadline.",
  "agencyPool.error.extension_pending":
    "An extension request is already waiting for Wellmix.",
  "agencyPool.error.extension_not_pending":
    "This extension request was already decided.",
  "agencyPool.error.lock_ended":
    "The deadline of this order has already ended.",
  "agencyPool.error.not_found": "Lock not found.",
  "agencyPool.error.invalid_input": "Invalid data. Check the fields.",
  "agencyPool.error.unexpected": "Could not finish. Try again.",
  "agencyPool.link": "Agency pool ({n})",
  "agencyPool.linkHint":
    "Orders with artwork to do and no agency. The agency that starts work keeps the order.",
  "agencyPool.inPool": "In the agency pool",
  "agencyPool.orderLocked": "With the agency until {d}",
  "agencyPool.partnersNote":
    "The agency is no longer assigned here: the one that starts work in the pool keeps the order.",
  "agencyPool.task.extension": "Extension requested by the agency",
  "agencyPool.notify.started.subject": "Order #{n}: agency started work",
  "agencyPool.notify.started.body":
    "{name} started the artwork of order #{n}. The deadline is running.",
  "agencyPool.notify.expired.subject": "Order #{n}: agency deadline expired",
  "agencyPool.notify.expired.body":
    "The deadline of order #{n} ended without the artwork of every product. The order returned to the pool and your agency can only take it again after 24 h.",
  "agencyPool.notify.expiredWellmix.body":
    "The agency deadline of order #{n} ended without the artwork of every product. The order returned to the agency pool.",
  "agencyPool.notify.extension.subject":
    "Order #{n}: agency requests an extension",
  "agencyPool.notify.extension.body":
    "{name} requested {days} extra day(s) on order #{n}. Approve it or not in the Agency pool.",
  "agencyPool.notify.approved.subject": "Order #{n}: extension approved",
  "agencyPool.notify.approved.body":
    "Wellmix approved {days} extra day(s) on order #{n}.",
  "agencyPool.notify.denied.subject": "Order #{n}: extension not approved",
  "agencyPool.notify.denied.body":
    "Wellmix did not approve {days} extra day(s) on order #{n}. The deadline stays the same.",
  "agencyPool.settings.sla": "Agency deadline with a locked order (days)",
  "agencyPool.settings.slaHint":
    'Counted from when the agency login clicks "Start work". When it ends the order returns to the pool.',
  "settings.error.agency_lock_sla_invalid":
    "Invalid agency deadline: use 1 to 90 days.",
};

export const zh = {
  "agencyPool.title": "代理机构订单池",
  "agencyPool.intro":
    "这里是待做设计稿的订单。点击“开始工作”即可接单：订单锁定给贵机构，{days} 天期限开始计时。每个账号一次只能处理一个订单。期限结束仍未完成，订单退回订单池，贵机构 24 小时内不能再接此单。",
  "agencyPool.introWellmix":
    "Wellmix 不再为订单指定代理机构。所有已登记的代理机构都能看到待做设计稿的订单；开始工作的机构在 {days} 天内持有该订单。期限结束，订单退回订单池。完成全部产品设计稿的机构与订单绑定。",
  "agencyPool.mine": "您手上的订单",
  "agencyPool.locksWellmix": "代理机构锁定的订单",
  "agencyPool.noMine": "您手上没有订单。请在下方订单池中选择。",
  "agencyPool.noLocks": "目前没有代理机构持有订单。",
  "agencyPool.pool": "订单池（{n}）",
  "agencyPool.empty": "没有等待代理机构的订单。",
  "agencyPool.busy": "您已有一个订单。完成其全部产品的设计稿后才能开始另一个。",
  "agencyPool.start": "开始工作",
  "agencyPool.blockedUntil": "贵机构的期限已过：{d} 后可再次接单",
  "agencyPool.progress": "已完成 {done}/{total} 个设计稿",
  "agencyPool.col.order": "订单",
  "agencyPool.col.agency": "代理机构",
  "agencyPool.col.user": "账号",
  "agencyPool.col.since": "开始",
  "agencyPool.col.deadline": "期限",
  "agencyPool.col.progress": "进度",
  "agencyPool.col.extension": "延期",
  "agencyPool.col.group": "产品组",
  "agencyPool.col.products": "待做设计稿的产品",
  "agencyPool.col.ready": "可以开始",
  "agencyPool.col.ended": "结束",
  "agencyPool.col.outcome": "结果",
  "agencyPool.history": "历史",
  "agencyPool.status.done": "已完成：机构与订单绑定",
  "agencyPool.status.expired": "期限已过：退回订单池",
  "agencyPool.status.active": "进行中",
  "agencyPool.extension.days": "增加天数",
  "agencyPool.extension.reason": "原因",
  "agencyPool.extension.request": "申请延期",
  "agencyPool.extension.window": "距期限结束不足 24 小时时才能申请延期。",
  "agencyPool.extension.pending": "申请增加 {days} 天：等待 Wellmix",
  "agencyPool.extension.approved": "已批准增加 {days} 天",
  "agencyPool.extension.denied": "增加 {days} 天：未批准",
  "agencyPool.approve": "批准",
  "agencyPool.deny": "不批准",
  "agencyPool.done.started": "已开始工作：订单已归贵机构，期限开始计时。",
  "agencyPool.done.requested": "已申请延期。Wellmix 将决定是否批准。",
  "agencyPool.done.approved": "延期已批准：期限已延长。",
  "agencyPool.done.denied": "延期未批准：期限不变。",
  "agencyPool.error.forbidden": "您无权执行此操作。",
  "agencyPool.error.not_in_pool": "该订单已不在订单池中。",
  "agencyPool.error.taken": "另一家代理机构已先开始此订单。",
  "agencyPool.error.user_busy": "您已有一个订单。完成后才能开始另一个。",
  "agencyPool.error.relock_blocked":
    "此订单在贵机构的期限过期不足 24 小时，暂时不能再接。",
  "agencyPool.error.extension_days_invalid": "请输入 1 至 30 天。",
  "agencyPool.error.extension_too_early":
    "距期限结束不足 24 小时时才能申请延期。",
  "agencyPool.error.extension_pending": "已有延期申请在等待 Wellmix。",
  "agencyPool.error.extension_not_pending": "该延期申请已有决定。",
  "agencyPool.error.lock_ended": "该订单的期限已结束。",
  "agencyPool.error.not_found": "未找到锁定记录。",
  "agencyPool.error.invalid_input": "数据无效，请检查字段。",
  "agencyPool.error.unexpected": "未能完成，请重试。",
  "agencyPool.link": "代理机构订单池（{n}）",
  "agencyPool.linkHint":
    "待做设计稿且没有代理机构的订单。开始工作的机构持有该订单。",
  "agencyPool.inPool": "在代理机构订单池中",
  "agencyPool.orderLocked": "由代理机构持有至 {d}",
  "agencyPool.partnersNote":
    "不再在此指定代理机构：在订单池中开始工作的机构持有该订单。",
  "agencyPool.task.extension": "代理机构申请延期",
  "agencyPool.notify.started.subject": "订单 #{n}：代理机构已开始工作",
  "agencyPool.notify.started.body":
    "{name} 已开始订单 #{n} 的设计稿工作。期限开始计时。",
  "agencyPool.notify.expired.subject": "订单 #{n}：代理机构期限已过",
  "agencyPool.notify.expired.body":
    "订单 #{n} 的期限已结束，但未完成全部产品的设计稿。订单已退回订单池，贵机构 24 小时后才能再次接单。",
  "agencyPool.notify.expiredWellmix.body":
    "订单 #{n} 的代理机构期限已结束，未完成全部产品的设计稿。订单已退回代理机构订单池。",
  "agencyPool.notify.extension.subject": "订单 #{n}：代理机构申请延期",
  "agencyPool.notify.extension.body":
    "{name} 申请为订单 #{n} 增加 {days} 天期限。请在代理机构订单池中批准或拒绝。",
  "agencyPool.notify.approved.subject": "订单 #{n}：延期已批准",
  "agencyPool.notify.approved.body":
    "Wellmix 已批准订单 #{n} 增加 {days} 天期限。",
  "agencyPool.notify.denied.subject": "订单 #{n}：延期未批准",
  "agencyPool.notify.denied.body":
    "Wellmix 未批准订单 #{n} 增加 {days} 天。期限不变。",
  "agencyPool.settings.sla": "代理机构锁定订单的期限（天）",
  "agencyPool.settings.slaHint":
    "从代理机构账号点击“开始工作”起计算。期限结束后订单退回订单池。",
  "settings.error.agency_lock_sla_invalid":
    "代理机构期限无效：请使用 1 至 90 天。",
};
