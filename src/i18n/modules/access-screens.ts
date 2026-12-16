/**
 * Dicionário do módulo "access" (telas por papel e por função, docs/ACCESS.md):
 * aviso de acesso negado, login sem função e a coluna "Telas" da equipe.
 * Mesmas chaves em pt, en e zh.
 */
export const pt = {
  "nav.import": "Importar planilha",
  "team.edit": "Editar acessos",
  "team.person.title": "Acessos de {name}",
  "team.person.back": "Voltar à equipe",
  "team.delete.open": "Excluir acesso",
  "team.delete.title": "Excluir acesso",
  "team.delete.close": "Fechar",
  "team.delete.body":
    "Esta pessoa vai perder o acesso à equipe Wellmix: não entra mais no portal e, se estiver com ele aberto, é desconectada na próxima tela. O histórico, os registros e a autoria do que ela fez continuam guardados.",
  "team.delete.reports":
    "{n} pessoa(s) respondem a ela: depois, escolha outro chefe em “Responde a”.",
  "team.delete.openWork":
    "{n} pendência(s) aberta(s) estão com ela: depois, use “Distribuir agora” na aba “Família e divisão” para passá-las a outra pessoa da divisão.",
  "team.delete.confirm": "Excluir acesso",
  "team.delete.self": "Você não pode excluir o próprio acesso.",
  "team.delete.lastAdmin":
    "Último administrador ativo da equipe: o acesso não pode ser excluído.",
  "team.saved.deleted": "Acesso excluído com sucesso",
  "team.error.delete_self": "Você não pode excluir o próprio acesso.",
  "team.error.delete_last_admin":
    "Este é o último administrador ativo da equipe: o acesso não pode ser excluído.",
  "team.delete.moveReports":
    "Passar as {n} pessoa(s) que respondem a ela para {name}, a quem ela responde",
  "team.delete.redistribute":
    "Redistribuir as {n} pendência(s) aberta(s) dela pela divisão da família de cada produto, como em “Distribuir agora”",
  "team.saved.deleted.reports": "{n} pessoa(s) passaram a responder a {name}.",
  "team.saved.deleted.work":
    "{n} pendência(s) passaram para outras pessoas da divisão.",
  "team.saved.deleted.left":
    "{n} pendência(s) dela ficaram sem responsável (família sem divisão ou divisão sem analista): ajuste na aba “Família e divisão” e use “Distribuir agora”.",
  "team.error.delete_followup":
    "O acesso foi excluído, mas não deu para passar tudo: confira “Responde a” de quem respondia a ela e use “Distribuir agora” na aba “Família e divisão”.",
  "team.block.data": "Dados",
  "team.block.functions": "Funções (o que a pessoa faz no processo)",
  "team.block.screens": "Telas que o login abre",
  "team.screens.mode.default": "Padrão das funções",
  "team.screens.mode.custom": "Personalizado (marcar uma a uma)",
  "team.screens.mode.hint":
    "No padrão, as caixas mostram as telas que as funções marcadas acima liberam e mudam na hora. No personalizado, valem só as caixas marcadas abaixo, inclusive as do Início; o que você marcar ou desmarcar à mão continua quando as funções mudarem. O nível não muda as telas. O administrador pode liberar qualquer tela, inclusive Financeiro.",
  "team.screens.custom": "Personalizado ({n} telas)",
  "team.screens.default": "Padrão das funções ({n} telas)",
  "team.screens.adminNote":
    "Administrador: abre todas as telas; não há o que marcar.",
  "team.screens.saveHint": "As telas valem na próxima tela que a pessoa abrir.",
  "function.desc.buyer":
    "abre RFQ, escolhe fornecedor, valida ficha e imagens, acompanha produção e recebimento",
  "function.desc.purchasing_assistant":
    "o mesmo do Analista de compras: abre RFQ, escolhe fornecedor, valida ficha e imagens, acompanha produção e recebimento",
  "function.desc.product_manager":
    "libera dumping; cuida de produto, linha, vitrine, marketing e pós-venda",
  "function.desc.planner":
    "aprova o pré-custo (1º nível), acompanha ETD, follow, containers e fretes",
  "function.desc.catalog":
    "valida o cadastro do produto no pedido, importa fichas e planilhas",
  "function.desc.finance": "valida e paga o numerário dentro do pedido",
  "function.desc.purchasing_director":
    "aprova o pré-custo (2º nível), painéis e auditoria",
  "function.desc.executive_director":
    "aprova o pré-custo acima do limite (3º nível), painéis e auditoria",
  "function.desc.designer": "artes, embalagem, fotos e marketing",
  "function.desc.comex_internal":
    "rastreia o container todo dia, da fábrica ao embarque; acompanha containers e fretes",
  "access.denied":
    "Você não tem acesso a {screen}. Peça ao administrador em Equipe Acessos e Parceiros.",
  "access.noFunction":
    "Seu login ainda não tem função nem tela liberada. Por enquanto você vê só o básico: Pendências, Painel de SLA, Notificações e Mensagens. Peça ao administrador para liberar seus acessos em Equipe Acessos e Parceiros.",
  "access.financeAdmin":
    "Financeiro (valores vendidos, recebidos, pagos e a pagar) é só do administrador.",
  "team.col.screens": "Telas",
  "team.screens.base": "Só o básico (Pendências, SLA, Notificações, Mensagens)",
  "team.screens.all": "Todas (administrador)",
  "team.screens.hint":
    "As telas seguem as funções marcadas, ou a lista marcada uma a uma em Editar acessos. Financeiro, Contas a pagar, Configurações e Equipe só abrem para o administrador ou para quem ele liberar.",
  "team.noFunction.notice":
    "{n} login(ns) sem função nem tela: veem só o básico. Abra Editar acessos para liberar.",
} as const;

