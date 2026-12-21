/**
 * Book do GP (dono, 18/12/2026; docs/GP_BOOK.md): o GP sobe o book com a
 * arte, os Suppliers da família dão o aceite com os preços, o portal escolhe
 * o menor e o GP valida a amostra e a inspeção. O GP só vê "Fornecedor" e o
 * Supplier só vê "GP".
 */
export const pt = {
  "gpBook.bookOfGp": "Book de GP nº {n}",
  "gpBook.backToBooks": "Voltar aos books",
  "gpBook.subtitle.gp":
    "Seu book: os fornecedores convidados, a escolha, a amostra e a inspeção",
  "gpBook.subtitle.supplier":
    "Book criado por um GP: veja os itens, diga se faz e o preço de cada um",
  "gpBook.heading.owner":
    "Book do GP: o fornecedor é escolhido pelo portal depois do envio",
  "gpBook.heading.supplier": "Book criado por um GP",
  "gpBook.launch.hint":
    "Book do GP: suba a planilha com os itens e as fotos. Nada é obrigatório nesta etapa: sem preço, sem fornecedor e sem loja. Depois de subir, você coloca a arte de cada item e envia.",
  "gpBook.launch.family": "Linha de produtos (família)",
  "gpBook.launch.familyHint":
    "Os fornecedores desta linha são convidados quando você envia o book. Em branco, a Wellmix escolhe a linha.",
  "gpBook.launch.familyNone": "Deixar para a Wellmix escolher",
  "gpBook.art.title": "Arte dos itens",
  "gpBook.art.hint":
    "Suba a arte de cada item (imagem ou PDF). Os fornecedores convidados veem a arte, as fotos e a especificação.",
  "gpBook.art.upload": "Subir a arte",
  "gpBook.art.send": "Enviar arte",
  "gpBook.art.view": "Ver a arte",
  "gpBook.col.line": "Nº",
  "gpBook.col.photo": "Foto",
  "gpBook.col.art": "Arte",
  "gpBook.col.item": "Item",
  "gpBook.col.items": "Itens",
  "gpBook.col.spec": "Especificação",
  "gpBook.col.qty": "Quantidade",
  "gpBook.col.price": "Preço unitário",
  "gpBook.col.book": "Book",
  "gpBook.col.due": "Responder até",
  "gpBook.col.status": "Situação",
  "gpBook.col.supplier": "Supplier",
  "gpBook.col.incoterm": "Incoterm",
  "gpBook.col.currency": "Moeda",
  "gpBook.col.sum": "Soma dos preços",
  "gpBook.col.sumUsd": "Soma em USD",
  "gpBook.col.answered": "Respondeu em",
  "gpBook.col.note": "Observação",
  "gpBook.spec.carton": "{n} peças por caixa",
  "gpBook.offers.title": "Books de GP para responder",
  "gpBook.settings.sla": "Prazo do convite do book do GP (dias)",
  "gpBook.settings.slaHint":
    "Dias corridos para os Suppliers convidados darem o aceite e o preço de cada item do book do GP.",
  "gpBook.offers.hint":
    "Um GP criou estes books. Abra, veja os itens e diga se você faz e o preço de cada um, dentro do prazo.",
  "gpBook.offers.answer": "Responder",
  "gpBook.offers.open": "Abrir",
  "gpBook.offer.yours": "Sua resposta:",
  "gpBook.offer.status.invited": "Aguardando resposta",
  "gpBook.offer.status.accepted": "Aceite enviado",
  "gpBook.offer.status.declined": "Recusado",
  "gpBook.offer.status.won": "Escolhido",
  "gpBook.offer.status.lost": "Não escolhido",
  "gpBook.stage.preparing": "Em preenchimento",
  "gpBook.stage.family": "Aguardando a linha de produtos",
  "gpBook.stage.offers": "Aguardando os fornecedores",
  "gpBook.stage.no_offer": "Prazo fechado sem aceite",
  "gpBook.stage.chosen": "Fornecedor escolhido",
  "gpBook.stage.preparing.gp": "Você ainda não enviou este book.",
  "gpBook.stage.family.gp":
    "A Wellmix vai escolher a linha de produtos; depois os fornecedores da linha são convidados.",
  "gpBook.stage.offers.gp":
    "Os fornecedores da linha foram convidados. No fim do prazo, o portal escolhe o de menor preço.",
  "gpBook.stage.no_offer.gp":
    "Nenhum fornecedor deu o aceite no prazo. A Wellmix vai convidar de novo ou indicar um fornecedor.",
  "gpBook.stage.chosen.gp":
    "O fornecedor está escolhido e o book segue com a Wellmix. Você valida a amostra (quando houver) e a inspeção por aqui.",
  "gpBook.stage.preparing.supplier": "Book em preenchimento.",
  "gpBook.stage.family.supplier": "Aguardando a Wellmix.",
  "gpBook.stage.offers.supplier":
    "Diga se você faz estes itens e o preço de cada um até o prazo. No fim do prazo, o portal escolhe o menor preço.",
  "gpBook.stage.no_offer.supplier": "O prazo deste book fechou.",
  "gpBook.stage.chosen.supplier":
    "O prazo fechou e o fornecedor foi escolhido.",
  "gpBook.stage.preparing.wellmix": "O GP ainda preenche.",
  "gpBook.stage.family.wellmix":
    "Escolha a família do book: os Suppliers dela são convidados na hora.",
  "gpBook.stage.offers.wellmix":
    "Os Suppliers da família respondem até o prazo. No fim, o portal escolhe o aceite de menor preço, que vira o Supplier do book.",
  "gpBook.stage.no_offer.wellmix":
    "O prazo fechou sem aceite. Convide de novo ou indique o Supplier no campo do book.",
  "gpBook.stage.chosen.wellmix":
    "Supplier escolhido pelo menor preço; os preços dele estão nos itens. O book segue o caminho normal, com o GP validando a amostra e a inspeção.",
  "gpBook.card.status": "Situação do book",
  "gpBook.card.answer": "Seu aceite",
  "gpBook.card.items": "Itens do book",
  "gpBook.card.sampling": "Amostras para validar",
  "gpBook.card.inspection": "Inspeção dos pedidos",
  "gpBook.card.chat": "Conversa",
  "gpBook.family": "Linha: {name}",
  "gpBook.dueAt": "Prazo: {when}",
  "gpBook.counts":
    "{invited} convidado(s) · {answered} responderam · {accepted} aceitaram",
  "gpBook.items.empty": "Este book não tem itens.",
  "gpBook.answer.hint":
    "Informe o preço unitário de cada item. O aceite só vale com todos os itens com preço.",
  "gpBook.answer.incoterm": "Incoterm",
  "gpBook.answer.currency": "Moeda",
  "gpBook.answer.note": "Observação (opcional)",
  "gpBook.answer.declare":
    "Declaro que posso fabricar todos os itens deste book, com a arte e a especificação mostradas, pelos preços informados.",
  "gpBook.answer.accept": "Dar o aceite",
  "gpBook.answer.decline": "Não vou fazer",
  "gpBook.answer.declineConfirm": "Recusar este book?",
  "gpBook.saved.accept":
    "Aceite enviado. Você pode corrigir os preços até o fim do prazo.",
  "gpBook.saved.decline": "Recusa registrada.",
  "gpBook.saved.sampling": "Decisão da amostra registrada.",
  "gpBook.sampling.hint":
    "O fornecedor envia as fotos e os vídeos da amostra; você aprova ou reprova (com o motivo).",
  "gpBook.sampling.status.pending": "Aguardando o fornecedor",
  "gpBook.sampling.status.submitted": "Enviada: validar",
  "gpBook.sampling.status.approved": "Aprovada",
  "gpBook.sampling.status.rejected": "Reprovada: o fornecedor envia de novo",
  "gpBook.sampling.round": "{n}ª rodada",
  "gpBook.sampling.note": "Motivo (obrigatório para reprovar)",
  "gpBook.sampling.approve": "Aprovar a amostra",
  "gpBook.sampling.reject": "Reprovar",
  "gpBook.inspection.hint":
    "Abra o relatório de inspeção de cada pedido e valide os produtos enviados pelo fornecedor.",
  "gpBook.inspection.order": "Relatório de inspeção do pedido #{n}",
  "gpBook.inspection.progress":
    "· {submitted} para validar · {approved} de {total} validados",
  "gpBook.chat.hint.gp":
    'Você fala com o Fornecedor sem ver quem ele é; ele só vê "GP".',
  "gpBook.chat.hint.supplier":
    "Você fala com o GP que criou o book; os nomes não aparecem para nenhum dos lados.",
  "gpBook.chat.title.gp": "GP",
  "gpBook.chat.title.chosen": "Fornecedor (escolhido)",
  "gpBook.chat.title.supplierN": "Fornecedor {n}",
  "gpBook.chat.gp": "GP",
  "gpBook.chat.supplier": "Fornecedor",
  "gpBook.chat.me": "Você",
  "gpBook.chat.empty": "Nenhuma mensagem ainda.",
  "gpBook.chat.write": "Escreva a mensagem",
  "gpBook.chat.send": "Enviar mensagem",
  "gpBook.panel.title": "Book do GP",
  "gpBook.panel.gp": "GP: {name}",
  "gpBook.panel.reopen": "Convidar de novo",
  "gpBook.panel.invited": "Suppliers da família convidados, com prazo novo.",
  "gpBook.panel.arts": "Arte dos itens:",
  "gpBook.panel.noLogin": "(sem login)",
  "gpBook.panel.noOffers": "Nenhum Supplier convidado ainda.",
  "gpBook.panel.chat":
    "Conversas do GP com os Suppliers (só a Wellmix vê os nomes)",
  "gpBook.notify.invite.subject": "Book de GP nº {n}: diga se você faz",
  "gpBook.notify.invite.body":
    "{items} item(ns) com arte e especificação. Dê o aceite com o preço de cada item em até {days} dia(s).",
  "gpBook.notify.noSupplier.subject":
    "Book de GP nº {n}: nenhum Supplier na família",
  "gpBook.notify.noSupplier.body":
    "A família do book não tem Supplier ativo ligado. Ligue os Suppliers à família e convide de novo, ou indique o Supplier no book.",
  "gpBook.notify.noOffer.subject":
    "Book de GP nº {n}: prazo fechado sem aceite",
  "gpBook.notify.noOffer.body":
    "Nenhum Supplier deu o aceite. Convide de novo ou indique o Supplier no book.",
  "gpBook.notify.won.subject": "Book de GP nº {n}: você foi escolhido",
  "gpBook.notify.won.body":
    "Seu aceite teve o menor preço. O book segue com a Wellmix e aparece em Books.",
  "gpBook.notify.lost.subject":
    "Book de GP nº {n}: outro fornecedor foi escolhido",
  "gpBook.notify.lost.body":
    "Obrigado pela resposta. O portal escolheu o aceite de menor preço.",
  "gpBook.notify.chosenGp.subject": "Seu book nº {n}: fornecedor escolhido",
  "gpBook.notify.chosenGp.body":
    "O prazo fechou e o portal escolheu o fornecedor de menor preço. O book segue com a Wellmix.",
  "gpBook.notify.chosen.subject":
    "Book de GP nº {n}: Supplier escolhido pelo menor preço",
  "gpBook.notify.chosen.body":
    "Os preços do aceite vencedor estão nos itens. Confira e feche o book.",
  "gpBook.notify.chat.fromGp": "Book de GP nº {n}: mensagem do GP",
  "gpBook.notify.chat.fromSupplier": "Book nº {n}: mensagem do Fornecedor",
  "gpBook.task.offer.title": "Dar o aceite no book do GP nº {n}",
  "gpBook.task.offer.detail":
    "{items} item(ns): diga se faz e o preço de cada um",
  "gpBook.task.send.title": "Enviar o book que você está preenchendo",
  "gpBook.task.send.detail": "{items} item(ns) · {file}",
  "gpBook.task.sampling.title": "Validar a amostra: {item}",
  "gpBook.task.sampling.detail": "Consulta nº {n}",
  "gpBook.task.sampleReview.title": "Aprovar a amostra: {item}",
  "gpBook.task.sampleReview.detail": "Pedido de amostras #{n}",
  "gpBook.saved.sampleReview": "Decisão da amostra registrada.",
  "gpBook.card.sampleReview": "Amostras do pedido para aprovar",
  "gpBook.sampleReview.hint":
    "As fotos (e, na amostra emergencial, o vídeo) que o fornecedor carregou de cada produto. Aprove a amostra, ou reprove com o motivo para o fornecedor ajustar. O passo seguinte só abre com a amostra de todos os produtos aprovada.",
  "gpBook.sampleReview.order": "Pedido de amostras #{n}",
  "gpBook.sampleReview.urgent": "Emergencial",
  "gpBook.sampleReview.status.pending": "Para aprovar",
  "gpBook.sampleReview.status.done": "Aprovada",
  "gpBook.sampleReview.status.rejected": "Reprovada: esperando o fornecedor",
  "gpBook.sampleReview.file.sample_photo_box": "Foto da caixa",
  "gpBook.sampleReview.file.sample_photo_out": "Fora da caixa",
  "gpBook.sampleReview.file.sample_photo_scale": "Na balança",
  "gpBook.sampleReview.file.sample_photo_water": "Balança com água",
  "gpBook.sampleReview.file.sample_photo_numbered": "Caixas numeradas",
  "gpBook.sampleReview.file.sample_photo_package": "Embalagem",
  "gpBook.sampleReview.file.sample_video": "Vídeo do produto",
  "gpBook.sampleReview.note": "Motivo (obrigatório para reprovar)",
  "gpBook.sampleReview.lastNote": "Motivo da reprovação: {note}",
  "gpBook.sampleReview.approve": "Aprovar a amostra",
  "gpBook.sampleReview.reject": "Reprovar",
  "gpBook.error.reject_note_short":
    "Para reprovar, escreva o motivo (pelo menos 10 letras).",
  "gpBook.error.sample_media_missing":
    "A amostra ainda não tem as fotos (ou o vídeo) obrigatórias do fornecedor.",
  "gpBook.task.inspection.title":
    "Validar o relatório de inspeção do pedido #{n}",
  "gpBook.task.inspection.detail": "{count} produto(s) enviados para validar",
  "gpBook.error.gp_offer_closed": "O prazo deste book já fechou.",
  "gpBook.error.gp_offer_declare_required":
    "Marque a declaração de que você pode fabricar os itens.",
  "gpBook.error.gp_offer_currency_required": "Escolha a moeda dos preços.",
  "gpBook.error.gp_offer_incoterm_required": "Escolha FOB ou EXW.",
  "gpBook.error.gp_offer_prices_required":
    "Informe o preço de todos os itens (acima de zero).",
  "gpBook.error.gp_art_required": "Escolha o arquivo da arte.",
  "bookingLots.error.gp_art_required": "Escolha o arquivo da arte.",
  "gpBook.error.gp_chat_empty": "Escreva a mensagem.",
  "gpBook.error.gp_book_chosen": "O Supplier deste book já está escolhido.",
  "bookingLots.error.gp_book_chosen":
    "O Supplier deste book já está escolhido.",
  "gpBook.error.gp_book_family_required":
    "Escolha a família do book antes de convidar.",
  "bookingLots.error.gp_book_family_required":
    "Escolha a família do book antes de convidar.",
  "gpBook.error.booking_family_invalid": "Linha de produtos desconhecida.",
  "bookingLots.error.booking_family_invalid": "Linha de produtos desconhecida.",
  "gpBook.error.sampling_reason_required":
    "Diga o motivo para reprovar a amostra.",
  "gpBook.error.sampling_not_submitted": "A amostra ainda não foi enviada.",
  "gpBook.error.not_found": "Não encontrado.",
  "gpBook.indication.title": "Meu Supplier e minha fábrica (opcional)",
  "gpBook.indication.hint":
    "Se quiser, indique o seu Supplier e a sua fábrica. Não é obrigatório. No envio do book, o Supplier indicado é cadastrado, recebe por e-mail o acesso dele ao portal e é convidado a dar o preço junto com os outros fornecedores. Continua vencendo o menor preço: o seu Supplier só tem a preferência se empatar no menor preço com outro fornecedor. Para tirar a indicação, apague os campos e grave.",
  "gpBook.indication.saved":
    "Indicação gravada. Ela vale quando você enviar o book.",
  "gpBook.indication.supplierName": "Supplier (nome da empresa)",
  "gpBook.indication.supplierEmail": "E-mail do Supplier",
  "gpBook.indication.supplierEmailHint":
    "É o login dele: o acesso ao portal chega neste e-mail.",
  "gpBook.indication.supplierContact": "Pessoa de contato",
  "gpBook.indication.country": "País do Supplier",
  "gpBook.indication.countryHint": "Em branco: China.",
  "gpBook.indication.factoryName": "Fábrica (nome)",
  "gpBook.indication.factoryHint":
    "Só registro para a Wellmix; a fábrica não recebe acesso.",
  "gpBook.indication.factoryCountry": "País da fábrica",
  "gpBook.indication.save": "Gravar a indicação",
  "gpBook.indication.yourSupplier": "Supplier que você indicou: {name}.",
  "gpBook.indication.yourFactory": "Fábrica que você indicou: {name}.",
  "gpBook.indication.rule":
    "Vence o menor preço; o seu Supplier só tem a preferência no empate.",
  "gpBook.panel.gpSupplier": "Supplier indicado pelo GP:",
  "gpBook.panel.gpFactory": "Fábrica indicada pelo GP:",
  "gpBook.panel.preference":
    "O indicado só tem a preferência no empate do menor preço; fora do empate, vence o menor preço.",
  "gpBook.panel.indicated": "Indicado pelo GP",
  "gpBook.notify.indication.subject":
    "Book nº {n}: o GP indicou Supplier ou fábrica",
  "gpBook.notify.indication.supplier":
    "Supplier indicado: {name} (já era cadastrado).",
  "gpBook.notify.indication.supplierNew":
    "Supplier indicado: {name} (cadastro novo, criado pela indicação).",
  "gpBook.notify.indication.login.has": "Ele já tinha login.",
  "gpBook.notify.indication.login.created":
    "O login dele foi criado e o e-mail de definir a senha foi enviado.",
  "gpBook.notify.indication.login.missing":
    "Ele está sem login: gere o acesso no cadastro para ele poder responder.",
  "gpBook.notify.indication.factory":
    "Fábrica indicada: {name} (já era cadastrada).",
  "gpBook.notify.indication.factoryNew":
    "Fábrica indicada: {name} (cadastro novo, sem login).",
  "gpBook.notify.indication.rule":
    "O Supplier indicado concorre com os da família e só tem a preferência no empate do menor preço.",
  "gpBook.error.gp_indication_name_required": "Informe o nome do Supplier.",
  "bookingLots.error.gp_indication_name_required":
    "Informe o nome do Supplier.",
  "gpBook.error.gp_indication_email_required":
    "Informe um e-mail válido do Supplier: é por ele que o acesso ao portal chega.",
  "bookingLots.error.gp_indication_email_required":
    "Informe um e-mail válido do Supplier: é por ele que o acesso ao portal chega.",
  "gpBook.error.gp_indication_email_taken":
    "Este e-mail já é usado por outro acesso do portal. Informe outro e-mail do Supplier.",
  "bookingLots.error.gp_indication_email_taken":
    "Este e-mail já é usado por outro acesso do portal. Informe outro e-mail do Supplier.",
};

