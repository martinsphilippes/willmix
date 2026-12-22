/**
 * Dicionário do módulo "i18n-sweep" (textos que estavam fixos no código:
 * página de erro, login, configurações, tipos de documento, cadastro de
 * parceiro, linhas): mesmas chaves em pt, en e zh.
 */
const settingsPt = {
  customerCanCreateRequest: "Cliente pode criar solicitação",
  packagingBriefAt: "Quando a embalagem (faca e arte) começa",
  packagingBriefRequired: "Entregáveis obrigatórios da embalagem",
  packagingBriefDueDays: "Prazo do briefing de embalagem (dias)",
  productionStartDays:
    "Início da produção: dias depois do contrato assinado, padrão para fornecedor sem prazo próprio (0 = no dia)",
  packagingDefaultAgencyId: "Agência padrão da embalagem",
  agencyShowsCustomer: "Agência vê o nome do cliente",
  deliveryConfirmationMode: "Quem confirma a entrega",
  weightTolerancePercent: "Tolerância de peso (%)",
  downPaymentPercent: "Sinal (%)",
  reminderDaysBeforeDue: "Lembrete antes do vencimento (dias)",
  dimensionTolerancePercent: "Tolerância de dimensões (%)",
  cbmTolerancePercent: "Tolerância de CBM e peso (%)",
  quantityTolerancePercent: "Tolerância de quantidade (%)",
  containerMaxOccupancyPercent: "Ocupação máxima do container (%)",
  containerAllowMultiCustomer: "Container com vários clientes",
  certificationExpiryWarningDays: "Aviso de vencimento de certificação (dias)",
  afterSalesEnabled: "Pós-venda ativo",
  aiMode: "Modo da IA",
  aiModel: "Modelo da IA",
  marketingKitDefaultPrice: "Preço padrão do kit de marketing",
  marketingKitCurrency: "Moeda do kit de marketing",
  importerName: "Importadora",
  marketingEnabled: "Marketing studio ativo",
};
const settingsEn: Record<keyof typeof settingsPt, string> = {
  customerCanCreateRequest: "Customer can create requests",
  packagingBriefAt: "When packaging (dieline and artwork) starts",
  packagingBriefRequired: "Required packaging deliverables",
  packagingBriefDueDays: "Packaging brief due (days)",
  productionStartDays:
    "Production start: days after the contract is signed, default for suppliers without their own (0 = same day)",
  packagingDefaultAgencyId: "Default packaging agency",
  agencyShowsCustomer: "Agency sees the customer name",
  deliveryConfirmationMode: "Who confirms delivery",
  weightTolerancePercent: "Weight tolerance (%)",
  downPaymentPercent: "Down payment (%)",
  reminderDaysBeforeDue: "Reminder before due date (days)",
  dimensionTolerancePercent: "Dimension tolerance (%)",
  cbmTolerancePercent: "CBM and weight tolerance (%)",
  quantityTolerancePercent: "Quantity tolerance (%)",
  containerMaxOccupancyPercent: "Maximum container occupancy (%)",
  containerAllowMultiCustomer: "Several customers per container",
  certificationExpiryWarningDays: "Certification expiry warning (days)",
  afterSalesEnabled: "After-sales enabled",
  aiMode: "AI mode",
  aiModel: "AI model",
  marketingKitDefaultPrice: "Default marketing kit price",
  marketingKitCurrency: "Marketing kit currency",
  importerName: "Importer",
  marketingEnabled: "Marketing studio enabled",
};
const settingsZh: Record<keyof typeof settingsPt, string> = {
  customerCanCreateRequest: "客户可创建需求",
  packagingBriefAt: "包装（刀模与设计稿）何时开始",
  packagingBriefRequired: "包装必交交付物",
  packagingBriefDueDays: "包装任务期限（天）",
  productionStartDays:
    "开始生产：合同签署后的天数，未单独设置的供应商使用（0 = 当天）",
  packagingDefaultAgencyId: "默认包装设计公司",
  agencyShowsCustomer: "设计公司可见客户名称",
  deliveryConfirmationMode: "由谁确认交付",
  weightTolerancePercent: "重量允差（%）",
  downPaymentPercent: "定金比例（%）",
  reminderDaysBeforeDue: "到期前提醒（天）",
  dimensionTolerancePercent: "尺寸允差（%）",
  cbmTolerancePercent: "CBM 与重量允差（%）",
  quantityTolerancePercent: "数量允差（%）",
  containerMaxOccupancyPercent: "集装箱最大装载率（%）",
  containerAllowMultiCustomer: "一箱多客户",
  certificationExpiryWarningDays: "认证到期提醒（天）",
  afterSalesEnabled: "启用售后",
  aiMode: "AI 模式",
  aiModel: "AI 模型",
  marketingKitDefaultPrice: "营销套件默认价格",
  marketingKitCurrency: "营销套件币种",
  importerName: "进口商",
  marketingEnabled: "启用营销工作室",
};
const prefix = (o: Record<string, string>) =>
  Object.fromEntries(
    Object.entries(o).map(([k, v]) => [`settings.label.${k}`, v]),
  ) as Record<`settings.label.${keyof typeof settingsPt}`, string>;

