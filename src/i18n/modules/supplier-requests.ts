/**
 * Seleção de itens e solicitação ao fornecedor (docs/SUPPLIER_REQUESTS.md).
 * Mesmas chaves em pt, en e zh.
 */
export const pt = {
  "supplierRequests.detail.createdNoLogin":
    "Pre-order aberta. O fornecedor ainda não tem acesso ao portal: crie o acesso para ele responder (veja o aviso acima).",
  "supplierRequests.noLogin.selection":
    "Fornecedores sem acesso ao portal: a Pre-order aberta a eles não chega a ninguém até o login ser criado.",
  "supplierRequests.noLogin.request":
    "Fornecedor sem acesso ao portal: ele não vê nem responde esta Pre-order.",
  "supplierRequests.noLogin.requestHint":
    "Crie o acesso no cadastro dele: ele passa a ver e responder esta Pre-order assim que entrar. A resposta é dele; a Wellmix não responde por ele.",
  "nav.supplierRequests": "Pre-orders",

  "supplierRequests.selection.title": "Seleção de itens",
  "supplierRequests.selection.subtitle":
    "Itens dos books, inclusive os rascunhos. Filtre, agrupe itens de vários fornecedores, compare os parecidos e abra a Pre-order do melhor (book fechado).",
  "supplierRequests.selection.search":
    "Buscar em qualquer campo (descrição, código, material, fornecedor, origem…)",
  "supplierRequests.selection.searchPlaceholder":
    "Ex.: copo vidro, garrafa térmica, 350",
  "supplierRequests.selection.filter": "Filtrar",
  "supplierRequests.selection.clear": "Limpar",
  "supplierRequests.selection.count": "{n} itens",
  "supplierRequests.selection.truncated":
    "Mostrando {shown} de {n} itens. Refine a busca para ver o resto.",
  "supplierRequests.selection.empty":
    "Nenhum item de book fechado combina com a busca.",
  "supplierRequests.selection.noItems":
    "Nenhum book fechado ainda. Feche um book para os itens dele aparecerem aqui.",
  "supplierRequests.selection.schemaMissing":
    "As tabelas novas ainda não foram publicadas no banco (npm run appwrite:push).",
  "supplierRequests.selection.best": "Menor custo por peça",
  "supplierRequests.selection.col.costPiece": "Custo/peça (previsão)",
  "supplierRequests.selection.costHint":
    "Custo/peça: quanto cada peça custa, pela previsão de preço do Sankhya (a mesma API da Nova solicitação), pedida ao fechar o book com o NCM, os pesos, a caixa, o Incoterm, a moeda e o preço do item. Compare com o preço que o cliente paga para decidir o escolhido e as alternativas. Passe o mouse na previsão para ver a data.",
  "supplierRequests.detail.chosenCost": "Custo/peça {price}",
  "supplierRequests.selection.similar": "ver parecidos",
  "supplierRequests.selection.openAlone": "Abrir Pre-order",
  "supplierRequests.selection.openAloneHint":
    "Abre este item sozinho na aba Seleção, como marcar só ele e Agrupar para seleção, para seguir com a Pre-order",
  "supplierRequests.selection.tab.items": "Itens",
  "supplierRequests.selection.tab.selection": "Seleção",
  "supplierRequests.selection.tab.blocks": "Blocos Sugeridos",
  "supplierRequests.selection.tab.requested": "Com Pre-order Aberta",
  "supplierRequests.selection.groupNone":
    "Nenhum grupo aberto para comparar. Abra um bloco em Blocos Sugeridos ou agrupe itens na aba Itens.",
  "supplierRequests.selection.requestedEmpty":
    "Nenhum grupo com Pre-order aberta.",
  "supplierRequests.selection.blocks.allRequested":
    "Os blocos destes filtros já estão com Pre-order aberta.",
  "supplierRequests.selection.pick": "Agrupar",
  "supplierRequests.selection.pickAll": "Marcar todos os da tela",
  "supplierRequests.selection.pickHint":
    'Esta aba é só para agrupar: marque os itens (um a um ou todos os da tela, com filtro e busca) e clique em "Agrupar para seleção". A Pre-order abre na aba Seleção, com o grupo.',
  "supplierRequests.selection.draftHint":
    "Feche o book para abrir a Pre-order deste item",
  "supplierRequests.selection.filter.period": "Período do book",
  "supplierRequests.selection.filter.supplier": "Fornecedor",
  "supplierRequests.selection.filter.origin": "Origem",
  "supplierRequests.selection.filter.all": "Todos",
  "supplierRequests.selection.filter.status": "Status",
  "supplierRequests.selection.basket.count": "{n} itens marcados",
  "supplierRequests.selection.basket.group": "Agrupar para seleção",
  "supplierRequests.selection.basket.clear": "Limpar",
  "supplierRequests.selection.basket.limit": "Até {max} itens por grupo",
  "supplierRequests.selection.group.title":
    "Grupo para seleção: {n} itens de {suppliers} fornecedores",
  "supplierRequests.selection.group.empty":
    "Nenhum item do grupo foi encontrado.",
  "supplierRequests.selection.blocks.title": "Blocos sugeridos",
  "supplierRequests.selection.blocks.hint":
    "Itens parecidos pelo nome, dos books do filtro. Abra um bloco para comparar e escolher.",
  "supplierRequests.selection.blocks.size":
    "{n} itens · {suppliers} fornecedores",
  "supplierRequests.selection.blocks.more": "e mais {n}",
  "supplierRequests.selection.blocks.open": "Comparar e selecionar",
  "supplierRequests.selection.blocks.empty":
    "Nenhum bloco de itens parecidos com os filtros atuais.",
  "supplierRequests.selection.inRequest": "Pre-order nº {n}",
  "supplierRequests.selection.col.choose": "Escolher",
  "supplierRequests.selection.col.alternative": "Alternativa",
  "supplierRequests.selection.col.photo": "Foto",
  "supplierRequests.selection.col.item": "Item",
  "supplierRequests.selection.col.supplier": "Fornecedor",
  "supplierRequests.selection.col.booking": "Book",
  "supplierRequests.selection.col.price": "Preço",
  "supplierRequests.selection.col.priceUsd": "Preço (US$)",
  "supplierRequests.selection.col.moq": "MOQ",
  "supplierRequests.selection.col.box": "Qtd/caixa",
  "supplierRequests.selection.col.cbm": "CBM",
  "supplierRequests.selection.col.size": "Medidas (cm)",
  "supplierRequests.selection.col.length": "Comprimento (cm)",
  "supplierRequests.selection.col.width": "Largura (cm)",
  "supplierRequests.selection.col.height": "Altura (cm)",
  "supplierRequests.selection.col.capacity": "Capacidade (ml ou tamanho)",
  "supplierRequests.selection.col.material": "Material",
  "supplierRequests.selection.col.factoryCode": "Cód. fábrica",
  "supplierRequests.selection.col.color": "Cor / sortimento",
  "supplierRequests.selection.col.origin": "Origem",
  "supplierRequests.selection.col.bookStatus": "Situação do book",
  "supplierRequests.selection.col.bookDate": "Data do book",
  "supplierRequests.selection.col.incoterm": "Incoterm",
  "supplierRequests.selection.col.master": "Qtd/caixa master",
  "supplierRequests.selection.col.inner": "Qtd/inner",
  "supplierRequests.selection.col.packaging": "Embalagem",
  "supplierRequests.selection.col.sheetQty": "Qtd da planilha",
  "supplierRequests.selection.col.forecast": "Previsão de preço",
  "supplierRequests.selection.col.situation": "Situação",
  "supplierRequests.selection.form.title": "Gravar a escolha do grupo",
  "supplierRequests.selection.form.body":
    'Marque o item que ganhou (um só) e informe a quantidade de peças. No book subido pela Wellmix, "Salvar" abre na hora uma Pre-order com o Supplier do book para cada combinação variação × embalagem. No book enviado pelo parceiro, cada combinação vai para a Estratégia de compra, como compra para estoque.',
  "supplierRequests.selection.form.quantity": "Quantidade (peças)",
  "supplierRequests.selection.form.quantityHint":
    "Em branco: a quantidade da planilha do item escolhido.",
  "supplierRequests.selection.form.needs": "O que a Wellmix precisa no produto",
  "supplierRequests.selection.form.needsHint":
    "Cor, embalagem, logo, ajuste… O fornecedor lê este texto.",
  "supplierRequests.selection.form.submit": "Salvar",
  "supplierRequests.selection.form.pending": "Gravando…",
  "supplierRequests.list.empty": "Nenhuma Pre-order ainda.",
  "supplierRequests.tabs.label": "Situação das Pre-orders",
  "supplierRequests.tabs.open": "Em negociação",
  "supplierRequests.tabs.closed": "Encerradas",
  "supplierRequests.tabs.emptyOpen": "Nenhuma Pre-order em negociação.",
  "supplierRequests.tabs.emptyClosed": "Nenhuma Pre-order encerrada ainda.",
  "supplierRequests.col.order": "Pedido",
  "supplierRequests.toOrder.missingProduct":
    "Falta cadastrar {n} produto(s) aprovado(s) para virar pedido.",
  "supplierRequests.toOrder.waitingSample":
    "Esperando a amostra aprovada de {n} produto(s).",
  "supplierRequests.col.answer": "Resposta",
  "jointConsulta.title": "Pre-order conjunta nº {n}",
  "jointConsulta.hint":
    "A Pre-order (que depois vira o pedido) é do Supplier e da família do book. Ao gravar a escolha, este item entra nela, junto com os produtos abaixo, até ela virar pedido. A Composição de containers soma o item em escolha com eles.",
  "jointConsulta.none":
    "Nenhuma Pre-order aberta deste Supplier e família: o item abre uma Pre-order nova.",
  "jointConsulta.open": "Abrir",
  "jointConsulta.product": "Produto na Pre-order",
  "jointConsulta.situation": "Situação",
  "jointConsulta.pieces": "Peças",
  "jointConsulta.cartons": "Caixas",
  "jointConsulta.cbm": "CBM (m³)",
  "supplierRequests.status.open": "Aberta",
  "supplierRequests.status.answered": "Respondida",
  "supplierRequests.status.approved": "Aprovada",
  "supplierRequests.status.declined": "Recusada",
  "supplierRequests.status.cancelled": "Cancelada",
  "supplierRequests.answer.yes": "Faz: {price}",
  "supplierRequests.answer.yesNoPrice": "Faz",
  "supplierRequests.answer.no": "Não faz",
  "supplierRequests.answer.waiting": "Esperando o fornecedor",

  "supplierRequests.detail.title": "Pre-order nº {n}",
  "supplierRequests.detail.created":
    "Pre-order aberta. O fornecedor foi avisado e responde no portal.",
  "supplierRequests.detail.answered": "Resposta registrada.",
  "supplierRequests.detail.decided.approved":
    "Pre-order aprovada. Crie o produto ou associe a um existente no bloco Produto, logo abaixo.",
  "supplierRequests.detail.decided.declined": "Pre-order recusada.",
  "supplierRequests.detail.decided.cancelled": "Pre-order cancelada.",
  "supplierRequests.detail.request": "O que está sendo negociado",
  "supplierRequests.detail.negotiatedHint":
    "Valores renegociados com o responsável; o do book fica ao lado, riscado.",
  "supplierRequests.detail.alternativeCheaper": "mais barata que a negociada",
  "supplierRequests.detail.alternativeOpen": "Abrir Pre-order para esta",
  "supplierRequests.detail.pieces": "{n} peças",
  "supplierRequests.detail.needs": "O que a Wellmix precisa no produto",
  "supplierRequests.detail.needsNone": "Nada além do item como está.",
  "supplierRequests.detail.booking": "Book",
  "supplierRequests.detail.bookingOf": "Book nº {n} · {file}",
  "supplierRequests.detail.answer.none": "O fornecedor ainda não respondeu.",
  "supplierRequests.detail.answer.canDo": "Faz o que foi pedido?",
  "supplierRequests.detail.answer.yes": "Sim, faço",
  "supplierRequests.detail.answer.no": "Não faço",
  "supplierRequests.detail.answer.price": "Preço por peça",
  "supplierRequests.detail.answer.currency": "Moeda",
  "supplierRequests.detail.answer.moq": "Pedido mínimo (peças)",
  "supplierRequests.detail.answer.note": "Observação",
  "supplierRequests.detail.answer.tradingCode":
    "Seu código do produto (Trading Code)",
  "supplierRequests.detail.answer.tradingCodeHint":
    "O código deste produto no seu catálogo. Vai na folha do pedido.",
  "supplierRequests.detail.answer.sent": "Enviado",
  "supplierRequests.detail.answer.submit": "Enviar resposta",
  "supplierRequests.detail.answer.pending": "Enviando…",
  "supplierRequests.detail.answer.change":
    "Você pode mudar a resposta até a Wellmix decidir.",
  "supplierRequests.detail.decide.title": "Decisão da Wellmix",
  "supplierRequests.detail.decide.waiting":
    "Enquanto o fornecedor não responde, a Wellmix só cancela a Pre-order ou manda mensagem. Aprovar ou recusar fica para depois da resposta.",
  "supplierRequests.detail.decide.approved": "Aprovar",
  "supplierRequests.detail.decide.declined": "Recusar",
  "supplierRequests.detail.decide.cancelled": "Cancelar a Pre-order",
  "supplierRequests.detail.decide.note": "Observação da decisão",
  "supplierRequests.detail.decide.at": "Decidido em {date}",
  "supplierRequests.detail.alternatives": "Alternativas ({n})",
  "supplierRequests.detail.alternativesNone": "Nenhuma alternativa guardada.",
  "supplierRequests.detail.alternativesHint":
    "Só a Wellmix vê: itens parecidos de outros books, para comparar ou abrir outra Pre-order.",

  "supplierRequests.error.supplier_request_choose":
    "Marque o item escolhido antes de abrir a Pre-order.",
  "supplierRequests.error.supplier_request_lot_not_closed":
    "O book deste item não está fechado. Feche o book antes de abrir a Pre-order.",
  "supplierRequests.error.supplier_request_no_supplier":
    "O book deste item não tem fornecedor.",
  "supplierRequests.error.supplier_invalid":
    "O fornecedor deste item está inativo ou não existe mais.",
  "supplierRequests.error.supplier_request_exists":
    "Este item já tem uma Pre-order em andamento. Abra a que existe.",
  "supplierRequests.error.supplier_request_qty_required":
    "A planilha não traz quantidade para este item: digite a quantidade.",
  "supplierRequests.error.supplier_request_closed":
    "A Wellmix já decidiu esta Pre-order: a resposta não muda mais.",
  "supplierRequests.error.supplier_request_price_required":
    "Informe o preço por peça para dizer que faz.",
  "supplierRequests.error.supplier_request_decision_invalid":
    "Essa decisão não vale para a situação atual da Pre-order.",
  "supplierRequests.error.schema_outdated":
    "As tabelas novas ainda não foram publicadas no banco (npm run appwrite:push).",
  "supplierRequests.error.not_found": "Pre-order ou item não encontrado.",
  "supplierRequests.error.invalid_input":
    "Algum valor não dá para ler. Use números maiores que zero.",

  "supplierRequests.notify.open.subject": "Nova Pre-order da Wellmix nº {n}",
  "supplierRequests.notify.open.body":
    "A Wellmix quer saber se você faz o item {code} ({qty} peças). Abra a Pre-order nº {n} e responda.",
  "supplierRequests.notify.open.bodyMany":
    "A Wellmix quer saber se você faz {products} produtos ({qty} peças no total). Abra a Pre-order nº {n} e responda cada um.",
  "supplierRequests.list.answered": "{n} de {total} respondidos",
  "supplierRequests.notify.answer.subject":
    "O fornecedor respondeu a Pre-order nº {n}",
  "supplierRequests.notify.answer.yes":
    "O fornecedor disse que faz. Confira as condições na Pre-order nº {n} e decida.",
  "supplierRequests.notify.answer.no":
    "O fornecedor disse que não faz o pedido da Pre-order nº {n}.",
  "supplierRequests.notify.approved.subject": "Pre-order nº {n} aprovada",
  "supplierRequests.notify.approved.body":
    "A Wellmix aprovou a Pre-order nº {n}. Os próximos passos chegam pelo portal.",
  "supplierRequests.notify.declined.subject": "Pre-order nº {n} recusada",
  "supplierRequests.notify.declined.body":
    "A Wellmix não vai seguir com a Pre-order nº {n} desta vez.",
  "supplierRequests.notify.cancelled.subject": "Pre-order nº {n} cancelada",
  "supplierRequests.notify.cancelled.body":
    "A Wellmix cancelou a Pre-order nº {n}. Não é preciso responder.",
  "supplierRequests.table.title": "Produtos desta Pre-order",
  "supplierRequests.table.subtitle":
    "{n} produto(s) que a Wellmix pediu a você nesta Pre-order",
  "supplierRequests.table.col.photo": "Foto",
  "supplierRequests.table.col.item": "Produto",
  "supplierRequests.table.col.quantity": "Total de peças",
  "supplierRequests.table.col.bookingPrice": "Preço do book",
  "supplierRequests.table.col.answer": "Sua resposta",
  "supplierRequests.table.col.status": "Situação",
  "supplierRequests.table.col.actions": "Ações",
  "supplierRequests.table.photo": "Ampliar a foto",
  "supplierRequests.table.photoOpen": "Abrir a foto em tamanho real",
  "supplierRequests.table.noPhoto": "Sem foto",
  "supplierRequests.table.close": "Fechar",
  "supplierRequests.table.needs": "A Wellmix precisa",
  "supplierRequests.table.current": "Esta Pre-order",
  "supplierRequests.table.proposalPending":
    "Contraproposta esperando você: confirme, renegocie ou recuse.",
  "supplierRequests.table.message": "Mensagem",
  "supplierRequests.table.messageTitle":
    "Mensagem à Wellmix · Pre-order nº {n}",
  "supplierRequests.table.messageText": "Mensagem",
  "supplierRequests.table.send": "Enviar",
  "supplierRequests.table.sending": "Enviando…",
  "supplierRequests.table.answer": "Sim / Não",
  "supplierRequests.table.answerTitle":
    "Resposta definitiva · Pre-order nº {n}",
  "supplierRequests.table.yes": "Sim, faço",
  "supplierRequests.table.no": "Não faço",
  "supplierRequests.table.open": "Abrir produto",
  "supplierRequests.table.back": "Ver todos os produtos",
  "supplierRequests.selection.saved":
    "Escolha gravada. O grupo aparece abaixo como resolvido, com o item escolhido em verde. Nada foi enviado ao fornecedor ainda.",
  "supplierRequests.selection.opened":
    "Pre-orders abertas e enviadas aos fornecedores: {n}.",
  "supplierRequests.selection.openFailed":
    "Não abriram e continuam gravadas: {n}.",
  "supplierRequests.selection.open.ready":
    "Grupos resolvidos esperando a Pre-order: {n}. Vai ao fornecedor só o item escolhido de cada um.",
  "supplierRequests.selection.open.none":
    "Nenhum grupo resolvido esperando. Abra um bloco, compare e grave a escolha.",
  "supplierRequests.selection.open.marked": "Abrir Pre-order dos marcados",
  "supplierRequests.selection.open.all": "Abrir Pre-order de todos ({n})",
  "supplierRequests.selection.open.mark": "Marcar para abrir a Pre-order",
  "supplierRequests.selection.resolved": "Resolvido",
  "supplierRequests.selection.section.saved":
    "Resolvidos, esperando a Pre-order ({n})",
  "supplierRequests.selection.section.pending": "Por resolver ({n})",
  "supplierRequests.selection.section.requested": "Com Pre-order aberta ({n})",
  "supplierRequests.selection.requested": "Pre-order nº {n} aberta",
  "supplierRequests.selection.requestedNoLink": "Pre-order aberta",
  "supplierRequests.selection.winner": "Escolhido · {qty} peças",
  "supplierRequests.selection.blocks.reopen": "Rever a escolha",
  "supplierRequests.selection.blocks.sizeManual": "{n} itens comparados",
  "supplierRequests.selection.requestedRow.chosen": "Item escolhido",
  "supplierRequests.selection.requestedRow.others":
    "Itens comparados que não foram escolhidos",
  "supplierRequests.selection.requestedRow.none":
    "Este grupo não tem outros itens comparados.",
  "supplierRequests.selection.requestedRow.gone":
    "Mais {n} item(ns) deste grupo não estão mais nos books.",
  "supplierRequests.error.selection_group_pick":
    "Marque ao menos um grupo resolvido, ou use o botão de abrir todos.",
  "supplierRequests.error.selection_group_none":
    "Nenhum grupo resolvido esperando a Pre-order.",
  "supplierRequests.table.subtitleWellmix":
    "{n} produto(s) pedidos a este fornecedor nesta Pre-order",
  "supplierRequests.table.hintWellmix":
    "Uma informação por coluna. Pelos ícones: mensagem ao fornecedor e abrir a tela do produto. A resposta é do fornecedor, pelo portal.",
  "supplierRequests.table.proposalPendingWellmix":
    "Contraproposta esperando o fornecedor.",
  "supplierRequests.table.late": "Atrasada",
  "supplierRequests.table.onTime": "No prazo",
  "supplierRequests.table.canDoYes": "Faz",
  "supplierRequests.table.canDoNo": "Não faz",
  "supplierRequests.table.canDoWaiting": "Esperando",
  "supplierRequests.table.col.number": "Nº",
  "supplierRequests.table.col.factoryCode": "Cód. fábrica",
  "supplierRequests.table.col.itemNumber": "Nº do item",
  "supplierRequests.table.col.material": "Material",
  "supplierRequests.table.col.bookingMoq": "MOQ do book",
  "supplierRequests.table.col.bookingCurrency": "Moeda",
  "supplierRequests.table.col.bookingIncoterm": "Entrega do book",
  "supplierRequests.table.col.needs": "A Wellmix precisa",
  "supplierRequests.table.col.canDo": "Faz?",
  "supplierRequests.table.col.sla": "SLA",
  "supplierRequests.table.col.statusSla": "Situação / SLA",
  "supplierRequests.table.slaShow": "Mostrar data e hora do prazo",
  "supplierRequests.table.slaHide": "Ocultar data e hora do prazo",
  "supplierRequests.table.col.turn": "Com quem está",
  "supplierRequests.table.col.nextAction": "Próxima ação",
  "supplierRequests.table.col.sampling": "Amostragem",
  "supplierRequests.table.col.deadline": "Prazo",
  "supplierRequests.table.col.openedAt": "Aberta em",
  "supplierRequests.table.col.firstAnswerAt": "1ª resposta",
  "supplierRequests.table.col.lastAnswerAt": "Última resposta",
  "supplierRequests.detail.answer.incoterm": "Modalidade de entrega",
  "supplierRequests.chat.close": "Fechar a conversa",
  "supplierRequests.chat.empty":
    "Nenhuma mensagem ainda. Escreva abaixo; dá para anexar foto, PDF ou Excel.",
  "supplierRequests.chat.placeholder": "Escreva uma mensagem",
  "supplierRequests.chat.closed":
    "Pre-order encerrada: a conversa fica só para leitura.",
  "supplierRequests.timeline.title": "Histórico de interações",
  "supplierRequests.timeline.days": "{n} dias",
  "supplierRequests.timeline.opened": "Pre-order aberta: {n} peças",
  "supplierRequests.timeline.answerYes": "Fornecedor respondeu: faz",
  "supplierRequests.timeline.answerYesOnBehalf":
    "Resposta registrada pela Wellmix: faz",
  "supplierRequests.timeline.answerNo": "Fornecedor respondeu: não faz",
  "supplierRequests.timeline.proposal": "Contraproposta da Wellmix",
  "supplierRequests.timeline.accept":
    "Contraproposta aceita: os valores viraram a resposta",
  "supplierRequests.timeline.counter": "Nova proposta do fornecedor",
  "supplierRequests.timeline.reject":
    "Contraproposta recusada: fica a resposta anterior",
  "supplierRequests.timeline.keep": "Wellmix continua negociando",
  "supplierRequests.detail.linked.title": "Pre-orders ligadas ({n})",
  "supplierRequests.detail.linked.hint":
    "Do item e das alternativas dele (só a Wellmix vê). Ao aprovar uma, as que estão em andamento pedem uma resposta: continuar negociando ou recusar.",
  "supplierRequests.detail.linked.ask":
    "A Pre-order nº {n} (alternativa) foi aprovada: continuar negociando esta ou recusar?",
  "supplierRequests.detail.linked.askShort":
    "Aprovada a nº {n}: continuar ou recusar?",
  "supplierRequests.detail.linked.keep": "Continuar negociando",
  "supplierRequests.detail.linked.decline": "Recusar",
  "supplierRequests.detail.linked.notice.keep":
    "A Pre-order continua em negociação.",
  "supplierRequests.detail.linked.notice.decline": "Pre-order ligada recusada.",
  "supplierRequests.detail.linked.approvedAsk":
    'Aprovada. As Pre-orders ligadas em andamento esperam a sua resposta: continuar negociando ou recusar (veja "Pre-orders ligadas").',
  "supplierRequests.error.supplier_request_linked_nothing":
    "Nenhuma Pre-order ligada aprovada espera a resposta desta.",
  "supplierRequests.timeline.message": "Mensagem",
  "supplierRequests.timeline.file": "Arquivo enviado",
  "supplierRequests.timeline.decided.approved": "Aprovada pela Wellmix",
  "supplierRequests.timeline.decided.declined": "Recusada pela Wellmix",
  "supplierRequests.timeline.decided.cancelled": "Cancelada pela Wellmix",
  "supplierRequests.timeline.productCreated": "Produto criado",
  "supplierRequests.timeline.productLinked": "Associada a um produto existente",
  "supplierRequests.timeline.showcase": "Produto liberado na vitrine",
  "supplierRequests.timeline.erp": "CODPROD conferido no Sankhya",
  "supplierRequests.table.hint":
    "Uma informação por coluna. Em Ações, pelos ícones: mensagem à Wellmix e abrir a tela do produto.",
  "supplierRequests.table.hintAnswers": "Na linha de baixo, por item:",
  "supplierRequests.table.approve": "Aprovar oferta",
  "supplierRequests.table.approveTitle": "Aprovar oferta · Pre-order nº {n}",
  "supplierRequests.table.refuseTitle": "Recusar oferta · Pre-order nº {n}",
  "supplierRequests.table.answerHint":
    "Para responder sim, informe o preço por peça. Pedido mínimo e modalidade de entrega (FOB/EXW) vão junto; o prazo fica como está (mude na tela do produto).",
  "supplierRequests.table.col.initial": "Condições iniciais (book)",
  "supplierRequests.table.col.final": "Condições finais (última proposta)",
  "supplierRequests.table.col.cond.price": "Preço",
  "supplierRequests.table.col.cond.currency": "Moeda",
  "supplierRequests.table.col.cond.moq": "MOQ",
  "supplierRequests.table.col.cond.incoterm": "FOB/EXW",
  "supplierRequests.table.col.cond.leadTime": "Prazo (dias)",
  "supplierRequests.col.finishedAt": "Finalizada em",
  "supplierRequests.col.finishedOnTime": "No prazo",
  "supplierRequests.col.nextAction": "Próxima ação",
  "supplierRequests.col.purchaseOrder": "Pedido de compra",
  "supplierRequests.list.finishedLate": "Em atraso",
  "supplierRequests.list.finishedOnTime": "Dentro do SLA",
  "supplierRequests.table.col.cond.state": "Situação",
  "supplierRequests.table.state.answer": "Oferta do fornecedor",
  "supplierRequests.table.state.pending": "Contraproposta enviada",
  "supplierRequests.table.state.accepted": "Aceita",
  "supplierRequests.table.state.rejected": "Recusada",
  "supplierRequests.table.state.counter": "Nova proposta do fornecedor",
  "supplierRequests.table.confirm": "Aprovar oferta: {price}/peça",
  "supplierRequests.table.confirmHint.book":
    "Aceita a oferta do book como está: preço, moeda, pedido mínimo e entrega.",
  "supplierRequests.table.confirmHint.proposal":
    "Aceita a contraproposta da Wellmix como está.",
  "supplierRequests.table.confirmHint.own":
    "Sua resposta já é a oferta em vigor.",
  "supplierRequests.table.renegotiate": "Renegociar",
  "supplierRequests.table.renegotiateHint":
    "Mudar as condições e enviar uma contraproposta",
  "supplierRequests.table.renegotiateTitle": "Renegociar · Pre-order nº {n}",
  "supplierRequests.table.renegotiateText":
    "As condições em vigor já estão preenchidas. Mude o que quiser e envie; o item fica em negociação até a Wellmix responder.",
  "supplierRequests.table.renegotiateSend": "Enviar contraproposta",
  "supplierRequests.table.refuse": "Recusar oferta",
  "supplierRequests.table.refuseHint.book": "Responde que não faz este item.",
  "supplierRequests.table.refuseHint.proposal":
    "Recusa a contraproposta da Wellmix; fica valendo a sua resposta anterior.",
  "supplierRequests.table.refuseHint.own":
    "Retira a sua resposta: passa a constar que não faz este item.",
  "supplierRequests.detail.offer.confirmed": "Oferta confirmada.",
  "supplierRequests.detail.offer.refused": "Oferta recusada.",
  "supplierRequests.error.supplier_request_offer_changed":
    "A oferta deste item mudou desde que a tela foi aberta. Nada foi gravado: confira os valores atuais e responda de novo.",
  "supplierRequests.table.col.packageType": "Embalagem",
  "supplierRequests.table.col.measures": "Medidas do produto (cm)",
  "supplierRequests.table.col.capacity": "Capacidade / tamanho",
  "supplierRequests.table.col.masterCartonQty": "Pçs/caixa master",
  "supplierRequests.table.col.innerQty": "Pçs/caixa interna",
  "supplierRequests.table.col.cbmPerCarton": "CBM/caixa master (m³)",
  "supplierRequests.table.col.totalCartons": "Total de caixas master",
  "supplierRequests.table.col.totalCbm": "Cubagem total (m³)",
  "supplierRequests.table.details": "Mais detalhes",
  "supplierRequests.table.detailsNone": "Sem dados complementares neste item.",
  "supplierRequests.table.detail.productName": "Nome do produto",
  "supplierRequests.table.detail.ncm": "NCM",
  "supplierRequests.table.detail.book": "Abrir o Book deste item",
  "supplierRequests.table.cbmFromMeasures":
    "Sem CBM informado: cubagem calculada pelas medidas do item.",
};

