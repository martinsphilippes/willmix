/**
 * Dicionário do módulo "email-notices" (E-mail dos avisos nas Configurações,
 * dono, 21/12/2026, D11; docs/SETTINGS.md): a chave geral, o provedor SMTP,
 * os modelos das mensagens por tipo de aviso e o e-mail de teste. As
 * variáveis dos modelos ({nome}, {assunto}, {mensagem}, {link}, {pedido})
 * são as mesmas em todos os idiomas. Mesmas chaves em pt, en e zh.
 */
export const pt = {
  "emailNotice.group": "E-mail dos avisos",
  "emailNotice.hint":
    "Nasce desligado (dono, 21/12/2026). Ligado e com o provedor completo, cada aviso do sino (menos as mensagens do chat) também vai ao e-mail do login de quem recebe, no modelo do tipo do aviso e no idioma da pessoa. Desligado, nada sai e nada é gravado além do aviso do sino.",
  "emailNotice.enabled": "Enviar avisos por e-mail",
  "emailNotice.enabledHint":
    "Só liga com o provedor completo (servidor, porta, e-mail do remetente e senha).",
  "emailNotice.state.off": "Desligado",
  "emailNotice.state.on": "Ligado",
  "emailNotice.state.complete": "Provedor completo",
  "emailNotice.state.missing": "Falta: {list}",
  "emailNotice.missing.host": "servidor",
  "emailNotice.missing.port": "porta",
  "emailNotice.missing.fromAddress": "e-mail do remetente",
  "emailNotice.missing.password": "senha",
  "emailNotice.provider.title": "Provedor (SMTP)",
  "emailNotice.provider.hint":
    "Os mesmos dados do SMTP do Supabase (Authentication → Emails → SMTP Settings), que já envia os e-mails de acesso.",
  "emailNotice.host": "Servidor SMTP",
  "emailNotice.port": "Porta",
  "emailNotice.security": "Segurança",
  "emailNotice.security.ssl": "SSL/TLS (porta 465)",
  "emailNotice.security.starttls": "STARTTLS (porta 587)",
  "emailNotice.user": "Usuário",
  "emailNotice.password": "Senha ou chave da API",
  "emailNotice.password.placeholder": "Em branco mantém a gravada",
  "emailNotice.password.set": "Configurada em {date}.",
  "emailNotice.password.none": "Não configurada.",
  "emailNotice.password.unusable":
    "A senha gravada não abre com a chave do servidor de hoje: grave de novo.",
  "emailNotice.password.clear": "Tirar a senha gravada",
  "emailNotice.fromName": "Nome do remetente",
  "emailNotice.fromAddress": "E-mail do remetente",
  "emailNotice.portalUrl": "Endereço do portal nos links",
  "emailNotice.portalUrl.hint": "Em branco: {url}.",
  "emailNotice.portalUrl.hintNone":
    "Em branco, o e-mail leva só o caminho da tela.",
  "emailNotice.templates.title": "Modelos das mensagens",
  "emailNotice.templates.hint":
    "Um modelo por tipo de aviso, em cada idioma (vale o idioma de quem recebe). Em branco volta ao modelo padrão.",
  "emailNotice.templates.vars": "Variáveis:",
  "emailNotice.var.nome": "nome de quem recebe",
  "emailNotice.var.assunto": "assunto do aviso",
  "emailNotice.var.mensagem": "texto do aviso",
  "emailNotice.var.link": "endereço para abrir no portal",
  "emailNotice.var.pedido": "nº do pedido, quando o aviso é de um pedido",
  "emailNotice.templates.subject": "Assunto",
  "emailNotice.templates.body": "Texto",
  "emailNotice.templates.custom": "alterado",
  "emailNotice.templates.default": "padrão",
  "emailNotice.tpl.action.subject": "Wellmix · {assunto}",
  "emailNotice.tpl.action.body":
    "Olá, {nome}.\n\nPrecisa de você no portal Wellmix:\n\n{assunto}\n{mensagem}\n\nAbrir: {link}\n\nEste e-mail é automático: responda pelo portal.",
  "emailNotice.tpl.alert.subject": "Wellmix · {assunto}",
  "emailNotice.tpl.alert.body":
    "Olá, {nome}.\n\nAtenção a este aviso do portal Wellmix:\n\n{assunto}\n{mensagem}\n\nAbrir: {link}\n\nEste e-mail é automático: responda pelo portal.",
  "emailNotice.tpl.info.subject": "Wellmix · {assunto}",
  "emailNotice.tpl.info.body":
    "Olá, {nome}.\n\nNovidade no portal Wellmix:\n\n{assunto}\n{mensagem}\n\nAbrir: {link}\n\nEste e-mail é automático: responda pelo portal.",
  "emailNotice.tpl.done.subject": "Wellmix · {assunto}",
  "emailNotice.tpl.done.body":
    "Olá, {nome}.\n\nConcluído no portal Wellmix:\n\n{assunto}\n{mensagem}\n\nAbrir: {link}\n\nEste e-mail é automático: responda pelo portal.",
  "emailNotice.test.title": "Enviar um e-mail de teste",
  "emailNotice.test.hint":
    "Vai para o seu e-mail ({email}), no modelo Aviso. Só sai com a chave ligada e o provedor salvo e completo; a falha mostra a resposta do provedor.",
  "emailNotice.test.hintNoAddress":
    "O seu login não tem e-mail: o teste não tem para onde ir.",
  "emailNotice.test.button": "Enviar um e-mail de teste",
  "emailNotice.test.result.ok": "Teste de {date}: enviado para {to}.",
  "emailNotice.test.result.off":
    "Teste de {date}: não enviado, a chave “Enviar avisos por e-mail” está desligada.",
  "emailNotice.test.result.incomplete":
    "Teste de {date}: não enviado, falta {list}.",
  "emailNotice.test.result.no_address":
    "Teste de {date}: não enviado, o seu login não tem e-mail.",
  "emailNotice.test.result.failed":
    "Teste de {date}: falhou. Resposta do provedor: {error}",
  "emailNotice.test.subject": "E-mail de teste do portal",
  "emailNotice.test.body":
    "Se você recebeu esta mensagem, os avisos por e-mail do portal Wellmix estão prontos.",
  "emailNotice.lastFailure": "Último aviso que não saiu: {date} ({error}).",
  "settings.error.email_incomplete":
    "Para ligar o envio por e-mail, complete o provedor: servidor, porta, e-mail do remetente e senha.",
  "settings.error.email_host_invalid":
    "Servidor SMTP inválido (só letras, números, ponto e hífen).",
  "settings.error.email_port_invalid": "Porta inválida (de 1 a 65535).",
  "settings.error.email_security_invalid": "Escolha a segurança da conexão.",
  "settings.error.email_user_invalid": "Usuário do SMTP inválido.",
  "settings.error.email_name_invalid":
    "Nome do remetente inválido (até 120 caracteres, numa linha).",
  "settings.error.email_address_invalid": "E-mail do remetente inválido.",
  "settings.error.email_portal_url_invalid":
    "Endereço do portal inválido: só o início, como https://portal-wellmix.vercel.app.",
  "settings.error.email_password_invalid":
    "Senha do SMTP inválida (até 500 caracteres, numa linha).",
  "settings.error.email_template_invalid":
    "Modelo inválido: use só as variáveis {nome}, {assunto}, {mensagem}, {link} e {pedido}, com o assunto numa linha de até 200 caracteres e o texto com até 5.000.",
  "settings.error.email_no_encryption":
    "O servidor está sem a chave de cifra (SANKHYA_ENCRYPTION_KEY ou SESSION_SECRET): a senha do e-mail não foi gravada.",
};