export const pt = {
  ...prefix(settingsPt),
  "settings.option.BOTH": "Ambos",
  "settings.option.CUSTOMER": "Cliente",
  "settings.option.WELLMIX": "Wellmix",
  "settings.option.MOCK": "Simulado",
  "settings.option.MANUAL": "Manual",
  "settings.option.AUTO": "Automático",
  "settings.fixedModes":
    "Pagamento: {payment} (fixo até haver integração). O e-mail dos avisos tem quadro próprio, logo abaixo.",
  "app.demoBanner":
    "Modo demonstração: dados em memória, não persistentes. Configure o Appwrite para produção.",
  "app.description":
    "Portal Wellmix: importação do pedido à entrega, com cliente, fornecedor e parceiros no mesmo fluxo.",
  "error.page.title": "Não foi possível abrir esta página",
  "error.page.body":
    "Seu perfil não tem acesso a ela ou ocorreu um erro. Volte ao início ou tente de novo.",
  "error.page.retry": "Tentar de novo",
  "parties.phone": "Telefone / WhatsApp",
  "parties.taxId": "CNPJ / Tax ID",
  "docType.manual": "Manual",
  "docType.dieline": "Faca de corte",
  "docType.label": "Rótulo",
  "docType.photo": "Foto",
  "docType.proof": "Comprovante",
  "docType.inspection": "Inspeção",
  "docType.bl": "BL",
  "docType.customs": "Aduaneiro",
  "docType.art": "Arte",
  "docType.attachment": "Anexo",
  "docType.other": "Outro",
  "lines.requirementsHint":
    "chave | rótulo | tipo (file, photo, text, number, date, confirm) | obrigatório (1/0)",
  "common.intlLocale": "pt-BR",
  "docType.print_ready": "Arquivos para a gráfica",
  "docType.packaging_sample": "Foto da embalagem física",
};

export const en: Record<keyof typeof pt, string> = {
  ...prefix(settingsEn),
  "settings.option.BOTH": "Both",
  "settings.option.CUSTOMER": "Customer",
  "settings.option.WELLMIX": "Wellmix",
  "settings.option.MOCK": "Mock",
  "settings.option.MANUAL": "Manual",
  "settings.option.AUTO": "Auto",
  "settings.fixedModes":
    "Payment: {payment} (fixed until there is an integration). The notification e-mails have their own box, just below.",
  "app.demoBanner":
    "Demo mode: in-memory data, not persisted. Configure Appwrite for production.",
  "app.description":
    "Wellmix Portal: imports from order to delivery, with customer, supplier and partners in one flow.",
  "error.page.title": "This page could not be opened",
  "error.page.body":
    "Your profile does not have access to it or an error occurred. Go back to home or try again.",
  "error.page.retry": "Try again",
  "parties.phone": "Phone / WhatsApp",
  "parties.taxId": "Tax ID (CNPJ)",
  "docType.manual": "Manual",
  "docType.dieline": "Dieline",
  "docType.label": "Label",
  "docType.photo": "Photo",
  "docType.proof": "Proof",
  "docType.inspection": "Inspection",
  "docType.bl": "BL",
  "docType.customs": "Customs",
  "docType.art": "Artwork",
  "docType.attachment": "Attachment",
  "docType.other": "Other",
  "lines.requirementsHint":
    "key | label | type (file, photo, text, number, date, confirm) | required (1/0)",
  "common.intlLocale": "en-US",
  "docType.print_ready": "Print-ready files",
  "docType.packaging_sample": "Photo of the physical packaging",
};

export const zh: Record<keyof typeof pt, string> = {
  ...prefix(settingsZh),
  "settings.option.BOTH": "双方",
  "settings.option.CUSTOMER": "客户",
  "settings.option.WELLMIX": "Wellmix",
  "settings.option.MOCK": "模拟",
  "settings.option.MANUAL": "手动",
  "settings.option.AUTO": "自动",
  "settings.fixedModes":
    "付款：{payment}（接入集成前固定）。通知邮件有单独的设置，见下方。",
  "app.demoBanner":
    "演示模式：数据仅保存在内存中，不会持久化。生产环境请配置 Appwrite。",
  "app.description":
    "Wellmix 门户：从下单到交付的进口管理，客户、供应商与合作伙伴在同一流程中。",
  "error.page.title": "无法打开此页面",
  "error.page.body": "您的账号无权访问该页面，或发生了错误。请返回首页或重试。",
  "error.page.retry": "重试",
  "parties.phone": "电话 / WhatsApp",
  "parties.taxId": "税号 (CNPJ)",
  "docType.manual": "说明书",
  "docType.dieline": "刀模图",
  "docType.label": "标签",
  "docType.photo": "照片",
  "docType.proof": "凭证",
  "docType.inspection": "验货",
  "docType.bl": "提单",
  "docType.customs": "报关",
  "docType.art": "设计稿",
  "docType.attachment": "附件",
  "docType.other": "其他",
  "lines.requirementsHint":
    "键 | 标签 | 类型（file、photo、text、number、date、confirm）| 必填（1/0）",
  "common.intlLocale": "zh-CN",
  "docType.print_ready": "印刷文件",
  "docType.packaging_sample": "实物包装照片",
};
