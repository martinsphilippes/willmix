/**
 * Booking por planilha (docs/BOOKING.md, "Booking por planilha"): a lista
 * dos bookings, a importação da planilha e o detalhamento com os itens.
 * Mesmas chaves em pt, en e zh.
 */
export const pt = {
  "bookingLots.title": "Book",
  "bookingLots.partner.subtitle":
    "Os books da sua empresa: os que ela lançou e os que a Wellmix carregou em nome dela.",
  "bookingLots.partner.empty":
    "Nenhum book da sua empresa ainda. Quando a Wellmix carregar uma planilha sua, ela aparece aqui.",
  "bookingLots.partner.lot": "Book nº {n}",
  "bookingLots.partner.col.line": "Nº da linha",
  "bookingLots.partner.col.name": "Nome do item",
  "bookingLots.partner.col.sku": "SKU / Código da fábrica",
  "bookingLots.partner.col.price": "Valor",
  "bookingLots.partner.col.currency": "Moeda",
  "bookingLots.partner.col.incoterm": "FOB/EXW",
  "bookingLots.partner.col.moq": "MOQ",
  "bookingLots.partner.col.master": "Peças por caixa master",
  "bookingLots.partner.col.inner": "Peças por caixa inner",
  "bookingLots.partner.col.cbm": "CBM",
  "bookingLots.partner.col.length": "Comprimento (cm)",
  "bookingLots.partner.col.width": "Largura (cm)",
  "bookingLots.partner.col.height": "Altura (cm)",
  "bookingLots.partner.col.capacity": "Capacidade (ml)",
  "bookingLots.partner.col.size": "Tamanho",
  "bookingLots.partner.col.colors": "Cor(es)",
  "bookingLots.partner.col.material": "Material",
  "bookingLots.partner.col.package": "Embalagem",
  "bookingLots.partner.items": "Itens do book ({n})",
  "bookingLots.partner.noItems": "Este book não tem itens.",
  "bookingLots.partner.emptyLaunch":
    'Nenhum book da sua empresa ainda. Use "Lançar book" para enviar a planilha do primeiro.',
  "bookingLots.partner.launch": "Lançar book",
  "bookingLots.partner.launch.subtitle":
    "Envie a planilha do seu book. Depois você confere os campos na tela e envia para a Wellmix conferir.",
  "bookingLots.partner.launch.after":
    'Depois de carregar, todos os campos aparecem na tela, já preenchidos, para você conferir e corrigir. A Wellmix só recebe o book quando você apertar "Enviar para Wellmix Conferir".',
  "bookingLots.partner.unsent": "Novo book (não enviado)",
  "bookingLots.partner.unsentHint":
    'Há book em preenchimento que ainda não foi enviado. A Wellmix só o recebe depois de você apertar "Enviar para Wellmix Conferir".',
  "bookingLots.partner.loaded":
    'Planilha carregada. Confira os campos abaixo, corrija o que precisar e aperte "Enviar para Wellmix Conferir".',
  "bookingLots.partner.preparingHint":
    'Este book ainda não foi enviado. Confira os campos e aperte "Enviar para Wellmix Conferir": a Wellmix só o recebe depois disso.',
  "bookingLots.partner.editHint":
    "Tudo veio da planilha e pode ser corrigido aqui: cada campo grava ao sair dele. Com * os que a Wellmix precisa para fechar o book.",
  "bookingLots.partner.blanks":
    "{n} campo(s) com * em branco, destacado(s) em amarelo.",
  "bookingLots.partner.send": "Enviar para Wellmix Conferir",
  "bookingLots.partner.sending": "Enviando…",
  "bookingLots.partner.sendHint":
    "Depois de enviar, a Wellmix confere e analisa o book, e você passa a só consultar.",
  "bookingLots.partner.sendConfirmBlanks":
    "Ainda há {n} campo(s) com * em branco. Enviar assim mesmo?",
  "bookingLots.partner.sent":
    "Book nº {n} enviado. A Wellmix foi avisada e vai conferir.",
  "bookingLots.partner.discard": "Descartar",
  "bookingLots.partner.discardConfirm":
    "Descartar este book? A planilha carregada e as correções feitas aqui serão apagadas. Nada foi enviado à Wellmix.",
  "bookingLots.partner.discarded":
    "Book descartado. Nada foi enviado à Wellmix.",
  "bookingLots.error.booking_partner_sent":
    "Este book já foi enviado para a Wellmix. Para corrigir ou cancelar, fale com a Wellmix.",
  "bookingLots.partner.status.preparing": "Em preenchimento: falta enviar",
  "bookingLots.partner.status.draft": "Em conferência na Wellmix",
  "bookingLots.partner.status.closed": "Conferido pela Wellmix",
  "bookingLots.notify.launched.subject": "Book nº {n} lançado por um parceiro",
  "bookingLots.notify.launched.body":
    "{partner} lançou o book ({items} itens, {file}). Confira, complete o que faltar e feche para analisar.",
  "bookingLots.error.booking_launch_limit":
    "Sua empresa já lançou muitos books nas últimas 24 horas. Tente mais tarde ou fale com a Wellmix.",
  "bookingLots.subtitle":
    "Planilhas de book dos fornecedores. Suba a planilha, confira fornecedor, data e itens e feche: a API de preço do Sankhya prevê todos os itens.",
  "bookingLots.import": "Importar book",
  "bookingLots.search": "Buscar em qualquer coluna",
  "bookingLots.searchPlaceholder": "Fornecedor, origem, nº, planilha, status…",
  "bookingLots.count": "{n} de {total} books",
  "bookingLots.empty":
    "Nenhum book carregado ainda. Clique em Importar book para subir a primeira planilha.",
  "bookingLots.folders.root": "Suppliers",
  "bookingLots.folders.hint":
    "Os books em pastas por Supplier. A busca procura em todas as pastas.",
  "bookingLots.folders.all": "Ver todos numa lista",
  "bookingLots.folders.allTitle": "Todos os books",
  "bookingLots.folders.none": "Sem Supplier",
  "bookingLots.folders.count": "{n} books",
  "bookingLots.folders.one": "1 book",
  "bookingLots.folders.items": "{n} itens",
  "bookingLots.folders.drafts": "{n} em rascunho",
  "bookingLots.folders.last": "Último: {date}",
  "bookingLots.noMatch": "Nenhum book com esse texto.",
  "bookingLots.schemaMissing":
    "As tabelas do book ainda não foram publicadas no banco. Até lá não dá para subir planilhas.",
  "bookingLots.sortBy": "Ordenar por {col}",
  "bookingLots.col.number": "Nº",
  "bookingLots.col.status": "Status",
  "bookingLots.col.origin": "Origem",
  "bookingLots.col.supplier": "Supplier",
  "bookingLots.col.date": "Data da visita",
  "bookingLots.col.fileName": "Planilha",
  "bookingLots.col.itemCount": "Itens",
  "bookingLots.col.pendingItems": "Incompletos",
  "bookingLots.col.viable": "Previsão",
  "bookingLots.col.owner": "Responsável",
  "bookingLots.col.createdAt": "Carregado em",
  "bookingLots.status.preparing": "Em preenchimento (parceiro)",
  "bookingLots.status.draft": "Rascunho",
  "bookingLots.status.closed": "Fechado",
  "bookingLots.status.in_progress": "Em andamento",
  "bookingLots.status.done": "Concluído",
  "bookingLots.status.cancelled": "Cancelado",
  "bookingLots.supplierSheet": "Da planilha: {name}",

  "bookingLots.import.title": "Importar book",
  "bookingLots.import.subtitle":
    "Planilha de book de um fornecedor. As colunas conhecidas são lidas; as outras ficam guardadas nos itens como informação. Nenhum produto é criado.",
  "bookingLots.import.form": "Planilha do book",
  "bookingLots.import.file": "Arquivo",
  "bookingLots.import.fileHint": "Excel (.xlsx ou .xls), até 80 itens.",
  "bookingLots.import.currency": "Moeda quando a planilha não diz",
  "bookingLots.import.currencyHint":
    "Vale para os preços sem moeda na coluna nem no cabeçalho.",
  // Card "Planilha do book" da Wellmix, versão compacta (dono, 24/11/2026).
  "bookingLots.import.currencyDefault": "Moeda padrão",
  "bookingLots.import.currencyDefaultHint":
    "Aplicada apenas aos preços sem moeda na coluna ou no cabeçalho.",
  "bookingLots.import.currencyDefaultNote":
    "Moeda padrão: aplicada apenas aos preços sem moeda na coluna ou no cabeçalho.",
  "bookingLots.import.currencyInfo": "Sobre a moeda padrão",
  "bookingLots.import.fileHintCompact":
    "Excel (.xlsx ou .xls), até 80 itens. Até 10 planilhas por importação, reunidas em um único book.",
  "bookingLots.import.urlLabelCompact": "Ou link do Google Sheets",
  "bookingLots.import.urlHintCompact":
    "Compartilhe como “Qualquer pessoa com o link” (Leitor). O portal baixa a planilha na hora; sem esse acesso, o Google não a entrega. Fotos podem não ser importadas. Se houver arquivo e link, será usado o arquivo.",
  "bookingLots.import.itemTypeHintCompact":
    "Ex.: vidro, plástico, utilidades. Use o mesmo nome dos books do mesmo tipo.",
  "bookingLots.import.itemTypeHintPrefix": "Tipo de item:",
  "bookingLots.import.submit": "Importar book",
  "bookingLots.import.submitting": "Buscando as fotos…",
  "bookingLots.import.columns.title": "Colunas lidas",
  "bookingLots.import.columns.body":
    "Fornecedor (nome, nº da loja, telefone e cidade), data, product number list, SKU/factory item code e description. Com * os obrigatórios para fechar o book: FOB/EXW*, coin US$/RMB*, price*, qty/box*, N.W./pc*, G.W./pc*, CBM*, size (cm) length*, width* e height*, capacity (ml)*, package*, material* e MOQ*. Qty/inner é opcional.",
  "bookingLots.import.columns.extra":
    "Também são guardados: color assortment, function/battery/110/220, purchase schedule, departure interval in days, purchase qty in pcs, foto e supplier business card, e qualquer outra coluna da planilha (só como informação, fora da tela).",
  "bookingLots.import.after":
    "Depois de importar, o book abre em rascunho: confira o fornecedor e a data da visita estimados, complete os itens e feche.",

  "bookingLots.detail.title": "Book nº {n}",
  "bookingLots.detail.headingSupplier": "Book do Fornecedor {name}",
  "bookingLots.detail.headingSupplierNone": "Fornecedor não informado",
  "bookingLots.detail.headingFactory": "Informações lançadas da Fábrica {name}",
  "bookingLots.detail.headingFactoryNone": "Fábrica não informada",
  "bookingLots.detail.created":
    "Book carregado com {n} itens. Confira o fornecedor e a data da visita, que vieram da planilha, e complete os itens.",
  "bookingLots.detail.closed":
    "Book fechado. A previsão de preço de cada item está sendo pedida ao Sankhya.",
  "bookingLots.detail.moved": "Status alterado.",
  "bookingLots.detail.saved": "Observação salva.",
  "bookingLots.detail.supplierCreated":
    "Fornecedor cadastrado e ligado a este book.",
  "bookingLots.detail.header": "Dados do book",
  "bookingLots.detail.status": "Status",
  "bookingLots.detail.origin": "Origem",
  "bookingLots.detail.originHint": "Cidade da fábrica.",
  "bookingLots.detail.supplier": "Fábrica",
  "bookingLots.detail.supplierField": "Fábrica do book",
  "bookingLots.detail.supplierSearch": "Digite para buscar a fábrica",
  "bookingLots.detail.supplierNoMatch": "Nenhuma fábrica encontrada",
  "bookingLots.detail.supplierNone": "Sem fábrica",
  "bookingLots.detail.date": "Data da visita",
  "bookingLots.detail.dateField": "Data da visita",
  "bookingLots.detail.dateSheet": "Da planilha: {date}",
  "bookingLots.detail.file": "Planilha",
  "bookingLots.detail.owner": "Responsável",
  "bookingLots.detail.items": "Itens",
  "bookingLots.detail.note": "Observação",
  "bookingLots.detail.noteSave": "Salvar observação",
  "bookingLots.detail.suggest.title": "Fábrica da planilha sem cadastro",
  "bookingLots.detail.suggest.body":
    "Confira os dados que vieram da planilha e cadastre. Ela entra em Parceiros como Factory, sem login, e passa a ser a fábrica deste book.",
  "bookingLots.detail.suggest.name": "Nome",
  "bookingLots.detail.suggest.store": "Nº da loja",
  "bookingLots.detail.suggest.phone": "Telefone",
  "bookingLots.detail.suggest.city": "Cidade",
  "bookingLots.detail.suggest.country": "País",
  "bookingLots.detail.suggest.submit": "Cadastrar e usar neste book",
  "bookingLots.detail.suggest.pending": "Cadastrando…",
  "bookingLots.detail.itemsTitle": "Itens ({n})",
  "bookingLots.detail.itemsHint":
    "Cada campo grava sozinho ao sair dele (ou no Enter). * obrigatório para fechar.",
  "bookingLots.detail.itemsLocked": "Book {status}: os itens não mudam mais.",
  "bookingLots.detail.pending": "Falta para fechar: {list}.",
  "bookingLots.detail.ready": "Tudo preenchido: o book pode ser fechado.",
  "bookingLots.pending.supplier": "a fábrica",
  "bookingLots.pending.date": "a data da visita",
  "bookingLots.pending.items": "itens incompletos ({n})",
  "bookingLots.pending.noItems": "itens",
  "bookingLots.pending.manufacturer": "a conferência do fabricante ({n} itens)",
  "bookingLots.pending.bookSupplier": "o Supplier",
  "bookingLots.pending.factoryAuth": "a autorização da Factory",
  "bookingLots.pending.supplierLogin": "o login do Supplier",
  "bookingLots.detail.close.title": "Fechar o book",
  "bookingLots.detail.close.body":
    "Ao fechar, cada item vai à API de preço do Sankhya (a mesma da Nova solicitação) com o NCM e a ficha do item, e o book deixa de ser editável.",
  "bookingLots.detail.close.submit": "Fechar e analisar",
  "bookingLots.detail.close.pending": "Analisando…",
  "bookingLots.detail.move": "Mudar status",
  "bookingLots.detail.moveTo": "Novo status",
  "bookingLots.detail.moveSubmit": "Mudar",
  "bookingLots.detail.extra": "Outras colunas guardadas: {list}",

  "bookingLots.item.col.position": "#",
  "bookingLots.item.col.photo": "Foto",
  "bookingLots.item.col.itemNumber": "Nº do item",
  "bookingLots.item.col.factoryItemCode": "SKU / código da fábrica",
  "bookingLots.item.col.description": "Descrição",
  "bookingLots.item.col.incoterm": "FOB/EXW",
  "bookingLots.item.col.currency": "Moeda (US$/RMB)",
  "bookingLots.item.col.price": "Preço",
  "bookingLots.item.col.masterCartonQty": "Qtd/caixa",
  "bookingLots.item.col.innerQty": "Qtd/inner",
  "bookingLots.item.col.netWeightPcKg": "Peso líq./pç (kg)",
  "bookingLots.item.col.grossWeightPcKg": "Peso bruto/pç (kg)",
  "bookingLots.item.col.cbmPerCarton": "CBM",
  "bookingLots.item.col.lengthCm": "Comprimento (cm)",
  "bookingLots.item.col.widthCm": "Largura (cm)",
  "bookingLots.item.col.heightCm": "Altura (cm)",
  "bookingLots.item.col.capacityMl": "Capacidade (ml ou tamanho)",
  "bookingLots.item.col.packageType": "Embalagem",
  "bookingLots.item.col.material": "Material",
  "bookingLots.item.col.moq": "MOQ",
  "bookingLots.item.col.productName": "Nome",
  "bookingLots.item.col.colorAssortment": "Cores",
  "bookingLots.item.col.powerDetail": "Função / bateria / 110 / 220",
  "bookingLots.item.noPower": "Sem energia: preencher com N/A",
  "bookingLots.item.col.video": "Vídeo",
  "bookingLots.video.add": "+ Vídeo",
  "bookingLots.video.open": "Ver vídeo",
  "bookingLots.video.replace": "Trocar",
  "bookingLots.video.remove": "Tirar",
  "bookingLots.video.preparing": "Preparando o vídeo… {percent}%",
  "bookingLots.video.uploading": "Enviando o vídeo… {percent}%",
  "bookingLots.video.notVideo": "Escolha um arquivo de vídeo.",
  "bookingLots.video.tooBig":
    "O vídeo passa de 50 MB e o aparelho não conseguiu reduzir. Grave um vídeo mais curto.",
  "bookingLots.video.tooLong": "Vídeo longo demais: grave até {minutes} min.",
  "bookingLots.video.failed": "O vídeo não foi enviado. Tente de novo.",
  "bookingLots.video.missing":
    "Este book exige o vídeo de cada item: faltam {n}. Sem eles, o book não é enviado nem fechado.",
  "bookingLots.error.booking_video_required":
    "Falta o vídeo de algum item: este book exige o vídeo de cada item (Configurações → Book e Pre-order).",
  "bookingLots.settings.videoRequired":
    "Vídeo obrigatório em cada item do book",
  "bookingLots.settings.videoRequiredHint":
    "Ligada, o parceiro não envia e a Wellmix não fecha o book sem o vídeo de todos os itens. Vale só para os books que subirem depois de ligada; desligada, nenhum book exige.",
  "bookingLots.settings.videoRequiredSince":
    "Ligada desde {date}: vale para os books que subiram desde então.",
  "bookingLots.item.col.purchaseSchedule": "Programação de compra",
  "bookingLots.item.col.departureIntervalDays": "Intervalo de saída (dias)",
  "bookingLots.item.col.purchaseQty": "Qtd de compra (pç)",
  "bookingLots.item.col.plannedQty": "Peças planejadas (TT PCS)",
  "bookingLots.item.col.analysis": "Previsão de preço",
  "bookingLots.item.col.check": "Conferência",
  "bookingLots.item.edit": "{field} do item {n}",
  "bookingLots.item.missing": "Falta: {list}",
  "bookingLots.item.complete": "Completo",
  "bookingLots.item.card": "Cartão",
  "bookingLots.photos.add": "Carregar fotos do item",
  "bookingLots.photos.pending": "Enviando…",
  "bookingLots.photos.uploading": "Enviando… {percent}%",
  "bookingLots.photos.failed": "Falha no envio da foto",
  "bookingLots.photos.manage":
    "Fotos do item ({n}): abrir, trocar a principal ou tirar",
  "bookingLots.photos.title": "Fotos do item {item}",
  "bookingLots.photos.close": "Fechar",
  "bookingLots.photos.open": "Abrir a foto",
  "bookingLots.photos.main": "Principal · na balança",
  "bookingLots.photos.makeMain": "Tornar principal",
  "bookingLots.photos.remove": "Tirar do item",
  "bookingLots.photos.removeHint":
    "A foto sai do item; o arquivo continua guardado.",
  "bookingLots.photos.limit":
    "Até {max} fotos por item. A principal (a primeira carregada) é a foto na balança: aparece na tabela, segue para a seleção e, no produto, entra como foto na balança, que o cliente nunca vê.",
  "bookingLots.photos.reload": "Buscar as fotos na planilha",
  "bookingLots.photos.reloadPending": "Buscando as fotos…",
  "bookingLots.photos.reloadHint":
    "{n} item(ns) sem foto. Leia novamente a planilha inserida e acrescente as fotos que ainda faltam em cada item. As fotos de outras colunas entram como fotos adicionais. Os demais dados do book não mudam.",
  "bookingLots.photos.reloadHintAll":
    "Leia novamente a planilha inserida e acrescente as fotos que ainda faltam em cada item. As fotos de outras colunas entram como fotos adicionais. Os demais dados do book não mudam.",
  "bookingLots.photos.reloaded":
    "Fotos buscadas na planilha: {photos} foto(s) acrescentada(s) em {filled} item(ns).",
  "bookingLots.photos.reloadedNone":
    "A planilha não tem foto que os itens ainda não tenham. O que faltar, carregue pelo + na coluna Foto.",
  "bookingLots.photos.reloadedFailed": "{n} planilha(s) não abriram.",
  "bookingLots.error.booking_item_photos_max":
    "O item já tem o máximo de fotos. Tire alguma antes de carregar mais.",
  "bookingLots.error.photo_required": "Escolha ao menos uma foto.",
  "bookingLots.error.mime":
    "Formato não aceito: envie uma imagem (JPEG, PNG ou WebP).",
  "bookingLots.error.too_large": "A foto passa do tamanho máximo (50 MB).",
  "bookingLots.item.missingData": "Faltou: {list}",

  "bookingLots.partner.title": "Fornecedor",
  "bookingLots.partner.supplier": "Sem Supplier",
  "bookingLots.partner.hint":
    "O Supplier: as Pre-orders dos itens deste book vão para ele, e o book só fecha com ele e com o login dele. A fábrica só age com autorização da Wellmix.",
  "bookingLots.partner.search": "Digite para buscar o fornecedor",
  "bookingLots.partner.noMatch": "Nenhum fornecedor encontrado",
  "bookingLots.error.booking_partner_invalid":
    "Escolha um parceiro ativo: fornecedor, Supplier/Trading, Factory, GP ou outro tipo com login.",
  "bookingLots.error.supplier_required":
    "Escolha o fornecedor do book (ou cadastre o da planilha) antes de fechar.",
  "bookingLots.error.booking_date_required":
    "Informe a data da visita antes de fechar.",
  "bookingLots.error.booking_items_incomplete":
    "Há itens com campos obrigatórios vazios. Complete os campos marcados em cada item e feche de novo.",
  "bookingLots.incomplete.count":
    "{n} item(ns) incompleto(s). Toque num campo para ir até ele na tabela:",
  "bookingLots.incomplete.line": "Linha {n}",
  "bookingLots.incomplete.go": "Ir para o campo {field}: {item}",
  "bookingLots.incomplete.done":
    "Todos os itens estão completos. Clique em “{action}” para fechar o book.",
  "bookingLots.error.booking_lot_locked":
    "Este book não está mais em rascunho: os dados não mudam.",
  "bookingLots.error.booking_item_invalid":
    "Valor que não dá para ler. Use número maior que zero, FOB ou EXW, e USD, RMB, BRL ou EUR.",
  "bookingLots.error.booking_gross_not_above_net":
    "O peso bruto tem que ser maior que o peso líquido do item.",
  "bookingLots.error.booking_gross_formula":
    "Fórmula do peso bruto: use =*1,07 (o peso líquido vezes o número), com o peso líquido do item preenchido.",
  "bookingLots.item.grossFormulaHint":
    "Aceita a fórmula =*1,07: o peso líquido do item vezes o número.",
  "bookingLots.error.supplier_invalid":
    "Fornecedor inexistente ou inativo. Escolha outro da lista.",
  "bookingLots.error.supplier_name_required": "Informe o nome do fornecedor.",
  "bookingLots.error.booking_date_invalid": "Data inválida.",
  "bookingLots.error.booking_lot_move_invalid":
    "Esse status não pode vir depois do atual.",
  "bookingLots.error.booking_lot_not_closed":
    "Só um book fechado tem análise para refazer.",
  "bookingLots.error.schema_outdated":
    "As tabelas do book ainda não foram publicadas no banco.",
  // Preenchimento em massa (dono, 16/11/2026): as caixas das linhas, os
  // campos acima das colunas e o "Carregar".
  "bookingLots.bulk.hint":
    "Para várias linhas de uma vez: preencha o campo acima da coluna e aperte Carregar (ou Enter). Sem nenhuma linha marcada, o valor vai para todas; com linhas marcadas, só para elas. Seta para baixo e para cima mudam de linha.",
  "bookingLots.bulk.selectAll": "Marcar ou desmarcar todas as linhas",
  "bookingLots.bulk.selectRow": "Marcar a linha {n}",
  "bookingLots.bulk.field": "{field} para várias linhas",
  "bookingLots.bulk.load": "Carregar",
  "bookingLots.bulk.loading": "Gravando…",
  "bookingLots.bulk.selected": "Marcadas: {n}",
  "bookingLots.bulk.disabled":
    "Preencha um campo acima das colunas com um valor válido.",
  "bookingLots.bulk.invalid": "Valor inválido",
  "bookingLots.bulk.updated": "Itens atualizados: {n}.",
  "bookingLots.bulk.failed": "Não foram salvos: {list}.",
  "bookingLots.bulk.failedGroup": "{rows} ({field}: {message})",
  "bookingLots.bulk.row": "linha {n}",
  "bookingLots.bulk.refused": "Nada foi salvo: {message}",
  "bookingLots.bulk.offline":
    "Sem conexão com o portal: nada foi salvo. Tente de novo.",
  "bookingLots.bulk.retry": "Tentar de novo",
  "bookingLots.bulk.close": "Fechar o aviso",
  "bookingLots.error.not_found": "Book ou item não encontrado.",
};