export const en: typeof pt = {
  "supplierRequests.detail.createdNoLogin":
    "Pre-order opened. The supplier has no portal access yet: create the access so they can answer (see the notice above).",
  "supplierRequests.noLogin.selection":
    "Suppliers without portal access: a Pre-order opened to them reaches no one until the login is created.",
  "supplierRequests.noLogin.request":
    "Supplier without portal access: they cannot see or answer this Pre-order.",
  "supplierRequests.noLogin.requestHint":
    "Create the access in their record: they see and answer this Pre-order as soon as they log in. The answer is theirs; Wellmix does not answer for them.",
  "nav.supplierRequests": "Pre-orders",

  "supplierRequests.selection.title": "Item selection",
  "supplierRequests.selection.subtitle":
    "Items from the books, drafts included. Filter, group items from several suppliers, compare similar ones and open a Pre-order to the best one's supplier (closed book).",
  "supplierRequests.selection.search":
    "Search any field (description, code, material, supplier, origin…)",
  "supplierRequests.selection.searchPlaceholder":
    "E.g.: glass cup, thermos, 350",
  "supplierRequests.selection.filter": "Filter",
  "supplierRequests.selection.clear": "Clear",
  "supplierRequests.selection.count": "{n} items",
  "supplierRequests.selection.truncated":
    "Showing {shown} of {n} items. Refine the search to see the rest.",
  "supplierRequests.selection.empty":
    "No item from a closed book matches the search.",
  "supplierRequests.selection.noItems":
    "No closed book yet. Close a book for its items to show up here.",
  "supplierRequests.selection.schemaMissing":
    "The new tables are not published in the database yet (npm run appwrite:push).",
  "supplierRequests.selection.best": "Lowest cost per piece",
  "supplierRequests.selection.col.costPiece": "Cost/piece (forecast)",
  "supplierRequests.selection.costHint":
    "Cost/piece: what each piece costs, from Sankhya's price forecast (the same API as New request), requested when the book was closed with the item's NCM, weights, carton, Incoterm, currency and price. Compare with what the customer pays to decide the chosen item and the alternatives. Hover over the forecast to see the date.",
  "supplierRequests.detail.chosenCost": "Cost/piece {price}",
  "supplierRequests.selection.similar": "see similar",
  "supplierRequests.selection.openAlone": "Open Pre-order",
  "supplierRequests.selection.openAloneHint":
    "Opens this item alone in the Selection tab, like ticking only it and Group for selection, to go on with the Pre-order",
  "supplierRequests.selection.tab.items": "Items",
  "supplierRequests.selection.tab.selection": "Selection",
  "supplierRequests.selection.tab.blocks": "Suggested Blocks",
  "supplierRequests.selection.tab.requested": "With Open Pre-order",
  "supplierRequests.selection.groupNone":
    "No group open to compare. Open a block in Suggested Blocks or group items in the Items tab.",
  "supplierRequests.selection.requestedEmpty":
    "No group with an open Pre-order.",
  "supplierRequests.selection.blocks.allRequested":
    "The blocks for these filters already have an open Pre-order.",
  "supplierRequests.selection.pick": "Group",
  "supplierRequests.selection.pickAll": "Select all on screen",
  "supplierRequests.selection.pickHint":
    'This tab is only for grouping: tick the items (one by one or all on screen, with filter and search) and click "Group for selection". The Pre-order is opened in the Selection tab, with the group.',
  "supplierRequests.selection.draftHint":
    "Close the book to open the Pre-order for this item",
  "supplierRequests.selection.filter.period": "Book period",
  "supplierRequests.selection.filter.supplier": "Supplier",
  "supplierRequests.selection.filter.origin": "Origin",
  "supplierRequests.selection.filter.all": "All",
  "supplierRequests.selection.filter.status": "Status",
  "supplierRequests.selection.basket.count": "{n} items ticked",
  "supplierRequests.selection.basket.group": "Group for selection",
  "supplierRequests.selection.basket.clear": "Clear",
  "supplierRequests.selection.basket.limit": "Up to {max} items per group",
  "supplierRequests.selection.group.title":
    "Group for selection: {n} items from {suppliers} suppliers",
  "supplierRequests.selection.group.empty": "No item of the group was found.",
  "supplierRequests.selection.blocks.title": "Suggested blocks",
  "supplierRequests.selection.blocks.hint":
    "Items with similar names, from the filtered books. Open a block to compare and choose.",
  "supplierRequests.selection.blocks.size": "{n} items · {suppliers} suppliers",
  "supplierRequests.selection.blocks.more": "and {n} more",
  "supplierRequests.selection.blocks.open": "Compare and select",
  "supplierRequests.selection.blocks.empty":
    "No block of similar items with the current filters.",
  "supplierRequests.selection.inRequest": "Pre-order no. {n}",
  "supplierRequests.selection.col.choose": "Choose",
  "supplierRequests.selection.col.alternative": "Alternative",
  "supplierRequests.selection.col.photo": "Photo",
  "supplierRequests.selection.col.item": "Item",
  "supplierRequests.selection.col.supplier": "Supplier",
  "supplierRequests.selection.col.booking": "Book",
  "supplierRequests.selection.col.price": "Price",
  "supplierRequests.selection.col.priceUsd": "Price (US$)",
  "supplierRequests.selection.col.moq": "MOQ",
  "supplierRequests.selection.col.box": "Qty/box",
  "supplierRequests.selection.col.cbm": "CBM",
  "supplierRequests.selection.col.size": "Size (cm)",
  "supplierRequests.selection.col.length": "Length (cm)",
  "supplierRequests.selection.col.width": "Width (cm)",
  "supplierRequests.selection.col.height": "Height (cm)",
  "supplierRequests.selection.col.capacity": "Capacity (ml or size)",
  "supplierRequests.selection.col.material": "Material",
  "supplierRequests.selection.col.factoryCode": "Factory code",
  "supplierRequests.selection.col.color": "Color / assortment",
  "supplierRequests.selection.col.origin": "Origin",
  "supplierRequests.selection.col.bookStatus": "Book status",
  "supplierRequests.selection.col.bookDate": "Book date",
  "supplierRequests.selection.col.incoterm": "Incoterm",
  "supplierRequests.selection.col.master": "Qty/master carton",
  "supplierRequests.selection.col.inner": "Qty/inner",
  "supplierRequests.selection.col.packaging": "Package",
  "supplierRequests.selection.col.sheetQty": "Spreadsheet qty",
  "supplierRequests.selection.col.forecast": "Price forecast",
  "supplierRequests.selection.col.situation": "Status",
  "supplierRequests.selection.form.title": "Save the group's choice",
  "supplierRequests.selection.form.body":
    'Mark the winning item (only one) and enter the quantity in pieces. In a book uploaded by Wellmix, "Save" opens right away one Pre-order with the book\'s Supplier for each variation × package combination. In a book sent by the partner, each combination goes to the Purchase strategy as a stock purchase.',
  "supplierRequests.selection.form.quantity": "Quantity (pieces)",
  "supplierRequests.selection.form.quantityHint":
    "Blank: the chosen item's spreadsheet quantity.",
  "supplierRequests.selection.form.needs": "What Wellmix needs in the product",
  "supplierRequests.selection.form.needsHint":
    "Color, package, logo, adjustment… The supplier reads this text.",
  "supplierRequests.selection.form.submit": "Save",
  "supplierRequests.selection.form.pending": "Saving…",
  "supplierRequests.list.empty": "No Pre-orders yet.",
  "supplierRequests.tabs.label": "Pre-order status",
  "supplierRequests.tabs.open": "In negotiation",
  "supplierRequests.tabs.closed": "Closed",
  "supplierRequests.tabs.emptyOpen": "No Pre-orders in negotiation.",
  "supplierRequests.tabs.emptyClosed": "No closed Pre-orders yet.",
  "supplierRequests.col.order": "Order",
  "supplierRequests.toOrder.missingProduct":
    "{n} approved product(s) still need to be registered before ordering.",
  "supplierRequests.toOrder.waitingSample":
    "Waiting for the approved sample of {n} product(s).",
  "supplierRequests.col.answer": "Answer",
  "jointConsulta.title": "Joint Pre-order no. {n}",
  "jointConsulta.hint":
    "The Pre-order (which later becomes the order) belongs to the Supplier and the book's family. When the choice is saved, this item joins it, with the products below, until it becomes an order. The Container composition adds the item being chosen to them.",
  "jointConsulta.none":
    "No open Pre-order for this Supplier and family: the item opens a new Pre-order.",
  "jointConsulta.open": "Open",
  "jointConsulta.product": "Product in the Pre-order",
  "jointConsulta.situation": "Status",
  "jointConsulta.pieces": "Pieces",
  "jointConsulta.cartons": "Cartons",
  "jointConsulta.cbm": "CBM (m³)",
  "supplierRequests.status.open": "Open",
  "supplierRequests.status.answered": "Answered",
  "supplierRequests.status.approved": "Approved",
  "supplierRequests.status.declined": "Declined",
  "supplierRequests.status.cancelled": "Cancelled",
  "supplierRequests.answer.yes": "Can do: {price}",
  "supplierRequests.answer.yesNoPrice": "Can do",
  "supplierRequests.answer.no": "Cannot do",
  "supplierRequests.answer.waiting": "Waiting for the supplier",

  "supplierRequests.detail.title": "Pre-order no. {n}",
  "supplierRequests.detail.created":
    "Pre-order opened. The supplier was notified and answers in the portal.",
  "supplierRequests.detail.answered": "Answer recorded.",
  "supplierRequests.detail.decided.approved":
    "Pre-order approved. Create the product or link an existing one in the Product block below.",
  "supplierRequests.detail.decided.declined": "Pre-order declined.",
  "supplierRequests.detail.decided.cancelled": "Pre-order cancelled.",
  "supplierRequests.detail.request": "What is being negotiated",
  "supplierRequests.detail.negotiatedHint":
    "Values renegotiated with the person in charge; the book value is beside it, struck through.",
  "supplierRequests.detail.alternativeCheaper":
    "cheaper than the negotiated one",
  "supplierRequests.detail.alternativeOpen": "Open a Pre-order for this one",
  "supplierRequests.detail.pieces": "{n} pieces",
  "supplierRequests.detail.needs": "What Wellmix needs in the product",
  "supplierRequests.detail.needsNone": "Nothing beyond the item as it is.",
  "supplierRequests.detail.booking": "Book",
  "supplierRequests.detail.bookingOf": "Book no. {n} · {file}",
  "supplierRequests.detail.answer.none": "The supplier has not answered yet.",
  "supplierRequests.detail.answer.canDo": "Can you do what was asked?",
  "supplierRequests.detail.answer.yes": "Yes, I can",
  "supplierRequests.detail.answer.no": "No, I can't",
  "supplierRequests.detail.answer.price": "Price per piece",
  "supplierRequests.detail.answer.currency": "Currency",
  "supplierRequests.detail.answer.moq": "Minimum order (pieces)",
  "supplierRequests.detail.answer.note": "Note",
  "supplierRequests.detail.answer.tradingCode":
    "Your product code (Trading Code)",
  "supplierRequests.detail.answer.tradingCodeHint":
    "This product's code in your catalog. It goes on the order sheet.",
  "supplierRequests.detail.answer.sent": "Sent",
  "supplierRequests.detail.answer.submit": "Send answer",
  "supplierRequests.detail.answer.pending": "Sending…",
  "supplierRequests.detail.answer.change":
    "You can change the answer until Wellmix decides.",
  "supplierRequests.detail.decide.title": "Wellmix decision",
  "supplierRequests.detail.decide.waiting":
    "Until the supplier answers, Wellmix can only cancel the Pre-order or send a message. Approving or declining comes after the answer.",
  "supplierRequests.detail.decide.approved": "Approve",
  "supplierRequests.detail.decide.declined": "Decline",
  "supplierRequests.detail.decide.cancelled": "Cancel the Pre-order",
  "supplierRequests.detail.decide.note": "Decision note",
  "supplierRequests.detail.decide.at": "Decided on {date}",
  "supplierRequests.detail.alternatives": "Alternatives ({n})",
  "supplierRequests.detail.alternativesNone": "No alternatives kept.",
  "supplierRequests.detail.alternativesHint":
    "Wellmix only: similar items from other books, to compare or open another Pre-order.",

  "supplierRequests.error.supplier_request_choose":
    "Mark the chosen item before opening the Pre-order.",
  "supplierRequests.error.supplier_request_lot_not_closed":
    "This item's book is not closed. Close the book before opening the Pre-order.",
  "supplierRequests.error.supplier_request_no_supplier":
    "This item's book has no supplier.",
  "supplierRequests.error.supplier_invalid":
    "This item's supplier is inactive or no longer exists.",
  "supplierRequests.error.supplier_request_exists":
    "This item already has a Pre-order in progress. Open the existing one.",
  "supplierRequests.error.supplier_request_qty_required":
    "The spreadsheet has no quantity for this item: type the quantity.",
  "supplierRequests.error.supplier_request_closed":
    "Wellmix has already decided this Pre-order: the answer no longer changes.",
  "supplierRequests.error.supplier_request_price_required":
    "Enter the price per piece to say you can do it.",
  "supplierRequests.error.supplier_request_decision_invalid":
    "That decision does not apply to the Pre-order's current status.",
  "supplierRequests.error.schema_outdated":
    "The new tables are not published in the database yet (npm run appwrite:push).",
  "supplierRequests.error.not_found": "Pre-order or item not found.",
  "supplierRequests.error.invalid_input":
    "Some value cannot be read. Use numbers above zero.",

  "supplierRequests.notify.open.subject": "New Wellmix Pre-order no. {n}",
  "supplierRequests.notify.open.body":
    "Wellmix wants to know whether you make item {code} ({qty} pieces). Open Pre-order no. {n} and answer.",
  "supplierRequests.notify.open.bodyMany":
    "Wellmix wants to know whether you make {products} products ({qty} pieces in total). Open Pre-order no. {n} and answer each one.",
  "supplierRequests.list.answered": "{n} of {total} answered",
  "supplierRequests.notify.answer.subject":
    "The supplier answered Pre-order no. {n}",
  "supplierRequests.notify.answer.yes":
    "The supplier said they can do it. Check the terms in Pre-order no. {n} and decide.",
  "supplierRequests.notify.answer.no":
    "The supplier said they cannot do Pre-order no. {n}.",
  "supplierRequests.notify.approved.subject": "Pre-order no. {n} approved",
  "supplierRequests.notify.approved.body":
    "Wellmix approved Pre-order no. {n}. Next steps will come through the portal.",
  "supplierRequests.notify.declined.subject": "Pre-order no. {n} declined",
  "supplierRequests.notify.declined.body":
    "Wellmix will not move forward with Pre-order no. {n} this time.",
  "supplierRequests.notify.cancelled.subject": "Pre-order no. {n} cancelled",
  "supplierRequests.notify.cancelled.body":
    "Wellmix cancelled Pre-order no. {n}. No answer is needed.",
  "supplierRequests.table.title": "Products in this Pre-order",
  "supplierRequests.table.subtitle":
    "{n} product(s) Wellmix requested from you in this Pre-order",
  "supplierRequests.table.col.photo": "Photo",
  "supplierRequests.table.col.item": "Product",
  "supplierRequests.table.col.quantity": "Total pieces",
  "supplierRequests.table.col.bookingPrice": "Book price",
  "supplierRequests.table.col.answer": "Your answer",
  "supplierRequests.table.col.status": "Status",
  "supplierRequests.table.col.actions": "Actions",
  "supplierRequests.table.photo": "Enlarge photo",
  "supplierRequests.table.photoOpen": "Open photo at full size",
  "supplierRequests.table.noPhoto": "No photo",
  "supplierRequests.table.close": "Close",
  "supplierRequests.table.needs": "Wellmix needs",
  "supplierRequests.table.current": "This Pre-order",
  "supplierRequests.table.proposalPending":
    "Counter-offer waiting for you: confirm, renegotiate or decline.",
  "supplierRequests.table.message": "Message",
  "supplierRequests.table.messageTitle":
    "Message to Wellmix · Pre-order no. {n}",
  "supplierRequests.table.messageText": "Message",
  "supplierRequests.table.send": "Send",
  "supplierRequests.table.sending": "Sending…",
  "supplierRequests.table.answer": "Yes / No",
  "supplierRequests.table.answerTitle": "Final answer · Pre-order no. {n}",
  "supplierRequests.table.yes": "Yes, I can",
  "supplierRequests.table.no": "No, I can't",
  "supplierRequests.table.open": "Open product",
  "supplierRequests.table.back": "See all products",
  "supplierRequests.selection.saved":
    "Choice saved. The group appears below as resolved, with the chosen item in green. Nothing was sent to the supplier yet.",
  "supplierRequests.selection.opened":
    "Pre-orders opened and sent to the suppliers: {n}.",
  "supplierRequests.selection.openFailed":
    "Did not open and remain saved: {n}.",
  "supplierRequests.selection.open.ready":
    "Resolved groups waiting for the Pre-order: {n}. Only the chosen item of each goes to the supplier.",
  "supplierRequests.selection.open.none":
    "No resolved group waiting. Open a block, compare and save the choice.",
  "supplierRequests.selection.open.marked":
    "Open Pre-order for the marked ones",
  "supplierRequests.selection.open.all": "Open Pre-order for all ({n})",
  "supplierRequests.selection.open.mark": "Mark to open the Pre-order",
  "supplierRequests.selection.resolved": "Resolved",
  "supplierRequests.selection.section.saved":
    "Resolved, waiting for the Pre-order ({n})",
  "supplierRequests.selection.section.pending": "To resolve ({n})",
  "supplierRequests.selection.section.requested":
    "With an open Pre-order ({n})",
  "supplierRequests.selection.requested": "Pre-order no. {n} opened",
  "supplierRequests.selection.requestedNoLink": "Pre-order opened",
  "supplierRequests.selection.winner": "Chosen · {qty} pieces",
  "supplierRequests.selection.blocks.reopen": "Review the choice",
  "supplierRequests.selection.blocks.sizeManual": "{n} items compared",
  "supplierRequests.selection.requestedRow.chosen": "Chosen item",
  "supplierRequests.selection.requestedRow.others":
    "Compared items that were not chosen",
  "supplierRequests.selection.requestedRow.none":
    "This group has no other compared items.",
  "supplierRequests.selection.requestedRow.gone":
    "{n} more item(s) of this group are no longer in the books.",
  "supplierRequests.error.selection_group_pick":
    "Mark at least one resolved group, or use the open-all button.",
  "supplierRequests.error.selection_group_none":
    "No resolved group waiting for the Pre-order.",
  "supplierRequests.table.subtitleWellmix":
    "{n} product(s) requested from this supplier in this Pre-order",
  "supplierRequests.table.hintWellmix":
    "One piece of information per column. Icons: message the supplier and open the product screen. The answer comes from the supplier, through the portal.",
  "supplierRequests.table.hint":
    "One piece of information per column. Under Actions, by icon: message Wellmix and open the product screen.",
  "supplierRequests.table.hintAnswers": "On the line below, per item:",
  "supplierRequests.table.approve": "Approve offer",
  "supplierRequests.table.approveTitle": "Approve offer · Pre-order no. {n}",
  "supplierRequests.table.refuseTitle": "Decline offer · Pre-order no. {n}",
  "supplierRequests.table.answerHint":
    "To answer yes, enter the price per piece. Minimum order and delivery terms (FOB/EXW) go with it; the lead time stays as it is (change it on the product screen).",
  "supplierRequests.table.proposalPendingWellmix":
    "Counter-offer waiting for the supplier.",
  "supplierRequests.table.late": "Late",
  "supplierRequests.table.onTime": "On time",
  "supplierRequests.table.canDoYes": "Can do",
  "supplierRequests.table.canDoNo": "Can't do",
  "supplierRequests.table.canDoWaiting": "Waiting",
  "supplierRequests.table.col.number": "No.",
  "supplierRequests.table.col.factoryCode": "Factory code",
  "supplierRequests.table.col.itemNumber": "Item no.",
  "supplierRequests.table.col.material": "Material",
  "supplierRequests.table.col.bookingMoq": "Book MOQ",
  "supplierRequests.table.col.bookingCurrency": "Currency",
  "supplierRequests.table.col.bookingIncoterm": "Book terms",
  "supplierRequests.table.col.needs": "Wellmix needs",
  "supplierRequests.table.col.canDo": "Can do?",
  "supplierRequests.table.col.sla": "SLA",
  "supplierRequests.table.col.statusSla": "Status / SLA",
  "supplierRequests.table.slaShow": "Show deadline date and time",
  "supplierRequests.table.slaHide": "Hide deadline date and time",
  "supplierRequests.table.col.turn": "With whom",
  "supplierRequests.table.col.nextAction": "Next action",
  "supplierRequests.table.col.sampling": "Sampling",
  "supplierRequests.table.col.deadline": "Deadline",
  "supplierRequests.table.col.openedAt": "Opened",
  "supplierRequests.table.col.firstAnswerAt": "First answer",
  "supplierRequests.table.col.lastAnswerAt": "Last answer",
  "supplierRequests.detail.answer.incoterm": "Delivery terms",
  "supplierRequests.chat.close": "Close the conversation",
  "supplierRequests.chat.empty":
    "No messages yet. Write below; you can attach a photo, PDF or Excel.",
  "supplierRequests.chat.placeholder": "Write a message",
  "supplierRequests.chat.closed":
    "Pre-order closed: the conversation is read-only.",
  "supplierRequests.timeline.title": "Interaction history",
  "supplierRequests.timeline.days": "{n} days",
  "supplierRequests.timeline.opened": "Pre-order opened: {n} pieces",
  "supplierRequests.timeline.answerYes": "Supplier answered: can do",
  "supplierRequests.timeline.answerYesOnBehalf":
    "Answer recorded by Wellmix: can do",
  "supplierRequests.timeline.answerNo": "Supplier answered: can't do",
  "supplierRequests.timeline.proposal": "Wellmix counter-offer",
  "supplierRequests.timeline.accept":
    "Counter-offer accepted: the values became the answer",
  "supplierRequests.timeline.counter": "New proposal from the supplier",
  "supplierRequests.timeline.reject":
    "Counter-offer declined: the previous answer stays",
  "supplierRequests.timeline.keep": "Wellmix keeps negotiating",
  "supplierRequests.detail.linked.title": "Linked Pre-orders ({n})",
  "supplierRequests.detail.linked.hint":
    "For the item and its alternatives (only Wellmix sees this). When one is approved, those in progress ask for an answer: keep negotiating or decline.",
  "supplierRequests.detail.linked.ask":
    "Pre-order no. {n} (alternative) was approved: keep negotiating this one or decline it?",
  "supplierRequests.detail.linked.askShort":
    "No. {n} approved: keep or decline?",
  "supplierRequests.detail.linked.keep": "Keep negotiating",
  "supplierRequests.detail.linked.decline": "Decline",
  "supplierRequests.detail.linked.notice.keep":
    "The Pre-order stays in negotiation.",
  "supplierRequests.detail.linked.notice.decline": "Linked Pre-order declined.",
  "supplierRequests.detail.linked.approvedAsk":
    'Approved. The linked Pre-orders in progress are waiting for your answer: keep negotiating or decline (see "Linked Pre-orders").',
  "supplierRequests.error.supplier_request_linked_nothing":
    "No approved linked Pre-order is waiting for an answer on this one.",
  "supplierRequests.timeline.message": "Message",
  "supplierRequests.timeline.file": "File sent",
  "supplierRequests.timeline.decided.approved": "Approved by Wellmix",
  "supplierRequests.timeline.decided.declined": "Declined by Wellmix",
  "supplierRequests.timeline.decided.cancelled": "Cancelled by Wellmix",
  "supplierRequests.timeline.productCreated": "Product created",
  "supplierRequests.timeline.productLinked": "Linked to an existing product",
  "supplierRequests.timeline.showcase": "Product released to the showcase",
  "supplierRequests.timeline.erp": "CODPROD checked in Sankhya",
  "supplierRequests.table.col.initial": "Initial terms (book)",
  "supplierRequests.table.col.final": "Final terms (last proposal)",
  "supplierRequests.table.col.cond.price": "Price",
  "supplierRequests.table.col.cond.currency": "Currency",
  "supplierRequests.table.col.cond.moq": "MOQ",
  "supplierRequests.table.col.cond.incoterm": "FOB/EXW",
  "supplierRequests.table.col.cond.leadTime": "Lead time (days)",
  "supplierRequests.col.finishedAt": "Finished on",
  "supplierRequests.col.finishedOnTime": "On time",
  "supplierRequests.col.nextAction": "Next action",
  "supplierRequests.col.purchaseOrder": "Purchase order",
  "supplierRequests.list.finishedLate": "Late",
  "supplierRequests.list.finishedOnTime": "Within SLA",
  "supplierRequests.table.col.cond.state": "Status",
  "supplierRequests.table.state.answer": "Supplier's offer",
  "supplierRequests.table.state.pending": "Counter-offer sent",
  "supplierRequests.table.state.accepted": "Accepted",
  "supplierRequests.table.state.rejected": "Declined",
  "supplierRequests.table.state.counter": "New proposal from the supplier",
  "supplierRequests.table.confirm": "Approve offer: {price}/pc",
  "supplierRequests.table.confirmHint.book":
    "Accepts the book offer as is: price, currency, minimum order and delivery.",
  "supplierRequests.table.confirmHint.proposal":
    "Accepts the Wellmix counter-offer as is.",
  "supplierRequests.table.confirmHint.own":
    "Your answer is already the offer in force.",
  "supplierRequests.table.renegotiate": "Renegotiate",
  "supplierRequests.table.renegotiateHint":
    "Change the conditions and send a counter-offer",
  "supplierRequests.table.renegotiateTitle": "Renegotiate · Pre-order no. {n}",
  "supplierRequests.table.renegotiateText":
    "The conditions in force are already filled in. Change what you want and send; the item stays under negotiation until Wellmix replies.",
  "supplierRequests.table.renegotiateSend": "Send counter-offer",
  "supplierRequests.table.refuse": "Decline offer",
  "supplierRequests.table.refuseHint.book":
    "Answers that you do not make this item.",
  "supplierRequests.table.refuseHint.proposal":
    "Declines the Wellmix counter-offer; your previous answer stands.",
  "supplierRequests.table.refuseHint.own":
    "Withdraws your answer: it will show that you do not make this item.",
  "supplierRequests.detail.offer.confirmed": "Offer confirmed.",
  "supplierRequests.detail.offer.refused": "Offer declined.",
  "supplierRequests.error.supplier_request_offer_changed":
    "The offer for this item changed since the screen was opened. Nothing was saved: check the current values and answer again.",
  "supplierRequests.table.col.packageType": "Package",
  "supplierRequests.table.col.measures": "Product size (cm)",
  "supplierRequests.table.col.capacity": "Capacity / size",
  "supplierRequests.table.col.masterCartonQty": "Pcs/master carton",
  "supplierRequests.table.col.innerQty": "Pcs/inner box",
  "supplierRequests.table.col.cbmPerCarton": "CBM/master carton (m³)",
  "supplierRequests.table.col.totalCartons": "Total master cartons",
  "supplierRequests.table.col.totalCbm": "Total volume (m³)",
  "supplierRequests.table.details": "More details",
  "supplierRequests.table.detailsNone": "No additional data for this item.",
  "supplierRequests.table.detail.productName": "Product name",
  "supplierRequests.table.detail.ncm": "NCM",
  "supplierRequests.table.detail.book": "Open the Book of this item",
  "supplierRequests.table.cbmFromMeasures":
    "No CBM informed: volume calculated from the item measurements.",
};

