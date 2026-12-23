/**
 * Programação de compra (docs/PURCHASE_SCHEDULE.md): rodadas de pedido na
 * escolha do grupo, o que o responsável pelo booking lê na solicitação e o
 * Master control com os pedidos filhos. Mesmas chaves em pt, en e zh.
 */
export const pt = {
  "purchaseRounds.overview.title": "Visão geral do Master control",
  "purchaseRounds.overview.products": "Produtos",
  "purchaseRounds.overview.rounds": "Programações",
  "purchaseRounds.overview.samples": "Amostras",
  "purchaseRounds.overview.pieces": "Peças",
  "purchaseRounds.overview.value": "Valor",
  "purchaseRounds.overview.byProduct": "Por produto",
  "purchaseRounds.overview.product": "Produto",
  "purchaseRounds.overview.roundShort": "Prog. {n}",
  "purchaseRounds.overview.deliveries": "Total das entregas",
  "purchaseRounds.overview.currency": "Moeda",
  "purchaseRounds.overview.price": "Preço",
  "purchaseRounds.overview.total": "Valor total",
  "purchaseRounds.overview.totalRow": "Total",
  "purchaseRounds.overview.orders": "Pedidos filhos",
  "purchaseRounds.overview.kind": "Tipo",
  "purchaseRounds.overview.order": "Pedido",
  "purchaseRounds.overview.date": "Data",
  "purchaseRounds.overview.situation": "Situação",
  "purchaseRounds.overview.round": "Entrega {n}",
  "purchaseRounds.overview.notBorn": "Ainda não nasceu",
  "supplierRequests.table.col.rounds": "Programações",
  "supplierRequests.table.col.perRound": "Peças por programação",
  "purchaseRounds.form.toggle": "Programação de compra",
  "purchaseRounds.form.ask": "Comprar em programações nos próximos meses?",
  "purchaseRounds.form.hint":
    "Divida o total em programações de pedido com intervalo fixo, a partir da data da 1ª programação. A Pre-order leva a programação ao responsável pelo book. Aprovada, o pedido de compra vira o Master control e cada programação nasce como pedido filho no dia combinado, com a negociação e as artes do pai.",
  "purchaseRounds.form.hintRequest":
    "Divida o total em programações de pedido com intervalo fixo, a partir da data da 1ª programação. A programação de cada produto vai com a solicitação para a Wellmix.",
  "purchaseRounds.form.interval": "Intervalo entre programações",
  "purchaseRounds.form.days": "{n} dias",
  "purchaseRounds.form.custom": "Outro",
  "purchaseRounds.form.firstDate": "Data da 1ª programação",
  "purchaseRounds.form.n": "Programação {n}",
  "purchaseRounds.form.quantity": "Peças",
  "purchaseRounds.form.cartons": "Caixas",
  "purchaseRounds.form.cartonCalc":
    "{cartons} caixas × {pcs} peças por caixa = {pieces} peças",
  "purchaseRounds.form.cartonPartial":
    "{pieces} peças não fecham caixas inteiras de {pcs} ({cartons} caixas): digite as caixas.",
  "purchaseRounds.form.totalCartons": "{cartons} caixas de {pcs} peças",
  "purchaseRounds.form.piecesLocked":
    "Sai das caixas: caixas × peças por caixa master. Mude as caixas.",
  "purchaseRounds.form.expected": "Pedido em",
  "purchaseRounds.form.add": "Programação",
  "purchaseRounds.form.remove": "Remover programação {n}",
  "purchaseRounds.form.total": "Total: {total} {unit}",
  "purchaseRounds.form.off": "Sem programação (pedido único)",
  "purchaseRounds.form.quantityOff":
    "Com a programação de compra, a quantidade é a soma das programações.",
  "purchaseRounds.gen.title": "Gerar programação pela quantidade",
  "purchaseRounds.gen.hint":
    "Digite o total de caixas e o número de datas programadas: o total é dividido igualmente entre as programações, em caixas master inteiras. Os containers de cada programação saem dessa conta. Em cada programação, + Aumentar ou − Diminuir ajusta as peças para fechar o container (com 95% ou mais ele conta como cheio).",
  "purchaseRounds.gen.total": "Total de caixas",
  "purchaseRounds.gen.container": "Container",
  "purchaseRounds.gen.perRound": "Containers por programação",
  "purchaseRounds.gen.perRoundHint":
    "Informativo: quantos containers cada programação precisa. Sai das peças de cada programação e muda quando uma programação aumenta ou diminui.",
  "purchaseRounds.gen.perRoundRange": "{min} a {max}",
  "purchaseRounds.gen.totalField": "Containers no total",
  "purchaseRounds.gen.totalFieldHint":
    "Informativo: a soma dos containers de todas as programações. Muda quando uma programação aumenta ou diminui.",
  "purchaseRounds.gen.rounds": "Programações",
  "purchaseRounds.gen.submit": "Gerar programação",
  "purchaseRounds.gen.calc": "Cálculo",
  "purchaseRounds.gen.item":
    "Item escolhido: {pcs} peças por caixa master · {cbm} m³ por caixa → {cartons} caixas ({pieces} peças) por {container}.",
  "purchaseRounds.gen.selectItem":
    "Selecione um item na tabela para gerar a programação de compra",
  "purchaseRounds.gen.noCarton":
    "O item escolhido não tem CBM da caixa (nem as medidas): sem ele não há conta de containers. As caixas são divididas igualmente pelas programações.",
  "purchaseRounds.gen.noPieces":
    "O item escolhido não tem peças por caixa master: não dá para converter caixas em peças. Marque outro item ou use “+ Programação de compra” e informe as peças de cada programação.",
  "purchaseRounds.gen.noData":
    "O item escolhido não tem peças por caixa master nem o CBM da caixa (nem as medidas): sem eles não dá para converter caixas em peças nem calcular containers. Marque outro item ou use “+ Programação de compra” e informe as peças de cada programação.",
  "purchaseRounds.gen.tooBig":
    "A caixa master ({cbm} m³) não cabe no {container} ({cap} m³). Escolha um container maior.",
  "purchaseRounds.gen.errorTotal": "Digite o total de caixas (número inteiro).",
  "purchaseRounds.gen.errorRounds": "Informe de 1 a {max} programações.",
  "purchaseRounds.gen.result":
    "{rounds} programação(ões) · {cartons} caixas ({pieces} peças) · {cbm} m³ · ocupação efetiva de {containers} container(s) {container}",
  "purchaseRounds.gen.extra":
    "Arredondado para caixas master inteiras: +{extra} peças.",
  "purchaseRounds.gen.short":
    "Faltam {missing} caixa(s) master para dar pelo menos 1 caixa a cada uma das {rounds} datas: o total tem {cartons} caixa(s).",
  "purchaseRounds.gen.shortUp": "Aumentar o total para {cartons} caixas",
  "purchaseRounds.gen.shortDown": "Reduzir para {rounds} datas",
  "purchaseRounds.gen.shortDownOne": "Reduzir para 1 data",
  "purchaseRounds.gen.shortKeep": "Manter {rounds} datas",
  "purchaseRounds.gen.each":
    "Cada programação: {cartons} caixas · {cbm} m³ → {n} container {container} previsto, com {pct}% ocupado.",
  "purchaseRounds.gen.eachMany":
    "Cada programação: {cartons} caixas · {cbm} m³ → {n} containers {container} previstos, o último com {pct}% ocupado.",
  "purchaseRounds.gen.list": "Containers previstos por programação: {list}.",
  "purchaseRounds.gen.listItem": "{i}ª: {n} ({pct}% ocupado)",
  "purchaseRounds.gen.listItemMany": "{i}ª: {n} (o último {pct}% ocupado)",
  "purchaseRounds.gen.totalContainers":
    "Containers {container} previstos no total: {n}.",
  "purchaseRounds.gen.load": "Volume: {cbm} m³",
  "purchaseRounds.gen.cardPartial": "{n} container previsto · {pct}% ocupado",
  "purchaseRounds.gen.cardPartialMany":
    "{n} containers previstos · o último {pct}% ocupado",
  "purchaseRounds.gen.cardFull":
    "{n} container previsto · cheio (100% ocupado)",
  "purchaseRounds.gen.cardFullMany": "{n} containers previstos · todos cheios",
  "purchaseRounds.gen.cardFullMargin":
    "{n} container previsto · cheio ({pct}% ocupado, margem de 5%)",
  "purchaseRounds.gen.cardFullMarginMany":
    "{n} containers previstos · cheios (o último {pct}% ocupado, margem de 5%)",
  "purchaseRounds.gen.up": "+ Aumentar {pieces}",
  "purchaseRounds.gen.upTo": "fecha {n} container",
  "purchaseRounds.gen.upToMany": "fecha {n} containers",
  "purchaseRounds.gen.down": "− Diminuir {pieces}",
  "purchaseRounds.gen.downTo": "fica com {n} container",
  "purchaseRounds.gen.downToMany": "fica com {n} containers",
  "purchaseRounds.gen.downOff": "− Diminuir",
  "purchaseRounds.gen.downOffWhy": "menos de 1 container",
  "purchaseRounds.gen.downOffMin": "mínimo de 1 container",

  "purchaseRounds.summary.title": "Programação de compra",
  "purchaseRounds.summary.same":
    "{rounds} programações de {perRound} peças · total {total} peças",
  "purchaseRounds.summary.mixed":
    "{rounds} programações ({list} peças) · total {total} peças",
  "purchaseRounds.summary.dates": "A cada {days} dias, de {first} a {last}",
  "purchaseRounds.summary.short": "{rounds} programações a cada {days} dias",
  "purchaseRounds.col.total": "Total",
  "purchaseRounds.col.round": "Programação",
  "purchaseRounds.col.date": "Pedido em",
  "purchaseRounds.col.pieces": "Peças",
  "purchaseRounds.col.order": "Pedido",
  "purchaseRounds.col.cartons": "Caixas master",
  "purchaseRounds.col.cbm": "Cubagem (m³)",
  "purchaseRounds.col.grossWeight": "Peso bruto (kg)",

  "purchaseRounds.order.parentTitle": "Programação de compra (Master control)",
  "masterStep.title": "Este passo é das Entregas",
  "masterStep.text":
    "O #{n} é o Master control: só reúne as Entregas e as Amostras, e a quantidade dele é gerencial. Abra abaixo o pedido que passa por este passo.",
  "masterStep.inspections.title": "Este passo é das inspeções",
  "masterStep.inspections.text":
    "O pedido #{n} foi inspecionado em partes: da Produção ao recebimento, cada inspeção passa pelo passo. Abra a inspeção.",
  "masterStep.order.title": "Este passo é do pedido",
  "masterStep.order.text":
    "A inspeção do pedido #{n} começa na Produção e no Booking. Antes disso, o passo é do pedido.",
  "masterStep.kind.order": "Pedido",
  "masterStep.held": "Em espera",
  "masterStep.kind": "Tipo",
  "masterStep.situation": "Marco atual",
  "orderKind.master": "Master control",
  "orderKind.delivery": "Entrega {n}",
  "orderKind.sample": "Amostra {n}",
  "orderKind.sampleUrgent": "Amostra emergencial {n}",
  "purchaseRounds.order.samplesTitle": "Pedidos de amostra",
  "purchaseRounds.order.urgent": "Fazer as amostras emergenciais",
  "purchaseRounds.order.urgentHint":
    "Mais 5 pedidos do tipo Amostra, com a mesma quantidade e distribuição das outras amostras (10 no total), e o ETD de hoje + {days} dia(s) (Configurações → Pedido e produção).",
  "purchaseRounds.order.split": "Dividir em 5 pedidos de amostra",
  "purchaseRounds.order.splitHint":
    "Pedido de amostras criado antes da regra nova: ele vira a Amostra 1, com 3 peças por variação (a nota dele no Sankhya acompanha), e nascem as Amostras 2 a 5, que vão ao Sankhya filhas deste pedido.",
  "orders.error.sample_split_not_applicable":
    "Este pedido não tem um pedido de amostras antigo, único, para dividir.",
  "orders.error.urgent_samples_not_applicable":
    "Só o Master control de um pedido de origem book, com os pedidos de amostra, faz as amostras emergenciais.",
  "orders.error.urgent_samples_already":
    "As amostras emergenciais deste pedido já foram feitas.",
  "purchaseRounds.order.parentHint":
    "Master control: guarda o total, a negociação, as artes e o certificado. Ele não vai a contrato nem produção. Cada programação é um pedido filho e começa antes do Prazo de entrega, a tempo do contrato, do sinal, da produção e do trânsito, com as artes e o certificado deste pedido e o seu próprio contrato.",
  "purchaseRounds.order.waiting": "Começa em {date}",
  "purchaseRounds.order.waitingPrep":
    "Dia chegou: nasce quando a preparação deste pedido concluir",
  "purchaseRounds.order.child": "Pedido #{n}",
  "purchaseRounds.order.childHeld": "em espera até {date}",
  "purchaseRounds.order.childHeldPrep": "em espera da Preparação",
  "purchaseRounds.order.sameProducts":
    "Os mesmos {n} produto(s) em todas as programações; os produtos e as cores estão na aba Produtos.",
  "purchaseRounds.col.products": "Produtos",
  "purchaseRounds.order.childOf": "Entrega {n} de {rounds} do Master control",
  "purchaseRounds.order.parentLink": "Abrir o Master control #{n}",
  "purchaseRounds.order.sampleOf": "{kind} do Master control",
  "purchaseRounds.order.sampleNone": "Sem pedido de amostras.",
  "purchaseRounds.order.sampleAdopt": "Gerar o pedido de amostras",
  "purchaseRounds.order.sampleAdoptHint":
    "Pedido criado antes de 17/12/2026: gera agora o pedido de amostras filho deste pedido (5 × 3 peças por variação de cada produto, no preço negociado) e o envia ao Sankhya; os itens antigos do pedido de amostras deixam de esperar.",
  "purchaseRounds.order.sampleNotInErp":
    'Ainda não está no Sankhya: use "Enviar ao Sankhya de novo" na tela do pedido da Pre-order.',
  "orders.error.sample_adopt_not_applicable":
    "Este pedido não precisa: o pedido de amostras já é à parte, ou o pedido não veio da tela de criação do pedido.",
  "orders.error.sample_adopt_decided":
    "O pedido de amostras deste pedido já foi decidido pelo jeito antigo.",
  "orders.error.sample_adopt_no_items":
    "O pedido não tem produtos para as amostras.",
  "purchaseRounds.order.spawn": "Gerar as programações do dia",
  "purchaseRounds.order.spawnPending": "Gerando…",
  "purchaseRounds.order.spawned": "{n} programação(ões) viraram pedido.",
  "purchaseRounds.order.none": "Nenhuma programação para gerar hoje.",

  "purchaseRounds.notify.child.subject":
    "Pedido de compra #{n}: programação {round}",
  "purchaseRounds.notify.child.body":
    "A programação {round} do pedido #{parent} virou o pedido #{n}, com a negociação, as artes e o certificado do pai. Falta o contrato da programação.",
  "purchaseRounds.notify.sample.subject":
    "Pedido de compra #{n}: pedido de amostras",
  "purchaseRounds.notify.sample.body":
    "O pedido de amostras do pedido #{parent} (pedido #{n}) começou, com as artes e o certificado do pai. Falta o contrato das amostras, com as duas assinaturas.",

  "purchaseOrder.error.purchase_order_schedule_mixed":
    "Produtos com programação de compra só entram juntos no pedido quando as programações têm as mesmas datas (1ª data, intervalo e número de programações). Gere pedidos separados.",
  "purchaseOrder.error.purchase_order_schedule_qty":
    "Programação de compra inválida: cada programação precisa de peças.",
  "orders.error.rounds_not_parent":
    "Este pedido não tem programação de compra.",
  // "Resultado da programação" (dono, 15/11/2026): a faixa com os
  // resultados, embaixo de "Gerar programação".
  "purchaseRounds.res.title": "Resultado da programação",
  "purchaseRounds.res.carton": "Caixa master e capacidade",
  "purchaseRounds.res.perRound": "Por programação",
  "purchaseRounds.res.total": "Total programado",
  "purchaseRounds.res.piecesPerCarton": "Peças por caixa",
  "purchaseRounds.res.inner": "Caixa inner",
  "purchaseRounds.res.cbmPerCarton": "CBM por caixa",
  "purchaseRounds.res.netWeight": "Peso líquido",
  "purchaseRounds.res.netWeight.carton": "Peso líquido por caixa master",
  "purchaseRounds.res.netWeight.piece": "Peso líquido por peça",
  "purchaseRounds.res.netWeight.total": "Peso líquido total",
  // Peso bruto ao lado do líquido (dono, 16/11/2026), com a mesma base.
  "purchaseRounds.res.grossWeight": "Peso bruto",
  "purchaseRounds.res.grossWeight.carton": "Peso bruto por caixa master",
  "purchaseRounds.res.grossWeight.piece": "Peso bruto por peça",
  "purchaseRounds.res.grossWeight.total": "Peso bruto total",
  "purchaseRounds.res.capacity": "Capacidade {container}",
  "purchaseRounds.res.capacityValue": "{cartons} caixas · {pieces} peças",
  "purchaseRounds.res.cartons": "Caixas",
  "purchaseRounds.res.pieces": "Peças",
  "purchaseRounds.res.volume": "Volume",
  "purchaseRounds.res.volumeValue": "{cbm} m³",
  "purchaseRounds.res.occupancy": "Ocupação {container}",
  "purchaseRounds.res.rounds": "Programações",
  "purchaseRounds.res.equivalent": "Ocupação equivalente",
  "purchaseRounds.res.equivalentValue": "{pct}% de 1 × {container}",
  "purchaseRounds.res.range": "{min} a {max}",
};

