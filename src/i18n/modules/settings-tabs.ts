/**
 * Dicionário do módulo "settings-tabs" (dono, 02/12/2026; docs/SETTINGS.md):
 * Configurações em abas por assunto, o item Formas de pagamento em Cadastros
 * e o item Integração Sankhya no rodapé do menu. Mesmas chaves em pt, en e zh.
 */
export const pt = {
  "nav.paymentConditions": "Condições de pagamento",
  "nav.sankhya": "Integração Sankhya",
  "settingsTabs.label": "Assuntos das Configurações",
  "settingsTabs.tab.book": "Book e Pre-order",
  "settingsTabs.tab.sales": "Encomendas e vendas",
  "settingsTabs.tab.order": "Pedido e produção",
  "settingsTabs.tab.delivery": "Entrega e containers",
  "settingsTabs.tab.pricing": "Preços e fiscal",
  "settingsTabs.tab.ai": "IA e marketing",
  "settingsTabs.tab.access": "Acesso e manutenção",
  "settingsTabs.saveHint": "Salva as configurações de todas as abas.",
  "settingsTabs.group.book": "Book",
  "settingsTabs.group.inquiry": "Pre-order",
  "settingsTabs.group.demands": "Encomendas",
  "settingsTabs.group.purchaseQuote": "Cotação de compra",
  "settingsTabs.group.sale": "Venda e pós-venda",
  "settingsTabs.group.art": "Arte e certificação",
  "settingsTabs.group.contract": "Contrato e sinal",
  "settingsTabs.group.production": "Produção e lembretes",
  "settingsTabs.group.inspection": "Inspeção",
  "settingsTabs.group.compliance": "Conformidade e importação",
  "settingsTabs.group.carriers": "Transportadoras",
  "settingsTabs.group.clearance": "Licença, faturamento e entrega",
  "settingsTabs.group.ai": "Inteligência artificial",
  "settingsTabs.group.marketing": "Marketing",
  "settingsTabs.group.supplierMenu": "Menu do fornecedor",
  "settingsTabs.tool.open": "Abrir",
  "settingsTabs.tool.summaries":
    "Refaz os resumos e os indicadores dos pedidos que a Control Tower lê.",
  "settingsTabs.tool.history":
    "Os pedidos da carga do histórico do Sankhya ficam em espera (sem pendências, lembretes nem SLA) até serem liberados aqui.",
  "settingsTabs.tool.supabase":
    "A cópia dos dados do Appwrite para o Supabase, feita na troca do banco.",
  "settingsTabs.tool.reset":
    "Apaga os dados de teste. Não tem volta: leia a tela antes de confirmar.",
  "settingsTabs.sankhya.registration": "Campos do cadastro de produto",
  "settingsTabs.sankhya.tab.integration": "Integração",
  "settingsTabs.sankhya.tab.load": "Carga",
  "settingsTabs.sankhya.tab.payment": "Condições de pagamento",
  "settingsTabs.sankhya.tab.process": "Processos",
  "orderRecheck.settings.title": "Reconferência no pedido",
  "orderRecheck.settings.ncm": "Reconferir o NCM no pedido",
  "orderRecheck.settings.ncmHint":
    'Não: o "NCM validado" do pedido fecha sozinho com o NCM que o produto trouxe do book. Sim: o NCM é validado de novo no pedido.',
  "orderRecheck.settings.moq": "Fornecedor reconfirma MOQ e prazo no pedido",
  "orderRecheck.settings.moqHint":
    "Não: o MOQ e o prazo de produção do pedido fecham sozinhos com a resposta do fornecedor na Pre-order. Sim: o fornecedor confirma de novo no pedido.",
};

