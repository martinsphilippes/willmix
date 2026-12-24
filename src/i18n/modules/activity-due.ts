/**
 * Dicionário do módulo "activity-due" (dono, 24/12/2026; docs/SLA_PANEL.md,
 * "Toda atividade tem prazo configurável"): o prazo de cada atividade nas
 * Configurações. A atividade que já tem nome nas Pendências
 * (`tasks.group.*`) usa o mesmo nome. Mesmas chaves em pt, en e zh.
 */
export const pt = {
  "settings.activityDue.title": "Prazo de cada atividade (dias)",
  "settings.activityDue.hint":
    "Quantos dias cada atividade tem depois de começar. Vale para as Pendências, as listas, o menu e o Painel de SLA. Vazio: o padrão mostrado no campo.",
  "settings.activityDue.business": "{label} (dias úteis)",
  "settings.error.activity_due_invalid":
    "Prazo de cada atividade: use dias inteiros de 0 a 365.",
  "activityDue.partner_book_preparing": "Preencher o book pedido ao parceiro",
  "activityDue.book_draft": "Fechar o book em rascunho",
  "activityDue.book_work": "Trabalhar os itens do book fechado",
  "activityDue.request_draft": "Enviar a reposição em rascunho",
  "activityDue.sales_sample": "Oferecer a amostra ao cliente",
  "activityDue.sales_product": "Oferecer o produto com a venda ativada",
  "activityDue.sales_sale": "Agendar a entrega da ordem de venda",
  "activityDue.showcase": "Liberar o produto para a vitrine",
  "activityDue.agency_pool": "Iniciar o trabalho do bolsão das agências",
  "activityDue.inspection_due": "Inspeção, contada do início da produção",
  "activityDue.production_follow_1": "1º follow, contado do início da produção",
  "activityDue.production_follow_2": "2º follow, contado do início da produção",
  "activityDue.production_follow_3": "3º follow, contado do início da produção",
  "activityDue.freight_quote": "Cotação de frete",
  "activityDue.review": "Itens para revisão",
  "activityDue.sankhya_error": "Corrigir o erro do Sankhya",
  "activityDue.showroom_receive": "Conferir a amostra no show room",
  "activityDue.quality_check": "Conferência da qualidade no CD",
  "activityDue.stock_count": "Fechar a contagem de estoque",
};

export const en: Record<keyof typeof pt, string> = {
  "settings.activityDue.title": "Deadline of each activity (days)",
  "settings.activityDue.hint":
    "How many days each activity has once it starts. Applies to the Pending list, the tables, the menu and the SLA panel. Empty: the default shown in the field.",
  "settings.activityDue.business": "{label} (business days)",
  "settings.error.activity_due_invalid":
    "Activity deadlines: use whole days from 0 to 365.",
  "activityDue.partner_book_preparing":
    "Fill in the book requested from the partner",
  "activityDue.book_draft": "Close the draft book",
  "activityDue.book_work": "Work the items of the closed book",
  "activityDue.request_draft": "Send the draft replenishment",
  "activityDue.sales_sample": "Offer the sample to the customer",
  "activityDue.sales_product": "Offer the product with sales activated",
  "activityDue.sales_sale": "Schedule the sales order delivery",
  "activityDue.showcase": "Release the product to the showcase",
  "activityDue.agency_pool": "Start the work in the agency pool",
  "activityDue.inspection_due": "Inspection, counted from the production start",
  "activityDue.production_follow_1":
    "1st follow-up, counted from the production start",
  "activityDue.production_follow_2":
    "2nd follow-up, counted from the production start",
  "activityDue.production_follow_3":
    "3rd follow-up, counted from the production start",
  "activityDue.freight_quote": "Freight quote",
  "activityDue.review": "Items for review",
  "activityDue.sankhya_error": "Fix the Sankhya error",
  "activityDue.showroom_receive": "Check the sample at the show room",
  "activityDue.quality_check": "Quality check at the warehouse",
  "activityDue.stock_count": "Close the stock count",
};

export const zh: Record<keyof typeof pt, string> = {
  "settings.activityDue.title": "各项任务的期限（天）",
  "settings.activityDue.hint":
    "每项任务开始后的天数，适用于待办、列表、菜单和 SLA 面板。留空则使用框内显示的默认值。",
  "settings.activityDue.business": "{label}（工作日）",
  "settings.error.activity_due_invalid":
    "各项任务的期限：请填写 0 到 365 的整数天。",
  "activityDue.partner_book_preparing": "填写向合作方索取的 Book",
  "activityDue.book_draft": "关闭草稿 Book",
  "activityDue.book_work": "处理已关闭 Book 的条目",
  "activityDue.request_draft": "提交草稿补货单",
  "activityDue.sales_sample": "向客户推介样品",
  "activityDue.sales_product": "推介已开放销售的产品",
  "activityDue.sales_sale": "安排销售单的交货",
  "activityDue.showcase": "将产品上架展示",
  "activityDue.agency_pool": "开始代理商任务池中的工作",
  "activityDue.inspection_due": "验货（自开始生产起算）",
  "activityDue.production_follow_1": "第 1 次跟进（自开始生产起算）",
  "activityDue.production_follow_2": "第 2 次跟进（自开始生产起算）",
  "activityDue.production_follow_3": "第 3 次跟进（自开始生产起算）",
  "activityDue.freight_quote": "运费报价",
  "activityDue.review": "待复核事项",
  "activityDue.sankhya_error": "处理 Sankhya 错误",
  "activityDue.showroom_receive": "在展厅核对样品",
  "activityDue.quality_check": "仓库质量检查",
  "activityDue.stock_count": "完成库存盘点",
};
