/**
 * Dicionário do módulo "request-batch" (vários produtos numa solicitação só;
 * cada produto vira uma solicitação do mesmo lote): mesmas chaves em pt, en e zh.
 */
export const pt = {
  "reqBatch.inOrder": "Produtos no pedido",
  "reqBatch.inOrderHint":
    "Os produtos já preenchidos ficam recolhidos aqui. Abra um para revisar ou completar.",
  "reqBatch.expand": "Abrir",
  "reqBatch.collapse": "Recolher",
  "reqBatch.colProduct": "Produto",
  "reqBatch.colVariant": "Variação",
  "reqBatch.colQuantity": "Quantidade",
  "reqBatch.colStatus": "Preenchimento",
  "reqBatch.complete": "Completo",
  "reqBatch.incomplete": "Incompleto",
  "reqBatch.incompleteHint":
    "Faltam dados neste produto: abra para completar antes de enviar.",
  "reqBatch.outside": "Fora do catálogo",
  "reqBatch.noProduct": "Produto não escolhido",
  "reqBatch.products": "Produtos",
  "reqBatch.productN": "Produto {n}",
  "reqBatch.add": "Adicionar outro produto",
  "reqBatch.remove": "Remover",
  "reqBatch.hint":
    "Pode pedir vários produtos de uma vez. Cada produto vira uma solicitação própria (fornecedor, preço e ficha podem ser diferentes), e todas nascem juntas, num lote.",
  "reqBatch.created": "{n} solicitações criadas num lote.",
  "reqBatch.createdOne": "Solicitação enviada.",
  "reqBatch.badge": "Lote · {n} produtos",
  "reqBatch.filter": "Mostrando só o lote ({n} produtos).",
  "reqBatch.all": "Ver todas",
  "reqBatch.siblings": "Faz parte de um lote com {n} produtos. Os outros:",
  "reqBatch.title": "Solicitação com {n} produtos",
  "reqBatch.count": "{n} produtos",
  "reqBatch.pageHint":
    "Os produtos foram pedidos juntos. Cada um segue com a própria Pre-order, fornecedor e pedido: abra um produto para ver os detalhes.",
  "reqBatch.viewBatch": "Ver o lote completo",
  "reqBatch.selectBatch": "Selecionar os produtos do lote",
  "reqBatch.deleteAll": "Excluir o lote",
  "reqBatch.deleteAllConfirm":
    "Excluir os produtos deste lote que ainda não viraram pedido? Os que já viraram pedido continuam.",
  "reqBatch.col.photo": "Foto",
  "reqBatch.col.perBox": "Peças por caixa",
  "reqBatch.col.boxes": "Caixas",
  "reqBatch.col.rounds": "Programações",
  "reqBatch.summary":
    "{products} produto(s) · {rounds} programação(ões) · containers por programação: {containers}",
  "reqBatch.openProduct": "Abrir o produto neste pedido",
  "reqBatch.chatProduct": "Conversar sobre este produto neste pedido",
  "reqBatch.backToOrder": "← Voltar ao pedido",
  "reqBatch.order": "Pedido #{n}",
  "requests.numberShort": "Nº",
  "requests.numbered": "Solicitação nº {n}",
  "reqBatch.titleNumbered": "Solicitação nº {number} · {n} produtos",
  "reqBatch.quotes": "Pre-orders",
  "reqBatch.quotesCount": "{answered} de {invited} responderam",
  "reqBatch.rfqTitle": "Abrir RFQ do lote",
  "reqBatch.rfqWholeBatch": "Abrir a RFQ do lote inteiro ({n} produtos) →",
  "reqBatch.rfqHint":
    "A RFQ sai de uma vez para os {n} produtos do lote ainda em cotação. Cada fornecedor recebe um aviso só, com todos os produtos, e responde produto a produto.",
  "reqBatch.rfqSubmit": "Abrir RFQ para {n} produtos",
  "reqBatch.rfqDone": "RFQ aberta para {n} produtos do lote.",
  "reqBatch.rfqHintOne":
    "A RFQ sai para o único produto do lote ainda em cotação. Cada fornecedor recebe um aviso.",
  "reqBatch.rfqSubmitOne": "Abrir RFQ para 1 produto",
  "reqBatch.rfqDoneOne": "RFQ aberta para 1 produto do lote.",
  "reqBatch.rfqNoSuppliers":
    "Nenhum fornecedor ativo cadastrado. Cadastre ou ative um fornecedor para abrir a RFQ.",
  "reqBatch.rfqNoSuppliersLink": "Ver fornecedores →",
  "reqBatch.rfqSupplies": "fornece {n} dos produtos",
  "reqBatch.rfqInvited": "já convidado em todos",
  "reqBatch.rfqPartial": "convidado em {n}",
  "reqBatch.error.no_suppliers": "Escolha pelo menos um fornecedor.",
  "reqBatch.error.invalid_supplier":
    "Um dos fornecedores escolhidos não está cadastrado como fornecedor.",
  "reqBatch.error.invalid_status":
    "Nenhum produto deste lote está mais em Pre-order.",
  "reqBatch.error.no_products": "Informe ao menos um produto.",
  "reqBatch.error.invalid_input":
    "Confira os produtos: nome, descrição e quantidade são obrigatórios.",
  "reqBatch.error.too_many_products":
    "São no máximo 30 produtos por solicitação. Envie o restante em outra.",
  "reqBatch.error.schema_outdated":
    "O banco ainda não tem a coluna do lote. Publique o esquema Appwrite (GitHub → Publicar esquema Appwrite) e envie de novo, ou envie um produto por vez.",
  "reqBatch.error.mime":
    "Um dos anexos tem um tipo de arquivo não aceito. Use JPG, PNG, WebP, HEIC ou PDF.",
  "reqBatch.error.too_large": "Um dos anexos é grande demais (máx. 50 MB).",
  "reqBatch.error.empty": "Um dos anexos está vazio.",
  "reqBatch.error.after_create":
    "As solicitações foram criadas, mas uma etapa seguinte falhou (anexo, foto da busca ou programação). Abra a solicitação e confira os anexos.",
  "reqBatch.error.below_moq":
    "Quantidade abaixo do pedido mínimo do produto. Use pelo menos o mínimo cadastrado (a tela mostra o valor).",
  "reqBatch.error.variant_required": "Escolha a variação do produto.",
  "reqBatch.error.variant_invalid":
    "A variação escolhida não é deste produto ou está desativada.",
  "reqBatch.error.product_unavailable":
    "Um dos produtos escolhidos não está disponível no catálogo. Escolha outro produto ou peça como produto fora do catálogo.",
  // Totais da encomenda (dono, 18/11/2026): a mesma conta da lista.
  "reqBatch.col.pieces": "Peças (UN)",
  "reqBatch.col.inner": "Inner (CX)",
  "reqBatch.col.cbm": "CBM (m³)",
  "reqBatch.col.moq": "MOQ (UN)",
  "reqBatch.col.price": "Preço previsto",
  "reqBatch.totals": "Totais da encomenda",
  "reqBatch.price.hint":
    "{price} por peça × {pieces} peças: a cotação V2 do Sankhya gravada no envio ({date})",
  "reqBatch.boxes.rounds": "Por programação: {list}",
  "reqBatch.cbm.otherBox":
    "O CBM cadastrado é de uma caixa de {qty} peças, e a conta usa caixas de {perBox}: fica de fora",
  // Detalhes do rascunho (dono, 19/11/2026; docs/ORDER_LEVEL_LISTS.md, seção 7).
  "reqDraft.title": "Rascunho · {n} produtos",
  "reqDraft.resume": "Continuar edição",
  "reqDraft.notice":
    "Rascunho salvo por você; só você vê. Nada foi enviado: o cliente, o fornecedor e a equipe só recebem quando você enviar pelo formulário.",
  // Rascunho de outro login visto pelo administrador (dono, 19/11/2026; seção 9),
  // que também conclui e envia (dono, 21/11/2026).
  "reqDraft.noticeOther":
    "Rascunho salvo por {name}. Como administrador, você também pode concluir e enviar pelo formulário (Continuar edição); o rascunho continua de {name}. Nada foi enviado: o cliente, o fornecedor e a equipe só recebem quando a solicitação for enviada.",
  "reqDraft.pageHint":
    "Os produtos salvos neste rascunho, com a mesma conta de embalagem e cubagem da solicitação enviada. O que ainda falta aparece como —, e o total com produto sem o dado é parcial.",
  "reqDraft.openProduct": "Ver o produto neste rascunho",
  "reqDraft.noProducts": "Nenhum produto salvo neste rascunho ainda.",
  "reqDraft.noDeadline":
    "Rascunho não tem prazo: o prazo começa quando a solicitação é enviada.",
  "reqDraft.noOrder": "Rascunho não tem pedido.",
  "reqDraft.priceHint":
    "A previsão de venda é gravada no envio; o rascunho ainda não tem.",
  "reqDraft.item.title": "Produto {n} do rascunho",
  "reqDraft.item.all": "Ver todos os {n} produtos do rascunho",
  "reqDraft.item.outside": "Fora do catálogo",
  "reqDraft.item.openCatalog": "Abrir a ficha do produto no cadastro",
  "reqDraft.field.description": "Descrição",
  "reqDraft.field.specification": "Especificação",
  "reqDraft.field.quantity": "Quantidade digitada",
  "reqDraft.field.pieces": "Total de peças",
  "reqDraft.field.perBox": "Peças por caixa master",
  "reqDraft.field.boxes": "Caixas master",
  "reqDraft.field.inner": "Peças por inner",
  "reqDraft.field.innerBoxes": "Caixas inner",
  "reqDraft.field.boxDims": "Medidas da caixa master",
  "reqDraft.field.cbmPerBox": "CBM por caixa (m³)",
  "reqDraft.field.cbm": "CBM total (m³)",
  "reqDraft.field.moq": "Pedido mínimo (UN)",
  "reqDraft.scheduleBlank": "Sem quantidade digitada nesta entrega",
  "reqDraft.src.negotiation": "Negociação do produto",
  "reqDraft.src.book": "Book do produto",
};

