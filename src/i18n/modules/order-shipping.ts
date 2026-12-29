/**
 * Dados do pedido para o booking (dono, 21/12/2026; docs/INSPECTION_SHEET.md,
 * seção 11). Mesmas chaves em pt, en e zh.
 */
export const pt = {
  "orderShipping.title": "Dados do pedido para o booking",
  "orderShipping.status.draft": "A preencher",
  "orderShipping.status.submitted": "Enviado: aguardando a Wellmix",
  "orderShipping.status.approved": "Aprovado",
  "orderShipping.status.rejected": "Restrição: parado até resolver",
  "orderShipping.done.saved": "Dados gravados.",
  "orderShipping.done.submitted": "Enviado para a Wellmix validar.",
  "orderShipping.done.boxAdded": "Caixa fechada.",
  "orderShipping.done.boxRemoved": "Caixa tirada.",
  "orderShipping.done.reviewSaved": "Validação gravada. Falta decidir o resto.",
  "orderShipping.done.approved": "Dados do pedido aprovados.",
  "orderShipping.done.opened":
    "Nova inspeção aberta: envie as fotos, os dados e as caixas do que falta.",
  "orderShipping.done.rejected": "Devolvido ao Supplier.",
  "orderShipping.hint.purchase":
    "No nível do pedido: o local de onde sai o container, o porto de origem e quantas caixas de cada produto vão ser produzidas. O porto de destino vem do pedido e o portal calcula os pesos e o CBM. A inspeção só conclui com estes dados aprovados.",
  "orderShipping.hint.sample":
    "Uma vez por pedido: o local de envio, o porto de origem e a data da retirada das amostras. O porto de destino vem do pedido. Estes dados vão para o booking do agente de carga.",
  "orderShipping.refused":
    "A Wellmix recusou algum dado (em vermelho): corrija e envie de novo.",
  "orderShipping.field.address": "Local de envio do container",
  "orderShipping.field.originPort": "Porto de origem",
  "orderShipping.field.destinationPort": "Porto de destino",
  "orderShipping.field.cartons": "Quantidade de caixas",
  "orderShipping.field.netTotal": "Peso líquido total",
  "orderShipping.field.grossTotal": "Peso bruto total",
  "orderShipping.field.cbmTotal": "CBM total",
  "orderShipping.addressPlaceholder":
    "Escolha um endereço da lista ou digite outro",
  "orderShipping.addressList":
    "{n} endereço(s) salvo(s): comece a digitar para escolher.",
  "orderShipping.saveAs": "Salvar este endereço na lista de",
  "orderShipping.saveAs.none": "Não salvar",
  "orderShipping.saveAs.factory": "Fábrica: {name}",
  "orderShipping.saveAs.supplier": "Supplier: {name}",
  "orderShipping.priority": "prioritário",
  "orderShipping.destinationMissing":
    "O pedido ainda não tem o porto de destino: a Wellmix informa na validação.",
  "orderShipping.col.product": "Produto",
  "orderShipping.col.orderCartons": "Caixas no pedido",
  "orderShipping.col.cartonsLeft": "Caixas restantes",
  "orderShipping.col.orderPieces": "Peças no pedido",
  "orderShipping.col.piecesLeft": "Peças restantes",
  "orderShipping.col.cartonsNow": "Caixas nesta inspeção",
  "orderShipping.allOut": "tudo já saiu nas inspeções anteriores",
  "orderShipping.history.open": "Ver o que saiu em cada inspeção",
  "orderShipping.history.line":
    "Inspeção {part}: {cartons} caixas · {pieces} peças",
  "orderShipping.col.cartons": "Caixas",
  "orderShipping.col.balance": "Saldo (caixas)",
  "orderShipping.col.balancePieces": "Saldo (peças)",
  "orderShipping.col.inBox": "Nesta caixa",
  "orderShipping.col.perCarton": "Peças por caixa",
  "orderShipping.col.net": "Peso líquido (kg)",
  "orderShipping.col.gross": "Peso bruto (kg)",
  "orderShipping.col.cbm": "CBM",
  "orderShipping.col.review": "Validação",
  "orderShipping.col.ordered": "Pedido",
  "orderShipping.col.boxed": "Nas caixas",
  "orderShipping.col.remaining": "Falta",
  "orderShipping.suggested": "sugerido: {n}",
  "orderShipping.save": "Salvar",
  "orderShipping.submit": "Enviar para a Wellmix",
  "orderShipping.missing": "Para enviar falta: {list}.",
  "orderShipping.missing.address": "o local de envio",
  "orderShipping.missing.originPort": "o porto de origem",
  "orderShipping.missing.cartons": "as caixas de cada produto",
  "orderShipping.missing.colors": "as peças de cada cor",
  "orderShipping.error.shipping_missing_colors":
    "Inspeção parcial: informe as peças de cada cor; a soma precisa dar as peças do item.",
  "orderShipping.error.shipping_invalid_colors":
    "As peças de cada cor são um número inteiro, até o que falta da cor.",
  "orderShipping.missing.boxes": "montar as caixas",
  "orderShipping.missing.unboxed": "pôr todas as peças nas caixas",
  "orderShipping.destinationInput": "Porto de destino (o pedido não tem)",
  "orderShipping.settings.portsGroup": "Portos",
  "orderShipping.settings.originPorts": "Portos de embarque",
  "orderShipping.settings.originPortsHint":
    "Um por linha, com o país depois da vírgula (NINGBO, China). O país que não estiver aqui usa os portos do Sankhya.",
  "orderShipping.settings.ports": "Portos de destino",
  "orderShipping.settings.portsHint":
    "Um por linha. É a lista de busca do porto de destino na Inspeção e na Amostra. Vazia, o porto segue digitado.",
  "orderShipping.reviewHint":
    "Marque Sim ou Não nas caixas de cada produto; o Não pede o motivo. Todos Sim: aprovado. Algum Não: volta ao Supplier. O porto de destino que estiver acima é o que vale.",
  "orderShipping.boxPhoto": "Foto da caixa fechada",
  "orderShipping.boxVideo.open": "Ver o vídeo da caixa",
  "orderShipping.boxVideo": "Vídeo da caixa",
  "orderShipping.box": "Caixa {n}",
  "orderShipping.removeBox": "Tirar a caixa",
  "orderShipping.removeBoxConfirm":
    "Tirar esta caixa? O que está nela volta a faltar.",
  "orderShipping.newBoxHint":
    "Escolha quanto de cada produto vai nesta caixa; depois de fechar, tire a foto, grave o vídeo e informe as medidas e o código da etiqueta.",
  "orderShipping.lengthCm": "Comprimento (cm)",
  "orderShipping.widthCm": "Largura (cm)",
  "orderShipping.heightCm": "Altura (cm)",
  "orderShipping.label": "Código da etiqueta",
  "orderShipping.closeBox": "Fechar a caixa",
  "orderShipping.notify.sent.subject":
    "Pedido #{n}: dados para o booking enviados",
  "orderShipping.notify.sent.body":
    "O Supplier enviou o local de envio, os portos e as caixas do pedido. Confira e valide.",
  "orderShipping.notify.returned.subject":
    "Pedido #{n}: dados para o booking devolvidos",
  "orderShipping.notify.returned.body": "A Wellmix recusou: {note}",
  "orderShipping.error.shipping_closed":
    "Os dados deste pedido não aceitam mais alteração.",
  "orderShipping.error.shipping_locked":
    "Enviado: só a Wellmix mexe agora (ou o que ela recusar).",
  "orderShipping.error.shipping_invalid_cartons":
    "A quantidade de caixas é um número inteiro maior que zero.",
  "orderShipping.error.shipping_box_empty": "Ponha ao menos uma peça na caixa.",
  "orderShipping.error.shipping_box_too_many":
    "A quantidade passa do que falta encaixotar.",
  "orderShipping.error.shipping_box_photo": "Tire a foto da caixa fechada.",
  "orderShipping.error.shipping_box_video": "Envie o vídeo da caixa.",
  "orderShipping.error.shipping_box_size": "Informe as três medidas da caixa.",
  "orderShipping.error.shipping_box_label":
    "Informe o código da etiqueta da caixa.",
  "orderShipping.error.shipping_not_submitted":
    "Os dados ainda não foram enviados.",
  "orderShipping.error.shipping_destination_required":
    "Informe o porto de destino antes de aprovar.",
  "orderShipping.error.shipping_missing_address":
    "Falta o local de envio do container.",
  "orderShipping.error.shipping_missing_originPort": "Falta o porto de origem.",
  "orderShipping.error.shipping_missing_cartons":
    "Falta a quantidade de caixas de algum produto.",
  "orderShipping.error.shipping_missing_boxes":
    "Monte as caixas antes de enviar.",
  "orderShipping.error.shipping_missing_unboxed":
    "Ainda há peças fora das caixas.",
  "orderShipping.field.pickupDate": "Data da retirada das amostras",
  "orderShipping.missing.pickupDate": "a data da retirada das amostras",
  "orderShipping.missing.approval": "a aprovação de todos os produtos",
  "orderShipping.error.shipping_invalid_pickup":
    "A data da retirada é uma data válida.",
  "orderShipping.error.shipping_missing_pickupDate":
    "Falta a data da retirada das amostras.",
  "orderShipping.error.shipping_missing_approval":
    "Ainda há produto sem a amostra aprovada.",
  "orderShipping.error.shipping_box_not_approved":
    "Só o produto com a amostra aprovada entra na caixa.",
  "orderShipping.reviewHint.sample":
    "Marque Sim ou Não em cada dado do bloco 1 e em cada caixa. Todos Sim: aprovado. Algum Não: volta ao Supplier com o motivo.",
  "orderShipping.boxes.title": "Montagem de caixas",
  "orderShipping.boxes.hint":
    "Monte cada caixa com os produtos já aprovados: as quantidades, a foto da caixa fechada, o vídeo dela, as medidas e a etiqueta. Com todas as peças nas caixas, envie para a Wellmix validar.",
  "orderShipping.boxes.summary":
    "{boxes} caixa(s) · {done} de {total} peças nas caixas · {cbm} m³",
  "orderShipping.boxes.waiting":
    "Ainda sem aprovação, não entram nas caixas: {list}.",
  "orderShipping.buildBox": "Montar caixa",
  "orderShipping.next.fix": "Corrigir os dados e as caixas recusados",
  "orderShipping.next.data": "Informar os dados do pedido para o booking",
  "orderShipping.next.boxes": "Montar as caixas",
  "orderShipping.next.send": "Enviar os dados e as caixas para a Wellmix",
  "orderShipping.next.validate": "Validar os dados do pedido e as caixas",
  "orderShipping.task.fill.title": "Dados do pedido e caixas · pedido #{n}",
  "orderShipping.task.fill.detail":
    "Informe os dados do pedido, monte as caixas e envie para a Wellmix.",
  "orderShipping.task.redo.title":
    "Corrigir os dados do pedido e as caixas · pedido #{n}",
  "orderShipping.task.redo.detail":
    "A Wellmix recusou parte dos dados ou das caixas.",
  "orderShipping.task.review.title":
    "Validar os dados do pedido e as caixas · pedido #{n}",
  "orderShipping.task.review.detail":
    "O fornecedor enviou os dados do pedido e as caixas.",
  "orderShipping.stage.data": "Dados do pedido para o booking",
  "orderShipping.stage.data.count": "{done} de {total} dados",
  "orderShipping.stage.boxes": "Montagem de caixas",
  "orderShipping.stage.boxes.count": "{done} de {total} peças",
  "orderShipping.stage.validation": "Validação dos dados e das caixas",
  "orderShipping.stage.validation.count": "{done} de {total} conferidos",
  "importFlow.bookingDate": "Data de carregamento",
  "importFlow.containerCount": "Containers",
  "importFlow.bookingInfo": "carregamento em {date} · {n} container(s)",
  "importFlow.shippingSummary": "Do Supplier para o booking",
};

