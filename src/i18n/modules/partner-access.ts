/**
 * Dicionário do módulo "partner-access" (Gestão de telas dos logins externos,
 * docs/PARTNER_ACCESS.md): mesmas chaves em pt, en e zh.
 */
export const pt = {
  "partnerAccess.title": "Gestão de telas",
  "partnerAccess.subtitle":
    "Que telas cada tipo de login externo abre e quais aparecem no menu. O catálogo mostra todas as telas do portal, inclusive as bloqueadas.",
  "partnerAccess.back": "Outros parceiros",
  "partnerAccess.tab.profile": "Por tipo ou perfil",
  "partnerAccess.tab.screen": "Por tela",
  "partnerAccess.tab.copy": "Copiar acesso à tela",
  "partnerAccess.tab.compare": "Comparar acessos",
  "partnerAccess.profile": "Tipo ou perfil",
  "partnerAccess.kind.type": "Tipo de parceiro",
  "partnerAccess.kind.role": "Papel de login",
  "partnerAccess.users": "{n} login(s) ativo(s)",
  "partnerAccess.custom": "Personalizado",
  "partnerAccess.factory": "Padrão de fábrica",
  "partnerAccess.factory.type": "Padrão: o mesmo do Fornecedor",
  "partnerAccess.col.screen": "Tela",
  "partnerAccess.col.module": "Módulo",
  "partnerAccess.col.origin": "Feita para",
  "partnerAccess.col.state": "Situação",
  "partnerAccess.col.open": "Abre",
  "partnerAccess.col.menu": "No menu",
  "partnerAccess.col.source": "Origem da configuração",
  "partnerAccess.col.route": "Endereço",
  "partnerAccess.state.open": "Liberada",
  "partnerAccess.state.blocked": "Bloqueada",
  "partnerAccess.state.internal": "Interna da Wellmix",
  "partnerAccess.state.other": "De outra classe de login",
  "partnerAccess.emptyForProfile":
    "Esta tela não tem dados para o seu tipo de login.",
  "partnerAccess.home.noTasks":
    "As pendências não fazem parte do seu acesso. Use o menu para abrir as suas telas.",
  "partnerAccess.limited":
    "Feita para {origin}: neste perfil abre sem dados (ou volta ao início) até ser adaptada.",
  "partnerAccess.error.partner_access_not_adapted":
    "Essa tela foi feita para outra classe de login e ainda não foi adaptada para este perfil: liberá-la agora mostraria dados sem o filtro da empresa.",
  "partnerAccess.otherHint":
    "Qualquer tela de login externo pode ser liberada a qualquer perfil. As que mostram os dados da própria empresa (Início, Pendências, Notificações, Mensagens, Pedidos e Multas) funcionam inteiras: cada login vê só o que é da empresa dele (Multas fica vazia para quem nunca é o responsável por uma multa). As outras foram feitas para os registros de um papel e, em outro perfil, abrem sem dados até serem adaptadas.",
  "partnerAccess.state.always": "Sempre aberta",
  "partnerAccess.origin.wellmix": "Equipe Wellmix",
  "partnerAccess.source.default": "Padrão",
  "partnerAccess.source.manual": "Liberada à mão",
  "partnerAccess.source.copy": "Cópia de {from}",
  "partnerAccess.internalHint":
    "Telas internas da Wellmix mostram dados de todos os parceiros e ainda não podem ser liberadas a um login externo. As telas da equipe são configuradas em Equipe Acessos e Parceiros → Funções e acessos.",
  "partnerAccess.dataHint":
    "Liberar uma tela não muda os dados: cada login continua vendo só os registros da própria empresa.",
  "partnerAccess.filter.search": "Buscar tela",
  "partnerAccess.filter.state": "Situação",
  "partnerAccess.filter.all": "Todas",
  "partnerAccess.filter.apply": "Filtrar",
  "partnerAccess.save": "Salvar telas deste perfil",
  "partnerAccess.save.confirm":
    "Salvar as telas de {profile}? A mudança vale para {n} login(s) ativo(s), na próxima tela que abrirem.",
  "partnerAccess.reset": "Restaurar o padrão",
  "partnerAccess.reset.confirm":
    "Restaurar {profile} ao padrão de fábrica? Vale para {n} login(s) ativo(s).",
  "partnerAccess.saved": "Gestão de telas salva: {n} mudança(s).",
  "partnerAccess.saved.none": "Nada mudou.",
  "partnerAccess.saved.reset": "O perfil voltou ao padrão de fábrica.",
  "partnerAccess.screen.pick": "Tela",
  "partnerAccess.screen.wellmix":
    "Equipe Wellmix: pelas funções de cada login (Equipe Acessos e Parceiros → Funções e acessos). O administrador abre todas.",
  "partnerAccess.copy.from": "Origem",
  "partnerAccess.copy.to": "Destino",
  "partnerAccess.copy.screens": "Telas a copiar",
  "partnerAccess.copy.mode": "Como aplicar",
  "partnerAccess.copy.mode.add": "Adicionar (só acrescenta)",
  "partnerAccess.copy.mode.replace": "Substituir (iguala à origem; pode tirar)",
  "partnerAccess.copy.preview": "Ver o que muda",
  "partnerAccess.copy.previewTitle": "Prévia: {from} → {to}",
  "partnerAccess.copy.apply": "Aplicar a cópia",
  "partnerAccess.copy.none":
    "Nada muda no destino: ele já tem essas telas como a origem.",
  "partnerAccess.copy.impact": "Afeta {n} login(s) ativo(s) do destino.",
  "partnerAccess.copy.hint":
    "A origem não muda. Depois da cópia, o destino pode ser editado à parte.",
  "partnerAccess.change.added": "Passa a abrir",
  "partnerAccess.change.removed": "Deixa de abrir",
  "partnerAccess.change.menu_shown": "Passa a aparecer no menu",
  "partnerAccess.change.menu_hidden": "Sai do menu",
  "partnerAccess.compare.a": "Perfil A",
  "partnerAccess.compare.b": "Perfil B",
  "partnerAccess.compare.run": "Comparar",
  "partnerAccess.compare.same": "Os dois perfis têm as mesmas telas e menu.",
  "partnerAccess.compare.onlyDiff": "Diferenças: {n}",
  "partnerAccess.yes": "Sim",
  "partnerAccess.no": "Não",
  "partnerAccess.hiddenMenu": "Abre, fora do menu",
  "partnerAccess.adminOnly": "Só o administrador abre a Gestão de telas.",
  "partnerAccess.link": "Gestão de telas",
  "partnerAccess.configure": "Configurar telas",
  "partnerAccess.partyProfile": "Telas deste parceiro: perfil {profile}",
  "partnerAccess.error.partner_access_profile":
    "Escolha um tipo ou perfil válido (origem e destino diferentes).",
  "partnerAccess.error.partner_access_pick":
    "Marque ao menos uma tela para copiar.",
  "partnerAccess.error.partner_access_internal_screen":
    "Essa tela é interna da Wellmix e não pode ser liberada a um login externo.",
  "partnerAccess.error.forbidden": "Só o administrador muda a Gestão de telas.",
  "partnerTypes.allowLogin": "Os usuários deste tipo podem ter login",
  "partnerTypes.allowLoginHint":
    "O login começa com as mesmas telas do Fornecedor e vê só os registros da própria empresa. Ajuste depois na Gestão de telas.",
  "partnerTypes.login.yes": "Com login",
  "partnerTypes.login.no": "Sem login",
  "partnerAccess.login.create": "Gerar login de acesso",
  "partnerAccess.login.card": "Logins de acesso ao portal",
  "partnerAccess.login.col": "Login de acesso",
  "partnerAccess.login.count": "{n} login(s)",
  "partnerAccess.kind.groups.type": "Tipos de parceiro",
  "partnerAccess.kind.groups.role": "Papéis de login",
  "partnerAccess.kindHint":
    "Tipo de parceiro é a categoria do cadastro (Supplier/Trading, Factory, GP e os criados no painel). Papel de login é como a pessoa entra no portal (Fornecedor, Cliente, Agência…). “Supplier/Trading” é um tipo de parceiro; “Fornecedor” é um papel de login: cada um tem as suas telas.",
  "partnerAccess.state.hidden": "Liberada, fora do menu",
  "partnerAccess.filter.state.open": "Liberada (abre)",
  "partnerAccess.filter.state.hidden": "Fora do menu (abre pelo endereço)",
  "partnerAccess.filter.state.blocked": "Bloqueada",
  "partnerAccess.filter.state.internal": "Interna da Wellmix",
  "partnerAccess.search.placeholder": "Nome ou endereço (ex.: /app/orders)",
  "partnerAccess.col.sourceShort": "Origem",
  "partnerAccess.col.logins": "Logins ativos",
  "partnerAccess.source.removed": "Bloqueada fora do padrão",
  "partnerAccess.source.menuHidden": "Tirada do menu à mão",
  "partnerAccess.notApplicable": "Não se aplica",
  "partnerAccess.row.details": "Detalhes",
  "partnerAccess.row.detailsOf": "Ver detalhes de {screen}",
  "partnerAccess.row.routes": "Endereços",
  "partnerAccess.module.count": "{open} de {n} abrem",
  "partnerAccess.locked":
    "Sempre aberta: não pode ser bloqueada nem tirada do menu",
  // A tela de entrada (/app) nos perfis externos (dono, 15/11/2026): na
  // Wellmix é o Control Tower; no login externo, a página de entrada dele.
  "partnerAccess.home.partner": "Início (Pendências do login)",
  "partnerAccess.home.plain": "Início",
  "partnerAccess.home.customer": "Início (vitrine ou solicitações)",
  "partnerAccess.home.any": "Início (página de entrada do login)",
  "partnerAccess.home.hint":
    "Na equipe Wellmix esta tela é o Control Tower; o login externo não vê o Control Tower.",
  "partnerAccess.menuNeedsOpen": "Só aparece no menu se a tela abrir",
  "partnerAccess.hiddenNote":
    "Abre pelo endereço direto (e pelos links das outras telas), mas não tem atalho no menu.",
  "partnerAccess.blockedNote":
    "Não abre para este perfil: o menu não mostra e o endereço direto recusa.",
  "partnerAccess.noMatch": "Nenhuma tela com esse filtro.",
  "partnerAccess.saveTarget": "Salvando em:",
  "partnerAccess.saveAll": "Salvar alterações",
  "partnerAccess.unsaved": "Alterações não salvas",
  "partnerAccess.saved.profile":
    "Acessos de {profile} salvos no servidor: {n} mudança(s).",
  "partnerAccess.saved.copy":
    "Cópia aplicada em {profile} e salva no servidor: {n} mudança(s).",
  "partnerAccess.view.label": "Visão",
  "partnerAccess.edit": "Editar",
  "partnerAccess.panel.close": "Fechar",
  "partnerAccess.compare.title": "Comparar acessos",
  "partnerAccess.compare.hint": "Só consulta: nada é gravado daqui.",
  "partnerAccess.compare.showAll":
    "Mostrar todas as telas (não só as diferenças)",
  "partnerAccess.compare.summary":
    "{n} tela(s) diferentes · em “Abre”: {open} · em “No menu”: {menu}",
  "partnerAccess.compare.menuNote":
    "“No menu” só se compara quando os dois perfis abrem a tela; “—” quer dizer que a tela não abre.",
  "partnerAccess.copy.title": "Copiar acesso",
  "partnerAccess.copy.selected": "Telas selecionadas",
  "partnerAccess.copy.whatChanges": "Ver o que muda",
  "partnerAccess.copy.pickHint":
    "Escolha a origem, o destino e as telas: a prévia aparece aqui, tela a tela, antes de aplicar.",
  "partnerAccess.copy.summary":
    "{n} mudança(s) em {to}, para {users} login(s) ativo(s).",
  "partnerAccess.copy.noChange.title": "Nenhuma alteração necessária",
  "partnerAccess.copy.noChange.body":
    "{to} já tem os mesmos acessos nas telas selecionadas.",
  "partnerAccess.copy.result": "O que acontece",
  "partnerAccess.copy.unchanged": "Sem mudança",
  "partnerAccess.copy.becomes": "passa a",
  "partnerAccess.copy.applyButton": "Aplicar cópia",
  "partnerAccess.copy.confirm":
    "Aplicar a cópia de {from} para {to}? {n} mudança(s) em {to}, para {users} login(s) ativo(s). A origem não muda.",
  "partnerAccess.error.partner_access_stale":
    "Os acessos do destino mudaram depois da prévia. Confira a prévia nova e aplique de novo.",
  "partnerAccess.copy.mode.hint":
    "Adicionar só acrescenta ao destino o que a origem abre. Substituir deixa cada tela escolhida igual à da origem, mesmo que tire acesso do destino.",
  // Ligação com Tipos de parceiro (dono, 16/11/2026).
  "partnerAccess.editType": "Editar tipo",
  "partnerAccess.editType.hint":
    "Nome, descrição, situação e login do tipo ficam em Tipos de parceiro.",
  "partnerAccess.usersHint":
    "Logins ativos: as pessoas que entram no portal com este perfil. A quantidade de cadastros de empresa de cada tipo está em Tipos de parceiro.",
  "partnerAccess.missingProfile":
    "O endereço pediu o perfil “{profile}”, que não existe ou não tem login. Mostrando {shown}. Para configurar as telas de um tipo, ele precisa permitir login em Tipos de parceiro.",
  "partnerAccess.missingProfile.types": "Ver tipos de parceiro",
};