export const zh: typeof pt = {
  "supplierRequests.detail.createdNoLogin":
    "Pre-order 已发起。该供应商还没有门户账号：请创建账号以便其答复（见上方提示）。",
  "supplierRequests.noLogin.selection":
    "这些供应商没有门户账号：在创建登录之前，发给他们的 Pre-order 无人接收。",
  "supplierRequests.noLogin.request":
    "该供应商没有门户账号：无法查看或回复此 Pre-order。",
  "supplierRequests.noLogin.requestHint":
    "请在其登记中创建账号：登录后即可查看并答复此 Pre-order。答复由供应商本人提交，Wellmix 不能代为答复。",
  "nav.supplierRequests": "Pre-order",

  "supplierRequests.selection.title": "条目筛选",
  "supplierRequests.selection.subtitle":
    "所有 Book 的条目（包括草稿）。筛选、将多个供应商的条目分组、比较相似条目，并向最佳条目的供应商发起 Pre-order（Book 须已关闭）。",
  "supplierRequests.selection.search":
    "搜索任意字段（描述、编码、材质、供应商、产地…）",
  "supplierRequests.selection.searchPlaceholder": "例如：玻璃杯、保温瓶、350",
  "supplierRequests.selection.filter": "筛选",
  "supplierRequests.selection.clear": "清除",
  "supplierRequests.selection.count": "{n} 个条目",
  "supplierRequests.selection.truncated":
    "显示 {n} 个中的 {shown} 个。请细化搜索以查看其余条目。",
  "supplierRequests.selection.empty": "没有已关闭 Book 的条目符合搜索。",
  "supplierRequests.selection.noItems":
    "还没有已关闭的 Book。关闭一个 Book 后其条目会出现在这里。",
  "supplierRequests.selection.schemaMissing":
    "新数据表尚未发布到数据库（npm run appwrite:push）。",
  "supplierRequests.selection.best": "单件成本最低",
  "supplierRequests.selection.col.costPiece": "单件成本（预测）",
  "supplierRequests.selection.costHint":
    "单件成本：每件产品的成本，来自 Sankhya 的价格预测（与新申请相同的 API），在关闭 Book 时按条目的 NCM、重量、箱子、贸易条款、币种和价格请求。与客户支付的价格比较，以决定选中条目和备选。鼠标悬停在预测上可查看日期。",
  "supplierRequests.detail.chosenCost": "单件成本 {price}",
  "supplierRequests.selection.similar": "查看相似",
  "supplierRequests.selection.openAlone": "发起 Pre-order",
  "supplierRequests.selection.openAloneHint":
    "在“选择”标签中单独打开此商品，等同于只勾选它并点击“分组选择”，以继续 Pre-order",
  "supplierRequests.selection.tab.items": "项目",
  "supplierRequests.selection.tab.selection": "选择",
  "supplierRequests.selection.tab.blocks": "建议分组",
  "supplierRequests.selection.tab.requested": "已打开 Pre-order",
  "supplierRequests.selection.groupNone":
    "没有打开的比较分组。请在“建议分组”中打开一个分组，或在“项目”标签中组合项目。",
  "supplierRequests.selection.requestedEmpty": "没有已打开 Pre-order 的分组。",
  "supplierRequests.selection.blocks.allRequested":
    "这些筛选条件下的分组都已打开 Pre-order。",
  "supplierRequests.selection.pick": "分组",
  "supplierRequests.selection.pickAll": "全选本页",
  "supplierRequests.selection.pickHint":
    "此页签仅用于分组：勾选产品（逐个或勾选当前页全部，可配合筛选和搜索），然后点击“分组以便选择”。Pre-order 在“选择”页签中按分组发起。",
  "supplierRequests.selection.draftHint": "关闭该 Book 后才能为此项目发起请求",
  "supplierRequests.selection.filter.period": "Book 日期范围",
  "supplierRequests.selection.filter.supplier": "供应商",
  "supplierRequests.selection.filter.origin": "产地",
  "supplierRequests.selection.filter.all": "全部",
  "supplierRequests.selection.filter.status": "状态",
  "supplierRequests.selection.basket.count": "已勾选 {n} 个项目",
  "supplierRequests.selection.basket.group": "分组选择",
  "supplierRequests.selection.basket.clear": "清除",
  "supplierRequests.selection.basket.limit": "每组最多 {max} 个项目",
  "supplierRequests.selection.group.title":
    "选择分组：{n} 个项目，来自 {suppliers} 个供应商",
  "supplierRequests.selection.group.empty": "未找到该分组的项目。",
  "supplierRequests.selection.blocks.title": "建议分组",
  "supplierRequests.selection.blocks.hint":
    "来自筛选 Book 的名称相似项目。打开一个分组进行比较和选择。",
  "supplierRequests.selection.blocks.size": "{n} 个项目 · {suppliers} 个供应商",
  "supplierRequests.selection.blocks.more": "还有 {n} 个",
  "supplierRequests.selection.blocks.open": "比较并选择",
  "supplierRequests.selection.blocks.empty": "当前筛选下没有相似项目的分组。",
  "supplierRequests.selection.inRequest": "Pre-order 第 {n} 号",
  "supplierRequests.selection.col.choose": "选择",
  "supplierRequests.selection.col.alternative": "备选",
  "supplierRequests.selection.col.photo": "照片",
  "supplierRequests.selection.col.item": "条目",
  "supplierRequests.selection.col.supplier": "供应商",
  "supplierRequests.selection.col.booking": "Book",
  "supplierRequests.selection.col.price": "价格",
  "supplierRequests.selection.col.priceUsd": "价格（US$）",
  "supplierRequests.selection.col.moq": "MOQ",
  "supplierRequests.selection.col.box": "每箱数量",
  "supplierRequests.selection.col.cbm": "CBM",
  "supplierRequests.selection.col.size": "尺寸（cm）",
  "supplierRequests.selection.col.length": "长（cm）",
  "supplierRequests.selection.col.width": "宽（cm）",
  "supplierRequests.selection.col.height": "高（cm）",
  "supplierRequests.selection.col.capacity": "容量（ml 或尺寸）",
  "supplierRequests.selection.col.material": "材质",
  "supplierRequests.selection.col.factoryCode": "工厂编码",
  "supplierRequests.selection.col.color": "颜色 / 搭配",
  "supplierRequests.selection.col.origin": "产地",
  "supplierRequests.selection.col.bookStatus": "Book 状态",
  "supplierRequests.selection.col.bookDate": "Book 日期",
  "supplierRequests.selection.col.incoterm": "贸易术语",
  "supplierRequests.selection.col.master": "每外箱数量",
  "supplierRequests.selection.col.inner": "每内盒数量",
  "supplierRequests.selection.col.packaging": "包装",
  "supplierRequests.selection.col.sheetQty": "表格数量",
  "supplierRequests.selection.col.forecast": "价格预测",
  "supplierRequests.selection.col.situation": "状态",
  "supplierRequests.selection.form.title": "保存本组的选择",
  "supplierRequests.selection.form.body":
    "勾选胜出的产品（仅一个）并填写数量（件）。在 Wellmix 上传的 Book 中，“保存”会立即为每个变体 × 包装组合向 Book 的供应商打开一个 Pre-order。在合作伙伴发送的 Book 中，每个组合作为库存采购进入采购策略。",
  "supplierRequests.selection.form.quantity": "数量（件）",
  "supplierRequests.selection.form.quantityHint":
    "留空：使用选中条目的表格数量。",
  "supplierRequests.selection.form.needs": "Wellmix 对产品的要求",
  "supplierRequests.selection.form.needsHint":
    "颜色、包装、标志、调整……供应商会阅读这段文字。",
  "supplierRequests.selection.form.submit": "保存",
  "supplierRequests.selection.form.pending": "保存中…",
  "supplierRequests.list.empty": "还没有 Pre-order。",
  "supplierRequests.tabs.label": "Pre-order 状态",
  "supplierRequests.tabs.open": "协商中",
  "supplierRequests.tabs.closed": "已结束",
  "supplierRequests.tabs.emptyOpen": "没有协商中的 Pre-order。",
  "supplierRequests.tabs.emptyClosed": "还没有已结束的 Pre-order。",
  "supplierRequests.col.order": "订单",
  "supplierRequests.toOrder.missingProduct":
    "还有 {n} 个已批准的产品需要登记才能生成订单。",
  "supplierRequests.toOrder.waitingSample": "等待 {n} 个产品的样品批准。",
  "supplierRequests.col.answer": "回复",
  "jointConsulta.title": "联合 Pre-order 第 {n} 号",
  "jointConsulta.hint":
    "Pre-order（之后转为订单）按供应商和 Book 的品类归集。保存选择后，该产品将与下方产品一起进入此 Pre-order，直至转为订单。集装箱组合会把正在选择的产品与它们合并计算。",
  "jointConsulta.none":
    "该供应商和品类没有进行中的 Pre-order：该产品将新建 Pre-order。",
  "jointConsulta.open": "打开",
  "jointConsulta.product": "Pre-order 中的产品",
  "jointConsulta.situation": "状态",
  "jointConsulta.pieces": "件数",
  "jointConsulta.cartons": "箱数",
  "jointConsulta.cbm": "体积 (m³)",
  "supplierRequests.status.open": "待回复",
  "supplierRequests.status.answered": "已回复",
  "supplierRequests.status.approved": "已批准",
  "supplierRequests.status.declined": "已拒绝",
  "supplierRequests.status.cancelled": "已取消",
  "supplierRequests.answer.yes": "可以生产：{price}",
  "supplierRequests.answer.yesNoPrice": "可以生产",
  "supplierRequests.answer.no": "无法生产",
  "supplierRequests.answer.waiting": "等待供应商",

  "supplierRequests.detail.title": "Pre-order 第 {n} 号",
  "supplierRequests.detail.created":
    "Pre-order 已发起。已通知供应商，供应商在门户中回复。",
  "supplierRequests.detail.answered": "回复已记录。",
  "supplierRequests.detail.decided.approved":
    "Pre-order 已批准。请在下方“产品”区域创建产品或关联到已有产品。",
  "supplierRequests.detail.decided.declined": "Pre-order 已拒绝。",
  "supplierRequests.detail.decided.cancelled": "Pre-order 已取消。",
  "supplierRequests.detail.request": "正在谈判的内容",
  "supplierRequests.detail.negotiatedHint":
    "与负责人重新谈判后的数值；Book 的原值显示在旁边并划掉。",
  "supplierRequests.detail.alternativeCheaper": "比谈判价更便宜",
  "supplierRequests.detail.alternativeOpen": "为此项发起 Pre-order",
  "supplierRequests.detail.pieces": "{n} 件",
  "supplierRequests.detail.needs": "Wellmix 对产品的要求",
  "supplierRequests.detail.needsNone": "按条目现状即可，无其他要求。",
  "supplierRequests.detail.booking": "Book",
  "supplierRequests.detail.bookingOf": "Book 第 {n} 号 · {file}",
  "supplierRequests.detail.answer.none": "供应商尚未回复。",
  "supplierRequests.detail.answer.canDo": "能否按要求生产？",
  "supplierRequests.detail.answer.yes": "可以",
  "supplierRequests.detail.answer.no": "不可以",
  "supplierRequests.detail.answer.price": "单价",
  "supplierRequests.detail.answer.currency": "币种",
  "supplierRequests.detail.answer.moq": "最小起订量（件）",
  "supplierRequests.detail.answer.note": "备注",
  "supplierRequests.detail.answer.tradingCode": "您的产品编码 (Trading Code)",
  "supplierRequests.detail.answer.tradingCodeHint":
    "此产品在您目录中的编码，将出现在订单表上。",
  "supplierRequests.detail.answer.sent": "已发送",
  "supplierRequests.detail.answer.submit": "发送回复",
  "supplierRequests.detail.answer.pending": "正在发送…",
  "supplierRequests.detail.answer.change":
    "在 Wellmix 决定之前，您可以修改回复。",
  "supplierRequests.detail.decide.title": "Wellmix 的决定",
  "supplierRequests.detail.decide.waiting":
    "供应商答复之前，Wellmix 只能取消 Pre-order 或发送消息。批准或拒绝需在答复之后。",
  "supplierRequests.detail.decide.approved": "批准",
  "supplierRequests.detail.decide.declined": "拒绝",
  "supplierRequests.detail.decide.cancelled": "取消 Pre-order",
  "supplierRequests.detail.decide.note": "决定备注",
  "supplierRequests.detail.decide.at": "决定于 {date}",
  "supplierRequests.detail.alternatives": "备选（{n}）",
  "supplierRequests.detail.alternativesNone": "未保存备选条目。",
  "supplierRequests.detail.alternativesHint":
    "仅 Wellmix 可见：其他 Book 中的相似条目，用于比较或另行发起 Pre-order。",

  "supplierRequests.error.supplier_request_choose":
    "发起 Pre-order 前请勾选选中的条目。",
  "supplierRequests.error.supplier_request_lot_not_closed":
    "该条目的 Book 尚未关闭。请先关闭 Book 再发起 Pre-order。",
  "supplierRequests.error.supplier_request_no_supplier":
    "该条目的 Book 没有供应商。",
  "supplierRequests.error.supplier_invalid": "该条目的供应商已停用或不存在。",
  "supplierRequests.error.supplier_request_exists":
    "该条目已有进行中的 Pre-order。请打开现有 Pre-order。",
  "supplierRequests.error.supplier_request_qty_required":
    "表格中没有该条目的数量：请输入数量。",
  "supplierRequests.error.supplier_request_closed":
    "Wellmix 已对该 Pre-order 作出决定：回复不能再修改。",
  "supplierRequests.error.supplier_request_price_required":
    "如能生产，请填写单价。",
  "supplierRequests.error.supplier_request_decision_invalid":
    "该决定不适用于 Pre-order 的当前状态。",
  "supplierRequests.error.schema_outdated":
    "新数据表尚未发布到数据库（npm run appwrite:push）。",
  "supplierRequests.error.not_found": "未找到 Pre-order 或条目。",
  "supplierRequests.error.invalid_input":
    "有数值无法读取。请使用大于零的数字。",

  "supplierRequests.notify.open.subject": "Wellmix 新 Pre-order 第 {n} 号",
  "supplierRequests.notify.open.body":
    "Wellmix 想了解您是否能生产条目 {code}（{qty} 件）。请打开 Pre-order 第 {n} 号并回复。",
  "supplierRequests.notify.open.bodyMany":
    "Wellmix 想了解您是否能生产 {products} 个产品（共 {qty} 件）。请打开 Pre-order 第 {n} 号并逐个回复。",
  "supplierRequests.list.answered": "已回复 {n}/{total}",
  "supplierRequests.notify.answer.subject": "供应商已回复 Pre-order 第 {n} 号",
  "supplierRequests.notify.answer.yes":
    "供应商表示可以生产。请在 Pre-order 第 {n} 号中核对条件并作出决定。",
  "supplierRequests.notify.answer.no":
    "供应商表示无法满足 Pre-order 第 {n} 号的要求。",
  "supplierRequests.notify.approved.subject": "Pre-order 第 {n} 号已批准",
  "supplierRequests.notify.approved.body":
    "Wellmix 已批准 Pre-order 第 {n} 号。后续步骤将通过门户通知。",
  "supplierRequests.notify.declined.subject": "Pre-order 第 {n} 号已拒绝",
  "supplierRequests.notify.declined.body":
    "Wellmix 这次不会继续 Pre-order 第 {n} 号。",
  "supplierRequests.notify.cancelled.subject": "Pre-order 第 {n} 号已取消",
  "supplierRequests.notify.cancelled.body":
    "Wellmix 已取消 Pre-order 第 {n} 号。无需回复。",
  "supplierRequests.table.title": "本次 Pre-order 的产品",
  "supplierRequests.table.subtitle":
    "Wellmix 在此 Pre-order 中向您询问的 {n} 个产品",
  "supplierRequests.table.col.photo": "图片",
  "supplierRequests.table.col.item": "产品",
  "supplierRequests.table.col.quantity": "总件数",
  "supplierRequests.table.col.bookingPrice": "Book 价格",
  "supplierRequests.table.col.answer": "您的答复",
  "supplierRequests.table.col.status": "状态",
  "supplierRequests.table.col.actions": "操作",
  "supplierRequests.table.photo": "放大图片",
  "supplierRequests.table.photoOpen": "以原尺寸打开图片",
  "supplierRequests.table.noPhoto": "无图片",
  "supplierRequests.table.close": "关闭",
  "supplierRequests.table.needs": "Wellmix 需要",
  "supplierRequests.table.current": "本 Pre-order",
  "supplierRequests.table.proposalPending":
    "有还价等待您答复：请确认、重新议价或拒绝。",
  "supplierRequests.table.message": "留言",
  "supplierRequests.table.messageTitle": "给 Wellmix 的留言 · Pre-order {n} 号",
  "supplierRequests.table.messageText": "留言",
  "supplierRequests.table.send": "发送",
  "supplierRequests.table.sending": "发送中…",
  "supplierRequests.table.answer": "是 / 否",
  "supplierRequests.table.answerTitle": "最终答复 · Pre-order {n} 号",
  "supplierRequests.table.yes": "是，可以做",
  "supplierRequests.table.no": "不能做",
  "supplierRequests.table.open": "打开产品",
  "supplierRequests.table.back": "查看全部产品",
  "supplierRequests.selection.saved":
    "选择已保存。该组在下方显示为已解决，所选产品为绿色。尚未发送给供应商。",
  "supplierRequests.selection.opened": "已打开 {n} 个询问并发送给供应商。",
  "supplierRequests.selection.openFailed": "{n} 个未能打开，仍保持已保存：",
  "supplierRequests.selection.open.ready":
    "{n} 个已解决的组等待询问。只把每组所选产品发给供应商。",
  "supplierRequests.selection.open.none":
    "没有等待中的已解决组。请打开一个分组，比较并保存选择。",
  "supplierRequests.selection.open.marked": "为已勾选的打开询问",
  "supplierRequests.selection.open.all": "为全部打开询问（{n}）",
  "supplierRequests.selection.open.mark": "勾选以打开询问",
  "supplierRequests.selection.resolved": "已解决",
  "supplierRequests.selection.section.saved": "已解决，等待 Pre-order（{n}）",
  "supplierRequests.selection.section.pending": "待解决（{n}）",
  "supplierRequests.selection.section.requested": "已打开 Pre-order（{n}）",
  "supplierRequests.selection.requested": "询问 {n} 号已打开",
  "supplierRequests.selection.requestedNoLink": "询问已打开",
  "supplierRequests.selection.winner": "已选 · {qty} 件",
  "supplierRequests.selection.blocks.reopen": "重新选择",
  "supplierRequests.selection.blocks.sizeManual": "比较了 {n} 个产品",
  "supplierRequests.selection.requestedRow.chosen": "已选产品",
  "supplierRequests.selection.requestedRow.others": "已比较但未选中的产品",
  "supplierRequests.selection.requestedRow.none": "该组没有其他已比较的产品。",
  "supplierRequests.selection.requestedRow.gone":
    "该组还有 {n} 个产品已不在 Book 中。",
  "supplierRequests.error.selection_group_pick":
    "请至少勾选一个已解决的组，或使用全部打开按钮。",
  "supplierRequests.error.selection_group_none": "没有等待询问的已解决组。",
  "supplierRequests.table.subtitleWellmix":
    "此 Pre-order 中向该供应商询问的 {n} 个产品",
  "supplierRequests.table.hintWellmix":
    "每列一项信息。图标：给供应商留言、打开产品页面。答复由供应商通过门户提交。",
  "supplierRequests.table.hint":
    "每列一项信息。操作栏图标：给 Wellmix 留言、打开产品页面。",
  "supplierRequests.table.hintAnswers": "下一行逐项：",
  "supplierRequests.table.approve": "接受报价",
  "supplierRequests.table.approveTitle": "接受报价 · Pre-order {n} 号",
  "supplierRequests.table.refuseTitle": "拒绝报价 · Pre-order {n} 号",
  "supplierRequests.table.answerHint":
    "答复“是”时请填写单价。起订量和交货方式（FOB/EXW）一并提交；交期保持不变（可在产品页面修改）。",
  "supplierRequests.table.proposalPendingWellmix": "还价等待供应商答复。",
  "supplierRequests.table.late": "已超时",
  "supplierRequests.table.onTime": "未超时",
  "supplierRequests.table.canDoYes": "可以做",
  "supplierRequests.table.canDoNo": "不能做",
  "supplierRequests.table.canDoWaiting": "等待中",
  "supplierRequests.table.col.number": "编号",
  "supplierRequests.table.col.factoryCode": "工厂货号",
  "supplierRequests.table.col.itemNumber": "项目号",
  "supplierRequests.table.col.material": "材质",
  "supplierRequests.table.col.bookingMoq": "Book 起订量",
  "supplierRequests.table.col.bookingCurrency": "币种",
  "supplierRequests.table.col.bookingIncoterm": "Book 交货方式",
  "supplierRequests.table.col.needs": "Wellmix 需要",
  "supplierRequests.table.col.canDo": "能做？",
  "supplierRequests.table.col.sla": "SLA",
  "supplierRequests.table.col.statusSla": "状态 / SLA",
  "supplierRequests.table.slaShow": "显示截止日期和时间",
  "supplierRequests.table.slaHide": "隐藏截止日期和时间",
  "supplierRequests.table.col.turn": "当前负责方",
  "supplierRequests.table.col.nextAction": "下一步操作",
  "supplierRequests.table.col.sampling": "打样",
  "supplierRequests.table.col.deadline": "期限",
  "supplierRequests.table.col.openedAt": "开单时间",
  "supplierRequests.table.col.firstAnswerAt": "首次答复",
  "supplierRequests.table.col.lastAnswerAt": "最近答复",
  "supplierRequests.detail.answer.incoterm": "交货方式",
  "supplierRequests.chat.close": "关闭对话",
  "supplierRequests.chat.empty":
    "还没有消息。请在下方输入；可附图片、PDF 或 Excel。",
  "supplierRequests.chat.placeholder": "输入消息",
  "supplierRequests.chat.closed": "Pre-order 已结束：对话仅供查看。",
  "supplierRequests.timeline.title": "互动记录",
  "supplierRequests.timeline.days": "{n} 天",
  "supplierRequests.timeline.opened": "开单：{n} 件",
  "supplierRequests.timeline.answerYes": "供应商答复：可以做",
  "supplierRequests.timeline.answerYesOnBehalf": "Wellmix 登记的答复：可以做",
  "supplierRequests.timeline.answerNo": "供应商答复：不能做",
  "supplierRequests.timeline.proposal": "Wellmix 还价",
  "supplierRequests.timeline.accept": "接受还价：数值成为答复",
  "supplierRequests.timeline.counter": "供应商新报价",
  "supplierRequests.timeline.reject": "拒绝还价：保留之前的答复",
  "supplierRequests.timeline.keep": "Wellmix 继续谈判",
  "supplierRequests.detail.linked.title": "关联 Pre-order（{n}）",
  "supplierRequests.detail.linked.hint":
    "该商品及其备选的 Pre-order（仅 Wellmix 可见）。批准其中一个后，进行中的 Pre-order 需要答复：继续谈判或拒绝。",
  "supplierRequests.detail.linked.ask":
    "Pre-order {n} 号（备选）已批准：继续谈判此 Pre-order 还是拒绝？",
  "supplierRequests.detail.linked.askShort": "{n} 号已批准：继续还是拒绝？",
  "supplierRequests.detail.linked.keep": "继续谈判",
  "supplierRequests.detail.linked.decline": "拒绝",
  "supplierRequests.detail.linked.notice.keep": "该 Pre-order 继续谈判。",
  "supplierRequests.detail.linked.notice.decline": "关联 Pre-order 已拒绝。",
  "supplierRequests.detail.linked.approvedAsk":
    "已批准。进行中的关联 Pre-order 正在等待您的答复：继续谈判或拒绝（见“关联 Pre-order”）。",
  "supplierRequests.error.supplier_request_linked_nothing":
    "没有已批准的关联 Pre-order 在等待此 Pre-order 的答复。",
  "supplierRequests.timeline.message": "消息",
  "supplierRequests.timeline.file": "已发送文件",
  "supplierRequests.timeline.decided.approved": "Wellmix 已批准",
  "supplierRequests.timeline.decided.declined": "Wellmix 已拒绝",
  "supplierRequests.timeline.decided.cancelled": "Wellmix 已取消",
  "supplierRequests.timeline.productCreated": "已创建产品",
  "supplierRequests.timeline.productLinked": "已关联现有产品",
  "supplierRequests.timeline.showcase": "产品已上架展示",
  "supplierRequests.timeline.erp": "已在 Sankhya 核对 CODPROD",
  "supplierRequests.table.col.initial": "初始条件（Book）",
  "supplierRequests.table.col.final": "最终条件（最近报价）",
  "supplierRequests.table.col.cond.price": "价格",
  "supplierRequests.table.col.cond.currency": "币种",
  "supplierRequests.table.col.cond.moq": "起订量",
  "supplierRequests.table.col.cond.incoterm": "FOB/EXW",
  "supplierRequests.table.col.cond.leadTime": "交期（天）",
  "supplierRequests.col.finishedAt": "完成时间",
  "supplierRequests.col.finishedOnTime": "是否按时",
  "supplierRequests.col.nextAction": "下一步操作",
  "supplierRequests.col.purchaseOrder": "采购订单",
  "supplierRequests.list.finishedLate": "超时",
  "supplierRequests.list.finishedOnTime": "在 SLA 内",
  "supplierRequests.table.col.cond.state": "状态",
  "supplierRequests.table.state.answer": "供应商报价",
  "supplierRequests.table.state.pending": "已发出还价",
  "supplierRequests.table.state.accepted": "已接受",
  "supplierRequests.table.state.rejected": "已拒绝",
  "supplierRequests.table.state.counter": "供应商新报价",
  "supplierRequests.table.confirm": "接受报价：{price}/件",
  "supplierRequests.table.confirmHint.book":
    "按原样接受 Book 报价：价格、币种、起订量和交货方式。",
  "supplierRequests.table.confirmHint.proposal": "按原样接受 Wellmix 的还价。",
  "supplierRequests.table.confirmHint.own": "您的答复已是当前有效报价。",
  "supplierRequests.table.renegotiate": "重新议价",
  "supplierRequests.table.renegotiateHint": "修改条件并发出还价",
  "supplierRequests.table.renegotiateTitle": "重新议价 · Pre-order {n} 号",
  "supplierRequests.table.renegotiateText":
    "当前有效条件已填好。修改后发送；在 Wellmix 答复前，该产品保持议价中。",
  "supplierRequests.table.renegotiateSend": "发送还价",
  "supplierRequests.table.refuse": "拒绝报价",
  "supplierRequests.table.refuseHint.book": "答复不做此产品。",
  "supplierRequests.table.refuseHint.proposal":
    "拒绝 Wellmix 的还价；保留您之前的答复。",
  "supplierRequests.table.refuseHint.own": "撤回您的答复：将显示不做此产品。",
  "supplierRequests.detail.offer.confirmed": "报价已确认。",
  "supplierRequests.detail.offer.refused": "报价已拒绝。",
  "supplierRequests.error.supplier_request_offer_changed":
    "打开页面后，此产品的报价已变更。未保存任何内容：请核对当前数值后重新答复。",
  "supplierRequests.table.col.packageType": "包装",
  "supplierRequests.table.col.measures": "产品尺寸（cm）",
  "supplierRequests.table.col.capacity": "容量 / 尺寸",
  "supplierRequests.table.col.masterCartonQty": "每外箱件数",
  "supplierRequests.table.col.innerQty": "每内盒件数",
  "supplierRequests.table.col.cbmPerCarton": "每外箱CBM（m³）",
  "supplierRequests.table.col.totalCartons": "外箱总数",
  "supplierRequests.table.col.totalCbm": "总体积（m³）",
  "supplierRequests.table.details": "更多详情",
  "supplierRequests.table.detailsNone": "此产品没有补充信息。",
  "supplierRequests.table.detail.productName": "产品名称",
  "supplierRequests.table.detail.ncm": "NCM",
  "supplierRequests.table.detail.book": "打开此产品的 Book",
  "supplierRequests.table.cbmFromMeasures": "未填写CBM：体积按产品尺寸计算。",
};
