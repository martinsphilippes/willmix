/**
 * Dicionário do fechamento automático da Solicitação de Booking, da ficha
 * "Booking Request" e do adiantamento da produção (dono, 22/12/2026;
 * docs/FREIGHT_BOOKING.md). Mesmas chaves em pt, en e zh.
 */
export const pt = {
  "freightBooking.category.glass": "Wellmix Glass",
  "freightBooking.category.ceramic": "Cerâmica",
  "freightBooking.category.toys": "Brinquedos",
  "freightBooking.category.other": "UD Diversos",
  "freightBooking.col.category": "Categoria",
  "freightBooking.col.destination": "Porto de destino",
  "freightBooking.col.address": "Local de envio",
  "freightBooking.col.ready": "Carga pronta",
  "freightBooking.group.noAddress": "sem local de envio",
  "freightBooking.group.noDestination": "sem porto de destino",
  "freightBooking.problem.missing_shipping":
    "Falta o local de envio, o porto de origem ou o de destino de algum pedido.",
  "freightBooking.problem.over_weight":
    "O peso passa do limite do container ({kg} kg).",
  "freightBooking.error.freight_booking_missing_shipping":
    "Falta o local de envio, o porto de origem ou o de destino de algum pedido.",
  "freightBooking.error.freight_booking_over_weight":
    "O peso passa do limite do container: a solicitação não pode ser enviada.",
  "freightBooking.error.freight_booking_document_required":
    "Anexe o documento do booking (Freight Reference).",
  "freightBooking.error.freight_advance_closed":
    "Esta pergunta já foi respondida ou o prazo passou.",
  "freightBooking.error.freight_advance_date":
    "Informe a nova data de inspeção, de hoje até o novo ETD.",
  "freightBooking.weight": "{kg} kg por container (limite {max} kg)",
  "freightBooking.auto.title": "O que o portal vai fazer",
  "freightBooking.auto.send":
    "Fecha e envia ao agente de carga na próxima passada: {reason}.",
  "freightBooking.auto.wait.deadline":
    "Fica aberta recebendo novas inspeções até {date} (ou até 5 containers) e então fecha sozinha.",
  "freightBooking.auto.wait.answer":
    "Espera a resposta dos Suppliers sobre adiantar a produção, até {date}.",
  "freightBooking.auto.wait.inspection":
    "Espera a inspeção do pedido que o Supplier adiantou, até {date}.",
  "freightBooking.auto.ask":
    "Um container só: vai perguntar aos Suppliers se adiantam {n} pedido(s) para {date}.",
  "freightBooking.auto.none.no_container":
    "Espera novas inspeções: ainda não fecha um container a 98%.",
  "freightBooking.auto.none.incomplete":
    "O portal não fecha este grupo sozinho: falta caixa, CBM, peso, local ou porto de algum pedido. Monte à mão.",
  "freightBooking.auto.manual":
    "Pedido só do portal (teste): o portal nunca envia sozinho. Monte à mão.",
  "freightBooking.reason.value":
    "um container acima do valor das Configurações",
  "freightBooking.reason.deadline": "a folga até o Prazo de entrega acabou",
  "freightBooking.reason.max": "chegou a 5 containers",
  "freightBooking.reason.advance": "a produção adiantada entrou",
  "freightBooking.reason.single":
    "nenhum outro pedido completa mais um container",
  "freightBooking.detail.auto": "Fechada pelo portal: {reason}.",
  "freightBooking.notify.auto.subject":
    "Solicitação de Booking #{n} fechada e enviada",
  "freightBooking.notify.auto.body":
    "O portal enviou ao agente de carga {containers} container(s) com {orders} pedido(s).",
  "freightBooking.notify.noAgent.subject":
    "Solicitação de Booking #{n} sem agente de carga",
  "freightBooking.notify.noAgent.body":
    "O portal fechou {containers} container(s) com {orders} pedido(s). Escolha o agente de carga e envie.",
  "freightBooking.task.agent.title":
    "Escolher o agente de carga da Solicitação de Booking #{n}",
  "freightBooking.sheet.title": "Ficha do booking",
  "freightBooking.sheet.pdf": "Baixar o PDF",
  "freightBooking.sheet.orders": "Pedidos de compra",
  "freightBooking.sheet.supplier": "Supplier",
  "freightBooking.sheet.address": "Local de estufagem",
  "freightBooking.sheet.contact": "Contato",
  "freightBooking.sheet.reach": "E-mail / telefone",
  "freightBooking.sheet.incoterm": "Incoterm / local",
  "freightBooking.sheet.ready": "Data da carga pronta",
  "freightBooking.sheet.quantity": "Quantidade de containers",
  "freightBooking.sheet.type": "Tipo de container",
  "freightBooking.sheet.commodity": "Mercadoria",
  "freightBooking.sheet.gross": "Peso bruto (kg)",
  "freightBooking.sheet.grossValue": "{total} no total · {each} por container",
  "freightBooking.sheet.cbm": "CBM total",
  "freightBooking.sheet.pol": "Porto de embarque",
  "freightBooking.sheet.pod": "Porto de destino",
  "freightBooking.sheet.inspection": "Inspeção",
  "freightBooking.sheet.inspection.ok": "Aprovada",
  "freightBooking.sheet.inspection.no": "Pendente",
  "freightBooking.sheet.dangerous": "Carga perigosa",
  "freightBooking.sheet.reference": "Freight Reference",
  "freightBooking.sheet.reference.none":
    "O agente de carga envia com o booking",
  "freightBooking.sheet.instructions": "Instruções especiais",
  "freightBooking.yes": "Sim",
  "freightBooking.no": "Não",
  "freightBooking.detail.document": "Documento do booking (Freight Reference)",
  "freightBooking.detail.documentOpen": "Abrir o documento do booking",
  "freightAdvance.title": "Adiantar a produção do pedido #{n}",
  "freightAdvance.intro":
    "Um container com outros pedidos seus está quase pronto para embarcar, e este pedido ajudaria a completar mais um. Você consegue adiantar a produção para {date}?",
  "freightAdvance.current": "ETD de hoje",
  "freightAdvance.requested": "Novo ETD pedido",
  "freightAdvance.due": "Responda até",
  "freightAdvance.address": "Local de envio do container",
  "freightAdvance.yes": "Sim, adianto",
  "freightAdvance.no": "Não consigo",
  "freightAdvance.inspectionAt": "Nova data de inspeção",
  "freightAdvance.yesHint":
    "O ETD do pedido passa para {date} e a inspeção fica marcada para a data que você informar. O container espera a inspeção aprovada até o dia seguinte a essa data.",
  "freightAdvance.note": "Observação",
  "freightAdvance.status.pending": "Esperando a resposta",
  "freightAdvance.status.accepted": "Vai adiantar",
  "freightAdvance.status.declined": "Não vai adiantar",
  "freightAdvance.status.expired": "Sem resposta no prazo",
  "freightAdvance.status.cancelled": "Não é mais preciso",
  "freightAdvance.answered": "Inspeção em {date}.",
  "freightAdvance.list": "Pedidos de adiantamento aos Suppliers",
  "freightAdvance.inspectionLink": "Abrir a inspeção do pedido",
  "freightAdvance.task.title": "Responder se adianta a produção do pedido #{n}",
  "freightAdvance.task.detail": "Novo ETD pedido: {date}",
  "freightAdvance.notify.ask.subject":
    "Dá para adiantar a produção do pedido #{n}?",
  "freightAdvance.notify.ask.body":
    "Para completar um container, precisamos do pedido pronto até {date}. Responda até {due}.",
  "freightAdvance.notify.yes.subject": "O Supplier adianta o pedido #{n}",
  "freightAdvance.notify.yes.body":
    "Inspeção em {date}, ETD até {etd}. O booking espera essa inspeção.",
  "freightAdvance.notify.no.subject": "O Supplier não adianta o pedido #{n}",
  "freightAdvance.notify.no.body": "Observação: {note}",
  "tasks.group.freight_advance": "Adiantar a produção",
  "stepTouch.screen.freightAdvance": "a tela de adiantar a produção",
  "freightBooking.settings.title":
    "Fechamento automático da Solicitação de Booking",
  "freightBooking.settings.transit": "Tempo de trânsito (dias)",
  "freightBooking.settings.slack": "Folga X antes do embarque limite (dias)",
  "freightBooking.settings.value": "1 container libera acima de (USD)",
  "freightBooking.settings.window":
    "Procurar pedidos até quantos dias depois do ETD",
  "freightBooking.settings.advance":
    "Novo ETD pedido ao Supplier: ETD + (dias)",
  "freightBooking.settings.answer": "Prazo da resposta do Supplier (dias)",
  "freightBooking.settings.agent": "Agente de carga do envio automático",
  "freightBooking.settings.agent.only": "O único agente ativo",
  "orderShipping.field.contact": "Contato do Supplier para o agente de carga",
  "orderShipping.contact.pick": "Escolher do cadastro",
  "orderShipping.contact.new": "Outro contato (digite abaixo)",
  "orderShipping.contact.name": "Nome",
  "orderShipping.contact.email": "E-mail",
  "orderShipping.contact.phone": "Telefone",
  "orderShipping.contact.saved":
    "O contato novo fica salvo para os próximos pedidos.",
  "orderShipping.field.dangerousGoods": "Carga perigosa",
  "orderShipping.dangerous.battery":
    "Há produto com pilha ou bateria neste pedido.",
  "orderShipping.dangerous.unknown":
    "Não informado: a Wellmix informa na validação.",
  "orderShipping.dangerousInput": "Carga perigosa (o Supplier não informou)",
  "orderShipping.missing.contact": "o contato (nome, e-mail e telefone)",
  "orderShipping.error.shipping_missing_contact":
    "Falta o contato: nome, e-mail e telefone.",
  "orderShipping.error.shipping_invalid_contact":
    "O e-mail do contato não é válido.",
  "orderShipping.error.shipping_dangerous_required":
    "Informe se é carga perigosa antes de aprovar.",
  "inspectionV2.slot.battery_closure": "Foto 8 · Fechamento da bateria",
  "inspectionV2.hint.battery_closure":
    "O compartimento da pilha ou bateria fechado, com o parafuso ou a trava à vista.",
  "inspectionSheet.error.inspection_sheet_missing_packing":
    "O produto não passa da inspeção sem as peças da caixa master e o CBM.",
};

