/**
 * Regras pela Família (dono, 03/12/2026): Cadastros → Famílias,
 * `/app/registry/family`, com o checklist da Preparação, as certificações
 * obrigatórias, a agência de arte e os prompts de IA de cada família. Mesmas
 * chaves em pt, en e zh.
 */
export const pt = {
  "registry.page.family.title": "Famílias",
  "registry.page.family.subtitle":
    "Cada família agrega uma ou mais Categorias do grupo do Sankhya e é o que o portal usa: Trade Sales, book, Pre-order, parceiros e Solicitação de Booking. As regras de cada família valem para todos os produtos dela.",
  "familyRules.col.family": "Família",
  "familyRules.col.groups": "Grupos",
  "familyRules.col.attributes": "Atributos obrigatórios",
  "familyRules.col.validationRules": "Regras de validação",
  "familyRules.col.prompts": "Prompts",
  "familyRules.col.status": "Situação",
  "familyRules.default": "Padrão",
  "familyRules.edit": "Editar regras",
  "familyRules.requirements.hintDefault":
    "Vazio volta ao checklist padrão (só a ficha de compra).",
  "familyRules.division.hint":
    "A divisão (analista responsável) é definida em Equipe Interna → Famílias e divisões.",
  "familyRules.refresh": "Atualizar do Sankhya",
  "familyRules.synced": "Categorias do grupo lidas de novo do Sankhya: {n}.",
  "familyRules.empty":
    "Nenhuma Categoria do grupo ainda. Elas vêm do Sankhya, pelo Atualizar do Sankhya.",
  "familyRules.active": "Ativa",
  "familyRules.inactive": "Inativa",
  "familyRules.error.family_not_found": "Família não encontrada.",
  // Página da família (dono, 06/12/2026): abas e um Salvar só.
  "familyRules.tabs.label": "Regras da família",
  "familyRules.tab.checklist": "Checklist da Preparação",
  "familyRules.tab.certAgency": "Certificações e agência",
  "familyRules.tab.ai": "IA",
  "familyRules.save": "Salvar regras",
  "familyRules.saveHint": "Um Salvar grava todas as abas.",
  "familyRules.col.categories": "Categorias do grupo",
  "familyRules.noCategories": "Nenhuma: não aparece nas escolhas de família.",
  "familyRules.new": "Nova família",
  "familyRules.create": "Criar família",
  "familyRules.name": "Nome",
  "familyRules.nameEn": "Nome em inglês",
  "familyRules.nameEnHint":
    "Usado na ficha Booking Request, que vai em inglês. Vazio usa o nome em português.",
  "familyRules.nameZh": "Nome em chinês",
  "familyRules.newHint":
    "Depois de criar, escolha as Categorias do grupo dela na tabela abaixo.",
  "familyRules.names": "Nome da família",
  "familyRules.created":
    "Família criada. Escolha as Categorias do grupo dela na tabela abaixo.",
  "familyRules.error.family_name_required": "Informe o nome da família.",
  "familyRules.error.family_name_taken": "Já existe uma família com esse nome.",
  "familyRules.error.category_not_found":
    "Uma das categorias não está mais no cadastro. Recarregue a página.",
  "familyRules.map.title": "Categorias do grupo (Sankhya)",
  "familyRules.map.hint":
    'A Categoria do grupo vem do Sankhya (o 1º nível acima dos grupos). Escolha a família de cada uma: a mudança vale na hora para as novas escolhas e para os pedidos que ainda não estão numa Solicitação de Booking. Com "-" (não usamos), a categoria fica sem família e sai das escolhas do portal, como se estivesse inativa.',
  "familyRules.map.category": "Categoria do grupo",
  "familyRules.map.review": "Nova: conferir a família",
  "familyRules.map.unused": "Não usamos",
  "familyRules.map.save": "Salvar categorias",
  "familyRules.map.saveHint": "Grava a família de todas as categorias.",
  "familyRules.map.saved": "Categorias que mudaram de família: {n}.",
  // Os Suppliers da Família (dono, 23/12/2026).
  "familyRules.col.suppliers": "Suppliers",
  "familyRules.col.supplierCount": "Qtd. de Suppliers",
  "familyRules.suppliers.hint":
    "Os Suppliers marcados são os convidados quando o portal busca fornecedor pela família: a cotação da reposição (os do país de origem do produto), o book do GP e o do produto novo da Trade Sales. É o mesmo vínculo da aba Famílias da ficha do parceiro.",
  "familyRules.suppliers.search":
    "Buscar Supplier por nome, código, cidade ou país",
  "familyRules.suppliers.selected": "Selecionados ({n})",
  "familyRules.suppliers.none": "Nenhum Supplier.",
  "familyRules.suppliers.noMatch": "Nenhum Supplier com esse nome.",
  "familyRules.suppliers.edit": "Suppliers da família {name}",
  "familyRules.suppliers.save": "Salvar Suppliers",
  "familyRules.suppliers.saved": "Suppliers da família {name} salvos.",
  "familyRules.suppliers.inactive": "Inativo",
  "familyRules.error.family_supplier_unknown":
    "Um dos Suppliers marcados não está mais ativo no cadastro. Recarregue a página e marque de novo.",
};

