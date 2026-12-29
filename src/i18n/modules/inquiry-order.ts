/**
 * Dicionário do módulo "inquiry-order" (dono, 29/11/2026;
 * docs/INQUIRY_ORDER.md): o quadro "Pedido da consulta" na Consulta e a
 * página de conferência que cria o pedido de compra e o inclui no Sankhya.
 * Mesmas chaves em pt, en e zh.
 */
export const pt = {
  "inquiryOrder.settings.tradeChina":
    "Trading do pedido com o despachante da regra (código)",
  "inquiryOrder.settings.tradeChinaHint":
    "Com o despachante dos termos, o importador é esta trading (código de parceiro no Sankhya, vai em AD_TRADECHINA); com o padrão, a WELLMIX - SC.",
  "inquiryOrder.form.plusChargeLabel": "Plus charge",
  "inquiryOrder.terms.importerTrading": "{name} (trading, pelo despachante)",
  "inquiryOrder.terms.importerBranch":
    "Filial: {emp} - WELLMIX - SC · Empresa de negociação: {negoc}",
  "inquiryOrder.form.hintFixed":
    "O que o pedido de importação leva ao Sankhya além dos itens. Nada aqui se digita: tudo vem da Pre-order, das Configurações e do cadastro do fornecedor no Sankhya. O rascunho guarda os itens marcados e as quantidades.",
  "inquiryOrder.form.deliveriesFixed":
    "Prazo de entrega: a data da programação da Pre-order ou, sem ela, o dia da Pre-order mais o prazo das Configurações. O ETA nasce igual a ele, o ETD é o previsto pelo trânsito e a chegada na Wellmix é 10 dias depois. O ETD e o ETA são refeitos quando o sinal é pago.",
  "inquiryOrder.form.commissionPending":
    "EXW: sem valor no cadastro do fornecedor; o Sankhya preenche com o que tiver",
  "inquiryOrder.form.plusCharge": "plus charge {value}",
  "inquiryOrder.form.commissionNotExw": "— (só no EXW)",
  "inquiryOrder.buyer.not_buyer":
    "Só o Analista ou o Assistente de compras cria o pedido, e é o comprador dele. Seu login não tem nenhuma dessas funções (Equipe → Funções e acessos).",
  "inquiryOrder.error.inquiry_order_buyer_not_buyer":
    "O pedido não foi criado: só o Analista ou o Assistente de compras cria o pedido.",
  "inquiryOrder.fixed.payment": "Condição de pagamento",
  "inquiryOrder.fixed.paymentFrom":
    "Condição preferencial do cadastro do fornecedor no Sankhya.",
  "inquiryOrder.fixed.paymentMissing":
    "Fornecedor sem condição de pagamento preferencial no Sankhya: cadastre a condição no fornecedor (código {code}) e volte. O pedido não é criado sem ela.",
  "inquiryOrder.fixed.port": "Porto de embarque",
  "inquiryOrder.fixed.portFrom":
    "Porto que o fornecedor respondeu na Pre-order.",
  "inquiryOrder.fixed.portLast":
    "A Pre-order não tem porto respondido: porto do último pedido deste fornecedor no Sankhya.",
  "inquiryOrder.fixed.portNone":
    "Sem porto: a Pre-order não tem porto respondido nem há pedido anterior do fornecedor.",
  "inquiryOrder.fixed.broker": "Despachante",
  "inquiryOrder.fixed.brokerMatch":
    'Regra das Configurações: "{product}" tem "{term}" no nome.',
  "inquiryOrder.fixed.brokerDefault":
    "Regra das Configurações: nenhum produto com os termos da regra, vai o despachante padrão.",
  "inquiryOrder.error.inquiry_order_supplier_payment":
    "O pedido não foi criado: o fornecedor não tem condição de pagamento preferencial no Sankhya. Cadastre a condição no fornecedor e tente de novo.",
  "inquiryOrder.settings.title": "Despachante do pedido de importação",
  "inquiryOrder.settings.terms": "Termos no nome do produto",
  "inquiryOrder.settings.termsHint":
    "Um por linha. Basta um produto do pedido com um destes termos no nome (sem acento nem maiúsculas) para o pedido ir com o despachante da regra.",
  "inquiryOrder.settings.matchCode": "Despachante com os termos (código)",
  "inquiryOrder.settings.defaultCode": "Despachante padrão (código)",
  "inquiryOrder.settings.codeHint": "Código do parceiro no Sankhya (CODPARC).",
  "settings.error.broker_code_invalid":
    "Código do despachante inválido: use só números (o código do parceiro no Sankhya).",
  "inquiryOrder.title": "Confirmar o pedido da Pre-order nº {n}",
  "inquiryOrder.open": "Criar pedido",
  "inquiryOrder.review": "Ver os pedidos desta Pre-order ({n})",
  "inquiryOrder.pending": "Enviando…",
  "inquiryOrder.submit": "Criar pedido no Sankhya",
  "inquiryOrder.submitPortal": "Criar pedido",
  "inquiryOrder.submitHint":
    "Cria o pedido de compra no portal com os itens marcados e inclui o pedido no Sankhya (com programação, o Master control e um pedido filho por entrega, todos agora). O pedido segue no bloco Pedido.",
  "inquiryOrder.submitHintOff":
    "A execução no Sankhya está desligada: o pedido é criado só no portal e pode ser enviado ao Sankhya depois, nesta mesma página.",
  "inquiryOrder.summary.title": "Pedido da Pre-order",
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
    "Nenhum item aprovado: esta Pre-order não vira pedido.",
  "inquiryOrder.terms.title": "Fornecedor e condições",
  "inquiryOrder.terms.supplier": "Fornecedor",
  "inquiryOrder.terms.supplierCode": "Código no Sankhya (CODPARC)",
  "inquiryOrder.terms.buyer": "Importador",
  "inquiryOrder.terms.origin": "Origem",
  "inquiryOrder.terms.currency": "Moeda",
  "inquiryOrder.terms.incoterm": "Incoterm",
  "inquiryOrder.terms.top": "TOP do pedido de compra",
  "inquiryOrder.terms.sankhya": "Envio ao Sankhya",
  "inquiryOrder.terms.sankhyaOn": "Ligado: o pedido é incluído no Sankhya",
  "inquiryOrder.terms.sankhyaOff":
    "Execução no Sankhya desligada (Integração Sankhya → Processos)",
  "inquiryOrder.terms.sankhyaNone": "Sankhya sem credencial neste ambiente",
  "inquiryOrder.terms.currencyNote":
    "A moeda da Pre-order é diferente da moeda das Configurações do Sankhya ({currency}): o código da moeda do pedido sai da tabela de moedas do Sankhya.",
  "inquiryOrder.orders.title": "Pedidos desta Pre-order",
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
    "Confira o que foi combinado na Pre-order e faça os últimos ajustes de quantidade. Desmarque o item que deve ficar para outro pedido. Caixas, cubagem e valor acompanham a quantidade.",
  "inquiryOrder.lines.none": "Nenhum item pronto para o pedido ainda.",
  "inquiryOrder.lines.totals": "Total",
  "inquiryOrder.lines.picked": "{n} itens marcados",
  "inquiryOrder.lines.delivery": "Entrega {n}",
  "inquiryOrder.lines.roundsLocked":
    "Com variações de cor, as peças de cada entrega se ajustam na Pre-order.",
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
    'O envio ao Sankhya falhou: veja o motivo em "Pedidos desta Pre-order" e envie de novo.',
  "inquiryOrder.notice.sankhyaOff":
    "A execução no Sankhya está desligada: o pedido ficou só no portal.",
  "inquiryOrder.notice.openOrder": "Abrir o pedido",
  "inquiryOrder.error.inquiry_order_undecided":
    "Ainda há item sem decisão nesta Pre-order: aprove ou recuse cada um antes de criar o pedido.",
  "inquiryOrder.error.container_occupancy":
    "O pedido não foi criado: cada container de cada entrega precisa ter no mínimo 98% de ocupação. Ajuste as quantidades ou acrescente itens à Pre-order.",
  "inquiryOrder.gate.blockedText":
    "O pedido não foi criado: cada container de cada entrega precisa ter no mínimo {min}% de ocupação (o ideal é 100%). Ajuste as quantidades ou acrescente itens do mesmo Supplier e família à Pre-order:",
  "inquiryOrder.gate.partialText":
    "Todos os containers têm o mínimo de {min}%, mas estes ainda têm espaço. O ideal é 100%; dá para acrescentar itens aqui:",
  "inquiryOrder.gate.shortText":
    "Há containers abaixo de {min}%. É reposição: o pedido pode ser feito assim. Confirma?",
  "inquiryOrder.gate.shortSend": "Confirmar e criar",
  "inquiryOrder.form.perContainer": "por container",
  "inquiryOrder.gate.sendAnyway": "Criar assim mesmo",
  "inquiryOrder.error.inquiry_order_mixed_origin":
    "Book e fora de book não se misturam num pedido: um item é de book só na primeira compra do produto. Crie um pedido para os itens de book e outro para os demais.",
  "inquiryOrder.error.inquiry_order_not_ready":
    "Há item aprovado sem cadastro ou sem a amostra aprovada: o pedido só sai com todos prontos.",
  "inquiryOrder.error.inquiry_order_supplier_code":
    "O fornecedor não tem o código do Sankhya (CODPARC): sem ele o pedido não vai ao Sankhya. Confira o cadastro do fornecedor.",
  "inquiryOrder.orders.round": "Programação {n} do Master control #{parent}",
  "inquiryOrder.orders.child": "{kind} do Master control #{parent}",
  "inquiryOrder.orders.track": "track {track}",
  "inquiryOrder.form.title": "Dados do pedido",
  "inquiryOrder.form.hint":
    "O que o pedido de importação leva ao Sankhya além dos itens. Dá para salvar o rascunho e voltar depois.",
  "inquiryOrder.form.hintLast":
    'O que o pedido de importação leva ao Sankhya além dos itens. Condição de pagamento, porto e despachante são fixos e estão no quadro "Fornecedor e condições". Dá para salvar o rascunho e voltar depois.',
  "inquiryOrder.form.draftSaved": "Rascunho salvo em {at}.",
  "inquiryOrder.form.draftNotice":
    "Rascunho do pedido salvo. Ele fica na Pre-order até o pedido ser criado.",
  "inquiryOrder.form.saveDraft": "Salvar rascunho",
  "inquiryOrder.form.buyerCode": "Analista de compras",
  "inquiryOrder.form.buyerCodeHint":
    "Quem abriu a tela, pelo código de vendedor da ficha da pessoa (CODVEND). Sem o código, escolha na lista.",
  "inquiryOrder.form.paymentCode": "Tipo de negociação",
  "inquiryOrder.form.paymentCodeHint":
    "A condição mais usada nos pedidos deste fornecedor no Sankhya (CODTIPVENDA).",
  "inquiryOrder.form.brokerCode": "Despachante",
  "inquiryOrder.form.brokerCodeHint": "Código do despachante no Sankhya.",
  "inquiryOrder.form.portCode": "Porto de embarque",
  "inquiryOrder.form.portCodeHint": "Código do porto no Sankhya.",
  "inquiryOrder.form.incoterm": "Incoterm",
  "inquiryOrder.form.currency": "Moeda do pedido",
  "inquiryOrder.form.currencyHint": "A moeda em que o pedido entra no Sankhya.",
  "inquiryOrder.form.fxRate": "Taxa da moeda do pedido (R$)",
  "inquiryOrder.form.fxRateHint":
    "Quantos reais vale uma unidade da moeda do pedido. Vem do câmbio do dia do portal.",
  "inquiryOrder.form.originRate": "Taxa da moeda de origem ({currency})",
  "inquiryOrder.form.originRateHint":
    "Quanto vale uma unidade da moeda do preço negociado na moeda do pedido; 1 se for a mesma.",
  "inquiryOrder.form.replenishment": "Origem de Compra",
  "inquiryOrder.form.replenishmentSankhya": "Reposição no Sankhya: {value}",
  "inquiryOrder.form.note": "Observação do pedido",
  "inquiryOrder.form.deliveries": "Datas das entregas",
  "inquiryOrder.form.deliveriesHintMany":
    "Cada entrega é um pedido filho do Master control no Sankhya, com as datas dela. O Master control leva as datas da primeira.",
  "inquiryOrder.form.deliveriesHintOne": "Entrega única: as datas do pedido.",
  "inquiryOrder.form.delivery": "Entrega",
  "inquiryOrder.form.single": "Única",
  "inquiryOrder.form.samples": "Pedido de amostras",
  "inquiryOrder.form.samplesBook":
    "o pedido vem de book: nascem junto 5 pedidos filhos do tipo Amostra, cada um com 3 peças de cada variação, no preço negociado.",
  "inquiryOrder.form.samplesNone":
    "o pedido não vem de book, então não nasce pedido de amostra.",
  "inquiryOrder.form.samplesHint":
    "Ligado, nasce junto mais um pedido filho com as amostras (5 × 3 peças por variação de cada produto, no preço negociado), que vai ao Sankhya como amostra (tipo de importação A) e tem o seu contrato com as duas assinaturas.",
  "inquiryOrder.form.etd": "Embarque (ETD)",
  "inquiryOrder.form.eta": "Chegada (ETA)",
  "inquiryOrder.form.wellmixAt": "Previsão na Wellmix",
  "inquiryOrder.orders.roundPending": "ainda não incluída no Sankhya",
  "inquiryOrder.redirect.cancelled":
    "Pre-order original {nunota}: cancelada no Sankhya",
  "inquiryOrder.redirect.waiting":
    "Pre-order original {nunota}: segue aberta no Sankhya até os outros {n} produto(s) dela irem para um pedido",
  "inquiryOrder.redirect.ready":
    "Pre-order original {nunota}: falta cancelar no Sankhya",
  "inquiryOrder.redirect.error":
    "Pre-order original {nunota} não cancelada no Sankhya: {detail}",
  "inquiryOrder.error.inquiry_order_terms":
    "Faltam dados do pedido para o Sankhya: comprador, tipo de negociação, incoterm (EXW, FOB ou FCA), as taxas e as datas de cada entrega (chegada depois do embarque, previsão depois da chegada).",
  "inquiryOrder.list.create": "Criar pedido",
  "inquiryOrder.auto.failed.subject":
    "Pre-order nº {n}: o portal não criou o pedido sozinho",
  "inquiryOrder.auto.failed.body": "{reason} Confira e crie o pedido.",
  "inquiryOrder.error.inquiry_order_interrupted":
    "A criação automática do pedido foi interrompida.",
  "inquiryOrder.task.title": "Criar o pedido da Pre-order nº {n}",
  "inquiryOrder.task.detail":
    "{supplier}: {items} itens prontos, cadastrados e com a amostra aprovada",
  "inquiryOrder.list.withWho": "Com quem está: criar o pedido",
  "tasks.group.inquiry_order": "Criar pedido da Pre-order",
  "tasks.group.supplier_request": "Decidir a resposta do fornecedor",
  "inquiryOrder.list.draft": "Abrir rascunho do pedido",
  "inquiryOrder.list.orders": "Ver os pedidos",
  "inquiryOrder.orders.waiting":
    "em espera até a Preparação do Master control e o dia de começar a entrega",
  "inquiryOrder.form.importType": "Tipo de importação",
  "inquiryOrder.form.importTypeHint":
    "Vai ao Sankhya no Master control e nos filhos; o pedido de amostras vai como Amostra.",
  "inquiryOrder.form.importType.N": "Normal",
  "inquiryOrder.form.importType.E": "Encomenda",
  "inquiryOrder.form.importType.C": "Conta e ordem",
  "inquiryOrder.form.importType.T": "Trading encomenda",
  "inquiryOrder.form.commissionPct": "Comissão (%)",
  "inquiryOrder.form.commissionValue": "Valor da comissão",
  "inquiryOrder.form.commissionHint":
    "Fixada no Sankhya: em branco, o portal não envia. Preencha só para alterar.",
};

