/**
 * Dicionário do módulo "packaging-brief" (briefing de embalagem aberto junto
 * com a RFQ: faca, arte, arquivos para a gráfica e foto da embalagem física
 * para a agência ou o marketing da Wellmix): mesmas chaves em pt, en e zh.
 */
export const pt = {
  "packBrief.error.agency_price_invalid":
    "Informe o valor por item como número maior que zero.",
  "packBrief.error.brief_closed":
    "Este briefing já foi encerrado (cancelado ou concluído).",
  "packBrief.error.not_owner":
    "Só o responsável pelo briefing (ou a Wellmix) altera.",
  "packBrief.error.invalid_kind": "Entregável desconhecido.",
  "packBrief.error.no_agency":
    "Agência inválida ou inativa. Escolha outra ou o marketing Wellmix.",
  "packBrief.error.not_found": "Briefing de embalagem não encontrado.",
  "packBrief.error.invalid_dims":
    "Informe comprimento, largura e altura da caixa (cm).",
  "packBrief.error.document_required": "Escolha um arquivo.",
  "settings.option.packagingBriefAt.rfq":
    "Ao abrir a RFQ (em paralelo com a cotação)",
  "settings.option.packagingBriefAt.selection": "Ao escolher o fornecedor",
  "settings.option.packagingBriefAt.order": "Só no pedido (como antes)",
  "settings.option.packagingAgencyAuto":
    "Automático (única agência ativa, senão Wellmix)",
  "settings.error.packaging_required_empty":
    "Marque pelo menos um entregável obrigatório da embalagem.",
  "packBrief.error.art_locked":
    "A arte já foi aprovada no pedido: para trocar, a Wellmix reabre o item pelo pedido.",
};

export const en: Record<keyof typeof pt, string> = {
  "packBrief.error.agency_price_invalid":
    "Enter the price per item as a number above zero.",
  "packBrief.error.brief_closed":
    "This brief is already closed (cancelled or completed).",
  "packBrief.error.not_owner":
    "Only the brief owner (or Wellmix) can change it.",
  "packBrief.error.invalid_kind": "Unknown deliverable.",
  "packBrief.error.no_agency":
    "Invalid or inactive agency. Choose another one or Wellmix marketing.",
  "packBrief.error.not_found": "Packaging brief not found.",
  "packBrief.error.invalid_dims":
    "Enter the carton length, width and height (cm).",
  "packBrief.error.document_required": "Choose a file.",
  "settings.option.packagingBriefAt.rfq":
    "When the RFQ opens (in parallel with the quotation)",
  "settings.option.packagingBriefAt.selection": "When the supplier is chosen",
  "settings.option.packagingBriefAt.order": "Only in the order (as before)",
  "settings.option.packagingAgencyAuto":
    "Automatic (only active agency, else Wellmix)",
  "settings.error.packaging_required_empty":
    "Check at least one required packaging deliverable.",
  "packBrief.error.art_locked":
    "The artwork was already approved in the order: to replace it, Wellmix reopens the item from the order.",
};

export const zh: Record<keyof typeof pt, string> = {
  "packBrief.error.agency_price_invalid": "请填写大于零的单项费用。",
  "packBrief.error.brief_closed": "该任务已结束（已取消或已完成）。",
  "packBrief.error.not_owner": "只有任务负责方（或 Wellmix）可以修改。",
  "packBrief.error.invalid_kind": "未知的交付物。",
  "packBrief.error.no_agency":
    "设计公司无效或已停用。请选择其他公司或 Wellmix 市场部。",
  "packBrief.error.not_found": "未找到包装任务。",
  "packBrief.error.invalid_dims": "请填写外箱的长、宽、高（厘米）。",
  "packBrief.error.document_required": "请选择文件。",
  "settings.option.packagingBriefAt.rfq": "开启 Pre-order 时（与报价并行）",
  "settings.option.packagingBriefAt.selection": "选定供应商时",
  "settings.option.packagingBriefAt.order": "仅在订单中（沿用旧流程）",
  "settings.option.packagingAgencyAuto":
    "自动（唯一在用的设计公司，否则 Wellmix）",
  "settings.error.packaging_required_empty": "请至少勾选一项必交的包装交付物。",
  "packBrief.error.art_locked":
    "设计稿已在订单中获批：如需更换，由 Wellmix 在订单中重新开启该项。",
};