export const en: Record<keyof typeof pt, string> = {
  "registry.page.family.title": "Families",
  "registry.page.family.subtitle":
    "Each family brings together one or more Sankhya Group categories and is what the portal uses: Trade Sales, book, Pre-order, partners and Booking Request. Each family's rules apply to all its products.",
  "familyRules.col.family": "Family",
  "familyRules.col.groups": "Groups",
  "familyRules.col.attributes": "Required attributes",
  "familyRules.col.validationRules": "Validation rules",
  "familyRules.col.prompts": "Prompts",
  "familyRules.col.status": "Status",
  "familyRules.default": "Default",
  "familyRules.edit": "Edit rules",
  "familyRules.requirements.hintDefault":
    "Empty goes back to the default checklist (only the purchase sheet).",
  "familyRules.division.hint":
    "The division (responsible analyst) is set in Internal team → Families and divisions.",
  "familyRules.refresh": "Refresh from Sankhya",
  "familyRules.synced": "Group categories read again from Sankhya: {n}.",
  "familyRules.empty":
    "No Group category yet. They come from Sankhya, with Refresh from Sankhya.",
  "familyRules.active": "Active",
  "familyRules.inactive": "Inactive",
  "familyRules.error.family_not_found": "Family not found.",
  "familyRules.tabs.label": "Family rules",
  "familyRules.tab.checklist": "Preparation checklist",
  "familyRules.tab.certAgency": "Certifications and agency",
  "familyRules.tab.ai": "AI",
  "familyRules.save": "Save rules",
  "familyRules.saveHint": "One Save stores every tab.",
  "familyRules.col.categories": "Group categories",
  "familyRules.noCategories": "None: it does not show in the family choices.",
  "familyRules.new": "New family",
  "familyRules.create": "Create family",
  "familyRules.name": "Name",
  "familyRules.nameEn": "Name in English",
  "familyRules.nameEnHint":
    "Used in the Booking Request sheet, which is in English. Empty uses the Portuguese name.",
  "familyRules.nameZh": "Name in Chinese",
  "familyRules.newHint":
    "After creating it, choose its Group categories in the table below.",
  "familyRules.names": "Family name",
  "familyRules.created":
    "Family created. Choose its Group categories in the table below.",
  "familyRules.error.family_name_required": "Enter the family name.",
  "familyRules.error.family_name_taken":
    "There is already a family with that name.",
  "familyRules.error.category_not_found":
    "One of the categories is no longer in the registry. Reload the page.",
  "familyRules.map.title": "Group categories (Sankhya)",
  "familyRules.map.hint":
    'The Group category comes from Sankhya (the 1st level above the groups). Choose the family of each one: the change applies right away to new choices and to orders not yet in a Booking Request. With "-" (not used), the category has no family and leaves the choices in the portal, as if inactive.',
  "familyRules.map.category": "Group category",
  "familyRules.map.review": "New: check the family",
  "familyRules.map.unused": "Not used",
  "familyRules.map.save": "Save categories",
  "familyRules.map.saveHint": "Stores the family of every category.",
  "familyRules.map.saved": "Categories that changed family: {n}.",
  // Os Suppliers da Família (dono, 23/12/2026).
  "familyRules.col.suppliers": "Suppliers",
  "familyRules.col.supplierCount": "No. of Suppliers",
  "familyRules.suppliers.hint":
    "The selected Suppliers are the ones invited when the portal looks for a supplier by family: the replenishment quote (those in the product's country of origin), the GP book and the book of a new Trade Sales product. It is the same link as the Families tab of the partner record.",
  "familyRules.suppliers.search":
    "Search Supplier by name, code, city or country",
  "familyRules.suppliers.selected": "Selected ({n})",
  "familyRules.suppliers.none": "No Supplier.",
  "familyRules.suppliers.noMatch": "No Supplier with that name.",
  "familyRules.suppliers.edit": "Suppliers of the {name} family",
  "familyRules.suppliers.save": "Save Suppliers",
  "familyRules.suppliers.saved": "Suppliers of the {name} family saved.",
  "familyRules.suppliers.inactive": "Inactive",
  "familyRules.error.family_supplier_unknown":
    "One of the selected Suppliers is no longer active in the registry. Reload the page and select again.",
};

