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
  "inspectionSheet.product.position": "{n} de {total}",
  "inspectionSheet.product.missingCount": "faltam {n}",
  "inspectionSheet.product.missing":
    "Para enviar este produto faltam {photos} foto(s) obrigatória(s) e {fields} dado(s).",
  "inspectionSheet.product.ready":
    "Produto completo: pronto para enviar para validação.",
  "inspectionSheet.product.take": "Tirar foto",
  "inspectionSheet.product.choose": "Escolher fotos",
  "inspectionSheet.product.submit": "Salvar e enviar este produto",
  "inspectionSheet.product.prev": "← Anterior",
  "inspectionSheet.product.next": "Próximo →",
  "inspectionSheet.product.all": "Todos os produtos",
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
  "production.error.use_inspection_sheet":
    "Neste pedido, o SKU é aprovado ao validar a linha dele no relatório de inspeção.",
  "inspectionSheet.title": "Relatório de inspeção · pedido #{n}",
  "inspectionSheet.subtitle":
    "Planilha FOR-CI-0001: uma linha por produto do pedido. O fornecedor envia as fotos de cada grupo e informa o que o portal ainda não tem; a Wellmix valida cada linha.",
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
  "inspectionSheet.photo.remove": "Tirar a foto",
  "inspectionSheet.photo.removeConfirm": "Tirar esta foto do relatório?",
  "inspectionSheet.photo.missing": "falta",
  "inspectionSheet.value.missing": "Informe",
  "inspectionSheet.noProducts": "Este pedido não tem produtos.",
  "inspectionSheet.save": "Salvar",
  "inspectionSheet.review.approve": "Validar",
  "inspectionSheet.review.approveAll": "Validar todas as enviadas ({n})",
  "inspectionSheet.review.return": "Devolver",
  "inspectionSheet.review.returned": "Devolvido pela Wellmix: {note}",
  "inspectionSheet.review.concluded":
    "Relatório validado: todos os produtos conferidos pela Wellmix.",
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
  "inspectionSheet.product.position": "{n} of {total}",
  "inspectionSheet.product.missingCount": "{n} missing",
  "inspectionSheet.product.missing":
    "To send this product, {photos} required photo(s) and {fields} value(s) are still missing.",
  "inspectionSheet.product.ready":
    "Product complete: ready to send for validation.",
  "inspectionSheet.product.take": "Take photo",
  "inspectionSheet.product.choose": "Choose photos",
  "inspectionSheet.product.submit": "Save and send this product",
  "inspectionSheet.product.prev": "← Previous",
  "inspectionSheet.product.next": "Next →",
  "inspectionSheet.product.all": "All products",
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
  "production.error.use_inspection_sheet":
    "In this order, the SKU is approved by validating its row in the inspection report.",
  "inspectionSheet.title": "Inspection report · order #{n}",
  "inspectionSheet.subtitle":
    "Sheet FOR-CI-0001: one row per product of the order. The supplier sends the photos of each group and fills in what the portal does not have yet; Wellmix validates each row.",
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
  "inspectionSheet.photo.remove": "Remove the photo",
  "inspectionSheet.photo.removeConfirm": "Remove this photo from the report?",
  "inspectionSheet.photo.missing": "missing",
  "inspectionSheet.value.missing": "Fill in",
  "inspectionSheet.noProducts": "This order has no products.",
  "inspectionSheet.save": "Save",
  "inspectionSheet.review.approve": "Validate",
  "inspectionSheet.review.approveAll": "Validate all sent rows ({n})",
  "inspectionSheet.review.return": "Return",
  "inspectionSheet.review.returned": "Returned by Wellmix: {note}",
  "inspectionSheet.review.concluded":
    "Report validated: all products checked by Wellmix.",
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
  "inspectionSheet.product.position": "{n} / {total}",
  "inspectionSheet.product.missingCount": "还缺 {n} 项",
  "inspectionSheet.product.missing":
    "发送此产品还缺 {photos} 张必填照片和 {fields} 项数据。",
  "inspectionSheet.product.ready": "产品已填写完整：可以发送验证。",
  "inspectionSheet.product.take": "拍照",
  "inspectionSheet.product.choose": "选择照片",
  "inspectionSheet.product.submit": "保存并发送此产品",
  "inspectionSheet.product.prev": "← 上一个",
  "inspectionSheet.product.next": "下一个 →",
  "inspectionSheet.product.all": "全部产品",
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
  "production.error.use_inspection_sheet":
    "此订单的 SKU 需在验货报告中通过对应行来批准。",
  "inspectionSheet.title": "验货报告 · 订单 #{n}",
  "inspectionSheet.subtitle":
    "FOR-CI-0001 表格：订单中每个产品一行。供应商上传每组照片并填写系统中尚缺的信息；Wellmix 逐行审核。",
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
  "inspectionSheet.photo.remove": "移除照片",
  "inspectionSheet.photo.removeConfirm": "从报告中移除这张照片？",
  "inspectionSheet.photo.missing": "缺少",
  "inspectionSheet.value.missing": "请填写",
  "inspectionSheet.noProducts": "该订单没有产品。",
  "inspectionSheet.save": "保存",
  "inspectionSheet.review.approve": "通过",
  "inspectionSheet.review.approveAll": "全部通过（{n}）",
  "inspectionSheet.review.return": "退回",
  "inspectionSheet.review.returned": "Wellmix 已退回：{note}",
  "inspectionSheet.review.concluded":
    "报告已审核：所有产品均已由 Wellmix 核对。",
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