export const en: Record<keyof typeof pt, string> = {
  "nav.paymentConditions": "Payment terms",
  "nav.sankhya": "Sankhya integration",
  "settingsTabs.label": "Settings subjects",
  "settingsTabs.tab.book": "Book and Pre-order",
  "settingsTabs.tab.sales": "Orders and sales",
  "settingsTabs.tab.order": "Purchase order and production",
  "settingsTabs.tab.delivery": "Delivery and containers",
  "settingsTabs.tab.pricing": "Pricing and tax",
  "settingsTabs.tab.ai": "AI and marketing",
  "settingsTabs.tab.access": "Access and maintenance",
  "settingsTabs.saveHint": "Saves the settings of every tab.",
  "settingsTabs.group.book": "Book",
  "settingsTabs.group.inquiry": "Pre-order",
  "settingsTabs.group.demands": "Customer orders",
  "settingsTabs.group.purchaseQuote": "Purchase quote",
  "settingsTabs.group.sale": "Sale and after-sales",
  "settingsTabs.group.art": "Artwork and certification",
  "settingsTabs.group.contract": "Contract and down payment",
  "settingsTabs.group.production": "Production and reminders",
  "settingsTabs.group.inspection": "Inspection",
  "settingsTabs.group.compliance": "Compliance and import",
  "settingsTabs.group.carriers": "Carriers",
  "settingsTabs.group.clearance": "Licence, invoicing and delivery",
  "settingsTabs.group.ai": "Artificial intelligence",
  "settingsTabs.group.marketing": "Marketing",
  "settingsTabs.group.supplierMenu": "Supplier menu",
  "settingsTabs.tool.open": "Open",
  "settingsTabs.tool.summaries":
    "Rebuilds the order summaries and indicators that the Control Tower reads.",
  "settingsTabs.tool.history":
    "Orders from the Sankhya history load stay on hold (no tasks, reminders or SLA) until they are released here.",
  "settingsTabs.tool.supabase":
    "The copy of the data from Appwrite to Supabase, done when the database was switched.",
  "settingsTabs.tool.reset":
    "Deletes the test data. It cannot be undone: read the screen before confirming.",
  "settingsTabs.sankhya.registration": "Product registration fields",
  "settingsTabs.sankhya.tab.integration": "Integration",
  "settingsTabs.sankhya.tab.load": "Load",
  "settingsTabs.sankhya.tab.payment": "Payment terms",
  "settingsTabs.sankhya.tab.process": "Processes",
  "orderRecheck.settings.title": "Re-check in the order",
  "orderRecheck.settings.ncm": "Re-check the NCM in the order",
  "orderRecheck.settings.ncmHint":
    'No: the order\'s "NCM validated" closes on its own with the NCM the product brought from the book. Yes: the NCM is validated again in the order.',
  "orderRecheck.settings.moq":
    "Supplier re-confirms MOQ and lead time in the order",
  "orderRecheck.settings.moqHint":
    "No: the order's MOQ and production lead time close on their own with the supplier's answer in the Pre-order. Yes: the supplier confirms them again in the order.",
};

export const zh: Record<keyof typeof pt, string> = {
  "nav.paymentConditions": "付款条件",
  "nav.sankhya": "Sankhya 集成",
  "settingsTabs.label": "设置主题",
  "settingsTabs.tab.book": "Book 与 Pre-order",
  "settingsTabs.tab.sales": "订货与销售",
  "settingsTabs.tab.order": "采购订单与生产",
  "settingsTabs.tab.delivery": "交付与集装箱",
  "settingsTabs.tab.pricing": "价格与税务",
  "settingsTabs.tab.ai": "AI 与营销",
  "settingsTabs.tab.access": "访问与维护",
  "settingsTabs.saveHint": "保存所有页签的设置。",
  "settingsTabs.group.book": "Book",
  "settingsTabs.group.inquiry": "Pre-order",
  "settingsTabs.group.demands": "客户订货",
  "settingsTabs.group.purchaseQuote": "采购报价",
  "settingsTabs.group.sale": "销售与售后",
  "settingsTabs.group.art": "设计稿与认证",
  "settingsTabs.group.contract": "合同与定金",
  "settingsTabs.group.production": "生产与提醒",
  "settingsTabs.group.inspection": "验货",
  "settingsTabs.group.compliance": "合规与进口",
  "settingsTabs.group.carriers": "承运商",
  "settingsTabs.group.clearance": "许可、开票与交付",
  "settingsTabs.group.ai": "人工智能",
  "settingsTabs.group.marketing": "营销",
  "settingsTabs.group.supplierMenu": "供应商菜单",
  "settingsTabs.tool.open": "打开",
  "settingsTabs.tool.summaries": "重建 Control Tower 读取的订单摘要和指标。",
  "settingsTabs.tool.history":
    "Sankhya 历史导入的订单处于暂停状态（不产生待办、提醒或 SLA），直到在此释放。",
  "settingsTabs.tool.supabase":
    "更换数据库时从 Appwrite 到 Supabase 的数据复制。",
  "settingsTabs.tool.reset": "删除测试数据。无法撤销：确认前请先阅读页面说明。",
  "settingsTabs.sankhya.registration": "产品登记字段",
  "settingsTabs.sankhya.tab.integration": "集成",
  "settingsTabs.sankhya.tab.load": "导入",
  "settingsTabs.sankhya.tab.payment": "付款条件",
  "settingsTabs.sankhya.tab.process": "流程",
  "orderRecheck.settings.title": "订单中的复核",
  "orderRecheck.settings.ncm": "在订单中复核 NCM",
  "orderRecheck.settings.ncmHint":
    "否：订单的“NCM 已验证”使用产品从 book 带来的 NCM 自动完成。是：在订单中重新验证 NCM。",
  "orderRecheck.settings.moq": "供应商在订单中重新确认 MOQ 和交期",
  "orderRecheck.settings.moqHint":
    "否：订单的 MOQ 和生产交期使用供应商在 Pre-order 中的回复自动完成。是：供应商在订单中再次确认。",
};
