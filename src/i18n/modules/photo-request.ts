/**
 * Dicionário do módulo "photo-request" (dono, 22/12/2026; docs/AGENCY_POOL.md,
 * "Foto comercial sem pedido"): o pedido de nova foto comercial na ficha do
 * produto, o quadro no bolsão, a tela do trabalho e a origem de cada foto.
 * Mesmas chaves em pt, en e zh.
 */
export const pt = {
  "photoRequest.title": "Foto comercial",
  "photoRequest.hint":
    "A mesma foto que se faz no passo Artwork. Para trocá-la sem um pedido de compra, peça uma nova: o trabalho vai ao Bolsão das agências e, aprovada pela Wellmix, a foto vira a principal aqui e a foto do produto no Sankhya.",
  "photoRequest.ask": "Solicitar nova foto comercial",
  "photoRequest.brief": "O que precisa mudar na foto",
  "photoRequest.briefHint":
    "Pelo menos 10 letras. A agência lê este texto para fazer a foto.",
  "photoRequest.cancel": "Cancelar o pedido de foto",
  "photoRequest.cancelConfirm":
    "Cancelar o pedido de nova foto? Quem estiver com ele perde o trabalho.",
  "photoRequest.open": "Abrir o pedido de foto",
  "photoRequest.by": "Pedido por {name} em {d}",
  "photoRequest.with": "Com {name}, prazo até {d}",
  "photoRequest.status.pool": "No bolsão: esperando uma agência",
  "photoRequest.status.in_progress": "Em produção",
  "photoRequest.status.submitted": "Esperando a aprovação da Wellmix",
  "photoRequest.status.approved": "Aprovada: é a foto principal do produto",
  "photoRequest.status.cancelled": "Cancelado",
  "photoRequest.sankhya.pending": "Falta enviar ao Sankhya",
  "photoRequest.sankhya.sent": "Gravada no Sankhya",
  "photoRequest.sankhya.failed": "O Sankhya não gravou: falta enviar",
  "photoRequest.sankhya.superseded": "Substituída por uma foto mais nova",
  "photoRequest.sankhya.not_applicable":
    "Produto só do portal: não vai ao Sankhya",
  "photoRequest.sankhya.noCode":
    "O produto ainda não tem o código do Sankhya; a foto vai quando ele tiver.",
  "photoRequest.sankhya.send": "Enviar ao Sankhya agora",
  "photoRequest.origin.sankhya": "Sankhya",
  "photoRequest.origin.portal": "Portal",
  "photoRequest.origin.legend":
    'Cada foto diz de onde veio: "Sankhya" é a cópia do cadastro do Sankhya, atualizada todo dia; "Portal" foi enviada aqui. "Ficha mestre" marca as que contam para as 5 fotos da Ficha mestre.',
  "photoRequest.origin.sheet": "Ficha mestre",
  "photoRequest.pool.title": "Fotos comerciais sem pedido ({n})",
  "photoRequest.pool.hint":
    "Trabalhos só de cadastro: nova foto comercial de um produto, sem pedido de compra. O prazo é o mesmo do bolsão ({days} dia(s)) e cada login faz uma foto por vez, à parte do pedido que já tem.",
  "photoRequest.pool.empty": "Nenhuma foto comercial pedida.",
  "photoRequest.pool.product": "Produto",
  "photoRequest.pool.brief": "O que mudar",
  "photoRequest.pool.status": "Situação",
  "photoRequest.pool.who": "Com quem",
  "photoRequest.pool.deadline": "Prazo",
  "photoRequest.start": "Iniciar trabalho",
  "photoRequest.page.title": "Foto comercial: {product}",
  "photoRequest.page.current": "Foto de hoje",
  "photoRequest.page.noCurrent": "O produto está sem foto principal.",
  "photoRequest.page.new": "Foto nova",
  "photoRequest.page.none": "Ainda não enviada.",
  "photoRequest.page.upload": "Enviar a foto pronta",
  "photoRequest.page.uploadHint":
    "A foto vai para a Wellmix aprovar. JPEG ou PNG, em alta.",
  "photoRequest.page.returned": "Devolvida pela Wellmix: {note}",
  "photoRequest.page.approve": "Aprovar a foto",
  "photoRequest.page.approveHint":
    "Vira a foto principal do produto e substitui a foto do produto no Sankhya.",
  "photoRequest.page.note": "O que corrigir",
  "photoRequest.page.return": "Devolver para corrigir",
  "photoRequest.page.product": "Abrir o produto",
  "photoRequest.task.do.title": "Fazer a foto comercial: {product}",
  "photoRequest.task.do.detail": "O que mudar: {brief}",
  "photoRequest.task.do.returned": "Devolvida pela Wellmix: {note}",
  "photoRequest.task.review.title": "Aprovar a foto comercial: {product}",
  "photoRequest.task.review.detail":
    "A foto nova espera a aprovação da Wellmix.",
  "photoRequest.notify.requested.subject":
    "Nova foto comercial no bolsão: {product}",
  "photoRequest.notify.requested.body":
    'A Wellmix pediu uma nova foto comercial de {product}, sem pedido de compra. O que mudar: {brief}. Clique em "Iniciar trabalho" para ficar com ela.',
  "photoRequest.notify.expired.subject":
    "Prazo da foto comercial vencido: {product}",
  "photoRequest.notify.expired.body":
    "O prazo da foto comercial de {product} venceu e o pedido voltou ao bolsão das agências.",
  "photoRequest.notify.submitted.subject":
    "Foto comercial para aprovar: {product}",
  "photoRequest.notify.submitted.body":
    "A nova foto comercial de {product} chegou. Aprove ou devolva com o que corrigir.",
  "photoRequest.notify.returned.subject": "Foto comercial devolvida: {product}",
  "photoRequest.notify.returned.body":
    "A Wellmix devolveu a foto comercial de {product}. O que corrigir: {note}",
  "photoRequest.notify.approved.subject": "Foto comercial aprovada: {product}",
  "photoRequest.notify.approved.body":
    "A nova foto comercial de {product} foi aprovada e é a foto principal do produto.",
  "photoRequest.error.photo_brief_short":
    "Diga o que precisa mudar na foto, com pelo menos 10 letras.",
  "photoRequest.error.photo_request_open":
    "Este produto já tem um pedido de foto aberto.",
  "photoRequest.error.photo_request_gone":
    "Este pedido de foto já terminou ou foi cancelado.",
  "photoRequest.error.photo_taken": "Outra pessoa já iniciou esta foto.",
  "photoRequest.error.photo_busy":
    "Você já está com uma foto. Envie-a para iniciar outra.",
  "photoRequest.error.photo_not_with_you":
    "Esta foto não está mais com você: já foi enviada ou o prazo venceu.",
  "photoRequest.error.photo_not_waiting":
    "Esta foto não está esperando a aprovação.",
  "photoRequest.error.photo_note_short":
    "Diga o que corrigir, com pelo menos 10 letras.",
  "photoRequest.error.file_required": "Escolha a foto para enviar.",
  "photoRequest.error.forbidden": "Você não pode fazer isto.",
  "tasks.group.photo_request": "Fazer a foto comercial",
  "tasks.group.photo_request_review": "Aprovar a foto comercial",
};

