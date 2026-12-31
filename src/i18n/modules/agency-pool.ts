/**
 * Dicionário do módulo "agency-pool" (dono, 18/12/2026; docs/AGENCY_POOL.md):
 * o bolsão das agências, a trava do pedido com prazo e a postergação. Mesmas
 * chaves em pt, en e zh.
 */
export const pt = {
  "agencyPool.title": "Bolsão das agências",
  "agencyPool.intro":
    'Aqui ficam os seus trabalhos e os que esperam no bolsão, vindos de um pedido ou da atualização de um produto. Clique em "Iniciar trabalho" para ficar com um pedido: ele trava para a sua agência e o prazo de {days} dia(s) começa a contar. Cada login faz um trabalho por vez, com as artes e as fotos comerciais. No fim do prazo sem terminar, o pedido volta ao bolsão e a sua agência fica 24 h sem poder pegá-lo de novo.',
  "agencyPool.introWellmix":
    "A Wellmix não vincula mais a agência ao pedido. Toda agência cadastrada e o Designer da Wellmix veem os pedidos com arte por fazer; quem inicia o trabalho fica com o pedido por {days} dia(s), faz as artes e as fotos comerciais e recebe as pendências delas. Vencido o prazo, o pedido volta ao bolsão. Quem entrega as artes e as fotos de todos os produtos fica vinculado ao pedido.",
  "agencyPool.introDesigner":
    'Você é Designer da Wellmix: trabalha no bolsão como uma agência. "Iniciar trabalho" trava o pedido para você por {days} dia(s), com as mesmas regras: um pedido por vez, com as artes e as fotos comerciais, postergação nas últimas 24 h (outra pessoa da Wellmix decide) e, vencido o prazo, o pedido volta ao bolsão e a Wellmix fica 24 h sem poder pegá-lo de novo.',
  "agencyPool.wellmixDesigner": "Designer da Wellmix",
  "agencyPool.busy":
    "Você já está com um trabalho. Envie as artes e as fotos comerciais dele para iniciar outro.",
  "agencyPool.start": "Iniciar trabalho",
  "agencyPool.blockedUntil":
    "O prazo venceu com a sua agência: disponível para ela de novo em {d}",
  "agencyPool.blockedUntilWellmix":
    "O prazo venceu com a Wellmix: disponível para ela de novo em {d}",
  "agencyPool.col.order": "Pedido",
  "agencyPool.col.agency": "Agência",
  "agencyPool.col.user": "Login",
  "agencyPool.col.since": "Início",
  "agencyPool.col.ended": "Fim",
  "agencyPool.col.outcome": "Resultado",
  "agencyPool.history": "Histórico",
  "agencyPool.status.done": "Concluído: agência vinculada ao pedido",
  "agencyPool.status.doneWellmix":
    "Concluído: Designer da Wellmix vinculado ao pedido",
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
  "agencyPool.done.started_wellmix":
    "Trabalho iniciado: o pedido está com você e o prazo começou a contar. A arte e as pendências dela são suas.",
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
  "agencyPool.error.photo_request_pending":
    "Você está fazendo uma foto comercial. Envie-a para iniciar outro trabalho.",
  "agencyPool.task.photo.title": "Pedido #{n}: enviar a foto comercial",
  "agencyPool.task.photo.detail":
    "A arte está pronta. Falta a foto comercial de: {products}. Ela conta no prazo do trabalho; sem ela, o pedido volta ao bolsão.",
  "tasks.group.order_photo": "Enviar a foto comercial",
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
  "agencyPool.error.own_extension":
    "Você não decide a própria postergação: outra pessoa da Wellmix decide.",
  "agencyPool.error.not_found": "Trava não encontrada.",
  "agencyPool.error.invalid_input": "Dados inválidos. Confira os campos.",
  "agencyPool.error.unexpected": "Não foi possível concluir. Tente de novo.",
  "agencyPool.link": "Bolsão das agências ({n})",
  "agencyPool.partnersNote":
    "A agência não é mais vinculada aqui: a que inicia o trabalho no bolsão fica com o pedido.",
  "agencyPool.task.extension": "Postergação pedida pela agência",
  "agencyPool.notify.started.subject": "Pedido #{n}: trabalho da arte iniciado",
  "agencyPool.notify.started.body":
    "{name} iniciou o trabalho de arte do pedido #{n}. O prazo começou a contar.",
  "agencyPool.notify.expired.subject": "Pedido #{n}: prazo da agência vencido",
  "agencyPool.notify.expired.body":
    "O prazo do pedido #{n} terminou sem as artes e as fotos comerciais de todos os produtos. O pedido voltou ao bolsão e a sua agência só pode pegá-lo de novo depois de 24 h.",
  "agencyPool.notify.expiredWellmix.body":
    "O prazo da agência no pedido #{n} terminou sem as artes e as fotos comerciais de todos os produtos. O pedido voltou ao bolsão das agências.",
  "agencyPool.notify.extension.subject":
    "Pedido #{n}: postergação da arte pedida",
  "agencyPool.notify.extension.body":
    "{name} pediu mais {days} dia(s) de prazo no pedido #{n}. Autorize ou não no passo Artwork.",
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
  "agencyWork.title": "Trabalhos de Artwork e foto comercial ({n})",
  "agencyWork.empty": "Nenhum trabalho com você nem no bolsão agora.",
  "agencyWork.open": "Abrir o trabalho",
  "agencyWork.col.work": "Trabalho",
  "agencyWork.col.origin": "Origem",
  "agencyWork.col.who": "Com quem está",
  "agencyWork.col.todo": "O que fazer",
  "agencyWork.col.art": "Artes feitas",
  "agencyWork.col.photo": "Fotos comerciais",
  "agencyWork.col.extension": "Postergação",
  "agencyWork.origin.order": "Pedido",
  "agencyWork.origin.product": "Atualização de produto",
  "agencyWork.state.mine": "Com você",
  "agencyWork.state.other": "Com outro login",
  "agencyWork.state.pool": "No bolsão: livre",
  "agencyWork.state.review": "Aguardando a validação",
  "agencyWork.todo.pool": "{ready} de {n} produto(s) prontos para começar",
  "agencyWork.todo.art": "Enviar o Artwork: faltam {n}",
  "agencyWork.todo.photo": "Enviar a foto comercial: faltam {n}",
  "agencyWork.todo.fix": "Corrigir a arte ({n})",
  "agencyWork.todo.review": "Validar o que o time enviou",
  "productWork.title": "Informações e fotos do produto",
  "productWork.code": "Código",
  "productWork.ean": "EAN",
  "productWork.brand": "Marca",
  "productWork.material": "Material",
  "productWork.pack": "Embalagem",
  "productWork.perBox": "Peças por caixa",
  "productWork.weight": "Peso líquido da peça",
  "productWork.dun": "DUN-14",
  "productWork.description": "Descrição do produto",
  "productWork.missing": "Não informado",
  "productWork.file": "Abrir o arquivo",
  "productWork.noMedia": "Nenhuma foto deste produto ainda.",
};

