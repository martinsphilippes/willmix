/**
 * Dicionário do módulo "selection-packing": embalagens e variações do item
 * escolhido na Seleção de itens (dono, 26/11/2026; docs/SUPPLIER_REQUESTS.md,
 * "Embalagens e variações"): "Alterar" a Qtd/caixa, novas embalagens, a
 * tabela pai como opção, a matriz variação × embalagem, o Mix de cores, a
 * arte de exemplo e a cotação de cada combinação. Mesmas chaves em pt, en e zh.
 */
export const pt = {
  "packing.weight.col.carton": "Peso/caixa",
  "packing.weight.col.pack": "Peso/emb.",
  "packing.weight.kind.gross": "bruto",
  "packing.weight.kind.net": "líquido",
  "packing.weight.value": "{kg} kg",
  "packing.weight.book": "Book: {kg} kg",
  "packing.weight.hint":
    "Peso da caixa master: o peso por peça do Book × as peças da caixa. Vale o peso bruto quando o item tem; sem ele, o líquido.",
  "packing.weight.over": "Acima do limite de {limit} kg por caixa.",
  "packing.weight.alert":
    "A caixa master pesa {kg} kg ({kind}), acima do limite de {limit} kg por caixa das Configurações. Reduza a Qtd/caixa para facilitar o carregamento.",
  "packing.weight.blocked":
    "A caixa master pesa {kg} kg ({kind}), acima do limite de {limit} kg por caixa das Configurações. A escolha só é gravada com a caixa dentro do limite: reduza a Qtd/caixa pelo botão Alterar.",
  "packing.weight.result.carton.gross": "Peso bruto por caixa",
  "packing.weight.result.carton.net": "Peso líquido por caixa",
  "packing.weight.result.total.gross": "Peso bruto",
  "packing.weight.result.total.net": "Peso líquido",
  "packing.weight.setting.limit": "Peso máximo da caixa master (kg)",
  "packing.weight.setting.limitHint":
    "Na Seleção de itens, o peso de cada caixa master (peso bruto por peça × peças da caixa; sem o bruto, o líquido) é comparado com este limite. Em branco: sem limite.",
  "packing.weight.setting.mode": "Caixa acima do peso máximo",
  "packing.weight.setting.modeHint":
    "Alerta: a caixa fica em vermelho e a escolha pode ser gravada. Impedimento: a escolha não é gravada enquanto a caixa passar do limite.",
  "packing.weight.setting.mode.alert": "Alerta (vermelho)",
  "packing.weight.setting.mode.block": "Impedimento (não grava)",
  "settings.error.carton_weight_limit_invalid":
    "Peso máximo da caixa master: um número maior que zero, até 1000 kg, ou em branco (sem limite).",
  "supplierRequests.error.selection_carton_weight":
    "A caixa master do item escolhido passa do peso máximo por caixa das Configurações. Reduza a Qtd/caixa pelo botão Alterar e grave de novo.",
  "packing.alter": "Alterar",
  "packing.alterHint":
    "A mesma caixa master com outra quantidade de peças: o CBM acompanha na proporção (CBM × nova Qtd/caixa ÷ Qtd/caixa do Book).",
  "packing.altered.title": "Caixa alterada",
  "packing.undo": "Desfazer a alteração",
  "packing.add": "Embalagem",
  "packing.addHint":
    "Nova embalagem com várias peças: o preço multiplica pela Qtd/Embalagem e a Qtd/caixa e o MOQ dividem por ela (MOQ para cima).",
  "packing.packs.title": "Novas embalagens",
  "packing.col.units": "Qtd/Embalagem",
  "packing.remove": "Tirar esta embalagem",
  "packing.packName": "Embalagem com {n} peças",
  "packing.parent.altered":
    "A caixa alterada ({n} peças por caixa) também é uma opção de embalagem",
  "packing.parent.item":
    "O item escolhido (unitário) também é uma opção de embalagem",
  "packing.error.units": "Use 2 peças ou mais por embalagem.",
  "packing.error.divide": "{n} não divide a Qtd/caixa ({carton}).",
  "packing.error.repeat": "Esta embalagem já está na lista.",
  "packing.error.carton": "Digite a Qtd/caixa em peças (número inteiro).",
  "packing.option.unit": "Unitária",
  "packing.option.pack": "Emb. {n} pç",
  "packing.option.perCarton": "{n} por caixa",
  "packing.mix": "Mix de cores",
  "packing.mixHint":
    "Cores sortidas na mesma embalagem: uma imagem por embalagem. Cada variação continua sendo uma Pre-order.",
  "packing.variation.add": "Variação",
  "selection.artBrief.title": "Briefing da arte para a agência",
  "selection.artBrief.hint":
    "O que a agência precisa saber para desenvolver a arte final deste produto: estilo, referências, textos, selos, o que evitar. A agência lê no passo Embalagem do pedido, junto com o die cut e a foto em alta do fornecedor.",
  "selection.artBrief.placeholder":
    "Ex.: arte no padrão da família, logo Wellmix na frente, foto do produto em uso...",
  "packing.variation.placeholder": "Nome da variação (ex.: Preto fosco)",
  "packing.variation.remove": "Tirar esta variação",
  "packing.variation.custom": "digitada",
  "packing.variation.repeat": "Variação repetida.",
  "packing.variations.hint":
    "Uma linha por variação (as cores do Book e as digitadas) e uma coluna por embalagem. Cada combinação vira uma Pre-order separada. As caixas saem da divisão igual; digite as de uma combinação para mudar só ela.",
  "packing.count": "{n} combinação(ões): {n} Pre-order(s) ao gravar",
  "packing.cell.cartonsOf": "Caixas de {combo}",
  "packing.cell.units": "{n} emb.",
  "packing.cell.pieces": "{n} pç",
  "packing.art": "Arte",
  "packing.art.add": "Carregar a arte de exemplo de {combo}",
  "packing.art.remove": "Tirar a arte",
  "packing.art.row": "Arte de cada embalagem",
  "packing.art.uploading": "Enviando…",
  "packing.art.failed": "A imagem não foi enviada",
  "packing.combo": "{variation} · {pack}",
  "packing.unitOnly": "Item como está no Book",
  "packing.bookCarton": "Book: {n}",
  "packing.price.col": "Preço/peça",
  "packing.price.hint":
    "Preço por peça desta variação, na moeda do Book. Em branco, vale o do Book ({price}). As embalagens multiplicam pelo número de peças.",
  "packing.price.of": "Preço por peça de {variation}",
  "packing.price.error": "Digite o preço só com números (ex.: 10,80).",
  "packing.pantone.col": "Pantone",
  "packing.pantone.hint":
    "Pantone da variação: o Supplier vê na Pre-order e vai para o Pantone do produto no Cadastrar produto.",
  "packing.pantone.of": "Pantone de {variation}",
  "packing.pantone.placeholder": "Ex.: 286 C",
  "packing.display.label": "Peças no display",
  "packing.display.hint":
    "Quantas peças vão em cada display; em branco, sem display. Vai para o Cadastrar produto.",
  "supplierRequests.error.selection_pack_carton":
    "A Qtd/caixa alterada tem de ser um número inteiro de peças.",
  "supplierRequests.error.selection_pack_units":
    "Cada nova embalagem precisa de 2 peças ou mais.",
  "supplierRequests.error.selection_pack_divide":
    "A Qtd/Embalagem precisa dividir a Qtd/caixa final. Confira as novas embalagens e grave de novo.",
  "supplierRequests.error.selection_pack_repeat":
    "Há duas embalagens com a mesma Qtd/Embalagem. Tire uma e grave de novo.",
  "supplierRequests.error.selection_pack_many":
    "Embalagens ou variações demais: até 10 embalagens, 30 variações e 60 combinações por escolha.",
  "supplierRequests.error.selection_variation_repeat":
    "Há duas variações com o mesmo nome. Tire uma e grave de novo.",
  "supplierRequests.selection.toStrategy":
    "Book enviado pelo parceiro: {n} combinação(ões) foram para a Estratégia de compra como compra para estoque (Estoque Wellmix), com o parceiro já marcado.",
  "supplierRequests.selection.toStrategyLink": "Abrir a Estratégia de compra",
  "supplierRequests.selection.inStrategy": "Na Estratégia de compra",
  "supplierRequests.variant.title": "Variação e embalagem",
  "supplierRequests.variant.unit": "Unitária ({m} peças por caixa)",
  "supplierRequests.variant.pack":
    "Embalagem com {n} peças ({m} embalagens por caixa)",
  "supplierRequests.variant.mix": "Mix de cores",
  "supplierRequests.variant.unitsNote":
    "Nesta Pre-order, a quantidade, o mínimo, o preço e a caixa contam embalagens: 1 embalagem = {n} peças.",
  "supplierRequests.variant.art": "Arte de exemplo do SKU",
  "supplierRequests.variant.artHint":
    "Imagem de exemplo enviada pela Wellmix: mostra o SKU que está sendo considerado, não é foto de amostra.",
  "supplierRequests.variant.artMix":
    "Arte de exemplo da embalagem (Mix de cores)",
  "supplierRequests.variant.noArt": "Sem arte de exemplo nesta combinação",
  "supplierRequests.variant.custom": "Variação digitada na Seleção",
  "supplierRequests.variant.f.variation": "Variação",
  "supplierRequests.variant.f.pack": "Embalagem",
  "supplierRequests.variant.f.carton": "Caixa master",
  "supplierRequests.variant.f.cbm": "CBM da caixa",
  "supplierRequests.variant.f.price": "Preço",
  "supplierRequests.variant.f.moq": "Pedido mínimo",
  "supplierRequests.variant.f.quantity": "Quantidade",
  "supplierRequests.variant.cartonPieces": "{n} peças por caixa",
  "supplierRequests.variant.altered":
    "Caixa alterada na Seleção (no Book: {n} peças por caixa)",
  "supplierRequests.variant.cbmValue": "{v} m³",
  "supplierRequests.variant.cbmAltered":
    "No Book: {v} m³ (CBM × {to} ÷ {from})",
  "supplierRequests.variant.pricePack": "{p} por embalagem",
  "supplierRequests.variant.pricePiece": "{p} por peça",
  "supplierRequests.variant.priceFrom": "{p} por peça × {n} peças",
  "supplierRequests.variant.packs": "{n} embalagens",
  "supplierRequests.variant.piecesParen": "({n} peças)",
  "supplierRequests.variant.cartons": "{n} caixas master",
  "supplierRequests.variant.col.packs": "Embalagens",
  "supplierRequests.variant.col.cartons": "Caixas master",
  "supplierRequests.variant.label.price": "Preço/embalagem ({n} pç)",
  "supplierRequests.variant.label.moq": "Mínimo (embalagens)",
  "supplierRequests.variant.label.master": "Embalagens por caixa master",
  "supplierRequests.variant.label.net": "Peso líquido por embalagem (kg)",
  "supplierRequests.variant.label.gross": "Peso bruto por embalagem (kg)",
  "supplierRequests.table.set.col.piecesPerSet": "Peças por set",
  "supplierRequests.table.set.col.masterCartonQty": "Sets/caixa master",
  "supplierRequests.table.set.col.innerQty": "Sets/caixa interna",
  "supplierRequests.table.set.col.perRound": "Sets por programação",
  "supplierRequests.table.set.col.quantity": "Total de sets",
  "supplierRequests.table.set.unit": "sets",
  "supplierRequests.table.set.price": "Preço por set",
  "supplierRequests.table.set.moq": "Pedido mínimo (sets)",
  "supplierRequests.table.col.photoMarketing": "Foto Marketing",
};

