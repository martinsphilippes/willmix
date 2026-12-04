/**
 * Briefing da arte (dono, 04/12/2026, card H05; docs/ARTWORK.md, "Briefing
 * da arte"). Mesmas chaves em pt, en e zh.
 */
export const pt = {
  "artBrief.title": "Briefing da arte",
  "artBrief.hint":
    "Tudo o que o artista precisa para a arte deste pedido: o pedido da Wellmix e, por produto, a faca e a foto em alta do fornecedor, medidas, cores, EAN, selo e os prompts da família. Dúvidas pela conversa com a Wellmix.",
  "artBrief.request": "Pedido da Wellmix à agência",
  "artBrief.request.empty": "A Wellmix ainda não escreveu o pedido.",
  "artBrief.request.placeholder":
    "O que a arte deve trazer: textos, idiomas, logos, referências, o que evitar, prazo…",
  "artBrief.request.by": "Escrito por {who} em {at}",
  "artBrief.save": "Gravar o briefing",
  "artBrief.saved": "Briefing gravado. Quem faz a arte foi avisado.",
  "artBrief.col.product": "Produto",
  "artBrief.col.dieCut": "Faca (die cut)",
  "artBrief.col.hd": "Foto em alta",
  "artBrief.col.sizes": "Medidas (cm)",
  "artBrief.col.colors": "Cores e Pantone",
  "artBrief.col.seal": "Selo",
  "artBrief.piece": "Peça",
  "artBrief.box": "Caixa",
  "artBrief.perBox": "{master} por master · {inner} por inner",
  "artBrief.ean": "EAN {ean}",
  "artBrief.seal.yes": "Leva o selo",
  "artBrief.seal.no": "Sem selo",
  "artBrief.noFile": "Aguardando o fornecedor",
  "artBrief.prompts": "Prompts e regras da família",
  "artBrief.prompt.image": "Prompt de imagem",
  "artBrief.prompt.marketing": "Prompt de marketing",
  "artBrief.rules": "Regras",
  "artBrief.notify.subject": "Briefing da arte do pedido #{n}",
  "artBrief.notify.body":
    "A Wellmix escreveu o briefing da arte do pedido #{n}. Abra o passo Arte para ver.",
  "artBrief.error.order_not_found": "Pedido não encontrado.",
  "artBrief.error.order_cancelled": "Pedido cancelado: o briefing não muda.",
} as const;

export const en: Record<keyof typeof pt, string> = {
  "artBrief.title": "Artwork brief",
  "artBrief.hint":
    "Everything the artist needs for this order's artwork: Wellmix's request and, per product, the supplier's die cut and high-resolution photo, sizes, colors, EAN, seal and the family prompts. Questions through the chat with Wellmix.",
  "artBrief.request": "Wellmix's request to the agency",
  "artBrief.request.empty": "Wellmix has not written the request yet.",
  "artBrief.request.placeholder":
    "What the artwork must include: texts, languages, logos, references, what to avoid, deadline…",
  "artBrief.request.by": "Written by {who} on {at}",
  "artBrief.save": "Save the brief",
  "artBrief.saved": "Brief saved. The artist has been notified.",
  "artBrief.col.product": "Product",
  "artBrief.col.dieCut": "Die cut",
  "artBrief.col.hd": "High-res photo",
  "artBrief.col.sizes": "Sizes (cm)",
  "artBrief.col.colors": "Colors and Pantone",
  "artBrief.col.seal": "Seal",
  "artBrief.piece": "Piece",
  "artBrief.box": "Box",
  "artBrief.perBox": "{master} per master · {inner} per inner",
  "artBrief.ean": "EAN {ean}",
  "artBrief.seal.yes": "Needs the seal",
  "artBrief.seal.no": "No seal",
  "artBrief.noFile": "Waiting for the supplier",
  "artBrief.prompts": "Family prompts and rules",
  "artBrief.prompt.image": "Image prompt",
  "artBrief.prompt.marketing": "Marketing prompt",
  "artBrief.rules": "Rules",
  "artBrief.notify.subject": "Artwork brief for order #{n}",
  "artBrief.notify.body":
    "Wellmix wrote the artwork brief for order #{n}. Open the Artwork step to see it.",
  "artBrief.error.order_not_found": "Order not found.",
  "artBrief.error.order_cancelled": "Cancelled order: the brief cannot change.",
};

export const zh: Record<keyof typeof pt, string> = {
  "artBrief.title": "设计简报",
  "artBrief.hint":
    "设计师完成本订单设计所需的一切：Wellmix 的要求，以及每个产品的供应商刀模和高清照片、尺寸、颜色、EAN、认证标志和品类提示词。有问题请通过与 Wellmix 的对话沟通。",
  "artBrief.request": "Wellmix 给设计公司的要求",
  "artBrief.request.empty": "Wellmix 尚未填写要求。",
  "artBrief.request.placeholder":
    "设计需要包含的内容：文字、语言、标志、参考、需避免的内容、期限…",
  "artBrief.request.by": "由 {who} 于 {at} 填写",
  "artBrief.save": "保存简报",
  "artBrief.saved": "简报已保存，已通知设计方。",
  "artBrief.col.product": "产品",
  "artBrief.col.dieCut": "刀模",
  "artBrief.col.hd": "高清照片",
  "artBrief.col.sizes": "尺寸（厘米）",
  "artBrief.col.colors": "颜色和潘通",
  "artBrief.col.seal": "认证标志",
  "artBrief.piece": "产品",
  "artBrief.box": "外箱",
  "artBrief.perBox": "每外箱 {master} · 每内盒 {inner}",
  "artBrief.ean": "EAN {ean}",
  "artBrief.seal.yes": "需要认证标志",
  "artBrief.seal.no": "无认证标志",
  "artBrief.noFile": "等待供应商",
  "artBrief.prompts": "品类提示词和规则",
  "artBrief.prompt.image": "图像提示词",
  "artBrief.prompt.marketing": "营销提示词",
  "artBrief.rules": "规则",
  "artBrief.notify.subject": "订单 #{n} 的设计简报",
  "artBrief.notify.body":
    "Wellmix 已填写订单 #{n} 的设计简报。请打开设计步骤查看。",
  "artBrief.error.order_not_found": "未找到订单。",
  "artBrief.error.order_cancelled": "订单已取消：简报不能修改。",
};
