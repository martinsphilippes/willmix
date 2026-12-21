/**
 * Briefing da arte (dono, 04/12/2026, card H05; docs/ARTWORK.md, "Briefing
 * da arte"): só leitura desde 21/12/2026 (D6c, o "Pedido à agência" saiu).
 * Mesmas chaves em pt, en e zh.
 */
export const pt = {
  "artBrief.title": "Briefing da arte",
  "artBrief.hint":
    "Tudo o que o artista precisa para a arte deste pedido: o briefing escrito na Seleção e, por produto, a faca e a foto em alta do fornecedor, medidas, cores, EAN, selo e os prompts da família. Dúvidas e recados pela conversa com a Wellmix.",
  "artBrief.selection": "Briefing escrito na Seleção de itens",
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
} as const;

export const en: Record<keyof typeof pt, string> = {
  "artBrief.title": "Artwork brief",
  "artBrief.hint":
    "Everything the artist needs for this order's artwork: the brief written in the Item selection and, per product, the supplier's die cut and high-resolution photo, sizes, colors, EAN, seal and the family prompts. Questions and messages through the chat with Wellmix.",
  "artBrief.selection": "Brief written in the Item selection",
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
};

export const zh: Record<keyof typeof pt, string> = {
  "artBrief.title": "设计简报",
  "artBrief.hint":
    "设计师完成本订单设计所需的一切：在选品中填写的设计简报，以及每个产品的供应商刀模和高清照片、尺寸、颜色、EAN、认证标志和品类提示词。有问题或留言请通过与 Wellmix 的对话沟通。",
  "artBrief.selection": "在选品中填写的设计简报",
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
};