export const en: Record<keyof typeof pt, string> = {
  "packing.weight.col.carton": "Weight/carton",
  "packing.weight.col.pack": "Weight/pack",
  "packing.weight.kind.gross": "gross",
  "packing.weight.kind.net": "net",
  "packing.weight.value": "{kg} kg",
  "packing.weight.book": "Book: {kg} kg",
  "packing.weight.hint":
    "Master carton weight: the Book weight per piece × the pieces in the carton. The gross weight is used when the item has it; otherwise, the net weight.",
  "packing.weight.over": "Above the limit of {limit} kg per carton.",
  "packing.weight.alert":
    "The master carton weighs {kg} kg ({kind}), above the limit of {limit} kg per carton set in Settings. Reduce the Qty/carton to make loading easier.",
  "packing.weight.blocked":
    "The master carton weighs {kg} kg ({kind}), above the limit of {limit} kg per carton set in Settings. The choice is only saved with the carton within the limit: reduce the Qty/carton with the Change button.",
  "packing.weight.result.carton.gross": "Gross weight per carton",
  "packing.weight.result.carton.net": "Net weight per carton",
  "packing.weight.result.total.gross": "Gross weight",
  "packing.weight.result.total.net": "Net weight",
  "packing.weight.setting.limit": "Maximum master carton weight (kg)",
  "packing.weight.setting.limitHint":
    "In Item selection, the weight of each master carton (gross weight per piece × pieces in the carton; without the gross weight, the net weight) is compared with this limit. Blank: no limit.",
  "packing.weight.setting.mode": "Carton above the maximum weight",
  "packing.weight.setting.modeHint":
    "Alert: the carton is shown in red and the choice can be saved. Block: the choice is not saved while the carton is above the limit.",
  "packing.weight.setting.mode.alert": "Alert (red)",
  "packing.weight.setting.mode.block": "Block (does not save)",
  "settings.error.carton_weight_limit_invalid":
    "Maximum master carton weight: a number greater than zero, up to 1000 kg, or blank (no limit).",
  "supplierRequests.error.selection_carton_weight":
    "The master carton of the chosen item is above the maximum carton weight set in Settings. Reduce the Qty/carton with the Change button and save again.",
  "packing.alter": "Change",
  "packing.alterHint":
    "The same master carton with another quantity of pieces: the CBM follows proportionally (CBM × new Qty/carton ÷ Book Qty/carton).",
  "packing.altered.title": "Changed carton",
  "packing.undo": "Undo the change",
  "packing.add": "Package",
  "packing.addHint":
    "New package with several pieces: the price is multiplied by the Qty/Package and the Qty/carton and MOQ are divided by it (MOQ rounded up).",
  "packing.packs.title": "New packages",
  "packing.col.units": "Qty/Package",
  "packing.remove": "Remove this package",
  "packing.packName": "Package of {n} pieces",
  "packing.parent.altered":
    "The changed carton ({n} pieces per carton) is also a package option",
  "packing.parent.item": "The chosen item (single) is also a package option",
  "packing.error.units": "Use 2 or more pieces per package.",
  "packing.error.divide": "{n} does not divide the Qty/carton ({carton}).",
  "packing.error.repeat": "This package is already on the list.",
  "packing.error.carton": "Enter the Qty/carton in pieces (whole number).",
  "packing.option.unit": "Single",
  "packing.option.pack": "Pack of {n}",
  "packing.option.perCarton": "{n} per carton",
  "packing.mix": "Color mix",
  "packing.mixHint":
    "Assorted colors in the same package: one image per package. Each variation is still a Pre-order.",
  "packing.variation.add": "Variation",
  "selection.artBrief.title": "Artwork brief for the agency",
  "selection.artBrief.hint":
    "What the agency needs to know to develop this product's final artwork: style, references, texts, seals, what to avoid. The agency reads it in the order's Packaging step, together with the supplier's die cut and high-resolution photo.",
  "selection.artBrief.placeholder":
    "E.g.: artwork in the family's standard, Wellmix logo on the front, product photo in use...",
  "packing.variation.placeholder": "Variation name (e.g. Matte black)",
  "packing.variation.remove": "Remove this variation",
  "packing.variation.custom": "typed",
  "packing.variation.repeat": "Repeated variation.",
  "packing.variations.hint":
    "One row per variation (the Book colors and the typed ones) and one column per package. Each combination becomes a separate Pre-order. Cartons come from the even split; type those of a combination to change only it.",
  "packing.count": "{n} combination(s): {n} Pre-order(ies) on save",
  "packing.cell.cartonsOf": "Cartons of {combo}",
  "packing.cell.units": "{n} pkg",
  "packing.cell.pieces": "{n} pcs",
  "packing.art": "Artwork",
  "packing.art.add": "Upload the sample artwork of {combo}",
  "packing.art.remove": "Remove the artwork",
  "packing.art.row": "Artwork of each package",
  "packing.art.uploading": "Uploading…",
  "packing.art.failed": "The image was not uploaded",
  "packing.combo": "{variation} · {pack}",
  "packing.unitOnly": "Item as in the Book",
  "packing.bookCarton": "Book: {n}",
  "packing.price.col": "Price/piece",
  "packing.price.hint":
    "Price per piece for this variation, in the Book currency. Blank uses the Book price ({price}). Packs multiply by the number of pieces.",
  "packing.price.of": "Price per piece of {variation}",
  "packing.price.error": "Type the price using numbers only (e.g. 10.80).",
  "packing.pantone.col": "Pantone",
  "packing.pantone.hint":
    "Pantone of the variation: the Supplier sees it in the Pre-order and it fills the product's Pantone in Register product.",
  "packing.pantone.of": "Pantone of {variation}",
  "packing.pantone.placeholder": "E.g. 286 C",
  "packing.display.label": "Pieces per display",
  "packing.display.hint":
    "How many pieces go in each display; blank means no display. Goes to product registration.",
  "supplierRequests.error.selection_pack_carton":
    "The changed Qty/carton must be a whole number of pieces.",
  "supplierRequests.error.selection_pack_units":
    "Each new package needs 2 or more pieces.",
  "supplierRequests.error.selection_pack_divide":
    "The Qty/Package must divide the final Qty/carton. Check the new packages and save again.",
  "supplierRequests.error.selection_pack_repeat":
    "Two packages have the same Qty/Package. Remove one and save again.",
  "supplierRequests.error.selection_pack_many":
    "Too many packages or variations: up to 10 packages, 30 variations and 60 combinations per choice.",
  "supplierRequests.error.selection_variation_repeat":
    "Two variations have the same name. Remove one and save again.",
  "supplierRequests.selection.toStrategy":
    "Book sent by the partner: {n} combination(s) went to the Purchase strategy as a stock purchase (Estoque Wellmix), with the partner already marked.",
  "supplierRequests.selection.toStrategyLink": "Open the Purchase strategy",
  "supplierRequests.selection.inStrategy": "In the Purchase strategy",
  "supplierRequests.variant.title": "Variation and package",
  "supplierRequests.variant.unit": "Single ({m} pieces per carton)",
  "supplierRequests.variant.pack":
    "Package of {n} pieces ({m} packages per carton)",
  "supplierRequests.variant.mix": "Color mix",
  "supplierRequests.variant.unitsNote":
    "In this Pre-order, quantity, minimum, price and carton count packages: 1 package = {n} pieces.",
  "supplierRequests.variant.art": "SKU sample artwork",
  "supplierRequests.variant.artHint":
    "Sample image sent by Wellmix: it shows the SKU being considered, it is not a sample photo.",
  "supplierRequests.variant.artMix": "Package sample artwork (color mix)",
  "supplierRequests.variant.noArt": "No sample artwork for this combination",
  "supplierRequests.variant.custom": "Variation typed in the Selection",
  "supplierRequests.variant.f.variation": "Variation",
  "supplierRequests.variant.f.pack": "Package",
  "supplierRequests.variant.f.carton": "Master carton",
  "supplierRequests.variant.f.cbm": "Carton CBM",
  "supplierRequests.variant.f.price": "Price",
  "supplierRequests.variant.f.moq": "Minimum order",
  "supplierRequests.variant.f.quantity": "Quantity",
  "supplierRequests.variant.cartonPieces": "{n} pieces per carton",
  "supplierRequests.variant.altered":
    "Carton changed in the Selection (Book: {n} pieces per carton)",
  "supplierRequests.variant.cbmValue": "{v} m³",
  "supplierRequests.variant.cbmAltered": "Book: {v} m³ (CBM × {to} ÷ {from})",
  "supplierRequests.variant.pricePack": "{p} per package",
  "supplierRequests.variant.pricePiece": "{p} per piece",
  "supplierRequests.variant.priceFrom": "{p} per piece × {n} pieces",
  "supplierRequests.variant.packs": "{n} packages",
  "supplierRequests.variant.piecesParen": "({n} pieces)",
  "supplierRequests.variant.cartons": "{n} master cartons",
  "supplierRequests.variant.col.packs": "Packages",
  "supplierRequests.variant.col.cartons": "Master cartons",
  "supplierRequests.variant.label.price": "Price/package ({n} pcs)",
  "supplierRequests.variant.label.moq": "Minimum (packages)",
  "supplierRequests.variant.label.master": "Packages per master carton",
  "supplierRequests.variant.label.net": "Net weight per package (kg)",
  "supplierRequests.variant.label.gross": "Gross weight per package (kg)",
  "supplierRequests.table.set.col.piecesPerSet": "Pieces per set",
  "supplierRequests.table.set.col.masterCartonQty": "Sets/master carton",
  "supplierRequests.table.set.col.innerQty": "Sets/inner box",
  "supplierRequests.table.set.col.perRound": "Sets per round",
  "supplierRequests.table.set.col.quantity": "Total sets",
  "supplierRequests.table.set.unit": "sets",
  "supplierRequests.table.set.price": "Price per set",
  "supplierRequests.table.set.moq": "Minimum order (sets)",
  "supplierRequests.table.col.photoMarketing": "Marketing photo",
};