export const en: Record<keyof typeof pt, string> = {
  "reqBatch.inOrder": "Products in the order",
  "reqBatch.inOrderHint":
    "Products already filled in are collapsed here. Open one to review or complete it.",
  "reqBatch.expand": "Open",
  "reqBatch.collapse": "Collapse",
  "reqBatch.colProduct": "Product",
  "reqBatch.colVariant": "Variant",
  "reqBatch.colQuantity": "Quantity",
  "reqBatch.colStatus": "Completion",
  "reqBatch.complete": "Complete",
  "reqBatch.incomplete": "Incomplete",
  "reqBatch.incompleteHint":
    "This product is missing data: open it and complete before sending.",
  "reqBatch.outside": "Not in catalog",
  "reqBatch.noProduct": "No product chosen",
  "reqBatch.products": "Products",
  "reqBatch.productN": "Product {n}",
  "reqBatch.add": "Add another product",
  "reqBatch.remove": "Remove",
  "reqBatch.hint":
    "You can request several products at once. Each product becomes its own request (supplier, price and sheet may differ), and they are created together as a batch.",
  "reqBatch.created": "{n} requests created as a batch.",
  "reqBatch.createdOne": "Request sent.",
  "reqBatch.badge": "Batch · {n} products",
  "reqBatch.filter": "Showing only this batch ({n} products).",
  "reqBatch.all": "Show all",
  "reqBatch.siblings": "Part of a batch with {n} products. The others:",
  "reqBatch.title": "Request with {n} products",
  "reqBatch.count": "{n} products",
  "reqBatch.pageHint":
    "These products were requested together. Each one has its own Pre-order, supplier and order: open a product to see the details.",
  "reqBatch.viewBatch": "See the whole batch",
  "reqBatch.selectBatch": "Select the batch products",
  "reqBatch.deleteAll": "Delete the batch",
  "reqBatch.deleteAllConfirm":
    "Delete the products of this batch that have not become orders yet? Those already ordered stay.",
  "reqBatch.col.photo": "Photo",
  "reqBatch.col.perBox": "Pieces per carton",
  "reqBatch.col.boxes": "Cartons",
  "reqBatch.col.rounds": "Deliveries",
  "reqBatch.summary":
    "{products} product(s) · {rounds} delivery(ies) · containers per delivery: {containers}",
  "reqBatch.openProduct": "Open the product in this order",
  "reqBatch.chatProduct": "Talk about this product in this order",
  "reqBatch.backToOrder": "← Back to the order",
  "reqBatch.order": "Order #{n}",
  "requests.numberShort": "No.",
  "requests.numbered": "Request no. {n}",
  "reqBatch.titleNumbered": "Request no. {number} · {n} products",
  "reqBatch.quotes": "Quotes",
  "reqBatch.quotesCount": "{answered} of {invited} answered",
  "reqBatch.rfqTitle": "Open RFQ for the batch",
  "reqBatch.rfqWholeBatch": "Open the RFQ for the whole batch ({n} products) →",
  "reqBatch.rfqHint":
    "The RFQ goes out at once for the {n} batch products still being quoted. Each supplier gets a single notice with all products and answers product by product.",
  "reqBatch.rfqSubmit": "Open RFQ for {n} products",
  "reqBatch.rfqDone": "RFQ opened for {n} products of the batch.",
  "reqBatch.rfqHintOne":
    "The RFQ goes out for the only batch product still being quoted. Each supplier gets a notice.",
  "reqBatch.rfqSubmitOne": "Open RFQ for 1 product",
  "reqBatch.rfqDoneOne": "RFQ opened for 1 product of the batch.",
  "reqBatch.rfqNoSuppliers":
    "No active supplier registered. Register or activate a supplier to open the RFQ.",
  "reqBatch.rfqNoSuppliersLink": "See suppliers →",
  "reqBatch.rfqSupplies": "supplies {n} of the products",
  "reqBatch.rfqInvited": "already invited for all",
  "reqBatch.rfqPartial": "invited for {n}",
  "reqBatch.error.no_suppliers": "Choose at least one supplier.",
  "reqBatch.error.invalid_supplier":
    "One of the chosen suppliers is not registered as a supplier.",
  "reqBatch.error.invalid_status":
    "No product of this batch is still being quoted.",
  "reqBatch.error.no_products": "Enter at least one product.",
  "reqBatch.error.invalid_input":
    "Check the products: name, description and quantity are required.",
  "reqBatch.error.too_many_products":
    "At most 30 products per request. Send the rest in another one.",
  "reqBatch.error.schema_outdated":
    "The database does not have the batch column yet. Publish the Appwrite schema (GitHub → Publicar esquema Appwrite) and send again, or send one product at a time.",
  "reqBatch.error.mime":
    "One of the attachments has a file type that is not accepted. Use JPG, PNG, WebP, HEIC or PDF.",
  "reqBatch.error.too_large":
    "One of the attachments is too large (max 50 MB).",
  "reqBatch.error.empty": "One of the attachments is empty.",
  "reqBatch.error.after_create":
    "The requests were created, but a later step failed (attachment, lookup photo or schedule). Open the request and check the attachments.",
  "reqBatch.error.below_moq":
    "Quantity below the product's minimum order. Use at least the registered minimum (shown on the form).",
  "reqBatch.error.variant_required": "Choose the product variation.",
  "reqBatch.error.variant_invalid":
    "The chosen variation does not belong to this product or is deactivated.",
  "reqBatch.error.product_unavailable":
    "One of the chosen products is not available in the catalog. Choose another product or request it as a product outside the catalog.",
  "reqBatch.col.pieces": "Pieces (PCS)",
  "reqBatch.col.inner": "Inner (CTN)",
  "reqBatch.col.cbm": "CBM (m³)",
  "reqBatch.col.moq": "MOQ (PCS)",
  "reqBatch.col.price": "Expected price",
  "reqBatch.totals": "Order totals",
  "reqBatch.price.hint":
    "{price} per piece × {pieces} pieces: the Sankhya V2 quote saved on sending ({date})",
  "reqBatch.boxes.rounds": "Per delivery: {list}",
  "reqBatch.cbm.otherBox":
    "The recorded CBM is for a carton of {qty} pieces, but the count uses cartons of {perBox}: left out",
  // Draft details (owner, 19/11/2026; docs/ORDER_LEVEL_LISTS.md, section 7).
  "reqDraft.title": "Draft · {n} products",
  "reqDraft.resume": "Continue editing",
  "reqDraft.notice":
    "Draft saved by you; only you can see it. Nothing was sent: the customer, the supplier and the team only receive it when you send it from the form.",
  // Another login's draft seen by an administrator (owner, 19/11/2026; section 9),
  // who can also complete and send it (owner, 21/11/2026).
  "reqDraft.noticeOther":
    "Draft saved by {name}. As an administrator, you can also complete and send it from the form (Continue editing); the draft stays with {name}. Nothing was sent: the customer, the supplier and the team only receive it when the request is sent.",
  "reqDraft.pageHint":
    "The products saved in this draft, with the same packing and cubage calculation as a sent request. Anything still missing shows as —, and a total with a product missing the data is partial.",
  "reqDraft.openProduct": "View the product in this draft",
  "reqDraft.noProducts": "No products saved in this draft yet.",
  "reqDraft.noDeadline":
    "A draft has no deadline: the deadline starts when the request is sent.",
  "reqDraft.noOrder": "A draft has no order.",
  "reqDraft.priceHint":
    "The sales forecast is saved when the request is sent; the draft has none yet.",
  "reqDraft.item.title": "Product {n} of the draft",
  "reqDraft.item.all": "View all {n} products of the draft",
  "reqDraft.item.outside": "Not in the catalog",
  "reqDraft.item.openCatalog": "Open the product record",
  "reqDraft.field.description": "Description",
  "reqDraft.field.specification": "Specification",
  "reqDraft.field.quantity": "Quantity typed",
  "reqDraft.field.pieces": "Total pieces",
  "reqDraft.field.perBox": "Pieces per master carton",
  "reqDraft.field.boxes": "Master cartons",
  "reqDraft.field.inner": "Pieces per inner",
  "reqDraft.field.innerBoxes": "Inner cartons",
  "reqDraft.field.boxDims": "Master carton size",
  "reqDraft.field.cbmPerBox": "CBM per carton (m³)",
  "reqDraft.field.cbm": "Total CBM (m³)",
  "reqDraft.field.moq": "Minimum order (PCS)",
  "reqDraft.scheduleBlank": "No quantity typed for this delivery",
  "reqDraft.src.negotiation": "Product negotiation",
  "reqDraft.src.book": "Product Book",
};

