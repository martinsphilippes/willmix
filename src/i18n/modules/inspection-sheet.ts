/**
 * Relatório de inspeção por produto do pedido (planilha FOR-CI-0001;
 * docs/INSPECTION_SHEET.md): as colunas da planilha, os grupos de foto, o
 * envio do fornecedor e a validação da Wellmix. Mesmas chaves em pt, en e zh.
 */
export const pt = {
  "inspectionSheet.doneOutside":
    "A inspeção deste pedido foi concluída pelo Sankhya (o pedido já está num marco adiante). O relatório por produto não é exigido e fica só para consulta.",
  "inspectionSheet.fullScreen": "Abrir em tela cheia",
  "inspectionSheet.phone.hint":
    "Toque no produto para enviar as fotos e informar os dados dele.",
  "inspectionSheet.product.title": "produto {n} de {total}",
  "inspectionSheet.product.position": "{n} de {total}",
  "inspectionSheet.product.missingCount": "faltam {n}",
  "inspectionSheet.product.missing":
    "Para enviar este produto faltam {photos} foto(s) obrigatória(s) e {fields} dado(s).",
  "inspectionSheet.product.weights":
    "O peso bruto precisa ser maior que o peso líquido (peça e caixa master).",
  "inspectionSheet.product.ready":
    "Produto completo: pronto para enviar para validação.",
  "inspectionSheet.product.photos": "Fotos",
  "inspectionSheet.product.photosHint":
    "Cada foto é gravada na hora, sem precisar salvar. Depois de enviar uma, a próxima está logo abaixo.",
  "inspectionSheet.product.photoStep": "Foto {n} de {total}",
  "inspectionSheet.product.take": "Tirar foto",
  "inspectionSheet.product.choose": "Escolher fotos",
  "inspectionSheet.product.sent": "{n} enviada(s)",
  "inspectionSheet.product.fill": "Dados a informar",
  "inspectionSheet.product.fillHint":
    "O que o portal ainda não tem deste produto. Em amarelo: ainda falta.",
  "inspectionSheet.product.portal": "Dados que o portal já tem",
  "inspectionSheet.product.portalHint":
    "Confira. Se o que você mediu for diferente, informe o medido no campo abaixo do dado.",
  "inspectionSheet.product.data": "Dados do produto",
  "inspectionSheet.product.submit": "Salvar e enviar este produto",
  "inspectionSheet.product.submitHint":
    "Depois de enviado, o produto só muda se a Wellmix devolver.",
  "inspectionSheet.product.prev": "← Anterior",
  "inspectionSheet.product.next": "Próximo →",
  "inspectionSheet.product.all": "Todos os produtos",
  "inspectionSheet.product.navHint":
    "Ao mudar de produto, o que foi digitado é gravado.",
  "inspectionSheet.error.inspection_sheet_product_incomplete":
    "Este produto ainda não está completo: faltam fotos obrigatórias ou dados (em amarelo). O que foi digitado ficou gravado.",
  "inspectionSheet.walk.title": "Como anda a inspeção deste pedido",
  "inspectionSheet.walk.report":
    "Relatório por produto: fotos e dados de cada produto",
  "inspectionSheet.walk.statement":
    "Vídeo da produção e declaração de conformidade",
  "inspectionSheet.walk.review": "Validação de cada produto (aprova o SKU)",
  "inspectionSheet.walk.count": "{done} de {total}",
  "inspectionSheet.walk.returned": "{n} devolvido(s)",
  "inspectionSheet.walk.bySupplier": "Fornecedor",
  "inspectionSheet.walk.byWellmix": "Wellmix",
  "inspectionSheet.legacy.title": "Inspeção no formato antigo (histórico)",
  "inspectionSheet.legacy.hint":
    "Fotos e medidas enviadas por pedido, antes do relatório por produto. Só para consulta.",
  "inspectionSheet.review.rejectProduct": "Reprovar o produto (qualidade)",
  "inspectionSheet.review.rejectProductHint":
    "Conta uma tentativa de aprovação. O fornecedor corrige o produto, diz o que corrigiu e reenvia a linha.",
  "inspectionSheet.review.rejectProductNote": "O que está errado no produto",
  "inspectionSheet.review.rejectProductSubmit": "Reprovar o produto",
  "inspectionSheet.quality.rejected": "Produto reprovado (tentativa {n})",
  "inspectionSheet.quality.fixed": "Corrigido: {text}",
  "inspectionSheet.quality.fixLabel": "O que foi corrigido no produto",
  "inspectionSheet.done.product_rejected":
    "Produto reprovado. O fornecedor foi avisado.",
  "inspectionSheet.error.inspection_sheet_fix_required":
    "Produto reprovado: escreva o que foi corrigido para reenviar a linha. O que foi digitado ficou gravado.",
  "inspectionSheet.sku.inSheet":
    "A aprovação, a devolução e a reprovação de cada produto ficam no relatório de inspeção.",
  "inspectionSheet.measured.label": "Medido, se diferente",
  "inspectionSheet.measured.placeholder": "medido",
  "inspectionSheet.measured.shown": "Medido: {value}",
  "inspectionSheet.review.useMeasured":
    "Atualizar o cadastro com o medido pelo fornecedor ({n} dado(s) diferente(s))",
  "inspectionSheet.review.awaitingConformity":
    "Para validar, falta a declaração de conformidade do fornecedor.",
  "inspectionSheet.review.approveHint":
    "Validar aprova o SKU e copia para o cadastro do produto o que o fornecedor informou.",
  "inspectionSheet.sku.approveHere": "Aprovar pelo relatório de inspeção",
  "production.error.use_inspection_sheet":
    "Neste pedido, o SKU é aprovado ao validar a linha dele no relatório de inspeção.",
  "inspectionSheet.title": "Relatório de inspeção · pedido #{n}",
  "inspectionSheet.subtitle":
    "Planilha FOR-CI-0001: uma linha por produto do pedido. O fornecedor envia as fotos de cada grupo e informa o que o portal ainda não tem; a Wellmix valida cada linha.",
  "inspectionSheet.back": "← Voltar ao pedido",
  "inspectionSheet.open": "Relatório de inspeção",
  "inspectionSheet.orderHint":
    "Fotos e dados de cada produto do pedido (planilha FOR-CI-0001), validados pela Wellmix.",
  "inspectionSheet.orderProgress":
    "{approved} de {total} produtos validados · {submitted} aguardando a Wellmix",
  "inspectionSheet.status.draft": "A preencher",
  "inspectionSheet.status.submitted": "Enviado: aguardando a Wellmix",
  "inspectionSheet.status.approved": "Aprovado",
  "inspectionSheet.status.rejected": "Restrição: parado até resolver",
  "inspectionSheet.col.product": "Produto",
  "inspectionSheet.col.review": "Validação",
  "inspectionSheet.field.trackNumber": "Track Number",
  "inspectionSheet.field.wellmixCode": "Código Wellmix",
  "inspectionSheet.field.factoryCode": "Código da fábrica",
  "inspectionSheet.field.productLengthCm":
    "Comprimento do produto, sem embalagem (cm)",
  "inspectionSheet.field.productWidthCm":
    "Largura do produto, sem embalagem (cm)",
  "inspectionSheet.field.productHeightCm":
    "Altura do produto, sem embalagem (cm)",
  "inspectionSheet.field.packLengthCm": "Comprimento da embalagem (cm)",
  "inspectionSheet.field.packWidthCm": "Largura da embalagem (cm)",
  "inspectionSheet.field.packHeightCm": "Altura da embalagem (cm)",
  "inspectionSheet.field.ean13": "EAN-13 (código de barras)",
  "inspectionSheet.field.dun14Master": "DUN-14 (caixa master)",
  "inspectionSheet.field.dun14Inner": "DUN-14 (caixa inner)",
  "inspectionSheet.field.currency": "Moeda (USD/RMB)",
  "inspectionSheet.field.price": "Preço",
  "inspectionSheet.field.masterQty": "Peças na caixa master",
  "inspectionSheet.field.innerQty": "Peças na caixa inner",
  "inspectionSheet.field.cartons": "Caixas do pedido",
  "inspectionSheet.field.pieces": "Peças do pedido",
  "inspectionSheet.field.masterLengthCm": "Comprimento da caixa master (cm)",
  "inspectionSheet.field.masterWidthCm": "Largura da caixa master (cm)",
  "inspectionSheet.field.masterHeightCm": "Altura da caixa master (cm)",
  "inspectionSheet.field.innerLengthCm": "Comprimento da caixa inner (cm)",
  "inspectionSheet.field.innerWidthCm": "Largura da caixa inner (cm)",
  "inspectionSheet.field.innerHeightCm": "Altura da caixa inner (cm)",
  "inspectionSheet.field.cbmPerCarton": "CBM (por caixa)",
  "inspectionSheet.field.cbmTotal": "CBM total",
  "inspectionSheet.field.grossUnitKg": "Peso bruto da peça, com embalagem (kg)",
  "inspectionSheet.field.netUnitKg": "Peso líquido da peça, sem embalagem (kg)",
  "inspectionSheet.field.grossMasterKg": "Peso bruto da caixa master (kg)",
  "inspectionSheet.field.netMasterKg": "Peso líquido da caixa master (kg)",
  "inspectionSheet.photo.packed": "Item dentro da embalagem",
  "inspectionSheet.photo.unpacked": "Item fora da embalagem",
  "inspectionSheet.photo.scale": "Item na balança",
  "inspectionSheet.photo.master": "Caixa master na balança, com as marcações",
  "inspectionSheet.photo.cutout": "Item sem fundo (transparente), PNG ou PSD",
  "inspectionSheet.slot.packed_front": "Frente",
  "inspectionSheet.slot.packed_back": "Verso",
  "inspectionSheet.slot.packed_sides": "Laterais",
  "inspectionSheet.slot.unpacked": "Item fora da embalagem",
  "inspectionSheet.slot.assortment": "Sortimento: cada variação",
  "inspectionSheet.slot.scale_unpacked": "Sem a embalagem, na balança",
  "inspectionSheet.slot.scale_packed": "Com a embalagem, na balança",
  "inspectionSheet.slot.master_scale": "Caixa master na balança",
  "inspectionSheet.slot.master_marks": "Marcações da caixa (shipping marks)",
  "inspectionSheet.slot.cutout": "Arquivo sem fundo",
  "inspectionSheet.photo.add": "Adicionar foto",
  "inspectionSheet.photo.addFile": "Enviar PNG ou PSD",
  "inspectionSheet.photo.remove": "Tirar a foto",
  "inspectionSheet.photo.removeConfirm": "Tirar esta foto do relatório?",
  "inspectionSheet.photo.missing": "falta",
  "inspectionSheet.photo.optional": "opcional",
  "inspectionSheet.value.missing": "Informe",
  "inspectionSheet.legend":
    "Fundo branco: o portal já tem o dado. Campo aberto: o fornecedor informa. Em amarelo: ainda falta. Caixas do pedido e CBM total são calculados. Abaixo do dado do portal, o fornecedor informa o medido quando for diferente (em vermelho para a Wellmix).",
  "inspectionSheet.fromSupplier": "informado pelo fornecedor",
  "inspectionSheet.noProducts": "Este pedido não tem produtos.",
  "inspectionSheet.save": "Salvar",
  "inspectionSheet.submit": "Salvar e enviar para validação",
  "inspectionSheet.submitHint":
    "São enviadas as linhas completas (todas as fotos obrigatórias e todos os dados). Depois de enviada, a linha só muda se a Wellmix devolver.",
  "inspectionSheet.review.approve": "Validar",
  "inspectionSheet.review.approveAll": "Validar todas as enviadas ({n})",
  "inspectionSheet.review.return": "Devolver",
  "inspectionSheet.review.note": "O que o fornecedor precisa corrigir",
  "inspectionSheet.review.returnSubmit": "Devolver ao fornecedor",
  "inspectionSheet.review.returned": "Devolvido pela Wellmix: {note}",
  "inspectionSheet.review.concluded":
    "Relatório validado: todos os produtos conferidos pela Wellmix.",
  "inspectionSheet.review.waiting": "Aguardando o fornecedor enviar.",
  "inspectionSheet.sentBy": "Enviado por {name} em {date}",
  "inspectionSheet.done.saved": "Dados gravados.",
  "inspectionSheet.done.submitted": "Enviado para a Wellmix validar.",
  "inspectionSheet.done.approved": "Linha validada.",
  "inspectionSheet.done.rejected": "Devolvido ao fornecedor.",
  "inspectionSheet.error.inspection_sheet_closed":
    "Este pedido está encerrado: o relatório não muda mais.",
  "inspectionSheet.error.inspection_sheet_locked":
    "Esta linha já foi enviada. Ela só muda se a Wellmix devolver.",
  "inspectionSheet.error.inspection_sheet_no_file":
    "Escolha a foto ou o arquivo.",
  "inspectionSheet.error.inspection_sheet_slot_full":
    "Este grupo já tem o máximo de 8 fotos. Tire uma para enviar outra.",
  "inspectionSheet.error.inspection_sheet_nothing":
    "Não há linha em aberto para enviar.",
  "inspectionSheet.error.inspection_sheet_incomplete":
    "Nenhuma linha está completa: faltam fotos obrigatórias ou dados (marcados em amarelo). O que foi digitado ficou gravado.",
  "inspectionSheet.error.inspection_sheet_weights":
    "O peso bruto precisa ser maior que o peso líquido (peça e caixa master). O que foi digitado ficou gravado.",
  "inspectionSheet.error.inspection_sheet_note_required":
    "Escreva o que o fornecedor precisa corrigir.",
  "inspectionSheet.error.inspection_sheet_not_submitted":
    "Esta linha não está aguardando validação.",
  "inspectionSheet.error.inspection_sheet_invalid":
    "Valor inválido: use números maiores que zero; EAN-13 com 13 dígitos e DUN-14 com 14.",
  "inspectionSheet.error.item_not_found":
    "Produto não encontrado neste pedido.",
  "inspectionSheet.notify.sent.subject":
    "Relatório de inspeção do pedido #{n}: validar",
  "inspectionSheet.notify.sent.body":
    "O fornecedor enviou {count} produto(s) do relatório de inspeção. Confira as fotos e os dados e valide cada linha.",
  "inspectionSheet.notify.returned.subject":
    "Relatório de inspeção do pedido #{n}: corrigir",
  "inspectionSheet.notify.returned.body":
    "A Wellmix devolveu uma linha do relatório de inspeção: {note}",
  "inspectionSheet.task.fill.title":
    "Preencher o relatório de inspeção · pedido #{n}",
  "inspectionSheet.task.fill.detail":
    "{count} produto(s) sem as fotos e os dados enviados.",
  "inspectionSheet.task.redo.title":
    "Corrigir o relatório de inspeção · pedido #{n}",
  "inspectionSheet.task.redo.detail":
    "{count} produto(s) devolvido(s) pela Wellmix.",
  "inspectionSheet.task.review.title":
    "Validar o relatório de inspeção · pedido #{n}",
  "inspectionSheet.task.review.detail":
    "{count} produto(s) enviado(s) pelo fornecedor.",
  "req.inspection_sheet_sent":
    "Relatório de inspeção enviado (fotos e dados de cada produto)",
  "req.inspection_sheet_approved":
    "Relatório de inspeção validado pela Wellmix",
  "purchaseSequence.gate.inspectionSheet": "Relatório de inspeção",
};