export const en = {
  "agencyPool.title": "Agency pool",
  "agencyPool.intro":
    'Your jobs and the ones waiting in the pool are listed here, from an order or from a product update. Click "Start work" to take an order: it is locked to your agency and the {days}-day deadline starts. Each login does one job at a time, including artworks and commercial photos. If the deadline ends before you finish, the order returns to the pool and your agency cannot take it again for 24 h.',
  "agencyPool.introWellmix":
    "Wellmix no longer assigns the agency to the order. Every registered agency and the Wellmix designer see the orders with artwork to do; whoever starts work keeps the order for {days} day(s), makes the artworks and commercial photos and receives their tasks. When the deadline ends, the order returns to the pool. Whoever delivers the artworks and photos of every product stays linked to the order.",
  "agencyPool.introDesigner":
    'You are a Wellmix designer: you work in the pool like an agency. "Start work" locks the order to you for {days} day(s), with the same rules: one order at a time, including artworks and commercial photos, an extension in the last 24 h (someone else at Wellmix decides) and, when the deadline ends, the order returns to the pool and Wellmix cannot take it again for 24 h.',
  "agencyPool.wellmixDesigner": "Wellmix designer",
  "agencyPool.busy":
    "You already have a job. Send its artworks and commercial photos to start another one.",
  "agencyPool.start": "Start work",
  "agencyPool.blockedUntil":
    "The deadline expired with your agency: available to it again on {d}",
  "agencyPool.blockedUntilWellmix":
    "The deadline expired with Wellmix: available to it again on {d}",
  "agencyPool.col.order": "Order",
  "agencyPool.col.agency": "Agency",
  "agencyPool.col.user": "Login",
  "agencyPool.col.since": "Start",
  "agencyPool.col.ended": "End",
  "agencyPool.col.outcome": "Outcome",
  "agencyPool.history": "History",
  "agencyPool.status.done": "Done: agency linked to the order",
  "agencyPool.status.doneWellmix": "Done: Wellmix designer linked to the order",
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
  "agencyPool.done.started_wellmix":
    "Work started: the order is with you and the deadline is running. Its artwork and tasks are yours.",
  "agencyPool.done.requested":
    "Extension requested. Wellmix will approve it or not.",
  "agencyPool.done.approved": "Extension approved: the deadline was extended.",
  "agencyPool.done.denied":
    "Extension not approved: the deadline stays the same.",
  "agencyPool.error.forbidden": "You cannot do this.",
  "agencyPool.error.not_in_pool": "This order is no longer in the pool.",
  "agencyPool.error.taken": "Another agency started work on this order first.",
  "agencyPool.error.user_busy":
    "You already have an order. Finish it to start another one.",
  "agencyPool.error.photo_request_pending":
    "You are making a commercial photo. Send it to start another job.",
  "agencyPool.task.photo.title": "Order #{n}: send the commercial photo",
  "agencyPool.task.photo.detail":
    "The artwork is done. The commercial photo is missing for: {products}. It counts in the job deadline; without it, the order returns to the pool.",
  "tasks.group.order_photo": "Send the commercial photo",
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
  "agencyPool.error.own_extension":
    "You cannot decide your own extension: someone else at Wellmix decides.",
  "agencyPool.error.not_found": "Lock not found.",
  "agencyPool.error.invalid_input": "Invalid data. Check the fields.",
  "agencyPool.error.unexpected": "Could not finish. Try again.",
  "agencyPool.link": "Agency pool ({n})",
  "agencyPool.partnersNote":
    "The agency is no longer assigned here: the one that starts work in the pool keeps the order.",
  "agencyPool.task.extension": "Extension requested by the agency",
  "agencyPool.notify.started.subject": "Order #{n}: artwork work started",
  "agencyPool.notify.started.body":
    "{name} started the artwork of order #{n}. The deadline is running.",
  "agencyPool.notify.expired.subject": "Order #{n}: agency deadline expired",
  "agencyPool.notify.expired.body":
    "The deadline of order #{n} ended without the artworks and commercial photos of every product. The order returned to the pool and your agency can only take it again after 24 h.",
  "agencyPool.notify.expiredWellmix.body":
    "The agency deadline of order #{n} ended without the artworks and commercial photos of every product. The order returned to the agency pool.",
  "agencyPool.notify.extension.subject":
    "Order #{n}: artwork extension requested",
  "agencyPool.notify.extension.body":
    "{name} requested {days} extra day(s) on order #{n}. Approve it or not in the Artwork step.",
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
  "agencyWork.title": "Artwork and commercial photo jobs ({n})",
  "agencyWork.empty": "No jobs with you or in the pool right now.",
  "agencyWork.open": "Open the job",
  "agencyWork.col.work": "Job",
  "agencyWork.col.origin": "Origin",
  "agencyWork.col.who": "With whom",
  "agencyWork.col.todo": "What to do",
  "agencyWork.col.art": "Artworks done",
  "agencyWork.col.photo": "Commercial photos",
  "agencyWork.col.extension": "Extension",
  "agencyWork.origin.order": "Order",
  "agencyWork.origin.product": "Product update",
  "agencyWork.state.mine": "With you",
  "agencyWork.state.other": "With another login",
  "agencyWork.state.pool": "In the pool: free",
  "agencyWork.state.review": "Waiting for approval",
  "agencyWork.todo.pool": "{ready} of {n} product(s) ready to start",
  "agencyWork.todo.art": "Send the artwork: {n} left",
  "agencyWork.todo.photo": "Send the commercial photo: {n} left",
  "agencyWork.todo.fix": "Fix the artwork ({n})",
  "agencyWork.todo.review": "Approve what the team sent",
  "productWork.title": "Product information and photos",
  "productWork.code": "Code",
  "productWork.ean": "EAN",
  "productWork.brand": "Brand",
  "productWork.material": "Material",
  "productWork.pack": "Packaging",
  "productWork.perBox": "Pieces per box",
  "productWork.weight": "Net weight per piece",
  "productWork.dun": "DUN-14",
  "productWork.description": "Product description",
  "productWork.missing": "Not provided",
  "productWork.file": "Open the file",
  "productWork.noMedia": "No photos of this product yet.",
};

