/**
 * Dicionário do módulo "registration-lock" (dono, 16/12/2026;
 * docs/PRODUCT_REGISTRATION.md, "Trava da Pre-order no cadastro"): o
 * Analista ou Assistente de compras inicia o cadastro e fica com a Pre-order
 * até cadastrar todos os produtos. Mesmas chaves em pt, en e zh.
 */
export const pt = {
  "registrationLock.title": "Cadastro desta Pre-order",
  "registrationLock.free":
    "Ninguém iniciou o cadastro desta Pre-order. Quem iniciar (ou gravar o primeiro cadastro) fica com todos os produtos dela até o último ser cadastrado, e é quem cria o pedido.",
  "registrationLock.start": "Iniciar o cadastro desta Pre-order",
  "registrationLock.notBuyer":
    "Só o Analista ou o Assistente de compras inicia o cadastro de uma Pre-order.",
  "registrationLock.mine":
    "Você está com o cadastro desta Pre-order desde {since}. Prazo de cada produto: {hours} h depois da trava (ou de quando ele ficou pronto).",
  "registrationLock.other":
    "{name} está com o cadastro desta Pre-order desde {since}. Só {name} grava e cadastra os produtos dela.",
  "registrationLock.release": "Liberar a trava",
  "registrationLock.started": "Cadastro iniciado: a Pre-order está com você.",
  "registrationLock.released": "Trava liberada.",
  "registrationLock.settings.sla":
    "Prazo de cada produto no cadastro (horas, com a Pre-order travada)",
  "registrationLock.settings.slaHint":
    "Contado da trava ou de quando o produto ficou pronto para cadastro, o que vier depois.",
  "productRegistration.error.registration_lock_start":
    'Inicie o cadastro desta Pre-order antes de gravar: clique em "Iniciar o cadastro desta Pre-order".',
  "productRegistration.error.registration_locked":
    "Outra pessoa está com o cadastro desta Pre-order. Só ela grava e cadastra os produtos até liberar ou terminar.",
  "productRegistration.error.registration_lock_not_buyer":
    'Só quem tem a ação "Cadastrar produto" (de fábrica, o Analista e o Assistente de compras) inicia o cadastro de uma Pre-order.',
  "productRegistration.error.registration_lock_release_denied":
    "Só quem está com a trava, o gestor dessa pessoa ou o administrador liberam.",
  "settings.error.registration_lock_sla_invalid":
    "Prazo do cadastro inválido: use de 0,25 a 240 horas.",
  "inquiryOrder.buyer.not_registrant":
    "Quem cria o pedido é quem cadastrou os produtos desta Pre-order ({name}) ou o administrador.",
  "inquiryOrder.error.inquiry_order_buyer_not_registrant":
    "O pedido não foi criado: quem cria o pedido é quem cadastrou os produtos desta Pre-order.",
};

export const en: Record<keyof typeof pt, string> = {
  "registrationLock.title": "Registration of this Pre-order",
  "registrationLock.free":
    "Nobody has started registering this Pre-order. Whoever starts (or saves the first registration) keeps all its products until the last one is registered, and creates the order.",
  "registrationLock.start": "Start registering this Pre-order",
  "registrationLock.notBuyer":
    "Only the Purchasing analyst or assistant starts registering a Pre-order.",
  "registrationLock.mine":
    "You have this Pre-order's registration since {since}. Each product's deadline: {hours} h after the lock (or after it became ready).",
  "registrationLock.other":
    "{name} has this Pre-order's registration since {since}. Only {name} saves and registers its products.",
  "registrationLock.release": "Release the lock",
  "registrationLock.started": "Registration started: the Pre-order is yours.",
  "registrationLock.released": "Lock released.",
  "registrationLock.settings.sla":
    "Deadline for each product's registration (hours, with the Pre-order locked)",
  "registrationLock.settings.slaHint":
    "Counted from the lock or from when the product became ready for registration, whichever is later.",
  "productRegistration.error.registration_lock_start":
    'Start this Pre-order\'s registration before saving: click "Start registering this Pre-order".',
  "productRegistration.error.registration_locked":
    "Someone else has this Pre-order's registration. Only they save and register its products until they release or finish.",
  "productRegistration.error.registration_lock_not_buyer":
    'Only someone with the "Register products" action (by default, the purchasing analyst and assistant) starts the registration of a Pre-order.',
  "productRegistration.error.registration_lock_release_denied":
    "Only the lock holder, their manager or the administrator can release it.",
  "settings.error.registration_lock_sla_invalid":
    "Invalid registration deadline: use 0.25 to 240 hours.",
  "inquiryOrder.buyer.not_registrant":
    "The order is created by whoever registered this Pre-order's products ({name}) or the administrator.",
  "inquiryOrder.error.inquiry_order_buyer_not_registrant":
    "The order was not created: it is created by whoever registered this Pre-order's products.",
};

export const zh: Record<keyof typeof pt, string> = {
  "registrationLock.title": "此 Pre-order 的产品登记",
  "registrationLock.free":
    "尚无人开始登记此 Pre-order。开始登记（或保存第一个登记）的人将负责其全部产品直至最后一个登记完成，并由其创建订单。",
  "registrationLock.start": "开始登记此 Pre-order",
  "registrationLock.notBuyer":
    "只有采购分析员或采购助理可以开始登记 Pre-order。",
  "registrationLock.mine":
    "您自 {since} 起负责此 Pre-order 的登记。每个产品的期限：锁定（或产品就绪）后 {hours} 小时。",
  "registrationLock.other":
    "{name} 自 {since} 起负责此 Pre-order 的登记。只有 {name} 可以保存和登记其产品。",
  "registrationLock.release": "解除锁定",
  "registrationLock.started": "已开始登记：此 Pre-order 由您负责。",
  "registrationLock.released": "已解除锁定。",
  "registrationLock.settings.sla":
    "每个产品的登记期限（小时，Pre-order 锁定时）",
  "registrationLock.settings.slaHint":
    "从锁定或产品可登记时起计算，以较晚者为准。",
  "productRegistration.error.registration_lock_start":
    "保存前请先开始登记此 Pre-order：点击“开始登记此 Pre-order”。",
  "productRegistration.error.registration_locked":
    "其他人正在负责此 Pre-order 的登记。在其解除或完成之前，只有其本人可以保存和登记产品。",
  "productRegistration.error.registration_lock_not_buyer":
    "只有拥有“登记产品”操作的人（默认为采购分析员和采购助理）才能开始登记 Pre-order。",
  "productRegistration.error.registration_lock_release_denied":
    "只有锁定人、其主管或管理员可以解除。",
  "settings.error.registration_lock_sla_invalid":
    "登记期限无效：请使用 0.25 到 240 小时。",
  "inquiryOrder.buyer.not_registrant":
    "订单由登记此 Pre-order 产品的人（{name}）或管理员创建。",
  "inquiryOrder.error.inquiry_order_buyer_not_registrant":
    "订单未创建：订单由登记此 Pre-order 产品的人创建。",
};