export const en: typeof pt = {
  "bookingLots.title": "Book",
  "bookingLots.partner.subtitle":
    "Your company's books: the ones it submitted and the ones Wellmix loaded on its behalf.",
  "bookingLots.partner.empty":
    "No book from your company yet. When Wellmix loads one of your spreadsheets, it shows up here.",
  "bookingLots.partner.lot": "Book no. {n}",
  "bookingLots.partner.col.line": "Line no.",
  "bookingLots.partner.col.name": "Item name",
  "bookingLots.partner.col.sku": "SKU / Factory code",
  "bookingLots.partner.col.price": "Price",
  "bookingLots.partner.col.currency": "Currency",
  "bookingLots.partner.col.incoterm": "FOB/EXW",
  "bookingLots.partner.col.moq": "MOQ",
  "bookingLots.partner.col.master": "Pieces per master carton",
  "bookingLots.partner.col.inner": "Pieces per inner box",
  "bookingLots.partner.col.cbm": "CBM",
  "bookingLots.partner.col.length": "Length (cm)",
  "bookingLots.partner.col.width": "Width (cm)",
  "bookingLots.partner.col.height": "Height (cm)",
  "bookingLots.partner.col.capacity": "Capacity (ml)",
  "bookingLots.partner.col.size": "Size",
  "bookingLots.partner.col.colors": "Color(s)",
  "bookingLots.partner.col.material": "Material",
  "bookingLots.partner.col.package": "Packaging",
  "bookingLots.partner.items": "Book items ({n})",
  "bookingLots.partner.noItems": "This book has no items.",
  "bookingLots.partner.emptyLaunch":
    'No book from your company yet. Use "Submit book" to send the spreadsheet of the first one.',
  "bookingLots.partner.launch": "Submit book",
  "bookingLots.partner.launch.subtitle":
    "Send your book spreadsheet. Then you check the fields on screen and send it to Wellmix for review.",
  "bookingLots.partner.launch.after":
    'After loading, every field shows on screen, already filled in, for you to check and fix. Wellmix only receives the book when you press "Send to Wellmix for review".',
  "bookingLots.partner.unsent": "New book (not sent)",
  "bookingLots.partner.unsentHint":
    'There is a book being filled in that has not been sent yet. Wellmix only receives it after you press "Send to Wellmix for review".',
  "bookingLots.partner.loaded":
    'Spreadsheet loaded. Check the fields below, fix what is needed and press "Send to Wellmix for review".',
  "bookingLots.partner.preparingHint":
    'This book has not been sent yet. Check the fields and press "Send to Wellmix for review": Wellmix only receives it after that.',
  "bookingLots.partner.editHint":
    "Everything came from the spreadsheet and can be fixed here: each field saves when you leave it. Fields with * are the ones Wellmix needs to close the book.",
  "bookingLots.partner.blanks":
    "{n} field(s) with * left blank, highlighted in yellow.",
  "bookingLots.partner.send": "Send to Wellmix for review",
  "bookingLots.partner.sending": "Sending…",
  "bookingLots.partner.sendHint":
    "After you send it, Wellmix reviews and analyzes the book, and you can only view it.",
  "bookingLots.partner.sendConfirmBlanks":
    "There are still {n} field(s) with * left blank. Send anyway?",
  "bookingLots.partner.sent":
    "Book no. {n} sent. Wellmix was notified and will review it.",
  "bookingLots.partner.discard": "Discard",
  "bookingLots.partner.discardConfirm":
    "Discard this book? The loaded spreadsheet and the fixes made here will be deleted. Nothing was sent to Wellmix.",
  "bookingLots.partner.discarded":
    "Book discarded. Nothing was sent to Wellmix.",
  "bookingLots.error.booking_partner_sent":
    "This book has already been sent to Wellmix. To fix or cancel it, contact Wellmix.",
  "bookingLots.partner.status.preparing": "Being filled in: not sent yet",
  "bookingLots.partner.status.draft": "Under review at Wellmix",
  "bookingLots.partner.status.closed": "Reviewed by Wellmix",
  "bookingLots.notify.launched.subject": "Book no. {n} submitted by a partner",
  "bookingLots.notify.launched.body":
    "{partner} submitted the book ({items} items, {file}). Review it, fill in what is missing and close it to analyze.",
  "bookingLots.error.booking_launch_limit":
    "Your company has already submitted many books in the last 24 hours. Try again later or contact Wellmix.",
  "bookingLots.subtitle":
    "Suppliers' book spreadsheets. Upload the spreadsheet, check supplier, date and items, then close: Sankhya's price API forecasts every item.",
  "bookingLots.import": "Import book",
  "bookingLots.search": "Search any column",
  "bookingLots.searchPlaceholder": "Supplier, origin, no., file, status…",
  "bookingLots.count": "{n} of {total} books",
  "bookingLots.empty":
    "No books uploaded yet. Click Import book to upload the first spreadsheet.",
  "bookingLots.folders.root": "Suppliers",
  "bookingLots.folders.hint":
    "Books in one folder per Supplier. The search looks in every folder.",
  "bookingLots.folders.all": "See all in one list",
  "bookingLots.folders.allTitle": "All books",
  "bookingLots.folders.none": "No Supplier",
  "bookingLots.folders.count": "{n} books",
  "bookingLots.folders.one": "1 book",
  "bookingLots.folders.items": "{n} items",
  "bookingLots.folders.drafts": "{n} in draft",
  "bookingLots.folders.last": "Latest: {date}",
  "bookingLots.noMatch": "No book matches this text.",
  "bookingLots.schemaMissing":
    "The book tables are not published in the database yet. Until then spreadsheets cannot be uploaded.",
  "bookingLots.sortBy": "Sort by {col}",
  "bookingLots.col.number": "No.",
  "bookingLots.col.status": "Status",
  "bookingLots.col.origin": "Origin",
  "bookingLots.col.supplier": "Supplier",
  "bookingLots.col.date": "Visit date",
  "bookingLots.col.fileName": "Spreadsheet",
  "bookingLots.col.itemCount": "Items",
  "bookingLots.col.pendingItems": "Incomplete",
  "bookingLots.col.viable": "Forecast",
  "bookingLots.col.owner": "Owner",
  "bookingLots.col.createdAt": "Uploaded on",
  "bookingLots.status.preparing": "Being filled in (partner)",
  "bookingLots.status.draft": "Draft",
  "bookingLots.status.closed": "Closed",
  "bookingLots.status.in_progress": "In progress",
  "bookingLots.status.done": "Done",
  "bookingLots.status.cancelled": "Cancelled",
  "bookingLots.supplierSheet": "From the spreadsheet: {name}",

  "bookingLots.import.title": "Import book",
  "bookingLots.import.subtitle":
    "A supplier's book spreadsheet. Known columns are read; the others are kept in the items as information. No product is created.",
  "bookingLots.import.form": "Book spreadsheet",
  "bookingLots.import.file": "File",
  "bookingLots.import.fileHint": "Excel (.xlsx or .xls), up to 80 items.",
  "bookingLots.import.currency": "Currency when the spreadsheet does not say",
  "bookingLots.import.currencyHint":
    "Applies to prices with no currency in the column or header.",
  "bookingLots.import.currencyDefault": "Default currency",
  "bookingLots.import.currencyDefaultHint":
    "Applied only to prices with no currency in the column or header.",
  "bookingLots.import.currencyDefaultNote":
    "Default currency: applied only to prices with no currency in the column or header.",
  "bookingLots.import.currencyInfo": "About the default currency",
  "bookingLots.import.fileHintCompact":
    "Excel (.xlsx or .xls), up to 80 items. Up to 10 spreadsheets per import, combined into a single book.",
  "bookingLots.import.urlLabelCompact": "Or Google Sheets link",
  "bookingLots.import.urlHintCompact":
    "Share it as “Anyone with the link” (Viewer). The portal downloads the sheet right away; without that access, Google will not deliver it. Photos may not be imported. If there is both a file and a link, the file is used.",
  "bookingLots.import.itemTypeHintCompact":
    "E.g. glass, plastic, housewares. Use the same name as the books of the same type.",
  "bookingLots.import.itemTypeHintPrefix": "Item type:",
  "bookingLots.import.submit": "Import book",
  "bookingLots.import.submitting": "Reading the spreadsheet…",
  "bookingLots.import.columns.title": "Columns read",
  "bookingLots.import.columns.body":
    "Supplier (name, store no., phone and city), date, product number list, SKU/factory item code and description. Marked * are required to close the book: FOB/EXW*, coin US$/RMB*, price*, qty/box*, N.W./pc*, G.W./pc*, CBM*, size (cm) length*, width* and height*, capacity (ml)*, package*, material* and MOQ*. Qty/inner is optional.",
  "bookingLots.import.columns.extra":
    "Also kept: color assortment, function/battery/110/220, purchase schedule, departure interval in days, purchase qty in pcs, photo and supplier business card, and any other column of the spreadsheet (as information only, off screen).",
  "bookingLots.import.after":
    "After importing, the book opens as a draft: check the estimated supplier and date, complete the items and close.",

  "bookingLots.detail.title": "Book no. {n}",
  "bookingLots.detail.headingSupplier": "Book of Supplier {name}",
  "bookingLots.detail.headingSupplierNone": "Supplier not informed",
  "bookingLots.detail.headingFactory":
    "Information entered from Factory {name}",
  "bookingLots.detail.headingFactoryNone": "Factory not informed",
  "bookingLots.detail.created":
    "Book uploaded with {n} items. Check the supplier and date taken from the spreadsheet and complete the items.",
  "bookingLots.detail.closed":
    "Book closed. Each item's price forecast is being requested from Sankhya.",
  "bookingLots.detail.moved": "Status changed.",
  "bookingLots.detail.saved": "Note saved.",
  "bookingLots.detail.supplierCreated":
    "Supplier registered and linked to this book.",
  "bookingLots.detail.header": "Book data",
  "bookingLots.detail.status": "Status",
  "bookingLots.detail.origin": "Origin",
  "bookingLots.detail.originHint": "The factory's city.",
  "bookingLots.detail.supplier": "Factory",
  "bookingLots.detail.supplierField": "Book factory",
  "bookingLots.detail.supplierSearch": "Type to search the factory",
  "bookingLots.detail.supplierNoMatch": "No factory found",
  "bookingLots.detail.supplierNone": "No factory",
  "bookingLots.detail.date": "Visit date",
  "bookingLots.detail.dateField": "Visit date",
  "bookingLots.detail.dateSheet": "From the spreadsheet: {date}",
  "bookingLots.detail.file": "Spreadsheet",
  "bookingLots.detail.owner": "Owner",
  "bookingLots.detail.items": "Items",
  "bookingLots.detail.note": "Note",
  "bookingLots.detail.noteSave": "Save note",
  "bookingLots.detail.suggest.title": "Spreadsheet factory not registered",
  "bookingLots.detail.suggest.body":
    "Check the data from the spreadsheet and register it. It goes to Partners as a Factory, with no login, and becomes this book's factory.",
  "bookingLots.detail.suggest.name": "Name",
  "bookingLots.detail.suggest.store": "Store no.",
  "bookingLots.detail.suggest.phone": "Phone",
  "bookingLots.detail.suggest.city": "City",
  "bookingLots.detail.suggest.country": "Country",
  "bookingLots.detail.suggest.submit": "Register and use in this book",
  "bookingLots.detail.suggest.pending": "Registering…",
  "bookingLots.detail.itemsTitle": "Items ({n})",
  "bookingLots.detail.itemsHint":
    "Each field saves on its own when you leave it (or press Enter). * required to close.",
  "bookingLots.detail.itemsLocked": "Book {status}: items no longer change.",
  "bookingLots.detail.pending": "Missing to close: {list}.",
  "bookingLots.detail.ready": "All filled in: the book can be closed.",
  "bookingLots.pending.supplier": "the factory",
  "bookingLots.pending.date": "the visit date",
  "bookingLots.pending.items": "incomplete items ({n})",
  "bookingLots.pending.noItems": "items",
  "bookingLots.pending.manufacturer": "the manufacturer check ({n} items)",
  "bookingLots.pending.bookSupplier": "the Supplier",
  "bookingLots.pending.factoryAuth": "the Factory authorization",
  "bookingLots.pending.supplierLogin": "the Supplier's login",
  "bookingLots.detail.close.title": "Close the book",
  "bookingLots.detail.close.body":
    "On closing, each item goes to Sankhya's price API (the same as New request) with its NCM and data, and the book can no longer be edited.",
  "bookingLots.detail.close.submit": "Close and analyze",
  "bookingLots.detail.close.pending": "Analyzing…",
  "bookingLots.detail.move": "Change status",
  "bookingLots.detail.moveTo": "New status",
  "bookingLots.detail.moveSubmit": "Change",
  "bookingLots.detail.extra": "Other columns kept: {list}",

  "bookingLots.item.col.position": "#",
  "bookingLots.item.col.photo": "Photo",
  "bookingLots.item.col.itemNumber": "Product number",
  "bookingLots.item.col.factoryItemCode": "SKU / factory item code",
  "bookingLots.item.col.description": "Description",
  "bookingLots.item.col.incoterm": "FOB/EXW",
  "bookingLots.item.col.currency": "Coin (US$/RMB)",
  "bookingLots.item.col.price": "Price",
  "bookingLots.item.col.masterCartonQty": "Qty/box",
  "bookingLots.item.col.innerQty": "Qty/inner",
  "bookingLots.item.col.netWeightPcKg": "N.W./pc (kg)",
  "bookingLots.item.col.grossWeightPcKg": "G.W./pc (kg)",
  "bookingLots.item.col.cbmPerCarton": "CBM",
  "bookingLots.item.col.lengthCm": "Length (cm)",
  "bookingLots.item.col.widthCm": "Width (cm)",
  "bookingLots.item.col.heightCm": "Height (cm)",
  "bookingLots.item.col.capacityMl": "Capacity (ml or size)",
  "bookingLots.item.col.packageType": "Package",
  "bookingLots.item.col.material": "Material",
  "bookingLots.item.col.moq": "MOQ",
  "bookingLots.item.col.productName": "Name",
  "bookingLots.item.col.colorAssortment": "Color assortment",
  "bookingLots.item.col.powerDetail": "Function / battery / 110 / 220",
  "bookingLots.item.noPower": "No power: fill in N/A",
  "bookingLots.item.col.video": "Video",
  "bookingLots.video.add": "+ Video",
  "bookingLots.video.open": "Watch video",
  "bookingLots.video.replace": "Replace",
  "bookingLots.video.remove": "Remove",
  "bookingLots.video.preparing": "Preparing the video… {percent}%",
  "bookingLots.video.uploading": "Uploading the video… {percent}%",
  "bookingLots.video.notVideo": "Choose a video file.",
  "bookingLots.video.tooBig":
    "The video is over 50 MB and the device could not shrink it. Record a shorter video.",
  "bookingLots.video.tooLong": "Video too long: record up to {minutes} min.",
  "bookingLots.video.failed": "The video was not sent. Try again.",
  "bookingLots.video.missing":
    "This book requires a video for each item: {n} missing. Without them, the book cannot be sent or closed.",
  "bookingLots.error.booking_video_required":
    "An item is missing its video: this book requires a video for each item (Settings → Book and Pre-order).",
  "bookingLots.settings.videoRequired": "Video required on each book item",
  "bookingLots.settings.videoRequiredHint":
    "On: the partner cannot send and Wellmix cannot close the book without a video on every item. Applies only to books uploaded after it is turned on; off, no book requires it.",
  "bookingLots.settings.videoRequiredSince":
    "On since {date}: applies to books uploaded since then.",
  "bookingLots.item.col.purchaseSchedule": "Purchase schedule",
  "bookingLots.item.col.departureIntervalDays": "Departure interval (days)",
  "bookingLots.item.col.purchaseQty": "Purchase qty (pcs)",
  "bookingLots.item.col.plannedQty": "Planned pieces (TT PCS)",
  "bookingLots.item.col.analysis": "Price forecast",
  "bookingLots.item.col.check": "Check",
  "bookingLots.item.edit": "{field} of item {n}",
  "bookingLots.item.missing": "Missing: {list}",
  "bookingLots.item.complete": "Complete",
  "bookingLots.item.card": "Card",
  "bookingLots.photos.add": "Upload item photos",
  "bookingLots.photos.pending": "Uploading…",
  "bookingLots.photos.uploading": "Uploading… {percent}%",
  "bookingLots.photos.failed": "Photo upload failed",
  "bookingLots.photos.manage":
    "Item photos ({n}): open, change the main one or remove",
  "bookingLots.photos.title": "Photos of item {item}",
  "bookingLots.photos.close": "Close",
  "bookingLots.photos.open": "Open the photo",
  "bookingLots.photos.main": "Main · on the scale",
  "bookingLots.photos.makeMain": "Make main",
  "bookingLots.photos.remove": "Remove from item",
  "bookingLots.photos.removeHint":
    "The photo leaves the item; the file stays stored.",
  "bookingLots.photos.limit":
    "Up to {max} photos per item. The main one (the first loaded) is the photo on the scale: it shows in the table, goes on to the selection and, in the product, becomes the scale photo, which customers never see.",
  "bookingLots.photos.reload": "Fetch the photos from the sheet",
  "bookingLots.photos.reloadPending": "Fetching the photos…",
  "bookingLots.photos.reloadHint":
    "{n} item(s) without a photo. Read the inserted sheet again and add the photos each item is still missing. Photos from other columns are added as additional photos. The other book data does not change.",
  "bookingLots.photos.reloadHintAll":
    "Read the inserted sheet again and add the photos each item is still missing. Photos from other columns are added as additional photos. The other book data does not change.",
  "bookingLots.photos.reloaded":
    "Photos fetched from the sheet: {photos} photo(s) added to {filled} item(s).",
  "bookingLots.photos.reloadedNone":
    "The sheet has no photo the items don't already have. For anything missing, upload with the + in the Photo column.",
  "bookingLots.photos.reloadedFailed": "{n} sheet(s) could not be opened.",
  "bookingLots.error.booking_item_photos_max":
    "The item already has the maximum number of photos. Remove one before uploading more.",
  "bookingLots.error.photo_required": "Choose at least one photo.",
  "bookingLots.error.mime":
    "Format not accepted: upload an image (JPEG, PNG or WebP).",
  "bookingLots.error.too_large": "The photo is over the maximum size (50 MB).",
  "bookingLots.item.missingData": "Missing: {list}",

  "bookingLots.partner.title": "Supplier",
  "bookingLots.partner.supplier": "No Supplier",
  "bookingLots.partner.hint":
    "The Supplier: Pre-orders for this book's items go to it, and the book only closes with it and its login. The factory only acts with Wellmix authorization.",
  "bookingLots.partner.search": "Type to search the supplier",
  "bookingLots.partner.noMatch": "No supplier found",
  "bookingLots.error.booking_partner_invalid":
    "Choose an active partner: supplier, Supplier/Trading, Factory, GP or another type with login.",
  "bookingLots.error.supplier_required":
    "Choose the book's supplier (or register the one from the spreadsheet) before closing.",
  "bookingLots.error.booking_date_required":
    "Enter the book date before closing.",
  "bookingLots.error.booking_items_incomplete":
    "Some items have empty required fields. Complete the marked fields in each item and close again.",
  "bookingLots.incomplete.count":
    "{n} incomplete item(s). Tap a field to go to it in the table:",
  "bookingLots.incomplete.line": "Row {n}",
  "bookingLots.incomplete.go": "Go to field {field}: {item}",
  "bookingLots.incomplete.done":
    "All items are complete. Click “{action}” to close the book.",
  "bookingLots.error.booking_lot_locked":
    "This book is no longer a draft: its data no longer changes.",
  "bookingLots.error.booking_item_invalid":
    "Unreadable value. Use a number above zero, FOB or EXW, and USD, RMB, BRL or EUR.",
  "bookingLots.error.booking_gross_not_above_net":
    "The gross weight must be greater than the item's net weight.",
  "bookingLots.error.booking_gross_formula":
    "Gross weight formula: use =*1.07 (the net weight times the number), with the item's net weight filled in.",
  "bookingLots.item.grossFormulaHint":
    "Accepts the formula =*1.07: the item's net weight times the number.",
  "bookingLots.error.supplier_invalid":
    "Supplier not found or inactive. Choose another one from the list.",
  "bookingLots.error.supplier_name_required": "Enter the supplier's name.",
  "bookingLots.error.booking_date_invalid": "Invalid date.",
  "bookingLots.error.booking_lot_move_invalid":
    "That status cannot follow the current one.",
  "bookingLots.error.booking_lot_not_closed":
    "Only a closed book has an analysis to redo.",
  "bookingLots.error.schema_outdated":
    "The book tables are not published in the database yet.",
  "bookingLots.bulk.hint":
    "For several rows at once: fill in the field above the column and press Load (or Enter). With no row ticked the value goes to every row; with ticked rows, only to them. Arrow down and up move between rows.",
  "bookingLots.bulk.selectAll": "Tick or untick all rows",
  "bookingLots.bulk.selectRow": "Tick row {n}",
  "bookingLots.bulk.field": "{field} for several rows",
  "bookingLots.bulk.load": "Load",
  "bookingLots.bulk.loading": "Saving…",
  "bookingLots.bulk.selected": "Ticked: {n}",
  "bookingLots.bulk.disabled":
    "Fill in a field above the columns with a valid value.",
  "bookingLots.bulk.invalid": "Invalid value",
  "bookingLots.bulk.updated": "Items updated: {n}.",
  "bookingLots.bulk.failed": "Not saved: {list}.",
  "bookingLots.bulk.failedGroup": "{rows} ({field}: {message})",
  "bookingLots.bulk.row": "row {n}",
  "bookingLots.bulk.refused": "Nothing was saved: {message}",
  "bookingLots.bulk.offline":
    "No connection to the portal: nothing was saved. Try again.",
  "bookingLots.bulk.retry": "Try again",
  "bookingLots.bulk.close": "Close the message",
  "bookingLots.error.not_found": "Book or item not found.",
};

