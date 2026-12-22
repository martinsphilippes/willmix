/**
 * Dicionário do módulo "purchase-flow" (Fase B do fluxo de compras: despachante
 * com dumping/média/certificação, fotos HD e die cut, validações da Wellmix na
 * Preparação e compra para estoque): mesmas chaves em pt, en e zh.
 */
export const pt = {
  "purchaseFlow.certificationNote.ph": "Qual certificação, órgão, observações",
  "purchaseFlow.error.dumping_release_required":
    "Dumping marcado: o gerente de produto ou o comprador precisa liberar antes de escolher o fornecedor.",
  "purchaseFlow.error.no_dumping": "Esta ficha não tem dumping marcado.",
  "purchaseFlow.stock.option": "Compra para estoque (sem cliente)",
  "purchaseFlow.stock.badge": "Compra para estoque",
  "sheet.field.dumping": "Dumping",
  "sheet.field.dumpingNote": "Observação do dumping",
  "sheet.field.averagePrice": "Média (US$)",
  "sheet.field.certificationRequired": "Precisa de certificação",
  "sheet.field.certificationNote": "Certificação",
  "catalog.photoKind.hd": "Foto em alta (HD)",
  "catalog.photoKind.die_cut": "Faca (die cut)",
  "sourcing.photo.hd": "Foto em alta (HD)",
  "sourcing.photo.die_cut": "Faca (die cut)",
  "req.sheet_validated": "Ficha e imagens validadas pelo comprador",
  "req.product_registered": "Cadastro do produto validado (cadastro)",
  // Passo Embalagem (antes "Material de arte"; dono, 17/12/2026): o rótulo
  // gravado nos itens antigos aparece com o nome novo.
  "req.approval_art_material": "Embalagem aprovada pelo Comprador",
} as const;

export const en: Record<keyof typeof pt, string> = {
  "purchaseFlow.certificationNote.ph": "Which certification, body, notes",
  "purchaseFlow.error.dumping_release_required":
    "Dumping flagged: the product manager or buyer must release it before choosing the supplier.",
  "purchaseFlow.error.no_dumping": "This sheet has no dumping flag.",
  "purchaseFlow.stock.option": "Stock purchase (no customer)",
  "purchaseFlow.stock.badge": "Stock purchase",
  "sheet.field.dumping": "Dumping",
  "sheet.field.dumpingNote": "Dumping note",
  "sheet.field.averagePrice": "Average (US$)",
  "sheet.field.certificationRequired": "Needs certification",
  "sheet.field.certificationNote": "Certification",
  "catalog.photoKind.hd": "High-res photo (HD)",
  "catalog.photoKind.die_cut": "Die cut",
  "sourcing.photo.hd": "High-res photo (HD)",
  "sourcing.photo.die_cut": "Die cut",
  "req.sheet_validated": "Sheet and images validated by the buyer",
  "req.product_registered": "Product registration validated",
  "req.approval_art_material": "Packaging approved by the Buyer",
};

export const zh: Record<keyof typeof pt, string> = {
  "purchaseFlow.certificationNote.ph": "认证类型、机构、备注",
  "purchaseFlow.error.dumping_release_required":
    "已标记反倾销：选择供应商前需产品经理或采购员放行。",
  "purchaseFlow.error.no_dumping": "该采购单未标记反倾销。",
  "purchaseFlow.stock.option": "库存采购（无客户）",
  "purchaseFlow.stock.badge": "库存采购",
  "sheet.field.dumping": "反倾销",
  "sheet.field.dumpingNote": "反倾销备注",
  "sheet.field.averagePrice": "均价（美元）",
  "sheet.field.certificationRequired": "需要认证",
  "sheet.field.certificationNote": "认证",
  "catalog.photoKind.hd": "高清照片",
  "catalog.photoKind.die_cut": "刀模",
  "sourcing.photo.hd": "高清照片",
  "sourcing.photo.die_cut": "刀模",
  "req.sheet_validated": "采购员已确认采购单和图片",
  "req.product_registered": "产品登记已确认",
  "req.approval_art_material": "采购员已批准包装",
};
