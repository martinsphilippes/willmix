/**
 * Inspeção pelo mapa do dono (20/12/2026; docs/INSPECTION_SHEET.md, seção
 * 10): fotos do sistema, fotos 1 a 7, o vídeo, os nove dados com a regra dos
 * 5% e o Sim ou Não de cada evidência. Mesmas chaves em pt, en e zh.
 */
export const pt = {
  "inspectionV2.legend":
    "Uma linha por produto (as variações juntas). Toque no produto para enviar as fotos, o vídeo e os dados, ou para validar cada um com Sim ou Não.",
  "inspectionV2.variants": "{n} variações",
  "inspectionV2.col.photos": "Fotos e vídeo",
  "inspectionV2.col.data": "Dados",
  "inspectionV2.col.alerts": "Alertas",
  "inspectionV2.col.review": "Validação",
  "inspectionV2.col.reviewCount": "{yes} Sim · {no} Não · de {total}",
  "inspectionV2.redo.title": "O que a Wellmix recusou",
  "inspectionV2.redo.hint":
    "Troque só o que está na lista (toque para ir direto) e envie o produto de novo.",
  "inspectionV2.redo.wellmix":
    "Parado até o Supplier trocar o que foi recusado.",
  "inspectionV2.alerts.sent":
    "Enviado assim mesmo com {n} valor(es) fora da tolerância do portal (5%, ou código diferente).",
  "inspectionV2.missing":
    "Para enviar este produto faltam {photos} foto(s) ou vídeo e {fields} dado(s).",
  "inspectionV2.weights": "O peso bruto precisa ser maior que o peso líquido.",
  "inspectionV2.system.title": "Foto do book",
  "inspectionV2.system.hint":
    "A primeira foto do item no book (na balança, sobre a lousa com as anotações): compare com o que está sendo produzido.",
  "inspectionV2.system.none": "O book deste item não tem foto.",
  "inspectionV2.slot.scale_unpacked":
    "Foto 1 · Produto sem embalagem na balança",
  "inspectionV2.slot.package_sides":
    "Foto 2 · Produto com os 6 lados da embalagem",
  "inspectionV2.slot.assortment": "Foto 3 · Produto com as cores misturadas",
  "inspectionV2.slot.package_label":
    "Foto 4 · Etiqueta do produto na embalagem",
  "inspectionV2.slot.master_dun": "Foto 5 · Caixa master com o DUN",
  "inspectionV2.slot.inner_dun": "Foto 6 · Caixa inner com o DUN da inner",
  "inspectionV2.slot.commercial": "Foto 7 · Foto comercial (agência)",
  "inspectionV2.slot.video": "Vídeo do produto",
  "inspectionV2.hint.scale_unpacked":
    "O produto fora da embalagem em cima da balança, com o visor legível.",
  "inspectionV2.hint.package_sides":
    "A embalagem do produto pelos 6 lados (frente, verso, as laterais, em cima e embaixo).",
  "inspectionV2.hint.assortment":
    "Todas as cores (variações) do produto juntas, na mesma foto.",
  "inspectionV2.hint.package_label":
    "A etiqueta na embalagem, com o código de barras (EAN) legível.",
  "inspectionV2.hint.master_dun": "A caixa master, com o código DUN legível.",
  "inspectionV2.hint.inner_dun": "A caixa inner, com o código DUN legível.",
  "inspectionV2.hint.commercial":
    "A foto comercial padrão que a agência enviou no passo Artwork: confira se é o mesmo produto.",
  "inspectionV2.hint.video": "O produto com e sem embalagem, funcionando.",
  "inspectionV2.video.add": "Enviar o vídeo",
  "inspectionV2.data.title": "Dados do produto",
  "inspectionV2.data.hint":
    "Informe o que você leu no produto e nas caixas. O portal compara com o que ele tem: valor fora dos 5% (ou código diferente) fica em vermelho na hora.",
  "inspectionV2.data.system": "No portal",
  "inspectionV2.data.informed": "Informado",
  "inspectionV2.data.placeholder": "O que você leu",
  "inspectionV2.data.alert": "Fora dos 5% do que o portal tem.",
  "inspectionV2.data.alertCode": "Diferente do código que o portal tem.",
  "inspectionV2.invalid.eanLength": "O EAN tem 13 dígitos.",
  "inspectionV2.invalid.dunLength": "O DUN tem 14 dígitos.",
  "inspectionV2.invalid.checkDigit":
    "O dígito verificador não confere: confira o código na etiqueta.",
  "inspectionV2.invalid.integer": "Informe um número inteiro maior que zero.",
  "inspectionV2.invalid.number": "Informe um número maior que zero.",
  "inspectionV2.invalid.text": "Texto longo demais.",
  "inspectionV2.bulk.hint":
    'Marque os produtos e use "Preencher" no alto da coluna para escrever o mesmo valor em todos eles; depois, "Salvar" ou "Enviar".',
  "inspectionV2.bulk.applies":
    'O valor vai para os {n} produto(s) marcado(s), no lugar do que estiver no campo; só fica gravado com o "Salvar" ou o "Enviar" da tabela.',
  "inspectionV2.bulk.skipped":
    "{n} produto(s) marcado(s) ficam de fora: este dado não está aberto para você neles.",
  "inspectionV2.bulk.none":
    "Nenhum dos produtos marcados tem este dado aberto para você.",
  "inspectionV2.bulk.value": "Valor",
  "inspectionV2.measures.title": "Medidas da embalagem e das caixas",
  "inspectionV2.measures.hint":
    "Vão para o cadastro do produto quando ele for aprovado. Não passam pela validação.",
  "inspectionV2.field.itemCode": "Código do item",
  "inspectionV2.field.ean13": "Código de barras do item (EAN)",
  "inspectionV2.field.dun14Master": "Código DUN da caixa master",
  "inspectionV2.field.masterQty": "Peças na caixa master",
  "inspectionV2.field.netUnitKg": "Peso líquido do item (kg)",
  "inspectionV2.field.grossUnitKg": "Peso bruto do item (kg)",
  "inspectionV2.field.cbmPerCarton": "CBM da caixa master",
  "inspectionV2.field.innerQty": "Peças na caixa inner",
  "inspectionV2.field.dun14Inner": "Código DUN da caixa inner",
  "inspectionV2.field.packLengthCm": "Embalagem: comprimento (cm)",
  "inspectionV2.field.packWidthCm": "Embalagem: largura (cm)",
  "inspectionV2.field.packHeightCm": "Embalagem: altura (cm)",
  "inspectionV2.field.masterLengthCm": "Caixa master: comprimento (cm)",
  "inspectionV2.field.masterWidthCm": "Caixa master: largura (cm)",
  "inspectionV2.field.masterHeightCm": "Caixa master: altura (cm)",
  "inspectionV2.field.innerLengthCm": "Caixa inner: comprimento (cm)",
  "inspectionV2.field.innerWidthCm": "Caixa inner: largura (cm)",
  "inspectionV2.field.innerHeightCm": "Caixa inner: altura (cm)",
  "inspectionV2.send.title": "Gravar e enviar",
  "inspectionV2.send.hint":
    'As fotos e o vídeo gravam na hora. Os dados gravam em "Salvar". Com valor fora da tolerância, corrija ou use "Enviar assim mesmo": a Wellmix recebe o alerta.',
  "inspectionV2.anyway": "Enviar assim mesmo (com alerta para a Wellmix)",
  "inspectionV2.review.yes": "Sim",
  "inspectionV2.review.no": "Não",
  "inspectionV2.review.pending": "Aguardando a validação",
  "inspectionV2.review.note": "Motivo do Não (obrigatório no Não)",
  "inspectionV2.review.refused": "Não: {note}",
  "inspectionV2.review.prev": "Não anterior: {note}",
  "inspectionV2.review.reply": "Resposta do Supplier: {text}",
  "inspectionV2.review.replyLabel": "Sua resposta (opcional): o que foi feito",
  "inspectionV2.review.replyRequired":
    "Sua resposta (obrigatória): a foto comercial não se troca aqui; diga o que foi feito no produto",
  "inspectionV2.review.summary": "{yes} Sim · {no} Não · {pending} sem decisão",
  "inspectionV2.review.save": "Gravar a validação",
  "inspectionV2.review.saveHint":
    "Marque Sim ou Não em cada foto, no vídeo e em cada dado acima. Todas Sim: o produto está aprovado. Algum Não: o produto fica em restrição e o Supplier recebe o link para trocar só o que foi recusado.",
  "inspectionV2.review.approveAll":
    "Sim para tudo o que falta (aprovar o produto)",
  "inspectionV2.review.useInformed":
    "Levar ao cadastro os {n} valores informados diferentes do portal",
  "inspectionV2.review.rejectProductHint":
    'Problema de qualidade no produto (não na foto ou no dado): conta uma tentativa e, no pedido de compra, soma 1 dia ao ETD. O "Não" de uma foto ou de um dado só pede ao Supplier a evidência de novo, sem contar tentativa.',
  "inspectionV2.ai.read": "A IA leu na foto: {read}",
  "inspectionV2.ai.mismatch":
    "A IA leu na foto {read}, que não bate com o informado ({value}).",
  "inspectionV2.ai.unread": "A IA não conseguiu ler o valor desta foto.",
  "inspectionSheet.done.reviewSaved":
    "Validação gravada. Falta decidir o resto das evidências.",
  "inspectionSheet.error.inspection_sheet_out_of_range":
    'Há valores fora da tolerância do portal (5%, ou código diferente). Corrija ou use "Enviar assim mesmo".',
  "inspectionSheet.error.inspection_sheet_reply_required":
    "A foto comercial foi recusada: escreva a sua resposta antes de enviar.",
  "inspectionSheet.error.inspection_sheet_evidence_locked":
    "Esta evidência já foi aprovada: só o que a Wellmix recusou pode ser trocado.",
  "inspectionSheet.error.inspection_sheet_no_decision":
    "Marque Sim ou Não em pelo menos uma evidência.",
  "inspectionSheet.notify.sentAlert.body":
    "{count} produto(s) enviado(s) para validar; {alerts} com valores fora da tolerância (enviados assim mesmo).",
  "commercialPhoto.title": "Foto comercial (agência)",
  "commercialPhoto.hint":
    "Além do artwork, a agência envia a foto comercial padrão do produto (feita depois de 7 dias de produção). Ela vira a foto 7 da inspeção, para conferir se é o mesmo produto. Não segura este passo.",
  "commercialPhoto.empty": "A agência ainda não enviou a foto comercial.",
  "commercialPhoto.sent": "Enviada",
  "commercialPhoto.waiting": "Aguardando a agência",
  "commercialPhoto.current": "Vale esta",
  "commercialPhoto.add": "Enviar a foto comercial",
  "commercialPhoto.remove": "Tirar a foto",
  "commercialPhoto.removeConfirm":
    "Tirar esta foto comercial? O arquivo fica no pedido.",
  "inspectionV2.commercial.missing":
    "A agência ainda não enviou a foto comercial no passo Artwork: a foto 7 entra na validação quando ela chegar.",
  "inspectionV2.ai.filled":
    "Preenchido pela IA com a balança da {photo}. Confira e corrija se precisar.",
  "inspectionV2.table.save": "Salvar os dados",
  "inspectionV2.table.submit": "Salvar e enviar os produtos completos",
  "inspectionV2.table.hint":
    "Os dados se preenchem aqui na tabela; as fotos e o vídeo, na tela de cada produto (ícone no fim da linha).",
};

