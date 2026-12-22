/** Textos de ajuda das etapas do pedido e das contas de demonstração. */
export const helpPt = {
  "help.login.demo": "Contas de demonstração",
  "help.login.demoHint":
    "Toque em uma conta para preencher o formulário. Senha de todas: {password}.",
  "help.stage.ORDER_CREATED":
    "Wellmix confere o pedido e libera ao fornecedor. O número do Sankhya pode ser informado agora ou depois (integração em modo manual).",
  "help.stage.PREPARATION":
    "Fornecedor preenche a ficha de compra (dados da planilha de compras: fornecedor, preço, caixa, pesos, medidas, programação e fotos, com a foto na balança). O peso líquido por peça da ficha é o peso comparado na inspeção.",
  "help.stage.SUPPLIER_PAYMENT":
    "Não segura mais o pedido: conclui sozinha. O pagamento segue a condição combinada com o fornecedor (cadastro do fornecedor) e fica em Contas a pagar, no card Pagamento ao fornecedor do pedido e na conta corrente do fornecedor, onde ele confirma o recebimento.",
  "help.stage.PACKAGING":
    "A agência de marketing faz a arte da embalagem e envia (sem agência no pedido, a Wellmix envia). O fornecedor confere e aprova para produzir, ou reprova com observação: a arte volta para quem a fez refazer e reenviar. Com a arte enviada e o selo da certificadora aplicado nela, quem fez a arte aperta “Enviar para assinatura”: a Wellmix assina o documento do pedido e o fornecedor assina em seguida.",
  "help.stage.INSPECTION":
    "Fornecedor envia foto sem embalagem, com embalagem, na balança e o peso medido. Divergência acima da tolerância bloqueia a etapa até a Wellmix revisar.",
  "help.stage.SHIPPING":
    "Companhia marítima (ou a Wellmix, se não houver uma designada) confirma o embarque. Data de embarque, previsão de chegada, navio e BL são opcionais: preencha o que já tiver.",
  "help.stage.CUSTOMS":
    "Despachante registra o número do processo, documentos aduaneiros, custos previstos e realizados e a liberação.",
  "help.stage.TRANSPORT":
    "Transportador informa a placa, a previsão de entrega, a situação e confirma a entrega.",
  "help.stage.DELIVERED":
    "Cliente confirma o recebimento (a Wellmix pode confirmar por ele). Com a confirmação o pedido é encerrado.",
  "help.stage.CLOSED": "Pedido encerrado. Nada mais a fazer.",
};

export type HelpKey = keyof typeof helpPt;

export const helpEn: Record<HelpKey, string> = {
  "help.login.demo": "Demo accounts",
  "help.login.demoHint":
    "Tap an account to fill the form. Password for all: {password}.",
  "help.stage.ORDER_CREATED":
    "Wellmix checks the order and releases it to the supplier. The Sankhya number can be entered now or later (integration in manual mode).",
  "help.stage.PREPARATION":
    "Supplier fills in the purchase sheet (purchase spreadsheet data: supplier, price, carton, weights, sizes, schedule and photos, including the scale photo). The sheet's net weight per piece is the weight compared at inspection.",
  "help.stage.SUPPLIER_PAYMENT":
    "No longer holds the order: it completes on its own. Payment follows the terms agreed with the supplier (supplier record) and lives in Payables, on the order's Supplier payment card and in the supplier's account, where they confirm receipt.",
  "help.stage.PACKAGING":
    "The marketing agency makes and uploads the packaging artwork (with no agency on the order, Wellmix uploads it). The supplier checks it and approves it for production, or rejects it with a note: the artwork goes back to whoever made it to redo and resend. With the artwork sent and the certifier's seal applied to it, whoever made the artwork presses “Send for signature”: Wellmix signs the order document and the supplier signs next.",
  "help.stage.INSPECTION":
    "Supplier sends photos without packaging, with packaging, on the scale and the measured weight. Divergence above tolerance blocks the stage until Wellmix reviews.",
  "help.stage.SHIPPING":
    "Shipping line (or Wellmix if none is assigned) confirms the shipment. Shipping date, ETA, vessel and BL are optional: fill in what you already have.",
  "help.stage.CUSTOMS":
    "Customs broker registers the process number, customs documents, estimated and actual costs and the release.",
  "help.stage.TRANSPORT":
    "Carrier informs the plate, delivery ETA, status and confirms delivery.",
  "help.stage.DELIVERED":
    "Customer confirms receipt (Wellmix may confirm on their behalf). The order is then closed.",
  "help.stage.CLOSED": "Order closed. Nothing left to do.",
};

export const helpZh: Record<HelpKey, string> = {
  "help.login.demo": "演示账号",
  "help.login.demoHint": "点击账号自动填写表单。所有账号密码：{password}。",
  "help.stage.ORDER_CREATED":
    "Wellmix 核对订单并下达供应商。Sankhya 编号可现在或稍后填写（集成为手动模式）。",
  "help.stage.PREPARATION":
    "供应商填写采购单（采购表格数据：供应商、价格、外箱、重量、尺寸、计划和照片，含称重照片）。采购单中的每件净重将在验货时比对。",
  "help.stage.SUPPLIER_PAYMENT":
    "不再影响订单进度：此阶段自动完成。付款按与供应商约定的条件（供应商资料）执行，显示在应付账款、订单的“供应商付款”卡片以及供应商的往来账中，供应商在往来账中确认收款。",
  "help.stage.PACKAGING":
    "设计公司制作并上传包装设计稿（订单没有设计公司时由 Wellmix 上传）。供应商审核后批准生产，或附备注驳回：设计稿退回制作方修改后重新提交。设计稿已上传且认证标志已加上后，由制作方点击“发送签署”：Wellmix 先签署订单文件，供应商随后签署。",
  "help.stage.INSPECTION":
    "供应商提交无包装照片、带包装照片、称重照片和实测重量。超出容差将阻塞阶段，直到 Wellmix 复核。",
  "help.stage.SHIPPING":
    "船公司（未指定时由 Wellmix）确认已装运。装运日期、预计到达、船名和提单都是可选的：有就填写。",
  "help.stage.CUSTOMS":
    "报关行登记流程编号、清关文件、预计和实际费用以及放行。",
  "help.stage.TRANSPORT": "承运商填写车牌、预计送达、状态并确认送达。",
  "help.stage.DELIVERED":
    "客户确认收货（Wellmix 可代为确认）。确认后订单结案。",
  "help.stage.CLOSED": "订单已结案，无需操作。",
};
