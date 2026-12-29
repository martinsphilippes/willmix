/**
 * Produto da solicitação ao fornecedor aprovada (docs/SUPPLIER_REQUESTS.md,
 * "Produto"): criar ou associar, ligar os itens iguais, vitrine e Sankhya.
 * Mesmas chaves em pt, en e zh.
 */
export const pt = {
  "srProduct.title": "Produto",
  "srProduct.chosen": "escolhido",
  "srProduct.found": "achado na busca",
  "srProduct.search": "Buscar",
  "srProduct.deal.title": "Condições combinadas",
  "srProduct.deal.days": "{n} dias de produção",
  "srProduct.pending": "Gravando…",
  "srProduct.done.created": "Produto criado",
  "srProduct.done.linked": "Associada a um produto existente",
  "srProduct.hidden": "Fora da vitrine do cliente até ser liberado.",
  "srProduct.release": "Liberar na vitrine",
  "srProduct.released": "Na vitrine desde {date}.",
  "srProduct.erp.code": "CODPROD",
  "srProduct.notice.created":
    "Produto criado e itens ligados. Ele está fora da vitrine até ser liberado.",
  "srProduct.notice.linked": "Pre-order associada ao produto e itens ligados.",
  "srProduct.notice.items": "Itens ligados ao produto.",
  "srProduct.notice.released": "Produto liberado na vitrine.",
  "srProduct.notice.erp.checked": "CODPROD gravado e conferido no Sankhya.",
  "srProduct.notice.erp.unchecked": "CODPROD gravado sem conferir no Sankhya.",
  "srProduct.notice.erp.cleared": "CODPROD retirado do produto.",

  "supplierRequests.error.request_product_not_approved":
    "Só uma Pre-order aprovada ganha produto.",
  "supplierRequests.error.request_product_exists":
    "Esta Pre-order já tem produto.",
  "supplierRequests.error.request_product_name_required":
    "Informe o nome do produto.",
  "supplierRequests.error.request_product_line_invalid":
    "Escolha um grupo de produto ativo.",
  "supplierRequests.error.request_product_not_found":
    "Produto não encontrado ou inativo.",
  "supplierRequests.error.request_product_item_taken":
    "Um dos itens marcados já está ligado a outro produto. Desmarque-o.",
  "supplierRequests.error.request_product_missing":
    "Crie ou associe o produto antes.",
  "supplierRequests.error.request_product_choose":
    "Marque o produto do catálogo para associar.",
  "supplierRequests.error.request_erp_code_invalid":
    "O CODPROD é um número (até 10 dígitos).",
  "supplierRequests.error.request_erp_code_not_found":
    "Esse CODPROD não existe no Sankhya.",
};

export const en: typeof pt = {
  "srProduct.title": "Product",
  "srProduct.chosen": "chosen",
  "srProduct.found": "found in search",
  "srProduct.search": "Search",
  "srProduct.deal.title": "Agreed terms",
  "srProduct.deal.days": "{n} production days",
  "srProduct.pending": "Saving…",
  "srProduct.done.created": "Product created",
  "srProduct.done.linked": "Linked to an existing product",
  "srProduct.hidden": "Hidden from the customer showcase until released.",
  "srProduct.release": "Release to the showcase",
  "srProduct.released": "In the showcase since {date}.",
  "srProduct.erp.code": "CODPROD",
  "srProduct.notice.created":
    "Product created and items linked. It stays out of the showcase until released.",
  "srProduct.notice.linked":
    "Pre-order linked to the product and items linked.",
  "srProduct.notice.items": "Items linked to the product.",
  "srProduct.notice.released": "Product released to the showcase.",
  "srProduct.notice.erp.checked": "CODPROD saved and checked in Sankhya.",
  "srProduct.notice.erp.unchecked": "CODPROD saved without checking Sankhya.",
  "srProduct.notice.erp.cleared": "CODPROD removed from the product.",

  "supplierRequests.error.request_product_not_approved":
    "Only an approved Pre-order gets a product.",
  "supplierRequests.error.request_product_exists":
    "This Pre-order already has a product.",
  "supplierRequests.error.request_product_name_required":
    "Enter the product name.",
  "supplierRequests.error.request_product_line_invalid":
    "Choose an active product group.",
  "supplierRequests.error.request_product_not_found":
    "Product not found or inactive.",
  "supplierRequests.error.request_product_item_taken":
    "One of the checked items is already linked to another product. Uncheck it.",
  "supplierRequests.error.request_product_missing":
    "Create or link the product first.",
  "supplierRequests.error.request_product_choose":
    "Check the catalog product to link.",
  "supplierRequests.error.request_erp_code_invalid":
    "CODPROD is a number (up to 10 digits).",
  "supplierRequests.error.request_erp_code_not_found":
    "That CODPROD does not exist in Sankhya.",
};

export const zh: typeof pt = {
  "srProduct.title": "产品",
  "srProduct.chosen": "选中",
  "srProduct.found": "搜索结果",
  "srProduct.search": "搜索",
  "srProduct.deal.title": "已商定条件",
  "srProduct.deal.days": "生产 {n} 天",
  "srProduct.pending": "正在保存…",
  "srProduct.done.created": "产品已创建",
  "srProduct.done.linked": "已关联到已有产品",
  "srProduct.hidden": "在发布之前不在客户橱窗中显示。",
  "srProduct.release": "发布到橱窗",
  "srProduct.released": "自 {date} 起在橱窗中显示。",
  "srProduct.erp.code": "CODPROD",
  "srProduct.notice.created": "产品已创建，条目已关联。发布前不在橱窗中显示。",
  "srProduct.notice.linked": "Pre-order 已关联到产品，条目已关联。",
  "srProduct.notice.items": "条目已关联到产品。",
  "srProduct.notice.released": "产品已发布到橱窗。",
  "srProduct.notice.erp.checked": "CODPROD 已保存并在 Sankhya 中核对。",
  "srProduct.notice.erp.unchecked": "CODPROD 已保存，未在 Sankhya 中核对。",
  "srProduct.notice.erp.cleared": "已从产品中移除 CODPROD。",

  "supplierRequests.error.request_product_not_approved":
    "只有已批准的 Pre-order 才能关联产品。",
  "supplierRequests.error.request_product_exists": "该 Pre-order 已有产品。",
  "supplierRequests.error.request_product_name_required": "请填写产品名称。",
  "supplierRequests.error.request_product_line_invalid":
    "请选择有效的产品分组。",
  "supplierRequests.error.request_product_not_found":
    "未找到产品或产品已停用。",
  "supplierRequests.error.request_product_item_taken":
    "勾选的条目中有一个已关联到其他产品。请取消勾选。",
  "supplierRequests.error.request_product_missing": "请先创建或关联产品。",
  "supplierRequests.error.request_product_choose": "请勾选要关联的目录产品。",
  "supplierRequests.error.request_erp_code_invalid":
    "CODPROD 为数字（最多 10 位）。",
  "supplierRequests.error.request_erp_code_not_found":
    "Sankhya 中不存在该 CODPROD。",
};