export const en: Record<keyof typeof pt, string> = {
  "freightBooking.category.glass": "Wellmix Glass",
  "freightBooking.category.ceramic": "Ceramics",
  "freightBooking.category.toys": "Toys",
  "freightBooking.category.other": "General household goods",
  "freightBooking.col.category": "Category",
  "freightBooking.col.destination": "Destination port",
  "freightBooking.col.address": "Loading address",
  "freightBooking.col.ready": "Cargo ready",
  "freightBooking.group.noAddress": "no loading address",
  "freightBooking.group.noDestination": "no destination port",
  "freightBooking.problem.missing_shipping":
    "An order lacks the loading address, the origin port or the destination port.",
  "freightBooking.problem.over_weight":
    "The weight is above the container limit ({kg} kg).",
  "freightBooking.error.freight_booking_missing_shipping":
    "An order lacks the loading address, the origin port or the destination port.",
  "freightBooking.error.freight_booking_over_weight":
    "The weight is above the container limit: the request cannot be sent.",
  "freightBooking.error.freight_booking_document_required":
    "Attach the booking document (Freight Reference).",
  "freightBooking.error.freight_advance_closed":
    "This question was already answered or the deadline has passed.",
  "freightBooking.error.freight_advance_date":
    "Enter the new inspection date, from today to the new ETD.",
  "freightBooking.weight": "{kg} kg per container (limit {max} kg)",
  "freightBooking.auto.title": "What the portal will do",
  "freightBooking.auto.send":
    "Closes and sends to the freight forwarder on the next run: {reason}.",
  "freightBooking.auto.wait.deadline":
    "Stays open for new inspections until {date} (or 5 containers), then closes by itself.",
  "freightBooking.auto.wait.answer":
    "Waits for the Suppliers to answer about advancing production, until {date}.",
  "freightBooking.auto.wait.inspection":
    "Waits for the inspection of the order the Supplier is advancing, until {date}.",
  "freightBooking.auto.ask":
    "Only one container: it will ask the Suppliers to advance {n} order(s) to {date}.",
  "freightBooking.auto.none.no_container":
    "Waits for new inspections: no container reaches 98% yet.",
  "freightBooking.auto.none.incomplete":
    "The portal does not close this group by itself: an order lacks carton, CBM, weight, address or port. Build it by hand.",
  "freightBooking.auto.manual":
    "Portal-only order (test): the portal never sends it by itself. Build it by hand.",
  "freightBooking.reason.value": "one container above the value in Settings",
  "freightBooking.reason.deadline":
    "no slack left before the delivery deadline",
  "freightBooking.reason.max": "it reached 5 containers",
  "freightBooking.reason.advance": "the advanced production came in",
  "freightBooking.reason.single": "no other order fills another container",
  "freightBooking.detail.auto": "Closed by the portal: {reason}.",
  "freightBooking.notify.auto.subject": "Booking Request #{n} closed and sent",
  "freightBooking.notify.auto.body":
    "The portal sent the freight forwarder {containers} container(s) with {orders} order(s).",
  "freightBooking.notify.noAgent.subject":
    "Booking Request #{n} has no freight forwarder",
  "freightBooking.notify.noAgent.body":
    "The portal closed {containers} container(s) with {orders} order(s). Choose the freight forwarder and send.",
  "freightBooking.task.agent.title":
    "Choose the freight forwarder for Booking Request #{n}",
  "freightBooking.sheet.title": "Booking sheet",
  "freightBooking.sheet.pdf": "Download PDF",
  "freightBooking.sheet.orders": "Purchase Order",
  "freightBooking.sheet.supplier": "Supplier Name",
  "freightBooking.sheet.address": "Loading Address",
  "freightBooking.sheet.contact": "Contact Person",
  "freightBooking.sheet.reach": "E-mail / Phone",
  "freightBooking.sheet.incoterm": "Incoterm / Named Place",
  "freightBooking.sheet.ready": "Cargo Ready Date",
  "freightBooking.sheet.quantity": "Container Quantity",
  "freightBooking.sheet.type": "Container Type",
  "freightBooking.sheet.commodity": "Commodity",
  "freightBooking.sheet.gross": "Gross Weight (kg)",
  "freightBooking.sheet.grossValue": "{total} total · {each} per container",
  "freightBooking.sheet.cbm": "Total CBM",
  "freightBooking.sheet.pol": "Port of Loading",
  "freightBooking.sheet.pod": "Port of Discharge",
  "freightBooking.sheet.inspection": "Inspection Status",
  "freightBooking.sheet.inspection.ok": "Approved",
  "freightBooking.sheet.inspection.no": "Pending",
  "freightBooking.sheet.dangerous": "Dangerous Goods",
  "freightBooking.sheet.reference": "Freight Reference",
  "freightBooking.sheet.reference.none":
    "Sent by the freight forwarder with the booking",
  "freightBooking.sheet.instructions": "Special Instructions",
  "freightBooking.yes": "Yes",
  "freightBooking.no": "No",
  "freightBooking.detail.document": "Booking document (Freight Reference)",
  "freightBooking.detail.documentOpen": "Open the booking document",
  "freightAdvance.title": "Advance the production of order #{n}",
  "freightAdvance.intro":
    "A container with other orders of yours is about to ship, and this order would help fill one more. Can you advance its production to {date}?",
  "freightAdvance.current": "Current ETD",
  "freightAdvance.requested": "Requested ETD",
  "freightAdvance.due": "Answer by",
  "freightAdvance.address": "Container loading address",
  "freightAdvance.yes": "Yes, I can",
  "freightAdvance.no": "No, I cannot",
  "freightAdvance.inspectionAt": "New inspection date",
  "freightAdvance.yesHint":
    "The order ETD moves to {date} and the inspection is set for the date you enter. The container waits for the approved inspection until the day after that date.",
  "freightAdvance.note": "Note",
  "freightAdvance.status.pending": "Waiting for the answer",
  "freightAdvance.status.accepted": "Will advance",
  "freightAdvance.status.declined": "Will not advance",
  "freightAdvance.status.expired": "No answer in time",
  "freightAdvance.status.cancelled": "No longer needed",
  "freightAdvance.answered": "Inspection on {date}.",
  "freightAdvance.list": "Requests to Suppliers to advance production",
  "freightAdvance.inspectionLink": "Open the order inspection",
  "freightAdvance.task.title": "Answer whether you can advance order #{n}",
  "freightAdvance.task.detail": "Requested ETD: {date}",
  "freightAdvance.notify.ask.subject":
    "Can you advance the production of order #{n}?",
  "freightAdvance.notify.ask.body":
    "To fill a container, we need the order ready by {date}. Please answer by {due}.",
  "freightAdvance.notify.yes.subject": "The Supplier will advance order #{n}",
  "freightAdvance.notify.yes.body":
    "Inspection on {date}, ETD by {etd}. The booking waits for that inspection.",
  "freightAdvance.notify.no.subject":
    "The Supplier will not advance order #{n}",
  "freightAdvance.notify.no.body": "Note: {note}",
  "tasks.group.freight_advance": "Advance production",
  "stepTouch.screen.freightAdvance": "the advance production screen",
  "freightBooking.settings.title": "Automatic closing of the Booking Request",
  "freightBooking.settings.transit": "Transit time (days)",
  "freightBooking.settings.slack": "Slack X before the latest departure (days)",
  "freightBooking.settings.value": "One container is released above (USD)",
  "freightBooking.settings.window":
    "Look for orders up to this many days after the ETD",
  "freightBooking.settings.advance":
    "New ETD asked of the Supplier: ETD + (days)",
  "freightBooking.settings.answer":
    "Deadline for the Supplier to answer (days)",
  "freightBooking.settings.agent":
    "Freight forwarder for the automatic sending",
  "freightBooking.settings.agent.only": "The only active forwarder",
  "orderShipping.field.contact": "Supplier contact for the freight forwarder",
  "orderShipping.contact.pick": "Choose from saved contacts",
  "orderShipping.contact.new": "Another contact (type below)",
  "orderShipping.contact.name": "Name",
  "orderShipping.contact.email": "E-mail",
  "orderShipping.contact.phone": "Phone",
  "orderShipping.contact.saved": "A new contact is saved for the next orders.",
  "orderShipping.field.dangerousGoods": "Dangerous goods",
  "orderShipping.dangerous.battery": "This order has a product with a battery.",
  "orderShipping.dangerous.unknown":
    "Not informed: Wellmix fills it in on validation.",
  "orderShipping.dangerousInput":
    "Dangerous goods (not informed by the Supplier)",
  "orderShipping.missing.contact": "the contact (name, e-mail and phone)",
  "orderShipping.error.shipping_missing_contact":
    "The contact is missing: name, e-mail and phone.",
  "orderShipping.error.shipping_invalid_contact":
    "The contact e-mail is not valid.",
  "orderShipping.error.shipping_dangerous_required":
    "Say whether it is dangerous goods before approving.",
  "inspectionV2.slot.battery_closure": "Photo 8 · Battery closure",
  "inspectionV2.hint.battery_closure":
    "The battery compartment closed, with the screw or lock visible.",
  "inspectionSheet.error.inspection_sheet_missing_packing":
    "The product cannot pass inspection without the pieces per master carton and the CBM.",
};

