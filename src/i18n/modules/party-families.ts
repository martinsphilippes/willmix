/**
 * Dicionário do módulo "party-families" (seção "Famílias de produto"
 * do cadastro do parceiro, no lugar das "Linhas atendidas";
 * docs/PARTNER_FAMILIES.md): mesmas chaves em pt, en e zh.
 */
export const pt = {
  "partyFamilies.title": "Famílias de produto",
  "partyFamilies.hint":
    "Selecione as famílias atendidas por este parceiro. Abaixo de cada uma, as Categorias do grupo que ela agrega (Cadastros → Famílias).",
  "partyFamilies.search": "Buscar por família ou Categoria do grupo",
  "partyFamilies.selected": "Selecionadas ({n})",
  "partyFamilies.none": "Nenhuma família selecionada.",
  "partyFamilies.noMatch": "Nenhuma família ou categoria com esse nome.",
  "partyFamilies.remove": "Tirar {name}",
  "partyFamilies.error.family_unknown":
    "Uma das famílias marcadas não está no cadastro. Recarregue a página e marque de novo.",
  "partyFamilies.error.family_party_type":
    "Este tipo de parceiro não tem famílias de produto.",
};

export const en: Record<keyof typeof pt, string> = {
  "partyFamilies.title": "Product families",
  "partyFamilies.hint":
    "Select the families this partner supplies. Below each one, the Group categories it brings together (Registers → Families).",
  "partyFamilies.search": "Search by family or Group category",
  "partyFamilies.selected": "Selected ({n})",
  "partyFamilies.none": "No family selected.",
  "partyFamilies.noMatch": "No family or category with that name.",
  "partyFamilies.remove": "Remove {name}",
  "partyFamilies.error.family_unknown":
    "One of the selected families is not in the registry. Reload the page and select again.",
  "partyFamilies.error.family_party_type":
    "This partner type has no product families.",
};

export const zh: Record<keyof typeof pt, string> = {
  "partyFamilies.title": "产品品类",
  "partyFamilies.hint":
    "选择该合作伙伴供应的品类。每个品类下方是其包含的分组类别（登记 → 品类）。",
  "partyFamilies.search": "按品类或分组类别搜索",
  "partyFamilies.selected": "已选择（{n}）",
  "partyFamilies.none": "未选择任何品类。",
  "partyFamilies.noMatch": "没有该名称的品类或类别。",
  "partyFamilies.remove": "移除 {name}",
  "partyFamilies.error.family_unknown":
    "所选品类中有一个不在目录中。请刷新页面后重新选择。",
  "partyFamilies.error.family_party_type": "该合作伙伴类型没有产品品类。",
};
