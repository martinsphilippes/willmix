/**
 * Usuários da empresa (dono, 19/12/2026; docs/EQUIPE_ACESSOS.md, seção 15):
 * o master do parceiro cria os logins da mesma empresa. Mesmas chaves em pt,
 * en e zh.
 */
export const pt = {
  "companyUsers.menu": "Usuários da empresa",
  "companyUsers.title": "Usuários da empresa",
  "companyUsers.subtitle": "Logins de {company} no portal",
  "companyUsers.new.title": "Novo usuário",
  "companyUsers.new.hint":
    "O usuário novo entra com os mesmos acessos que você: as mesmas telas e os mesmos dados da empresa. Só você, o usuário master, cria e gerencia os usuários.",
  "companyUsers.name": "Nome",
  "companyUsers.login": "Login",
  "companyUsers.loginHint": "O e-mail da pessoa ou um nome de usuário.",
  "companyUsers.password": "Senha provisória",
  "companyUsers.passwordHint":
    "Pelo menos {n} caracteres. A pessoa troca no primeiro acesso.",
  "companyUsers.locale": "Idioma",
  "companyUsers.submit": "Criar usuário",
  "companyUsers.working": "Criando…",
  "companyUsers.done":
    "Usuário criado. Passe o login e a senha provisória à pessoa.",
  "companyUsers.changeHint": "Ela escolhe a senha dela no primeiro acesso.",
  "companyUsers.portal": "Portal",
  "companyUsers.copy": "Copiar login e senha",
  "companyUsers.copied": "Copiado",
  "companyUsers.copyFailed":
    "Não deu para copiar. Anote o login e a senha acima.",
  "companyUsers.another": "Criar outro usuário",
  "companyUsers.col.kind": "Tipo",
  "companyUsers.col.status": "Situação",
  "companyUsers.col.created": "Criado em",
  "companyUsers.col.validator": "Valida arte e foto",
  "companyUsers.validator.master": "Sempre (master)",
  "companyUsers.validator.on": "Sim",
  "companyUsers.validator.off": "Não",
  "companyUsers.validator.allow": "Autorizar",
  "companyUsers.validator.remove": "Tirar autorização",
  "companyUsers.col.manage": "Gerenciar",
  "companyUsers.changeLogin": "Trocar login",
  "companyUsers.reset.open": "Nova senha",
  "companyUsers.reset.submit": "Gravar a senha nova",
  "companyUsers.reset.working": "Gravando…",
  "companyUsers.reset.confirm":
    "Dar uma senha provisória nova a {name}? A senha de hoje deixa de valer e a sessão aberta cai.",
  "companyUsers.reset.done":
    "Senha nova gravada. Passe o login e a senha à pessoa; ela troca no próximo acesso.",
  "companyUsers.kind.master": "Master",
  "companyUsers.kind.user": "Usuário",
  "companyUsers.status.on": "Ativo",
  "companyUsers.status.off": "Desativado",
  "companyUsers.status.provisional": "Ativo, com senha provisória",
  "companyUsers.error.forbidden":
    "Só o usuário master da empresa cria e gerencia os usuários.",
  "companyUsers.error.user_role_mismatch":
    "O tipo da sua empresa ainda não tem perfil de login. Fale com a Wellmix.",
};