export const en: typeof pt = {
  "partnerAccess.title": "Screen management",
  "partnerAccess.subtitle":
    "Which screens each external login type opens and which appear in the menu. The catalog shows every portal screen, including the blocked ones.",
  "partnerAccess.back": "Other partners",
  "partnerAccess.tab.profile": "By type or profile",
  "partnerAccess.tab.screen": "By screen",
  "partnerAccess.tab.copy": "Copy screen access",
  "partnerAccess.tab.compare": "Compare access",
  "partnerAccess.profile": "Type or profile",
  "partnerAccess.kind.type": "Partner type",
  "partnerAccess.kind.role": "Login role",
  "partnerAccess.users": "{n} active login(s)",
  "partnerAccess.custom": "Customized",
  "partnerAccess.factory": "Built-in default",
  "partnerAccess.factory.type": "Default: same as Supplier (Fornecedor)",
  "partnerAccess.col.screen": "Screen",
  "partnerAccess.col.module": "Module",
  "partnerAccess.col.origin": "Built for",
  "partnerAccess.col.state": "Status",
  "partnerAccess.col.open": "Opens",
  "partnerAccess.col.menu": "In menu",
  "partnerAccess.col.source": "Setting origin",
  "partnerAccess.col.route": "Address",
  "partnerAccess.state.open": "Granted",
  "partnerAccess.state.blocked": "Blocked",
  "partnerAccess.state.internal": "Wellmix internal",
  "partnerAccess.state.other": "From another login class",
  "partnerAccess.emptyForProfile":
    "This screen has no data for your login type.",
  "partnerAccess.home.noTasks":
    "Tasks are not part of your access. Use the menu to open your screens.",
  "partnerAccess.limited":
    "Built for {origin}: in this profile it opens with no data (or returns home) until adapted.",
  "partnerAccess.error.partner_access_not_adapted":
    "That screen was built for another login class and has not been adapted to this profile yet: granting it now would show data without the company filter.",
  "partnerAccess.otherHint":
    "Any external-login screen can be granted to any profile. Those that show the company's own data (Home, Tasks, Notifications, Messages, Orders and Penalties) work fully: each login sees only what belongs to its company (Penalties stays empty for a company that is never the responsible party). The others were built for the records of one role and, in another profile, open with no data until adapted.",
  "partnerAccess.state.always": "Always open",
  "partnerAccess.origin.wellmix": "Wellmix team",
  "partnerAccess.source.default": "Default",
  "partnerAccess.source.manual": "Granted by hand",
  "partnerAccess.source.copy": "Copied from {from}",
  "partnerAccess.internalHint":
    "Wellmix internal screens show data of every partner and cannot be granted to an external login yet. Team screens are set in Team, Access and Partners → Functions and access.",
  "partnerAccess.dataHint":
    "Granting a screen does not change the data: each login still sees only its own company's records.",
  "partnerAccess.filter.search": "Search screen",
  "partnerAccess.filter.state": "Status",
  "partnerAccess.filter.all": "All",
  "partnerAccess.filter.apply": "Filter",
  "partnerAccess.save": "Save this profile's screens",
  "partnerAccess.save.confirm":
    "Save the screens of {profile}? The change applies to {n} active login(s), on the next screen they open.",
  "partnerAccess.reset": "Restore default",
  "partnerAccess.reset.confirm":
    "Restore {profile} to the built-in default? Applies to {n} active login(s).",
  "partnerAccess.saved": "Screen management saved: {n} change(s).",
  "partnerAccess.saved.none": "Nothing changed.",
  "partnerAccess.saved.reset": "The profile is back to the built-in default.",
  "partnerAccess.screen.pick": "Screen",
  "partnerAccess.screen.wellmix":
    "Wellmix team: by each login's functions (Team, Access and Partners → Functions and access). The administrator opens all.",
  "partnerAccess.copy.from": "Source",
  "partnerAccess.copy.to": "Destination",
  "partnerAccess.copy.screens": "Screens to copy",
  "partnerAccess.copy.mode": "How to apply",
  "partnerAccess.copy.mode.add": "Add (only adds)",
  "partnerAccess.copy.mode.replace": "Replace (matches the source; may remove)",
  "partnerAccess.copy.preview": "See what changes",
  "partnerAccess.copy.previewTitle": "Preview: {from} → {to}",
  "partnerAccess.copy.apply": "Apply the copy",
  "partnerAccess.copy.none":
    "Nothing changes in the destination: it already matches the source.",
  "partnerAccess.copy.impact":
    "Affects {n} active login(s) of the destination.",
  "partnerAccess.copy.hint":
    "The source does not change. After copying, the destination can be edited on its own.",
  "partnerAccess.change.added": "Starts opening",
  "partnerAccess.change.removed": "Stops opening",
  "partnerAccess.change.menu_shown": "Appears in the menu",
  "partnerAccess.change.menu_hidden": "Leaves the menu",
  "partnerAccess.compare.a": "Profile A",
  "partnerAccess.compare.b": "Profile B",
  "partnerAccess.compare.run": "Compare",
  "partnerAccess.compare.same": "Both profiles have the same screens and menu.",
  "partnerAccess.compare.onlyDiff": "Differences: {n}",
  "partnerAccess.yes": "Yes",
  "partnerAccess.no": "No",
  "partnerAccess.hiddenMenu": "Opens, not in menu",
  "partnerAccess.adminOnly": "Only the administrator opens Screen management.",
  "partnerAccess.link": "Screen management",
  "partnerAccess.configure": "Configure screens",
  "partnerAccess.partyProfile": "This partner's screens: profile {profile}",
  "partnerAccess.error.partner_access_profile":
    "Choose a valid type or profile (source and destination must differ).",
  "partnerAccess.error.partner_access_pick":
    "Tick at least one screen to copy.",
  "partnerAccess.error.partner_access_internal_screen":
    "That screen is Wellmix internal and cannot be granted to an external login.",
  "partnerAccess.error.forbidden":
    "Only the administrator changes Screen management.",
  "partnerTypes.allowLogin": "Users of this type may have a login",
  "partnerTypes.allowLoginHint":
    "The login starts with the same screens as the Supplier and sees only its own company's records. Adjust later in Screen management.",
  "partnerTypes.login.yes": "With login",
  "partnerTypes.login.no": "No login",
  "partnerAccess.login.create": "Create portal login",
  "partnerAccess.login.card": "Portal logins",
  "partnerAccess.login.col": "Portal login",
  "partnerAccess.login.count": "{n} login(s)",
  "partnerAccess.kind.groups.type": "Partner types",
  "partnerAccess.kind.groups.role": "Login roles",
  "partnerAccess.kindHint":
    "A partner type is the category of the record (Supplier/Trading, Factory, GP and the ones created in the panel). A login role is how the person signs in to the portal (Supplier role, Customer, Agency…). “Supplier/Trading” the partner type and “Fornecedor” the login role are different: each has its own screens.",
  "partnerAccess.state.hidden": "Allowed, off the menu",
  "partnerAccess.filter.state.open": "Allowed (opens)",
  "partnerAccess.filter.state.hidden": "Off the menu (opens by address)",
  "partnerAccess.filter.state.blocked": "Blocked",
  "partnerAccess.filter.state.internal": "Wellmix internal",
  "partnerAccess.search.placeholder": "Name or address (e.g. /app/orders)",
  "partnerAccess.col.sourceShort": "Source",
  "partnerAccess.col.logins": "Active logins",
  "partnerAccess.source.removed": "Blocked off the default",
  "partnerAccess.source.menuHidden": "Taken off the menu by hand",
  "partnerAccess.notApplicable": "Not applicable",
  "partnerAccess.row.details": "Details",
  "partnerAccess.row.detailsOf": "Show details of {screen}",
  "partnerAccess.row.routes": "Addresses",
  "partnerAccess.module.count": "{open} of {n} open",
  "partnerAccess.locked":
    "Always open: cannot be blocked or taken off the menu",
  "partnerAccess.home.partner": "Home (the login's tasks)",
  "partnerAccess.home.plain": "Home",
  "partnerAccess.home.customer": "Home (storefront or requests)",
  "partnerAccess.home.any": "Home (the login's start page)",
  "partnerAccess.home.hint":
    "For the Wellmix team this screen is the Control Tower; external logins never see the Control Tower.",
  "partnerAccess.menuNeedsOpen": "Only shows in the menu if the screen opens",
  "partnerAccess.hiddenNote":
    "Opens by direct address (and by links from other screens), but has no menu shortcut.",
  "partnerAccess.blockedNote":
    "Does not open for this profile: the menu hides it and the direct address is refused.",
  "partnerAccess.noMatch": "No screen matches this filter.",
  "partnerAccess.saveTarget": "Saving to:",
  "partnerAccess.saveAll": "Save changes",
  "partnerAccess.unsaved": "Unsaved changes",
  "partnerAccess.saved.profile":
    "Access for {profile} saved on the server: {n} change(s).",
  "partnerAccess.saved.copy":
    "Copy applied to {profile} and saved on the server: {n} change(s).",
  "partnerAccess.view.label": "View",
  "partnerAccess.edit": "Edit",
  "partnerAccess.panel.close": "Close",
  "partnerAccess.compare.title": "Compare access",
  "partnerAccess.compare.hint": "Read only: nothing is saved from here.",
  "partnerAccess.compare.showAll":
    "Show all screens (not only the differences)",
  "partnerAccess.compare.summary":
    "{n} screen(s) differ · in “Opens”: {open} · in “In menu”: {menu}",
  "partnerAccess.compare.menuNote":
    "“In menu” is only compared when both profiles open the screen; “—” means the screen does not open.",
  "partnerAccess.copy.title": "Copy access",
  "partnerAccess.copy.selected": "Selected screens",
  "partnerAccess.copy.whatChanges": "What changes",
  "partnerAccess.copy.pickHint":
    "Choose the source, the target and the screens: the preview shows up here, screen by screen, before applying.",
  "partnerAccess.copy.summary":
    "{n} change(s) in {to}, for {users} active login(s).",
  "partnerAccess.copy.noChange.title": "No change needed",
  "partnerAccess.copy.noChange.body":
    "{to} already has the same access on the selected screens.",
  "partnerAccess.copy.result": "What happens",
  "partnerAccess.copy.unchanged": "No change",
  "partnerAccess.copy.becomes": "becomes",
  "partnerAccess.copy.applyButton": "Apply copy",
  "partnerAccess.copy.confirm":
    "Apply the copy from {from} to {to}? {n} change(s) in {to}, for {users} active login(s). The source does not change.",
  "partnerAccess.error.partner_access_stale":
    "The target's access changed after the preview. Check the new preview and apply again.",
  "partnerAccess.copy.mode.hint":
    "Add only adds to the target what the source opens. Replace makes each chosen screen equal to the source, even if it removes access from the target.",
  "partnerAccess.editType": "Edit type",
  "partnerAccess.editType.hint":
    "The type's name, description, status and login are in Partner types.",
  "partnerAccess.usersHint":
    "Active logins: the people who sign in to the portal with this profile. The number of company records of each type is in Partner types.",
  "partnerAccess.missingProfile":
    "The address asked for the profile “{profile}”, which does not exist or has no login. Showing {shown}. To configure a type's screens, the type must allow login in Partner types.",
  "partnerAccess.missingProfile.types": "See partner types",
};