export const zh: Record<keyof typeof pt, string> = {
  "packing.weight.col.carton": "每箱重量",
  "packing.weight.col.pack": "每包重量",
  "packing.weight.kind.gross": "毛重",
  "packing.weight.kind.net": "净重",
  "packing.weight.value": "{kg} kg",
  "packing.weight.book": "Book：{kg} kg",
  "packing.weight.hint":
    "外箱重量：Book 的单件重量 × 每箱件数。有毛重时用毛重；没有则用净重。",
  "packing.weight.over": "超过每箱 {limit} kg 的上限。",
  "packing.weight.alert":
    "外箱重 {kg} kg（{kind}），超过设置中每箱 {limit} kg 的上限。请减少每箱数量，便于装柜。",
  "packing.weight.blocked":
    "外箱重 {kg} kg（{kind}），超过设置中每箱 {limit} kg 的上限。外箱在上限内才能保存选择：请用“修改”按钮减少每箱数量。",
  "packing.weight.result.carton.gross": "每箱毛重",
  "packing.weight.result.carton.net": "每箱净重",
  "packing.weight.result.total.gross": "毛重",
  "packing.weight.result.total.net": "净重",
  "packing.weight.setting.limit": "外箱最大重量 (kg)",
  "packing.weight.setting.limitHint":
    "在选品中，每个外箱的重量（单件毛重 × 每箱件数；没有毛重时用净重）与此上限比较。留空：不限。",
  "packing.weight.setting.mode": "外箱超过最大重量时",
  "packing.weight.setting.modeHint":
    "提醒：外箱显示为红色，仍可保存选择。禁止：外箱超过上限时不能保存选择。",
  "packing.weight.setting.mode.alert": "提醒（红色）",
  "packing.weight.setting.mode.block": "禁止（不保存）",
  "settings.error.carton_weight_limit_invalid":
    "外箱最大重量：大于零、不超过 1000 kg 的数字，或留空（不限）。",
  "supplierRequests.error.selection_carton_weight":
    "所选条目的外箱超过设置中的每箱最大重量。请用“修改”按钮减少每箱数量后重新保存。",
  "packing.alter": "修改",
  "packing.alterHint":
    "同一外箱装不同件数：CBM 按比例变化（CBM × 新每箱数量 ÷ Book 每箱数量）。",
  "packing.altered.title": "修改后的外箱",
  "packing.undo": "撤销修改",
  "packing.add": "包装",
  "packing.addHint":
    "多件一包的新包装：价格乘以每包数量，每箱数量和 MOQ 除以它（MOQ 向上取整）。",
  "packing.packs.title": "新包装",
  "packing.col.units": "每包数量",
  "packing.remove": "删除此包装",
  "packing.packName": "{n} 件装",
  "packing.parent.altered": "修改后的外箱（每箱 {n} 件）也是一个包装选项",
  "packing.parent.item": "选中的产品（单件）也是一个包装选项",
  "packing.error.units": "每包至少 2 件。",
  "packing.error.divide": "{n} 不能整除每箱数量（{carton}）。",
  "packing.error.repeat": "此包装已在列表中。",
  "packing.error.carton": "请输入每箱件数（整数）。",
  "packing.option.unit": "单件",
  "packing.option.pack": "{n} 件装",
  "packing.option.perCarton": "每箱 {n}",
  "packing.mix": "混色",
  "packing.mixHint":
    "同一包装内混合颜色：每个包装一张图片。每个变体仍是一个报价。",
  "packing.variation.add": "变体",
  "selection.artBrief.title": "给设计公司的设计简报",
  "selection.artBrief.hint":
    "设计公司制作本产品最终设计稿需要知道的内容：风格、参考、文字、标志、需避免的事项。设计公司在订单的包装步骤中阅读，并结合供应商的刀模图和高清照片。",
  "selection.artBrief.placeholder":
    "例如：按品类标准设计，正面印 Wellmix 标志，产品使用场景照片……",
  "packing.variation.placeholder": "变体名称（例如：哑光黑）",
  "packing.variation.remove": "删除此变体",
  "packing.variation.custom": "手动输入",
  "packing.variation.repeat": "变体重复。",
  "packing.variations.hint":
    "每个变体一行（Book 的颜色和手动输入的），每个包装一列。每个组合成为一个单独的报价。箱数按平均分配；输入某个组合的箱数只改变该组合。",
  "packing.count": "{n} 个组合：保存时生成 {n} 个报价",
  "packing.cell.cartonsOf": "{combo} 的箱数",
  "packing.cell.units": "{n} 包",
  "packing.cell.pieces": "{n} 件",
  "packing.art": "图稿",
  "packing.art.add": "上传 {combo} 的示例图稿",
  "packing.art.remove": "删除图稿",
  "packing.art.row": "每个包装的图稿",
  "packing.art.uploading": "上传中…",
  "packing.art.failed": "图片未上传",
  "packing.combo": "{variation} · {pack}",
  "packing.unitOnly": "Book 中的原样产品",
  "packing.bookCarton": "Book：{n}",
  "packing.price.col": "单价/件",
  "packing.price.hint":
    "该变体的每件价格（Book 的币种）。留空则使用 Book 价格（{price}）。包装按件数相乘。",
  "packing.price.of": "{variation} 的每件价格",
  "packing.price.error": "请只输入数字（例如 10.80）。",
  "packing.pantone.col": "潘通色号",
  "packing.pantone.hint":
    "该变体的潘通色号：供应商在 Pre-order 中可见，并在产品登记中填入产品的潘通色号。",
  "packing.pantone.of": "{variation} 的潘通色号",
  "packing.pantone.placeholder": "例如 286 C",
  "packing.display.label": "每展示盒件数",
  "packing.display.hint":
    "每个展示盒的件数；留空表示没有展示盒。会带到产品登记。",
  "supplierRequests.error.selection_pack_carton":
    "修改后的每箱数量必须是整数件。",
  "supplierRequests.error.selection_pack_units": "每个新包装至少需要 2 件。",
  "supplierRequests.error.selection_pack_divide":
    "每包数量必须能整除最终的每箱数量。请检查新包装后重新保存。",
  "supplierRequests.error.selection_pack_repeat":
    "有两个包装的每包数量相同。删除一个后重新保存。",
  "supplierRequests.error.selection_pack_many":
    "包装或变体过多：每次选择最多 10 个包装、30 个变体和 60 个组合。",
  "supplierRequests.error.selection_variation_repeat":
    "有两个变体名称相同。删除一个后重新保存。",
  "supplierRequests.selection.toStrategy":
    "合作伙伴发送的 Book：{n} 个组合已作为库存采购（Estoque Wellmix）进入采购策略，合作伙伴已默认选中。",
  "supplierRequests.selection.toStrategyLink": "打开采购策略",
  "supplierRequests.selection.inStrategy": "在采购策略中",
  "supplierRequests.variant.title": "变体和包装",
  "supplierRequests.variant.unit": "单件（每箱 {m} 件）",
  "supplierRequests.variant.pack": "{n} 件装（每箱 {m} 包）",
  "supplierRequests.variant.mix": "混色",
  "supplierRequests.variant.unitsNote":
    "本报价中的数量、最小起订量、价格和外箱均按包计：1 包 = {n} 件。",
  "supplierRequests.variant.art": "SKU 示例图稿",
  "supplierRequests.variant.artHint":
    "Wellmix 发送的示例图片：显示正在考虑的 SKU，不是样品照片。",
  "supplierRequests.variant.artMix": "包装示例图稿（混色）",
  "supplierRequests.variant.noArt": "此组合没有示例图稿",
  "supplierRequests.variant.custom": "在选品中输入的变体",
  "supplierRequests.variant.f.variation": "变体",
  "supplierRequests.variant.f.pack": "包装",
  "supplierRequests.variant.f.carton": "外箱",
  "supplierRequests.variant.f.cbm": "外箱 CBM",
  "supplierRequests.variant.f.price": "价格",
  "supplierRequests.variant.f.moq": "最小起订量",
  "supplierRequests.variant.f.quantity": "数量",
  "supplierRequests.variant.cartonPieces": "每箱 {n} 件",
  "supplierRequests.variant.altered": "外箱已在选品中修改（Book：每箱 {n} 件）",
  "supplierRequests.variant.cbmValue": "{v} m³",
  "supplierRequests.variant.cbmAltered": "Book：{v} m³（CBM × {to} ÷ {from}）",
  "supplierRequests.variant.pricePack": "每包 {p}",
  "supplierRequests.variant.pricePiece": "每件 {p}",
  "supplierRequests.variant.priceFrom": "每件 {p} × {n} 件",
  "supplierRequests.variant.packs": "{n} 包",
  "supplierRequests.variant.piecesParen": "（{n} 件）",
  "supplierRequests.variant.cartons": "{n} 个外箱",
  "supplierRequests.variant.col.packs": "包数",
  "supplierRequests.variant.col.cartons": "外箱数",
  "supplierRequests.variant.label.price": "每包价格（{n} 件）",
  "supplierRequests.variant.label.moq": "最低起订量（包）",
  "supplierRequests.variant.label.master": "每外箱包数",
  "supplierRequests.variant.label.net": "每包净重（kg）",
  "supplierRequests.variant.label.gross": "每包毛重（kg）",
  "supplierRequests.table.set.col.piecesPerSet": "每套件数",
  "supplierRequests.table.set.col.masterCartonQty": "每外箱套数",
  "supplierRequests.table.set.col.innerQty": "每内盒套数",
  "supplierRequests.table.set.col.perRound": "每批套数",
  "supplierRequests.table.set.col.quantity": "总套数",
  "supplierRequests.table.set.unit": "套",
  "supplierRequests.table.set.price": "每套价格",
  "supplierRequests.table.set.moq": "最小起订量（套）",
  "supplierRequests.table.col.photoMarketing": "营销图片",
};