export const zh: Record<keyof typeof pt, string> = {
  "registry.page.family.title": "品类",
  "registry.page.family.subtitle":
    "每个品类汇总一个或多个 Sankhya 组类别，全系统均使用品类：Trade Sales、Book、Pre-order、合作伙伴和订舱申请。每个品类的规则适用于其所有产品。",
  "familyRules.col.family": "品类",
  "familyRules.col.groups": "分组",
  "familyRules.col.attributes": "必填属性",
  "familyRules.col.validationRules": "校验规则",
  "familyRules.col.prompts": "提示词",
  "familyRules.col.status": "状态",
  "familyRules.default": "默认",
  "familyRules.edit": "编辑规则",
  "familyRules.requirements.hintDefault": "留空则恢复默认清单（仅采购单）。",
  "familyRules.division.hint":
    "事业部（负责分析员）在 内部团队 → 品类与事业部 中设置。",
  "familyRules.refresh": "从 Sankhya 更新",
  "familyRules.synced": "已从 Sankhya 重新读取组类别：{n}。",
  "familyRules.empty": "暂无组类别。请通过“从 Sankhya 更新”读取。",
  "familyRules.active": "启用",
  "familyRules.inactive": "停用",
  "familyRules.error.family_not_found": "未找到品类。",
  "familyRules.tabs.label": "品类规则",
  "familyRules.tab.checklist": "准备清单",
  "familyRules.tab.certAgency": "认证与代理机构",
  "familyRules.tab.ai": "AI",
  "familyRules.save": "保存规则",
  "familyRules.saveHint": "一次保存即可保存所有标签页。",
  "familyRules.col.categories": "组类别",
  "familyRules.noCategories": "无：不会出现在品类选项中。",
  "familyRules.new": "新品类",
  "familyRules.create": "创建品类",
  "familyRules.name": "名称",
  "familyRules.nameEn": "英文名称",
  "familyRules.nameEnHint":
    "用于英文的 Booking Request 单。留空则使用葡萄牙语名称。",
  "familyRules.nameZh": "中文名称",
  "familyRules.newHint": "创建后，请在下方表格中选择其组类别。",
  "familyRules.names": "品类名称",
  "familyRules.created": "品类已创建。请在下方表格中选择其组类别。",
  "familyRules.error.family_name_required": "请填写品类名称。",
  "familyRules.error.family_name_taken": "已存在同名品类。",
  "familyRules.error.category_not_found":
    "其中一个类别已不在登记中。请刷新页面。",
  "familyRules.map.title": "组类别（Sankhya）",
  "familyRules.map.hint":
    "组类别来自 Sankhya（分组之上的第一级）。请为每个类别选择品类：更改立即适用于新的选择以及尚未进入订舱申请的订单。选择“-”（不使用）时，该类别没有品类，并从系统的可选项中移除，如同停用。",
  "familyRules.map.category": "组类别",
  "familyRules.map.review": "新类别：请核对品类",
  "familyRules.map.unused": "不使用",
  "familyRules.map.save": "保存类别",
  "familyRules.map.saveHint": "保存所有类别的品类。",
  "familyRules.map.saved": "更改了品类的类别：{n}。",
  // Os Suppliers da Família (dono, 23/12/2026).
  "familyRules.col.suppliers": "供应商",
  "familyRules.col.supplierCount": "供应商数量",
  "familyRules.suppliers.hint":
    "系统按品类寻找供应商时，将邀请所选供应商：补货报价（限产品原产国的供应商）、GP 的 Book 以及 Trade Sales 新产品的 Book。与合作伙伴资料中“品类”标签页为同一关联。",
  "familyRules.suppliers.search": "按名称、代码、城市或国家搜索供应商",
  "familyRules.suppliers.selected": "已选择（{n}）",
  "familyRules.suppliers.none": "无供应商。",
  "familyRules.suppliers.noMatch": "没有该名称的供应商。",
  "familyRules.suppliers.edit": "品类 {name} 的供应商",
  "familyRules.suppliers.save": "保存供应商",
  "familyRules.suppliers.saved": "品类 {name} 的供应商已保存。",
  "familyRules.suppliers.inactive": "停用",
  "familyRules.error.family_supplier_unknown":
    "所选供应商中有一个已不再启用。请刷新页面后重新选择。",
};
