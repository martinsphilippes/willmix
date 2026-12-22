/**
 * Dicionário do módulo "requests-list" (tela Solicitações da Wellmix:
 * filtros por situação, busca, valores, sinal, pedido gerado e CSV):
 * mesmas chaves em pt, en e zh.
 */
export const pt = {
  // Cards de Vendas TS pela etapa da compra (dono, 16/12/2026).
  "salesTs.situ.all": "Total",
  "salesTs.situ.quotation": "Em cotação",
  "salesTs.situ.preorder": "Na Pre-order",
  "salesTs.situ.ordered": "Pedido criado",
  "salesTs.situ.late": "Atrasadas",
  "salesTs.situ.all.hint":
    "Pedidos confirmados pelo cliente, com a busca e o filtro de quem está com a vez.",
  "salesTs.situ.quotation.hint":
    "Na Estratégia de compra ou na cotação com os fornecedores.",
  "salesTs.situ.preorder.hint":
    "Fornecedor escolhido: negociação, amostragem ou criar o pedido na Pre-order.",
  "salesTs.situ.ordered.hint": "Já virou pedido de compra, em andamento.",
  "salesTs.situ.late.hint": "Com o prazo da etapa atual vencido.",
  "reqList.situ.all": "Total",
  "reqList.situ.open": "Abertas",
  "reqList.situ.waiting": "Aguardando sinal",
  "reqList.situ.ordered": "Viraram pedido",
  "reqList.situ.late": "Atrasadas",
  // Cards por solicitação e tabela compacta (dono, 19/11/2026; docs/ORDER_LEVEL_LISTS.md, seção 6).
  "reqList.situ.draft": "Rascunhos",
  "reqList.situ.all.hint":
    "Solicitações e rascunhos seus, com a busca e o filtro de quem está com a vez.",
  "reqList.situ.open.hint":
    "Solicitações enviadas com alguma etapa pendente, aguardando o cliente, o fornecedor ou a Wellmix.",
  "reqList.situ.draft.hint": "Os seus rascunhos (só você os vê).",
  "reqList.situ.late.hint": "Abertas com o prazo da etapa atual vencido.",
  "reqList.head.number": "Solicitação",
  "reqList.head.customer": "Cliente",
  "reqList.head.items": "Itens",
  "reqList.head.value": "Valor",
  "reqList.head.pieces": "Peças",
  "reqList.head.master": "Master",
  "reqList.head.inner": "Inner",
  "reqList.head.cbm": "CBM (m³)",
  "reqList.head.situation": "Situação",
  "reqList.head.containers": "Cont./prog.",
  "reqList.head.deliveries": "Entregas",
  "reqList.head.next": "Próxima ação",
  "reqList.head.deadline": "Prazo",
  "reqList.head.owner": "Analista",
  "reqList.head.date": "Data",
  "reqList.head.number.hint":
    "Número da solicitação, o mesmo do rascunho ao envio. Abre a solicitação ou continua o rascunho.",
  "reqList.head.items.hint":
    "Quantidade de produtos da solicitação (produtos diferentes).",
  "reqList.head.value.hint":
    "Valor total previsto da venda ao cliente, em R$: a cotação do Sankhya com frete, gravada no envio da solicitação. É uma previsão, não o valor do pedido.",
  "reqList.head.pieces.hint":
    "Quantidade total em peças: todos os produtos e todas as entregas.",
  "reqList.head.master.hint":
    "Quantidade total de caixas master (cada entrega fecha as suas caixas).",
  "reqList.head.inner.hint": "Quantidade total de caixas inner.",
  "reqList.head.cbm.hint": "Cubagem total: caixas master × m³ de cada caixa.",
  "reqList.head.situation.hint":
    "Com quem está a vez agora. A situação gravada aparece ao passar o mouse no selo.",
  "reqList.head.containers.hint":
    "Containers por programação: quantos containers cada entrega enche, no maior container das Configurações.",
  "reqList.head.deliveries.hint":
    "Quantidade de entregas programadas: as programações de compra. Cada uma vira um pedido filho com embarque e entrega próprios; a data de cada programação é a da compra, não a da entrega.",
  "reqList.head.next.hint":
    "A ação pendente, o momento do passo em que o pedido está. Quem deve agir fica na coluna Com quem está; com ações paralelas, a lista aberta mostra cada uma com os produtos, quem age e o prazo.",
  // Uma informação por coluna (dono, 06/12/2026; docs/ORDER_LEVEL_LISTS.md, seção 12).
  "reqList.head.with": "Com quem está",
  "reqList.head.with.hint":
    "Quem deve agir na ação da Situação: a pessoa, a equipe (função) ou o parceiro, pela mesma regra das Pendências. Toque no responsável para ver os nomes.",
  "reqList.head.track": "Track ID",
  "reqList.head.track.hint":
    "Código do pedido de importação no Sankhya (TRACK_ID), quando a encomenda já virou pedido lá.",
  "reqList.head.deadline.hint":
    "Prazo de resposta da ação pendente: o mesmo da pendência (convite da Pre-order, negociação e amostragem com o fornecedor). Sem prazo próprio, vale o prazo de resposta da solicitação.",
  "reqList.head.owner.hint":
    "Analista vinculado à solicitação (escolhido pela divisão da família do produto). Não é, necessariamente, quem age na próxima ação.",
  "reqList.head.date.hint":
    "Data de criação da solicitação; no rascunho, o dia em que foi salvo pela primeira vez.",
  "reqList.head.hintLabel": "Sobre a coluna {title}",
  "reqList.resp.undefined": "Responsável não definido",
  "reqList.resp.people": "{n} pessoas",
  "reqList.resp.partners": "{n} parceiros",
  "reqList.resp.label": "Quem deve agir: {who}",
  "reqList.resp.title": "Quem pode agir",
  "reqList.resp.functions": "Equipe (funções): {list}",
  "reqList.resp.admins": "Administradores também podem agir: {list}",
  "reqList.resp.due": "prazo {date}",
  "reqList.resp.noLogin": "sem login",
  "reqList.resp.logins": "Login: {list}",
  "reqList.resp.missing.function":
    "Ninguém da equipe tem a função desta etapa. Pendência de cadastro: dar a função a alguém em Equipe → Funções e acessos. Até lá, os administradores podem agir.",
  "reqList.resp.missing.login":
    "Nenhum login do cliente pode confirmar. Pendência de cadastro: escolher o login com acesso na solicitação ou criar o acesso no cadastro do cliente. A pendência vai aos administradores.",
  "reqList.resp.missing.partner_login":
    "O parceiro não tem login ativo no portal. Pendência de cadastro: criar o acesso dele na Equipe Externa.",
  "reqList.resp.missing.flow":
    "Etapa ainda sem responsável definido no processo. Os administradores podem agir.",
  "reqList.actions.count": "{n} ações",
  "reqList.actions.products": "{n} produto(s)",
  "reqList.draft.next": "Concluir e enviar",
  "reqList.draft.open": "Rascunho {n}",
  "reqList.draft.view": "Abrir o rascunho",
  "reqList.number.open": "Solicitação {n}",
  "reqList.more": "mais",
  "reqList.less": "menos",
  "reqList.csv.responsible": "Responsável;Prazo da ação",
  "reqList.csv.login": "Login do responsável",
  "reqList.search": "Buscar por nº, produto, descrição ou cliente",
  "reqList.searchButton": "Buscar",
  "reqList.export": "Exportar (CSV)",
  "reqList.empty": "Nenhuma solicitação nesta busca ou filtro.",
  "reqList.csv.header":
    "Nº;Data;Produto;Cliente;Analista;Quantidade;Unidade;Situação;Prazo de resposta;Pedido;Próximo passo;Com quem;Etapa do pedido;Marco",
  // Colunas do fim (totais de Encomendas, 18/11/2026): os valores de cada produto.
  "reqList.csv.totals": "Peças (UN);Caixas master;Inner (CX);CBM (m³);MOQ (UN)",
  "reqList.csv.price": "Preço previsto (R$)",
  // Encomendas, composição do pedido (dono, 16/11/2026).

  "reqList.col.skus": "Produtos",
  "reqList.skus.hint": "Produtos diferentes (SKUs) no pedido",
  "reqList.containers.each": "{n} em cada",
  "reqList.open": "Abrir o pedido",
  "reqList.col.next": "Próximo passo",
  "reqList.next.new": "Analisar a solicitação",
  "reqList.next.rfq": "Abrir a Pre-order com fornecedores",
  "reqList.next.quotes": "Aguardando a resposta dos fornecedores",
  "reqList.next.choose": "Escolher o fornecedor e o preço",
  "reqList.next.approval": "Aprovação do preço",
  "reqList.next.approvalLevel": "Aprovação do preço: {level}",
  "reqList.next.down": "Receber o sinal do cliente",
  "reqList.next.order": "Pedido em {stage}",
  "reqList.next.closed": "Pedido encerrado",
  "reqList.next.none": "—",
  "reqList.late": "Etapa atrasada",
  // Totais de cada encomenda (dono, 18/11/2026; docs/ORDER_LEVEL_LISTS.md, seção 5).
  "reqList.col.price": "Preço total",
  "reqList.col.moq": "MOQ total (UN)",
  "reqList.col.pieces": "Peças total (UN)",
  "reqList.col.boxes": "Caixas master total",
  "reqList.col.inner": "Inner total (CX)",
  "reqList.col.cbm": "CBM total (m³)",
  "reqList.total.partial": "Total parcial",
  "reqList.total.missing": "Sem o dado: {list}",
  "reqList.total.more": "e mais {n}",
  "reqList.total.empty": "Sem o dado nos produtos desta encomenda",
  "reqList.total.price.hint":
    "Venda prevista ao cliente: a cotação V2 do Sankhya gravada no envio (preço com frete × peças), em R$",
  "reqList.total.price.none":
    "Sem previsão de venda gravada (encomenda sem as condições do pedido, enviada antes de 18/11/2026 ou sem resposta do Sankhya)",
  "reqList.total.moq.hint":
    "Soma do pedido mínimo de cada produto, em peças, uma vez por produto",
  "reqList.total.pieces.hint": "Peças pedidas em todas as programações",
  "reqList.total.boxes.hint":
    "Caixas master: peças ÷ peças por caixa, arredondado para cima em cada programação",
  "reqList.total.inner.hint":
    "Caixas inner: peças ÷ peças por inner, arredondado para cima em cada programação",
  "reqList.total.cbm.hint":
    "Caixas master × m³ da caixa de cada produto: {exact} m³",
};