export const en: Record<keyof typeof pt, string> = {
  "orderShipping.title": "Order data for the booking",
  "orderShipping.status.draft": "To fill in",
  "orderShipping.status.submitted": "Sent: waiting for Wellmix",
  "orderShipping.status.approved": "Approved",
  "orderShipping.status.rejected": "Restriction: on hold until fixed",
  "orderShipping.done.saved": "Data saved.",
  "orderShipping.done.submitted": "Sent for Wellmix to validate.",
  "orderShipping.done.boxAdded": "Carton closed.",
  "orderShipping.done.boxRemoved": "Carton removed.",
  "orderShipping.done.reviewSaved":
    "Validation saved. The rest still needs a decision.",
  "orderShipping.done.approved": "Order data approved.",
  "orderShipping.done.opened":
    "New inspection opened: send the photos, the data and the cartons of what is left.",
  "orderShipping.done.rejected": "Returned to the Supplier.",
  "orderShipping.hint.purchase":
    "At order level: where the container leaves from, the origin port and how many cartons of each product will be produced. The destination port comes from the order and the portal calculates the weights and the CBM. The inspection only finishes with these data approved.",
  "orderShipping.hint.sample":
    "Once per order: the pickup location, the origin port and the sample pickup date. The destination port comes from the order. These data go to the freight agent's booking.",
  "orderShipping.refused":
    "Wellmix refused some data (in red): fix it and send again.",
  "orderShipping.field.address": "Container pickup location",
  "orderShipping.field.originPort": "Origin port",
  "orderShipping.field.destinationPort": "Destination port",
  "orderShipping.field.cartons": "Number of cartons",
  "orderShipping.field.netTotal": "Total net weight",
  "orderShipping.field.grossTotal": "Total gross weight",
  "orderShipping.field.cbmTotal": "Total CBM",
  "orderShipping.addressPlaceholder":
    "Pick an address from the list or type another",
  "orderShipping.addressList": "{n} saved address(es): start typing to choose.",
  "orderShipping.saveAs": "Save this address in the list of",
  "orderShipping.saveAs.none": "Do not save",
  "orderShipping.saveAs.factory": "Factory: {name}",
  "orderShipping.saveAs.supplier": "Supplier: {name}",
  "orderShipping.priority": "priority",
  "orderShipping.destinationMissing":
    "The order has no destination port yet: Wellmix enters it in the validation.",
  "orderShipping.col.product": "Product",
  "orderShipping.col.orderCartons": "Cartons in the order",
  "orderShipping.col.cartonsLeft": "Cartons remaining",
  "orderShipping.col.orderPieces": "Pieces in the order",
  "orderShipping.col.piecesLeft": "Pieces remaining",
  "orderShipping.col.cartonsNow": "Cartons in this inspection",
  "orderShipping.allOut": "everything already left in the previous inspections",
  "orderShipping.history.open": "See what left in each inspection",
  "orderShipping.history.line":
    "Inspection {part}: {cartons} cartons · {pieces} pcs",
  "orderShipping.col.cartons": "Cartons",
  "orderShipping.col.balance": "Balance (cartons)",
  "orderShipping.col.balancePieces": "Balance (pieces)",
  "orderShipping.col.inBox": "In this carton",
  "orderShipping.col.perCarton": "Pieces per carton",
  "orderShipping.col.net": "Net weight (kg)",
  "orderShipping.col.gross": "Gross weight (kg)",
  "orderShipping.col.cbm": "CBM",
  "orderShipping.col.review": "Validation",
  "orderShipping.col.ordered": "Ordered",
  "orderShipping.col.boxed": "In cartons",
  "orderShipping.col.remaining": "Left",
  "orderShipping.suggested": "suggested: {n}",
  "orderShipping.save": "Save",
  "orderShipping.submit": "Send to Wellmix",
  "orderShipping.missing": "Missing to send: {list}.",
  "orderShipping.missing.address": "the pickup location",
  "orderShipping.missing.originPort": "the origin port",
  "orderShipping.missing.cartons": "the cartons of each product",
  "orderShipping.missing.colors": "the pieces of each color",
  "orderShipping.error.shipping_missing_colors":
    "Partial inspection: enter the pieces of each color; they must add up to the item pieces.",
  "orderShipping.error.shipping_invalid_colors":
    "The pieces of each color must be a whole number, up to what is left of the color.",
  "orderShipping.missing.boxes": "packing the cartons",
  "orderShipping.missing.unboxed": "putting every piece in a carton",
  "orderShipping.destinationInput": "Destination port (the order has none)",
  "orderShipping.settings.portsGroup": "Ports",
  "orderShipping.settings.originPorts": "Loading ports",
  "orderShipping.settings.originPortsHint":
    "One per line, with the country after the comma (NINGBO, China). A country not listed here uses the Sankhya ports.",
  "orderShipping.settings.ports": "Destination ports",
  "orderShipping.settings.portsHint":
    "One per line. It is the search list of the destination port in Inspection and Sample. When empty, the port is typed.",
  "orderShipping.reviewHint":
    "Mark Yes or No on the cartons of each product; a No asks for the reason. All Yes: approved. Any No: back to the Supplier. The destination port shown above is the one that counts.",
  "orderShipping.boxPhoto": "Photo of the closed carton",
  "orderShipping.boxVideo.open": "Watch the carton video",
  "orderShipping.boxVideo": "Video of the carton",
  "orderShipping.box": "Carton {n}",
  "orderShipping.removeBox": "Remove the carton",
  "orderShipping.removeBoxConfirm":
    "Remove this carton? What is in it goes back to missing.",
  "orderShipping.newBoxHint":
    "Choose how much of each product goes in this carton; once closed, take the photo, record the video and enter the size and the label code.",
  "orderShipping.lengthCm": "Length (cm)",
  "orderShipping.widthCm": "Width (cm)",
  "orderShipping.heightCm": "Height (cm)",
  "orderShipping.label": "Label code",
  "orderShipping.closeBox": "Close the carton",
  "orderShipping.notify.sent.subject": "Order #{n}: booking data sent",
  "orderShipping.notify.sent.body":
    "The Supplier sent the pickup location, the ports and the cartons of the order. Check and validate.",
  "orderShipping.notify.returned.subject": "Order #{n}: booking data returned",
  "orderShipping.notify.returned.body": "Wellmix refused: {note}",
  "orderShipping.error.shipping_closed":
    "The data of this order no longer accept changes.",
  "orderShipping.error.shipping_locked":
    "Sent: only Wellmix changes it now (or what it refuses).",
  "orderShipping.error.shipping_invalid_cartons":
    "The number of cartons is a whole number above zero.",
  "orderShipping.error.shipping_box_empty":
    "Put at least one piece in the carton.",
  "orderShipping.error.shipping_box_too_many":
    "The quantity is more than what is left to pack.",
  "orderShipping.error.shipping_box_photo":
    "Take the photo of the closed carton.",
  "orderShipping.error.shipping_box_video": "Send the carton video.",
  "orderShipping.error.shipping_box_size":
    "Enter the three sizes of the carton.",
  "orderShipping.error.shipping_box_label": "Enter the carton's label code.",
  "orderShipping.error.shipping_not_submitted":
    "The data have not been sent yet.",
  "orderShipping.error.shipping_destination_required":
    "Enter the destination port before approving.",
  "orderShipping.error.shipping_missing_address":
    "The container pickup location is missing.",
  "orderShipping.error.shipping_missing_originPort":
    "The origin port is missing.",
  "orderShipping.error.shipping_missing_cartons":
    "The number of cartons of some product is missing.",
  "orderShipping.error.shipping_missing_boxes":
    "Pack the cartons before sending.",
  "orderShipping.error.shipping_missing_unboxed":
    "There are still pieces outside the cartons.",
  "orderShipping.field.pickupDate": "Sample pickup date",
  "orderShipping.missing.pickupDate": "the sample pickup date",
  "orderShipping.missing.approval": "the approval of every product",
  "orderShipping.error.shipping_invalid_pickup":
    "The pickup date must be a valid date.",
  "orderShipping.error.shipping_missing_pickupDate":
    "The sample pickup date is missing.",
  "orderShipping.error.shipping_missing_approval":
    "Some product's sample is not approved yet.",
  "orderShipping.error.shipping_box_not_approved":
    "Only a product with its sample approved goes in a carton.",
  "orderShipping.reviewHint.sample":
    "Mark Yes or No on each item of block 1 and on each carton. All Yes: approved. Any No: back to the Supplier with the reason.",
  "orderShipping.boxes.title": "Packing the cartons",
  "orderShipping.boxes.hint":
    "Pack each carton with the products already approved: the quantities, the photo of the closed carton, its video, the size and the label. With every piece in a carton, send to Wellmix to validate.",
  "orderShipping.boxes.summary":
    "{boxes} carton(s) · {done} of {total} pieces packed · {cbm} m³",
  "orderShipping.boxes.waiting":
    "Not approved yet, so they cannot be packed: {list}.",
  "orderShipping.buildBox": "Pack a carton",
  "orderShipping.next.fix": "Fix the refused data and cartons",
  "orderShipping.next.data": "Fill in the order data for the booking",
  "orderShipping.next.boxes": "Pack the cartons",
  "orderShipping.next.send": "Send the data and cartons to Wellmix",
  "orderShipping.next.validate": "Validate the order data and cartons",
  "orderShipping.task.fill.title": "Order data and cartons · order #{n}",
  "orderShipping.task.fill.detail":
    "Fill in the order data, pack the cartons and send them to Wellmix.",
  "orderShipping.task.redo.title":
    "Fix the order data and cartons · order #{n}",
  "orderShipping.task.redo.detail":
    "Wellmix refused part of the data or cartons.",
  "orderShipping.task.review.title":
    "Validate the order data and cartons · order #{n}",
  "orderShipping.task.review.detail":
    "The supplier sent the order data and cartons.",
  "orderShipping.stage.data": "Order data for the booking",
  "orderShipping.stage.data.count": "{done} of {total} data",
  "orderShipping.stage.boxes": "Packing the cartons",
  "orderShipping.stage.boxes.count": "{done} of {total} pieces",
  "orderShipping.stage.validation": "Validation of the data and cartons",
  "orderShipping.stage.validation.count": "{done} of {total} checked",
  "importFlow.bookingDate": "Loading date",
  "importFlow.containerCount": "Containers",
  "importFlow.bookingInfo": "loading on {date} · {n} container(s)",
  "importFlow.shippingSummary": "From the Supplier for the booking",
};