export const en: Record<keyof typeof pt, string> = {
  "emailNotice.group": "Notification e-mails",
  "emailNotice.hint":
    "Born off (owner, 12/21/2026). On and with the provider complete, every bell notification (except chat messages) also goes to the recipient's login e-mail, in the template of the notification type and in the person's language. Off, nothing is sent and nothing is saved besides the bell notification.",
  "emailNotice.enabled": "Send notifications by e-mail",
  "emailNotice.enabledHint":
    "Only turns on with the provider complete (server, port, sender e-mail and password).",
  "emailNotice.state.off": "Off",
  "emailNotice.state.on": "On",
  "emailNotice.state.complete": "Provider complete",
  "emailNotice.state.missing": "Missing: {list}",
  "emailNotice.missing.host": "server",
  "emailNotice.missing.port": "port",
  "emailNotice.missing.fromAddress": "sender e-mail",
  "emailNotice.missing.password": "password",
  "emailNotice.provider.title": "Provider (SMTP)",
  "emailNotice.provider.hint":
    "The same data as the Supabase SMTP (Authentication → Emails → SMTP Settings), which already sends the access e-mails.",
  "emailNotice.host": "SMTP server",
  "emailNotice.port": "Port",
  "emailNotice.security": "Security",
  "emailNotice.security.ssl": "SSL/TLS (port 465)",
  "emailNotice.security.starttls": "STARTTLS (port 587)",
  "emailNotice.user": "User",
  "emailNotice.password": "Password or API key",
  "emailNotice.password.placeholder": "Blank keeps the saved one",
  "emailNotice.password.set": "Set on {date}.",
  "emailNotice.password.none": "Not set.",
  "emailNotice.password.unusable":
    "The saved password does not open with today's server key: save it again.",
  "emailNotice.password.clear": "Remove the saved password",
  "emailNotice.fromName": "Sender name",
  "emailNotice.fromAddress": "Sender e-mail",
  "emailNotice.portalUrl": "Portal address in the links",
  "emailNotice.portalUrl.hint": "Blank: {url}.",
  "emailNotice.portalUrl.hintNone":
    "Blank, the e-mail carries only the screen path.",
  "emailNotice.templates.title": "Message templates",
  "emailNotice.templates.hint":
    "One template per notification type, in each language (the recipient's language applies). Blank goes back to the default template.",
  "emailNotice.templates.vars": "Variables:",
  "emailNotice.var.nome": "recipient's name",
  "emailNotice.var.assunto": "notification subject",
  "emailNotice.var.mensagem": "notification text",
  "emailNotice.var.link": "address to open in the portal",
  "emailNotice.var.pedido":
    "order no., when the notification is about an order",
  "emailNotice.templates.subject": "Subject",
  "emailNotice.templates.body": "Text",
  "emailNotice.templates.custom": "changed",
  "emailNotice.templates.default": "default",
  "emailNotice.tpl.action.subject": "Wellmix · {assunto}",
  "emailNotice.tpl.action.body":
    "Hello, {nome}.\n\nThe Wellmix portal needs you:\n\n{assunto}\n{mensagem}\n\nOpen: {link}\n\nThis is an automatic e-mail: reply through the portal.",
  "emailNotice.tpl.alert.subject": "Wellmix · {assunto}",
  "emailNotice.tpl.alert.body":
    "Hello, {nome}.\n\nPlease note this Wellmix portal notification:\n\n{assunto}\n{mensagem}\n\nOpen: {link}\n\nThis is an automatic e-mail: reply through the portal.",
  "emailNotice.tpl.info.subject": "Wellmix · {assunto}",
  "emailNotice.tpl.info.body":
    "Hello, {nome}.\n\nNews in the Wellmix portal:\n\n{assunto}\n{mensagem}\n\nOpen: {link}\n\nThis is an automatic e-mail: reply through the portal.",
  "emailNotice.tpl.done.subject": "Wellmix · {assunto}",
  "emailNotice.tpl.done.body":
    "Hello, {nome}.\n\nDone in the Wellmix portal:\n\n{assunto}\n{mensagem}\n\nOpen: {link}\n\nThis is an automatic e-mail: reply through the portal.",
  "emailNotice.test.title": "Send a test e-mail",
  "emailNotice.test.hint":
    "Goes to your e-mail ({email}), in the Notice template. Only sent with the switch on and the provider saved and complete; a failure shows the provider's answer.",
  "emailNotice.test.hintNoAddress":
    "Your login has no e-mail: the test has nowhere to go.",
  "emailNotice.test.button": "Send a test e-mail",
  "emailNotice.test.result.ok": "Test of {date}: sent to {to}.",
  "emailNotice.test.result.off":
    "Test of {date}: not sent, the “Send notifications by e-mail” switch is off.",
  "emailNotice.test.result.incomplete":
    "Test of {date}: not sent, missing {list}.",
  "emailNotice.test.result.no_address":
    "Test of {date}: not sent, your login has no e-mail.",
  "emailNotice.test.result.failed":
    "Test of {date}: failed. Provider's answer: {error}",
  "emailNotice.test.subject": "Portal test e-mail",
  "emailNotice.test.body":
    "If you received this message, the Wellmix portal notification e-mails are ready.",
  "emailNotice.lastFailure": "Last notification not sent: {date} ({error}).",
  "settings.error.email_incomplete":
    "To turn on e-mail sending, complete the provider: server, port, sender e-mail and password.",
  "settings.error.email_host_invalid":
    "Invalid SMTP server (letters, numbers, dot and hyphen only).",
  "settings.error.email_port_invalid": "Invalid port (1 to 65535).",
  "settings.error.email_security_invalid": "Choose the connection security.",
  "settings.error.email_user_invalid": "Invalid SMTP user.",
  "settings.error.email_name_invalid":
    "Invalid sender name (up to 120 characters, on one line).",
  "settings.error.email_address_invalid": "Invalid sender e-mail.",
  "settings.error.email_portal_url_invalid":
    "Invalid portal address: only the beginning, like https://portal-wellmix.vercel.app.",
  "settings.error.email_password_invalid":
    "Invalid SMTP password (up to 500 characters, on one line).",
  "settings.error.email_template_invalid":
    "Invalid template: use only the variables {nome}, {assunto}, {mensagem}, {link} and {pedido}, with the subject on one line of up to 200 characters and the text up to 5,000.",
  "settings.error.email_no_encryption":
    "The server has no encryption key (SANKHYA_ENCRYPTION_KEY or SESSION_SECRET): the e-mail password was not saved.",
};