export const en: Record<keyof typeof pt, string> = {
  "nav.import": "Import spreadsheet",
  "team.edit": "Edit access",
  "team.person.title": "Access for {name}",
  "team.person.back": "Back to team",
  "team.delete.open": "Delete access",
  "team.delete.title": "Delete access",
  "team.delete.close": "Close",
  "team.delete.body":
    "This person will lose access to the Wellmix team: they can no longer sign in to the portal and, if it is open, they are signed out on the next screen. Their history, records and authorship of what they did are kept.",
  "team.delete.reports":
    "{n} person(s) report to them: afterwards, choose another manager under “Reports to”.",
  "team.delete.openWork":
    "{n} open item(s) are with them: afterwards, use “Distribute now” on the “Family and division” tab to hand them to someone else in the division.",
  "team.delete.confirm": "Delete access",
  "team.delete.self": "You cannot delete your own access.",
  "team.delete.lastAdmin":
    "Last active administrator of the team: this access cannot be deleted.",
  "team.saved.deleted": "Access deleted successfully",
  "team.error.delete_self": "You cannot delete your own access.",
  "team.error.delete_last_admin":
    "This is the last active administrator of the team: the access cannot be deleted.",
  "team.delete.moveReports":
    "Move the {n} person(s) who report to them to {name}, their manager",
  "team.delete.redistribute":
    "Redistribute their {n} open item(s) by the division of each product's family, as in “Distribute now”",
  "team.saved.deleted.reports": "{n} person(s) now report to {name}.",
  "team.saved.deleted.work":
    "{n} open item(s) were handed to other people in the division.",
  "team.saved.deleted.left":
    "{n} of their open item(s) were left without an owner (family without a division or division without an analyst): fix it on the “Family and division” tab and use “Distribute now”.",
  "team.error.delete_followup":
    "The access was deleted, but not everything could be handed over: check “Reports to” for the people who reported to them and use “Distribute now” on the “Family and division” tab.",
  "team.block.data": "Details",
  "team.block.functions": "Functions (what the person does in the process)",
  "team.block.screens": "Screens this login opens",
  "team.screens.mode.default": "Function defaults",
  "team.screens.mode.custom": "Custom (tick one by one)",
  "team.screens.mode.hint":
    "With defaults, the boxes show the screens the functions ticked above grant, and they update right away. With custom, only the boxes ticked below count, including the Home ones; whatever you tick or untick by hand stays when the functions change. The level does not change screens. The admin can grant any screen, including Finance.",
  "team.screens.custom": "Custom ({n} screens)",
  "team.screens.default": "Function defaults ({n} screens)",
  "team.screens.adminNote": "Admin: opens every screen; nothing to tick.",
  "team.screens.saveHint": "Screens apply on the next page the person opens.",
  "function.desc.buyer":
    "opens RFQs, picks the supplier, validates sheet and images, follows production and receiving",
  "function.desc.purchasing_assistant":
    "same as the Purchasing analyst: opens RFQs, picks the supplier, validates sheet and images, follows production and receiving",
  "function.desc.product_manager":
    "releases dumping holds; owns product, line, storefront, marketing and after-sales",
  "function.desc.planner":
    "approves pre-cost (level 1), follows ETD, follow-ups, containers and freight",
  "function.desc.catalog":
    "validates the product record on the order, imports sheets and spreadsheets",
  "function.desc.finance":
    "validates and pays the customs cash inside the order",
  "function.desc.purchasing_director":
    "approves pre-cost (level 2), dashboards and audit",
  "function.desc.executive_director":
    "approves pre-cost above the limit (level 3), dashboards and audit",
  "function.desc.designer": "artwork, packaging, photos and marketing",
  "function.desc.comex_internal":
    "tracks the container every day, from the factory to shipping; follows containers and freight",
  "access.denied":
    "You do not have access to {screen}. Ask the admin in Team, Access and Partners.",
  "access.noFunction":
    "Your login has no function or screen yet. For now you see only the basics: My tasks, SLA panel, Notifications and Messages. Ask the admin to grant your access in Team, Access and Partners.",
  "access.financeAdmin":
    "Finance (sold, received, paid and payable amounts) is for the admin only.",
  "team.col.screens": "Screens",
  "team.screens.base": "Basics only (tasks, SLA, notifications, messages)",
  "team.screens.all": "All (admin)",
  "team.screens.hint":
    "Screens follow the functions ticked, or the list ticked one by one under Edit access. Finance, Payables, Settings and Team open only for the admin or whoever the admin grants.",
  "team.noFunction.notice":
    "{n} login(s) without a function or screen see only the basics. Open Edit access to grant.",
};

