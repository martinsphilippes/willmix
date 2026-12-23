/**
 * Dicionário da mudança do ETD do pedido (dono, 23/12/2026;
 * docs/PRODUCTION.md, "Mudança do ETD"). Mesmas chaves em pt, en e zh.
 */
export const pt = {
  "etdChange.title": "ETD do pedido",
  "etdChange.hint":
    "Vale para o pedido inteiro, com todas as inspeções, e para o vencimento das parcelas do Supplier. Só muda com a aprovação da Diretoria de compras.",
  "etdChange.pending":
    "{who} pediu para mudar o ETD de {from} para {to}. Aguardando a Diretoria de compras.",
  "etdChange.rejected": "A mudança para {to} foi recusada: {note}",
  "etdChange.new": "Novo ETD",
  "etdChange.reason": "Motivo da mudança",
  "etdChange.request": "Pedir mudança do ETD",
  "etdChange.note": "Observação (obrigatória para recusar)",
  "etdChange.approve": "Aprovar o novo ETD",
  "etdChange.reject": "Recusar",
  "etdChange.locked":
    "A mudança do ETD se pede no passo Produção, depois da inspeção",
  "etdChange.approvedBy": "Aprovado por",
  "etdChange.task.title": "Aprovar a mudança do ETD do pedido #{n}",
  "etdChange.task.detail": "De {from} para {to}. Motivo: {reason}",
  "tasks.group.etd_change": "Mudança do ETD",
  "etdChange.notify.ask.subject": "Pedido #{n}: mudança do ETD a aprovar",
  "etdChange.notify.ask.body": "De {from} para {to}. Motivo: {reason}",
  "etdChange.notify.yes.subject": "Pedido #{n}: ETD mudou",
  "etdChange.notify.yes.body":
    "ETD de {from} para {to}, no pedido inteiro. Motivo: {reason}",
  "etdChange.notify.no.subject": "Pedido #{n}: mudança do ETD recusada",
  "etdChange.notify.no.body": "O ETD não muda para {to}. {note}",
  "production.error.etd_needs_approval":
    "O ETD só muda com a aprovação da Diretoria de compras: peça a mudança no cartão ETD do pedido.",
  "production.error.etd_locked":
    "O ETD só muda com o pedido no passo Produção, depois da inspeção.",
  "production.error.etd_request_pending":
    "Já há uma mudança do ETD à espera da Diretoria de compras.",
  "production.error.etd_request_closed":
    "Esta mudança do ETD já foi respondida.",
  "production.error.etd_invalid":
    "Escolha um novo ETD, diferente do atual e a partir de hoje.",
  "production.error.etd_missing": "O pedido ainda não tem ETD.",
} as const;

export const en: Record<keyof typeof pt, string> = {
  "etdChange.title": "Order ETD",
  "etdChange.hint":
    "It applies to the whole order, with all its inspections, and to the due dates of the Supplier installments. It only changes with the Purchasing director's approval.",
  "etdChange.pending":
    "{who} asked to change the ETD from {from} to {to}. Waiting for the Purchasing director.",
  "etdChange.rejected": "The change to {to} was declined: {note}",
  "etdChange.new": "New ETD",
  "etdChange.reason": "Reason for the change",
  "etdChange.request": "Ask to change the ETD",
  "etdChange.note": "Note (required to decline)",
  "etdChange.approve": "Approve the new ETD",
  "etdChange.reject": "Decline",
  "etdChange.locked":
    "ETD changes are asked in the Production step, after the inspection",
  "etdChange.approvedBy": "Approved by",
  "etdChange.task.title": "Approve the ETD change of order #{n}",
  "etdChange.task.detail": "From {from} to {to}. Reason: {reason}",
  "tasks.group.etd_change": "ETD change",
  "etdChange.notify.ask.subject": "Order #{n}: ETD change to approve",
  "etdChange.notify.ask.body": "From {from} to {to}. Reason: {reason}",
  "etdChange.notify.yes.subject": "Order #{n}: ETD changed",
  "etdChange.notify.yes.body":
    "ETD from {from} to {to}, for the whole order. Reason: {reason}",
  "etdChange.notify.no.subject": "Order #{n}: ETD change declined",
  "etdChange.notify.no.body": "The ETD does not move to {to}. {note}",
  "production.error.etd_needs_approval":
    "The ETD only changes with the Purchasing director's approval: ask for the change in the order's ETD card.",
  "production.error.etd_locked":
    "The ETD only changes with the order in the Production step, after the inspection.",
  "production.error.etd_request_pending":
    "An ETD change is already waiting for the Purchasing director.",
  "production.error.etd_request_closed":
    "This ETD change has already been answered.",
  "production.error.etd_invalid":
    "Choose a new ETD, different from the current one and from today on.",
  "production.error.etd_missing": "The order has no ETD yet.",
};

export const zh: Record<keyof typeof pt, string> = {
  "etdChange.title": "订单 ETD",
  "etdChange.hint":
    "适用于整个订单及其所有验货，也决定供应商各期付款的到期日。须经采购总监批准才能更改。",
  "etdChange.pending":
    "{who} 申请将 ETD 由 {from} 改为 {to}，等待采购总监批准。",
  "etdChange.rejected": "改为 {to} 的申请被拒绝：{note}",
  "etdChange.new": "新 ETD",
  "etdChange.reason": "更改原因",
  "etdChange.request": "申请更改 ETD",
  "etdChange.note": "备注（拒绝时必填）",
  "etdChange.approve": "批准新 ETD",
  "etdChange.reject": "拒绝",
  "etdChange.locked": "验货后在“生产”步骤申请更改 ETD",
  "etdChange.approvedBy": "批准人",
  "etdChange.task.title": "批准订单 #{n} 的 ETD 更改",
  "etdChange.task.detail": "由 {from} 改为 {to}。原因：{reason}",
  "tasks.group.etd_change": "ETD 更改",
  "etdChange.notify.ask.subject": "订单 #{n}：待批准的 ETD 更改",
  "etdChange.notify.ask.body": "由 {from} 改为 {to}。原因：{reason}",
  "etdChange.notify.yes.subject": "订单 #{n}：ETD 已更改",
  "etdChange.notify.yes.body":
    "整个订单的 ETD 由 {from} 改为 {to}。原因：{reason}",
  "etdChange.notify.no.subject": "订单 #{n}：ETD 更改被拒绝",
  "etdChange.notify.no.body": "ETD 不改为 {to}。{note}",
  "production.error.etd_needs_approval":
    "ETD 须经采购总监批准才能更改：请在订单的 ETD 卡片中申请。",
  "production.error.etd_locked":
    "只有订单处于“生产”步骤（验货之后）时才能更改 ETD。",
  "production.error.etd_request_pending": "已有一项 ETD 更改等待采购总监批准。",
  "production.error.etd_request_closed": "该 ETD 更改已处理。",
  "production.error.etd_invalid": "请选择与当前不同且不早于今天的新 ETD。",
  "production.error.etd_missing": "订单尚无 ETD。",
};
