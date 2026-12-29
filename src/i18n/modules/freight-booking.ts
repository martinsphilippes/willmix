/**
 * Dicionário do módulo "freight-booking" (dono, 21/12/2026;
 * docs/FREIGHT_BOOKING.md): a Solicitação de Container que a Wellmix monta com
 * os pedidos inspecionados e envia ao agente de carga. Mesmas chaves em pt,
 * en e zh.
 */
export const pt = {
  "inspectionSplit.colors":
    "{name}: {share} pcs nesta inspeção. Informe as peças de cada cor:",
  "inspectionSplit.colorLeft": "faltam {n}",
  "inspectionSplit.line":
    "as caixas cobrem {inspected} de {remaining} pcs que faltam",
  "inspectionSplit.partial":
    "Inspeção parcial: as caixas cobrem {inspected} de {remaining} peças que faltam. Aprovada pela Wellmix, a parte inspecionada segue para a Produção e para a Solicitação de Container como uma inspeção deste pedido. O que falta fica na Pré-produção, e o Supplier abre outra inspeção com ele.",
  "inspectionSplit.rest": "O que falta inspecionar",
  "inspectionSplit.rest.waiting": "Aguardando nova inspeção",
  "inspectionSplit.rest.col": "Peças que faltam",
  "inspectionSplit.open": "Abrir nova inspeção com o que falta",
  "inspectionSplit.open.hint":
    "Estas peças ficaram fora da inspeção anterior e continuam neste pedido, na Pré-produção. Quando estiverem prontas, abra a nova inspeção e informe só as caixas que vão sair: as fotos e os dados já aprovados continuam valendo.",
  "inspectionSplit.open.waiting":
    "Estas peças ficaram fora da inspeção anterior. Aguardando o Supplier abrir a nova inspeção.",
  "inspectionSplit.notify.subject": "Pedido #{n}: inspeção {part} aprovada",
  "inspectionSplit.notify.body":
    "As {pieces} peças da Inspeção {part} seguem para a Produção e para a Solicitação de Container. O que falta fica no pedido, na Pré-produção, de onde o Supplier abre a próxima inspeção.",
  "inspectionSplit.notify.bodyLast":
    "As {pieces} peças da Inspeção {part} seguem para a Produção e para a Solicitação de Container. Nada mais falta inspecionar neste pedido.",
  "inspectionSplit.kind": "{kind} · inspeção {part}",
  "inspectionSplit.kindAlone": "Inspeção {part}",
  "inspectionSplit.progress.partial": "Parcialmente concluído",
  "inspectionSplit.progress.done": "Tudo inspecionado, em partes",
  "inspectionSplit.progress.one": "{pieces} de {total} peças em 1 inspeção",
  "inspectionSplit.progress.many": "{pieces} de {total} peças em {n} inspeções",
  "inspectionSplit.label": "Inspeção parcial",
  "inspectionSplit.count": "{n} inspeção(ões)",
  "inspectionSplit.partOf": "Inspeção {part} do pedido #{n}: abrir o pedido",
  "inspectionSplit.list.title": "Inspeções deste pedido",
  "inspectionSplit.list.hint":
    "Cada inspeção leva uma parte das peças e segue sozinha da Produção e da Solicitação de Container ao recebimento. O pedido encerra com todas recebidas.",
  "inspectionSplit.list.col": "Inspeção",
  "inspectionSplit.list.pieces": "Peças",
  "inspectionSplit.list.inOrder": "Neste pedido",
  "freightBooking.task.title": "Montar a Solicitação de Container",
  "freightBooking.task.detail":
    "{supplier} · {port} · {family}: {orders} pedidos inspecionados fecham {containers} container(s) cheio(s)",
  "tasks.group.freight_booking": "Montar a Solicitação de Container",
  "freightBooking.title": "Solicitações de Container",
  "freightBooking.subtitle":
    "O portal junta as inspeções aprovadas de um mesmo Supplier, local de envio, porto de destino e Família em containers cheios e envia sozinho ao agente de carga.",
  "freightBooking.subtitleAgent":
    "Os pedidos que a Wellmix juntou para você reservar. Informe o booking de cada solicitação.",
  "freightBooking.subtitleSupplier":
    "As solicitações enviadas ao agente de carga com os seus pedidos: acompanhe o booking, a carga e os documentos.",
  "freightBooking.held":
    "Este pedido está na Solicitação de Container: entra no Booking quando ela for enviada ao agente de carga.",
  "freightBooking.held.open": "Abrir na Solicitação de Container",
  "freightBooking.tab.build": "Montar",
  "freightBooking.tab.list": "Solicitações",
  "freightBooking.rules":
    "Regras: um Supplier, um local de envio, um porto de destino e uma Família por solicitação; de 1 a {max} containers {container} inteiros, cada um com pelo menos 98% e dentro do peso. Quando a regra é atingida, o portal fecha e envia sozinho; montar à mão continua possível. A amostra emergencial vai sozinha, por aéreo, direto ao agente.",
  "freightBooking.filters": "Filtros",
  "freightBooking.filter.supplier": "Supplier",
  "freightBooking.filter.port": "Porto de destino",
  "freightBooking.filter.family": "Família",
  "freightBooking.filter.period": "Pronto entre",
  "freightBooking.filter.q": "Nº do pedido",
  "freightBooking.filter.all": "Todos",
  "freightBooking.filter.apply": "Filtrar",
  "freightBooking.filter.clear": "Limpar",
  "freightBooking.empty":
    "Nenhum pedido esperando a solicitação de container com estes filtros.",
  "freightBooking.noContainer":
    "Sem tipo de container nas Configurações: não há como contar os containers.",
  "freightBooking.incomplete":
    "{n} pedido(s) sem caixa master ou CBM em algum produto: ficam de fora da conta até o cadastro ter esses dados.",
  "freightBooking.group.orders": "{n} pedido(s)",
  "freightBooking.group.cbm": "{cbm} m³",
  "freightBooking.group.possible": "dá {n} container(s) cheio(s)",
  "freightBooking.group.none": "ainda não fecha um container",
  "freightBooking.group.noFamily": "sem família",
  "freightBooking.group.noSupplier": "sem Supplier",
  "freightBooking.suggestion": "Sugestão do portal",
  "freightBooking.suggestion.text":
    "{containers} container(s) com {orders} pedido(s): {numbers}",
  "freightBooking.suggestion.use": "Marcar a sugestão",
  "freightBooking.suggestion.none":
    "Com os pedidos de agora não fecha nenhum container a 98%.",
  "freightBooking.suggestion.divide":
    "As inspeções inteiras não fecham containers. Marque-as e grave só os containers cheios: o resto fica na fila.",
  "freightBooking.col.pick": "Marcar",
  "freightBooking.col.order": "Pedido",
  "freightBooking.col.kind": "Tipo",
  "freightBooking.col.products": "Produtos",
  "freightBooking.col.cartons": "Caixas",
  "freightBooking.col.cbm": "CBM",
  "freightBooking.col.share": "% container",
  "freightBooking.col.inspected": "Inspecionado",
  "freightBooking.col.etd": "ETD",
  "freightBooking.col.stage": "Situação",
  "freightBooking.col.expected": "Inspeção prevista",
  "freightBooking.col.with": "Somando",
  "freightBooking.kind.delivery": "Entrega",
  "freightBooking.kind.sample": "Amostra",
  "freightBooking.missingPacking": "sem caixa/CBM",
  "freightBooking.plan.title": "Containers dos marcados",
  "freightBooking.plan.none": "Marque os pedidos para ver os containers.",
  "freightBooking.plan.ok": "{n} container(s), todos com 98% ou mais",
  "freightBooking.plan.containers": "{n} container(s)",
  "freightBooking.plan.missing":
    "Faltam {cbm} m³ para o último container chegar a 98% (ou desmarque {free} m³).",
  "freightBooking.problem.empty": "Marque pelo menos um pedido.",
  "freightBooking.problem.mixed_group":
    "Os pedidos têm Supplier, local de envio, porto de destino ou Família diferentes.",
  "freightBooking.problem.missing_packing":
    "Há pedido sem caixa master ou CBM em algum produto.",
  "freightBooking.problem.too_big": "Há caixa maior que o container.",
  "freightBooking.problem.over_max": "Passa de {max} containers.",
  "freightBooking.problem.under_min": "Há container abaixo de 98%.",
  "freightBooking.agent": "Agente de carga",
  "freightBooking.agent.choose": "Escolha o agente",
  "freightBooking.notes": "Observação ao agente",
  "freightBooking.save": "Gravar o rascunho",
  "freightBooking.split.title": "Containers de cada solicitação",
  "freightBooking.split.open": "Dividir este plano",
  "freightBooking.split.close": "Manter numa solicitação só",
  "freightBooking.split.hint":
    "Escolha só quantos containers ficam em cada solicitação. O portal separa a carga, corta o mínimo de produtos e deixa na fila o que não enche um container.",
  "freightBooking.split.request": "Solicitação {n}",
  "freightBooking.split.add": "Mais uma solicitação",
  "freightBooking.split.remove": "Tirar a última",
  "freightBooking.split.sum":
    "{n} de {max} container(s) cheio(s) que os marcados dão.",
  "freightBooking.split.over":
    "Você pediu {n} container(s), mas os marcados só dão {max} cheio(s).",
  "freightBooking.split.rest": "Fica na fila para a próxima solicitação",
  "freightBooking.split.cut": "produto dividido",
  "freightBooking.split.impossible":
    "Com esta divisão, alguma solicitação não fecha os containers com 98% ou passa do peso. Mude os containers de cada uma.",
  "freightBooking.split.inspections":
    "A inspeção que fica em mais de uma solicitação, ou com parte na fila, é dividida em partes, como 1A e 1B, no mesmo pedido. Cada parte segue sozinha até o recebimento.",
  "freightBooking.split.queue": "Na fila",
  "freightBooking.split.move": "Mover",
  "freightBooking.split.moveTo": "Para",
  "freightBooking.split.moveCartons": "Caixas (até {max})",
  "freightBooking.split.moveCancel": "Cancelar",
  "freightBooking.split.manual": "Você mudou a divisão do portal.",
  "freightBooking.split.reset": "Refazer a divisão do portal",
  "freightBooking.col.value": "Valor total",
  "freightBooking.col.unitValue": "Valor unitário",
  "freightBooking.split.save": "Gravar os {n} rascunhos",
  "freightBooking.done.split":
    "Plano dividido: os rascunhos estão na lista. Confira e envie cada um ao agente.",
  "freightBooking.error.freight_booking_split_too_many":
    "Os marcados não enchem todos os containers pedidos. Diminua os containers.",
  "freightBooking.error.freight_booking_split_impossible":
    "Esta divisão não fecha os containers com 98% ou passa do peso. Mude os containers de cada solicitação.",
  "freightBooking.error.freight_booking_busy":
    "O portal está fechando solicitações agora. Tente de novo em um minuto.",
  "freightBooking.opportunities": "Oportunidades (até {days} dias)",
  "freightBooking.opportunities.hint":
    "Pedidos do mesmo grupo que logo entram no Booking: esperar por eles pode fechar mais containers.",
  "freightBooking.opportunities.better":
    "Esperando estes pedidos, o grupo daria {n} container(s) cheio(s) em vez de {now}.",
  "freightBooking.opportunities.none":
    "Nenhum pedido do grupo para os próximos {days} dias.",
  "freightBooking.stage.pre_production": "Pré-produção",
  "freightBooking.stage.down_payment": "Sinal a pagar",
  "freightBooking.stage.down_payment.hint":
    "a inspeção vem uns 8 dias depois do sinal",
  "freightBooking.with": "{cbm} m³ · {n} container(s)",
  "freightBooking.list.empty": "Nenhuma solicitação ainda.",
  "freightBooking.col.number": "Nº",
  "freightBooking.col.status": "Situação",
  "freightBooking.col.supplier": "Supplier",
  "freightBooking.col.containers": "Containers",
  "freightBooking.col.orders": "Pedidos",
  "freightBooking.col.agent": "Agente de carga",
  "freightBooking.col.booking": "Booking",
  "freightBooking.col.open": "Abrir",
  "freightBooking.mode.sea": "Marítimo",
  "freightBooking.mode.air": "Aéreo",
  "freightBooking.status.draft": "Rascunho",
  "freightBooking.status.sent": "Enviada ao agente",
  "freightBooking.status.cancelled": "Cancelada",
  "freightBooking.detail.title": "Solicitação de Container #{n}",
  "freightBooking.detail.ordersTitle": "Pedidos e o booking de cada um",
  "freightBooking.detail.noAgent":
    "Sem agente de carga escolhido, a Wellmix faz o booking nesta solicitação.",
  "freightBooking.detail.send": "Enviar ao agente de carga",
  "freightBooking.detail.setAgent": "Gravar o agente",
  "freightBooking.detail.cancel": "Cancelar a solicitação",
  "freightBooking.detail.cancelHint":
    "Os pedidos voltam para a fila do Booking.",
  "freightBooking.detail.answer": "Responder o booking",
  "freightBooking.detail.answerField": "Número do booking",
  "freightBooking.detail.answerDate": "Data de carregamento",
  "freightBooking.detail.answerHint":
    "O mesmo booking vai para todos os pedidos da solicitação.",
  "freightBooking.detail.answerSend": "Enviar o booking",
  "freightBooking.detail.review": "Conferir o booking",
  "freightBooking.detail.validate": "Validar o booking de todos",
  "freightBooking.detail.reject": "Recusar",
  "freightBooking.detail.rejectReason": "Motivo da recusa",
  "freightBooking.detail.answered": "Booking informado: {value}",
  "freightBooking.detail.allValidated": "Booking validado em todos os pedidos.",
  "freightBooking.step.none": "a responder",
  "freightBooking.step.pending": "a responder",
  "freightBooking.step.submitted": "respondido, a validar",
  "freightBooking.step.validated": "validado",
  "freightBooking.step.rejected": "recusado: {reason}",
  "freightBooking.done.saved": "Rascunho gravado. Confira e envie ao agente.",
  "freightBooking.done.sent": "Solicitação enviada ao agente de carga.",
  "freightBooking.done.cancelled": "Solicitação cancelada.",
  "freightBooking.done.agent": "Agente gravado.",
  "freightBooking.done.answered": "Booking enviado. A Wellmix vai validar.",
  "freightBooking.done.validated": "Booking validado.",
  "freightBooking.done.rejected": "Booking recusado: o agente foi avisado.",
  "freightBooking.error.generic":
    "Não deu para gravar. Confira e tente de novo.",
  "freightBooking.error.freight_booking_empty": "Marque pelo menos um pedido.",
  "freightBooking.error.freight_booking_mixed_group":
    "Os pedidos têm Supplier, local de envio, porto de destino ou Família diferentes.",
  "freightBooking.error.freight_booking_missing_packing":
    "Há pedido sem caixa master ou CBM em algum produto.",
  "freightBooking.error.freight_booking_too_big":
    "Há caixa maior que o container.",
  "freightBooking.error.freight_booking_over_max": "Passa de 5 containers.",
  "freightBooking.error.freight_booking_under_min":
    "Há container abaixo de 98%: marque mais pedidos ou desmarque algum.",
  "freightBooking.error.freight_booking_order_unavailable":
    "Algum pedido já não está na fila (outra solicitação ou fora do Booking).",
  "freightBooking.error.freight_booking_not_draft":
    "A solicitação já não é rascunho.",
  "freightBooking.error.freight_booking_agent_required":
    "Escolha o agente de carga antes de enviar.",
  "freightBooking.error.freight_booking_agent_invalid":
    "O parceiro escolhido não é agente de carga.",
  "freightBooking.error.freight_booking_answered":
    "O booking já foi respondido: a solicitação não pode ser cancelada.",
  "freightBooking.error.freight_booking_nothing_to_answer":
    "Todos os pedidos já têm o booking.",
  "freightBooking.error.freight_booking_nothing_to_review":
    "Nenhum booking esperando a validação.",
  "freightBooking.error.freight_booking_no_container":
    "Sem tipo de container nas Configurações.",
  "freightBooking.error.freight_booking_not_found":
    "Solicitação não encontrada.",
  "freightBooking.notify.sent.subject": "Solicitação de Container #{n}",
  "freightBooking.notify.sent.body":
    "A Wellmix enviou uma solicitação de container: {containers} container(s), {orders} pedido(s). Informe o booking.",
  "freightBooking.notify.sent.bodyAir":
    "Amostra emergencial, por aéreo: {orders} pedido. Informe o booking.",
  "freightBooking.notify.answered.subject":
    "Booking respondido na solicitação #{n}",
  "freightBooking.notify.answered.body":
    "O agente de carga informou o booking {value}. Confira e valide.",
  "freightBooking.notify.supplier.sent.subject":
    "Seus pedidos foram para a Solicitação de Container #{n}",
  "freightBooking.notify.supplier.sent.body":
    "{orders} pedido(s) seu(s). Veja a carga, as datas e o packing list na solicitação.",
  "freightBooking.notify.supplier.answered.subject":
    "Booking {value} na Solicitação de Container #{n}",
  "freightBooking.notify.supplier.answered.body":
    "O agente de carga respondeu o booking de {orders} pedido(s) seu(s). Os documentos estão na solicitação.",
};