export const en: Record<keyof typeof pt, string> = {
  "inspectionV2.legend":
    "One row per product (variations together). Tap the product to send the photos, the video and the data, or to validate each one with Yes or No.",
  "inspectionV2.variants": "{n} variations",
  "inspectionV2.col.photos": "Photos and video",
  "inspectionV2.col.data": "Data",
  "inspectionV2.col.alerts": "Alerts",
  "inspectionV2.col.review": "Validation",
  "inspectionV2.col.reviewCount": "{yes} Yes · {no} No · of {total}",
  "inspectionV2.redo.title": "What Wellmix refused",
  "inspectionV2.redo.hint":
    "Replace only what is listed (tap to go straight to it) and send the product again.",
  "inspectionV2.redo.wellmix":
    "On hold until the Supplier replaces what was refused.",
  "inspectionV2.alerts.sent":
    "Sent anyway with {n} value(s) outside the portal tolerance (5%, or a different code).",
  "inspectionV2.missing":
    "To send this product, {photos} photo(s) or video and {fields} data field(s) are missing.",
  "inspectionV2.weights":
    "The gross weight must be greater than the net weight.",
  "inspectionV2.system.title": "Book photo",
  "inspectionV2.system.hint":
    "The first photo of the item in the book (on the scale, over the whiteboard with the notes): compare it with what is being produced.",
  "inspectionV2.system.none": "The book of this item has no photo.",
  "inspectionV2.slot.scale_unpacked":
    "Photo 1 · Product without package on the scale",
  "inspectionV2.slot.package_sides":
    "Photo 2 · Product with the 6 sides of the package",
  "inspectionV2.slot.assortment": "Photo 3 · Product with mixed colors",
  "inspectionV2.slot.package_label": "Photo 4 · Product label on the package",
  "inspectionV2.slot.master_dun": "Photo 5 · Master carton with the DUN",
  "inspectionV2.slot.inner_dun": "Photo 6 · Inner carton with the inner DUN",
  "inspectionV2.slot.commercial": "Photo 7 · Commercial photo (agency)",
  "inspectionV2.slot.video": "Product video",
  "inspectionV2.hint.scale_unpacked":
    "The product out of its package on the scale, with a readable display.",
  "inspectionV2.hint.package_sides":
    "The product package from all 6 sides (front, back, sides, top and bottom).",
  "inspectionV2.hint.assortment":
    "All colors (variations) of the product together, in the same photo.",
  "inspectionV2.hint.package_label":
    "The label on the package, with a readable barcode (EAN).",
  "inspectionV2.hint.master_dun":
    "The master carton, with a readable DUN code.",
  "inspectionV2.hint.inner_dun": "The inner carton, with a readable DUN code.",
  "inspectionV2.hint.commercial":
    "The standard commercial photo the agency sent in the Artwork step: check it is the same product.",
  "inspectionV2.hint.video":
    "The product with and without the package, working.",
  "inspectionV2.video.add": "Send the video",
  "inspectionV2.data.title": "Product data",
  "inspectionV2.data.hint":
    "Enter what you read on the product and on the cartons. The portal compares it with what it has: a value outside 5% (or a different code) turns red right away.",
  "inspectionV2.data.system": "In the portal",
  "inspectionV2.data.informed": "Entered",
  "inspectionV2.data.placeholder": "What you read",
  "inspectionV2.data.alert": "Outside 5% of what the portal has.",
  "inspectionV2.data.alertCode": "Different from the code the portal has.",
  "inspectionV2.invalid.eanLength": "The EAN has 13 digits.",
  "inspectionV2.invalid.dunLength": "The DUN has 14 digits.",
  "inspectionV2.invalid.checkDigit":
    "The check digit does not match: check the code on the label.",
  "inspectionV2.invalid.integer": "Enter a whole number greater than zero.",
  "inspectionV2.invalid.number": "Enter a number greater than zero.",
  "inspectionV2.invalid.text": "Text too long.",
  "inspectionV2.bulk.hint":
    'Tick the products and use "Fill in" at the top of the column to write the same value in all of them; then "Save" or "Send".',
  "inspectionV2.bulk.applies":
    'The value goes to the {n} ticked product(s), replacing what is in the field; it is only stored with the table\'s "Save" or "Send".',
  "inspectionV2.bulk.skipped":
    "{n} ticked product(s) are left out: this data is not open for you in them.",
  "inspectionV2.bulk.none":
    "None of the ticked products has this data open for you.",
  "inspectionV2.bulk.value": "Value",
  "inspectionV2.measures.title": "Package and carton measurements",
  "inspectionV2.measures.hint":
    "They go to the product record when it is approved. They are not validated.",
  "inspectionV2.field.itemCode": "Item code",
  "inspectionV2.field.ean13": "Item barcode (EAN)",
  "inspectionV2.field.dun14Master": "Master carton DUN code",
  "inspectionV2.field.masterQty": "Pieces in the master carton",
  "inspectionV2.field.netUnitKg": "Item net weight (kg)",
  "inspectionV2.field.grossUnitKg": "Item gross weight (kg)",
  "inspectionV2.field.cbmPerCarton": "Master carton CBM",
  "inspectionV2.field.innerQty": "Pieces in the inner carton",
  "inspectionV2.field.dun14Inner": "Inner carton DUN code",
  "inspectionV2.field.packLengthCm": "Package: length (cm)",
  "inspectionV2.field.packWidthCm": "Package: width (cm)",
  "inspectionV2.field.packHeightCm": "Package: height (cm)",
  "inspectionV2.field.masterLengthCm": "Master carton: length (cm)",
  "inspectionV2.field.masterWidthCm": "Master carton: width (cm)",
  "inspectionV2.field.masterHeightCm": "Master carton: height (cm)",
  "inspectionV2.field.innerLengthCm": "Inner carton: length (cm)",
  "inspectionV2.field.innerWidthCm": "Inner carton: width (cm)",
  "inspectionV2.field.innerHeightCm": "Inner carton: height (cm)",
  "inspectionV2.send.title": "Save and send",
  "inspectionV2.send.hint":
    'Photos and the video are saved right away. Data is saved with "Save". With a value outside the tolerance, fix it or use "Send anyway": Wellmix gets the alert.',
  "inspectionV2.anyway": "Send anyway (with an alert to Wellmix)",
  "inspectionV2.review.yes": "Yes",
  "inspectionV2.review.no": "No",
  "inspectionV2.review.pending": "Waiting for validation",
  "inspectionV2.review.note": "Reason for No (required with No)",
  "inspectionV2.review.refused": "No: {note}",
  "inspectionV2.review.prev": "Previous No: {note}",
  "inspectionV2.review.reply": "Supplier's answer: {text}",
  "inspectionV2.review.replyLabel": "Your answer (optional): what was done",
  "inspectionV2.review.replyRequired":
    "Your answer (required): the commercial photo is not replaced here; say what was done on the product",
  "inspectionV2.review.summary": "{yes} Yes · {no} No · {pending} undecided",
  "inspectionV2.review.save": "Save the validation",
  "inspectionV2.review.saveHint":
    "Mark Yes or No on each photo, the video and each data field above. All Yes: the product is approved. Any No: the product is on hold and the Supplier gets the link to replace only what was refused.",
  "inspectionV2.review.approveAll":
    "Yes to everything left (approve the product)",
  "inspectionV2.review.useInformed":
    "Take to the product record the {n} entered values that differ from the portal",
  "inspectionV2.review.rejectProductHint":
    'Quality problem in the product (not in the photo or the data): counts one attempt and, in a purchase order, adds 1 day to the ETD. A "No" on a photo or a data field only asks the Supplier for the evidence again, without counting an attempt.',
  "inspectionV2.ai.read": "AI read in the photo: {read}",
  "inspectionV2.ai.mismatch":
    "AI read {read} in the photo, which does not match the entered value ({value}).",
  "inspectionV2.ai.unread": "AI could not read the value in this photo.",
  "inspectionSheet.done.reviewSaved":
    "Validation saved. The rest of the evidence still needs a decision.",
  "inspectionSheet.error.inspection_sheet_out_of_range":
    'Some values are outside the portal tolerance (5%, or a different code). Fix them or use "Send anyway".',
  "inspectionSheet.error.inspection_sheet_reply_required":
    "The commercial photo was refused: write your answer before sending.",
  "inspectionSheet.error.inspection_sheet_evidence_locked":
    "This evidence was already approved: only what Wellmix refused can be replaced.",
  "inspectionSheet.error.inspection_sheet_no_decision":
    "Mark Yes or No on at least one piece of evidence.",
  "inspectionSheet.notify.sentAlert.body":
    "{count} product(s) sent for validation; {alerts} with values outside the tolerance (sent anyway).",
  "commercialPhoto.title": "Commercial photo (agency)",
  "commercialPhoto.hint":
    "Besides the artwork, the agency sends the product's standard commercial photo (made after 7 days of production). It becomes photo 7 of the inspection, to check it is the same product. It does not hold this step.",
  "commercialPhoto.empty": "The agency has not sent the commercial photo yet.",
  "commercialPhoto.sent": "Sent",
  "commercialPhoto.waiting": "Waiting for the agency",
  "commercialPhoto.current": "This one counts",
  "commercialPhoto.add": "Send the commercial photo",
  "commercialPhoto.remove": "Remove the photo",
  "commercialPhoto.removeConfirm":
    "Remove this commercial photo? The file stays in the order.",
  "inspectionV2.commercial.missing":
    "The agency has not sent the commercial photo in the Artwork step yet: photo 7 enters the validation when it arrives.",
  "inspectionV2.ai.filled":
    "Filled in by AI from the scale in {photo}. Check it and fix it if needed.",
  "inspectionV2.table.save": "Save the data",
  "inspectionV2.table.submit": "Save and send the complete products",
  "inspectionV2.table.hint":
    "Fill in the data here in the table; the photos and the video on each product's screen (icon at the end of the row).",
};

