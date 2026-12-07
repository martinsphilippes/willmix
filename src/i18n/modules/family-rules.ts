/**
 * Regras pela Família (dono, 03/12/2026): Cadastros → Famílias (Categoria),
 * `/app/registry/family`, com o checklist da Preparação, as certificações
 * obrigatórias, a agência de arte e os prompts de IA de cada família. Mesmas
 * chaves em pt, en e zh.
 */
export const pt = {
  "registry.page.family.title": "Famílias (Categoria)",
  "registry.page.family.subtitle":
    "As famílias são a Categoria do Sankhya (o 1º nível acima dos grupos). As regras de cada família valem para todos os produtos dos grupos dela.",
  "familyRules.col.code": "Código",
  "familyRules.col.family": "Família",
  "familyRules.col.groups": "Grupos",
  "familyRules.col.attributes": "Atributos obrigatórios",
  "familyRules.col.validationRules": "Regras de validação",
  "familyRules.col.prompts": "Prompts",
  "familyRules.col.status": "Situação",
  "familyRules.default": "Padrão",
  "familyRules.edit": "Editar regras",
  "familyRules.close": "Fechar",
  "familyRules.editing": "Regras da família {name}",
  "familyRules.requirements.save": "Salvar checklist",
  "familyRules.requirements.hintDefault":
    "Vazio volta ao checklist padrão (só a ficha de compra).",
  "familyRules.division.hint":
    "A divisão (analista responsável) é definida em Equipe Interna → Famílias e divisões.",
  "familyRules.refresh": "Atualizar do Sankhya",
  "familyRules.synced": "Famílias lidas de novo do Sankhya: {n}.",
  "familyRules.empty":
    "Nenhuma família ainda. Elas vêm do Sankhya (a Categoria dos grupos de produto).",
  "familyRules.active": "Ativa",
  "familyRules.inactive": "Inativa",
  "familyRules.error.family_not_found": "Família não encontrada.",
  // Página da família (dono, 06/12/2026): abas e um Salvar só.
  "familyRules.page.back": "Voltar às famílias",
  "familyRules.tabs.label": "Regras da família",
  "familyRules.tab.checklist": "Checklist da Preparação",
  "familyRules.tab.certAgency": "Certificações e agência",
  "familyRules.tab.ai": "IA",
  "familyRules.save": "Salvar regras",
  "familyRules.saveHint": "Um Salvar grava todas as abas.",
};

export const en: Record<keyof typeof pt, string> = {
  "registry.page.family.title": "Families (Category)",
  "registry.page.family.subtitle":
    "Families are the Sankhya Category (the 1st level above the groups). Each family's rules apply to every product in its groups.",
  "familyRules.col.code": "Code",
  "familyRules.col.family": "Family",
  "familyRules.col.groups": "Groups",
  "familyRules.col.attributes": "Required attributes",
  "familyRules.col.validationRules": "Validation rules",
  "familyRules.col.prompts": "Prompts",
  "familyRules.col.status": "Status",
  "familyRules.default": "Default",
  "familyRules.edit": "Edit rules",
  "familyRules.close": "Close",
  "familyRules.editing": "Rules of the family {name}",
  "familyRules.requirements.save": "Save checklist",
  "familyRules.requirements.hintDefault":
    "Empty goes back to the default checklist (only the purchase sheet).",
  "familyRules.division.hint":
    "The division (responsible analyst) is set in Internal team → Families and divisions.",
  "familyRules.refresh": "Refresh from Sankhya",
  "familyRules.synced": "Families read again from Sankhya: {n}.",
  "familyRules.empty":
    "No families yet. They come from Sankhya (the Category of the product groups).",
  "familyRules.active": "Active",
  "familyRules.inactive": "Inactive",
  "familyRules.error.family_not_found": "Family not found.",
  "familyRules.page.back": "Back to families",
  "familyRules.tabs.label": "Family rules",
  "familyRules.tab.checklist": "Preparation checklist",
  "familyRules.tab.certAgency": "Certifications and agency",
  "familyRules.tab.ai": "AI",
  "familyRules.save": "Save rules",
  "familyRules.saveHint": "One Save stores every tab.",
};

export const zh: Record<keyof typeof pt, string> = {
  "registry.page.family.title": "品类（类别）",
  "registry.page.family.subtitle":
    "品类即 Sankhya 的类别（分组之上的第一级）。每个品类的规则适用于其所有分组中的产品。",
  "familyRules.col.code": "代码",
  "familyRules.col.family": "品类",
  "familyRules.col.groups": "分组",
  "familyRules.col.attributes": "必填属性",
  "familyRules.col.validationRules": "校验规则",
  "familyRules.col.prompts": "提示词",
  "familyRules.col.status": "状态",
  "familyRules.default": "默认",
  "familyRules.edit": "编辑规则",
  "familyRules.close": "关闭",
  "familyRules.editing": "品类 {name} 的规则",
  "familyRules.requirements.save": "保存清单",
  "familyRules.requirements.hintDefault": "留空则恢复默认清单（仅采购单）。",
  "familyRules.division.hint":
    "事业部（负责分析员）在 内部团队 → 品类与事业部 中设置。",
  "familyRules.refresh": "从 Sankhya 更新",
  "familyRules.synced": "已从 Sankhya 重新读取品类：{n}。",
  "familyRules.empty": "暂无品类。品类来自 Sankhya（产品分组的类别）。",
  "familyRules.active": "启用",
  "familyRules.inactive": "停用",
  "familyRules.error.family_not_found": "未找到品类。",
  "familyRules.page.back": "返回品类列表",
  "familyRules.tabs.label": "品类规则",
  "familyRules.tab.checklist": "准备清单",
  "familyRules.tab.certAgency": "认证与代理机构",
  "familyRules.tab.ai": "AI",
  "familyRules.save": "保存规则",
  "familyRules.saveHint": "一次保存即可保存所有标签页。",
};
