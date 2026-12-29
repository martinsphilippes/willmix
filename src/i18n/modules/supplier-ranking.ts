/**
 * Dicionário do módulo "supplier-ranking" (disputa entre as cotações dos
 * fornecedores, com pesos nas Configurações): mesmas chaves em pt, en e zh.
 */
export const pt = {
  "settings.error.ranking_weight_invalid":
    "Pesos da disputa inválidos: use números de 0 a 100, com pelo menos um acima de zero.",
};

export const en: Record<keyof typeof pt, string> = {
  "settings.error.ranking_weight_invalid":
    "Invalid contest weights: use numbers from 0 to 100, at least one above zero.",
};

export const zh: Record<keyof typeof pt, string> = {
  "settings.error.ranking_weight_invalid":
    "比选权重无效：请输入 0 到 100 的数字，且至少一项大于 0。",
};