export const zh: typeof pt = {
  "partnerAccess.title": "页面管理",
  "partnerAccess.subtitle":
    "每种外部登录类型可以打开哪些页面、哪些显示在菜单中。目录列出门户的全部页面，包括未开放的。",
  "partnerAccess.back": "其他合作方",
  "partnerAccess.tab.profile": "按类型或权限组",
  "partnerAccess.tab.screen": "按页面",
  "partnerAccess.tab.copy": "复制页面权限",
  "partnerAccess.tab.compare": "对比权限",
  "partnerAccess.profile": "类型或权限组",
  "partnerAccess.kind.type": "合作方类型",
  "partnerAccess.kind.role": "登录角色",
  "partnerAccess.users": "{n} 个有效登录",
  "partnerAccess.custom": "已自定义",
  "partnerAccess.factory": "系统默认",
  "partnerAccess.factory.type": "默认：与供应商相同",
  "partnerAccess.col.screen": "页面",
  "partnerAccess.col.module": "模块",
  "partnerAccess.col.origin": "原本面向",
  "partnerAccess.col.state": "状态",
  "partnerAccess.col.open": "可打开",
  "partnerAccess.col.menu": "显示在菜单",
  "partnerAccess.col.source": "设置来源",
  "partnerAccess.col.route": "地址",
  "partnerAccess.state.open": "已开放",
  "partnerAccess.state.blocked": "未开放",
  "partnerAccess.state.internal": "Wellmix 内部",
  "partnerAccess.state.other": "属于其他登录类别",
  "partnerAccess.emptyForProfile": "此页面没有适用于您登录类型的数据。",
  "partnerAccess.home.noTasks":
    "待办不在您的权限范围内。请使用菜单打开您的页面。",
  "partnerAccess.limited":
    "原本面向 {origin}：在此权限组中打开时没有数据（或返回首页），需调整后才有内容。",
  "partnerAccess.error.partner_access_not_adapted":
    "该页面是为其他登录类别设计的，尚未针对此权限组调整：现在开放会显示未按公司过滤的数据。",
  "partnerAccess.otherHint":
    "任何外部登录页面都可以开放给任何权限组。显示本公司数据的页面（首页、待办、通知、消息、订单和罚款）可完整使用：每个登录只能看到本公司的内容（从未被列为责任方的公司，罚款页面为空）。其余页面是为某一角色的记录设计的，在其他权限组中打开时没有数据，需调整后才有内容。",
  "partnerAccess.state.always": "始终开放",
  "partnerAccess.origin.wellmix": "Wellmix 团队",
  "partnerAccess.source.default": "默认",
  "partnerAccess.source.manual": "手动开放",
  "partnerAccess.source.copy": "复制自 {from}",
  "partnerAccess.internalHint":
    "Wellmix 内部页面会显示所有合作方的数据，暂不能开放给外部登录。团队页面在“团队、权限与合作伙伴 → 职能与权限”中设置。",
  "partnerAccess.dataHint":
    "开放页面不会改变数据范围：每个登录仍只能看到本公司的记录。",
  "partnerAccess.filter.search": "搜索页面",
  "partnerAccess.filter.state": "状态",
  "partnerAccess.filter.all": "全部",
  "partnerAccess.filter.apply": "筛选",
  "partnerAccess.save": "保存此权限组的页面",
  "partnerAccess.save.confirm":
    "保存 {profile} 的页面？将影响 {n} 个有效登录，在其下次打开页面时生效。",
  "partnerAccess.reset": "恢复默认",
  "partnerAccess.reset.confirm":
    "将 {profile} 恢复为系统默认？将影响 {n} 个有效登录。",
  "partnerAccess.saved": "页面管理已保存：{n} 项变更。",
  "partnerAccess.saved.none": "没有变更。",
  "partnerAccess.saved.reset": "该权限组已恢复系统默认。",
  "partnerAccess.screen.pick": "页面",
  "partnerAccess.screen.wellmix":
    "Wellmix 团队：按每个登录的职能（团队、权限与合作伙伴 → 职能与权限）。管理员可打开全部。",
  "partnerAccess.copy.from": "来源",
  "partnerAccess.copy.to": "目标",
  "partnerAccess.copy.screens": "要复制的页面",
  "partnerAccess.copy.mode": "应用方式",
  "partnerAccess.copy.mode.add": "追加（只增加）",
  "partnerAccess.copy.mode.replace": "替换（与来源一致；可能移除）",
  "partnerAccess.copy.preview": "查看变更",
  "partnerAccess.copy.previewTitle": "预览：{from} → {to}",
  "partnerAccess.copy.apply": "应用复制",
  "partnerAccess.copy.none": "目标没有变化：这些页面已与来源一致。",
  "partnerAccess.copy.impact": "将影响目标的 {n} 个有效登录。",
  "partnerAccess.copy.hint": "来源不会改变。复制后可单独编辑目标。",
  "partnerAccess.change.added": "开始可打开",
  "partnerAccess.change.removed": "不再可打开",
  "partnerAccess.change.menu_shown": "显示到菜单",
  "partnerAccess.change.menu_hidden": "从菜单移除",
  "partnerAccess.compare.a": "权限组 A",
  "partnerAccess.compare.b": "权限组 B",
  "partnerAccess.compare.run": "对比",
  "partnerAccess.compare.same": "两个权限组的页面和菜单相同。",
  "partnerAccess.compare.onlyDiff": "差异：{n}",
  "partnerAccess.yes": "是",
  "partnerAccess.no": "否",
  "partnerAccess.hiddenMenu": "可打开，不在菜单",
  "partnerAccess.adminOnly": "只有管理员可以打开页面管理。",
  "partnerAccess.link": "页面管理",
  "partnerAccess.configure": "设置页面",
  "partnerAccess.partyProfile": "该合作方的页面：权限组 {profile}",
  "partnerAccess.error.partner_access_profile":
    "请选择有效的类型或权限组（来源与目标不能相同）。",
  "partnerAccess.error.partner_access_pick": "请至少勾选一个要复制的页面。",
  "partnerAccess.error.partner_access_internal_screen":
    "该页面为 Wellmix 内部页面，不能开放给外部登录。",
  "partnerAccess.error.forbidden": "只有管理员可以修改页面管理。",
  "partnerTypes.allowLogin": "此类型的用户可以登录",
  "partnerTypes.allowLoginHint":
    "登录初始拥有与供应商相同的页面，只能看到本公司的记录。之后可在页面管理中调整。",
  "partnerTypes.login.yes": "可登录",
  "partnerTypes.login.no": "不可登录",
  "partnerAccess.login.create": "创建登录账号",
  "partnerAccess.login.card": "门户登录账号",
  "partnerAccess.login.col": "登录账号",
  "partnerAccess.login.count": "{n} 个账号",
  "partnerAccess.kind.groups.type": "合作方类型",
  "partnerAccess.kind.groups.role": "登录角色",
  "partnerAccess.kindHint":
    "合作方类型是档案的分类（Supplier/Trading、Factory、GP 以及在面板中创建的类型）。登录角色是此人登录门户的身份（供应商、客户、代理……）。“Supplier/Trading”是合作方类型，“供应商”是登录角色：各自有自己的页面。",
  "partnerAccess.state.hidden": "已开放，不在菜单中",
  "partnerAccess.filter.state.open": "已开放（可打开）",
  "partnerAccess.filter.state.hidden": "不在菜单中（可通过地址打开）",
  "partnerAccess.filter.state.blocked": "已屏蔽",
  "partnerAccess.filter.state.internal": "Wellmix 内部",
  "partnerAccess.search.placeholder": "名称或地址（例如 /app/orders）",
  "partnerAccess.col.sourceShort": "来源",
  "partnerAccess.col.logins": "活跃登录",
  "partnerAccess.source.removed": "按默认之外屏蔽",
  "partnerAccess.source.menuHidden": "手动移出菜单",
  "partnerAccess.notApplicable": "不适用",
  "partnerAccess.row.details": "详情",
  "partnerAccess.row.detailsOf": "查看 {screen} 的详情",
  "partnerAccess.row.routes": "地址",
  "partnerAccess.module.count": "{n} 个中开放 {open} 个",
  "partnerAccess.locked": "始终开放：不能屏蔽，也不能移出菜单",
  "partnerAccess.home.partner": "首页（该账号的待办）",
  "partnerAccess.home.plain": "首页",
  "partnerAccess.home.customer": "首页（商品橱窗或申请）",
  "partnerAccess.home.any": "首页（账号的入口页）",
  "partnerAccess.home.hint":
    "对 Wellmix 团队来说此页面是控制塔；外部账号看不到控制塔。",
  "partnerAccess.menuNeedsOpen": "页面开放后才会出现在菜单中",
  "partnerAccess.hiddenNote":
    "可通过直接地址（以及其他页面的链接）打开，但菜单中没有快捷方式。",
  "partnerAccess.blockedNote": "此配置不开放：菜单不显示，直接地址也会被拒绝。",
  "partnerAccess.noMatch": "没有符合此筛选的页面。",
  "partnerAccess.saveTarget": "保存到：",
  "partnerAccess.saveAll": "保存更改",
  "partnerAccess.unsaved": "有未保存的更改",
  "partnerAccess.saved.profile":
    "{profile} 的访问权限已在服务器保存：{n} 处更改。",
  "partnerAccess.saved.copy": "已复制到 {profile} 并在服务器保存：{n} 处更改。",
  "partnerAccess.view.label": "视图",
  "partnerAccess.edit": "编辑",
  "partnerAccess.panel.close": "关闭",
  "partnerAccess.compare.title": "比较访问权限",
  "partnerAccess.compare.hint": "仅供查看：此处不保存任何内容。",
  "partnerAccess.compare.showAll": "显示所有页面（不只是差异）",
  "partnerAccess.compare.summary":
    "{n} 个页面不同 · “可打开”：{open} · “在菜单中”：{menu}",
  "partnerAccess.compare.menuNote":
    "只有两个配置都能打开页面时才比较“在菜单中”；“—”表示页面不开放。",
  "partnerAccess.copy.title": "复制访问权限",
  "partnerAccess.copy.selected": "已选页面",
  "partnerAccess.copy.whatChanges": "查看变化",
  "partnerAccess.copy.pickHint":
    "选择来源、目标和页面：应用前会在这里逐页显示预览。",
  "partnerAccess.copy.summary":
    "{to} 将有 {n} 处更改，影响 {users} 个活跃登录。",
  "partnerAccess.copy.noChange.title": "无需更改",
  "partnerAccess.copy.noChange.body": "{to} 在所选页面上已有相同的访问权限。",
  "partnerAccess.copy.result": "结果",
  "partnerAccess.copy.unchanged": "无变化",
  "partnerAccess.copy.becomes": "变为",
  "partnerAccess.copy.applyButton": "应用复制",
  "partnerAccess.copy.confirm":
    "将 {from} 复制到 {to}？{to} 将有 {n} 处更改，影响 {users} 个活跃登录。来源不变。",
  "partnerAccess.error.partner_access_stale":
    "预览之后目标的访问权限已更改。请查看新的预览后再应用。",
  "partnerAccess.copy.mode.hint":
    "追加只把来源能打开的页面加到目标。替换让所选的每个页面与来源一致，即使会移除目标的访问权限。",
  "partnerAccess.editType": "编辑类型",
  "partnerAccess.editType.hint":
    "类型的名称、说明、状态和登录设置在“合作方类型”中。",
  "partnerAccess.usersHint":
    "有效登录：使用此配置登录门户的人员。各类型的公司档案数量见“合作方类型”。",
  "partnerAccess.missingProfile":
    "地址请求的配置“{profile}”不存在或没有登录。现在显示 {shown}。要设置某个类型的页面，该类型需要在“合作方类型”中允许登录。",
  "partnerAccess.missingProfile.types": "查看合作方类型",
};
