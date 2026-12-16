/**
 * Dicionário do módulo "consulta-terms": mudar a programação de entrega e o
 * preço do item da Consulta até o pedido, e refazer a Seleção de um item que
 * já está numa Consulta (dono, 08/12/2026; docs/SUPPLIER_REQUESTS.md, "Mudar
 * programação e preço na Consulta"). Mesmas chaves em pt, en e zh.
 */
export const pt = {
  "consultaTerms.title": "Mudar preço",
  "consultaTerms.hint":
    "Até o produto entrar no pedido da Pre-order, a Wellmix pode mudar o preço por peça. A programação e a quantidade de cada cor mudam na Seleção (Rever a escolha) ou no botão Containers e programações da Pre-order.",
  "consultaTerms.hintPacks":
    "Até o produto entrar no pedido da Pre-order, a Wellmix pode mudar o preço por embalagem. A programação e a quantidade de cada cor mudam na Seleção (Rever a escolha) ou no botão Containers e programações da Pre-order.",
  "consultaTerms.again":
    "O fornecedor já respondeu. Ao gravar, a resposta dele fica no Histórico e o item volta para ele responder de novo (também o aprovado).",
  "consultaTerms.price": "Preço por peça",
  "consultaTerms.pricePack": "Preço por embalagem",
  "consultaTerms.priceHint":
    "Só números (ex.: 10,80). É o preço que o fornecedor vê como referência do item.",
  "consultaTerms.save": "Gravar e avisar o fornecedor",
  "consultaTerms.saving": "Gravando…",
  "consultaTerms.saved": "Preço gravado. O fornecedor foi avisado.",
  "consultaTerms.notify.subject": "Pre-order nº {n}: a Wellmix mudou o item",
  "consultaTerms.notify.body":
    "A Wellmix mudou a programação ou o preço do item {code} da Pre-order nº {n}. Confira antes de responder.",
  "consultaTerms.notify.bodyAgain":
    "A Wellmix mudou a programação ou o preço do item {code} da Pre-order nº {n}. Responda de novo com as condições para o que mudou.",
  "consultaTerms.selection.notice":
    "Esta escolha já está na Pre-order nº {n}. Gravar de novo atualiza os itens dela: o que mudar volta para o fornecedor responder, a variação trocada fica no mesmo item, a combinação que sair sem outra no lugar fica Cancelada e a nova entra na mesma Pre-order.",
  "consultaTerms.selection.revised":
    "Pre-order atualizada pela revisão da Seleção: {updated} item(ns) mudaram, {opened} entraram e {cancelled} foram cancelados.",
  "supplierRequests.timeline.terms": "A Wellmix mudou a programação ou o preço",
  "supplierRequests.error.supplier_request_terms_ordered":
    "Este produto já entrou no pedido de compra da Pre-order: a programação e o preço não mudam mais aqui.",
  "supplierRequests.error.supplier_request_terms_closed":
    "Este item está cancelado ou recusado: a programação e o preço não mudam mais.",
  "supplierRequests.error.selection_group_ordered":
    "Esta escolha já virou pedido de compra na Pre-order: não dá mais para refazer.",
};