export const en: typeof pt = {
  "companyUsers.menu": "Company users",
  "companyUsers.title": "Company users",
  "companyUsers.subtitle": "Logins of {company} in the portal",
  "companyUsers.new.title": "New user",
  "companyUsers.new.hint":
    "The new user gets the same access as you: the same screens and the same company data. Only you, the master user, can create and manage users.",
  "companyUsers.name": "Name",
  "companyUsers.login": "Login",
  "companyUsers.loginHint": "The person's e-mail or a user name.",
  "companyUsers.password": "Temporary password",
  "companyUsers.passwordHint":
    "At least {n} characters. The person changes it on first access.",
  "companyUsers.locale": "Language",
  "companyUsers.submit": "Create user",
  "companyUsers.working": "Creating…",
  "companyUsers.done":
    "User created. Give the login and the temporary password to the person.",
  "companyUsers.changeHint": "They choose their own password on first access.",
  "companyUsers.portal": "Portal",
  "companyUsers.copy": "Copy login and password",
  "companyUsers.copied": "Copied",
  "companyUsers.copyFailed":
    "Could not copy. Write down the login and password above.",
  "companyUsers.another": "Create another user",
  "companyUsers.col.kind": "Type",
  "companyUsers.col.status": "Status",
  "companyUsers.col.created": "Created on",
  "companyUsers.col.validator": "Approves artwork and photos",
  "companyUsers.validator.master": "Always (master)",
  "companyUsers.validator.on": "Yes",
  "companyUsers.validator.off": "No",
  "companyUsers.validator.allow": "Allow",
  "companyUsers.validator.remove": "Remove permission",
  "companyUsers.col.manage": "Manage",
  "companyUsers.changeLogin": "Change login",
  "companyUsers.reset.open": "New password",
  "companyUsers.reset.submit": "Save the new password",
  "companyUsers.reset.working": "Saving…",
  "companyUsers.reset.confirm":
    "Give {name} a new temporary password? The current password stops working and the open session ends.",
  "companyUsers.reset.done":
    "New password saved. Give the login and password to the person; they change it on next access.",
  "companyUsers.kind.master": "Master",
  "companyUsers.kind.user": "User",
  "companyUsers.status.on": "Active",
  "companyUsers.status.off": "Deactivated",
  "companyUsers.status.provisional": "Active, with temporary password",
  "companyUsers.error.forbidden":
    "Only the company's master user can create and manage users.",
  "companyUsers.error.user_role_mismatch":
    "Your company type has no login profile yet. Contact Wellmix.",
};

export const zh: typeof pt = {
  "companyUsers.menu": "公司用户",
  "companyUsers.title": "公司用户",
  "companyUsers.subtitle": "{company} 在门户的登录账号",
  "companyUsers.new.title": "新用户",
  "companyUsers.new.hint":
    "新用户拥有与您相同的权限：相同的页面和相同的公司数据。只有您（主用户）可以创建和管理用户。",
  "companyUsers.name": "姓名",
  "companyUsers.login": "登录名",
  "companyUsers.loginHint": "对方的邮箱或用户名。",
  "companyUsers.password": "临时密码",
  "companyUsers.passwordHint": "至少 {n} 个字符。对方首次登录时修改。",
  "companyUsers.locale": "语言",
  "companyUsers.submit": "创建用户",
  "companyUsers.working": "正在创建…",
  "companyUsers.done": "用户已创建。请把登录名和临时密码交给对方。",
  "companyUsers.changeHint": "对方首次登录时设置自己的密码。",
  "companyUsers.portal": "门户",
  "companyUsers.copy": "复制登录名和密码",
  "companyUsers.copied": "已复制",
  "companyUsers.copyFailed": "无法复制。请记下上面的登录名和密码。",
  "companyUsers.another": "再创建一个用户",
  "companyUsers.col.kind": "类型",
  "companyUsers.col.status": "状态",
  "companyUsers.col.created": "创建日期",
  "companyUsers.col.validator": "审核设计稿和照片",
  "companyUsers.validator.master": "始终可审核（主账号）",
  "companyUsers.validator.on": "是",
  "companyUsers.validator.off": "否",
  "companyUsers.validator.allow": "授权",
  "companyUsers.validator.remove": "取消授权",
  "companyUsers.col.manage": "管理",
  "companyUsers.changeLogin": "更改登录名",
  "companyUsers.reset.open": "新密码",
  "companyUsers.reset.submit": "保存新密码",
  "companyUsers.reset.working": "正在保存…",
  "companyUsers.reset.confirm":
    "给 {name} 设置新的临时密码？当前密码将失效，已打开的会话将结束。",
  "companyUsers.reset.done":
    "新密码已保存。请把登录名和密码交给对方；对方下次登录时修改。",
  "companyUsers.kind.master": "主用户",
  "companyUsers.kind.user": "用户",
  "companyUsers.status.on": "启用",
  "companyUsers.status.off": "已停用",
  "companyUsers.status.provisional": "启用，使用临时密码",
  "companyUsers.error.forbidden": "只有公司的主用户可以创建和管理用户。",
  "companyUsers.error.user_role_mismatch":
    "贵公司的类型尚无登录配置。请联系 Wellmix。",
};