export const en: Record<keyof typeof pt, string> = {
  "inspectionSplit.colors":
    "{name}: {share} pcs in this inspection. Enter the pieces of each color:",
  "inspectionSplit.colorLeft": "{n} left",
  "inspectionSplit.line":
    "the cartons cover {inspected} of the {remaining} pcs left",
  "inspectionSplit.partial":
    "Partial inspection: the cartons cover {inspected} of the {remaining} pieces left. Once Wellmix approves, the inspected part goes to Production and to the Container Request as an inspection of this order. The rest stays in Pre-production, and the Supplier opens another inspection for it.",
  "inspectionSplit.rest": "Still to inspect",
  "inspectionSplit.rest.waiting": "Waiting for a new inspection",
  "inspectionSplit.rest.col": "Pieces left",
  "inspectionSplit.open": "Open a new inspection with the rest",
  "inspectionSplit.open.hint":
    "These pieces were left out of the previous inspection and stay in this order, in Pre-production. When they are ready, open the new inspection and enter only the cartons that will leave: the photos and data already approved remain valid.",
  "inspectionSplit.open.waiting":
    "These pieces were left out of the previous inspection. Waiting for the Supplier to open the new inspection.",
  "inspectionSplit.notify.subject": "Order #{n}: inspection {part} approved",
  "inspectionSplit.notify.body":
    "The {pieces} pieces of Inspection {part} go to Production and to the Container Request. The rest stays in the order, in Pre-production, where the Supplier opens the next inspection.",
  "inspectionSplit.notify.bodyLast":
    "The {pieces} pieces of Inspection {part} go to Production and to the Container Request. Nothing else is left to inspect in this order.",
  "inspectionSplit.kind": "{kind} · inspection {part}",
  "inspectionSplit.kindAlone": "Inspection {part}",
  "inspectionSplit.progress.partial": "Partially completed",
  "inspectionSplit.progress.done": "All inspected, in parts",
  "inspectionSplit.progress.one": "{pieces} of {total} pieces in 1 inspection",
  "inspectionSplit.progress.many":
    "{pieces} of {total} pieces in {n} inspections",
  "inspectionSplit.label": "Partial inspection",
  "inspectionSplit.count": "{n} inspection(s)",
  "inspectionSplit.partOf": "Inspection {part} of order #{n}: open the order",
  "inspectionSplit.list.title": "Inspections of this order",
  "inspectionSplit.list.hint":
    "Each inspection takes part of the pieces and goes on its own from Production and the Container Request to receiving. The order closes when all are received.",
  "inspectionSplit.list.col": "Inspection",
  "inspectionSplit.list.pieces": "Pieces",
  "inspectionSplit.list.inOrder": "In this order",
  "freightBooking.task.title": "Build the Container Request",
  "freightBooking.task.detail":
    "{supplier} · {port} · {family}: {orders} inspected orders fill {containers} full container(s)",
  "tasks.group.freight_booking": "Build the Container Request",
  "freightBooking.title": "Container Requests",
  "freightBooking.subtitle":
    "The portal groups approved inspections of the same Supplier, loading address, destination port and family into full containers and sends them to the freight forwarder by itself.",
  "freightBooking.subtitleAgent":
    "The orders Wellmix grouped for you to reserve. Enter the booking for each request.",
  "freightBooking.subtitleSupplier":
    "The requests sent to the freight forwarder with your orders: follow the booking, the cargo and the documents.",
  "freightBooking.held":
    "This order is in the Container Request step: it moves to Booking once the request is sent to the freight forwarder.",
  "freightBooking.held.open": "Open in Container Request",
  "freightBooking.tab.build": "Build",
  "freightBooking.tab.list": "Requests",
  "freightBooking.rules":
    "Rules: one Supplier, one loading address, one destination port and one family per request; 1 to {max} whole {container} containers, each at least 98% full and within the weight limit. When the rule is met the portal closes and sends by itself; building by hand is still possible. An urgent sample goes alone, by air, straight to the forwarder.",
  "freightBooking.filters": "Filters",
  "freightBooking.filter.supplier": "Supplier",
  "freightBooking.filter.port": "Destination port",
  "freightBooking.filter.family": "Family",
  "freightBooking.filter.period": "Ready between",
  "freightBooking.filter.q": "Order no.",
  "freightBooking.filter.all": "All",
  "freightBooking.filter.apply": "Filter",
  "freightBooking.filter.clear": "Clear",
  "freightBooking.empty":
    "No order waiting for a container request with these filters.",
  "freightBooking.noContainer":
    "No container type in Settings: containers cannot be counted.",
  "freightBooking.incomplete":
    "{n} order(s) without master carton or CBM on some product: left out until the product has them.",
  "freightBooking.group.orders": "{n} order(s)",
  "freightBooking.group.cbm": "{cbm} m³",
  "freightBooking.group.possible": "makes {n} full container(s)",
  "freightBooking.group.none": "not yet a full container",
  "freightBooking.group.noFamily": "no family",
  "freightBooking.group.noSupplier": "no Supplier",
  "freightBooking.suggestion": "Portal suggestion",
  "freightBooking.suggestion.text":
    "{containers} container(s) with {orders} order(s): {numbers}",
  "freightBooking.suggestion.use": "Tick the suggestion",
  "freightBooking.suggestion.none":
    "With the current orders no container reaches 98%.",
  "freightBooking.suggestion.divide":
    "Whole inspections do not close containers. Tick them and save only the full containers: the rest stays in the queue.",
  "freightBooking.col.pick": "Pick",
  "freightBooking.col.order": "Order",
  "freightBooking.col.kind": "Type",
  "freightBooking.col.products": "Products",
  "freightBooking.col.cartons": "Cartons",
  "freightBooking.col.cbm": "CBM",
  "freightBooking.col.share": "% container",
  "freightBooking.col.inspected": "Inspected",
  "freightBooking.col.etd": "ETD",
  "freightBooking.col.stage": "Status",
  "freightBooking.col.expected": "Expected inspection",
  "freightBooking.col.with": "Adding up",
  "freightBooking.kind.delivery": "Delivery",
  "freightBooking.kind.sample": "Sample",
  "freightBooking.missingPacking": "no carton/CBM",
  "freightBooking.plan.title": "Containers of the ticked orders",
  "freightBooking.plan.none": "Tick orders to see the containers.",
  "freightBooking.plan.ok": "{n} container(s), all at 98% or more",
  "freightBooking.plan.containers": "{n} container(s)",
  "freightBooking.plan.missing":
    "{cbm} m³ missing for the last container to reach 98% (or untick {free} m³).",
  "freightBooking.problem.empty": "Tick at least one order.",
  "freightBooking.problem.mixed_group":
    "The orders have different Supplier, loading address, destination port or family.",
  "freightBooking.problem.missing_packing":
    "An order lacks master carton or CBM on some product.",
  "freightBooking.problem.too_big": "A carton is bigger than the container.",
  "freightBooking.problem.over_max": "More than {max} containers.",
  "freightBooking.problem.under_min": "A container is below 98%.",
  "freightBooking.agent": "Freight forwarder",
  "freightBooking.agent.choose": "Choose the forwarder",
  "freightBooking.notes": "Note to the forwarder",
  "freightBooking.save": "Save draft",
  "freightBooking.split.title": "Containers in each request",
  "freightBooking.split.open": "Split this plan",
  "freightBooking.split.close": "Keep a single request",
  "freightBooking.split.hint":
    "Just choose how many containers go in each request. The portal separates the cargo, cuts as few products as possible and keeps in the queue what does not fill a container.",
  "freightBooking.split.request": "Request {n}",
  "freightBooking.split.add": "One more request",
  "freightBooking.split.remove": "Remove the last one",
  "freightBooking.split.sum":
    "{n} of the {max} full container(s) the ticked orders make.",
  "freightBooking.split.over":
    "You asked for {n} container(s), but the ticked orders only make {max} full.",
  "freightBooking.split.rest": "Stays in the queue for the next request",
  "freightBooking.split.cut": "split product",
  "freightBooking.split.impossible":
    "With this split, a request does not fill its containers to 98% or goes over the weight. Change the containers of each one.",
  "freightBooking.split.inspections":
    "An inspection that goes in more than one request, or partly stays in the queue, is divided into parts, such as 1A and 1B, in the same order. Each part goes on its own until receiving.",
  "freightBooking.split.queue": "In the queue",
  "freightBooking.split.move": "Move",
  "freightBooking.split.moveTo": "To",
  "freightBooking.split.moveCartons": "Cartons (up to {max})",
  "freightBooking.split.moveCancel": "Cancel",
  "freightBooking.split.manual": "You changed the split made by the portal.",
  "freightBooking.split.reset": "Back to the portal split",
  "freightBooking.col.value": "Total value",
  "freightBooking.col.unitValue": "Unit value",
  "freightBooking.split.save": "Save the {n} drafts",
  "freightBooking.done.split":
    "Plan split: the drafts are in the list. Check and send each one to the forwarder.",
  "freightBooking.error.freight_booking_split_too_many":
    "The ticked orders do not fill all the containers asked for. Reduce the containers.",
  "freightBooking.error.freight_booking_split_impossible":
    "This split does not fill the containers to 98% or goes over the weight. Change the containers of each request.",
  "freightBooking.error.freight_booking_busy":
    "The portal is closing requests right now. Try again in a minute.",
  "freightBooking.opportunities": "Opportunities (up to {days} days)",
  "freightBooking.opportunities.hint":
    "Orders of the same group soon entering Booking: waiting for them may fill more containers.",
  "freightBooking.opportunities.better":
    "Waiting for these orders, the group would make {n} full container(s) instead of {now}.",
  "freightBooking.opportunities.none":
    "No order of the group in the next {days} days.",
  "freightBooking.stage.pre_production": "Pre-production",
  "freightBooking.stage.down_payment": "Down payment due",
  "freightBooking.stage.down_payment.hint":
    "inspection comes about 8 days after the down payment",
  "freightBooking.with": "{cbm} m³ · {n} container(s)",
  "freightBooking.list.empty": "No request yet.",
  "freightBooking.col.number": "No.",
  "freightBooking.col.status": "Status",
  "freightBooking.col.supplier": "Supplier",
  "freightBooking.col.containers": "Containers",
  "freightBooking.col.orders": "Orders",
  "freightBooking.col.agent": "Freight forwarder",
  "freightBooking.col.booking": "Booking",
  "freightBooking.col.open": "Open",
  "freightBooking.mode.sea": "Sea",
  "freightBooking.mode.air": "Air",
  "freightBooking.status.draft": "Draft",
  "freightBooking.status.sent": "Sent to forwarder",
  "freightBooking.status.cancelled": "Cancelled",
  "freightBooking.detail.title": "Container Request #{n}",
  "freightBooking.detail.ordersTitle": "Orders and their booking",
  "freightBooking.detail.noAgent":
    "With no freight forwarder chosen, Wellmix makes the booking in this request.",
  "freightBooking.detail.send": "Send to the freight forwarder",
  "freightBooking.detail.setAgent": "Save forwarder",
  "freightBooking.detail.cancel": "Cancel the request",
  "freightBooking.detail.cancelHint":
    "The orders go back to the Booking queue.",
  "freightBooking.detail.answer": "Answer the booking",
  "freightBooking.detail.answerField": "Booking number",
  "freightBooking.detail.answerDate": "Loading date",
  "freightBooking.detail.answerHint":
    "The same booking goes to every order of the request.",
  "freightBooking.detail.answerSend": "Send booking",
  "freightBooking.detail.review": "Check the booking",
  "freightBooking.detail.validate": "Validate the booking of all",
  "freightBooking.detail.reject": "Reject",
  "freightBooking.detail.rejectReason": "Reason",
  "freightBooking.detail.answered": "Booking entered: {value}",
  "freightBooking.detail.allValidated": "Booking validated on every order.",
  "freightBooking.step.none": "to answer",
  "freightBooking.step.pending": "to answer",
  "freightBooking.step.submitted": "answered, to validate",
  "freightBooking.step.validated": "validated",
  "freightBooking.step.rejected": "rejected: {reason}",
  "freightBooking.done.saved":
    "Draft saved. Check it and send to the forwarder.",
  "freightBooking.done.sent": "Request sent to the freight forwarder.",
  "freightBooking.done.cancelled": "Request cancelled.",
  "freightBooking.done.agent": "Forwarder saved.",
  "freightBooking.done.answered": "Booking sent. Wellmix will validate it.",
  "freightBooking.done.validated": "Booking validated.",
  "freightBooking.done.rejected":
    "Booking rejected: the forwarder was notified.",
  "freightBooking.error.generic": "Could not save. Check and try again.",
  "freightBooking.error.freight_booking_empty": "Tick at least one order.",
  "freightBooking.error.freight_booking_mixed_group":
    "The orders have different Supplier, loading address, destination port or family.",
  "freightBooking.error.freight_booking_missing_packing":
    "An order lacks master carton or CBM on some product.",
  "freightBooking.error.freight_booking_too_big":
    "A carton is bigger than the container.",
  "freightBooking.error.freight_booking_over_max": "More than 5 containers.",
  "freightBooking.error.freight_booking_under_min":
    "A container is below 98%: tick more orders or untick some.",
  "freightBooking.error.freight_booking_order_unavailable":
    "Some order is no longer in the queue (another request or out of Booking).",
  "freightBooking.error.freight_booking_not_draft":
    "The request is no longer a draft.",
  "freightBooking.error.freight_booking_agent_required":
    "Choose the freight forwarder before sending.",
  "freightBooking.error.freight_booking_agent_invalid":
    "The chosen partner is not a freight forwarder.",
  "freightBooking.error.freight_booking_answered":
    "The booking was already answered: the request cannot be cancelled.",
  "freightBooking.error.freight_booking_nothing_to_answer":
    "Every order already has the booking.",
  "freightBooking.error.freight_booking_nothing_to_review":
    "No booking waiting for validation.",
  "freightBooking.error.freight_booking_no_container":
    "No container type in Settings.",
  "freightBooking.error.freight_booking_not_found": "Request not found.",
  "freightBooking.notify.sent.subject": "Container Request #{n}",
  "freightBooking.notify.sent.body":
    "Wellmix sent a container request: {containers} container(s), {orders} order(s). Enter the booking.",
  "freightBooking.notify.sent.bodyAir":
    "Urgent sample, by air: {orders} order. Enter the booking.",
  "freightBooking.notify.answered.subject": "Booking answered on request #{n}",
  "freightBooking.notify.answered.body":
    "The freight forwarder entered booking {value}. Check and validate.",
  "freightBooking.notify.supplier.sent.subject":
    "Your orders are in Container Request #{n}",
  "freightBooking.notify.supplier.sent.body":
    "{orders} of your orders. See the cargo, the dates and the packing list in the request.",
  "freightBooking.notify.supplier.answered.subject":
    "Booking {value} on Container Request #{n}",
  "freightBooking.notify.supplier.answered.body":
    "The freight forwarder answered the booking of {orders} of your orders. The documents are in the request.",
};