export const zh = {
  "agencyPool.title": "代理机构订单池",
  "agencyPool.intro":
    "这里列出您的任务和任务池中等待的任务，来源为订单或产品更新。点击“开始工作”即可接单：订单锁定给贵机构，{days} 天期限开始计时。每个账号一次只能处理一项任务，包括设计稿和商业图。期限结束仍未完成，订单退回订单池，贵机构 24 小时内不能再接此单。",
  "agencyPool.introWellmix":
    "Wellmix 不再为订单指定代理机构。所有已登记的代理机构和 Wellmix 设计师都能看到待做设计稿的订单；开始工作的一方在 {days} 天内持有该订单，制作设计稿和商业图并接收相关待办。期限结束，订单退回订单池。提交全部产品设计稿和商业图的一方与订单绑定。",
  "agencyPool.introDesigner":
    "您是 Wellmix 设计师：在订单池中的工作方式与代理机构相同。“开始工作”会将订单锁定给您 {days} 天，规则相同：一次一个订单（包括设计稿和商业图），最后 24 小时内可申请延期（由 Wellmix 的其他人决定），期限结束订单退回订单池，Wellmix 在 24 小时内不能再次接该订单。",
  "agencyPool.wellmixDesigner": "Wellmix 设计师",
  "agencyPool.busy":
    "您已有一项任务。请先提交该任务的设计稿和商业图，再开始下一项。",
  "agencyPool.start": "开始工作",
  "agencyPool.blockedUntil": "贵机构的期限已过：{d} 后可再次接单",
  "agencyPool.blockedUntilWellmix": "Wellmix 的期限已过：{d} 后可再次接单",
  "agencyPool.col.order": "订单",
  "agencyPool.col.agency": "代理机构",
  "agencyPool.col.user": "账号",
  "agencyPool.col.since": "开始",
  "agencyPool.col.ended": "结束",
  "agencyPool.col.outcome": "结果",
  "agencyPool.history": "历史",
  "agencyPool.status.done": "已完成：机构与订单绑定",
  "agencyPool.status.doneWellmix": "已完成：Wellmix 设计师与订单绑定",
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
  "agencyPool.done.started_wellmix":
    "已开始工作：订单已归您，期限开始计时。该订单的设计稿和待办由您负责。",
  "agencyPool.done.requested": "已申请延期。Wellmix 将决定是否批准。",
  "agencyPool.done.approved": "延期已批准：期限已延长。",
  "agencyPool.done.denied": "延期未批准：期限不变。",
  "agencyPool.error.forbidden": "您无权执行此操作。",
  "agencyPool.error.not_in_pool": "该订单已不在订单池中。",
  "agencyPool.error.taken": "另一家代理机构已先开始此订单。",
  "agencyPool.error.user_busy": "您已有一个订单，请先完成。",
  "agencyPool.error.photo_request_pending":
    "您正在制作一张商业图。请先提交，再开始其他任务。",
  "agencyPool.task.photo.title": "订单 #{n}：提交商业图",
  "agencyPool.task.photo.detail":
    "设计稿已完成。以下产品还缺商业图：{products}。商业图计入任务期限；未提交则订单退回订单池。",
  "tasks.group.order_photo": "提交商业图",
  "agencyPool.error.relock_blocked":
    "此订单在贵机构的期限过期不足 24 小时，暂时不能再接。",
  "agencyPool.error.extension_days_invalid": "请输入 1 至 30 天。",
  "agencyPool.error.extension_too_early":
    "距期限结束不足 24 小时时才能申请延期。",
  "agencyPool.error.extension_pending": "已有延期申请在等待 Wellmix。",
  "agencyPool.error.extension_not_pending": "该延期申请已有决定。",
  "agencyPool.error.lock_ended": "该订单的期限已结束。",
  "agencyPool.error.own_extension":
    "您不能决定自己的延期申请：由 Wellmix 的其他人决定。",
  "agencyPool.error.not_found": "未找到锁定记录。",
  "agencyPool.error.invalid_input": "数据无效，请检查字段。",
  "agencyPool.error.unexpected": "未能完成，请重试。",
  "agencyPool.link": "代理机构订单池（{n}）",
  "agencyPool.partnersNote":
    "不再在此指定代理机构：在订单池中开始工作的机构持有该订单。",
  "agencyPool.task.extension": "代理机构申请延期",
  "agencyPool.notify.started.subject": "订单 #{n}：设计稿工作已开始",
  "agencyPool.notify.started.body":
    "{name} 已开始订单 #{n} 的设计稿工作。期限开始计时。",
  "agencyPool.notify.expired.subject": "订单 #{n}：代理机构期限已过",
  "agencyPool.notify.expired.body":
    "订单 #{n} 的期限已结束，但未完成全部产品的设计稿和商业图。订单已退回订单池，贵机构 24 小时后才能再次接单。",
  "agencyPool.notify.expiredWellmix.body":
    "订单 #{n} 的代理机构期限已结束，未完成全部产品的设计稿和商业图。订单已退回代理机构订单池。",
  "agencyPool.notify.extension.subject": "订单 #{n}：设计稿申请延期",
  "agencyPool.notify.extension.body":
    "{name} 申请为订单 #{n} 增加 {days} 天期限。请在设计稿步骤中批准或拒绝。",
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
  "agencyWork.title": "设计稿与商业图任务（{n}）",
  "agencyWork.empty": "目前没有您的任务，任务池中也没有任务。",
  "agencyWork.open": "打开任务",
  "agencyWork.col.work": "任务",
  "agencyWork.col.origin": "来源",
  "agencyWork.col.who": "负责人",
  "agencyWork.col.todo": "待办内容",
  "agencyWork.col.art": "已完成设计稿",
  "agencyWork.col.photo": "商业图",
  "agencyWork.col.extension": "延期",
  "agencyWork.origin.order": "订单",
  "agencyWork.origin.product": "产品更新",
  "agencyWork.state.mine": "由您负责",
  "agencyWork.state.other": "由其他账号负责",
  "agencyWork.state.pool": "任务池：可领取",
  "agencyWork.state.review": "等待审核",
  "agencyWork.todo.pool": "{n} 个产品中 {ready} 个可开始",
  "agencyWork.todo.art": "提交设计稿：还差 {n} 个",
  "agencyWork.todo.photo": "提交商业图：还差 {n} 张",
  "agencyWork.todo.fix": "修改设计稿（{n}）",
  "agencyWork.todo.review": "审核团队提交的作品",
  "productWork.title": "产品信息与照片",
  "productWork.code": "编码",
  "productWork.ean": "EAN 条码",
  "productWork.brand": "品牌",
  "productWork.material": "材质",
  "productWork.pack": "包装",
  "productWork.perBox": "每箱数量",
  "productWork.weight": "单件净重",
  "productWork.dun": "DUN-14 箱码",
  "productWork.description": "产品描述",
  "productWork.missing": "未填写",
  "productWork.file": "打开文件",
  "productWork.noMedia": "该产品暂无照片。",
};