export const en: Record<keyof typeof pt, string> = {
  "purchaseRounds.overview.title": "Master control overview",
  "purchaseRounds.overview.products": "Products",
  "purchaseRounds.overview.rounds": "Schedules",
  "purchaseRounds.overview.samples": "Samples",
  "purchaseRounds.overview.pieces": "Pieces",
  "purchaseRounds.overview.value": "Value",
  "purchaseRounds.overview.byProduct": "By product",
  "purchaseRounds.overview.product": "Product",
  "purchaseRounds.overview.roundShort": "Sched. {n}",
  "purchaseRounds.overview.deliveries": "Deliveries total",
  "purchaseRounds.overview.currency": "Currency",
  "purchaseRounds.overview.price": "Price",
  "purchaseRounds.overview.total": "Total value",
  "purchaseRounds.overview.totalRow": "Total",
  "purchaseRounds.overview.orders": "Child orders",
  "purchaseRounds.overview.kind": "Type",
  "purchaseRounds.overview.order": "Order",
  "purchaseRounds.overview.date": "Date",
  "purchaseRounds.overview.situation": "Status",
  "purchaseRounds.overview.round": "Delivery {n}",
  "purchaseRounds.overview.notBorn": "Not created yet",
  "supplierRequests.table.col.rounds": "Rounds",
  "supplierRequests.table.col.perRound": "Pieces per round",
  "purchaseRounds.form.toggle": "Purchase schedule",
  "purchaseRounds.form.ask": "Buy in rounds over the coming months?",
  "purchaseRounds.form.hint":
    "Split the total into order rounds at a fixed interval, starting on the 1st round date. The Pre-order carries the schedule to the book owner. Once approved, the purchase order becomes the Master control and each round is born as a child order on the agreed day, with the parent's negotiation and artwork.",
  "purchaseRounds.form.hintRequest":
    "Split the total into order rounds at a fixed interval, starting on the 1st round date. Each product's schedule goes to Wellmix with the request.",
  "purchaseRounds.form.interval": "Interval between rounds",
  "purchaseRounds.form.days": "{n} days",
  "purchaseRounds.form.custom": "Other",
  "purchaseRounds.form.firstDate": "1st round date",
  "purchaseRounds.form.n": "Round {n}",
  "purchaseRounds.form.quantity": "Pieces",
  "purchaseRounds.form.cartons": "Cartons",
  "purchaseRounds.form.cartonCalc":
    "{cartons} cartons × {pcs} pieces per carton = {pieces} pieces",
  "purchaseRounds.form.cartonPartial":
    "{pieces} pieces do not make whole cartons of {pcs} ({cartons} cartons): type the cartons.",
  "purchaseRounds.form.totalCartons": "{cartons} cartons of {pcs} pieces",
  "purchaseRounds.form.piecesLocked":
    "Comes from the cartons: cartons × pieces per master carton. Change the cartons.",
  "purchaseRounds.form.expected": "Order on",
  "purchaseRounds.form.add": "Round",
  "purchaseRounds.form.remove": "Remove round {n}",
  "purchaseRounds.form.total": "Total: {total} {unit}",
  "purchaseRounds.form.off": "No schedule (single order)",
  "purchaseRounds.form.quantityOff":
    "With a purchase schedule, the quantity is the sum of the rounds.",
  "purchaseRounds.gen.title": "Generate the schedule from the quantity",
  "purchaseRounds.gen.hint":
    "Type the total cartons and the number of scheduled dates: the total is split evenly across the rounds, in whole master cartons. The containers of each round come from that calculation. In each round, + Increase or − Decrease adjusts the pieces to close the container (at 95% or more it counts as full).",
  "purchaseRounds.gen.total": "Total cartons",
  "purchaseRounds.gen.container": "Container",
  "purchaseRounds.gen.perRound": "Containers per round",
  "purchaseRounds.gen.perRoundHint":
    "For information: how many containers each round needs. It comes from the pieces of each round and changes when a round is increased or decreased.",
  "purchaseRounds.gen.perRoundRange": "{min} to {max}",
  "purchaseRounds.gen.totalField": "Containers in total",
  "purchaseRounds.gen.totalFieldHint":
    "For information: the sum of the containers of all rounds. It changes when a round is increased or decreased.",
  "purchaseRounds.gen.rounds": "Schedules",
  "purchaseRounds.gen.submit": "Generate schedule",
  "purchaseRounds.gen.calc": "Calculation",
  "purchaseRounds.gen.item":
    "Chosen item: {pcs} pieces per master carton · {cbm} m³ per carton → {cartons} cartons ({pieces} pieces) per {container}.",
  "purchaseRounds.gen.selectItem":
    "Select an item in the table to generate the purchase schedule",
  "purchaseRounds.gen.noCarton":
    "The chosen item has no carton CBM (nor dimensions): without it there is no container calculation. The cartons are split evenly across the rounds.",
  "purchaseRounds.gen.noPieces":
    "The chosen item has no pieces per master carton: cartons cannot be converted to pieces. Mark another item or use “+ Purchase schedule” and enter the pieces of each round.",
  "purchaseRounds.gen.noData":
    "The chosen item has neither pieces per master carton nor carton CBM (nor dimensions): without them cartons cannot be converted into pieces and containers cannot be calculated. Pick another item or use “+ Purchase schedule” and enter the pieces of each round.",
  "purchaseRounds.gen.tooBig":
    "The master carton ({cbm} m³) does not fit in the {container} ({cap} m³). Pick a larger container.",
  "purchaseRounds.gen.errorTotal": "Type the total cartons (a whole number).",
  "purchaseRounds.gen.errorRounds": "Enter 1 to {max} schedules.",
  "purchaseRounds.gen.result":
    "{rounds} round(s) · {cartons} cartons ({pieces} pieces) · {cbm} m³ · actual load of {containers} {container} container(s)",
  "purchaseRounds.gen.extra":
    "Rounded up to whole master cartons: +{extra} pieces.",
  "purchaseRounds.gen.short":
    "{missing} more master carton(s) needed to give each of the {rounds} dates at least 1 carton: the total has {cartons} carton(s).",
  "purchaseRounds.gen.shortUp": "Raise the total to {cartons} cartons",
  "purchaseRounds.gen.shortDown": "Reduce to {rounds} dates",
  "purchaseRounds.gen.shortDownOne": "Reduce to 1 date",
  "purchaseRounds.gen.shortKeep": "Keep {rounds} dates",
  "purchaseRounds.gen.each":
    "Each round: {cartons} cartons · {cbm} m³ → {n} {container} container planned, {pct}% used.",
  "purchaseRounds.gen.eachMany":
    "Each round: {cartons} cartons · {cbm} m³ → {n} {container} containers planned, the last one {pct}% used.",
  "purchaseRounds.gen.list": "Planned containers per round: {list}.",
  "purchaseRounds.gen.listItem": "#{i}: {n} ({pct}% used)",
  "purchaseRounds.gen.listItemMany": "#{i}: {n} (last one {pct}% used)",
  "purchaseRounds.gen.totalContainers":
    "Planned {container} containers in total: {n}.",
  "purchaseRounds.gen.load": "Volume: {cbm} m³",
  "purchaseRounds.gen.cardPartial": "{n} container planned · {pct}% used",
  "purchaseRounds.gen.cardPartialMany":
    "{n} containers planned · last one {pct}% used",
  "purchaseRounds.gen.cardFull": "{n} container planned · full (100% used)",
  "purchaseRounds.gen.cardFullMany": "{n} containers planned · all full",
  "purchaseRounds.gen.cardFullMargin":
    "{n} container planned · full ({pct}% used, 5% margin)",
  "purchaseRounds.gen.cardFullMarginMany":
    "{n} containers planned · full (last one {pct}% used, 5% margin)",
  "purchaseRounds.gen.up": "+ Increase {pieces}",
  "purchaseRounds.gen.upTo": "closes {n} container",
  "purchaseRounds.gen.upToMany": "closes {n} containers",
  "purchaseRounds.gen.down": "− Decrease {pieces}",
  "purchaseRounds.gen.downTo": "leaves {n} container",
  "purchaseRounds.gen.downToMany": "leaves {n} containers",
  "purchaseRounds.gen.downOff": "− Decrease",
  "purchaseRounds.gen.downOffWhy": "less than 1 container",
  "purchaseRounds.gen.downOffMin": "minimum of 1 container",

  "purchaseRounds.summary.title": "Purchase schedule",
  "purchaseRounds.summary.same":
    "{rounds} rounds of {perRound} pieces · total {total} pieces",
  "purchaseRounds.summary.mixed":
    "{rounds} rounds ({list} pieces) · total {total} pieces",
  "purchaseRounds.summary.dates": "Every {days} days, from {first} to {last}",
  "purchaseRounds.summary.short": "{rounds} rounds every {days} days",
  "purchaseRounds.col.total": "Total",
  "purchaseRounds.col.round": "Round",
  "purchaseRounds.col.date": "Order on",
  "purchaseRounds.col.pieces": "Pieces",
  "purchaseRounds.col.order": "Order",
  "purchaseRounds.col.cartons": "Master cartons",
  "purchaseRounds.col.cbm": "Volume (m³)",
  "purchaseRounds.col.grossWeight": "Gross weight (kg)",

  "purchaseRounds.order.parentTitle": "Purchase schedule (Master control)",
  "masterStep.title": "This step belongs to the Deliveries",
  "masterStep.text":
    "#{n} is the Master control: it only groups the Deliveries and the Samples, and its quantity is for management only. Open below the order that goes through this step.",
  "masterStep.inspections.title": "This step belongs to the inspections",
  "masterStep.inspections.text":
    "Order #{n} was inspected in parts: from Production to receiving, each inspection goes through the step. Open the inspection.",
  "masterStep.order.title": "This step belongs to the order",
  "masterStep.order.text":
    "The inspection of order #{n} starts at Production and Booking. Before that, the step belongs to the order.",
  "masterStep.kind.order": "Order",
  "masterStep.held": "On hold",
  "masterStep.kind": "Type",
  "masterStep.situation": "Current milestone",
  "orderKind.master": "Master control",
  "orderKind.delivery": "Delivery {n}",
  "orderKind.sample": "Sample {n}",
  "orderKind.sampleUrgent": "Emergency sample {n}",
  "purchaseRounds.order.samplesTitle": "Sample orders",
  "purchaseRounds.order.urgent": "Create the emergency samples",
  "purchaseRounds.order.urgentHint":
    "5 more orders of type Sample, with the same quantity and distribution as the other samples (10 in total), and ETD today + {days} day(s) (Settings → Order and production).",
  "purchaseRounds.order.split": "Split into 5 sample orders",
  "purchaseRounds.order.splitHint":
    "Sample order created before the new rule: it becomes Sample 1, with 3 pieces per variation (its Sankhya note follows), and Samples 2 to 5 are created and sent to Sankhya as children of this order.",
  "orders.error.sample_split_not_applicable":
    "This order has no single legacy sample order to split.",
  "orders.error.urgent_samples_not_applicable":
    "Only the Master control of a book-origin order, with the sample orders, can create emergency samples.",
  "orders.error.urgent_samples_already":
    "The emergency samples of this order were already created.",
  "purchaseRounds.order.parentHint":
    "Master control: holds the total, the negotiation, the artwork and the certificate. It does not go to contract or production. Each round is a child order and starts before its delivery deadline, in time for the contract, the down payment, production and transit, with this order's artwork and certificate and its own contract.",
  "purchaseRounds.order.waiting": "Starts on {date}",
  "purchaseRounds.order.waitingPrep":
    "Day reached: born when this order's preparation is done",
  "purchaseRounds.order.child": "Order #{n}",
  "purchaseRounds.order.childHeld": "on hold until {date}",
  "purchaseRounds.order.childHeldPrep": "waiting for the Preparation",
  "purchaseRounds.order.sameProducts":
    "The same {n} product(s) in every delivery; products and colors are in the Products tab.",
  "purchaseRounds.col.products": "Products",
  "purchaseRounds.order.childOf":
    "Delivery {n} of {rounds} of the Master control",
  "purchaseRounds.order.parentLink": "Open Master control #{n}",
  "purchaseRounds.order.sampleOf": "{kind} of the Master control",
  "purchaseRounds.order.sampleNone": "No sample order.",
  "purchaseRounds.order.sampleAdopt": "Create the sample order",
  "purchaseRounds.order.sampleAdoptHint":
    "Order created before 12/17/2026: creates the sample child order now (5 × 3 pieces per variation of each product, at the negotiated price) and sends it to Sankhya; the old sample order items stop waiting.",
  "purchaseRounds.order.sampleNotInErp":
    'Not in Sankhya yet: use "Send to Sankhya again" on the screen that creates the Pre-order\'s order.',
  "orders.error.sample_adopt_not_applicable":
    "Not needed for this order: the sample order is already separate, or the order did not come from the order creation screen.",
  "orders.error.sample_adopt_decided":
    "This order's sample order was already decided the old way.",
  "orders.error.sample_adopt_no_items":
    "The order has no products for samples.",
  "purchaseRounds.order.spawn": "Generate today's rounds",
  "purchaseRounds.order.spawnPending": "Generating…",
  "purchaseRounds.order.spawned": "{n} round(s) became orders.",
  "purchaseRounds.order.none": "No round to generate today.",

  "purchaseRounds.notify.child.subject": "Purchase order #{n}: round {round}",
  "purchaseRounds.notify.child.body":
    "Round {round} of order #{parent} became order #{n}, with the parent's negotiation, artwork and certificate. The round's contract is pending.",
  "purchaseRounds.notify.sample.subject": "Purchase order #{n}: sample order",
  "purchaseRounds.notify.sample.body":
    "The sample order of order #{parent} (order #{n}) has started, with the parent's artwork and certificate. The samples' contract, with both signatures, is pending.",

  "purchaseOrder.error.purchase_order_schedule_mixed":
    "Products with a purchase schedule only go in the same order when the rounds have the same dates (1st date, interval and number of rounds). Generate separate orders.",
  "purchaseOrder.error.purchase_order_schedule_qty":
    "Invalid purchase schedule: each round needs pieces.",
  "orders.error.rounds_not_parent": "This order has no purchase schedule.",
  "purchaseRounds.res.title": "Schedule result",
  "purchaseRounds.res.carton": "Master carton and capacity",
  "purchaseRounds.res.perRound": "Per schedule",
  "purchaseRounds.res.total": "Total scheduled",
  "purchaseRounds.res.piecesPerCarton": "Pieces per carton",
  "purchaseRounds.res.inner": "Inner box",
  "purchaseRounds.res.cbmPerCarton": "CBM per carton",
  "purchaseRounds.res.netWeight": "Net weight",
  "purchaseRounds.res.netWeight.carton": "Net weight per master carton",
  "purchaseRounds.res.netWeight.piece": "Net weight per piece",
  "purchaseRounds.res.netWeight.total": "Total net weight",
  "purchaseRounds.res.grossWeight": "Gross weight",
  "purchaseRounds.res.grossWeight.carton": "Gross weight per master carton",
  "purchaseRounds.res.grossWeight.piece": "Gross weight per piece",
  "purchaseRounds.res.grossWeight.total": "Total gross weight",
  "purchaseRounds.res.capacity": "{container} capacity",
  "purchaseRounds.res.capacityValue": "{cartons} cartons · {pieces} pieces",
  "purchaseRounds.res.cartons": "Cartons",
  "purchaseRounds.res.pieces": "Pieces",
  "purchaseRounds.res.volume": "Volume",
  "purchaseRounds.res.volumeValue": "{cbm} m³",
  "purchaseRounds.res.occupancy": "{container} occupancy",
  "purchaseRounds.res.rounds": "Schedules",
  "purchaseRounds.res.equivalent": "Equivalent occupancy",
  "purchaseRounds.res.equivalentValue": "{pct}% of 1 × {container}",
  "purchaseRounds.res.range": "{min} to {max}",
};