export const en = {
  "photoRequest.title": "Commercial photo",
  "photoRequest.hint":
    "The same photo made in the Artwork step. To replace it without a purchase order, request a new one: the work goes to the Agency pool and, once approved by Wellmix, it becomes the main photo here and the product photo in Sankhya.",
  "photoRequest.ask": "Request a new commercial photo",
  "photoRequest.brief": "What needs to change in the photo",
  "photoRequest.briefHint":
    "At least 10 characters. The agency reads this text to make the photo.",
  "photoRequest.cancel": "Cancel the photo request",
  "photoRequest.cancelConfirm":
    "Cancel the new photo request? Whoever is working on it will lose the work.",
  "photoRequest.open": "Open the photo request",
  "photoRequest.by": "Requested by {name} on {d}",
  "photoRequest.with": "With {name}, due {d}",
  "photoRequest.status.pool": "In the pool: waiting for an agency",
  "photoRequest.status.in_progress": "In progress",
  "photoRequest.status.submitted": "Waiting for Wellmix approval",
  "photoRequest.status.approved": "Approved: it is the product's main photo",
  "photoRequest.status.cancelled": "Cancelled",
  "photoRequest.sankhya.pending": "Not sent to Sankhya yet",
  "photoRequest.sankhya.sent": "Saved in Sankhya",
  "photoRequest.sankhya.failed": "Sankhya did not save it: still to be sent",
  "photoRequest.sankhya.superseded": "Replaced by a newer photo",
  "photoRequest.sankhya.not_applicable":
    "Portal-only product: not sent to Sankhya",
  "photoRequest.sankhya.noCode":
    "The product has no Sankhya code yet; the photo will be sent once it has one.",
  "photoRequest.sankhya.send": "Send to Sankhya now",
  "photoRequest.origin.sankhya": "Sankhya",
  "photoRequest.origin.portal": "Portal",
  "photoRequest.origin.legend":
    'Each photo says where it came from: "Sankhya" is a copy from the Sankhya record, updated daily; "Portal" was uploaded here. "Master sheet" marks those that count towards the 5 Master sheet photos.',
  "photoRequest.origin.sheet": "Master sheet",
  "photoRequest.pool.title": "Commercial photos without an order ({n})",
  "photoRequest.pool.hint":
    "Registration-only work: a new commercial photo for a product, with no purchase order. Same deadline as the pool ({days} day(s)); each login makes one photo at a time, apart from the order it already has.",
  "photoRequest.pool.empty": "No commercial photo requested.",
  "photoRequest.pool.product": "Product",
  "photoRequest.pool.brief": "What to change",
  "photoRequest.pool.status": "Status",
  "photoRequest.pool.who": "With",
  "photoRequest.pool.deadline": "Deadline",
  "photoRequest.start": "Start work",
  "photoRequest.page.title": "Commercial photo: {product}",
  "photoRequest.page.current": "Current photo",
  "photoRequest.page.noCurrent": "The product has no main photo.",
  "photoRequest.page.new": "New photo",
  "photoRequest.page.none": "Not sent yet.",
  "photoRequest.page.upload": "Send the finished photo",
  "photoRequest.page.uploadHint":
    "The photo goes to Wellmix for approval. JPEG or PNG, high resolution.",
  "photoRequest.page.returned": "Returned by Wellmix: {note}",
  "photoRequest.page.approve": "Approve the photo",
  "photoRequest.page.approveHint":
    "It becomes the product's main photo and replaces the product photo in Sankhya.",
  "photoRequest.page.note": "What to fix",
  "photoRequest.page.return": "Return for correction",
  "photoRequest.page.product": "Open the product",
  "photoRequest.task.do.title": "Make the commercial photo: {product}",
  "photoRequest.task.do.detail": "What to change: {brief}",
  "photoRequest.task.do.returned": "Returned by Wellmix: {note}",
  "photoRequest.task.review.title": "Approve the commercial photo: {product}",
  "photoRequest.task.review.detail":
    "The new photo is waiting for Wellmix approval.",
  "photoRequest.notify.requested.subject":
    "New commercial photo in the pool: {product}",
  "photoRequest.notify.requested.body":
    'Wellmix requested a new commercial photo of {product}, with no purchase order. What to change: {brief}. Click "Start work" to take it.',
  "photoRequest.notify.expired.subject":
    "Commercial photo deadline passed: {product}",
  "photoRequest.notify.expired.body":
    "The deadline for the commercial photo of {product} passed and the request went back to the agency pool.",
  "photoRequest.notify.submitted.subject":
    "Commercial photo to approve: {product}",
  "photoRequest.notify.submitted.body":
    "The new commercial photo of {product} has arrived. Approve it or return it with what to fix.",
  "photoRequest.notify.returned.subject":
    "Commercial photo returned: {product}",
  "photoRequest.notify.returned.body":
    "Wellmix returned the commercial photo of {product}. What to fix: {note}",
  "photoRequest.notify.approved.subject":
    "Commercial photo approved: {product}",
  "photoRequest.notify.approved.body":
    "The new commercial photo of {product} was approved and is the product's main photo.",
  "photoRequest.error.photo_brief_short":
    "Say what needs to change in the photo, with at least 10 characters.",
  "photoRequest.error.photo_request_open":
    "This product already has an open photo request.",
  "photoRequest.error.photo_request_gone":
    "This photo request has already ended or was cancelled.",
  "photoRequest.error.photo_taken": "Someone else already started this photo.",
  "photoRequest.error.photo_busy":
    "You already have a photo in progress. Send it before starting another.",
  "photoRequest.error.photo_not_with_you":
    "This photo is no longer with you: it was already sent or the deadline passed.",
  "photoRequest.error.photo_not_waiting":
    "This photo is not waiting for approval.",
  "photoRequest.error.photo_note_short":
    "Say what to fix, with at least 10 characters.",
  "photoRequest.error.file_required": "Choose the photo to send.",
  "photoRequest.error.forbidden": "You cannot do this.",
  "tasks.group.photo_request": "Make the commercial photo",
  "tasks.group.photo_request_review": "Approve the commercial photo",
};

