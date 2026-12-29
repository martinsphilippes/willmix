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
  "profileView.bannerTest":
    "Você está vendo o portal como {profile}. A carga de teste está ligada: nos itens [TESTE] tudo o que você fizer grava e anda no fluxo, como se fosse este perfil. Nos itens de verdade, só consulta: nada é gravado.",
  "profileView.exit": "Sair desta visão",
};

export const en: Record<keyof typeof pt, string> = {
  "profileView.title": "View",
  "profileView.mine": "My view (administrator)",
  "profileView.internal": "Wellmix team",
  "profileView.external": "Partners and customers",
  "profileView.banner":
    "You are seeing the portal as {profile}: the same menu and screens, with the data of everyone in this profile, including companies without a login yet. Read only: nothing done here is saved.",
  "profileView.bannerTest":
    "You are seeing the portal as {profile}. The test load is on: on [TESTE] items everything you do is saved and moves through the flow, as if you were this profile. On real items it is read only: nothing is saved.",
  "profileView.exit": "Exit this view",
};

export const zh: Record<keyof typeof pt, string> = {
  "profileView.title": "视图",
  "profileView.mine": "我的视图（管理员）",
  "profileView.internal": "Wellmix 团队",
  "profileView.external": "合作伙伴和客户",
  "profileView.banner":
    "您正在以 {profile} 的身份查看门户：相同的菜单和页面，显示该角色所有人的数据，包括尚未开通登录的公司。仅供查看：此处的任何操作都不会保存。",
  "profileView.bannerTest":
    "您正在以 {profile} 的身份查看门户。测试数据已开启：在 [TESTE] 项目上，您的所有操作都会保存并在流程中推进，如同该角色本人操作。真实项目仅供查看：不会保存任何内容。",
  "profileView.exit": "退出此视图",
};