export const en: Record<keyof typeof pt, string> = {
  "salesTs.situ.all": "Total",
  "salesTs.situ.quotation": "In quotation",
  "salesTs.situ.preorder": "In Pre-order",
  "salesTs.situ.ordered": "Order created",
  "salesTs.situ.late": "Late",
  "salesTs.situ.all.hint":
    "Orders confirmed by the customer, with the search and the whose-turn filter.",
  "salesTs.situ.quotation.hint":
    "In the purchase strategy or in quotation with the suppliers.",
  "salesTs.situ.preorder.hint":
    "Supplier chosen: negotiation, sampling or creating the order in the Pre-order.",
  "salesTs.situ.ordered.hint": "Already a purchase order, in progress.",
  "salesTs.situ.late.hint": "With the current step's deadline past due.",
  "reqList.situ.all": "Total",
  "reqList.situ.open": "Open",
  "reqList.situ.waiting": "Waiting for down payment",
  "reqList.situ.ordered": "Became orders",
  "reqList.situ.late": "Overdue",
  "reqList.situ.draft": "Drafts",
  "reqList.situ.all.hint":
    "Requests and your drafts, with the search and the turn filter.",
  "reqList.situ.open.hint":
    "Sent requests with a pending step, waiting for the customer, the supplier or Wellmix.",
  "reqList.situ.draft.hint": "Your drafts (only you see them).",
  "reqList.situ.late.hint":
    "Open requests whose current step is past its deadline.",
  "reqList.head.number": "Request",
  "reqList.head.customer": "Customer",
  "reqList.head.items": "Items",
  "reqList.head.value": "Value",
  "reqList.head.pieces": "Pieces",
  "reqList.head.master": "Master",
  "reqList.head.inner": "Inner",
  "reqList.head.cbm": "CBM (m³)",
  "reqList.head.situation": "Status",
  "reqList.head.containers": "Cont./round",
  "reqList.head.deliveries": "Deliveries",
  "reqList.head.next": "Next action",
  "reqList.head.deadline": "Due",
  "reqList.head.owner": "Analyst",
  "reqList.head.date": "Date",
  "reqList.head.number.hint":
    "Request number, the same from draft to sent. Opens the request or resumes the draft.",
  "reqList.head.items.hint":
    "Number of products in the request (different products).",
  "reqList.head.value.hint":
    "Expected total sale value to the customer, in BRL: the Sankhya quote with freight, saved when the request was sent. It is a forecast, not the order value.",
  "reqList.head.pieces.hint":
    "Total quantity in pieces: all products and all deliveries.",
  "reqList.head.master.hint":
    "Total master cartons (each delivery closes its own cartons).",
  "reqList.head.inner.hint": "Total inner cartons.",
  "reqList.head.cbm.hint": "Total volume: master cartons × m³ of each carton.",
  "reqList.head.situation.hint":
    "Whose turn it is now. The saved status shows when hovering the badge.",
  "reqList.head.containers.hint":
    "Containers per round: how many containers each delivery fills, in the largest container in Settings.",
  "reqList.head.deliveries.hint":
    "Number of scheduled deliveries: the purchase rounds. Each one becomes a child order with its own shipment and delivery; each round's date is the purchase date, not the delivery date.",
  "reqList.head.next.hint":
    "The pending action, the moment of the step the order is in. Who must act is in the With whom column; with parallel actions, the open list shows each one with the products, who acts and the deadline.",
  "reqList.head.with": "With whom",
  "reqList.head.with.hint":
    "Who must act on the Stage action: the person, the team (function) or the partner, by the same rule as Tasks. Tap the responsible to see the names.",
  "reqList.head.track": "Track ID",
  "reqList.head.track.hint":
    "Import order code in Sankhya (TRACK_ID), once the request has become an order there.",
  "reqList.head.deadline.hint":
    "Response deadline of the pending action: the same as the task (quote invitation, negotiation and sampling with the supplier). Without its own deadline, the request response deadline applies.",
  "reqList.head.owner.hint":
    "Analyst linked to the request (chosen by the product family's division). Not necessarily who acts on the next action.",
  "reqList.head.date.hint":
    "Request creation date; for a draft, the day it was first saved.",
  "reqList.head.hintLabel": "About the {title} column",
  "reqList.resp.undefined": "Responsible not defined",
  "reqList.resp.people": "{n} people",
  "reqList.resp.partners": "{n} partners",
  "reqList.resp.label": "Who must act: {who}",
  "reqList.resp.title": "Who can act",
  "reqList.resp.functions": "Team (functions): {list}",
  "reqList.resp.admins": "Administrators can also act: {list}",
  "reqList.resp.due": "due {date}",
  "reqList.resp.noLogin": "no login",
  "reqList.resp.logins": "Login: {list}",
  "reqList.resp.missing.function":
    "No one on the team has this step's function. Setup pending: give the function to someone in Team → Functions and access. Until then, administrators can act.",
  "reqList.resp.missing.login":
    "No customer login can confirm. Setup pending: choose the login with access on the request or create the access in the customer record. The task goes to the administrators.",
  "reqList.resp.missing.partner_login":
    "The partner has no active portal login. Setup pending: create their access in External Team.",
  "reqList.resp.missing.flow":
    "Step without a defined responsible in the process yet. Administrators can act.",
  "reqList.actions.count": "{n} actions",
  "reqList.actions.products": "{n} product(s)",
  "reqList.draft.next": "Complete and send",
  "reqList.draft.open": "Draft {n}",
  "reqList.draft.view": "Open the draft",
  "reqList.number.open": "Request {n}",
  "reqList.more": "more",
  "reqList.less": "less",
  "reqList.csv.responsible": "Responsible;Action due",
  "reqList.csv.login": "Responsible login",
  "reqList.search": "Search by no., product, description or customer",
  "reqList.searchButton": "Search",
  "reqList.export": "Export (CSV)",
  "reqList.empty": "No request in this search or filter.",
  "reqList.csv.header":
    "No.;Date;Product;Customer;Analyst;Quantity;Unit;Status;Response deadline;Order;Next step;With;Order stage;Milestone",
  "reqList.csv.totals":
    "Pieces (PCS);Master cartons;Inner (CTN);CBM (m³);MOQ (PCS)",
  "reqList.csv.price": "Expected price (BRL)",
  "reqList.col.skus": "Products",
  "reqList.skus.hint": "Distinct products (SKUs) in the order",
  "reqList.containers.each": "{n} each",
  "reqList.open": "Open the order",
  "reqList.col.next": "Next step",
  "reqList.next.new": "Review the request",
  "reqList.next.rfq": "Open the Pre-order with suppliers",
  "reqList.next.quotes": "Waiting for the suppliers' answers",
  "reqList.next.choose": "Choose the supplier and the price",
  "reqList.next.approval": "Price approval",
  "reqList.next.approvalLevel": "Price approval: {level}",
  "reqList.next.down": "Receive the customer down payment",
  "reqList.next.order": "Order in {stage}",
  "reqList.next.closed": "Order closed",
  "reqList.next.none": "—",
  "reqList.late": "Stage overdue",
  "reqList.col.price": "Total price",
  "reqList.col.moq": "Total MOQ (PCS)",
  "reqList.col.pieces": "Total pieces (PCS)",
  "reqList.col.boxes": "Total master cartons",
  "reqList.col.inner": "Total inner (CTN)",
  "reqList.col.cbm": "Total CBM (m³)",
  "reqList.total.partial": "Partial total",
  "reqList.total.missing": "Missing data: {list}",
  "reqList.total.more": "and {n} more",
  "reqList.total.empty": "No product in this order has the data",
  "reqList.total.price.hint":
    "Expected sale to the customer: the Sankhya V2 quote saved on sending (price with freight × pieces), in BRL",
  "reqList.total.price.none":
    "No expected sale saved (order without the order terms, sent before 11/18/2026 or no answer from Sankhya)",
  "reqList.total.moq.hint":
    "Sum of each product's minimum order, in pieces, once per product",
  "reqList.total.pieces.hint": "Pieces ordered across all deliveries",
  "reqList.total.boxes.hint":
    "Master cartons: pieces ÷ pieces per carton, rounded up in each delivery",
  "reqList.total.inner.hint":
    "Inner cartons: pieces ÷ pieces per inner, rounded up in each delivery",
  "reqList.total.cbm.hint":
    "Master cartons × each product's carton m³: {exact} m³",
};