export const zh: Record<keyof typeof pt, string> = {
  "orderShipping.title": "订舱所需的订单数据",
  "orderShipping.status.draft": "待填写",
  "orderShipping.status.submitted": "已提交：等待 Wellmix",
  "orderShipping.status.approved": "已批准",
  "orderShipping.status.rejected": "受限：解决前暂停",
  "orderShipping.done.saved": "数据已保存。",
  "orderShipping.done.submitted": "已提交 Wellmix 审核。",
  "orderShipping.done.boxAdded": "箱子已封箱。",
  "orderShipping.done.boxRemoved": "箱子已移除。",
  "orderShipping.done.reviewSaved": "审核已保存。其余仍待决定。",
  "orderShipping.done.approved": "订单数据已批准。",
  "orderShipping.done.opened":
    "新的验货已开启：请提交剩余部分的照片、数据和箱数。",
  "orderShipping.done.rejected": "已退回供应商。",
  "orderShipping.hint.purchase":
    "订单层面：集装箱的出发地点、起运港以及每个产品将生产的箱数。目的港来自订单，系统计算重量和体积。只有这些数据获批后验货才完成。",
  "orderShipping.hint.sample":
    "每个订单填写一次：出发地点、起运港和样品取件日期。目的港来自订单。这些数据将发送给货代订舱。",
  "orderShipping.refused": "Wellmix 拒绝了部分数据（红色）：请修改后重新提交。",
  "orderShipping.field.address": "集装箱出发地点",
  "orderShipping.field.originPort": "起运港",
  "orderShipping.field.destinationPort": "目的港",
  "orderShipping.field.cartons": "箱数",
  "orderShipping.field.netTotal": "总净重",
  "orderShipping.field.grossTotal": "总毛重",
  "orderShipping.field.cbmTotal": "总体积 CBM",
  "orderShipping.addressPlaceholder": "从列表选择地址或输入新地址",
  "orderShipping.addressList": "已保存 {n} 个地址：开始输入即可选择。",
  "orderShipping.saveAs": "将此地址保存到以下列表",
  "orderShipping.saveAs.none": "不保存",
  "orderShipping.saveAs.factory": "工厂：{name}",
  "orderShipping.saveAs.supplier": "供应商：{name}",
  "orderShipping.priority": "优先",
  "orderShipping.destinationMissing":
    "订单尚无目的港：Wellmix 将在审核时填写。",
  "orderShipping.col.product": "产品",
  "orderShipping.col.orderCartons": "订单箱数",
  "orderShipping.col.cartonsLeft": "剩余箱数",
  "orderShipping.col.orderPieces": "订单件数",
  "orderShipping.col.piecesLeft": "剩余件数",
  "orderShipping.col.cartonsNow": "本次验货箱数",
  "orderShipping.allOut": "已在之前的验货中全部出货",
  "orderShipping.history.open": "查看每次验货的出货数量",
  "orderShipping.history.line": "验货 {part}：{cartons} 箱 · {pieces} 件",
  "orderShipping.col.cartons": "箱数",
  "orderShipping.col.balance": "余额（箱）",
  "orderShipping.col.balancePieces": "余额（件）",
  "orderShipping.col.inBox": "装入此箱",
  "orderShipping.col.perCarton": "每箱件数",
  "orderShipping.col.net": "净重（kg）",
  "orderShipping.col.gross": "毛重（kg）",
  "orderShipping.col.cbm": "CBM",
  "orderShipping.col.review": "审核",
  "orderShipping.col.ordered": "订单数量",
  "orderShipping.col.boxed": "已装箱",
  "orderShipping.col.remaining": "剩余",
  "orderShipping.suggested": "建议：{n}",
  "orderShipping.save": "保存",
  "orderShipping.submit": "提交给 Wellmix",
  "orderShipping.missing": "提交前还缺：{list}。",
  "orderShipping.missing.address": "出发地点",
  "orderShipping.missing.originPort": "起运港",
  "orderShipping.missing.cartons": "每个产品的箱数",
  "orderShipping.missing.colors": "每种颜色的件数",
  "orderShipping.error.shipping_missing_colors":
    "部分验货：请填写每种颜色的件数，合计须等于该项件数。",
  "orderShipping.error.shipping_invalid_colors":
    "每种颜色的件数须为整数，且不超过该颜色剩余数量。",
  "orderShipping.missing.boxes": "装箱",
  "orderShipping.missing.unboxed": "所有件数装箱",
  "orderShipping.destinationInput": "目的港（订单没有）",
  "orderShipping.settings.portsGroup": "港口",
  "orderShipping.settings.originPorts": "起运港",
  "orderShipping.settings.originPortsHint":
    "每行一个，逗号后写国家（NINGBO, China）。未列出的国家使用 Sankhya 的港口。",
  "orderShipping.settings.ports": "目的港",
  "orderShipping.settings.portsHint":
    "每行一个。用作验货和样品中目的港的搜索列表。为空时仍手动输入。",
  "orderShipping.reviewHint":
    "请对每个产品的箱数选择是或否；选否需填写原因。全部为是：批准。有任一为否：退回供应商。以上方填写的目的港为准。",
  "orderShipping.boxPhoto": "封箱后的照片",
  "orderShipping.boxVideo.open": "查看箱子视频",
  "orderShipping.boxVideo": "箱子的视频",
  "orderShipping.box": "第 {n} 箱",
  "orderShipping.removeBox": "移除该箱",
  "orderShipping.removeBoxConfirm": "移除这箱？箱内数量将重新计为未装箱。",
  "orderShipping.newBoxHint":
    "选择每个产品装入此箱的数量；封箱后拍照、拍摄视频并填写尺寸和标签编码。",
  "orderShipping.lengthCm": "长（cm）",
  "orderShipping.widthCm": "宽（cm）",
  "orderShipping.heightCm": "高（cm）",
  "orderShipping.label": "标签编码",
  "orderShipping.closeBox": "封箱",
  "orderShipping.notify.sent.subject": "订单 #{n}：订舱数据已提交",
  "orderShipping.notify.sent.body":
    "供应商已提交订单的提货地点、港口和箱数。请核对并审核。",
  "orderShipping.notify.returned.subject": "订单 #{n}：订舱数据被退回",
  "orderShipping.notify.returned.body": "Wellmix 拒绝：{note}",
  "orderShipping.error.shipping_closed": "该订单的数据已不能修改。",
  "orderShipping.error.shipping_locked":
    "已提交：现在只有 Wellmix 可以修改（或修改被拒绝的项）。",
  "orderShipping.error.shipping_invalid_cartons": "箱数须为大于零的整数。",
  "orderShipping.error.shipping_box_empty": "箱内至少放一件。",
  "orderShipping.error.shipping_box_too_many": "数量超过剩余未装箱数量。",
  "orderShipping.error.shipping_box_photo": "请拍摄封箱照片。",
  "orderShipping.error.shipping_box_video": "请上传箱子的视频。",
  "orderShipping.error.shipping_box_size": "请填写箱子的三个尺寸。",
  "orderShipping.error.shipping_box_label": "请填写箱子的标签编码。",
  "orderShipping.error.shipping_not_submitted": "数据尚未提交。",
  "orderShipping.error.shipping_destination_required": "批准前请填写目的港。",
  "orderShipping.error.shipping_missing_address": "缺少集装箱出发地点。",
  "orderShipping.error.shipping_missing_originPort": "缺少起运港。",
  "orderShipping.error.shipping_missing_cartons": "缺少某个产品的箱数。",
  "orderShipping.error.shipping_missing_boxes": "提交前请先装箱。",
  "orderShipping.error.shipping_missing_unboxed": "仍有件数未装箱。",
  "orderShipping.field.pickupDate": "样品取件日期",
  "orderShipping.missing.pickupDate": "样品取件日期",
  "orderShipping.missing.approval": "所有产品的批准",
  "orderShipping.error.shipping_invalid_pickup": "取件日期须为有效日期。",
  "orderShipping.error.shipping_missing_pickupDate": "缺少样品取件日期。",
  "orderShipping.error.shipping_missing_approval": "仍有产品的样品未获批准。",
  "orderShipping.error.shipping_box_not_approved":
    "只有样品已获批准的产品才能装箱。",
  "orderShipping.reviewHint.sample":
    "对第 1 部分的每项数据和每个箱子选择“是”或“否”。全部“是”：批准。有“否”：连同原因退回供应商。",
  "orderShipping.boxes.title": "装箱",
  "orderShipping.boxes.hint":
    "用已获批准的产品装箱：数量、封箱后的照片、箱子的视频、尺寸和标签。所有件数装箱后，提交给 Wellmix 审核。",
  "orderShipping.boxes.summary":
    "{boxes} 箱 · 已装箱 {done} / {total} 件 · {cbm} m³",
  "orderShipping.boxes.waiting": "尚未获批准，不能装箱：{list}。",
  "orderShipping.buildBox": "装一箱",
  "orderShipping.next.fix": "修改被拒绝的数据和箱子",
  "orderShipping.next.data": "填写订舱所需的订单数据",
  "orderShipping.next.boxes": "装箱",
  "orderShipping.next.send": "将数据和箱子提交给 Wellmix",
  "orderShipping.next.validate": "审核订单数据和箱子",
  "orderShipping.task.fill.title": "订单数据和箱子 · 订单 #{n}",
  "orderShipping.task.fill.detail": "请填写订单数据、装箱并提交给 Wellmix。",
  "orderShipping.task.redo.title": "修改订单数据和箱子 · 订单 #{n}",
  "orderShipping.task.redo.detail": "Wellmix 拒绝了部分数据或箱子。",
  "orderShipping.task.review.title": "审核订单数据和箱子 · 订单 #{n}",
  "orderShipping.task.review.detail": "供应商已提交订单数据和箱子。",
  "orderShipping.stage.data": "订舱所需的订单数据",
  "orderShipping.stage.data.count": "{done} / {total} 项数据",
  "orderShipping.stage.boxes": "装箱",
  "orderShipping.stage.boxes.count": "{done} / {total} 件",
  "orderShipping.stage.validation": "数据和箱子的审核",
  "orderShipping.stage.validation.count": "已审核 {done} / {total}",
  "importFlow.bookingDate": "装柜日期",
  "importFlow.containerCount": "集装箱数",
  "importFlow.bookingInfo": "装柜日期 {date} · {n} 个集装箱",
  "importFlow.shippingSummary": "供应商提供的订舱数据",
};
