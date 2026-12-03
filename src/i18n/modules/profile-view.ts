/**
 * Dicionário do módulo "profileView" (visão por perfil do administrador,
 * docs/PROFILE_VIEW.md): mesmas chaves em pt, en e zh.
 */
export const pt = {
  "profileView.title": "Visão",
  "profileView.mine": "Minha visão (administrador)",
  "profileView.internal": "Equipe Wellmix",
  "profileView.external": "Parceiros e clientes",
  "profileView.banner":
    "Você está vendo o portal como {profile}: o mesmo menu e as mesmas telas, com os dados de todos desse perfil, inclusive das empresas ainda sem login. Só consulta: nada do que for feito aqui é gravado.",
  "profileView.exit": "Voltar à minha visão",
  "profileView.readonly":
    "Visão por perfil: só consulta. Volte à sua visão para gravar.",
};

export const en: Record<keyof typeof pt, string> = {
  "profileView.title": "View",
  "profileView.mine": "My view (administrator)",
  "profileView.internal": "Wellmix team",
  "profileView.external": "Partners and customers",
  "profileView.banner":
    "You are seeing the portal as {profile}: the same menu and screens, with the data of everyone in this profile, including companies without a login yet. Read only: nothing done here is saved.",
  "profileView.exit": "Back to my view",
  "profileView.readonly":
    "Profile view: read only. Go back to your view to save.",
};

export const zh: Record<keyof typeof pt, string> = {
  "profileView.title": "视图",
  "profileView.mine": "我的视图（管理员）",
  "profileView.internal": "Wellmix 团队",
  "profileView.external": "合作伙伴和客户",
  "profileView.banner":
    "您正在以 {profile} 的身份查看门户：相同的菜单和页面，显示该角色所有人的数据，包括尚未开通登录的公司。仅供查看：此处的任何操作都不会保存。",
  "profileView.exit": "返回我的视图",
  "profileView.readonly": "角色视图：仅供查看。请返回您的视图后再保存。",
};
