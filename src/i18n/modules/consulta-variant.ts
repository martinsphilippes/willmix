/**
 * Dicionário do módulo "consulta-variant": variação e arte no item da
 * Consulta, a aba dos cancelados e o modal "Containers e programações"
 * (dono, 10/12/2026; docs/SUPPLIER_REQUESTS.md, "Variação, cancelados e
 * containers na Consulta"). Mesmas chaves em pt, en e zh.
 */
export const pt = {
  "consultaVariant.title": "Mudar variação e arte",
  "consultaVariant.hint":
    "Até o produto entrar no pedido da Pre-order, a Wellmix pode trocar a variação (ex.: a fábrica não consegue a cor e a Wellmix pergunta por outra) e a arte no mesmo item, sem cancelar. A conversa e o histórico seguem.",
  "consultaVariant.variation": "Variação",
  "consultaVariant.art": "Arte nova",
  "consultaVariant.artCurrent": "Arte atual",
  "consultaVariant.removeArt": "Tirar a arte",
  "consultaVariant.saved":
    "Variação e arte gravadas. O fornecedor foi avisado.",
  "supplierRequests.error.supplier_request_variant_taken":
    "Outro item deste produto na Pre-order já tem esta variação.",
  "consultaCancelled.tabs": "Itens da Pre-order",
  "consultaCancelled.tab.items": "Itens",
  "consultaCancelled.tab.cancelled": "Cancelados",
  "consultaContainers.button": "Containers e programações",
  "consultaContainers.title": "Containers e programações da Pre-order",
  "consultaContainers.close": "Fechar",
  "consultaContainers.product": "Produto",
  "consultaContainers.roundN": "Programação {n}",
  "consultaContainers.single": "Entrega única",
  "consultaContainers.cartons": "cx",
  "consultaContainers.pieces": "un.",
  "consultaContainers.total": "Total",
  "consultaContainers.cbm": "m³ da programação",
  "consultaContainers.containers": "{n} × {code}",
  "consultaContainers.locked":
    "Não muda aqui (cores divididas na Seleção, pedido ou item fechado).",
  "consultaContainers.hint":
    "O preenchimento de cada container em cada programação com os produtos da Pre-order (os cancelados ficam de fora).",
  "consultaContainers.hintEdit":
    "Ajuste as caixas master de cada produto em cada programação (ou, na coluna “% do container”, o percentual da linha, que vale igual para todas as programações do produto) para encher os containers; a composição abaixo acompanha. Ao gravar, cada item mudado volta para o fornecedor responder, e a escolha da Seleção acompanha.",
  "consultaContainers.unchanged": "Nada mudou ainda.",
  "consultaContainers.saved":
    "Quantidades gravadas: {n} item(ns) mudaram e voltaram para o fornecedor responder.",
};

export const en: Record<keyof typeof pt, string> = {
  "consultaVariant.title": "Change variation and artwork",
  "consultaVariant.hint":
    "Until the product enters the Pre-order's order, Wellmix can change the variation (e.g. the factory cannot make the color and Wellmix asks for another) and the artwork on the same item, without cancelling it. The conversation and the history continue.",
  "consultaVariant.variation": "Variation",
  "consultaVariant.art": "New artwork",
  "consultaVariant.artCurrent": "Current artwork",
  "consultaVariant.removeArt": "Remove the artwork",
  "consultaVariant.saved":
    "Variation and artwork saved. The supplier was notified.",
  "supplierRequests.error.supplier_request_variant_taken":
    "Another item of this product in the Pre-order already has this variation.",
  "consultaCancelled.tabs": "Pre-order items",
  "consultaCancelled.tab.items": "Items",
  "consultaCancelled.tab.cancelled": "Cancelled",
  "consultaContainers.button": "Containers and schedules",
  "consultaContainers.title": "Pre-order containers and schedules",
  "consultaContainers.close": "Close",
  "consultaContainers.product": "Product",
  "consultaContainers.roundN": "Schedule {n}",
  "consultaContainers.single": "Single delivery",
  "consultaContainers.cartons": "ctn",
  "consultaContainers.pieces": "units",
  "consultaContainers.total": "Total",
  "consultaContainers.cbm": "Schedule m³",
  "consultaContainers.containers": "{n} × {code}",
  "consultaContainers.locked":
    "Not changed here (colors split in the Selection, ordered or closed item).",
  "consultaContainers.hint":
    "How each container is filled in each schedule by the Pre-order's products (cancelled ones are left out).",
  "consultaContainers.hintEdit":
    "Adjust each product's master cartons in each schedule (or, in the “% of the container” column, the row percentage, which applies equally to all the product's schedules) to fill the containers; the composition below follows. On save, each changed item goes back to the supplier to answer, and the Selection choice follows.",
  "consultaContainers.unchanged": "Nothing changed yet.",
  "consultaContainers.saved":
    "Quantities saved: {n} item(s) changed and went back to the supplier to answer.",
};

export const zh: Record<keyof typeof pt, string> = {
  "consultaVariant.title": "修改款式和图稿",
  "consultaVariant.hint":
    "在产品进入 Pre-order 的订单之前，Wellmix 可以在同一项目中更换款式（例如工厂做不了该颜色，Wellmix 询问另一种）和图稿，无需取消。对话和历史保留。",
  "consultaVariant.variation": "款式",
  "consultaVariant.art": "新图稿",
  "consultaVariant.artCurrent": "当前图稿",
  "consultaVariant.removeArt": "移除图稿",
  "consultaVariant.saved": "款式和图稿已保存，已通知供应商。",
  "supplierRequests.error.supplier_request_variant_taken":
    "该 Pre-order 中此产品的另一个项目已有此款式。",
  "consultaCancelled.tabs": "Pre-order 项目",
  "consultaCancelled.tab.items": "项目",
  "consultaCancelled.tab.cancelled": "已取消",
  "consultaContainers.button": "集装箱和交货计划",
  "consultaContainers.title": "Pre-order 的集装箱和交货计划",
  "consultaContainers.close": "关闭",
  "consultaContainers.product": "产品",
  "consultaContainers.roundN": "交货计划 {n}",
  "consultaContainers.single": "一次交货",
  "consultaContainers.cartons": "箱",
  "consultaContainers.pieces": "单位",
  "consultaContainers.total": "合计",
  "consultaContainers.cbm": "本批 m³",
  "consultaContainers.containers": "{n} × {code}",
  "consultaContainers.locked":
    "此处不能修改（颜色在选品中分配、已下单或项目已关闭）。",
  "consultaContainers.hint":
    "Pre-order 产品在每个交货计划中填充每个集装箱的情况（已取消的不计）。",
  "consultaContainers.hintEdit":
    "调整每个产品在每个交货计划中的外箱数（或在“集装箱占比 %”列中填写该行的百分比，适用于该产品的所有交货计划）以装满集装箱；下方的组成会随之更新。保存后，每个修改的项目退回供应商重新回复，选品中的选择同步更新。",
  "consultaContainers.unchanged": "尚无修改。",
  "consultaContainers.saved":
    "数量已保存：{n} 个项目有变化，已退回供应商回复。",
};