export const zh: Record<keyof typeof pt, string> = {
  "inspectionV2.legend":
    "每个产品一行（各款式合并）。点击产品上传照片、视频和数据，或逐项用“是/否”审核。",
  "inspectionV2.variants": "{n} 个款式",
  "inspectionV2.col.photos": "照片和视频",
  "inspectionV2.col.data": "数据",
  "inspectionV2.col.alerts": "警示",
  "inspectionV2.col.review": "审核",
  "inspectionV2.col.reviewCount": "{yes} 是 · {no} 否 · 共 {total}",
  "inspectionV2.redo.title": "Wellmix 拒绝的内容",
  "inspectionV2.redo.hint":
    "只需更换列出的内容（点击直接跳转），然后重新提交该产品。",
  "inspectionV2.redo.wellmix": "暂停，等待供应商更换被拒绝的内容。",
  "inspectionV2.alerts.sent":
    "已强制提交，其中 {n} 个数值超出系统容差（5%，或编码不同）。",
  "inspectionV2.missing":
    "提交该产品还缺 {photos} 张照片或视频和 {fields} 项数据。",
  "inspectionV2.weights": "毛重必须大于净重。",
  "inspectionV2.system.title": "Book 照片",
  "inspectionV2.system.hint":
    "该产品在 book 中的第一张照片（放在秤上、白板上有标注）：请与正在生产的产品对比。",
  "inspectionV2.system.none": "该产品的 book 没有照片。",
  "inspectionV2.slot.scale_unpacked": "照片 1 · 无包装产品放在秤上",
  "inspectionV2.slot.package_sides": "照片 2 · 产品包装的 6 个面",
  "inspectionV2.slot.assortment": "照片 3 · 混色产品",
  "inspectionV2.slot.package_label": "照片 4 · 包装上的产品标签",
  "inspectionV2.slot.master_dun": "照片 5 · 外箱及 DUN 码",
  "inspectionV2.slot.inner_dun": "照片 6 · 内箱及内箱 DUN 码",
  "inspectionV2.slot.commercial": "照片 7 · 商业照片（设计公司）",
  "inspectionV2.slot.video": "产品视频",
  "inspectionV2.hint.scale_unpacked":
    "拆除包装的产品放在秤上，显示屏清晰可读。",
  "inspectionV2.hint.package_sides":
    "产品包装的 6 个面（正面、背面、两侧、顶部和底部）。",
  "inspectionV2.hint.assortment": "产品所有颜色（款式）放在同一张照片中。",
  "inspectionV2.hint.package_label": "包装上的标签，条形码（EAN）清晰可读。",
  "inspectionV2.hint.master_dun": "外箱，DUN 码清晰可读。",
  "inspectionV2.hint.inner_dun": "内箱，DUN 码清晰可读。",
  "inspectionV2.hint.commercial":
    "设计公司在 Artwork 步骤上传的标准商业照片：请确认是同一产品。",
  "inspectionV2.hint.video": "产品带包装和不带包装的运行视频。",
  "inspectionV2.video.add": "上传视频",
  "inspectionV2.data.title": "产品数据",
  "inspectionV2.data.hint":
    "填写您在产品和箱子上读到的数据。系统会与已有数据对比：超出 5%（或编码不同）会立即显示红色。",
  "inspectionV2.data.system": "系统中",
  "inspectionV2.data.informed": "填写值",
  "inspectionV2.data.placeholder": "您读到的数值",
  "inspectionV2.data.alert": "超出系统数据的 5%。",
  "inspectionV2.data.alertCode": "与系统中的编码不同。",
  "inspectionV2.invalid.eanLength": "EAN 为 13 位数字。",
  "inspectionV2.invalid.dunLength": "DUN 为 14 位数字。",
  "inspectionV2.invalid.checkDigit": "校验位不符：请核对标签上的编码。",
  "inspectionV2.invalid.integer": "请输入大于零的整数。",
  "inspectionV2.invalid.number": "请输入大于零的数字。",
  "inspectionV2.invalid.text": "文字过长。",
  "inspectionV2.bulk.hint":
    "勾选产品，点击列顶部的“填写”，为所有产品填写相同的值；然后点击“保存”或“提交”。",
  "inspectionV2.bulk.applies":
    "该值将填入已勾选的 {n} 个产品，替换字段中的内容；只有点击表格的“保存”或“提交”后才会保存。",
  "inspectionV2.bulk.skipped":
    "已勾选的 {n} 个产品不适用：您无法填写这些产品的此项数据。",
  "inspectionV2.bulk.none": "已勾选的产品中没有您可以填写此项数据的。",
  "inspectionV2.bulk.value": "数值",
  "inspectionV2.measures.title": "包装和箱子尺寸",
  "inspectionV2.measures.hint": "产品批准后写入产品档案。不参与审核。",
  "inspectionV2.field.itemCode": "产品编码",
  "inspectionV2.field.ean13": "产品条形码（EAN）",
  "inspectionV2.field.dun14Master": "外箱 DUN 码",
  "inspectionV2.field.masterQty": "外箱装数",
  "inspectionV2.field.netUnitKg": "产品净重（kg）",
  "inspectionV2.field.grossUnitKg": "产品毛重（kg）",
  "inspectionV2.field.cbmPerCarton": "外箱体积 CBM",
  "inspectionV2.field.innerQty": "内箱装数",
  "inspectionV2.field.dun14Inner": "内箱 DUN 码",
  "inspectionV2.field.packLengthCm": "包装：长（cm）",
  "inspectionV2.field.packWidthCm": "包装：宽（cm）",
  "inspectionV2.field.packHeightCm": "包装：高（cm）",
  "inspectionV2.field.masterLengthCm": "外箱：长（cm）",
  "inspectionV2.field.masterWidthCm": "外箱：宽（cm）",
  "inspectionV2.field.masterHeightCm": "外箱：高（cm）",
  "inspectionV2.field.innerLengthCm": "内箱：长（cm）",
  "inspectionV2.field.innerWidthCm": "内箱：宽（cm）",
  "inspectionV2.field.innerHeightCm": "内箱：高（cm）",
  "inspectionV2.send.title": "保存并提交",
  "inspectionV2.send.hint":
    "照片和视频即时保存。数据点击“保存”后保存。数值超出容差时，请修改或使用“仍然提交”：Wellmix 会收到警示。",
  "inspectionV2.anyway": "仍然提交（向 Wellmix 发出警示）",
  "inspectionV2.review.yes": "是",
  "inspectionV2.review.no": "否",
  "inspectionV2.review.pending": "等待审核",
  "inspectionV2.review.note": "“否”的原因（选“否”必填）",
  "inspectionV2.review.refused": "否：{note}",
  "inspectionV2.review.prev": "上次“否”：{note}",
  "inspectionV2.review.reply": "供应商回复：{text}",
  "inspectionV2.review.replyLabel": "您的回复（可选）：做了什么",
  "inspectionV2.review.replyRequired":
    "您的回复（必填）：商业照片不能在此更换，请说明对产品做了什么",
  "inspectionV2.review.summary": "{yes} 是 · {no} 否 · {pending} 未决定",
  "inspectionV2.review.save": "保存审核",
  "inspectionV2.review.saveHint":
    "在上方每张照片、视频和每项数据上选择“是”或“否”。全部“是”：产品批准。有“否”：产品受限，供应商收到链接，只需更换被拒绝的内容。",
  "inspectionV2.review.approveAll": "其余全部选“是”（批准产品）",
  "inspectionV2.review.useInformed": "将与系统不同的 {n} 个填写值写入产品档案",
  "inspectionV2.review.rejectProductHint":
    "产品质量问题（不是照片或数据问题）：计一次尝试，采购订单的 ETD 加 1 天。照片或数据的“否”只要求供应商重新提供证据，不计尝试。",
  "inspectionV2.ai.read": "AI 从照片读到：{read}",
  "inspectionV2.ai.mismatch": "AI 从照片读到 {read}，与填写值（{value}）不符。",
  "inspectionV2.ai.unread": "AI 无法读取此照片中的数值。",
  "inspectionSheet.done.reviewSaved": "审核已保存。其余证据尚待决定。",
  "inspectionSheet.error.inspection_sheet_out_of_range":
    "有数值超出系统容差（5%，或编码不同）。请修改或使用“仍然提交”。",
  "inspectionSheet.error.inspection_sheet_reply_required":
    "商业照片被拒绝：提交前请填写您的回复。",
  "inspectionSheet.error.inspection_sheet_evidence_locked":
    "该证据已批准：只能更换 Wellmix 拒绝的内容。",
  "inspectionSheet.error.inspection_sheet_no_decision":
    "请至少对一项证据选择“是”或“否”。",
  "inspectionSheet.notify.sentAlert.body":
    "{count} 个产品已提交审核；其中 {alerts} 个数值超出容差（已强制提交）。",
  "commercialPhoto.title": "商业照片（设计公司）",
  "commercialPhoto.hint":
    "除了 artwork，设计公司还需上传产品的标准商业照片（生产 7 天后拍摄）。它将作为验货的照片 7，用于确认是同一产品。不影响本步骤进度。",
  "commercialPhoto.empty": "设计公司尚未上传商业照片。",
  "commercialPhoto.sent": "已上传",
  "commercialPhoto.waiting": "等待设计公司",
  "commercialPhoto.current": "以此为准",
  "commercialPhoto.add": "上传商业照片",
  "commercialPhoto.remove": "移除照片",
  "commercialPhoto.removeConfirm": "移除这张商业照片？文件仍保留在订单中。",
  "inspectionV2.commercial.missing":
    "设计公司尚未在 Artwork 步骤上传商业照片：照片到达后，照片 7 才参与审核。",
  "inspectionV2.ai.filled":
    "AI 已根据{photo}中的秤读数填写。请核对，必要时修改。",
  "inspectionV2.table.save": "保存数据",
  "inspectionV2.table.submit": "保存并提交已完成的产品",
  "inspectionV2.table.hint":
    "数据直接在表格中填写；照片和视频在各产品页面上传（行末图标）。",
};