export const en: Record<keyof typeof pt, string> = {
  "inspectionSheet.doneOutside":
    "The inspection of this order was completed by Sankhya (the order is already at a later milestone). The report by product is not required and is for reference only.",
  "inspectionSheet.fullScreen": "Open full screen",
  "inspectionSheet.phone.hint":
    "Tap a product to send its photos and fill in its data.",
  "inspectionSheet.product.title": "product {n} of {total}",
  "inspectionSheet.product.position": "{n} of {total}",
  "inspectionSheet.product.missingCount": "{n} missing",
  "inspectionSheet.product.missing":
    "To send this product, {photos} required photo(s) and {fields} value(s) are still missing.",
  "inspectionSheet.product.weights":
    "Gross weight must be greater than net weight (piece and master carton).",
  "inspectionSheet.product.ready":
    "Product complete: ready to send for validation.",
  "inspectionSheet.product.photos": "Photos",
  "inspectionSheet.product.photosHint":
    "Each photo is saved right away, no need to save. After sending one, the next is right below.",
  "inspectionSheet.product.photoStep": "Photo {n} of {total}",
  "inspectionSheet.product.take": "Take photo",
  "inspectionSheet.product.choose": "Choose photos",
  "inspectionSheet.product.sent": "{n} sent",
  "inspectionSheet.product.fill": "Data to fill in",
  "inspectionSheet.product.fillHint":
    "What the portal does not have yet for this product. In yellow: still missing.",
  "inspectionSheet.product.portal": "Data the portal already has",
  "inspectionSheet.product.portalHint":
    "Check it. If what you measured is different, enter the measured value in the field below.",
  "inspectionSheet.product.data": "Product data",
  "inspectionSheet.product.submit": "Save and send this product",
  "inspectionSheet.product.submitHint":
    "Once sent, the product only changes if Wellmix returns it.",
  "inspectionSheet.product.prev": "← Previous",
  "inspectionSheet.product.next": "Next →",
  "inspectionSheet.product.all": "All products",
  "inspectionSheet.product.navHint":
    "When you move to another product, what you typed is saved.",
  "inspectionSheet.error.inspection_sheet_product_incomplete":
    "This product is not complete yet: required photos or values (in yellow) are missing. What you typed was saved.",
  "inspectionSheet.walk.title": "How the inspection of this order is going",
  "inspectionSheet.walk.report":
    "Report by product: photos and data of each product",
  "inspectionSheet.walk.statement": "Production video and conformity statement",
  "inspectionSheet.walk.review":
    "Validation of each product (approves the SKU)",
  "inspectionSheet.walk.count": "{done} of {total}",
  "inspectionSheet.walk.returned": "{n} returned",
  "inspectionSheet.walk.bySupplier": "Supplier",
  "inspectionSheet.walk.byWellmix": "Wellmix",
  "inspectionSheet.legacy.title": "Inspection in the old format (history)",
  "inspectionSheet.legacy.hint":
    "Photos and measurements sent per order, before the report by product. For reference only.",
  "inspectionSheet.review.rejectProduct": "Reject the product (quality)",
  "inspectionSheet.review.rejectProductHint":
    "Counts as an approval attempt. The supplier fixes the product, says what was fixed and sends the row again.",
  "inspectionSheet.review.rejectProductNote": "What is wrong with the product",
  "inspectionSheet.review.rejectProductSubmit": "Reject the product",
  "inspectionSheet.quality.rejected": "Product rejected (attempt {n})",
  "inspectionSheet.quality.fixed": "Fixed: {text}",
  "inspectionSheet.quality.fixLabel": "What was fixed in the product",
  "inspectionSheet.done.product_rejected":
    "Product rejected. The supplier was notified.",
  "inspectionSheet.error.inspection_sheet_fix_required":
    "Rejected product: write what was fixed to send the row again. What you typed was saved.",
  "inspectionSheet.sku.inSheet":
    "Approving, returning and rejecting each product is done in the inspection report.",
  "inspectionSheet.measured.label": "Measured, if different",
  "inspectionSheet.measured.placeholder": "measured",
  "inspectionSheet.measured.shown": "Measured: {value}",
  "inspectionSheet.review.useMeasured":
    "Update the product record with the supplier's measurements ({n} different value(s))",
  "inspectionSheet.review.awaitingConformity":
    "To validate, the supplier's conformity statement is still missing.",
  "inspectionSheet.review.approveHint":
    "Validating approves the SKU and copies what the supplier filled in to the product record.",
  "inspectionSheet.sku.approveHere": "Approve in the inspection report",
  "production.error.use_inspection_sheet":
    "In this order, the SKU is approved by validating its row in the inspection report.",
  "inspectionSheet.title": "Inspection report · order #{n}",
  "inspectionSheet.subtitle":
    "Sheet FOR-CI-0001: one row per product of the order. The supplier sends the photos of each group and fills in what the portal does not have yet; Wellmix validates each row.",
  "inspectionSheet.back": "← Back to the order",
  "inspectionSheet.open": "Inspection report",
  "inspectionSheet.orderHint":
    "Photos and data of each product of the order (sheet FOR-CI-0001), validated by Wellmix.",
  "inspectionSheet.orderProgress":
    "{approved} of {total} products validated · {submitted} waiting for Wellmix",
  "inspectionSheet.status.draft": "To fill in",
  "inspectionSheet.status.submitted": "Sent: waiting for Wellmix",
  "inspectionSheet.status.approved": "Approved",
  "inspectionSheet.status.rejected": "Restriction: on hold until fixed",
  "inspectionSheet.col.product": "Product",
  "inspectionSheet.col.review": "Validation",
  "inspectionSheet.field.trackNumber": "Track Number",
  "inspectionSheet.field.wellmixCode": "Wellmix Code",
  "inspectionSheet.field.factoryCode": "Factory Code",
  "inspectionSheet.field.productLengthCm":
    "Product length, without packing (cm)",
  "inspectionSheet.field.productWidthCm": "Product width, without packing (cm)",
  "inspectionSheet.field.productHeightCm":
    "Product height, without packing (cm)",
  "inspectionSheet.field.packLengthCm": "Packing length (cm)",
  "inspectionSheet.field.packWidthCm": "Packing width (cm)",
  "inspectionSheet.field.packHeightCm": "Packing height (cm)",
  "inspectionSheet.field.ean13": "EAN-13 (bar code)",
  "inspectionSheet.field.dun14Master": "DUN-14 (master box)",
  "inspectionSheet.field.dun14Inner": "DUN-14 (inner box)",
  "inspectionSheet.field.currency": "Currency (USD/RMB)",
  "inspectionSheet.field.price": "Price",
  "inspectionSheet.field.masterQty": "Pieces in the master carton",
  "inspectionSheet.field.innerQty": "Pieces in the inner box",
  "inspectionSheet.field.cartons": "Order cartons",
  "inspectionSheet.field.pieces": "Order pieces",
  "inspectionSheet.field.masterLengthCm": "Master carton length (cm)",
  "inspectionSheet.field.masterWidthCm": "Master carton width (cm)",
  "inspectionSheet.field.masterHeightCm": "Master carton height (cm)",
  "inspectionSheet.field.innerLengthCm": "Inner box length (cm)",
  "inspectionSheet.field.innerWidthCm": "Inner box width (cm)",
  "inspectionSheet.field.innerHeightCm": "Inner box height (cm)",
  "inspectionSheet.field.cbmPerCarton": "CBM (per carton)",
  "inspectionSheet.field.cbmTotal": "Total CBM",
  "inspectionSheet.field.grossUnitKg": "G.W. unit piece, with packing (kg)",
  "inspectionSheet.field.netUnitKg": "N.W. unit piece, without packing (kg)",
  "inspectionSheet.field.grossMasterKg": "G.W. master carton (kg)",
  "inspectionSheet.field.netMasterKg": "N.W. master carton (kg)",
  "inspectionSheet.photo.packed": "The item inside the package",
  "inspectionSheet.photo.unpacked": "The item outside the package",
  "inspectionSheet.photo.scale": "The item on the scale",
  "inspectionSheet.photo.master":
    "Master box on the scale, showing shipping marks",
  "inspectionSheet.photo.cutout":
    "Item without background (transparent), PNG or PSD",
  "inspectionSheet.slot.packed_front": "Front",
  "inspectionSheet.slot.packed_back": "Back",
  "inspectionSheet.slot.packed_sides": "Sides",
  "inspectionSheet.slot.unpacked": "Item out of the package",
  "inspectionSheet.slot.assortment": "Assortment: each variation",
  "inspectionSheet.slot.scale_unpacked": "Without the package, on the scale",
  "inspectionSheet.slot.scale_packed": "With the package, on the scale",
  "inspectionSheet.slot.master_scale": "Master box on the scale",
  "inspectionSheet.slot.master_marks": "Shipping marks",
  "inspectionSheet.slot.cutout": "File without background",
  "inspectionSheet.photo.add": "Add photo",
  "inspectionSheet.photo.addFile": "Upload PNG or PSD",
  "inspectionSheet.photo.remove": "Remove the photo",
  "inspectionSheet.photo.removeConfirm": "Remove this photo from the report?",
  "inspectionSheet.photo.missing": "missing",
  "inspectionSheet.photo.optional": "optional",
  "inspectionSheet.value.missing": "Fill in",
  "inspectionSheet.legend":
    "White background: the portal already has the data. Open field: the supplier fills it in. In yellow: still missing. Order cartons and total CBM are calculated. Below the portal data, the supplier fills in the measured value when it is different (in red for Wellmix).",
  "inspectionSheet.fromSupplier": "filled in by the supplier",
  "inspectionSheet.noProducts": "This order has no products.",
  "inspectionSheet.save": "Save",
  "inspectionSheet.submit": "Save and send for validation",
  "inspectionSheet.submitHint":
    "Complete rows are sent (all required photos and all data). Once sent, a row only changes if Wellmix returns it.",
  "inspectionSheet.review.approve": "Validate",
  "inspectionSheet.review.approveAll": "Validate all sent rows ({n})",
  "inspectionSheet.review.return": "Return",
  "inspectionSheet.review.note": "What the supplier needs to fix",
  "inspectionSheet.review.returnSubmit": "Return to the supplier",
  "inspectionSheet.review.returned": "Returned by Wellmix: {note}",
  "inspectionSheet.review.concluded":
    "Report validated: all products checked by Wellmix.",
  "inspectionSheet.review.waiting": "Waiting for the supplier to send.",
  "inspectionSheet.sentBy": "Sent by {name} on {date}",
  "inspectionSheet.done.saved": "Data saved.",
  "inspectionSheet.done.submitted": "Sent for Wellmix to validate.",
  "inspectionSheet.done.approved": "Row validated.",
  "inspectionSheet.done.rejected": "Returned to the supplier.",
  "inspectionSheet.error.inspection_sheet_closed":
    "This order is closed: the report can no longer change.",
  "inspectionSheet.error.inspection_sheet_locked":
    "This row was already sent. It only changes if Wellmix returns it.",
  "inspectionSheet.error.inspection_sheet_no_file":
    "Choose the photo or the file.",
  "inspectionSheet.error.inspection_sheet_slot_full":
    "This group already has the maximum of 8 photos. Remove one to send another.",
  "inspectionSheet.error.inspection_sheet_nothing":
    "There is no open row to send.",
  "inspectionSheet.error.inspection_sheet_incomplete":
    "No row is complete: required photos or data are missing (in yellow). What you typed was saved.",
  "inspectionSheet.error.inspection_sheet_weights":
    "The gross weight must be greater than the net weight (piece and master carton). What you typed was saved.",
  "inspectionSheet.error.inspection_sheet_note_required":
    "Write what the supplier needs to fix.",
  "inspectionSheet.error.inspection_sheet_not_submitted":
    "This row is not waiting for validation.",
  "inspectionSheet.error.inspection_sheet_invalid":
    "Invalid value: use numbers greater than zero; EAN-13 with 13 digits and DUN-14 with 14.",
  "inspectionSheet.error.item_not_found": "Product not found in this order.",
  "inspectionSheet.notify.sent.subject":
    "Inspection report of order #{n}: validate",
  "inspectionSheet.notify.sent.body":
    "The supplier sent {count} product(s) of the inspection report. Check the photos and data and validate each row.",
  "inspectionSheet.notify.returned.subject":
    "Inspection report of order #{n}: fix",
  "inspectionSheet.notify.returned.body":
    "Wellmix returned a row of the inspection report: {note}",
  "inspectionSheet.task.fill.title":
    "Fill in the inspection report · order #{n}",
  "inspectionSheet.task.fill.detail":
    "{count} product(s) without photos and data sent.",
  "inspectionSheet.task.redo.title": "Fix the inspection report · order #{n}",
  "inspectionSheet.task.redo.detail": "{count} product(s) returned by Wellmix.",
  "inspectionSheet.task.review.title":
    "Validate the inspection report · order #{n}",
  "inspectionSheet.task.review.detail":
    "{count} product(s) sent by the supplier.",
  "req.inspection_sheet_sent":
    "Inspection report sent (photos and data of each product)",
  "req.inspection_sheet_approved": "Inspection report validated by Wellmix",
  "purchaseSequence.gate.inspectionSheet": "Inspection report",
};