export const zh = {
  "photoRequest.title": "商业图",
  "photoRequest.hint":
    "与设计稿步骤中制作的照片相同。如需在没有采购订单的情况下更换，请申请新照片：任务会进入代理机构订单池，经 Wellmix 批准后，成为此处的主图及 Sankhya 中的产品照片。",
  "photoRequest.ask": "申请新的商业图",
  "photoRequest.brief": "照片需要更改的内容",
  "photoRequest.briefHint": "至少 10 个字符。代理机构将根据此说明制作照片。",
  "photoRequest.cancel": "取消照片申请",
  "photoRequest.cancelConfirm":
    "确定取消新照片申请？正在处理的人员将失去该任务。",
  "photoRequest.open": "打开照片申请",
  "photoRequest.by": "由 {name} 于 {d} 申请",
  "photoRequest.with": "由 {name} 处理，截止 {d}",
  "photoRequest.status.pool": "在订单池中：等待代理机构",
  "photoRequest.status.in_progress": "制作中",
  "photoRequest.status.submitted": "等待 Wellmix 批准",
  "photoRequest.status.approved": "已批准：为产品主图",
  "photoRequest.status.cancelled": "已取消",
  "photoRequest.sankhya.pending": "尚未发送至 Sankhya",
  "photoRequest.sankhya.sent": "已保存至 Sankhya",
  "photoRequest.sankhya.failed": "Sankhya 未保存：仍需发送",
  "photoRequest.sankhya.superseded": "已被更新的照片取代",
  "photoRequest.sankhya.not_applicable": "仅限门户的产品：不发送至 Sankhya",
  "photoRequest.sankhya.noCode":
    "产品尚无 Sankhya 编码；获得编码后将发送照片。",
  "photoRequest.sankhya.send": "立即发送至 Sankhya",
  "photoRequest.origin.sankhya": "Sankhya",
  "photoRequest.origin.portal": "门户",
  "photoRequest.origin.legend":
    "每张照片都标明来源：“Sankhya”为 Sankhya 档案的副本，每日更新；“门户”为在此上传。“主资料”标记计入主资料 5 张必需照片的图片。",
  "photoRequest.origin.sheet": "主资料",
  "photoRequest.pool.title": "无订单的商业图（{n}）",
  "photoRequest.pool.hint":
    "仅用于产品档案的任务：为产品制作新的商业图，无采购订单。期限与订单池相同（{days} 天），每个账号一次只能制作一张照片，与已有订单分开计算。",
  "photoRequest.pool.empty": "没有商业图申请。",
  "photoRequest.pool.product": "产品",
  "photoRequest.pool.brief": "更改内容",
  "photoRequest.pool.status": "状态",
  "photoRequest.pool.who": "负责人",
  "photoRequest.pool.deadline": "期限",
  "photoRequest.start": "开始工作",
  "photoRequest.page.title": "商业图：{product}",
  "photoRequest.page.current": "当前照片",
  "photoRequest.page.noCurrent": "产品没有主图。",
  "photoRequest.page.new": "新照片",
  "photoRequest.page.none": "尚未提交。",
  "photoRequest.page.upload": "提交完成的照片",
  "photoRequest.page.uploadHint":
    "照片将提交 Wellmix 批准。JPEG 或 PNG，高分辨率。",
  "photoRequest.page.returned": "Wellmix 已退回：{note}",
  "photoRequest.page.approve": "批准照片",
  "photoRequest.page.approveHint":
    "将成为产品主图，并替换 Sankhya 中的产品照片。",
  "photoRequest.page.note": "需修改的内容",
  "photoRequest.page.return": "退回修改",
  "photoRequest.page.product": "打开产品",
  "photoRequest.task.do.title": "制作商业图：{product}",
  "photoRequest.task.do.detail": "更改内容：{brief}",
  "photoRequest.task.do.returned": "Wellmix 已退回：{note}",
  "photoRequest.task.review.title": "批准商业图：{product}",
  "photoRequest.task.review.detail": "新照片等待 Wellmix 批准。",
  "photoRequest.notify.requested.subject":
    "订单池中有新的商业图任务：{product}",
  "photoRequest.notify.requested.body":
    "Wellmix 申请 {product} 的新商业图，无采购订单。更改内容：{brief}。点击“开始工作”即可接受。",
  "photoRequest.notify.expired.subject": "商业图已逾期：{product}",
  "photoRequest.notify.expired.body":
    "{product} 的商业图已逾期，申请已返回代理机构订单池。",
  "photoRequest.notify.submitted.subject": "待批准的商业图：{product}",
  "photoRequest.notify.submitted.body":
    "{product} 的新商业图已提交。请批准或注明修改内容后退回。",
  "photoRequest.notify.returned.subject": "商业图已退回：{product}",
  "photoRequest.notify.returned.body":
    "Wellmix 已退回 {product} 的商业图。需修改：{note}",
  "photoRequest.notify.approved.subject": "商业图已批准：{product}",
  "photoRequest.notify.approved.body":
    "{product} 的新商业图已获批准，并成为产品主图。",
  "photoRequest.error.photo_brief_short":
    "请说明照片需要更改的内容，至少 10 个字符。",
  "photoRequest.error.photo_request_open": "该产品已有未完成的照片申请。",
  "photoRequest.error.photo_request_gone": "该照片申请已结束或已取消。",
  "photoRequest.error.photo_taken": "已有其他人开始制作该照片。",
  "photoRequest.error.photo_busy":
    "您已有一张照片在制作中。提交后才能开始另一张。",
  "photoRequest.error.photo_not_with_you": "该照片已不在您处：已提交或已逾期。",
  "photoRequest.error.photo_not_waiting": "该照片不在待批准状态。",
  "photoRequest.error.photo_note_short": "请说明需修改的内容，至少 10 个字符。",
  "photoRequest.error.file_required": "请选择要提交的照片。",
  "photoRequest.error.forbidden": "您无权执行此操作。",
  "tasks.group.photo_request": "制作商业图",
  "tasks.group.photo_request_review": "批准商业图",
};