export const zh: Record<keyof typeof pt, string> = {
  "nav.import": "导入表格",
  "team.edit": "编辑权限",
  "team.person.title": "{name} 的权限",
  "team.person.back": "返回团队",
  "team.delete.open": "删除权限",
  "team.delete.title": "删除权限",
  "team.delete.close": "关闭",
  "team.delete.body":
    "此人将失去 Wellmix 团队的访问权限：无法再登录门户；如果门户正开着，会在下一个页面退出登录。其历史、记录以及所做操作的作者信息都会保留。",
  "team.delete.reports":
    "有 {n} 人向此人汇报：之后请在“汇报对象”中为他们选择新的上级。",
  "team.delete.openWork":
    "此人名下有 {n} 项未完成事项：之后请在“品类与部门”页使用“立即分配”，交给该事业部的其他人。",
  "team.delete.confirm": "删除权限",
  "team.delete.self": "不能删除自己的权限。",
  "team.delete.lastAdmin": "团队中最后一位在职管理员：不能删除此权限。",
  "team.saved.deleted": "权限已删除",
  "team.error.delete_self": "不能删除自己的权限。",
  "team.error.delete_last_admin":
    "这是团队中最后一位在职管理员：不能删除此权限。",
  "team.delete.moveReports": "将向此人汇报的 {n} 人转给 {name}（此人的上级）",
  "team.delete.redistribute":
    "按每个产品品类的事业部重新分配此人的 {n} 项未完成事项（与“立即分配”相同）",
  "team.saved.deleted.reports": "{n} 人已改为向 {name} 汇报。",
  "team.saved.deleted.work": "{n} 项未完成事项已转给该事业部的其他人。",
  "team.saved.deleted.left":
    "此人有 {n} 项未完成事项暂无负责人（品类未设事业部或事业部没有分析员）：请在“品类与部门”页调整并点击“立即分配”。",
  "team.error.delete_followup":
    "权限已删除，但未能全部转交：请检查原下属的“汇报对象”，并在“品类与部门”页点击“立即分配”。",
  "team.block.data": "基本信息",
  "team.block.functions": "职能（此人在流程中做什么）",
  "team.block.screens": "此账号可打开的页面",
  "team.screens.mode.default": "按职能默认",
  "team.screens.mode.custom": "自定义（逐个勾选）",
  "team.screens.mode.hint":
    "默认模式下，复选框显示上方勾选的职能开放的页面，并立即更新。自定义模式下，只有下方勾选的页面有效，包括首页中的页面；手动勾选或取消的页面在职能变化时保留。级别不改变页面。管理员可开放任何页面，包括财务。",
  "team.screens.custom": "自定义（{n} 个页面）",
  "team.screens.default": "按职能默认（{n} 个页面）",
  "team.screens.adminNote": "管理员：可打开所有页面，无需勾选。",
  "team.screens.saveHint": "此人下次打开页面时生效。",
  "function.desc.buyer":
    "发起 Pre-order、选定供应商、审核资料和图片、跟进生产和收货",
  "function.desc.purchasing_assistant":
    "与采购分析员相同：发起 Pre-order、选定供应商、审核资料和图片、跟进生产和收货",
  "function.desc.product_manager":
    "解除反倾销锁定；负责产品、产品线、橱窗、营销和售后",
  "function.desc.planner": "审批预成本（第一级），跟进 ETD、跟单、集装箱和运费",
  "function.desc.catalog": "审核订单中的产品档案，导入资料和表格",
  "function.desc.finance": "在订单内审核并支付清关款",
  "function.desc.purchasing_director": "审批预成本（第二级）、看板和审计",
  "function.desc.executive_director": "审批超限预成本（第三级）、看板和审计",
  "function.desc.designer": "设计稿、包装、照片和营销",
  "function.desc.comex_internal":
    "每天跟踪集装箱（从工厂到装运），跟进集装箱和运费",
  "access.denied": "您无权访问{screen}。请联系管理员：团队、权限与合作伙伴。",
  "access.noFunction":
    "您的账号尚未分配职能，目前只能看到基础页面：待办、SLA 面板、通知和消息。请管理员在“团队、权限与合作伙伴”中设置职能。",
  "access.financeAdmin": "财务（已售、已收、已付、应付金额）仅管理员可见。",
  "team.col.screens": "页面",
  "team.screens.base": "仅基础（待办、SLA、通知、消息）",
  "team.screens.all": "全部（管理员）",
  "team.screens.hint":
    "页面随所勾选的职能开放；财务、应付账款、设置和团队仅管理员可用。",
  "team.noFunction.notice":
    "{n} 个账号未分配职能，只能看到基础页面。勾选职能以开放页面。",
};