export const en: Record<keyof typeof pt, string> = {
  "gpBook.bookOfGp": "GP book no. {n}",
  "gpBook.backToBooks": "Back to books",
  "gpBook.subtitle.gp":
    "Your book: invited suppliers, the choice, the sample and the inspection",
  "gpBook.subtitle.supplier":
    "Book created by a GP: see the items, say whether you can make them and the price of each",
  "gpBook.heading.owner":
    "GP book: the supplier is chosen by the portal after you send it",
  "gpBook.heading.supplier": "Book created by a GP",
  "gpBook.launch.hint":
    "GP book: upload the sheet with the items and photos. Nothing is required at this stage: no price, no supplier and no store. After uploading, add the art of each item and send.",
  "gpBook.launch.family": "Product line (family)",
  "gpBook.launch.familyHint":
    "Suppliers of this line are invited when you send the book. If blank, Wellmix chooses the line.",
  "gpBook.launch.familyNone": "Let Wellmix choose",
  "gpBook.art.title": "Item art",
  "gpBook.art.hint":
    "Upload the art of each item (image or PDF). Invited suppliers see the art, the photos and the specification.",
  "gpBook.art.upload": "Upload art",
  "gpBook.art.send": "Send art",
  "gpBook.art.view": "View art",
  "gpBook.col.line": "No.",
  "gpBook.col.photo": "Photo",
  "gpBook.col.art": "Art",
  "gpBook.col.item": "Item",
  "gpBook.col.items": "Items",
  "gpBook.col.spec": "Specification",
  "gpBook.col.qty": "Quantity",
  "gpBook.col.price": "Unit price",
  "gpBook.col.book": "Book",
  "gpBook.col.due": "Answer by",
  "gpBook.col.status": "Status",
  "gpBook.col.supplier": "Supplier",
  "gpBook.col.incoterm": "Incoterm",
  "gpBook.col.currency": "Currency",
  "gpBook.col.sum": "Sum of prices",
  "gpBook.col.sumUsd": "Sum in USD",
  "gpBook.col.answered": "Answered on",
  "gpBook.col.note": "Note",
  "gpBook.spec.carton": "{n} pieces per carton",
  "gpBook.offers.title": "GP books to answer",
  "gpBook.settings.sla": "GP book invitation deadline (days)",
  "gpBook.settings.slaHint":
    "Calendar days for the invited Suppliers to accept and price each item of the GP book.",
  "gpBook.offers.hint":
    "A GP created these books. Open them, see the items and say whether you can make them and the price of each, within the deadline.",
  "gpBook.offers.answer": "Answer",
  "gpBook.offers.open": "Open",
  "gpBook.offer.yours": "Your answer:",
  "gpBook.offer.status.invited": "Awaiting answer",
  "gpBook.offer.status.accepted": "Acceptance sent",
  "gpBook.offer.status.declined": "Declined",
  "gpBook.offer.status.won": "Chosen",
  "gpBook.offer.status.lost": "Not chosen",
  "gpBook.stage.preparing": "Being filled in",
  "gpBook.stage.family": "Waiting for the product line",
  "gpBook.stage.offers": "Waiting for suppliers",
  "gpBook.stage.no_offer": "Deadline closed with no acceptance",
  "gpBook.stage.chosen": "Supplier chosen",
  "gpBook.stage.preparing.gp": "You have not sent this book yet.",
  "gpBook.stage.family.gp":
    "Wellmix will choose the product line; then the suppliers of that line are invited.",
  "gpBook.stage.offers.gp":
    "Suppliers of the line were invited. At the deadline the portal chooses the lowest price.",
  "gpBook.stage.no_offer.gp":
    "No supplier accepted within the deadline. Wellmix will invite again or appoint a supplier.",
  "gpBook.stage.chosen.gp":
    "The supplier is chosen and the book moves on with Wellmix. You validate the sample (if any) and the inspection here.",
  "gpBook.stage.preparing.supplier": "Book being filled in.",
  "gpBook.stage.family.supplier": "Waiting for Wellmix.",
  "gpBook.stage.offers.supplier":
    "Say whether you can make these items and the price of each by the deadline. At the deadline the portal chooses the lowest price.",
  "gpBook.stage.no_offer.supplier": "The deadline of this book has closed.",
  "gpBook.stage.chosen.supplier":
    "The deadline closed and the supplier was chosen.",
  "gpBook.stage.preparing.wellmix": "The GP is still filling it in.",
  "gpBook.stage.family.wellmix":
    "Choose the family of the book: its Suppliers are invited right away.",
  "gpBook.stage.offers.wellmix":
    "The Suppliers of the family answer until the deadline. Then the portal chooses the lowest-price acceptance, which becomes the Supplier of the book.",
  "gpBook.stage.no_offer.wellmix":
    "The deadline closed with no acceptance. Invite again or set the Supplier in the book field.",
  "gpBook.stage.chosen.wellmix":
    "Supplier chosen by lowest price; their prices are on the items. The book follows the normal path, with the GP validating the sample and the inspection.",
  "gpBook.card.status": "Book status",
  "gpBook.card.answer": "Your acceptance",
  "gpBook.card.items": "Book items",
  "gpBook.card.sampling": "Samples to validate",
  "gpBook.card.inspection": "Order inspection",
  "gpBook.card.chat": "Conversation",
  "gpBook.family": "Line: {name}",
  "gpBook.dueAt": "Deadline: {when}",
  "gpBook.counts":
    "{invited} invited · {answered} answered · {accepted} accepted",
  "gpBook.items.empty": "This book has no items.",
  "gpBook.answer.hint":
    "Enter the unit price of each item. The acceptance is only valid with a price on every item.",
  "gpBook.answer.incoterm": "Incoterm",
  "gpBook.answer.currency": "Currency",
  "gpBook.answer.note": "Note (optional)",
  "gpBook.answer.declare":
    "I declare that I can manufacture every item of this book, with the art and specification shown, at the prices given.",
  "gpBook.answer.accept": "Send acceptance",
  "gpBook.answer.decline": "I will not make it",
  "gpBook.answer.declineConfirm": "Decline this book?",
  "gpBook.saved.accept":
    "Acceptance sent. You can correct the prices until the deadline.",
  "gpBook.saved.decline": "Decline recorded.",
  "gpBook.saved.sampling": "Sample decision recorded.",
  "gpBook.sampling.hint":
    "The supplier sends photos and videos of the sample; you approve or reject (with the reason).",
  "gpBook.sampling.status.pending": "Waiting for the supplier",
  "gpBook.sampling.status.submitted": "Sent: to validate",
  "gpBook.sampling.status.approved": "Approved",
  "gpBook.sampling.status.rejected": "Rejected: the supplier sends again",
  "gpBook.sampling.round": "Round {n}",
  "gpBook.sampling.note": "Reason (required to reject)",
  "gpBook.sampling.approve": "Approve sample",
  "gpBook.sampling.reject": "Reject",
  "gpBook.inspection.hint":
    "Open the inspection report of each order and validate the products sent by the supplier.",
  "gpBook.inspection.order": "Inspection report of order #{n}",
  "gpBook.inspection.progress":
    "· {submitted} to validate · {approved} of {total} validated",
  "gpBook.chat.hint.gp":
    'You talk to the Supplier without seeing who they are; they only see "GP".',
  "gpBook.chat.hint.supplier":
    "You talk to the GP who created the book; names are not shown to either side.",
  "gpBook.chat.title.gp": "GP",
  "gpBook.chat.title.chosen": "Supplier (chosen)",
  "gpBook.chat.title.supplierN": "Supplier {n}",
  "gpBook.chat.gp": "GP",
  "gpBook.chat.supplier": "Supplier",
  "gpBook.chat.me": "You",
  "gpBook.chat.empty": "No messages yet.",
  "gpBook.chat.write": "Write a message",
  "gpBook.chat.send": "Send message",
  "gpBook.panel.title": "GP book",
  "gpBook.panel.gp": "GP: {name}",
  "gpBook.panel.reopen": "Invite again",
  "gpBook.panel.invited":
    "Suppliers of the family invited, with a new deadline.",
  "gpBook.panel.arts": "Item art:",
  "gpBook.panel.noLogin": "(no login)",
  "gpBook.panel.noOffers": "No Supplier invited yet.",
  "gpBook.panel.chat":
    "GP conversations with the Suppliers (only Wellmix sees the names)",
  "gpBook.notify.invite.subject":
    "GP book no. {n}: say whether you can make it",
  "gpBook.notify.invite.body":
    "{items} item(s) with art and specification. Send your acceptance with the price of each item within {days} day(s).",
  "gpBook.notify.noSupplier.subject":
    "GP book no. {n}: no Supplier in the family",
  "gpBook.notify.noSupplier.body":
    "The family of the book has no active Supplier linked. Link Suppliers to the family and invite again, or set the Supplier on the book.",
  "gpBook.notify.noOffer.subject":
    "GP book no. {n}: deadline closed with no acceptance",
  "gpBook.notify.noOffer.body":
    "No Supplier accepted. Invite again or set the Supplier on the book.",
  "gpBook.notify.won.subject": "GP book no. {n}: you were chosen",
  "gpBook.notify.won.body":
    "Your acceptance had the lowest price. The book moves on with Wellmix and appears in Books.",
  "gpBook.notify.lost.subject": "GP book no. {n}: another supplier was chosen",
  "gpBook.notify.lost.body":
    "Thank you for answering. The portal chose the lowest-price acceptance.",
  "gpBook.notify.chosenGp.subject": "Your book no. {n}: supplier chosen",
  "gpBook.notify.chosenGp.body":
    "The deadline closed and the portal chose the lowest-price supplier. The book moves on with Wellmix.",
  "gpBook.notify.chosen.subject":
    "GP book no. {n}: Supplier chosen by lowest price",
  "gpBook.notify.chosen.body":
    "The prices of the winning acceptance are on the items. Check and close the book.",
  "gpBook.notify.chat.fromGp": "GP book no. {n}: message from the GP",
  "gpBook.notify.chat.fromSupplier": "Book no. {n}: message from the Supplier",
  "gpBook.task.offer.title": "Answer GP book no. {n}",
  "gpBook.task.offer.detail":
    "{items} item(s): say whether you can make them and the price of each",
  "gpBook.task.send.title": "Send the book you are filling in",
  "gpBook.task.send.detail": "{items} item(s) · {file}",
  "gpBook.task.sampling.title": "Validate the sample: {item}",
  "gpBook.task.sampling.detail": "Inquiry no. {n}",
  "gpBook.task.sampleReview.title": "Approve the sample: {item}",
  "gpBook.task.sampleReview.detail": "Sample order #{n}",
  "gpBook.saved.sampleReview": "Sample decision recorded.",
  "gpBook.card.sampleReview": "Order samples to approve",
  "gpBook.sampleReview.hint":
    "The photos (and, for the urgent sample, the video) the supplier uploaded for each product. Approve the sample, or reject it with the reason for the supplier to adjust. The next step only opens once every product's sample is approved.",
  "gpBook.sampleReview.order": "Sample order #{n}",
  "gpBook.sampleReview.urgent": "Urgent",
  "gpBook.sampleReview.status.pending": "To approve",
  "gpBook.sampleReview.status.done": "Approved",
  "gpBook.sampleReview.status.rejected": "Rejected: waiting for the supplier",
  "gpBook.sampleReview.file.sample_photo_box": "Box photo",
  "gpBook.sampleReview.file.sample_photo_out": "Out of the box",
  "gpBook.sampleReview.file.sample_photo_scale": "On the scale",
  "gpBook.sampleReview.file.sample_photo_water": "Scale with water",
  "gpBook.sampleReview.file.sample_photo_numbered": "Numbered boxes",
  "gpBook.sampleReview.file.sample_photo_package": "Packaging",
  "gpBook.sampleReview.file.sample_video": "Product video",
  "gpBook.sampleReview.note": "Reason (required to reject)",
  "gpBook.sampleReview.lastNote": "Rejection reason: {note}",
  "gpBook.sampleReview.approve": "Approve the sample",
  "gpBook.sampleReview.reject": "Reject",
  "gpBook.error.reject_note_short":
    "To reject, write the reason (at least 10 letters).",
  "gpBook.error.sample_media_missing":
    "The sample does not have the supplier's required photos (or video) yet.",
  "gpBook.task.inspection.title":
    "Validate the inspection report of order #{n}",
  "gpBook.task.inspection.detail": "{count} product(s) sent to validate",
  "gpBook.error.gp_offer_closed": "The deadline of this book has closed.",
  "gpBook.error.gp_offer_declare_required":
    "Tick the declaration that you can manufacture the items.",
  "gpBook.error.gp_offer_currency_required":
    "Choose the currency of the prices.",
  "gpBook.error.gp_offer_incoterm_required": "Choose FOB or EXW.",
  "gpBook.error.gp_offer_prices_required":
    "Enter the price of every item (above zero).",
  "gpBook.error.gp_art_required": "Choose the art file.",
  "bookingLots.error.gp_art_required": "Choose the art file.",
  "gpBook.error.gp_chat_empty": "Write the message.",
  "gpBook.error.gp_book_chosen": "The Supplier of this book is already chosen.",
  "bookingLots.error.gp_book_chosen":
    "The Supplier of this book is already chosen.",
  "gpBook.error.gp_book_family_required":
    "Choose the family of the book before inviting.",
  "bookingLots.error.gp_book_family_required":
    "Choose the family of the book before inviting.",
  "gpBook.error.booking_family_invalid": "Unknown product line.",
  "bookingLots.error.booking_family_invalid": "Unknown product line.",
  "gpBook.error.sampling_reason_required":
    "Give the reason to reject the sample.",
  "gpBook.error.sampling_not_submitted": "The sample has not been sent yet.",
  "gpBook.error.not_found": "Not found.",
  "gpBook.indication.title": "My Supplier and my factory (optional)",
  "gpBook.indication.hint":
    "If you wish, name your Supplier and your factory. It is not required. When you send the book, the Supplier you named is registered, receives their own portal access by e-mail and is invited to quote along with the other suppliers. The lowest price still wins: your Supplier only has preference when tied at the lowest price with another supplier. To remove it, clear the fields and save.",
  "gpBook.indication.saved": "Saved. It takes effect when you send the book.",
  "gpBook.indication.supplierName": "Supplier (company name)",
  "gpBook.indication.supplierEmail": "Supplier e-mail",
  "gpBook.indication.supplierEmailHint":
    "This is their login: the portal access is sent to this e-mail.",
  "gpBook.indication.supplierContact": "Contact person",
  "gpBook.indication.country": "Supplier country",
  "gpBook.indication.countryHint": "Blank: China.",
  "gpBook.indication.factoryName": "Factory (name)",
  "gpBook.indication.factoryHint":
    "For Wellmix's records only; the factory gets no access.",
  "gpBook.indication.factoryCountry": "Factory country",
  "gpBook.indication.save": "Save",
  "gpBook.indication.yourSupplier": "Supplier you named: {name}.",
  "gpBook.indication.yourFactory": "Factory you named: {name}.",
  "gpBook.indication.rule":
    "The lowest price wins; your Supplier only has preference in a tie.",
  "gpBook.panel.gpSupplier": "Supplier named by the GP:",
  "gpBook.panel.gpFactory": "Factory named by the GP:",
  "gpBook.panel.preference":
    "The named Supplier only has preference when tied at the lowest price; otherwise the lowest price wins.",
  "gpBook.panel.indicated": "Named by the GP",
  "gpBook.notify.indication.subject":
    "Book no. {n}: the GP named a Supplier or factory",
  "gpBook.notify.indication.supplier":
    "Supplier named: {name} (already registered).",
  "gpBook.notify.indication.supplierNew":
    "Supplier named: {name} (new record, created from the GP's entry).",
  "gpBook.notify.indication.login.has": "They already had a login.",
  "gpBook.notify.indication.login.created":
    "Their login was created and the set-password e-mail was sent.",
  "gpBook.notify.indication.login.missing":
    "They have no login: create the access in the record so they can answer.",
  "gpBook.notify.indication.factory":
    "Factory named: {name} (already registered).",
  "gpBook.notify.indication.factoryNew":
    "Factory named: {name} (new record, no login).",
  "gpBook.notify.indication.rule":
    "The named Supplier competes with the family's suppliers and only has preference when tied at the lowest price.",
  "gpBook.error.gp_indication_name_required": "Enter the Supplier's name.",
  "bookingLots.error.gp_indication_name_required": "Enter the Supplier's name.",
  "gpBook.error.gp_indication_email_required":
    "Enter a valid Supplier e-mail: the portal access is sent to it.",
  "bookingLots.error.gp_indication_email_required":
    "Enter a valid Supplier e-mail: the portal access is sent to it.",
  "gpBook.error.gp_indication_email_taken":
    "This e-mail is already used by another portal login. Enter another Supplier e-mail.",
  "bookingLots.error.gp_indication_email_taken":
    "This e-mail is already used by another portal login. Enter another Supplier e-mail.",
};