export const zh: Record<keyof typeof pt, string> = {
  "emailNotice.group": "通知邮件",
  "emailNotice.hint":
    "默认关闭（业主，2026/12/21）。开启且服务商配置完整时，铃铛中的每条通知（聊天消息除外）也会按通知类型的模板、以收件人的语言发送到其登录邮箱。关闭时不发送任何邮件，除铃铛通知外不保存任何内容。",
  "emailNotice.enabled": "通过邮件发送通知",
  "emailNotice.enabledHint":
    "服务商配置完整（服务器、端口、发件人邮箱和密码）后才能开启。",
  "emailNotice.state.off": "已关闭",
  "emailNotice.state.on": "已开启",
  "emailNotice.state.complete": "服务商配置完整",
  "emailNotice.state.missing": "缺少：{list}",
  "emailNotice.missing.host": "服务器",
  "emailNotice.missing.port": "端口",
  "emailNotice.missing.fromAddress": "发件人邮箱",
  "emailNotice.missing.password": "密码",
  "emailNotice.provider.title": "服务商（SMTP）",
  "emailNotice.provider.hint":
    "与 Supabase 的 SMTP（Authentication → Emails → SMTP Settings）相同的数据，它已在发送登录邮件。",
  "emailNotice.host": "SMTP 服务器",
  "emailNotice.port": "端口",
  "emailNotice.security": "安全",
  "emailNotice.security.ssl": "SSL/TLS（端口 465）",
  "emailNotice.security.starttls": "STARTTLS（端口 587）",
  "emailNotice.user": "用户名",
  "emailNotice.password": "密码或 API 密钥",
  "emailNotice.password.placeholder": "留空则保留已保存的",
  "emailNotice.password.set": "已于 {date} 设置。",
  "emailNotice.password.none": "未设置。",
  "emailNotice.password.unusable":
    "已保存的密码无法用当前服务器密钥解开：请重新保存。",
  "emailNotice.password.clear": "删除已保存的密码",
  "emailNotice.fromName": "发件人名称",
  "emailNotice.fromAddress": "发件人邮箱",
  "emailNotice.portalUrl": "链接中的门户地址",
  "emailNotice.portalUrl.hint": "留空：{url}。",
  "emailNotice.portalUrl.hintNone": "留空时，邮件中只有页面路径。",
  "emailNotice.templates.title": "消息模板",
  "emailNotice.templates.hint":
    "每种通知类型、每种语言一个模板（按收件人的语言）。留空则恢复默认模板。",
  "emailNotice.templates.vars": "变量：",
  "emailNotice.var.nome": "收件人姓名",
  "emailNotice.var.assunto": "通知主题",
  "emailNotice.var.mensagem": "通知正文",
  "emailNotice.var.link": "在门户中打开的地址",
  "emailNotice.var.pedido": "订单号（通知与订单相关时）",
  "emailNotice.templates.subject": "主题",
  "emailNotice.templates.body": "正文",
  "emailNotice.templates.custom": "已修改",
  "emailNotice.templates.default": "默认",
  "emailNotice.tpl.action.subject": "Wellmix · {assunto}",
  "emailNotice.tpl.action.body":
    "{nome}，您好：\n\nWellmix 门户需要您处理：\n\n{assunto}\n{mensagem}\n\n打开：{link}\n\n此邮件为自动发送，请在门户中回复。",
  "emailNotice.tpl.alert.subject": "Wellmix · {assunto}",
  "emailNotice.tpl.alert.body":
    "{nome}，您好：\n\n请注意这条 Wellmix 门户通知：\n\n{assunto}\n{mensagem}\n\n打开：{link}\n\n此邮件为自动发送，请在门户中回复。",
  "emailNotice.tpl.info.subject": "Wellmix · {assunto}",
  "emailNotice.tpl.info.body":
    "{nome}，您好：\n\nWellmix 门户有新动态：\n\n{assunto}\n{mensagem}\n\n打开：{link}\n\n此邮件为自动发送，请在门户中回复。",
  "emailNotice.tpl.done.subject": "Wellmix · {assunto}",
  "emailNotice.tpl.done.body":
    "{nome}，您好：\n\nWellmix 门户中已完成：\n\n{assunto}\n{mensagem}\n\n打开：{link}\n\n此邮件为自动发送，请在门户中回复。",
  "emailNotice.test.title": "发送测试邮件",
  "emailNotice.test.hint":
    "发送到您的邮箱（{email}），使用“通知”模板。仅在开关开启且服务商已保存并完整时发送；失败时显示服务商的回复。",
  "emailNotice.test.hintNoAddress": "您的登录没有邮箱：测试邮件无处可发。",
  "emailNotice.test.button": "发送测试邮件",
  "emailNotice.test.result.ok": "{date} 的测试：已发送到 {to}。",
  "emailNotice.test.result.off":
    "{date} 的测试：未发送，“通过邮件发送通知”开关已关闭。",
  "emailNotice.test.result.incomplete": "{date} 的测试：未发送，缺少 {list}。",
  "emailNotice.test.result.no_address":
    "{date} 的测试：未发送，您的登录没有邮箱。",
  "emailNotice.test.result.failed": "{date} 的测试：失败。服务商回复：{error}",
  "emailNotice.test.subject": "门户测试邮件",
  "emailNotice.test.body":
    "如果您收到此消息，说明 Wellmix 门户的通知邮件已就绪。",
  "emailNotice.lastFailure": "最近一条未发出的通知：{date}（{error}）。",
  "settings.error.email_incomplete":
    "要开启邮件发送，请完善服务商：服务器、端口、发件人邮箱和密码。",
  "settings.error.email_host_invalid":
    "SMTP 服务器无效（只能包含字母、数字、点和连字符）。",
  "settings.error.email_port_invalid": "端口无效（1 到 65535）。",
  "settings.error.email_security_invalid": "请选择连接安全方式。",
  "settings.error.email_user_invalid": "SMTP 用户名无效。",
  "settings.error.email_name_invalid":
    "发件人名称无效（最多 120 个字符，一行）。",
  "settings.error.email_address_invalid": "发件人邮箱无效。",
  "settings.error.email_portal_url_invalid":
    "门户地址无效：只填开头部分，例如 https://portal-wellmix.vercel.app。",
  "settings.error.email_password_invalid":
    "SMTP 密码无效（最多 500 个字符，一行）。",
  "settings.error.email_template_invalid":
    "模板无效：只能使用变量 {nome}、{assunto}、{mensagem}、{link} 和 {pedido}，主题为一行且最多 200 个字符，正文最多 5000 个字符。",
  "settings.error.email_no_encryption":
    "服务器没有加密密钥（SANKHYA_ENCRYPTION_KEY 或 SESSION_SECRET）：邮件密码未保存。",
};