export const zh: Record<keyof typeof pt, string> = {
  "reqBatch.inOrder": "订单中的产品",
  "reqBatch.inOrderHint": "已填写的产品在此收起。展开即可检查或补充。",
  "reqBatch.expand": "展开",
  "reqBatch.collapse": "收起",
  "reqBatch.colProduct": "产品",
  "reqBatch.colVariant": "规格",
  "reqBatch.colQuantity": "数量",
  "reqBatch.colStatus": "填写情况",
  "reqBatch.complete": "完整",
  "reqBatch.incomplete": "不完整",
  "reqBatch.incompleteHint": "此产品缺少数据：请展开并在发送前补全。",
  "reqBatch.outside": "非目录产品",
  "reqBatch.noProduct": "未选择产品",
  "reqBatch.products": "产品",
  "reqBatch.productN": "产品 {n}",
  "reqBatch.add": "添加另一个产品",
  "reqBatch.remove": "移除",
  "reqBatch.hint":
    "可以一次申请多个产品。每个产品会成为独立的需求（供应商、价格和采购单可以不同），并作为同一批次一起创建。",
  "reqBatch.created": "已创建 {n} 个需求（同一批次）。",
  "reqBatch.createdOne": "需求已发送。",
  "reqBatch.badge": "批次 · {n} 个产品",
  "reqBatch.filter": "仅显示该批次（{n} 个产品）。",
  "reqBatch.all": "查看全部",
  "reqBatch.siblings": "属于一个包含 {n} 个产品的批次。其他产品：",
  "reqBatch.title": "包含 {n} 个产品的需求",
  "reqBatch.count": "{n} 个产品",
  "reqBatch.pageHint":
    "这些产品是一起提交的。每个产品都有自己的报价、供应商和订单：打开产品查看详情。",
  "reqBatch.viewBatch": "查看整个批次",
  "reqBatch.selectBatch": "选择批次中的产品",
  "reqBatch.deleteAll": "删除整个批次",
  "reqBatch.deleteAllConfirm":
    "删除此批次中尚未生成订单的产品？已生成订单的产品保留。",
  "reqBatch.col.photo": "照片",
  "reqBatch.col.perBox": "每箱件数",
  "reqBatch.col.boxes": "箱数",
  "reqBatch.col.rounds": "交货批次",
  "reqBatch.summary":
    "{products} 个产品 · {rounds} 个批次 · 每批集装箱：{containers}",
  "reqBatch.openProduct": "打开此订单中的产品",
  "reqBatch.chatProduct": "讨论此订单中的这个产品",
  "reqBatch.backToOrder": "← 返回订单",
  "reqBatch.order": "订单 #{n}",
  "requests.numberShort": "编号",
  "requests.numbered": "需求编号 {n}",
  "reqBatch.titleNumbered": "需求编号 {number} · {n} 个产品",
  "reqBatch.quotes": "报价",
  "reqBatch.quotesCount": "{invited} 个中 {answered} 个已回复",
  "reqBatch.rfqTitle": "为整个批次发起 Pre-order",
  "reqBatch.rfqWholeBatch": "为整个批次（{n} 个产品）发起 Pre-order →",
  "reqBatch.rfqHint":
    "一次性向批次中仍在报价阶段的 {n} 个产品发起 Pre-order。每个供应商只收到一条包含所有产品的通知，并逐个产品报价。",
  "reqBatch.rfqSubmit": "为 {n} 个产品发起 Pre-order",
  "reqBatch.rfqDone": "已为批次中的 {n} 个产品发起 Pre-order。",
  "reqBatch.rfqHintOne":
    "Pre-order 发给批次中唯一仍在报价阶段的产品。每个供应商都会收到通知。",
  "reqBatch.rfqSubmitOne": "为 1 个产品发起 Pre-order",
  "reqBatch.rfqDoneOne": "已为批次中的 1 个产品发起 Pre-order。",
  "reqBatch.rfqNoSuppliers":
    "没有已启用的供应商。请先登记或启用供应商再发起 Pre-order。",
  "reqBatch.rfqNoSuppliersLink": "查看供应商 →",
  "reqBatch.rfqSupplies": "供应其中 {n} 个产品",
  "reqBatch.rfqInvited": "已邀请全部产品",
  "reqBatch.rfqPartial": "已邀请 {n} 个",
  "reqBatch.error.no_suppliers": "请至少选择一个供应商。",
  "reqBatch.error.invalid_supplier": "所选供应商中有未登记为供应商的。",
  "reqBatch.error.invalid_status": "此批次中已没有处于报价阶段的产品。",
  "reqBatch.error.no_products": "请至少填写一个产品。",
  "reqBatch.error.invalid_input": "请检查产品：名称、描述和数量为必填项。",
  "reqBatch.error.too_many_products":
    "每次需求最多 30 个产品，其余请另行提交。",
  "reqBatch.error.schema_outdated":
    "数据库尚无批次字段。请先发布 Appwrite 架构（GitHub → Publicar esquema Appwrite）后重新提交，或每次只提交一个产品。",
  "reqBatch.error.mime":
    "有附件的文件类型不被接受。请使用 JPG、PNG、WebP、HEIC 或 PDF。",
  "reqBatch.error.too_large": "有附件过大（最大 50 MB）。",
  "reqBatch.error.empty": "有附件为空。",
  "reqBatch.error.after_create":
    "需求已创建，但后续步骤失败（附件、搜索图片或采购计划）。请打开需求并检查附件。",
  "reqBatch.error.below_moq":
    "数量低于该产品的起订量。请至少填写档案中的起订量（表单中有显示）。",
  "reqBatch.error.variant_required": "请选择产品款式。",
  "reqBatch.error.variant_invalid": "所选款式不属于该产品或已停用。",
  "reqBatch.error.product_unavailable":
    "所选产品中有一个不在目录中。请选择其他产品，或按目录外产品提交申请。",
  "reqBatch.col.pieces": "件数（件）",
  "reqBatch.col.inner": "内盒（箱）",
  "reqBatch.col.cbm": "体积（m³）",
  "reqBatch.col.moq": "起订量（件）",
  "reqBatch.col.price": "预计价格",
  "reqBatch.totals": "订单合计",
  "reqBatch.price.hint":
    "每件 {price} × {pieces} 件：提交时保存的 Sankhya V2 报价（{date}）",
  "reqBatch.boxes.rounds": "每批：{list}",
  "reqBatch.cbm.otherBox":
    "已登记的体积是每箱 {qty} 件的外箱，而计算用每箱 {perBox} 件：不计入",
  // 草稿详情（所有者，2026/11/19；docs/ORDER_LEVEL_LISTS.md 第 7 节）。
  "reqDraft.title": "草稿 · {n} 个产品",
  "reqDraft.resume": "继续编辑",
  "reqDraft.notice":
    "草稿由您保存，只有您能看到。尚未发送：只有在您从表单发送后，客户、供应商和团队才会收到。",
  // 管理员查看其他账号的草稿（所有者，2026/11/19；第 9 节），也可以完成并发送（所有者，2026/11/21）。
  "reqDraft.noticeOther":
    "草稿由 {name} 保存。作为管理员，您也可以通过表单（继续编辑）完成并发送；草稿仍归 {name}。尚未发送：只有在需求单发送后，客户、供应商和团队才会收到。",
  "reqDraft.pageHint":
    "此草稿中保存的产品，包装和体积的计算与已发送的需求单相同。尚缺的信息显示为 —，含缺少数据产品的合计为部分合计。",
  "reqDraft.openProduct": "查看此草稿中的产品",
  "reqDraft.noProducts": "此草稿尚未保存任何产品。",
  "reqDraft.noDeadline": "草稿没有期限：期限从需求单发送时开始。",
  "reqDraft.noOrder": "草稿没有订单。",
  "reqDraft.priceHint": "销售预测在发送时保存；草稿尚无预测。",
  "reqDraft.item.title": "草稿中的第 {n} 个产品",
  "reqDraft.item.all": "查看草稿中的全部 {n} 个产品",
  "reqDraft.item.outside": "目录外产品",
  "reqDraft.item.openCatalog": "打开产品档案",
  "reqDraft.field.description": "描述",
  "reqDraft.field.specification": "规格",
  "reqDraft.field.quantity": "输入的数量",
  "reqDraft.field.pieces": "总件数",
  "reqDraft.field.perBox": "每外箱件数",
  "reqDraft.field.boxes": "外箱数",
  "reqDraft.field.inner": "每内盒件数",
  "reqDraft.field.innerBoxes": "内盒数",
  "reqDraft.field.boxDims": "外箱尺寸",
  "reqDraft.field.cbmPerBox": "每箱体积（m³）",
  "reqDraft.field.cbm": "总体积（m³）",
  "reqDraft.field.moq": "最小起订量（件）",
  "reqDraft.scheduleBlank": "此批次未输入数量",
  "reqDraft.src.negotiation": "产品议价",
  "reqDraft.src.book": "产品 Book",
};