export const zh: Record<keyof typeof pt, string> = {
  "gpBook.bookOfGp": "GP Book 第 {n} 号",
  "gpBook.backToBooks": "返回 Book",
  "gpBook.subtitle.gp": "您的 Book：受邀供应商、选定结果、样品与验货",
  "gpBook.subtitle.supplier":
    "GP 创建的 Book：查看产品，确认能否生产并填写每项价格",
  "gpBook.heading.owner": "GP Book：发送后由平台选定供应商",
  "gpBook.heading.supplier": "由 GP 创建的 Book",
  "gpBook.launch.hint":
    "GP Book：上传含产品和照片的表格。此阶段没有必填项：无需价格、供应商或门店。上传后为每个产品添加设计稿并发送。",
  "gpBook.launch.family": "产品线（品类）",
  "gpBook.launch.familyHint":
    "发送 Book 时将邀请该产品线的供应商。留空则由 Wellmix 选择。",
  "gpBook.launch.familyNone": "由 Wellmix 选择",
  "gpBook.art.title": "产品设计稿",
  "gpBook.art.hint":
    "上传每个产品的设计稿（图片或 PDF）。受邀供应商可看到设计稿、照片和规格。",
  "gpBook.art.upload": "上传设计稿",
  "gpBook.art.send": "提交设计稿",
  "gpBook.art.view": "查看设计稿",
  "gpBook.col.line": "序号",
  "gpBook.col.photo": "照片",
  "gpBook.col.art": "设计稿",
  "gpBook.col.item": "产品",
  "gpBook.col.items": "产品数",
  "gpBook.col.spec": "规格",
  "gpBook.col.qty": "数量",
  "gpBook.col.price": "单价",
  "gpBook.col.book": "Book ",
  "gpBook.col.due": "回复截止",
  "gpBook.col.status": "状态",
  "gpBook.col.supplier": "供应商",
  "gpBook.col.incoterm": "贸易术语",
  "gpBook.col.currency": "币种",
  "gpBook.col.sum": "价格合计",
  "gpBook.col.sumUsd": "美元合计",
  "gpBook.col.answered": "回复日期",
  "gpBook.col.note": "备注",
  "gpBook.spec.carton": "每箱 {n} 件",
  "gpBook.offers.title": "待回复的 GP Book",
  "gpBook.settings.sla": "GP Book 邀请期限（天）",
  "gpBook.settings.slaHint":
    "受邀供应商确认 GP Book 并为每个商品报价的自然日天数。",
  "gpBook.offers.hint":
    "以下 Book 由 GP 创建。请打开查看产品，并在截止前确认能否生产及每项价格。",
  "gpBook.offers.answer": "回复",
  "gpBook.offers.open": "打开",
  "gpBook.offer.yours": "您的回复：",
  "gpBook.offer.status.invited": "待回复",
  "gpBook.offer.status.accepted": "已提交确认",
  "gpBook.offer.status.declined": "已拒绝",
  "gpBook.offer.status.won": "已选中",
  "gpBook.offer.status.lost": "未选中",
  "gpBook.stage.preparing": "填写中",
  "gpBook.stage.family": "等待产品线",
  "gpBook.stage.offers": "等待供应商",
  "gpBook.stage.no_offer": "截止时无人确认",
  "gpBook.stage.chosen": "已选定供应商",
  "gpBook.stage.preparing.gp": "您尚未发送此 Book。",
  "gpBook.stage.family.gp": "Wellmix 将选择产品线，之后邀请该产品线的供应商。",
  "gpBook.stage.offers.gp":
    "已邀请该产品线的供应商。截止时平台将选择价格最低者。",
  "gpBook.stage.no_offer.gp":
    "截止前没有供应商确认。Wellmix 将重新邀请或指定供应商。",
  "gpBook.stage.chosen.gp":
    "供应商已选定， Book 由 Wellmix 继续处理。您在此确认样品（如有）和验货。",
  "gpBook.stage.preparing.supplier": "Book 填写中。",
  "gpBook.stage.family.supplier": "等待 Wellmix。",
  "gpBook.stage.offers.supplier":
    "请在截止前确认能否生产这些产品并填写每项价格。截止时平台将选择价格最低者。",
  "gpBook.stage.no_offer.supplier": "此 Book 已截止。",
  "gpBook.stage.chosen.supplier": "已截止并选定供应商。",
  "gpBook.stage.preparing.wellmix": "GP 仍在填写。",
  "gpBook.stage.family.wellmix":
    "请选择 Book 的品类：将立即邀请该品类的供应商。",
  "gpBook.stage.offers.wellmix":
    "该品类的供应商在截止前回复。截止后平台选择价格最低的确认，成为 Book 的供应商。",
  "gpBook.stage.no_offer.wellmix":
    "截止时无人确认。请重新邀请或在 Book 中指定供应商。",
  "gpBook.stage.chosen.wellmix":
    "已按最低价选定供应商，其价格已填入各产品。 Book 按常规流程继续，由 GP 确认样品和验货。",
  "gpBook.card.status": "Book 状态",
  "gpBook.card.answer": "您的确认",
  "gpBook.card.items": "Book 产品",
  "gpBook.card.sampling": "待确认样品",
  "gpBook.card.inspection": "订单验货",
  "gpBook.card.chat": "对话",
  "gpBook.family": "产品线：{name}",
  "gpBook.dueAt": "截止：{when}",
  "gpBook.counts": "邀请 {invited} · 已回复 {answered} · 已确认 {accepted}",
  "gpBook.items.empty": "此 Book 没有产品。",
  "gpBook.answer.hint": "请填写每个产品的单价。所有产品都有价格才算有效确认。",
  "gpBook.answer.incoterm": "贸易术语",
  "gpBook.answer.currency": "币种",
  "gpBook.answer.note": "备注（可选）",
  "gpBook.answer.declare":
    "我声明能够按所示设计稿和规格、以所填价格生产此 Book 的全部产品。",
  "gpBook.answer.accept": "提交确认",
  "gpBook.answer.decline": "不生产",
  "gpBook.answer.declineConfirm": "确定拒绝此 Book ？",
  "gpBook.saved.accept": "确认已提交。截止前可修改价格。",
  "gpBook.saved.decline": "已记录拒绝。",
  "gpBook.saved.sampling": "样品决定已记录。",
  "gpBook.sampling.hint":
    "供应商提交样品照片和视频，由您通过或驳回（需说明原因）。",
  "gpBook.sampling.status.pending": "等待供应商",
  "gpBook.sampling.status.submitted": "已提交：待确认",
  "gpBook.sampling.status.approved": "已通过",
  "gpBook.sampling.status.rejected": "已驳回：供应商重新提交",
  "gpBook.sampling.round": "第 {n} 轮",
  "gpBook.sampling.note": "原因（驳回时必填）",
  "gpBook.sampling.approve": "通过样品",
  "gpBook.sampling.reject": "驳回",
  "gpBook.inspection.hint": "打开每个订单的验货报告，确认供应商提交的产品。",
  "gpBook.inspection.order": "订单 #{n} 验货报告",
  "gpBook.inspection.progress":
    "· 待确认 {submitted} · 已确认 {approved}/{total}",
  "gpBook.chat.hint.gp": "您与供应商对话但看不到对方身份；对方只看到“GP”。",
  "gpBook.chat.hint.supplier": "您与创建 Book 的 GP 对话；双方都看不到姓名。",
  "gpBook.chat.title.gp": "GP",
  "gpBook.chat.title.chosen": "供应商（已选定）",
  "gpBook.chat.title.supplierN": "供应商 {n}",
  "gpBook.chat.gp": "GP",
  "gpBook.chat.supplier": "供应商",
  "gpBook.chat.me": "您",
  "gpBook.chat.empty": "暂无消息。",
  "gpBook.chat.write": "输入消息",
  "gpBook.chat.send": "发送消息",
  "gpBook.panel.title": "GP Book",
  "gpBook.panel.gp": "GP：{name}",
  "gpBook.panel.reopen": "重新邀请",
  "gpBook.panel.invited": "已邀请该品类的供应商，并设新的截止时间。",
  "gpBook.panel.arts": "产品设计稿：",
  "gpBook.panel.noLogin": "（无登录）",
  "gpBook.panel.noOffers": "尚未邀请供应商。",
  "gpBook.panel.chat": "GP 与供应商的对话（仅 Wellmix 可见姓名）",
  "gpBook.notify.invite.subject": "GP Book 第 {n} 号：请确认能否生产",
  "gpBook.notify.invite.body":
    "{items} 个产品，含设计稿和规格。请在 {days} 天内提交确认及每项价格。",
  "gpBook.notify.noSupplier.subject": "GP Book 第 {n} 号：该品类没有供应商",
  "gpBook.notify.noSupplier.body":
    "该品类没有关联的有效供应商。请关联后重新邀请，或在 Book 中指定供应商。",
  "gpBook.notify.noOffer.subject": "GP Book 第 {n} 号：截止时无人确认",
  "gpBook.notify.noOffer.body":
    "没有供应商确认。请重新邀请或在 Book 中指定供应商。",
  "gpBook.notify.won.subject": "GP Book 第 {n} 号：您已被选中",
  "gpBook.notify.won.body":
    "您的报价最低。 Book 由 Wellmix 继续处理，并显示在 Book 列表中。",
  "gpBook.notify.lost.subject": "GP Book 第 {n} 号：已选定其他供应商",
  "gpBook.notify.lost.body": "感谢回复。平台已选择价格最低的确认。",
  "gpBook.notify.chosenGp.subject": "您的 Book 第 {n} 号：已选定供应商",
  "gpBook.notify.chosenGp.body":
    "已截止，平台选择了价格最低的供应商。 Book 由 Wellmix 继续处理。",
  "gpBook.notify.chosen.subject": "GP Book 第 {n} 号：已按最低价选定供应商",
  "gpBook.notify.chosen.body": "中选报价已填入各产品。请核对并关闭 Book。",
  "gpBook.notify.chat.fromGp": "GP Book 第 {n} 号：GP 的消息",
  "gpBook.notify.chat.fromSupplier": "Book 第 {n} 号：供应商的消息",
  "gpBook.task.offer.title": "回复 GP Book 第 {n} 号",
  "gpBook.task.offer.detail": "{items} 个产品：确认能否生产并填写每项价格",
  "gpBook.task.send.title": "发送您正在填写的 Book",
  "gpBook.task.send.detail": "{items} 个产品 · {file}",
  "gpBook.task.sampling.title": "确认样品：{item}",
  "gpBook.task.sampling.detail": "询价第 {n} 号",
  "gpBook.task.sampleReview.title": "批准样品：{item}",
  "gpBook.task.sampleReview.detail": "样品订单 #{n}",
  "gpBook.saved.sampleReview": "样品决定已记录。",
  "gpBook.card.sampleReview": "待批准的订单样品",
  "gpBook.sampleReview.hint":
    "供应商为每个产品上传的照片（紧急样品还有视频）。批准样品，或说明原因驳回以便供应商调整。所有产品的样品获批后，下一步才会开启。",
  "gpBook.sampleReview.order": "样品订单 #{n}",
  "gpBook.sampleReview.urgent": "紧急",
  "gpBook.sampleReview.status.pending": "待批准",
  "gpBook.sampleReview.status.done": "已批准",
  "gpBook.sampleReview.status.rejected": "已驳回：等待供应商",
  "gpBook.sampleReview.file.sample_photo_box": "包装盒照片",
  "gpBook.sampleReview.file.sample_photo_out": "拆盒照片",
  "gpBook.sampleReview.file.sample_photo_scale": "称重照片",
  "gpBook.sampleReview.file.sample_photo_water": "加水称重",
  "gpBook.sampleReview.file.sample_photo_numbered": "编号箱子",
  "gpBook.sampleReview.file.sample_photo_package": "包装",
  "gpBook.sampleReview.file.sample_video": "产品视频",
  "gpBook.sampleReview.note": "原因（驳回时必填）",
  "gpBook.sampleReview.lastNote": "驳回原因：{note}",
  "gpBook.sampleReview.approve": "批准样品",
  "gpBook.sampleReview.reject": "驳回",
  "gpBook.error.reject_note_short": "驳回时请写明原因（至少 10 个字）。",
  "gpBook.error.sample_media_missing":
    "样品尚未收到供应商必需的照片（或视频）。",
  "gpBook.task.inspection.title": "确认订单 #{n} 的验货报告",
  "gpBook.task.inspection.detail": "{count} 个产品待确认",
  "gpBook.error.gp_offer_closed": "此 Book 已截止。",
  "gpBook.error.gp_offer_declare_required": "请勾选能够生产这些产品的声明。",
  "gpBook.error.gp_offer_currency_required": "请选择价格币种。",
  "gpBook.error.gp_offer_incoterm_required": "请选择 FOB 或 EXW。",
  "gpBook.error.gp_offer_prices_required": "请填写所有产品的价格（大于零）。",
  "gpBook.error.gp_art_required": "请选择设计稿文件。",
  "bookingLots.error.gp_art_required": "请选择设计稿文件。",
  "gpBook.error.gp_chat_empty": "请输入消息。",
  "gpBook.error.gp_book_chosen": "此 Book 已选定供应商。",
  "bookingLots.error.gp_book_chosen": "此 Book 已选定供应商。",
  "gpBook.error.gp_book_family_required": "邀请前请先选择 Book 的品类。",
  "bookingLots.error.gp_book_family_required": "邀请前请先选择 Book 的品类。",
  "gpBook.error.booking_family_invalid": "未知的产品线。",
  "bookingLots.error.booking_family_invalid": "未知的产品线。",
  "gpBook.error.sampling_reason_required": "请说明驳回样品的原因。",
  "gpBook.error.sampling_not_submitted": "样品尚未提交。",
  "gpBook.error.not_found": "未找到。",
  "gpBook.indication.title": "我的供应商和工厂（可选）",
  "gpBook.indication.hint":
    "如有需要，可填写您的供应商和工厂，非必填。发送 Book 时，所填供应商会被登记，通过电子邮件收到自己的门户访问权限，并与其他供应商一起受邀报价。仍以最低价为准：只有在与其他供应商并列最低价时，您的供应商才优先。如需取消，请清空字段并保存。",
  "gpBook.indication.saved": "已保存。发送 Book 时生效。",
  "gpBook.indication.supplierName": "供应商（公司名称）",
  "gpBook.indication.supplierEmail": "供应商电子邮件",
  "gpBook.indication.supplierEmailHint":
    "这是对方的登录名：门户访问权限将发送到此邮箱。",
  "gpBook.indication.supplierContact": "联系人",
  "gpBook.indication.country": "供应商所在国家",
  "gpBook.indication.countryHint": "留空：China。",
  "gpBook.indication.factoryName": "工厂（名称）",
  "gpBook.indication.factoryHint": "仅供 Wellmix 记录；工厂不会获得访问权限。",
  "gpBook.indication.factoryCountry": "工厂所在国家",
  "gpBook.indication.save": "保存",
  "gpBook.indication.yourSupplier": "您填写的供应商：{name}。",
  "gpBook.indication.yourFactory": "您填写的工厂：{name}。",
  "gpBook.indication.rule": "最低价胜出；仅在并列时您的供应商优先。",
  "gpBook.panel.gpSupplier": "GP 指定的供应商：",
  "gpBook.panel.gpFactory": "GP 指定的工厂：",
  "gpBook.panel.preference": "指定供应商仅在并列最低价时优先；否则最低价胜出。",
  "gpBook.panel.indicated": "GP 指定",
  "gpBook.notify.indication.subject": "Book {n} 号：GP 指定了供应商或工厂",
  "gpBook.notify.indication.supplier": "指定供应商：{name}（已登记）。",
  "gpBook.notify.indication.supplierNew":
    "指定供应商：{name}（新登记，由 GP 填写创建）。",
  "gpBook.notify.indication.login.has": "对方已有登录。",
  "gpBook.notify.indication.login.created": "已创建登录并发送设置密码的邮件。",
  "gpBook.notify.indication.login.missing":
    "对方没有登录：请在登记中创建访问权限以便其答复。",
  "gpBook.notify.indication.factory": "指定工厂：{name}（已登记）。",
  "gpBook.notify.indication.factoryNew": "指定工厂：{name}（新登记，无登录）。",
  "gpBook.notify.indication.rule":
    "指定供应商与该品类供应商一同竞争，仅在并列最低价时优先。",
  "gpBook.error.gp_indication_name_required": "请填写供应商名称。",
  "bookingLots.error.gp_indication_name_required": "请填写供应商名称。",
  "gpBook.error.gp_indication_email_required":
    "请填写有效的供应商电子邮件：门户访问权限将发送到该邮箱。",
  "bookingLots.error.gp_indication_email_required":
    "请填写有效的供应商电子邮件：门户访问权限将发送到该邮箱。",
  "gpBook.error.gp_indication_email_taken":
    "该电子邮件已被门户的其他登录使用，请填写供应商的其他邮箱。",
  "bookingLots.error.gp_indication_email_taken":
    "该电子邮件已被门户的其他登录使用，请填写供应商的其他邮箱。",
};
