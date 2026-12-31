/**
 * Dicionário da validação pelo time da agência (dono, 30/12/2026;
 * docs/AGENCY_POOL.md, "O time da agência valida").
 */
export const pt = {
  "agencyReview.title": "Validação do time da agência",
  "agencyReview.kind.art": "Layout da Embalagem",
  "agencyReview.kind.art_final": "Layout da Embalagem com o selo",
  "agencyReview.kind.photo": "Foto comercial",
  "agencyReview.kind.seal": "Arte com o selo (Certificação)",
  "agencyReview.status.waiting": "Aguardando a validação da agência",
  "agencyReview.status.returned": "Devolvido para corrigir",
  "agencyReview.by": "Enviado por {name} em {d}",
  "agencyReview.returned":
    "O que corrigir: {note}. Envie de novo no quadro abaixo.",
  "agencyReview.approve": "Validar",
  "agencyReview.approveHint.art":
    "A arte fica pronta no pedido e no produto. A Wellmix não aprova de novo.",
  "agencyReview.approveHint.photo":
    "Vira a foto principal do produto no portal e a foto dele no Sankhya. A Wellmix não aprova de novo.",
  "agencyReview.approveHint.seal":
    "O selo aplicado na arte fica concluído na Certificação. A Wellmix não confere de novo.",
  "agencyReview.note": "O que corrigir",
  "agencyReview.return": "Devolver para corrigir",
  "agencyReview.task.art": "Pedido #{n}: validar o Layout da Embalagem",
  "agencyReview.task.art_final": "Pedido #{n}: validar o layout com o selo",
  "agencyReview.task.photo": "Pedido #{n}: validar a foto comercial",
  "agencyReview.task.seal": "Pedido #{n}: validar a arte com o selo",
  "agencyReview.task.detail":
    "{product}: o time enviou e espera a sua validação.",
  "agencyReview.notify.art.subject":
    "Pedido #{n}: Layout da Embalagem para validar",
  "agencyReview.notify.art_final.subject":
    "Pedido #{n}: layout com o selo para validar",
  "agencyReview.notify.photo.subject":
    "Pedido #{n}: foto comercial para validar",
  "agencyReview.notify.seal.subject":
    "Pedido #{n}: arte com o selo para validar",
  "agencyReview.notify.body":
    "{name} enviou o trabalho de {product}. Valide ou devolva com o que corrigir.",
  "agencyReview.notify.approve.subject": "Pedido #{n}: trabalho validado",
  "agencyReview.notify.approve.body":
    "O que você enviou de {product} foi validado.",
  "agencyReview.notify.return.subject": "Pedido #{n}: trabalho devolvido",
  "agencyReview.notify.return.body":
    "O que você enviou de {product} voltou. O que corrigir: {note}",
  "agencyReview.error.forbidden":
    "Só o master da agência, ou quem ele autorizar, valida.",
  "agencyReview.error.review_not_waiting":
    "Este envio não espera mais a validação.",
  "agencyReview.error.review_note_short":
    "Diga o que corrigir, com pelo menos 10 letras.",
  "agencyReview.error.not_found": "Envio não encontrado.",
};