export const zh: Record<keyof typeof pt, string> = {
  "inspectionSplit.colors":
    "{name}：本次验货 {share} 件。请填写每种颜色的件数：",
  "inspectionSplit.colorLeft": "剩余 {n}",
  "inspectionSplit.line": "箱数覆盖剩余 {remaining} 件中的 {inspected} 件",
  "inspectionSplit.partial":
    "部分验货：箱数覆盖剩余 {remaining} 件中的 {inspected} 件。Wellmix 批准后，已验部分作为本订单的一次验货同时进入生产和集装箱申请。剩余部分留在预生产，由供应商再开启一次验货。",
  "inspectionSplit.rest": "剩余待验货",
  "inspectionSplit.rest.waiting": "等待新的验货",
  "inspectionSplit.rest.col": "剩余件数",
  "inspectionSplit.open": "用剩余部分开启新的验货",
  "inspectionSplit.open.hint":
    "这些件数未包含在上次验货中，仍保留在本订单的产前阶段。准备好后，请开启新的验货，只需填写本次出货的箱数：已批准的照片和数据继续有效。",
  "inspectionSplit.open.waiting":
    "这些件数未包含在上次验货中。等待供应商开启新的验货。",
  "inspectionSplit.notify.subject": "订单 #{n}：第 {part} 次验货已批准",
  "inspectionSplit.notify.body":
    "第 {part} 次验货的 {pieces} 件同时进入生产和集装箱申请。剩余部分留在订单的预生产，由供应商开启下一次验货。",
  "inspectionSplit.notify.bodyLast":
    "第 {part} 次验货的 {pieces} 件同时进入生产和集装箱申请。本订单已无剩余待验。",
  "inspectionSplit.kind": "{kind} · 第 {part} 次验货",
  "inspectionSplit.kindAlone": "第 {part} 次验货",
  "inspectionSplit.progress.partial": "部分完成",
  "inspectionSplit.progress.done": "已分批全部验货",
  "inspectionSplit.progress.one": "1 次验货，{pieces} / {total} 件",
  "inspectionSplit.progress.many": "{n} 次验货，{pieces} / {total} 件",
  "inspectionSplit.label": "部分验货",
  "inspectionSplit.count": "{n} 次验货",
  "inspectionSplit.partOf": "订单 #{n} 的第 {part} 次验货：打开订单",
  "inspectionSplit.list.title": "本订单的验货",
  "inspectionSplit.list.hint":
    "每次验货带走部分件数，从生产和集装箱申请到收货单独推进。全部收货后订单结束。",
  "inspectionSplit.list.col": "验货",
  "inspectionSplit.list.pieces": "件数",
  "inspectionSplit.list.inOrder": "在本订单中",
  "freightBooking.task.title": "编制集装箱申请",
  "freightBooking.task.detail":
    "{supplier} · {port} · {family}：{orders} 个已验货订单可装满 {containers} 个整柜",
  "tasks.group.freight_booking": "编制集装箱申请",
  "freightBooking.title": "集装箱申请",
  "freightBooking.subtitle":
    "系统将同一供应商、同一装柜地址、同一目的港、同一品类的已批准验货拼成整柜，并自动发送给货代。",
  "freightBooking.subtitleAgent":
    "Wellmix 为您拼好的待订舱订单。请填写每个申请的订舱号。",
  "freightBooking.subtitleSupplier":
    "已发送给货代的含有您订单的申请：在此跟进订舱、货物和文件。",
  "freightBooking.held": "此订单在集装箱申请中：发送给货代后进入订舱。",
  "freightBooking.held.open": "在集装箱申请中打开",
  "freightBooking.tab.build": "拼柜",
  "freightBooking.tab.list": "申请",
  "freightBooking.rules":
    "规则：每个申请只含一个供应商、一个装柜地址、一个目的港、一个品类；1 到 {max} 个整柜 {container}，每柜至少 98% 且不超重。达到规则时系统自动关闭并发送；仍可手动拼柜。紧急样品单独走空运，直接发给货代。",
  "freightBooking.filters": "筛选",
  "freightBooking.filter.supplier": "供应商",
  "freightBooking.filter.port": "目的港",
  "freightBooking.filter.family": "品类",
  "freightBooking.filter.period": "就绪日期",
  "freightBooking.filter.q": "订单号",
  "freightBooking.filter.all": "全部",
  "freightBooking.filter.apply": "筛选",
  "freightBooking.filter.clear": "清除",
  "freightBooking.empty": "按此筛选没有等待集装箱申请的订单。",
  "freightBooking.noContainer": "设置中没有集装箱类型：无法计算柜数。",
  "freightBooking.incomplete":
    "{n} 个订单有产品缺少外箱或体积：在资料补齐前不计入。",
  "freightBooking.group.orders": "{n} 个订单",
  "freightBooking.group.cbm": "{cbm} m³",
  "freightBooking.group.possible": "可拼 {n} 个整柜",
  "freightBooking.group.none": "尚不足一个整柜",
  "freightBooking.group.noFamily": "无品类",
  "freightBooking.group.noSupplier": "无供应商",
  "freightBooking.suggestion": "门户建议",
  "freightBooking.suggestion.text":
    "{containers} 个柜，{orders} 个订单：{numbers}",
  "freightBooking.suggestion.use": "勾选建议",
  "freightBooking.suggestion.none": "以现有订单无法拼成 98% 的整柜。",
  "freightBooking.suggestion.divide":
    "整批验货无法正好拼成整柜。请勾选并只保存装满的集装箱，其余留在队列。",
  "freightBooking.col.pick": "勾选",
  "freightBooking.col.order": "订单",
  "freightBooking.col.kind": "类型",
  "freightBooking.col.products": "产品",
  "freightBooking.col.cartons": "箱数",
  "freightBooking.col.cbm": "体积",
  "freightBooking.col.share": "% 柜",
  "freightBooking.col.inspected": "验货日",
  "freightBooking.col.etd": "ETD",
  "freightBooking.col.stage": "状态",
  "freightBooking.col.expected": "预计验货",
  "freightBooking.col.with": "累计",
  "freightBooking.kind.delivery": "交货",
  "freightBooking.kind.sample": "样品",
  "freightBooking.missingPacking": "缺外箱/体积",
  "freightBooking.plan.title": "已勾选订单的集装箱",
  "freightBooking.plan.none": "勾选订单以查看集装箱。",
  "freightBooking.plan.ok": "{n} 个柜，全部 98% 以上",
  "freightBooking.plan.containers": "{n} 个柜",
  "freightBooking.plan.missing":
    "最后一个柜还差 {cbm} m³ 才到 98%（或取消勾选 {free} m³）。",
  "freightBooking.problem.empty": "请至少勾选一个订单。",
  "freightBooking.problem.mixed_group":
    "订单的供应商、装柜地址、目的港或品类不同。",
  "freightBooking.problem.missing_packing": "有订单的产品缺少外箱或体积。",
  "freightBooking.problem.too_big": "有外箱大于集装箱。",
  "freightBooking.problem.over_max": "超过 {max} 个柜。",
  "freightBooking.problem.under_min": "有集装箱低于 98%。",
  "freightBooking.agent": "货代",
  "freightBooking.agent.choose": "选择货代",
  "freightBooking.notes": "给货代的备注",
  "freightBooking.save": "保存草稿",
  "freightBooking.split.title": "每份申请的柜数",
  "freightBooking.split.open": "拆分此方案",
  "freightBooking.split.close": "保持一份申请",
  "freightBooking.split.hint":
    "只需选择每份申请的柜数，门户会分配货物，尽量不拆分产品，装不满一柜的留在队列。",
  "freightBooking.split.request": "申请 {n}",
  "freightBooking.split.add": "再加一份申请",
  "freightBooking.split.remove": "删除最后一份",
  "freightBooking.split.sum": "已选 {n} 个柜，勾选的订单可装满 {max} 个。",
  "freightBooking.split.over":
    "您要求 {n} 个柜，但勾选的订单只能装满 {max} 个。",
  "freightBooking.split.rest": "留在队列，等待下一份申请",
  "freightBooking.split.cut": "该产品已拆分",
  "freightBooking.split.impossible":
    "按此拆分，有申请的集装箱未达 98% 或超重。请调整每份的柜数。",
  "freightBooking.split.inspections":
    "分到多份申请或部分留在队列的验货会在同一订单内拆成 1A、1B 等部分，各部分单独推进直到收货。",
  "freightBooking.split.queue": "留在队列",
  "freightBooking.split.move": "移动",
  "freightBooking.split.moveTo": "移至",
  "freightBooking.split.moveCartons": "箱数（最多 {max}）",
  "freightBooking.split.moveCancel": "取消",
  "freightBooking.split.manual": "您已修改门户的拆分方案。",
  "freightBooking.split.reset": "恢复门户的拆分",
  "freightBooking.col.value": "总金额",
  "freightBooking.col.unitValue": "单价",
  "freightBooking.split.save": "保存 {n} 份草稿",
  "freightBooking.done.split":
    "方案已拆分：草稿在列表中。请核对后逐份发给货代。",
  "freightBooking.error.freight_booking_split_too_many":
    "勾选的订单装不满所要求的全部集装箱，请减少柜数。",
  "freightBooking.error.freight_booking_split_impossible":
    "此拆分无法让集装箱达到 98% 或会超重，请调整每份申请的柜数。",
  "freightBooking.error.freight_booking_busy":
    "门户正在关闭申请，请一分钟后重试。",
  "freightBooking.opportunities": "机会（{days} 天内）",
  "freightBooking.opportunities.hint":
    "同组即将进入订舱的订单：等待它们可能拼出更多整柜。",
  "freightBooking.opportunities.better":
    "等待这些订单，该组可拼 {n} 个整柜，而不是 {now} 个。",
  "freightBooking.opportunities.none": "该组未来 {days} 天内没有订单。",
  "freightBooking.stage.pre_production": "产前",
  "freightBooking.stage.down_payment": "待付定金",
  "freightBooking.stage.down_payment.hint": "付定金后约 8 天验货",
  "freightBooking.with": "{cbm} m³ · {n} 个柜",
  "freightBooking.list.empty": "还没有申请。",
  "freightBooking.col.number": "编号",
  "freightBooking.col.status": "状态",
  "freightBooking.col.supplier": "供应商",
  "freightBooking.col.containers": "集装箱",
  "freightBooking.col.orders": "订单",
  "freightBooking.col.agent": "货代",
  "freightBooking.col.booking": "订舱号",
  "freightBooking.col.open": "打开",
  "freightBooking.mode.sea": "海运",
  "freightBooking.mode.air": "空运",
  "freightBooking.status.draft": "草稿",
  "freightBooking.status.sent": "已发货代",
  "freightBooking.status.cancelled": "已取消",
  "freightBooking.detail.title": "集装箱申请 #{n}",
  "freightBooking.detail.ordersTitle": "订单及各自的订舱",
  "freightBooking.detail.noAgent": "未选择货代时，由 Wellmix 在此申请中订舱。",
  "freightBooking.detail.send": "发送给货代",
  "freightBooking.detail.setAgent": "保存货代",
  "freightBooking.detail.cancel": "取消申请",
  "freightBooking.detail.cancelHint": "订单将回到订舱队列。",
  "freightBooking.detail.answer": "回复订舱",
  "freightBooking.detail.answerField": "订舱号",
  "freightBooking.detail.answerDate": "装柜日期",
  "freightBooking.detail.answerHint": "同一订舱号适用于申请内所有订单。",
  "freightBooking.detail.answerSend": "发送订舱号",
  "freightBooking.detail.review": "核对订舱",
  "freightBooking.detail.validate": "全部确认订舱",
  "freightBooking.detail.reject": "拒绝",
  "freightBooking.detail.rejectReason": "拒绝原因",
  "freightBooking.detail.answered": "已填订舱号：{value}",
  "freightBooking.detail.allValidated": "所有订单的订舱已确认。",
  "freightBooking.step.none": "待回复",
  "freightBooking.step.pending": "待回复",
  "freightBooking.step.submitted": "已回复，待确认",
  "freightBooking.step.validated": "已确认",
  "freightBooking.step.rejected": "已拒绝：{reason}",
  "freightBooking.done.saved": "草稿已保存。请核对后发给货代。",
  "freightBooking.done.sent": "申请已发送给货代。",
  "freightBooking.done.cancelled": "申请已取消。",
  "freightBooking.done.agent": "货代已保存。",
  "freightBooking.done.answered": "订舱号已发送，Wellmix 将确认。",
  "freightBooking.done.validated": "订舱已确认。",
  "freightBooking.done.rejected": "订舱已拒绝，已通知货代。",
  "freightBooking.error.generic": "无法保存，请检查后重试。",
  "freightBooking.error.freight_booking_empty": "请至少勾选一个订单。",
  "freightBooking.error.freight_booking_mixed_group":
    "订单的供应商、装柜地址、目的港或品类不同。",
  "freightBooking.error.freight_booking_missing_packing":
    "有订单的产品缺少外箱或体积。",
  "freightBooking.error.freight_booking_too_big": "有外箱大于集装箱。",
  "freightBooking.error.freight_booking_over_max": "超过 5 个柜。",
  "freightBooking.error.freight_booking_under_min":
    "有集装箱低于 98%：请多勾选订单或取消部分。",
  "freightBooking.error.freight_booking_order_unavailable":
    "有订单已不在队列中（另一个申请或已离开订舱）。",
  "freightBooking.error.freight_booking_not_draft": "该申请已不是草稿。",
  "freightBooking.error.freight_booking_agent_required": "发送前请选择货代。",
  "freightBooking.error.freight_booking_agent_invalid": "所选伙伴不是货代。",
  "freightBooking.error.freight_booking_answered": "订舱已回复：申请不能取消。",
  "freightBooking.error.freight_booking_nothing_to_answer":
    "所有订单都已有订舱号。",
  "freightBooking.error.freight_booking_nothing_to_review":
    "没有待确认的订舱。",
  "freightBooking.error.freight_booking_no_container": "设置中没有集装箱类型。",
  "freightBooking.error.freight_booking_not_found": "未找到该申请。",
  "freightBooking.notify.sent.subject": "集装箱申请 #{n}",
  "freightBooking.notify.sent.body":
    "Wellmix 发出了集装箱申请：{containers} 个柜，{orders} 个订单。请填写订舱号。",
  "freightBooking.notify.sent.bodyAir":
    "紧急样品，空运：{orders} 个订单。请填写订舱号。",
  "freightBooking.notify.answered.subject": "申请 #{n} 的订舱已回复",
  "freightBooking.notify.answered.body":
    "货代填写了订舱号 {value}。请核对并确认。",
  "freightBooking.notify.supplier.sent.subject":
    "您的订单已加入集装箱申请 #{n}",
  "freightBooking.notify.supplier.sent.body":
    "您的 {orders} 个订单。请在申请中查看货物、日期和装箱单。",
  "freightBooking.notify.supplier.answered.subject":
    "集装箱申请 #{n} 的订舱号 {value}",
  "freightBooking.notify.supplier.answered.body":
    "货代已回复您 {orders} 个订单的订舱。文件在申请中。",
};