export const en: Record<keyof typeof pt, string> = {
  "inquiryOrder.settings.tradeChina":
    "Order trading with the rule's broker (code)",
  "inquiryOrder.settings.tradeChinaHint":
    "With the broker of the terms, the importer is this trading company (partner code in Sankhya, sent in AD_TRADECHINA); with the default, WELLMIX - SC.",
  "inquiryOrder.form.plusChargeLabel": "Plus charge",
  "inquiryOrder.terms.importerTrading": "{name} (trading, by the broker)",
  "inquiryOrder.terms.importerBranch":
    "Branch: {emp} - WELLMIX - SC · Negotiating company: {negoc}",
  "inquiryOrder.form.hintFixed":
    "What the import order carries to Sankhya besides the items. Nothing here is typed: everything comes from the Pre-order, the Settings and the supplier's record in Sankhya. The draft keeps the checked items and the quantities.",
  "inquiryOrder.form.deliveriesFixed":
    "Delivery deadline: the Pre-order schedule date or, without one, the Pre-order day plus the deadline in Settings. The ETA starts equal to it, the ETD is estimated from the transit time and arrival at Wellmix is 10 days later. ETD and ETA are recalculated when the down payment is made.",
  "inquiryOrder.form.commissionPending":
    "EXW: no value on the supplier's record; Sankhya fills in whatever it has",
  "inquiryOrder.form.plusCharge": "plus charge {value}",
  "inquiryOrder.form.commissionNotExw": "— (EXW only)",
  "inquiryOrder.buyer.not_buyer":
    "Only the Purchasing analyst or assistant creates the order, and is its buyer. Your login has neither function (Team → Functions and access).",
  "inquiryOrder.error.inquiry_order_buyer_not_buyer":
    "The order was not created: only the Purchasing analyst or assistant creates the order.",
  "inquiryOrder.fixed.payment": "Payment condition",
  "inquiryOrder.fixed.paymentFrom":
    "Preferred condition from the supplier's record in Sankhya.",
  "inquiryOrder.fixed.paymentMissing":
    "This supplier has no preferred payment condition in Sankhya: set it on the supplier (code {code}) and come back. The order is not created without it.",
  "inquiryOrder.fixed.port": "Port of loading",
  "inquiryOrder.fixed.portFrom": "Port the supplier answered in the Pre-order.",
  "inquiryOrder.fixed.portLast":
    "The Pre-order has no answered port: port of this supplier's last order in Sankhya.",
  "inquiryOrder.fixed.portNone":
    "No port: the Pre-order has no answered port and the supplier has no previous order.",
  "inquiryOrder.fixed.broker": "Customs broker",
  "inquiryOrder.fixed.brokerMatch":
    'Settings rule: "{product}" has "{term}" in its name.',
  "inquiryOrder.fixed.brokerDefault":
    "Settings rule: no product with the rule's terms, so the default broker goes.",
  "inquiryOrder.error.inquiry_order_supplier_payment":
    "The order was not created: the supplier has no preferred payment condition in Sankhya. Set it on the supplier and try again.",
  "inquiryOrder.settings.title": "Import order customs broker",
  "inquiryOrder.settings.terms": "Terms in the product name",
  "inquiryOrder.settings.termsHint":
    "One per line. One product in the order with one of these terms in its name (ignoring accents and case) is enough for the order to go with the rule's broker.",
  "inquiryOrder.settings.matchCode": "Broker with the terms (code)",
  "inquiryOrder.settings.defaultCode": "Default broker (code)",
  "inquiryOrder.settings.codeHint": "Partner code in Sankhya (CODPARC).",
  "settings.error.broker_code_invalid":
    "Invalid broker code: use numbers only (the partner code in Sankhya).",
  "inquiryOrder.title": "Confirm the order of Pre-order no. {n}",
  "inquiryOrder.open": "Create order",
  "inquiryOrder.review": "See this Pre-order's orders ({n})",
  "inquiryOrder.pending": "Sending…",
  "inquiryOrder.submit": "Create order in Sankhya",
  "inquiryOrder.submitPortal": "Create order",
  "inquiryOrder.submitHint":
    "Creates the purchase order in the portal with the checked items and adds the order to Sankhya. The order continues in the Order block.",
  "inquiryOrder.submitHintOff":
    "Sankhya execution is off: the order is created in the portal only and can be sent to Sankhya later, on this same page.",
  "inquiryOrder.summary.title": "Order from the Pre-order",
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
    "No approved item: this Pre-order does not become an order.",
  "inquiryOrder.terms.title": "Supplier and terms",
  "inquiryOrder.terms.supplier": "Supplier",
  "inquiryOrder.terms.supplierCode": "Sankhya code (CODPARC)",
  "inquiryOrder.terms.buyer": "Importer",
  "inquiryOrder.terms.origin": "Origin",
  "inquiryOrder.terms.currency": "Currency",
  "inquiryOrder.terms.incoterm": "Incoterm",
  "inquiryOrder.terms.top": "Purchase order TOP",
  "inquiryOrder.terms.sankhya": "Sending to Sankhya",
  "inquiryOrder.terms.sankhyaOn": "On: the order is added to Sankhya",
  "inquiryOrder.terms.sankhyaOff":
    "Sankhya execution is off (Sankhya integration → Processes)",
  "inquiryOrder.terms.sankhyaNone":
    "No Sankhya credentials in this environment",
  "inquiryOrder.terms.currencyNote":
    "The Pre-order currency differs from the Sankhya settings currency ({currency}): the order's currency code comes from Sankhya's currency table.",
  "inquiryOrder.orders.title": "Orders of this Pre-order",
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
    "Check what was agreed in the Pre-order and make the last quantity adjustments. Uncheck an item that should go in another order. Cartons, volume and value follow the quantity.",
  "inquiryOrder.lines.none": "No item is ready for the order yet.",
  "inquiryOrder.lines.totals": "Total",
  "inquiryOrder.lines.picked": "{n} items checked",
  "inquiryOrder.lines.delivery": "Delivery {n}",
  "inquiryOrder.lines.roundsLocked":
    "With color variations, the pieces of each delivery are adjusted in the Pre-order.",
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
    'Sending to Sankhya failed: see the reason under "Orders of this Pre-order" and send again.',
  "inquiryOrder.notice.sankhyaOff":
    "Sankhya execution is off: the order exists in the portal only.",
  "inquiryOrder.notice.openOrder": "Open the order",
  "inquiryOrder.error.inquiry_order_undecided":
    "There are still undecided items in this Pre-order: approve or decline each one before creating the order.",
  "inquiryOrder.error.container_occupancy":
    "The order was not created: each container in each delivery must be at least 98% full. Adjust the quantities or add items to the Pre-order.",
  "inquiryOrder.gate.blockedText":
    "The order was not created: each container in each delivery must be at least {min}% full (ideally 100%). Adjust the quantities or add items of the same Supplier and family to the Pre-order:",
  "inquiryOrder.gate.partialText":
    "All containers reach the {min}% minimum, but these still have room. Ideally 100%; you can add items here:",
  "inquiryOrder.gate.shortText":
    "Some containers are below {min}%. This is a replenishment: the order can go on as is. Confirm?",
  "inquiryOrder.gate.shortSend": "Confirm and create",
  "inquiryOrder.form.perContainer": "per container",
  "inquiryOrder.gate.sendAnyway": "Create anyway",
  "inquiryOrder.error.inquiry_order_mixed_origin":
    "Book and non-book items cannot be mixed in one order: an item is from a book only on the product's first purchase. Create one order for the book items and another for the rest.",
  "inquiryOrder.error.inquiry_order_not_ready":
    "An approved item is not registered or its sample is not approved: the order needs all of them ready.",
  "inquiryOrder.error.inquiry_order_supplier_code":
    "The supplier has no Sankhya code (CODPARC): without it the order cannot go to Sankhya. Check the supplier's record.",
  "inquiryOrder.orders.round": "Delivery {n} of Master control #{parent}",
  "inquiryOrder.orders.child": "{kind} of Master control #{parent}",
  "inquiryOrder.orders.track": "track {track}",
  "inquiryOrder.form.title": "Order data",
  "inquiryOrder.form.hint":
    "What the import order carries to Sankhya besides the items. You can save the draft and come back later.",
  "inquiryOrder.form.hintLast":
    'What the import order carries to Sankhya besides the items. Payment condition, port and broker are fixed and shown in the "Supplier and terms" box. You can save the draft and come back later.',
  "inquiryOrder.form.draftSaved": "Draft saved on {at}.",
  "inquiryOrder.form.draftNotice":
    "Order draft saved. It stays in the Pre-order until the order is created.",
  "inquiryOrder.form.saveDraft": "Save draft",
  "inquiryOrder.form.buyerCode": "Purchasing analyst",
  "inquiryOrder.form.buyerCodeHint":
    "Whoever opened the screen, by the seller code on their profile (CODVEND). Without it, pick from the list.",
  "inquiryOrder.form.paymentCode": "Negotiation type",
  "inquiryOrder.form.paymentCodeHint":
    "The condition most used in this supplier's orders in Sankhya (CODTIPVENDA).",
  "inquiryOrder.form.brokerCode": "Customs broker",
  "inquiryOrder.form.brokerCodeHint": "Broker code in Sankhya.",
  "inquiryOrder.form.portCode": "Port of loading",
  "inquiryOrder.form.portCodeHint": "Port code in Sankhya.",
  "inquiryOrder.form.incoterm": "Incoterm",
  "inquiryOrder.form.currency": "Order currency",
  "inquiryOrder.form.currencyHint": "The currency of the order in Sankhya.",
  "inquiryOrder.form.fxRate": "Order currency rate (R$)",
  "inquiryOrder.form.fxRateHint":
    "How many reais one unit of the order currency is worth. Comes from the portal's rate of the day.",
  "inquiryOrder.form.originRate": "Origin currency rate ({currency})",
  "inquiryOrder.form.originRateHint":
    "How much one unit of the negotiated price's currency is worth in the order currency; 1 if it is the same.",
  "inquiryOrder.form.replenishment": "Purchase origin",
  "inquiryOrder.form.replenishmentSankhya": "Replenishment in Sankhya: {value}",
  "inquiryOrder.form.note": "Order note",
  "inquiryOrder.form.deliveries": "Delivery dates",
  "inquiryOrder.form.deliveriesHintMany":
    "Each delivery is a child order of the Master control in Sankhya, with its own dates. The Master control carries the dates of the first one.",
  "inquiryOrder.form.deliveriesHintOne":
    "Single delivery: the dates of the order.",
  "inquiryOrder.form.delivery": "Delivery",
  "inquiryOrder.form.single": "Single",
  "inquiryOrder.form.samples": "Sample order",
  "inquiryOrder.form.samplesBook":
    "the order comes from a book: 5 child orders of type Sample are created with it, each with 3 pieces of each variation, at the negotiated price.",
  "inquiryOrder.form.samplesNone":
    "the order does not come from a book, so no sample order is created.",
  "inquiryOrder.form.samplesHint":
    "On: one more child order is created with the samples (5 × 3 pieces per variation of each product, at the negotiated price); it goes to Sankhya as a sample (import type A) and has its own contract with both signatures.",
  "inquiryOrder.form.etd": "Shipment (ETD)",
  "inquiryOrder.form.eta": "Arrival (ETA)",
  "inquiryOrder.form.wellmixAt": "Expected at Wellmix",
  "inquiryOrder.orders.roundPending": "not in Sankhya yet",
  "inquiryOrder.redirect.cancelled":
    "Original Pre-order {nunota}: cancelled in Sankhya",
  "inquiryOrder.redirect.waiting":
    "Original Pre-order {nunota}: stays open in Sankhya until its other {n} product(s) go into an order",
  "inquiryOrder.redirect.ready":
    "Original Pre-order {nunota}: still to be cancelled in Sankhya",
  "inquiryOrder.redirect.error":
    "Original Pre-order {nunota} not cancelled in Sankhya: {detail}",
  "inquiryOrder.error.inquiry_order_terms":
    "Order data for Sankhya is missing: buyer, negotiation type, broker, port, incoterm, the rates and the dates of each delivery (arrival after shipment, expected date after arrival).",
  "inquiryOrder.list.create": "Create order",
  "inquiryOrder.auto.failed.subject":
    "Pre-order no. {n}: the portal could not create the order by itself",
  "inquiryOrder.auto.failed.body": "{reason} Check it and create the order.",
  "inquiryOrder.error.inquiry_order_interrupted":
    "The automatic creation of the order was interrupted.",
  "inquiryOrder.task.title": "Create the order for Pre-order no. {n}",
  "inquiryOrder.task.detail":
    "{supplier}: {items} items ready, registered and with the sample approved",
  "inquiryOrder.list.withWho": "Who has it: create the order",
  "tasks.group.inquiry_order": "Create order from Pre-order",
  "tasks.group.supplier_request": "Decide on the supplier's answer",
  "inquiryOrder.list.draft": "Open the order draft",
  "inquiryOrder.list.orders": "See the orders",
  "inquiryOrder.orders.waiting":
    "waiting for the Master control's Preparation and the delivery's start date",
  "inquiryOrder.form.importType": "Import type",
  "inquiryOrder.form.importTypeHint":
    "Sent to Sankhya on the parent and child orders; the sample order goes as Sample.",
  "inquiryOrder.form.importType.N": "Normal",
  "inquiryOrder.form.importType.E": "Customer order",
  "inquiryOrder.form.importType.C": "On account and order",
  "inquiryOrder.form.importType.T": "Trading order",
  "inquiryOrder.form.commissionPct": "Commission (%)",
  "inquiryOrder.form.commissionValue": "Commission amount",
  "inquiryOrder.form.commissionHint":
    "Set in Sankhya: left blank, the portal does not send it. Fill in only to change it.",
};

