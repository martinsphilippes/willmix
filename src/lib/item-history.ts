/*
 * Histórico das telas de último nível que não são a de um passo do pedido
 * (dono, 28/12/2026; docs/ARQUITETURA.md, "Histórico e conversa à direita"):
 * as ações da auditoria que cada tela mostra. O texto é o da ação
 * (`itemHistory.action.<ação>`), nunca o resumo gravado, que pode ter preço
 * de compra ou o nome de outro parceiro.
 */
export const ITEM_HISTORY_ACTIONS = {
  // A planilha da inspeção: os eventos do passo já dizem tudo.
  inspection: [],
  shippingDocs: [
    "shipping.load",
    "shipping.packing_list",
    "shipping.invoice_ok",
    "shipping.invoice_mismatch",
    "shipping.bl_ok",
    "shipping.bl_mismatch",
  ],
  samples: [
    "order.sample_order",
    "order.sample_order_none",
    "order.sample_order_accepted",
  ],
  advance: [
    "freight_advance.asked",
    "freight_advance.accepted",
    "freight_advance.declined",
  ],
  contract: [
    "order.create_purchase",
    "order.create_purchase_direct",
    "order.signed",
    "order.signature_reopened",
    "order.production_start",
  ],
  realMedia: ["real_media.sent", "real_media.approved", "real_media.rejected"],
  lot: [
    "divergence.lot_opened",
    "divergence.supplier_submitted",
    "divergence.supplier_approved",
    "divergence.supplier_rejected",
    "divergence.evidence_submitted",
    "divergence.evidence_approved",
    "divergence.evidence_rejected",
    "divergence.finance_submitted",
    "divergence.finance_approved",
    "divergence.finance_rejected",
  ],
  salesOrder: [
    "sales.order_created",
    "sales.order_from_cart",
    "sales.order_confirmed",
    "sales.order_erp_number",
    "sales.order_invoice",
    "sales.order_shipped",
    "sales.order_delivered",
    "sales.freight_paid",
    "sales.order_cancelled",
    "sales.return_opened",
    "sales.return_invoice",
    "sales.return_checked",
    "sales.return_cancelled",
  ],
  container: [
    "container.create",
    "container.update",
    "container.addItem",
    "container.removeItem",
  ],
  freight: ["freight.answer"],
  photoRequest: [
    "photo_request.create",
    "photo_request.start",
    "photo_request.submit",
    "photo_request.return",
    "photo_request.approve",
    "photo_request.cancel",
    "photo_request.expired",
  ],
  supplierSheet: [
    "supplier_sheet.declared",
    "supplier_sheet.confirmed",
    "supplier_sheet.corrected",
    "supplier_sheet.accept",
    "supplier_sheet.reject",
  ],
  preOrder: [
    "supplier_request.open",
    "supplier_request.answer",
    "supplier_request.approved",
    "supplier_request.declined",
    "supplier_request.cancelled",
    "supplier_request.keep",
    "supplier_request.auto_order",
  ],
  strategySend: ["purchase_strategy.send", "purchase_strategy.retry"],
} as const satisfies Record<string, readonly string[]>;

export type ItemHistoryScreen = keyof typeof ITEM_HISTORY_ACTIONS;
export type ItemHistoryAction =
  (typeof ITEM_HISTORY_ACTIONS)[ItemHistoryScreen][number];
