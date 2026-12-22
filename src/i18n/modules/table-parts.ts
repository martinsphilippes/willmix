/**
 * Peças padrão das tabelas (dono, 21/12/2026; docs/LIMPEZA_GO_LIVE.md,
 * seção 0, padrões P15 a P17): o nome da coluna de ações presa à direita,
 * para o leitor de tela. Mesmas chaves em pt, en e zh.
 */
export const pt = {
  "tableParts.actions": "Ações",
};

export const en: Record<keyof typeof pt, string> = {
  "tableParts.actions": "Actions",
};

export const zh: Record<keyof typeof pt, string> = {
  "tableParts.actions": "操作",
};