export const zh: Record<keyof typeof pt, string> = {
  "inquiryOrder.settings.tradeChina": "规则报关行对应的订单贸易商（代码）",
  "inquiryOrder.settings.tradeChinaHint":
    "使用规则中的报关行时，进口商为此贸易商（Sankhya 合作伙伴代码，写入 AD_TRADECHINA）；使用默认报关行时为 WELLMIX - SC。",
  "inquiryOrder.form.plusChargeLabel": "附加费",
  "inquiryOrder.terms.importerTrading": "{name}（贸易商，按报关行）",
  "inquiryOrder.terms.importerBranch":
    "分公司：{emp} - WELLMIX - SC · 谈判公司：{negoc}",
  "inquiryOrder.form.hintFixed":
    "进口订单除产品外发送到 Sankhya 的内容。此处无需填写：全部来自 Pre-order、设置和 Sankhya 中的供应商档案。草稿保存所选产品和数量。",
  "inquiryOrder.form.deliveriesFixed":
    "交货期限：Pre-order 的排程日期；无排程时为 Pre-order 当天加设置中的期限。ETA 初始与其相同，ETD 按运输时间预估，10 天后到达 Wellmix。付定金后重新计算 ETD 和 ETA。",
  "inquiryOrder.form.commissionPending":
    "EXW：供应商档案中没有此值；Sankhya 将按档案填写",
  "inquiryOrder.form.plusCharge": "附加费 {value}",
  "inquiryOrder.form.commissionNotExw": "—（仅 EXW）",
  "inquiryOrder.buyer.not_buyer":
    "只有采购分析员或采购助理可以创建订单，并作为订单的采购员。您的账号没有这两个职能（团队 → 职能与权限）。",
  "inquiryOrder.error.inquiry_order_buyer_not_buyer":
    "订单未创建：只有采购分析员或采购助理才能创建订单。",
  "inquiryOrder.fixed.payment": "付款条件",
  "inquiryOrder.fixed.paymentFrom": "Sankhya 中供应商档案的首选条件。",
  "inquiryOrder.fixed.paymentMissing":
    "该供应商在 Sankhya 中没有首选付款条件：请在供应商（代码 {code}）中设置后再回来。没有它无法创建订单。",
  "inquiryOrder.fixed.port": "装运港",
  "inquiryOrder.fixed.portFrom": "供应商在 Pre-order 中回复的港口。",
  "inquiryOrder.fixed.portLast":
    "Pre-order 中没有回复的港口：使用该供应商在 Sankhya 上一张订单的港口。",
  "inquiryOrder.fixed.portNone":
    "无港口：Pre-order 中没有回复的港口，供应商也没有以前的订单。",
  "inquiryOrder.fixed.broker": "报关行",
  "inquiryOrder.fixed.brokerMatch":
    "设置中的规则：“{product}”名称中含有“{term}”。",
  "inquiryOrder.fixed.brokerDefault":
    "设置中的规则：没有产品含有规则中的词，使用默认报关行。",
  "inquiryOrder.error.inquiry_order_supplier_payment":
    "订单未创建：该供应商在 Sankhya 中没有首选付款条件。请在供应商中设置后重试。",
  "inquiryOrder.settings.title": "进口订单报关行",
  "inquiryOrder.settings.terms": "产品名称中的词",
  "inquiryOrder.settings.termsHint":
    "每行一个。订单中只要有一个产品名称含有其中一个词（不区分重音和大小写），整个订单就使用规则中的报关行。",
  "inquiryOrder.settings.matchCode": "含有这些词时的报关行（代码）",
  "inquiryOrder.settings.defaultCode": "默认报关行（代码）",
  "inquiryOrder.settings.codeHint": "Sankhya 中的合作伙伴代码（CODPARC）。",
  "settings.error.broker_code_invalid":
    "报关行代码无效：只能使用数字（Sankhya 中的合作伙伴代码）。",
  "inquiryOrder.title": "确认 Pre-order {n} 号的订单",
  "inquiryOrder.open": "创建订单",
  "inquiryOrder.review": "查看本 Pre-order 的订单（{n}）",
  "inquiryOrder.pending": "发送中…",
  "inquiryOrder.submit": "在 Sankhya 中创建订单",
  "inquiryOrder.submitPortal": "创建订单",
  "inquiryOrder.submitHint":
    "用勾选的产品在门户中创建采购订单，并写入 Sankhya。订单随后进入“订单”环节。",
  "inquiryOrder.submitHintOff":
    "Sankhya 执行已关闭：订单仅在门户中创建，之后可在本页发送到 Sankhya。",
  "inquiryOrder.summary.title": "Pre-order 的订单",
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
  "inquiryOrder.blocked.none": "没有已批准的产品：本 Pre-order 不会生成订单。",
  "inquiryOrder.terms.title": "供应商与条件",
  "inquiryOrder.terms.supplier": "供应商",
  "inquiryOrder.terms.supplierCode": "Sankhya 代码（CODPARC）",
  "inquiryOrder.terms.buyer": "进口商",
  "inquiryOrder.terms.origin": "来源",
  "inquiryOrder.terms.currency": "币种",
  "inquiryOrder.terms.incoterm": "贸易术语",
  "inquiryOrder.terms.top": "采购订单 TOP",
  "inquiryOrder.terms.sankhya": "发送到 Sankhya",
  "inquiryOrder.terms.sankhyaOn": "已开启：订单写入 Sankhya",
  "inquiryOrder.terms.sankhyaOff": "Sankhya 执行已关闭（Sankhya 集成 → 流程）",
  "inquiryOrder.terms.sankhyaNone": "此环境没有 Sankhya 凭据",
  "inquiryOrder.terms.currencyNote":
    "Pre-order 的币种与 Sankhya 设置的币种（{currency}）不同：订单的币种代码取自 Sankhya 的币种表。",
  "inquiryOrder.orders.title": "本 Pre-order 的订单",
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
    "核对 Pre-order 中商定的内容，并做最后的数量调整。应留到其他订单的产品请取消勾选。箱数、体积和金额随数量变化。",
  "inquiryOrder.lines.none": "尚无可进入订单的产品。",
  "inquiryOrder.lines.totals": "合计",
  "inquiryOrder.lines.picked": "已勾选 {n} 个产品",
  "inquiryOrder.lines.delivery": "第 {n} 批",
  "inquiryOrder.lines.roundsLocked":
    "有颜色变体时，每批的数量请在 Pre-order 中调整。",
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
    "发送到 Sankhya 失败：请在“本 Pre-order 的订单”中查看原因并重新发送。",
  "inquiryOrder.notice.sankhyaOff": "Sankhya 执行已关闭：订单仅在门户中。",
  "inquiryOrder.notice.openOrder": "打开订单",
  "inquiryOrder.error.inquiry_order_undecided":
    "本 Pre-order 还有未决定的产品：请先逐一批准或拒绝，再创建订单。",
  "inquiryOrder.error.container_occupancy":
    "订单未创建：每批交货的每个集装箱装载率至少需达到98%。请调整数量或向 Pre-order 中添加产品。",
  "inquiryOrder.gate.blockedText":
    "订单未创建：每批交货的每个集装箱装载率至少需达到{min}%（理想为100%）。请调整数量，或向 Pre-order 中添加同一供应商和品类的产品：",
  "inquiryOrder.gate.partialText":
    "所有集装箱都已达到{min}%的最低装载率，但以下集装箱仍有空间。理想为100%；可以在此添加产品：",
  "inquiryOrder.gate.shortText":
    "有货柜低于 {min}%。这是补货，可照常下单。是否确认？",
  "inquiryOrder.gate.shortSend": "确认并创建",
  "inquiryOrder.form.perContainer": "每柜",
  "inquiryOrder.gate.sendAnyway": "仍然创建",
  "inquiryOrder.error.inquiry_order_mixed_origin":
    "Book 与非 Book 的项目不能混在一个订单中：只有产品的首次采购才算来自 Book。请为 Book 项目和其他项目分别创建订单。",
  "inquiryOrder.error.inquiry_order_not_ready":
    "有已批准的产品尚未建档或样品未批准：全部就绪后才能生成订单。",
  "inquiryOrder.error.inquiry_order_supplier_code":
    "供应商没有 Sankhya 代码（CODPARC）：没有它订单无法发送到 Sankhya。请检查供应商档案。",
  "inquiryOrder.orders.round": "Master control #{parent} 的第 {n} 批",
  "inquiryOrder.orders.child": "Master control #{parent} 的{kind}",
  "inquiryOrder.orders.track": "track {track}",
  "inquiryOrder.form.title": "订单信息",
  "inquiryOrder.form.hint":
    "进口订单除产品外发送到 Sankhya 的内容。可以保存草稿，稍后继续。",
  "inquiryOrder.form.hintLast":
    "进口订单除产品外发送到 Sankhya 的内容。付款条件、港口和报关行是固定的，显示在“供应商与条件”框中。可以保存草稿，稍后继续。",
  "inquiryOrder.form.draftSaved": "草稿保存于 {at}。",
  "inquiryOrder.form.draftNotice":
    "订单草稿已保存，在订单创建前保留在 Pre-order 中。",
  "inquiryOrder.form.saveDraft": "保存草稿",
  "inquiryOrder.form.buyerCode": "采购分析员",
  "inquiryOrder.form.buyerCodeHint":
    "打开此页面的人，按其资料中的销售员代码（CODVEND）。没有代码时请从列表中选择。",
  "inquiryOrder.form.paymentCode": "交易类型",
  "inquiryOrder.form.paymentCodeHint":
    "该供应商在 Sankhya 订单中最常用的条件（CODTIPVENDA）。",
  "inquiryOrder.form.brokerCode": "报关行",
  "inquiryOrder.form.brokerCodeHint": "Sankhya 中的报关行代码。",
  "inquiryOrder.form.portCode": "装运港",
  "inquiryOrder.form.portCodeHint": "Sankhya 中的港口代码。",
  "inquiryOrder.form.incoterm": "贸易术语",
  "inquiryOrder.form.currency": "订单币种",
  "inquiryOrder.form.currencyHint": "订单在 Sankhya 中的币种。",
  "inquiryOrder.form.fxRate": "订单币种汇率（R$）",
  "inquiryOrder.form.fxRateHint":
    "一单位订单币种折合多少雷亚尔。取自门户当日汇率。",
  "inquiryOrder.form.originRate": "原币汇率（{currency}）",
  "inquiryOrder.form.originRateHint":
    "一单位议定价格币种折合多少订单币种；相同则为 1。",
  "inquiryOrder.form.replenishment": "采购来源",
  "inquiryOrder.form.replenishmentSankhya": "Sankhya 中的补货：{value}",
  "inquiryOrder.form.note": "订单备注",
  "inquiryOrder.form.deliveries": "各批日期",
  "inquiryOrder.form.deliveriesHintMany":
    "每一批在 Sankhya 中都是 Master control 下的子订单，使用各自的日期。Master control 使用第一批的日期。",
  "inquiryOrder.form.deliveriesHintOne": "单批交货：订单的日期。",
  "inquiryOrder.form.delivery": "批次",
  "inquiryOrder.form.single": "单批",
  "inquiryOrder.form.samples": "样品订单",
  "inquiryOrder.form.samplesBook":
    "订单来自 Book：同时生成 5 个样品子订单，每个包含每个款式 3 件，按谈定价格。",
  "inquiryOrder.form.samplesNone": "订单不是来自 Book，因此不生成样品订单。",
  "inquiryOrder.form.samplesHint":
    "开启时，同时生成一个样品子订单（每个产品每个款式 5 × 3 件，按谈定价格），以样品（进口类型 A）进入 Sankhya，并有双方签署的合同。",
  "inquiryOrder.form.etd": "装运（ETD）",
  "inquiryOrder.form.eta": "到港（ETA）",
  "inquiryOrder.form.wellmixAt": "预计到达 Wellmix",
  "inquiryOrder.orders.roundPending": "尚未写入 Sankhya",
  "inquiryOrder.redirect.cancelled": "原 Pre-order {nunota}：已在 Sankhya 取消",
  "inquiryOrder.redirect.waiting":
    "原 Pre-order {nunota}：在其余 {n} 个产品进入订单之前，仍在 Sankhya 保持打开",
  "inquiryOrder.redirect.ready": "原 Pre-order {nunota}：尚待在 Sankhya 取消",
  "inquiryOrder.redirect.error":
    "原 Pre-order {nunota} 未能在 Sankhya 取消：{detail}",
  "inquiryOrder.error.inquiry_order_terms":
    "缺少发送到 Sankhya 的订单信息：采购员、交易类型、报关行、港口、贸易术语、汇率以及每批的日期（到港晚于装运，预计到达晚于到港）。",
  "inquiryOrder.list.create": "创建订单",
  "inquiryOrder.auto.failed.subject": "Pre-order {n}：门户未能自动创建订单",
  "inquiryOrder.auto.failed.body": "{reason} 请检查并创建订单。",
  "inquiryOrder.error.inquiry_order_interrupted": "自动创建订单已中断。",
  "inquiryOrder.task.title": "为 Pre-order {n} 创建订单",
  "inquiryOrder.task.detail":
    "{supplier}：{items} 个商品已就绪、已登记且样品已批准",
  "inquiryOrder.list.withWho": "当前负责：创建订单",
  "tasks.group.inquiry_order": "创建 Pre-order 订单",
  "tasks.group.supplier_request": "决定供应商的回复",
  "inquiryOrder.list.draft": "打开订单草稿",
  "inquiryOrder.list.orders": "查看订单",
  "inquiryOrder.orders.waiting": "等待 Master control 的准备完成及该批开始日期",
  "inquiryOrder.form.importType": "进口类型",
  "inquiryOrder.form.importTypeHint":
    "随 Master control 和子订单发送到 Sankhya；样品订单按“样品”发送。",
  "inquiryOrder.form.importType.N": "普通",
  "inquiryOrder.form.importType.E": "客户订货",
  "inquiryOrder.form.importType.C": "代理进口",
  "inquiryOrder.form.importType.T": "贸易订货",
  "inquiryOrder.form.commissionPct": "佣金（%）",
  "inquiryOrder.form.commissionValue": "佣金金额",
  "inquiryOrder.form.commissionHint":
    "已在 Sankhya 中设定：留空则门户不发送。仅在需要更改时填写。",
};
