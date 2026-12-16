/**
 * Dicionário do módulo "product-sheet" (ficha de compra mestre no cadastro
 * do produto): mesmas chaves em pt, en e zh.
 */
export const pt = {
  "productSheet.title": "Ficha de compra do produto (mestre)",
  "productSheet.hint":
    "Pedidos e Pre-orders deste produto já nascem com os dados dele (caixa, medidas, pesos, embalagem, cor, material, NCM) e com as fotos do cadastro. Fornecedor, preço, moeda, MOQ, caixa, medidas, pesos, cor, material e observações são preenchidos só no cadastro, acima. Aqui fica o que só existe na ficha: local de saída, loja e telefone do fornecedor, FOB/EXW, embalagem, capacidade, energia, container e impostos.",
  "productSheet.complete": "Ficha mestre completa",
  "productSheet.partial": "Ficha mestre: faltam {n} item(ns)",
  "productSheet.none": "Sem ficha mestre",
  "productSheet.missing": "Faltam: {fields}",
  "productSheet.save": "Salvar ficha mestre",
  "productSheet.saved": "Ficha mestre salva.",
  "productSheet.savedPartial": "Ficha mestre salva; faltam: {fields}.",
  "productSheet.photos": "Fotos da ficha no cadastro: {n} de 5.",
  "productSheet.photosHint":
    "As 5 fotos da ficha ficam no card Fotos deste produto (balança, régua, lado, ângulo e original). Pedidos e Pre-orders deste produto não precisam delas de novo.",
  "productSheet.adopt": "Atualizar cadastro do produto com esta ficha",
  "productSheet.adoptHint":
    "Copia os campos preenchidos desta ficha para a ficha mestre do produto (campos em branco não apagam o que o cadastro já tem); os próximos pedidos e Pre-orders nascem com os dados do produto (fornecedor e preço ficam como referência da Wellmix).",
  "productSheet.scheduleHint":
    "Início da produção, programações e o fechamento do container são definidos em cada pedido ou Pre-order; aqui fica só o container padrão do produto.",
  "productSheet.adopted": "Cadastro do produto atualizado com esta ficha.",
  "sheet.prefilledNotice.master":
    "Ficha preenchida com a ficha mestre do produto (cadastro). Confira e ajuste o que for desta compra.",
  "sheet.prefilled.master": "Ficha mestre do produto trazida do cadastro.",
  "productSheet.column": "Ficha mestre",
  "productSheet.badge.complete": "Completa",
  "productSheet.badge.partial": "Parcial",
  "productSheet.badge.none": "—",
  "productSheet.error.no_product":
    "Esta ficha não está ligada a um produto do catálogo.",
  "productSheet.supplierFromRegistration":
    "Fornecedor: {name}. Escolhido no cadastro, acima.",
  "productSheet.supplierMissing":
    "Nenhum fornecedor escolhido no cadastro, acima.",
  "productSheet.supplierChange": "Ir para o cadastro",
};

export const en: Record<keyof typeof pt, string> = {
  "productSheet.title": "Product purchase sheet (master)",
  "productSheet.hint":
    "Orders and quotes for this product start with its data (carton, dimensions, weights, packaging, color, material, NCM) and with the catalog photos. Supplier, price, currency, MOQ, carton, dimensions, weights, color, material and notes are filled only in the registration above. This sheet keeps what exists only here: place of departure, supplier store and phone, FOB/EXW, packaging, capacity, power, container and taxes.",
  "productSheet.complete": "Master sheet complete",
  "productSheet.partial": "Master sheet: {n} item(s) missing",
  "productSheet.none": "No master sheet",
  "productSheet.missing": "Missing: {fields}",
  "productSheet.save": "Save master sheet",
  "productSheet.saved": "Master sheet saved.",
  "productSheet.savedPartial": "Master sheet saved; missing: {fields}.",
  "productSheet.photos": "Sheet photos in the record: {n} of 5.",
  "productSheet.photosHint":
    "The 5 sheet photos live in this product's Photos card (scale, ruler, side, angle and original). Orders and quotes for this product do not need them again.",
  "productSheet.adopt": "Update the product record with this sheet",
  "productSheet.adoptHint":
    "Copies this sheet's filled fields into the product's master sheet (blank fields do not erase what the record already has); the next orders and quotes start with the product data (supplier and price stay as Wellmix's reference).",
  "productSheet.scheduleHint":
    "Production start, shipments and container fill are set on each order or quote; only the product's default container lives here.",
  "productSheet.adopted": "Product record updated with this sheet.",
  "sheet.prefilledNotice.master":
    "Sheet pre-filled from the product's master sheet (catalog). Review and adjust what belongs to this purchase.",
  "sheet.prefilled.master": "Product master sheet brought from the catalog.",
  "productSheet.column": "Master sheet",
  "productSheet.badge.complete": "Complete",
  "productSheet.badge.partial": "Partial",
  "productSheet.badge.none": "—",
  "productSheet.error.no_product":
    "This sheet is not linked to a catalog product.",
  "productSheet.supplierFromRegistration":
    "Supplier: {name}. Chosen in the registration above.",
  "productSheet.supplierMissing":
    "No supplier chosen in the registration above.",
  "productSheet.supplierChange": "Go to the registration",
};

export const zh: Record<keyof typeof pt, string> = {
  "productSheet.title": "产品采购单（主档）",
  "productSheet.hint":
    "该产品的订单和报价会带上它的数据（外箱、尺寸、重量、包装、颜色、材质、NCM）以及产品照片。供应商、价格、币种、起订量、外箱、尺寸、重量、颜色、材质和备注只在上方的产品资料中填写。此表只保留这里独有的内容：发货地、供应商店铺和电话、FOB/EXW、包装、容量、供电、集装箱和税费。",
  "productSheet.complete": "主档采购单已完整",
  "productSheet.partial": "主档采购单：缺 {n} 项",
  "productSheet.none": "尚无主档采购单",
  "productSheet.missing": "缺少：{fields}",
  "productSheet.save": "保存主档采购单",
  "productSheet.saved": "主档采购单已保存。",
  "productSheet.savedPartial": "主档采购单已保存；缺少：{fields}。",
  "productSheet.photos": "档案中的采购单照片：{n}/5。",
  "productSheet.photosHint":
    "采购单的 5 张照片放在本产品的“照片”卡片中（称重、带尺、侧面、其他角度、原始）。该产品的订单和报价无需再次上传。",
  "productSheet.adopt": "用此采购单更新产品主档",
  "productSheet.adoptHint":
    "将此采购单中已填写的字段复制到产品主档（空白字段不会清除主档已有内容）；后续订单和报价将以产品数据预填（供应商和价格仅作为 Wellmix 的参考）。",
  "productSheet.scheduleHint":
    "生产开始日期、批次和集装箱凑整在每个订单或报价中填写；这里只保留产品的默认集装箱。",
  "productSheet.adopted": "产品主档已按此采购单更新。",
  "sheet.prefilledNotice.master":
    "已用产品主档（产品库）预填采购单，请核对并调整本次采购的内容。",
  "sheet.prefilled.master": "已带入产品主档采购单。",
  "productSheet.column": "主档采购单",
  "productSheet.badge.complete": "完整",
  "productSheet.badge.partial": "部分",
  "productSheet.badge.none": "—",
  "productSheet.error.no_product": "此采购单未关联产品库中的产品。",
  "productSheet.supplierFromRegistration":
    "供应商：{name}。在上方的产品资料中选择。",
  "productSheet.supplierMissing": "上方的产品资料中尚未选择供应商。",
  "productSheet.supplierChange": "前往产品资料",
};