export const en: Record<keyof typeof pt, string> = {
  "consultaTerms.title": "Change price",
  "consultaTerms.hint":
    "Until the product enters the Pre-order's order, Wellmix can change the price per piece. Each color's schedule and quantity change in the Selection (Review the choice) or in the Pre-order's Containers and schedules button.",
  "consultaTerms.hintPacks":
    "Until the product enters the Pre-order's order, Wellmix can change the price per pack. Each color's schedule and quantity change in the Selection (Review the choice) or in the Pre-order's Containers and schedules button.",
  "consultaTerms.again":
    "The supplier has already answered. On save, their answer stays in the History and the item goes back to them to answer again (approved items too).",
  "consultaTerms.price": "Price per piece",
  "consultaTerms.pricePack": "Price per pack",
  "consultaTerms.priceHint":
    "Numbers only (e.g. 10.80). This is the price the supplier sees as the item reference.",
  "consultaTerms.save": "Save and notify the supplier",
  "consultaTerms.saving": "Saving…",
  "consultaTerms.saved": "Price saved. The supplier was notified.",
  "consultaTerms.notify.subject": "Pre-order #{n}: Wellmix changed the item",
  "consultaTerms.notify.body":
    "Wellmix changed the schedule or the price of item {code} in Pre-order #{n}. Please check before answering.",
  "consultaTerms.notify.bodyAgain":
    "Wellmix changed the schedule or the price of item {code} in Pre-order #{n}. Please answer again with your terms for the change.",
  "consultaTerms.selection.notice":
    "This choice is already in Pre-order #{n}. Saving again updates its items: what changes goes back to the supplier to answer, a changed variation stays in the same item, a combination that leaves without replacement is Cancelled and a new one joins the same Pre-order.",
  "consultaTerms.selection.revised":
    "Pre-order updated by the Selection review: {updated} item(s) changed, {opened} joined and {cancelled} were cancelled.",
  "supplierRequests.timeline.terms":
    "Wellmix changed the schedule or the price",
  "supplierRequests.error.supplier_request_terms_ordered":
    "This product is already in the Pre-order's purchase order: the schedule and the price no longer change here.",
  "supplierRequests.error.supplier_request_terms_closed":
    "This item is cancelled or declined: the schedule and the price no longer change.",
  "supplierRequests.error.selection_group_ordered":
    "This choice has already become a purchase order in the Pre-order: it can no longer be redone.",
};

export const zh: Record<keyof typeof pt, string> = {
  "consultaTerms.title": "修改价格",
  "consultaTerms.hint":
    "在产品进入 Pre-order 的订单之前，Wellmix 可以修改每件价格。每个颜色的交货计划和数量在选品中修改（重新选择），或通过 Pre-order 的“集装箱和交货计划”按钮修改。",
  "consultaTerms.hintPacks":
    "在产品进入 Pre-order 的订单之前，Wellmix 可以修改每个包装的价格。每个颜色的交货计划和数量在选品中修改（重新选择），或通过 Pre-order 的“集装箱和交货计划”按钮修改。",
  "consultaTerms.again":
    "供应商已经回复。保存后，其回复保留在历史中，该项目退回供应商重新回复（已批准的也一样）。",
  "consultaTerms.price": "每件价格",
  "consultaTerms.pricePack": "每个包装价格",
  "consultaTerms.priceHint":
    "只输入数字（例如 10.80）。这是供应商看到的项目参考价格。",
  "consultaTerms.save": "保存并通知供应商",
  "consultaTerms.saving": "正在保存…",
  "consultaTerms.saved": "价格已保存，已通知供应商。",
  "consultaTerms.notify.subject": "Pre-order 第 {n} 号：Wellmix 修改了项目",
  "consultaTerms.notify.body":
    "Wellmix 修改了 Pre-order 第 {n} 号中项目 {code} 的交货计划或价格。回复前请先查看。",
  "consultaTerms.notify.bodyAgain":
    "Wellmix 修改了 Pre-order 第 {n} 号中项目 {code} 的交货计划或价格。请按修改后的内容重新回复条件。",
  "consultaTerms.selection.notice":
    "此选择已在 Pre-order 第 {n} 号中。再次保存会更新其中的项目：有变化的退回供应商回复，更换的款式保留在同一项目中，移除且无替代的组合标为已取消，新的组合加入同一 Pre-order。",
  "consultaTerms.selection.revised":
    "Pre-order 已按选品复审更新：{updated} 个项目有变化，新增 {opened} 个，取消 {cancelled} 个。",
  "supplierRequests.timeline.terms": "Wellmix 修改了交货计划或价格",
  "supplierRequests.error.supplier_request_terms_ordered":
    "该产品已进入 Pre-order 的采购订单：交货计划和价格不能再在这里修改。",
  "supplierRequests.error.supplier_request_terms_closed":
    "该项目已取消或被拒绝：交货计划和价格不能再修改。",
  "supplierRequests.error.selection_group_ordered":
    "此选择已在 Pre-order 中生成采购订单：不能再重做。",
};