export const zh: Record<keyof typeof pt, string> = {
  "inspectionSheet.doneOutside":
    "该订单的验货已由 Sankhya 标记完成（订单已处于后续里程碑）。无需提交按产品的报告，仅供查阅。",
  "inspectionSheet.fullScreen": "全屏打开",
  "inspectionSheet.phone.hint": "点击产品，上传该产品的照片并填写数据。",
  "inspectionSheet.product.title": "第 {n} 个产品，共 {total} 个",
  "inspectionSheet.product.position": "{n} / {total}",
  "inspectionSheet.product.missingCount": "还缺 {n} 项",
  "inspectionSheet.product.missing":
    "发送此产品还缺 {photos} 张必填照片和 {fields} 项数据。",
  "inspectionSheet.product.weights": "毛重必须大于净重（单件和外箱）。",
  "inspectionSheet.product.ready": "产品已填写完整：可以发送验证。",
  "inspectionSheet.product.photos": "照片",
  "inspectionSheet.product.photosHint":
    "每张照片上传后立即保存，无需点击保存。上传一张后，下一张就在下方。",
  "inspectionSheet.product.photoStep": "照片 {n} / {total}",
  "inspectionSheet.product.take": "拍照",
  "inspectionSheet.product.choose": "选择照片",
  "inspectionSheet.product.sent": "已上传 {n} 张",
  "inspectionSheet.product.fill": "需填写的数据",
  "inspectionSheet.product.fillHint":
    "门户尚未掌握的该产品数据。黄色：仍未填写。",
  "inspectionSheet.product.portal": "门户已有的数据",
  "inspectionSheet.product.portalHint":
    "请核对。如果您的测量值不同，请在数据下方的栏中填写实测值。",
  "inspectionSheet.product.data": "产品数据",
  "inspectionSheet.product.submit": "保存并发送此产品",
  "inspectionSheet.product.submitHint":
    "发送后，只有 Wellmix 退回时才能修改该产品。",
  "inspectionSheet.product.prev": "← 上一个",
  "inspectionSheet.product.next": "下一个 →",
  "inspectionSheet.product.all": "全部产品",
  "inspectionSheet.product.navHint": "切换产品时，已填写的内容会自动保存。",
  "inspectionSheet.error.inspection_sheet_product_incomplete":
    "此产品尚未填写完整：缺少必填照片或数据（黄色）。已填写的内容已保存。",
  "inspectionSheet.walk.title": "本订单验货进度",
  "inspectionSheet.walk.report": "按产品的报告：每个产品的照片和数据",
  "inspectionSheet.walk.statement": "生产视频和符合性声明",
  "inspectionSheet.walk.review": "逐个产品审核（批准 SKU）",
  "inspectionSheet.walk.count": "{done}/{total}",
  "inspectionSheet.walk.returned": "{n} 个被退回",
  "inspectionSheet.walk.bySupplier": "供应商",
  "inspectionSheet.walk.byWellmix": "Wellmix",
  "inspectionSheet.legacy.title": "旧格式的验货（历史记录）",
  "inspectionSheet.legacy.hint":
    "按产品报告启用之前，按订单提交的照片和测量数据。仅供查阅。",
  "inspectionSheet.review.rejectProduct": "产品不合格（质量）",
  "inspectionSheet.review.rejectProductHint":
    "计为一次审批尝试。供应商整改产品、说明整改内容并重新提交该行。",
  "inspectionSheet.review.rejectProductNote": "产品存在的问题",
  "inspectionSheet.review.rejectProductSubmit": "判定不合格",
  "inspectionSheet.quality.rejected": "产品不合格（第 {n} 次）",
  "inspectionSheet.quality.fixed": "已整改：{text}",
  "inspectionSheet.quality.fixLabel": "产品整改内容",
  "inspectionSheet.done.product_rejected": "产品已判定不合格，已通知供应商。",
  "inspectionSheet.error.inspection_sheet_fix_required":
    "产品不合格：请填写整改内容后再重新提交。已输入的内容已保存。",
  "inspectionSheet.sku.inSheet":
    "每个产品的通过、退回和不合格判定都在验货报告中进行。",
  "inspectionSheet.measured.label": "实测值（如不同）",
  "inspectionSheet.measured.placeholder": "实测",
  "inspectionSheet.measured.shown": "实测：{value}",
  "inspectionSheet.review.useMeasured":
    "用供应商的实测值更新产品档案（{n} 项不同）",
  "inspectionSheet.review.awaitingConformity":
    "需供应商提交符合性声明后才能通过。",
  "inspectionSheet.review.approveHint":
    "通过即批准该 SKU，并把供应商填写的数据写入产品档案。",
  "inspectionSheet.sku.approveHere": "在验货报告中批准",
  "production.error.use_inspection_sheet":
    "此订单的 SKU 需在验货报告中通过对应行来批准。",
  "inspectionSheet.title": "验货报告 · 订单 #{n}",
  "inspectionSheet.subtitle":
    "FOR-CI-0001 表格：订单中每个产品一行。供应商上传每组照片并填写系统中尚缺的信息；Wellmix 逐行审核。",
  "inspectionSheet.back": "← 返回订单",
  "inspectionSheet.open": "验货报告",
  "inspectionSheet.orderHint":
    "订单中每个产品的照片和数据（FOR-CI-0001 表格），由 Wellmix 审核。",
  "inspectionSheet.orderProgress":
    "已审核 {approved}/{total} 个产品 · {submitted} 个等待 Wellmix",
  "inspectionSheet.status.draft": "待填写",
  "inspectionSheet.status.submitted": "已提交：等待 Wellmix",
  "inspectionSheet.status.approved": "已批准",
  "inspectionSheet.status.rejected": "受限：解决前暂停",
  "inspectionSheet.col.product": "产品",
  "inspectionSheet.col.review": "审核",
  "inspectionSheet.field.trackNumber": "Track 编号",
  "inspectionSheet.field.wellmixCode": "Wellmix 编码",
  "inspectionSheet.field.factoryCode": "工厂货号",
  "inspectionSheet.field.productLengthCm": "产品长度，不含包装 (cm)",
  "inspectionSheet.field.productWidthCm": "产品宽度，不含包装 (cm)",
  "inspectionSheet.field.productHeightCm": "产品高度，不含包装 (cm)",
  "inspectionSheet.field.packLengthCm": "包装长度 (cm)",
  "inspectionSheet.field.packWidthCm": "包装宽度 (cm)",
  "inspectionSheet.field.packHeightCm": "包装高度 (cm)",
  "inspectionSheet.field.ean13": "EAN-13（条形码）",
  "inspectionSheet.field.dun14Master": "DUN-14（外箱）",
  "inspectionSheet.field.dun14Inner": "DUN-14（内盒）",
  "inspectionSheet.field.currency": "币种 (USD/RMB)",
  "inspectionSheet.field.price": "单价",
  "inspectionSheet.field.masterQty": "每外箱件数",
  "inspectionSheet.field.innerQty": "每内盒件数",
  "inspectionSheet.field.cartons": "订单箱数",
  "inspectionSheet.field.pieces": "订单件数",
  "inspectionSheet.field.masterLengthCm": "外箱长度 (cm)",
  "inspectionSheet.field.masterWidthCm": "外箱宽度 (cm)",
  "inspectionSheet.field.masterHeightCm": "外箱高度 (cm)",
  "inspectionSheet.field.innerLengthCm": "内盒长度 (cm)",
  "inspectionSheet.field.innerWidthCm": "内盒宽度 (cm)",
  "inspectionSheet.field.innerHeightCm": "内盒高度 (cm)",
  "inspectionSheet.field.cbmPerCarton": "CBM（每箱）",
  "inspectionSheet.field.cbmTotal": "总 CBM",
  "inspectionSheet.field.grossUnitKg": "单件毛重，含包装 (kg)",
  "inspectionSheet.field.netUnitKg": "单件净重，不含包装 (kg)",
  "inspectionSheet.field.grossMasterKg": "外箱毛重 (kg)",
  "inspectionSheet.field.netMasterKg": "外箱净重 (kg)",
  "inspectionSheet.photo.packed": "带包装的产品",
  "inspectionSheet.photo.unpacked": "不带包装的产品",
  "inspectionSheet.photo.scale": "产品称重",
  "inspectionSheet.photo.master": "外箱称重，显示唛头",
  "inspectionSheet.photo.cutout": "透明背景产品图，PNG 或 PSD",
  "inspectionSheet.slot.packed_front": "正面",
  "inspectionSheet.slot.packed_back": "背面",
  "inspectionSheet.slot.packed_sides": "侧面",
  "inspectionSheet.slot.unpacked": "拆包产品",
  "inspectionSheet.slot.assortment": "混装：每个款式",
  "inspectionSheet.slot.scale_unpacked": "不含包装称重",
  "inspectionSheet.slot.scale_packed": "含包装称重",
  "inspectionSheet.slot.master_scale": "外箱称重",
  "inspectionSheet.slot.master_marks": "唛头",
  "inspectionSheet.slot.cutout": "透明背景文件",
  "inspectionSheet.photo.add": "添加照片",
  "inspectionSheet.photo.addFile": "上传 PNG 或 PSD",
  "inspectionSheet.photo.remove": "移除照片",
  "inspectionSheet.photo.removeConfirm": "从报告中移除这张照片？",
  "inspectionSheet.photo.missing": "缺少",
  "inspectionSheet.photo.optional": "可选",
  "inspectionSheet.value.missing": "请填写",
  "inspectionSheet.legend":
    "白色背景：系统已有数据。可输入栏：由供应商填写。黄色：尚缺。订单箱数和总 CBM 自动计算。系统已有的数据下方，供应商可填写不同的实测值（Wellmix 处显示为红色）。",
  "inspectionSheet.fromSupplier": "供应商填写",
  "inspectionSheet.noProducts": "该订单没有产品。",
  "inspectionSheet.save": "保存",
  "inspectionSheet.submit": "保存并提交审核",
  "inspectionSheet.submitHint":
    "仅提交填写完整的行（所有必需照片和数据）。提交后，只有 Wellmix 退回时才能修改。",
  "inspectionSheet.review.approve": "通过",
  "inspectionSheet.review.approveAll": "全部通过（{n}）",
  "inspectionSheet.review.return": "退回",
  "inspectionSheet.review.note": "供应商需要修改的内容",
  "inspectionSheet.review.returnSubmit": "退回给供应商",
  "inspectionSheet.review.returned": "Wellmix 已退回：{note}",
  "inspectionSheet.review.concluded":
    "报告已审核：所有产品均已由 Wellmix 核对。",
  "inspectionSheet.review.waiting": "等待供应商提交。",
  "inspectionSheet.sentBy": "由 {name} 于 {date} 提交",
  "inspectionSheet.done.saved": "数据已保存。",
  "inspectionSheet.done.submitted": "已提交给 Wellmix 审核。",
  "inspectionSheet.done.approved": "该行已通过。",
  "inspectionSheet.done.rejected": "已退回给供应商。",
  "inspectionSheet.error.inspection_sheet_closed":
    "该订单已关闭：报告不可再修改。",
  "inspectionSheet.error.inspection_sheet_locked":
    "该行已提交，只有 Wellmix 退回后才能修改。",
  "inspectionSheet.error.inspection_sheet_no_file": "请选择照片或文件。",
  "inspectionSheet.error.inspection_sheet_slot_full":
    "该组最多 8 张照片，请先移除一张。",
  "inspectionSheet.error.inspection_sheet_nothing": "没有可提交的行。",
  "inspectionSheet.error.inspection_sheet_incomplete":
    "没有填写完整的行：缺少必需的照片或数据（黄色标记）。已输入的内容已保存。",
  "inspectionSheet.error.inspection_sheet_weights":
    "毛重必须大于净重（单件和外箱）。已输入的内容已保存。",
  "inspectionSheet.error.inspection_sheet_note_required":
    "请填写供应商需要修改的内容。",
  "inspectionSheet.error.inspection_sheet_not_submitted":
    "该行不在待审核状态。",
  "inspectionSheet.error.inspection_sheet_invalid":
    "数值无效：请输入大于零的数字；EAN-13 为 13 位，DUN-14 为 14 位。",
  "inspectionSheet.error.item_not_found": "该订单中未找到此产品。",
  "inspectionSheet.notify.sent.subject": "订单 #{n} 验货报告：待审核",
  "inspectionSheet.notify.sent.body":
    "供应商已提交验货报告中的 {count} 个产品。请核对照片和数据并逐行审核。",
  "inspectionSheet.notify.returned.subject": "订单 #{n} 验货报告：请修改",
  "inspectionSheet.notify.returned.body":
    "Wellmix 退回了验货报告中的一行：{note}",
  "inspectionSheet.task.fill.title": "填写验货报告 · 订单 #{n}",
  "inspectionSheet.task.fill.detail": "{count} 个产品尚未提交照片和数据。",
  "inspectionSheet.task.redo.title": "修改验货报告 · 订单 #{n}",
  "inspectionSheet.task.redo.detail": "{count} 个产品被 Wellmix 退回。",
  "inspectionSheet.task.review.title": "审核验货报告 · 订单 #{n}",
  "inspectionSheet.task.review.detail": "供应商已提交 {count} 个产品。",
  "req.inspection_sheet_sent": "验货报告已提交（每个产品的照片和数据）",
  "req.inspection_sheet_approved": "验货报告已由 Wellmix 审核",
  "purchaseSequence.gate.inspectionSheet": "验货报告",
};