export const zh: typeof pt = {
  "bookingLots.title": "Book",
  "bookingLots.partner.subtitle":
    "贵公司的 Book：贵公司提交的，以及 Wellmix 代贵公司导入的。",
  "bookingLots.partner.empty":
    "暂无贵公司的 Book。Wellmix 导入贵公司的表格后会显示在这里。",
  "bookingLots.partner.lot": "Book {n}",
  "bookingLots.partner.col.line": "行号",
  "bookingLots.partner.col.name": "品名",
  "bookingLots.partner.col.sku": "SKU / 工厂货号",
  "bookingLots.partner.col.price": "单价",
  "bookingLots.partner.col.currency": "币种",
  "bookingLots.partner.col.incoterm": "FOB/EXW",
  "bookingLots.partner.col.moq": "最小起订量",
  "bookingLots.partner.col.master": "每外箱件数",
  "bookingLots.partner.col.inner": "每内盒件数",
  "bookingLots.partner.col.cbm": "CBM",
  "bookingLots.partner.col.length": "长 (cm)",
  "bookingLots.partner.col.width": "宽 (cm)",
  "bookingLots.partner.col.height": "高 (cm)",
  "bookingLots.partner.col.capacity": "容量 (ml)",
  "bookingLots.partner.col.size": "尺寸",
  "bookingLots.partner.col.colors": "颜色",
  "bookingLots.partner.col.material": "材质",
  "bookingLots.partner.col.package": "包装",
  "bookingLots.partner.items": "Book 产品（{n}）",
  "bookingLots.partner.noItems": "此 Book 没有产品。",
  "bookingLots.partner.emptyLaunch":
    "暂无贵公司的 Book。请点击“提交 Book”上传第一份表格。",
  "bookingLots.partner.launch": "提交 Book",
  "bookingLots.partner.launch.subtitle":
    "上传贵公司的 Book 表格。之后您在页面上核对各字段，再提交给 Wellmix 核对。",
  "bookingLots.partner.launch.after":
    "上传后，所有字段会显示在页面上并已填好，供您核对和修改。只有在您点击“提交给 Wellmix 核对”后，Wellmix 才会收到该 Book。",
  "bookingLots.partner.unsent": "新 Book（未提交）",
  "bookingLots.partner.unsentHint":
    "有正在填写、尚未提交的 Book。只有在您点击“提交给 Wellmix 核对”后，Wellmix 才会收到。",
  "bookingLots.partner.loaded":
    "表格已上传。请核对下方字段，修改需要更正的内容，然后点击“提交给 Wellmix 核对”。",
  "bookingLots.partner.preparingHint":
    "此 Book 尚未提交。请核对字段并点击“提交给 Wellmix 核对”：之后 Wellmix 才会收到。",
  "bookingLots.partner.editHint":
    "所有内容均来自表格，可在此修改：离开字段时自动保存。带 * 的字段是 Wellmix 关闭 Book 所需的。",
  "bookingLots.partner.blanks": "有 {n} 个带 * 的字段为空，已用黄色标出。",
  "bookingLots.partner.send": "提交给 Wellmix 核对",
  "bookingLots.partner.sending": "正在提交…",
  "bookingLots.partner.sendHint":
    "提交后，Wellmix 会核对并分析该 Book，您只能查看。",
  "bookingLots.partner.sendConfirmBlanks":
    "仍有 {n} 个带 * 的字段为空。仍要提交吗？",
  "bookingLots.partner.sent": "Book {n} 已提交。已通知 Wellmix 进行核对。",
  "bookingLots.partner.discard": "放弃",
  "bookingLots.partner.discardConfirm":
    "放弃此 Book？已上传的表格和在此所做的修改将被删除。尚未向 Wellmix 提交任何内容。",
  "bookingLots.partner.discarded": "Book 已放弃。未向 Wellmix 提交任何内容。",
  "bookingLots.error.booking_partner_sent":
    "此 Book 已提交给 Wellmix。如需修改或取消，请联系 Wellmix。",
  "bookingLots.partner.status.preparing": "填写中：尚未提交",
  "bookingLots.partner.status.draft": "Wellmix 核对中",
  "bookingLots.partner.status.closed": "Wellmix 已核对",
  "bookingLots.notify.launched.subject": "合作方提交了 Book {n}",
  "bookingLots.notify.launched.body":
    "{partner} 提交了 Book（{items} 个商品，{file}）。请核对、补全缺失信息并关闭以进行分析。",
  "bookingLots.error.booking_launch_limit":
    "贵公司在过去 24 小时内提交的 Book 过多。请稍后再试或联系 Wellmix。",
  "bookingLots.subtitle":
    "供应商的 Book 表格。上传表格，核对供应商、日期和条目，然后关闭：Sankhya 价格 API 会预测所有条目。",
  "bookingLots.import": "导入 Book",
  "bookingLots.search": "搜索任意列",
  "bookingLots.searchPlaceholder": "供应商、产地、编号、表格、状态…",
  "bookingLots.count": "{n} / {total} 个 Book",
  "bookingLots.empty": "还没有上传 Book。点击“导入 Book”上传第一张表格。",
  "bookingLots.folders.root": "供应商",
  "bookingLots.folders.hint": "Book 按供应商分文件夹。搜索会查找所有文件夹。",
  "bookingLots.folders.all": "在一个列表中查看全部",
  "bookingLots.folders.allTitle": "全部 Book",
  "bookingLots.folders.none": "无供应商",
  "bookingLots.folders.count": "{n} 个 Book",
  "bookingLots.folders.one": "1 个 Book",
  "bookingLots.folders.items": "{n} 个商品",
  "bookingLots.folders.drafts": "{n} 个草稿",
  "bookingLots.folders.last": "最新：{date}",
  "bookingLots.noMatch": "没有符合此文字的 Book。",
  "bookingLots.schemaMissing":
    "Book 数据表尚未发布到数据库。在此之前无法上传表格。",
  "bookingLots.sortBy": "按{col}排序",
  "bookingLots.col.number": "编号",
  "bookingLots.col.status": "状态",
  "bookingLots.col.origin": "产地",
  "bookingLots.col.supplier": "供应商",
  "bookingLots.col.date": "拜访日期",
  "bookingLots.col.fileName": "表格",
  "bookingLots.col.itemCount": "条目",
  "bookingLots.col.pendingItems": "不完整",
  "bookingLots.col.viable": "预测",
  "bookingLots.col.owner": "负责人",
  "bookingLots.col.createdAt": "上传日期",
  "bookingLots.status.preparing": "填写中（合作方）",
  "bookingLots.status.draft": "草稿",
  "bookingLots.status.closed": "已关闭",
  "bookingLots.status.in_progress": "进行中",
  "bookingLots.status.done": "已完成",
  "bookingLots.status.cancelled": "已取消",
  "bookingLots.supplierSheet": "表格中：{name}",

  "bookingLots.import.title": "导入 Book",
  "bookingLots.import.subtitle":
    "供应商的 Book 表格。读取已知的列，其他列作为信息保存在条目中。不会创建产品。",
  "bookingLots.import.form": "Book 表格",
  "bookingLots.import.file": "文件",
  "bookingLots.import.fileHint": "Excel（.xlsx 或 .xls），最多 80 个条目。",
  "bookingLots.import.currency": "表格未注明时的币种",
  "bookingLots.import.currencyHint": "用于列和表头都没有币种的价格。",
  "bookingLots.import.currencyDefault": "默认币种",
  "bookingLots.import.currencyDefaultHint": "仅用于列和表头都没有币种的价格。",
  "bookingLots.import.currencyDefaultNote":
    "默认币种：仅用于列和表头都没有币种的价格。",
  "bookingLots.import.currencyInfo": "关于默认币种",
  "bookingLots.import.fileHintCompact":
    "Excel（.xlsx 或 .xls），最多 80 个条目。每次导入最多 10 个表格，合并为一个 Book。",
  "bookingLots.import.urlLabelCompact": "或 Google Sheets 链接",
  "bookingLots.import.urlHintCompact":
    "请共享为“知道链接的任何人”（查看者）。门户会立即下载表格；没有此权限时 Google 不会提供。照片可能无法导入。同时提供文件和链接时，以文件为准。",
  "bookingLots.import.itemTypeHintCompact":
    "例如：玻璃、塑料、日用品。同类型的 Book 请使用相同的名称。",
  "bookingLots.import.itemTypeHintPrefix": "产品类型：",
  "bookingLots.import.submit": "导入 Book",
  "bookingLots.import.submitting": "正在读取照片…",
  "bookingLots.import.columns.title": "读取的列",
  "bookingLots.import.columns.body":
    "供应商（名称、店铺号、电话和城市）、日期、product number list、SKU/factory item code 和 description。带 * 的为关闭 Book 的必填项：FOB/EXW*、coin US$/RMB*、price*、qty/box*、N.W./pc*、G.W./pc*、CBM*、size (cm) length*、width* 和 height*、capacity (ml)*、package*、material* 和 MOQ*。qty/inner 为选填。",
  "bookingLots.import.columns.extra":
    "同时保存：color assortment、function/battery/110/220、purchase schedule、departure interval in days、purchase qty in pcs、照片和 supplier business card，以及表格中的其他任何列（仅作信息，不在页面显示）。",
  "bookingLots.import.after":
    "导入后 Book 以草稿打开：核对估计的供应商和日期，补全条目后关闭。",

  "bookingLots.detail.title": "Book 第 {n} 号",
  "bookingLots.detail.headingSupplier": "供应商 {name} 的 Book",
  "bookingLots.detail.headingSupplierNone": "未填写供应商",
  "bookingLots.detail.headingFactory": "信息来自工厂 {name}",
  "bookingLots.detail.headingFactoryNone": "未填写工厂",
  "bookingLots.detail.created":
    "已上传 Book，共 {n} 个条目。请核对来自表格的供应商和日期，并补全条目。",
  "bookingLots.detail.closed":
    "Book 已关闭。正在向 Sankhya 请求每个条目的价格预测。",
  "bookingLots.detail.moved": "状态已更改。",
  "bookingLots.detail.saved": "备注已保存。",
  "bookingLots.detail.supplierCreated": "供应商已登记并关联到此 Book。",
  "bookingLots.detail.header": "Book 信息",
  "bookingLots.detail.status": "状态",
  "bookingLots.detail.origin": "产地",
  "bookingLots.detail.originHint": "工厂所在城市。",
  "bookingLots.detail.supplier": "工厂",
  "bookingLots.detail.supplierField": "Book 工厂",
  "bookingLots.detail.supplierSearch": "输入以搜索工厂",
  "bookingLots.detail.supplierNoMatch": "未找到工厂",
  "bookingLots.detail.supplierNone": "无工厂",
  "bookingLots.detail.date": "拜访日期",
  "bookingLots.detail.dateField": "拜访日期",
  "bookingLots.detail.dateSheet": "表格中：{date}",
  "bookingLots.detail.file": "表格",
  "bookingLots.detail.owner": "负责人",
  "bookingLots.detail.items": "条目",
  "bookingLots.detail.note": "备注",
  "bookingLots.detail.noteSave": "保存备注",
  "bookingLots.detail.suggest.title": "表格中的工厂未登记",
  "bookingLots.detail.suggest.body":
    "核对来自表格的信息并登记。它会以 Factory 身份进入“合作伙伴”（无登录），并成为此 Book 的工厂。",
  "bookingLots.detail.suggest.name": "名称",
  "bookingLots.detail.suggest.store": "店铺号",
  "bookingLots.detail.suggest.phone": "电话",
  "bookingLots.detail.suggest.city": "城市",
  "bookingLots.detail.suggest.country": "国家",
  "bookingLots.detail.suggest.submit": "登记并用于此 Book",
  "bookingLots.detail.suggest.pending": "正在登记…",
  "bookingLots.detail.itemsTitle": "条目（{n}）",
  "bookingLots.detail.itemsHint":
    "每个字段离开时（或按 Enter）自动保存。* 为关闭所需。",
  "bookingLots.detail.itemsLocked": "Book {status}：条目不再更改。",
  "bookingLots.detail.pending": "关闭前还缺：{list}。",
  "bookingLots.detail.ready": "已全部填写：可以关闭 Book。",
  "bookingLots.pending.supplier": "工厂",
  "bookingLots.pending.date": "拜访日期",
  "bookingLots.pending.items": "{n} 个不完整条目",
  "bookingLots.pending.noItems": "条目",
  "bookingLots.pending.manufacturer": "制造商核对（{n} 项）",
  "bookingLots.pending.bookSupplier": "Supplier",
  "bookingLots.pending.factoryAuth": "Factory 授权",
  "bookingLots.pending.supplierLogin": "Supplier 的登录账号",
  "bookingLots.detail.close.title": "关闭 Book",
  "bookingLots.detail.close.body":
    "关闭时，每个条目都会带着 NCM 和资料发送到 Sankhya 价格 API（与新申请相同），Book 将不能再编辑。",
  "bookingLots.detail.close.submit": "关闭并分析",
  "bookingLots.detail.close.pending": "正在分析…",
  "bookingLots.detail.move": "更改状态",
  "bookingLots.detail.moveTo": "新状态",
  "bookingLots.detail.moveSubmit": "更改",
  "bookingLots.detail.extra": "其他已保存的列：{list}",

  "bookingLots.item.col.position": "#",
  "bookingLots.item.col.photo": "照片",
  "bookingLots.item.col.itemNumber": "条目编号",
  "bookingLots.item.col.factoryItemCode": "SKU / 工厂货号",
  "bookingLots.item.col.description": "描述",
  "bookingLots.item.col.incoterm": "FOB/EXW",
  "bookingLots.item.col.currency": "币种（US$/RMB）",
  "bookingLots.item.col.price": "价格",
  "bookingLots.item.col.masterCartonQty": "每箱数量",
  "bookingLots.item.col.innerQty": "内盒数量",
  "bookingLots.item.col.netWeightPcKg": "单件净重（kg）",
  "bookingLots.item.col.grossWeightPcKg": "单件毛重（kg）",
  "bookingLots.item.col.cbmPerCarton": "CBM",
  "bookingLots.item.col.lengthCm": "长（cm）",
  "bookingLots.item.col.widthCm": "宽（cm）",
  "bookingLots.item.col.heightCm": "高（cm）",
  "bookingLots.item.col.capacityMl": "容量（ml 或尺寸）",
  "bookingLots.item.col.packageType": "包装",
  "bookingLots.item.col.material": "材质",
  "bookingLots.item.col.moq": "MOQ",
  "bookingLots.item.col.productName": "名称",
  "bookingLots.item.col.colorAssortment": "颜色",
  "bookingLots.item.col.powerDetail": "功能 / 电池 / 110 / 220",
  "bookingLots.item.noPower": "无电源：填写 N/A",
  "bookingLots.item.col.video": "视频",
  "bookingLots.video.add": "+ 视频",
  "bookingLots.video.open": "查看视频",
  "bookingLots.video.replace": "更换",
  "bookingLots.video.remove": "移除",
  "bookingLots.video.preparing": "正在处理视频… {percent}%",
  "bookingLots.video.uploading": "正在上传视频… {percent}%",
  "bookingLots.video.notVideo": "请选择视频文件。",
  "bookingLots.video.tooBig":
    "视频超过 50 MB，设备无法压缩。请录制更短的视频。",
  "bookingLots.video.tooLong": "视频太长：请录制 {minutes} 分钟以内。",
  "bookingLots.video.failed": "视频未发送，请重试。",
  "bookingLots.video.missing":
    "此 book 要求每个产品都有视频：还缺 {n} 个。缺少视频时，book 无法发送或关闭。",
  "bookingLots.error.booking_video_required":
    "有产品缺少视频：此 book 要求每个产品都有视频（设置 → Book 与 Pre-order）。",
  "bookingLots.settings.videoRequired": "Book 每个产品必须有视频",
  "bookingLots.settings.videoRequiredHint":
    "开启后，合作方无法发送、Wellmix 无法关闭缺少视频的 book。仅适用于开启后上传的 book；关闭后不要求。",
  "bookingLots.settings.videoRequiredSince":
    "自 {date} 起开启：适用于此后上传的 book。",
  "bookingLots.item.col.purchaseSchedule": "采购计划",
  "bookingLots.item.col.departureIntervalDays": "出货间隔（天）",
  "bookingLots.item.col.purchaseQty": "采购数量（件）",
  "bookingLots.item.col.plannedQty": "计划件数（TT PCS）",
  "bookingLots.item.col.analysis": "价格预测",
  "bookingLots.item.col.check": "核对",
  "bookingLots.item.edit": "条目 {n} 的{field}",
  "bookingLots.item.missing": "缺少：{list}",
  "bookingLots.item.complete": "完整",
  "bookingLots.item.card": "名片",
  "bookingLots.photos.add": "上传商品照片",
  "bookingLots.photos.pending": "上传中…",
  "bookingLots.photos.uploading": "上传中… {percent}%",
  "bookingLots.photos.failed": "照片上传失败",
  "bookingLots.photos.manage": "商品照片（{n}）：打开、更换主图或移除",
  "bookingLots.photos.title": "商品 {item} 的照片",
  "bookingLots.photos.close": "关闭",
  "bookingLots.photos.open": "打开照片",
  "bookingLots.photos.main": "主图 · 称重照",
  "bookingLots.photos.makeMain": "设为主图",
  "bookingLots.photos.remove": "从商品移除",
  "bookingLots.photos.removeHint": "照片从商品中移除，文件仍然保留。",
  "bookingLots.photos.limit":
    "每个商品最多 {max} 张照片。主图（第一张载入的）是称重照片：显示在表格中并进入选品，在产品中作为称重照片，客户永远看不到。",
  "bookingLots.photos.reload": "从表格重新读取照片",
  "bookingLots.photos.reloadPending": "正在读取照片…",
  "bookingLots.photos.reloadHint":
    "{n} 个商品没有照片。请重新读取已上传的表格，并补充每个商品缺少的照片。其他列的照片将作为附加照片。Book 的其他数据不变。",
  "bookingLots.photos.reloadHintAll":
    "请重新读取已上传的表格，并补充每个商品缺少的照片。其他列的照片将作为附加照片。Book 的其他数据不变。",
  "bookingLots.photos.reloaded":
    "已从表格读取照片：为 {filled} 个商品补上了 {photos} 张照片。",
  "bookingLots.photos.reloadedNone":
    "表格中没有商品尚未拥有的照片。缺少的请用照片列的 + 上传。",
  "bookingLots.photos.reloadedFailed": "{n} 个表格无法打开。",
  "bookingLots.error.booking_item_photos_max":
    "该商品照片已达上限。请先移除一张再上传。",
  "bookingLots.error.photo_required": "请至少选择一张照片。",
  "bookingLots.error.mime": "格式不支持：请上传图片（JPEG、PNG 或 WebP）。",
  "bookingLots.error.too_large": "照片超过最大大小（50 MB）。",
  "bookingLots.item.missingData": "缺少：{list}",

  "bookingLots.partner.title": "供应商",
  "bookingLots.partner.supplier": "无供应商",
  "bookingLots.partner.hint":
    "供应商：此 Book 商品的 Pre-order 发给它，书册必须有供应商及其账号才能关闭。工厂需 Wellmix 授权才能操作。",
  "bookingLots.partner.search": "输入以搜索供应商",
  "bookingLots.partner.noMatch": "未找到供应商",
  "bookingLots.error.booking_partner_invalid":
    "请选择启用的合作方：供应商、Supplier/Trading、Factory、GP 或其他可登录类型。",
  "bookingLots.error.supplier_required":
    "关闭前请选择 Book 的供应商（或登记表格中的供应商）。",
  "bookingLots.error.booking_date_required": "关闭前请填写 Book 日期。",
  "bookingLots.error.booking_items_incomplete":
    "有条目的必填字段为空。请补全每个条目中标出的字段后再关闭。",
  "bookingLots.incomplete.count":
    "{n} 个条目不完整。点击字段即可跳转到表格中的该字段：",
  "bookingLots.incomplete.line": "第 {n} 行",
  "bookingLots.incomplete.go": "跳转到字段 {field}：{item}",
  "bookingLots.incomplete.done":
    "所有条目均已完整。点击“{action}”关闭此 Book。",
  "bookingLots.error.booking_lot_locked": "此 Book 已不是草稿：数据不再更改。",
  "bookingLots.error.booking_item_invalid":
    "无法读取的值。请使用大于零的数字、FOB 或 EXW，以及 USD、RMB、BRL 或 EUR。",
  "bookingLots.error.booking_gross_not_above_net": "毛重必须大于该商品的净重。",
  "bookingLots.error.booking_gross_formula":
    "毛重公式：请使用 =*1.07（净重乘以该数字），并先填写该商品的净重。",
  "bookingLots.item.grossFormulaHint":
    "可使用公式 =*1.07：该商品的净重乘以该数字。",
  "bookingLots.error.supplier_invalid":
    "供应商不存在或已停用。请从列表中另选。",
  "bookingLots.error.supplier_name_required": "请填写供应商名称。",
  "bookingLots.error.booking_date_invalid": "日期无效。",
  "bookingLots.error.booking_lot_move_invalid": "该状态不能接在当前状态之后。",
  "bookingLots.error.booking_lot_not_closed":
    "只有已关闭的 Book 才能重新分析。",
  "bookingLots.error.schema_outdated": "Book 数据表尚未发布到数据库。",
  "bookingLots.bulk.hint":
    "一次填写多行：在列上方的字段中填写，然后点击“载入”（或按回车）。未勾选任何行时，数值填入所有行；勾选了行时，只填入勾选的行。上下方向键可切换行。",
  "bookingLots.bulk.selectAll": "勾选或取消全部行",
  "bookingLots.bulk.selectRow": "勾选第 {n} 行",
  "bookingLots.bulk.field": "多行的{field}",
  "bookingLots.bulk.load": "载入",
  "bookingLots.bulk.loading": "正在保存…",
  "bookingLots.bulk.selected": "已勾选：{n}",
  "bookingLots.bulk.disabled": "请在列上方的字段中填写有效值。",
  "bookingLots.bulk.invalid": "数值无效",
  "bookingLots.bulk.updated": "已更新条目：{n}。",
  "bookingLots.bulk.failed": "未保存：{list}。",
  "bookingLots.bulk.failedGroup": "{rows}（{field}：{message}）",
  "bookingLots.bulk.row": "第 {n} 行",
  "bookingLots.bulk.refused": "未保存任何内容：{message}",
  "bookingLots.bulk.offline": "无法连接门户：未保存任何内容。请重试。",
  "bookingLots.bulk.retry": "重试",
  "bookingLots.bulk.close": "关闭提示",
  "bookingLots.error.not_found": "未找到 Book 或条目。",
};