export const zh: Record<keyof typeof pt, string> = {
  "salesTs.situ.all": "总计",
  "salesTs.situ.quotation": "报价中",
  "salesTs.situ.preorder": "Pre-order 中",
  "salesTs.situ.ordered": "已建订单",
  "salesTs.situ.late": "逾期",
  "salesTs.situ.all.hint": "客户已确认的订单，含搜索和当前负责方筛选。",
  "salesTs.situ.quotation.hint": "处于采购策略或与供应商报价中。",
  "salesTs.situ.preorder.hint":
    "已选供应商：在 Pre-order 中谈判、打样或创建订单。",
  "salesTs.situ.ordered.hint": "已成为采购订单，进行中。",
  "salesTs.situ.late.hint": "当前步骤已过期限。",
  "reqList.situ.all": "合计",
  "reqList.situ.open": "未完成",
  "reqList.situ.waiting": "待付定金",
  "reqList.situ.ordered": "已转订单",
  "reqList.situ.late": "已超期",
  "reqList.situ.draft": "草稿",
  "reqList.situ.all.hint": "需求单和您的草稿，按搜索和“由谁处理”筛选。",
  "reqList.situ.open.hint":
    "已发送且有待处理步骤的需求单（等待客户、供应商或 Wellmix）。",
  "reqList.situ.draft.hint": "您的草稿（仅您可见）。",
  "reqList.situ.late.hint": "当前步骤已过期的未完成需求单。",
  "reqList.head.number": "需求单",
  "reqList.head.customer": "客户",
  "reqList.head.items": "品项",
  "reqList.head.value": "金额",
  "reqList.head.pieces": "件数",
  "reqList.head.master": "外箱",
  "reqList.head.inner": "内盒",
  "reqList.head.cbm": "CBM (m³)",
  "reqList.head.situation": "状态",
  "reqList.head.containers": "柜/批",
  "reqList.head.deliveries": "交付",
  "reqList.head.next": "下一步",
  "reqList.head.deadline": "期限",
  "reqList.head.owner": "分析员",
  "reqList.head.date": "日期",
  "reqList.head.number.hint":
    "需求单编号，草稿到发送保持不变。打开需求单或继续草稿。",
  "reqList.head.items.hint": "需求单中的产品数量（不同产品）。",
  "reqList.head.value.hint":
    "预计对客户的销售总额（雷亚尔）：发送需求单时保存的 Sankhya 含运费报价。这是预测，不是订单金额。",
  "reqList.head.pieces.hint": "总件数：所有产品和所有交付。",
  "reqList.head.master.hint": "外箱总数（每次交付各自装箱）。",
  "reqList.head.inner.hint": "内盒总数。",
  "reqList.head.cbm.hint": "总体积：外箱数 × 每箱立方米。",
  "reqList.head.situation.hint":
    "当前由谁处理。鼠标悬停在标签上可看到保存的状态。",
  "reqList.head.containers.hint":
    "每批货柜数：每次交付装满多少个货柜（按设置中最大的货柜）。",
  "reqList.head.deliveries.hint":
    "计划交付次数：采购批次。每批成为一个子订单，各自装运和交付；每批的日期是采购日期，不是交付日期。",
  "reqList.head.next.hint":
    "待处理的操作，即订单所处步骤的当前环节。应处理的人见“由谁处理”一列；有并行操作时，展开的列表显示每项操作的产品、处理人和期限。",
  "reqList.head.with": "由谁处理",
  "reqList.head.with.hint":
    "处理状态栏中操作的人：个人、团队（职能）或合作方，规则与待办相同。点击负责人查看姓名。",
  "reqList.head.track": "Track ID",
  "reqList.head.track.hint":
    "Sankhya 中进口订单的代码（TRACK_ID），需求单在那里已成为订单时显示。",
  "reqList.head.deadline.hint":
    "待处理操作的回复期限：与待办相同（Pre-order 邀请、与供应商的谈判和打样）。没有自己的期限时，按需求单的回复期限。",
  "reqList.head.owner.hint":
    "与需求单关联的分析员（按品类部门分配）。不一定是处理下一步的人。",
  "reqList.head.date.hint": "需求单创建日期；草稿为首次保存的日期。",
  "reqList.head.hintLabel": "关于 {title} 列",
  "reqList.resp.undefined": "未指定负责人",
  "reqList.resp.people": "{n} 人",
  "reqList.resp.partners": "{n} 个合作方",
  "reqList.resp.label": "应处理：{who}",
  "reqList.resp.title": "可处理的人",
  "reqList.resp.functions": "团队（职能）：{list}",
  "reqList.resp.admins": "管理员也可处理：{list}",
  "reqList.resp.due": "期限 {date}",
  "reqList.resp.noLogin": "无登录",
  "reqList.resp.logins": "登录：{list}",
  "reqList.resp.missing.function":
    "团队中没有人拥有此步骤的职能。待完成设置：在 团队 → 职能和权限 中分配职能。在此之前，管理员可以处理。",
  "reqList.resp.missing.login":
    "没有可确认的客户登录。待完成设置：在需求单中选择有权限的登录，或在客户档案中创建访问。该待办发给管理员。",
  "reqList.resp.missing.partner_login":
    "该合作方在门户中没有有效登录。待完成设置：在外部团队中为其创建访问。",
  "reqList.resp.missing.flow": "流程中此步骤尚未指定负责人。管理员可以处理。",
  "reqList.actions.count": "{n} 项操作",
  "reqList.actions.products": "{n} 个产品",
  "reqList.draft.next": "完成并发送",
  "reqList.draft.open": "草稿 {n}",
  "reqList.draft.view": "打开草稿",
  "reqList.number.open": "需求单 {n}",
  "reqList.more": "更多",
  "reqList.less": "收起",
  "reqList.csv.responsible": "负责人;操作期限",
  "reqList.csv.login": "负责人登录",
  "reqList.search": "按编号、产品、描述或客户搜索",
  "reqList.searchButton": "搜索",
  "reqList.export": "导出 (CSV)",
  "reqList.empty": "该搜索或筛选下没有 Pre-order。",
  "reqList.csv.header":
    "编号;日期;产品;客户;分析师;数量;单位;状态;回复期限;订单;下一步;负责方;订单阶段;里程碑",
  "reqList.csv.totals": "件数（件）;外箱;内盒（箱）;体积（m³）;起订量（件）",
  "reqList.csv.price": "预计价格（雷亚尔）",
  "reqList.col.skus": "产品",
  "reqList.skus.hint": "订单中不同的产品（SKU）",
  "reqList.containers.each": "每批 {n}",
  "reqList.open": "打开订单",
  "reqList.col.next": "下一步",
  "reqList.next.new": "审核需求",
  "reqList.next.rfq": "向供应商发起 Pre-order",
  "reqList.next.quotes": "等待供应商答复",
  "reqList.next.choose": "选择供应商和价格",
  "reqList.next.approval": "价格审批",
  "reqList.next.approvalLevel": "价格审批：{level}",
  "reqList.next.down": "收取客户定金",
  "reqList.next.order": "订单处于 {stage}",
  "reqList.next.closed": "订单已结束",
  "reqList.next.none": "—",
  "reqList.late": "阶段已逾期",
  "reqList.col.price": "总价",
  "reqList.col.moq": "总起订量（件）",
  "reqList.col.pieces": "总件数（件）",
  "reqList.col.boxes": "外箱总数",
  "reqList.col.inner": "内盒总数（箱）",
  "reqList.col.cbm": "总体积（m³）",
  "reqList.total.partial": "部分合计",
  "reqList.total.missing": "缺少数据：{list}",
  "reqList.total.more": "另外 {n} 个",
  "reqList.total.empty": "此订单的产品都没有该数据",
  "reqList.total.price.hint":
    "预计对客户的销售额：提交时保存的 Sankhya V2 报价（含运费单价 × 件数），单位雷亚尔",
  "reqList.total.price.none":
    "没有保存预计销售额（订单没有订单条件、在 2026/11/18 之前提交或 Sankhya 未响应）",
  "reqList.total.moq.hint": "每个产品的最小起订量之和（件），每个产品只算一次",
  "reqList.total.pieces.hint": "所有批次订购的件数",
  "reqList.total.boxes.hint": "外箱：件数 ÷ 每箱件数，每批向上取整",
  "reqList.total.inner.hint": "内盒：件数 ÷ 每内盒件数，每批向上取整",
  "reqList.total.cbm.hint": "外箱数 × 每个产品的外箱体积：{exact} m³",
};