export const en: Record<keyof typeof pt, string> = {
  "agencyReview.title": "Agency team approval",
  "agencyReview.kind.art": "Packaging layout",
  "agencyReview.kind.art_final": "Packaging layout with the seal",
  "agencyReview.kind.photo": "Commercial photo",
  "agencyReview.kind.seal": "Artwork with the seal (Certification)",
  "agencyReview.status.waiting": "Waiting for the agency team",
  "agencyReview.status.returned": "Returned for correction",
  "agencyReview.by": "Sent by {name} on {d}",
  "agencyReview.returned":
    "What to fix: {note}. Send it again in the box below.",
  "agencyReview.approve": "Approve",
  "agencyReview.approveHint.art":
    "The artwork becomes ready in the order and in the product. Wellmix does not approve it again.",
  "agencyReview.approveHint.photo":
    "It becomes the product's main photo in the portal and its photo in Sankhya. Wellmix does not approve it again.",
  "agencyReview.approveHint.seal":
    "The seal applied to the artwork is completed in Certification. Wellmix does not check it again.",
  "agencyReview.note": "What to fix",
  "agencyReview.return": "Return for correction",
  "agencyReview.task.art": "Order #{n}: approve the packaging layout",
  "agencyReview.task.art_final": "Order #{n}: approve the layout with the seal",
  "agencyReview.task.photo": "Order #{n}: approve the commercial photo",
  "agencyReview.task.seal": "Order #{n}: approve the artwork with the seal",
  "agencyReview.task.detail":
    "{product}: the team sent it and is waiting for your approval.",
  "agencyReview.notify.art.subject": "Order #{n}: packaging layout to approve",
  "agencyReview.notify.art_final.subject":
    "Order #{n}: layout with the seal to approve",
  "agencyReview.notify.photo.subject":
    "Order #{n}: commercial photo to approve",
  "agencyReview.notify.seal.subject":
    "Order #{n}: artwork with the seal to approve",
  "agencyReview.notify.body":
    "{name} sent the work for {product}. Approve it or return it with what to fix.",
  "agencyReview.notify.approve.subject": "Order #{n}: work approved",
  "agencyReview.notify.approve.body":
    "What you sent for {product} was approved.",
  "agencyReview.notify.return.subject": "Order #{n}: work returned",
  "agencyReview.notify.return.body":
    "What you sent for {product} was returned. What to fix: {note}",
  "agencyReview.error.forbidden":
    "Only the agency master, or someone they allow, can approve.",
  "agencyReview.error.review_not_waiting":
    "This submission is no longer waiting for approval.",
  "agencyReview.error.review_note_short":
    "Say what to fix, with at least 10 characters.",
  "agencyReview.error.not_found": "Submission not found.",
};

export const zh: Record<keyof typeof pt, string> = {
  "agencyReview.title": "设计公司团队审核",
  "agencyReview.kind.art": "包装版面",
  "agencyReview.kind.art_final": "带认证标志的包装版面",
  "agencyReview.kind.photo": "商业图",
  "agencyReview.kind.seal": "带标志的设计稿（认证）",
  "agencyReview.status.waiting": "等待设计公司审核",
  "agencyReview.status.returned": "已退回修改",
  "agencyReview.by": "由 {name} 于 {d} 提交",
  "agencyReview.returned": "需修改：{note}。请在下方重新提交。",
  "agencyReview.approve": "审核通过",
  "agencyReview.approveHint.art":
    "设计稿将在订单和产品中生效，Wellmix 不再审批。",
  "agencyReview.approveHint.photo":
    "将成为产品在门户中的主图及其在 Sankhya 中的照片，Wellmix 不再审批。",
  "agencyReview.approveHint.seal":
    "认证步骤中的标志应用即完成，Wellmix 不再核对。",
  "agencyReview.note": "需修改的内容",
  "agencyReview.return": "退回修改",
  "agencyReview.task.art": "订单 #{n}：审核包装版面",
  "agencyReview.task.art_final": "订单 #{n}：审核带认证标志的版面",
  "agencyReview.task.photo": "订单 #{n}：审核商业图",
  "agencyReview.task.seal": "订单 #{n}：审核带标志的设计稿",
  "agencyReview.task.detail": "{product}：团队已提交，等待您审核。",
  "agencyReview.notify.art.subject": "订单 #{n}：待审核的包装版面",
  "agencyReview.notify.art_final.subject": "订单 #{n}：待审核的带标志版面",
  "agencyReview.notify.photo.subject": "订单 #{n}：待审核的商业图",
  "agencyReview.notify.seal.subject": "订单 #{n}：待审核的带标志设计稿",
  "agencyReview.notify.body":
    "{name} 已提交 {product} 的作品。请审核通过或注明修改内容后退回。",
  "agencyReview.notify.approve.subject": "订单 #{n}：作品已通过审核",
  "agencyReview.notify.approve.body": "您提交的 {product} 作品已通过审核。",
  "agencyReview.notify.return.subject": "订单 #{n}：作品已退回",
  "agencyReview.notify.return.body":
    "您提交的 {product} 作品已退回。需修改：{note}",
  "agencyReview.error.forbidden": "只有设计公司主账号或其授权的用户可以审核。",
  "agencyReview.error.review_not_waiting": "该提交已不在待审核状态。",
  "agencyReview.error.review_note_short":
    "请说明需修改的内容，至少 10 个字符。",
  "agencyReview.error.not_found": "未找到该提交。",
};
