/**
 * Dicionário do módulo "step-event" (dono, 28/12/2026; docs/ARQUITETURA.md,
 * "Histórico e conversa à direita"): os eventos do passo no histórico, com as
 * rodadas de validação e as fotos. Mesmas chaves em pt, en e zh.
 */
export const pt = {
  "stepEvent.summary":
    "Validação: {rounds} rodada(s), {yes} aprovação(ões) e {no} recusa(s)",
  "stepEvent.round": "{n}ª rodada: {yes} aprovado(s), {no} recusado(s)",
  "stepEvent.kind.photoAdd": "Enviou foto ou vídeo",
  "stepEvent.kind.photoRemove": "Apagou foto ou vídeo",
  "stepEvent.kind.send": "Enviou para validação",
  "stepEvent.kind.review": "Validou",
  "stepEvent.kind.fail": "Reprovou",
  "stepEvent.kind.open": "Abriu",
  "stepEvent.kind.answer": "Respondeu",
  "stepEvent.kind.decline": "Recusou",
  "stepEvent.kind.change": "Alterou",
  "stepEvent.kind.cancel": "Cancelou",
  "stepEvent.kind.close": "Concluiu",
  "stepEvent.subject.shipping": "Dados do pedido para o booking",
  "stepEvent.subject.booking": "Solicitação de Container",
  "inspectionV2.review.conflict":
    "Este código já está no cadastro de outro produto: {code}",
  "inspectionV2.review.conflictBlind":
    "Este código já está no cadastro de outro produto",
} as const;

export const en: Record<keyof typeof pt, string> = {
  "stepEvent.summary":
    "Validation: {rounds} round(s), {yes} approval(s) and {no} refusal(s)",
  "stepEvent.round": "Round {n}: {yes} approved, {no} refused",
  "stepEvent.kind.photoAdd": "Uploaded photo or video",
  "stepEvent.kind.photoRemove": "Deleted photo or video",
  "stepEvent.kind.send": "Sent for validation",
  "stepEvent.kind.review": "Validated",
  "stepEvent.kind.fail": "Rejected",
  "stepEvent.kind.open": "Opened",
  "stepEvent.kind.answer": "Answered",
  "stepEvent.kind.decline": "Declined",
  "stepEvent.kind.change": "Changed",
  "stepEvent.kind.cancel": "Cancelled",
  "stepEvent.kind.close": "Completed",
  "stepEvent.subject.shipping": "Order data for the booking",
  "stepEvent.subject.booking": "Container request",
  "inspectionV2.review.conflict":
    "This code is already registered on another product: {code}",
  "inspectionV2.review.conflictBlind":
    "This code is already registered on another product",
};

export const zh: Record<keyof typeof pt, string> = {
  "stepEvent.summary": "验证：{rounds} 轮，{yes} 项通过，{no} 项拒绝",
  "stepEvent.round": "第 {n} 轮：{yes} 项通过，{no} 项拒绝",
  "stepEvent.kind.photoAdd": "上传了照片或视频",
  "stepEvent.kind.photoRemove": "删除了照片或视频",
  "stepEvent.kind.send": "已提交验证",
  "stepEvent.kind.review": "已验证",
  "stepEvent.kind.fail": "未通过",
  "stepEvent.kind.open": "已创建",
  "stepEvent.kind.answer": "已回复",
  "stepEvent.kind.decline": "已拒绝",
  "stepEvent.kind.change": "已修改",
  "stepEvent.kind.cancel": "已取消",
  "stepEvent.kind.close": "已完成",
  "stepEvent.subject.shipping": "订舱用订单数据",
  "stepEvent.subject.booking": "集装箱申请",
  "inspectionV2.review.conflict": "该代码已登记在另一产品：{code}",
  "inspectionV2.review.conflictBlind": "该代码已登记在另一产品",
};