export const zh: Record<keyof typeof pt, string> = {
  "purchaseRounds.overview.title": "Master control 总览",
  "purchaseRounds.overview.products": "产品",
  "purchaseRounds.overview.rounds": "排期",
  "purchaseRounds.overview.samples": "样品",
  "purchaseRounds.overview.pieces": "件数",
  "purchaseRounds.overview.value": "金额",
  "purchaseRounds.overview.byProduct": "按产品",
  "purchaseRounds.overview.product": "产品",
  "purchaseRounds.overview.roundShort": "排期 {n}",
  "purchaseRounds.overview.deliveries": "交货合计",
  "purchaseRounds.overview.currency": "币种",
  "purchaseRounds.overview.price": "单价",
  "purchaseRounds.overview.total": "总金额",
  "purchaseRounds.overview.totalRow": "合计",
  "purchaseRounds.overview.orders": "子订单",
  "purchaseRounds.overview.kind": "类型",
  "purchaseRounds.overview.order": "订单",
  "purchaseRounds.overview.date": "日期",
  "purchaseRounds.overview.situation": "状态",
  "purchaseRounds.overview.round": "交货 {n}",
  "purchaseRounds.overview.notBorn": "尚未生成",
  "supplierRequests.table.col.rounds": "批数",
  "supplierRequests.table.col.perRound": "每批件数",
  "purchaseRounds.form.toggle": "采购计划",
  "purchaseRounds.form.ask": "未来几个月分批下单？",
  "purchaseRounds.form.hint":
    "从第 1 批日期开始，按固定间隔将总数分成多批订单。Pre-order 会把计划交给 Book 负责人。批准后，采购订单成为 Master control，每一批为一个子订单，在交货期限之前开始，留出合同、定金、生产和运输时间，沿用 Master control 的谈判和设计稿。",
  "purchaseRounds.form.hintRequest":
    "将总量按固定间隔分成多个订单批次，从第 1 批日期开始。每个产品的计划随申请一起发送给 Wellmix。",
  "purchaseRounds.form.interval": "批次间隔",
  "purchaseRounds.form.days": "{n} 天",
  "purchaseRounds.form.custom": "其他",
  "purchaseRounds.form.firstDate": "第 1 批日期",
  "purchaseRounds.form.n": "第 {n} 批",
  "purchaseRounds.form.quantity": "件数",
  "purchaseRounds.form.cartons": "箱数",
  "purchaseRounds.form.cartonCalc":
    "{cartons} 箱 × 每箱 {pcs} 件 = {pieces} 件",
  "purchaseRounds.form.cartonPartial":
    "{pieces} 件不是整箱（每箱 {pcs} 件，{cartons} 箱）：请填写箱数。",
  "purchaseRounds.form.totalCartons": "{cartons} 箱，每箱 {pcs} 件",
  "purchaseRounds.form.piecesLocked":
    "由箱数计算：箱数 × 每外箱件数。请修改箱数。",
  "purchaseRounds.form.expected": "下单日",
  "purchaseRounds.form.add": "批次",
  "purchaseRounds.form.remove": "删除第 {n} 批",
  "purchaseRounds.form.total": "合计：{total} {unit}",
  "purchaseRounds.form.off": "不分批（单次订单）",
  "purchaseRounds.form.quantityOff": "使用采购计划时，数量为各批之和。",
  "purchaseRounds.gen.title": "按数量生成采购计划",
  "purchaseRounds.gen.hint":
    "输入总箱数和计划日期数：总数按整箱外箱平均分到各批，每批的集装箱数由此算出。每批可用“+ 增加”或“− 减少”调整件数以装满集装箱（达到 95% 即视为装满）。",
  "purchaseRounds.gen.total": "总箱数",
  "purchaseRounds.gen.container": "集装箱",
  "purchaseRounds.gen.perRound": "每批集装箱数",
  "purchaseRounds.gen.perRoundHint":
    "仅供参考：每批需要的集装箱数，由每批件数算出，增加或减少某一批时随之变化。",
  "purchaseRounds.gen.perRoundRange": "{min} 至 {max}",
  "purchaseRounds.gen.totalField": "集装箱合计",
  "purchaseRounds.gen.totalFieldHint":
    "仅供参考：各批集装箱数之和，增加或减少某一批时随之变化。",
  "purchaseRounds.gen.rounds": "计划数",
  "purchaseRounds.gen.submit": "生成计划",
  "purchaseRounds.gen.calc": "计算",
  "purchaseRounds.gen.item":
    "所选产品：每外箱 {pcs} 件 · 每箱 {cbm} m³ → 每个 {container} {cartons} 箱（{pieces} 件）。",
  "purchaseRounds.gen.selectItem": "请在表格中选择一个商品以生成采购计划",
  "purchaseRounds.gen.noCarton":
    "所选产品没有外箱体积（也没有尺寸）：无法计算集装箱。箱数平均分配到各批。",
  "purchaseRounds.gen.noPieces":
    "所选产品没有每外箱件数：无法把箱数换算成件数。请选择其他产品，或使用“+ 采购计划”并填写每批的件数。",
  "purchaseRounds.gen.noData":
    "所选产品既没有每外箱件数，也没有外箱体积（或尺寸）：无法把箱数换算成件数，也无法计算集装箱。请选择其他产品，或使用“+ 采购计划”并填写每批的件数。",
  "purchaseRounds.gen.tooBig":
    "外箱（{cbm} m³）装不进 {container}（{cap} m³）。请选择更大的集装箱。",
  "purchaseRounds.gen.errorTotal": "请输入总箱数（整数）。",
  "purchaseRounds.gen.errorRounds": "请输入 1 到 {max} 个计划。",
  "purchaseRounds.gen.result":
    "{rounds} 批 · {cartons} 箱（{pieces} 件） · {cbm} m³ · 实际占用 {containers} 个 {container}",
  "purchaseRounds.gen.extra": "按整箱向上取整：多 {extra} 件。",
  "purchaseRounds.gen.short":
    "还差 {missing} 个外箱，才能让 {rounds} 个日期每个至少 1 箱：总数只有 {cartons} 箱。",
  "purchaseRounds.gen.shortUp": "将总数增加到 {cartons} 箱",
  "purchaseRounds.gen.shortDown": "减少到 {rounds} 个日期",
  "purchaseRounds.gen.shortDownOne": "减少到 1 个日期",
  "purchaseRounds.gen.shortKeep": "保留 {rounds} 个日期",
  "purchaseRounds.gen.each":
    "每批：{cartons} 箱 · {cbm} m³ → 计划 {n} 个 {container}，已用 {pct}%。",
  "purchaseRounds.gen.eachMany":
    "每批：{cartons} 箱 · {cbm} m³ → 计划 {n} 个 {container}，最后一个已用 {pct}%。",
  "purchaseRounds.gen.list": "每批计划集装箱数：{list}。",
  "purchaseRounds.gen.listItem": "第{i}批：{n}（已用 {pct}%）",
  "purchaseRounds.gen.listItemMany": "第{i}批：{n}（最后一个已用 {pct}%）",
  "purchaseRounds.gen.totalContainers": "计划 {container} 合计：{n} 个。",
  "purchaseRounds.gen.load": "体积：{cbm} m³",
  "purchaseRounds.gen.cardPartial": "计划 {n} 个集装箱 · 已用 {pct}%",
  "purchaseRounds.gen.cardPartialMany":
    "计划 {n} 个集装箱 · 最后一个已用 {pct}%",
  "purchaseRounds.gen.cardFull": "计划 {n} 个集装箱 · 已装满（100%）",
  "purchaseRounds.gen.cardFullMany": "计划 {n} 个集装箱 · 全部装满",
  "purchaseRounds.gen.cardFullMargin":
    "计划 {n} 个集装箱 · 已装满（已用 {pct}%，5% 容差）",
  "purchaseRounds.gen.cardFullMarginMany":
    "计划 {n} 个集装箱 · 已装满（最后一个已用 {pct}%，5% 容差）",
  "purchaseRounds.gen.up": "+ 增加 {pieces}",
  "purchaseRounds.gen.upTo": "装满 {n} 个集装箱",
  "purchaseRounds.gen.upToMany": "装满 {n} 个集装箱",
  "purchaseRounds.gen.down": "− 减少 {pieces}",
  "purchaseRounds.gen.downTo": "保留 {n} 个集装箱",
  "purchaseRounds.gen.downToMany": "保留 {n} 个集装箱",
  "purchaseRounds.gen.downOff": "− 减少",
  "purchaseRounds.gen.downOffWhy": "不足 1 个集装箱",
  "purchaseRounds.gen.downOffMin": "最少 1 个集装箱",

  "purchaseRounds.summary.title": "采购计划",
  "purchaseRounds.summary.same":
    "{rounds} 批，每批 {perRound} 件 · 合计 {total} 件",
  "purchaseRounds.summary.mixed": "{rounds} 批（{list} 件）· 合计 {total} 件",
  "purchaseRounds.summary.dates": "每 {days} 天一批，从 {first} 到 {last}",
  "purchaseRounds.summary.short": "{rounds} 批，每 {days} 天",
  "purchaseRounds.col.total": "合计",
  "purchaseRounds.col.round": "批次",
  "purchaseRounds.col.date": "下单日",
  "purchaseRounds.col.pieces": "件数",
  "purchaseRounds.col.order": "订单",
  "purchaseRounds.col.cartons": "外箱数",
  "purchaseRounds.col.cbm": "体积（m³）",
  "purchaseRounds.col.grossWeight": "毛重（kg）",

  "purchaseRounds.order.parentTitle": "采购计划（Master control）",
  "masterStep.title": "此步骤属于各交货订单",
  "masterStep.text":
    "#{n} 是 Master control：仅汇总各交货和样品订单，其数量仅供管理参考。请在下方打开需要经过此步骤的订单。",
  "masterStep.inspections.title": "此步骤属于各次验货",
  "masterStep.inspections.text":
    "订单 #{n} 已分批验货：从生产到收货，由每次验货分别推进。请打开对应验货。",
  "masterStep.order.title": "此步骤属于订单",
  "masterStep.order.text":
    "订单 #{n} 的验货从生产和订舱开始。之前的步骤属于订单。",
  "masterStep.kind.order": "订单",
  "masterStep.held": "等待中",
  "masterStep.kind": "类型",
  "masterStep.situation": "当前节点",
  "orderKind.master": "Master control",
  "orderKind.delivery": "交货 {n}",
  "orderKind.sample": "样品 {n}",
  "orderKind.sampleUrgent": "紧急样品 {n}",
  "purchaseRounds.order.samplesTitle": "样品订单",
  "purchaseRounds.order.urgent": "生成紧急样品",
  "purchaseRounds.order.urgentHint":
    "再生成 5 个样品订单，数量和分配与其他样品相同（共 10 个），ETD 为今天 + {days} 天（设置 → 订单和生产）。",
  "purchaseRounds.order.split": "拆分为 5 个样品订单",
  "purchaseRounds.order.splitHint":
    "按旧规则创建的样品订单：它变为样品 1，每个款式 3 件（Sankhya 单据同步），并生成样品 2 至 5，作为本订单的子订单发送至 Sankhya。",
  "orders.error.sample_split_not_applicable": "此订单没有可拆分的旧样品订单。",
  "orders.error.urgent_samples_not_applicable":
    "只有来自 Book 且已有样品订单的 Master control 才能生成紧急样品。",
  "orders.error.urgent_samples_already": "本订单的紧急样品已经生成。",
  "purchaseRounds.order.parentHint":
    "Master control：保存总数、谈判、设计稿和证书，不进入合同和生产。每一批在约定日期生成子订单，沿用本订单的设计稿和证书，并有自己的合同。",
  "purchaseRounds.order.waiting": "{date} 开始",
  "purchaseRounds.order.waitingPrep": "日期已到：本订单准备完成后生成",
  "purchaseRounds.order.child": "订单 #{n}",
  "purchaseRounds.order.childHeld": "等待至 {date}",
  "purchaseRounds.order.childHeldPrep": "等待准备完成",
  "purchaseRounds.order.sameProducts":
    "每批交货都是相同的 {n} 个产品；产品和颜色见“产品”标签页。",
  "purchaseRounds.col.products": "产品",
  "purchaseRounds.order.childOf":
    "Master control 第 {n} 批交货（共 {rounds} 批）",
  "purchaseRounds.order.parentLink": "打开 Master control #{n}",
  "purchaseRounds.order.sampleOf": "Master control 的{kind}",
  "purchaseRounds.order.sampleNone": "无样品订单。",
  "purchaseRounds.order.sampleAdopt": "生成样品订单",
  "purchaseRounds.order.sampleAdoptHint":
    "2026/12/17 之前创建的订单：现在生成本订单的样品子订单（每个产品每个款式 5 × 3 件，按谈定价格）并发送至 Sankhya；旧的样品订单项不再等待。",
  "purchaseRounds.order.sampleNotInErp":
    "尚未进入 Sankhya：请在 Pre-order 订单页面使用“再次发送至 Sankhya”。",
  "orders.error.sample_adopt_not_applicable":
    "此订单无需此操作：样品订单已单独存在，或订单并非由订单创建页面生成。",
  "orders.error.sample_adopt_decided": "此订单的样品订单已按旧方式决定。",
  "orders.error.sample_adopt_no_items": "订单没有可用于样品的产品。",
  "purchaseRounds.order.spawn": "生成今天的批次",
  "purchaseRounds.order.spawnPending": "生成中…",
  "purchaseRounds.order.spawned": "{n} 批已生成订单。",
  "purchaseRounds.order.none": "今天没有要生成的批次。",

  "purchaseRounds.notify.child.subject": "采购订单 #{n}：第 {round} 批",
  "purchaseRounds.notify.child.body":
    "订单 #{parent} 的第 {round} 批已生成订单 #{n}，沿用 Master control 的谈判、设计稿和证书。待签本批合同。",
  "purchaseRounds.notify.sample.subject": "采购订单 #{n}：样品订单",
  "purchaseRounds.notify.sample.body":
    "订单 #{parent} 的样品订单（订单 #{n}）已开始，沿用 Master control 的设计稿和证书。待双方签署样品合同。",

  "purchaseOrder.error.purchase_order_schedule_mixed":
    "有采购计划的产品只有在批次日期相同（首批日期、间隔和批数）时才能放在同一订单。请分开生成订单。",
  "purchaseOrder.error.purchase_order_schedule_qty":
    "采购计划无效：每一批都需要件数。",
  "orders.error.rounds_not_parent": "此订单没有采购计划。",
  "purchaseRounds.res.title": "排程结果",
  "purchaseRounds.res.carton": "外箱与容量",
  "purchaseRounds.res.perRound": "每次排程",
  "purchaseRounds.res.total": "排程合计",
  "purchaseRounds.res.piecesPerCarton": "每箱件数",
  "purchaseRounds.res.inner": "内盒",
  "purchaseRounds.res.cbmPerCarton": "每箱体积",
  "purchaseRounds.res.netWeight": "净重",
  "purchaseRounds.res.netWeight.carton": "每外箱净重",
  "purchaseRounds.res.netWeight.piece": "每件净重",
  "purchaseRounds.res.netWeight.total": "总净重",
  "purchaseRounds.res.grossWeight": "毛重",
  "purchaseRounds.res.grossWeight.carton": "每外箱毛重",
  "purchaseRounds.res.grossWeight.piece": "每件毛重",
  "purchaseRounds.res.grossWeight.total": "总毛重",
  "purchaseRounds.res.capacity": "{container} 容量",
  "purchaseRounds.res.capacityValue": "{cartons} 箱 · {pieces} 件",
  "purchaseRounds.res.cartons": "箱数",
  "purchaseRounds.res.pieces": "件数",
  "purchaseRounds.res.volume": "体积",
  "purchaseRounds.res.volumeValue": "{cbm} m³",
  "purchaseRounds.res.occupancy": "{container} 占用",
  "purchaseRounds.res.rounds": "排程数",
  "purchaseRounds.res.equivalent": "等效占用",
  "purchaseRounds.res.equivalentValue": "1 × {container} 的 {pct}%",
  "purchaseRounds.res.range": "{min} 至 {max}",
};