export const zh: Record<keyof typeof pt, string> = {
  "freightBooking.category.glass": "Wellmix Glass",
  "freightBooking.category.ceramic": "陶瓷",
  "freightBooking.category.toys": "玩具",
  "freightBooking.category.other": "日用百货",
  "freightBooking.col.category": "类别",
  "freightBooking.col.destination": "目的港",
  "freightBooking.col.address": "装柜地址",
  "freightBooking.col.ready": "货物就绪",
  "freightBooking.group.noAddress": "无装柜地址",
  "freightBooking.group.noDestination": "无目的港",
  "freightBooking.problem.missing_shipping":
    "有订单缺少装柜地址、起运港或目的港。",
  "freightBooking.problem.over_weight": "重量超过集装箱上限（{kg} kg）。",
  "freightBooking.error.freight_booking_missing_shipping":
    "有订单缺少装柜地址、起运港或目的港。",
  "freightBooking.error.freight_booking_over_weight":
    "重量超过集装箱上限：申请不能发送。",
  "freightBooking.error.freight_booking_document_required":
    "请上传订舱文件（Freight Reference）。",
  "freightBooking.error.freight_advance_closed": "该询问已回复或已过期。",
  "freightBooking.error.freight_advance_date":
    "请填写新的验货日期（今天至新 ETD 之间）。",
  "freightBooking.weight": "每柜 {kg} kg（上限 {max} kg）",
  "freightBooking.auto.title": "系统将执行",
  "freightBooking.auto.send": "下次运行时关闭并发送给货代：{reason}。",
  "freightBooking.auto.wait.deadline":
    "继续接收新的验货至 {date}（或满 5 柜），然后自动关闭。",
  "freightBooking.auto.wait.answer": "等待供应商回复是否提前生产，至 {date}。",
  "freightBooking.auto.wait.inspection":
    "等待供应商提前生产的订单验货，至 {date}。",
  "freightBooking.auto.ask":
    "仅一个柜：将询问供应商能否把 {n} 个订单提前到 {date}。",
  "freightBooking.auto.none.no_container":
    "等待新的验货：尚不足一个 98% 的整柜。",
  "freightBooking.auto.none.incomplete":
    "系统不会自动关闭该组：有订单缺少外箱、体积、重量、地址或港口。请手动拼柜。",
  "freightBooking.auto.manual":
    "仅系统内订单（测试）：系统不会自动发送。请手动拼柜。",
  "freightBooking.reason.value": "单柜金额超过设置",
  "freightBooking.reason.deadline": "距交货期限已无余量",
  "freightBooking.reason.max": "已满 5 柜",
  "freightBooking.reason.advance": "提前生产的货物已到",
  "freightBooking.reason.single": "没有其他订单可再装满一柜",
  "freightBooking.detail.auto": "由系统关闭：{reason}。",
  "freightBooking.notify.auto.subject": "订舱申请 #{n} 已关闭并发送",
  "freightBooking.notify.auto.body":
    "系统已向货代发送 {containers} 个柜，共 {orders} 个订单。",
  "freightBooking.notify.noAgent.subject": "订舱申请 #{n} 没有货代",
  "freightBooking.notify.noAgent.body":
    "系统已关闭 {containers} 个柜，共 {orders} 个订单。请选择货代并发送。",
  "freightBooking.task.agent.title": "为订舱申请 #{n} 选择货代",
  "freightBooking.sheet.title": "订舱单",
  "freightBooking.sheet.pdf": "下载 PDF",
  "freightBooking.sheet.orders": "采购订单",
  "freightBooking.sheet.supplier": "供应商",
  "freightBooking.sheet.address": "装柜地址",
  "freightBooking.sheet.contact": "联系人",
  "freightBooking.sheet.reach": "邮箱 / 电话",
  "freightBooking.sheet.incoterm": "贸易术语 / 地点",
  "freightBooking.sheet.ready": "货物就绪日期",
  "freightBooking.sheet.quantity": "集装箱数量",
  "freightBooking.sheet.type": "集装箱类型",
  "freightBooking.sheet.commodity": "货物描述",
  "freightBooking.sheet.gross": "毛重（kg）",
  "freightBooking.sheet.grossValue": "共 {total} · 每柜 {each}",
  "freightBooking.sheet.cbm": "总体积 CBM",
  "freightBooking.sheet.pol": "装货港",
  "freightBooking.sheet.pod": "卸货港",
  "freightBooking.sheet.inspection": "验货状态",
  "freightBooking.sheet.inspection.ok": "已批准",
  "freightBooking.sheet.inspection.no": "待定",
  "freightBooking.sheet.dangerous": "危险品",
  "freightBooking.sheet.reference": "Freight Reference",
  "freightBooking.sheet.reference.none": "由货代随订舱提供",
  "freightBooking.sheet.instructions": "特别说明",
  "freightBooking.yes": "是",
  "freightBooking.no": "否",
  "freightBooking.detail.document": "订舱文件（Freight Reference）",
  "freightBooking.detail.documentOpen": "打开订舱文件",
  "freightAdvance.title": "提前生产订单 #{n}",
  "freightAdvance.intro":
    "您其他订单的集装箱即将出运，此订单可帮助再装满一柜。您能否把生产提前到 {date}？",
  "freightAdvance.current": "当前 ETD",
  "freightAdvance.requested": "要求的新 ETD",
  "freightAdvance.due": "回复截止",
  "freightAdvance.address": "集装箱装柜地址",
  "freightAdvance.yes": "可以提前",
  "freightAdvance.no": "无法提前",
  "freightAdvance.inspectionAt": "新的验货日期",
  "freightAdvance.yesHint":
    "订单 ETD 改为 {date}，验货定于您填写的日期。集装箱最多等到该日期的次日，须在此之前验货通过。",
  "freightAdvance.note": "备注",
  "freightAdvance.status.pending": "等待回复",
  "freightAdvance.status.accepted": "将提前",
  "freightAdvance.status.declined": "不提前",
  "freightAdvance.status.expired": "逾期未回复",
  "freightAdvance.status.cancelled": "已不需要",
  "freightAdvance.answered": "验货日期：{date}。",
  "freightAdvance.list": "提前生产请求",
  "freightAdvance.inspectionLink": "打开订单验货",
  "freightAdvance.task.title": "回复能否提前生产订单 #{n}",
  "freightAdvance.task.detail": "要求的新 ETD：{date}",
  "freightAdvance.notify.ask.subject": "能否提前生产订单 #{n}？",
  "freightAdvance.notify.ask.body":
    "为装满集装箱，需要订单在 {date} 前完成。请在 {due} 前回复。",
  "freightAdvance.notify.yes.subject": "供应商将提前订单 #{n}",
  "freightAdvance.notify.yes.body":
    "验货 {date}，ETD 不晚于 {etd}。订舱等待该验货。",
  "freightAdvance.notify.no.subject": "供应商无法提前订单 #{n}",
  "freightAdvance.notify.no.body": "备注：{note}",
  "tasks.group.freight_advance": "提前生产",
  "stepTouch.screen.freightAdvance": "提前生产页面",
  "freightBooking.settings.title": "订舱申请自动关闭",
  "freightBooking.settings.transit": "运输时间（天）",
  "freightBooking.settings.slack": "最晚出运前余量 X（天）",
  "freightBooking.settings.value": "单柜放行金额（USD）",
  "freightBooking.settings.window": "查找 ETD 后多少天内的订单",
  "freightBooking.settings.advance": "向供应商要求的新 ETD：ETD +（天）",
  "freightBooking.settings.answer": "供应商回复期限（天）",
  "freightBooking.settings.agent": "自动发送的货代",
  "freightBooking.settings.agent.only": "唯一启用的货代",
  "orderShipping.field.contact": "货代联系供应商的联系人",
  "orderShipping.contact.pick": "从已保存的联系人选择",
  "orderShipping.contact.new": "其他联系人（在下方填写）",
  "orderShipping.contact.name": "姓名",
  "orderShipping.contact.email": "邮箱",
  "orderShipping.contact.phone": "电话",
  "orderShipping.contact.saved": "新的联系人会保存供以后订单使用。",
  "orderShipping.field.dangerousGoods": "危险品",
  "orderShipping.dangerous.battery": "此订单含有带电池的产品。",
  "orderShipping.dangerous.unknown": "未填写：由 Wellmix 在审核时填写。",
  "orderShipping.dangerousInput": "危险品（供应商未填写）",
  "orderShipping.missing.contact": "联系人（姓名、邮箱和电话）",
  "orderShipping.error.shipping_missing_contact":
    "缺少联系人：姓名、邮箱和电话。",
  "orderShipping.error.shipping_invalid_contact": "联系人邮箱无效。",
  "orderShipping.error.shipping_dangerous_required":
    "批准前请注明是否为危险品。",
  "inspectionV2.slot.battery_closure": "照片 8 · 电池盖闭合",
  "inspectionV2.hint.battery_closure": "电池仓已关闭，螺丝或锁扣清晰可见。",
  "inspectionSheet.error.inspection_sheet_missing_packing":
    "没有外箱件数和 CBM，产品不能通过验货。",
};
