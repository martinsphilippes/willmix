/**
 * Dicionário do módulo "errors" (mensagens gerais de falha): mesmas chaves em
 * pt, en e zh.
 */
export const pt = {
  "common.profileViewReadonly":
    "Nada foi gravado: você está na Visão de um perfil, que é só consulta. Clique em “Sair desta visão” no alto da tela e faça de novo.",
  "common.unexpected":
    "Algo deu errado do nosso lado e a ação não foi concluída. Tente de novo; se repetir, avise o suporte da Wellmix.",
};

export const en: Record<keyof typeof pt, string> = {
  "common.profileViewReadonly":
    "Nothing was saved: you are in a profile View, which is read only. Click “Exit this view” at the top of the screen and do it again.",
  "common.unexpected":
    "Something went wrong on our side and the action was not completed. Try again; if it repeats, contact Wellmix support.",
};

export const zh: Record<keyof typeof pt, string> = {
  "common.profileViewReadonly":
    "未保存任何内容：您正处于角色视图中，仅供查看。请点击页面顶部的“退出此视图”，然后重试。",
  "common.unexpected":
    "系统出现问题，操作未完成。请重试；如果再次出现，请联系 Wellmix 支持。",
};
