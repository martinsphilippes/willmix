/**
 * Grupo, Cód. da Linha e Layout da embalagem: buscar e cadastrar no Sankhya
 * (dono, 01/12/2026; docs/PRODUCT_REGISTRATION.md, "Grupo, Cód. da Linha e
 * Layout: buscar e cadastrar"). Mesmas chaves em pt, en e zh.
 */
export const pt = {
  "nav.registryGroups": "Grupos de produto",
  "nav.registryLines": "Cód. da Linha",
  "nav.registryLayouts": "Manuais e layouts",
  "productRegistration.lists.kind.layout": "Layout da embalagem",
  "registry.create.group": "Criar novo grupo",
  "registry.create.line": "Criar nova linha",
  "registry.create.layout": "Criar novo layout",
  "registry.create.collection": "Criar nova coleção",
  "registry.create.subgroup": "Criar novo sub grupo",
  "registry.createNamed.group": "Criar novo grupo “{name}”",
  "registry.createNamed.line": "Criar nova linha “{name}”",
  "registry.createNamed.layout": "Criar novo layout “{name}”",
  "registry.createNamed.collection": "Criar nova coleção “{name}”",
  "registry.createNamed.subgroup": "Criar novo sub grupo “{name}”",
  "registry.title.group": "Novo grupo de produto",
  "registry.title.line": "Nova linha (Cód. da Linha)",
  "registry.title.layout": "Novo layout de embalagem",
  "registry.hint.group":
    "O grupo é incluído no Sankhya, que dá o código. Escolha a Categoria e escolha ou crie a Coleção e o Sub grupo acima dele.",
  "registry.hint.line": "A linha é incluída no Sankhya, que dá o código.",
  "registry.name.group": "Nome do grupo",
  "registry.name.line": "Nome da linha",
  "registry.name.layout": "Nome do layout",
  "registry.category": "Categoria",
  "registry.categoryHint":
    "Categoria nova não entra pelo portal: peça à Wellmix para incluir no Sankhya.",
  "registry.collection": "Coleção",
  "registry.subgroup": "Sub grupo",
  "registry.newTag": "a criar",
  "registry.pickExisting": "Escolher um que já existe",
  "registry.manual": "Manual que agrupa o layout",
  "registry.link": "Arquivo do layout",
  "registry.summary": "Será criado no Sankhya: {path}",
  "registry.save": "Cadastrar no Sankhya",
  "registry.saving": "Cadastrando…",
  "registry.cancel": "Cancelar",
  "registry.done": "{name} cadastrado no Sankhya com o código {code}.",
  "registry.error.forbidden":
    "Seu login não pode cadastrar aqui: grupo e linha são de quem tem a tela Cadastrar produto; layout, de quem tem a tela Manuais e layouts.",
  "registry.error.sankhya_off":
    "O Sankhya não está aceitando inclusões agora (credencial ou execução no Sankhya desligada nas Configurações).",
  "registry.error.exists":
    "Já existe um com este nome. Escolha o que já existe na lista.",
  "registry.error.parent":
    "O nível de cima escolhido não existe mais ou não fica abaixo do anterior. Feche e abra de novo.",
  "registry.error.level":
    "O Sankhya não aceita um grupo nesse nível da árvore: escolha Categoria, Coleção e Sub grupo, nessa ordem.",
  "registry.error.failed": "Não foi possível cadastrar no Sankhya.",
  "registry.detail": "Resposta do Sankhya: {detail}",
  "registry.active": "Ativo",
  "registry.inactive": "Inativo",
  "registry.col.code": "Código",
  "registry.col.group": "Grupo",
  "registry.col.line": "Linha",
  "registry.col.layout": "Layout",
  "registry.col.status": "Situação",
  "registry.col.subgroupCode": "Cód. sub grupo",
  "registry.col.collectionCode": "Cód. coleção",
  "registry.col.categoryCode": "Cód. categoria",
  "registry.page.group.title": "Grupos de produto",
  "registry.page.group.subtitle":
    "Os grupos do Sankhya que recebem produto, com Sub grupo, Coleção e Categoria. O novo grupo é incluído no Sankhya.",
  "registry.page.line.title": "Cód. da Linha",
  "registry.page.line.subtitle":
    "As linhas do Sankhya (o campo Cód. da Linha do produto). A nova linha é incluída no Sankhya.",
  "registry.page.layout.title": "Manuais de identidade visual e layouts",
  "registry.page.layout.subtitle":
    "Cada manual agrega os layouts de embalagem que seguem a identidade dele. O manual fica no portal, e a agência abre o arquivo dele no trabalho do produto; o layout nasce no portal e vai ao Sankhya. Só o Marketing da Wellmix abre esta tela.",
  "registry.page.search": "Buscar",
  "registry.page.refresh": "Atualizar do Sankhya",
  "registry.page.refreshed": "Lista lida de novo do Sankhya.",
  "registry.page.off":
    "O Sankhya não está aceitando inclusões agora (credencial ou execução no Sankhya desligada nas Configurações): dá para ver, mas não para cadastrar.",
  "registry.page.noSankhya":
    "Sem a lista do Sankhya agora (sem credencial ou fora do ar).",
  "registry.page.readError": "O Sankhya não devolveu a lista: {detail}",
  "registry.page.count": "{n} no Sankhya",
  "registry.page.empty": "Nada para mostrar.",

  "registry.file": "Manual de Identidade Visual (PDF)",
  "registry.fileHint":
    "O PDF fica guardado no portal e o link que vai para o Sankhya abre o arquivo com o login do portal. Pode ficar em branco.",
  "registry.uploading": "Enviando o arquivo…",
  "registry.fileTooBig": "O PDF passa de {max} MB.",
  "registry.filePdf": "Escolha um arquivo PDF.",
  "registry.error.upload":
    "O arquivo não subiu para o armazenamento. Tente de novo.",
  "registry.error.upload_off":
    "O envio do arquivo só funciona no portal publicado (armazenamento do Supabase).",
  "registry.hint.layout":
    "O layout é gravado no portal e enviado ao Sankhya, que dá o código. Envie o PDF do Manual de Identidade Visual.",
  "registry.error.invalid": "Confira o que foi preenchido (o nome).",
  "identityManual.one": "Manual de identidade visual",
  "identityManual.new": "Novo manual",
  "identityManual.edit": "Editar o manual {name}",
  "identityManual.name": "Nome do manual",
  "identityManual.file": "Arquivo do manual (PDF)",
  "identityManual.fileKeep": "Em branco, fica o arquivo atual.",
  "identityManual.save": "Gravar manual",
  "identityManual.saved": "Manual gravado.",
  "identityManual.moved": "Layout agrupado.",
  "identityManual.open": "Abrir o manual",
  "identityManual.noFile": "Sem arquivo",
  "identityManual.none": "Sem manual",
  "identityManual.noneHint":
    "Layouts que ainda não estão em nenhum manual: escolha o manual na linha.",
  "identityManual.empty": "Nenhum layout neste manual.",
  "identityManual.noManuals":
    "Nenhum manual cadastrado. Comece em Novo manual.",
  "identityManual.count": "Layouts: {n}",
  "identityManual.remove": "Excluir manual",
  "identityManual.removeHint":
    "Os layouts continuam no Sankhya e voltam para Sem manual.",
  "identityManual.removed": "Manual excluído.",
  "identityManual.missing": "Layout fora da lista do Sankhya",
  "identityManual.work": "Layout {layout}",
  "identityManual.error.identity_name_required": "Informe o nome do manual.",
  "identityManual.error.identity_name_taken":
    "Já existe um manual com este nome.",
  "identityManual.error.identity_not_found":
    "Este manual não existe mais. Atualize a tela.",
  "identityManual.error.identity_file_pdf":
    "O arquivo do manual tem de ser um PDF.",
  "registry.saveLayout": "Cadastrar",
  "registry.donePending":
    "{name} gravado no portal. Ainda não está sincronizado com o Sankhya: o motivo está na linha dele.",
  "registry.error.view":
    "Nada foi gravado: você está na Visão de um perfil, que é só consulta. Clique em “Sair desta visão” no alto da tela e cadastre de novo.",
  "registry.error.layout_not_found":
    "Este layout não existe mais. Atualize a tela.",
  "registry.unsynced": "Não sincronizado com o Sankhya",
  "registry.sync.send": "Enviar ao Sankhya",
  "registry.sync.synced": "Layout sincronizado com o Sankhya.",
  "registry.sync.pending":
    "O layout continua só no portal: o Sankhya não o aceitou. O motivo está na linha dele.",
  "registry.sync.wait":
    "O envio deste layout acabou de ser tentado. Espere dois minutos e tente de novo.",
  "registry.page.offLayout":
    "O Sankhya não está aceitando inclusões agora (credencial ou execução no Sankhya desligada nas Configurações). Dá para cadastrar: o layout fica no portal como não sincronizado e vai ao Sankhya quando ele voltar.",
  "registry.page.countUnsynced": "{n} só no portal",
};

export const en = {
  "nav.registryGroups": "Product groups",
  "nav.registryLines": "Line codes",
  "nav.registryLayouts": "Manuals and layouts",
  "productRegistration.lists.kind.layout": "Packaging layout",
  "registry.create.group": "Create new group",
  "registry.create.line": "Create new line",
  "registry.create.layout": "Create new layout",
  "registry.create.collection": "Create new collection",
  "registry.create.subgroup": "Create new subgroup",
  "registry.createNamed.group": "Create new group “{name}”",
  "registry.createNamed.line": "Create new line “{name}”",
  "registry.createNamed.layout": "Create new layout “{name}”",
  "registry.createNamed.collection": "Create new collection “{name}”",
  "registry.createNamed.subgroup": "Create new subgroup “{name}”",
  "registry.title.group": "New product group",
  "registry.title.line": "New line (line code)",
  "registry.title.layout": "New packaging layout",
  "registry.hint.group":
    "The group is created in Sankhya, which assigns the code. Pick the Category, then pick or create the Collection and the Subgroup above it.",
  "registry.hint.line":
    "The line is created in Sankhya, which assigns the code.",
  "registry.name.group": "Group name",
  "registry.name.line": "Line name",
  "registry.name.layout": "Layout name",
  "registry.category": "Category",
  "registry.categoryHint":
    "A new Category cannot be created from the portal: ask Wellmix to add it in Sankhya.",
  "registry.collection": "Collection",
  "registry.subgroup": "Subgroup",
  "registry.newTag": "to create",
  "registry.pickExisting": "Pick an existing one",
  "registry.manual": "Manual that groups the layout",
  "registry.link": "Layout file",
  "registry.summary": "Will be created in Sankhya: {path}",
  "registry.save": "Create in Sankhya",
  "registry.saving": "Creating…",
  "registry.cancel": "Cancel",
  "registry.done": "{name} created in Sankhya with code {code}.",
  "registry.error.forbidden":
    "Your login cannot create here: groups and lines belong to those with the Register product screen; layouts, to those with the Manuals and layouts screen.",
  "registry.error.sankhya_off":
    "Sankhya is not accepting new records now (credentials or Sankhya execution turned off in Settings).",
  "registry.error.exists":
    "One with this name already exists. Pick the existing one from the list.",
  "registry.error.parent":
    "The upper level chosen no longer exists or is not under the previous one. Close and open again.",
  "registry.error.level":
    "Sankhya does not accept a group at this level of the tree: pick Category, Collection and Subgroup, in this order.",
  "registry.error.failed": "Could not create in Sankhya.",
  "registry.detail": "Sankhya response: {detail}",
  "registry.active": "Active",
  "registry.inactive": "Inactive",
  "registry.col.code": "Code",
  "registry.col.group": "Group",
  "registry.col.line": "Line",
  "registry.col.layout": "Layout",
  "registry.col.status": "Status",
  "registry.col.subgroupCode": "Subgroup code",
  "registry.col.collectionCode": "Collection code",
  "registry.col.categoryCode": "Category code",
  "registry.page.group.title": "Product groups",
  "registry.page.group.subtitle":
    "The Sankhya groups that take products, with Subgroup, Collection and Category. A new group is created in Sankhya.",
  "registry.page.line.title": "Line codes",
  "registry.page.line.subtitle":
    "The Sankhya lines (the product's Line code field). A new line is created in Sankhya.",
  "registry.page.layout.title": "Visual identity manuals and layouts",
  "registry.page.layout.subtitle":
    "Each manual groups the packaging layouts that follow its identity. The manual stays in the portal, and the agency opens its file in the product work; the layout is created in the portal and sent to Sankhya. Only Wellmix Marketing opens this screen.",
  "registry.page.search": "Search",
  "registry.page.refresh": "Refresh from Sankhya",
  "registry.page.refreshed": "List read again from Sankhya.",
  "registry.page.off":
    "Sankhya is not accepting new records now (credentials or Sankhya execution turned off in Settings): you can view, but not create.",
  "registry.page.noSankhya":
    "The Sankhya list is unavailable now (no credentials or offline).",
  "registry.page.readError": "Sankhya did not return the list: {detail}",
  "registry.page.count": "{n} in Sankhya",
  "registry.page.empty": "Nothing to show.",

  "registry.file": "Visual Identity Manual (PDF)",
  "registry.fileHint":
    "The PDF is kept in the portal and the link sent to Sankhya opens the file with the portal login. May be left blank.",
  "registry.uploading": "Uploading the file…",
  "registry.fileTooBig": "The PDF is larger than {max} MB.",
  "registry.filePdf": "Choose a PDF file.",
  "registry.error.upload": "The file was not uploaded to storage. Try again.",
  "registry.error.upload_off":
    "File upload only works on the published portal (Supabase storage).",
  "registry.hint.layout":
    "The layout is saved in the portal and sent to Sankhya, which assigns the code. Upload the Visual Identity Manual PDF.",
  "registry.error.invalid": "Check what was filled in (the name).",
  "identityManual.one": "Visual identity manual",
  "identityManual.new": "New manual",
  "identityManual.edit": "Edit manual {name}",
  "identityManual.name": "Manual name",
  "identityManual.file": "Manual file (PDF)",
  "identityManual.fileKeep": "If blank, the current file stays.",
  "identityManual.save": "Save manual",
  "identityManual.saved": "Manual saved.",
  "identityManual.moved": "Layout grouped.",
  "identityManual.open": "Open the manual",
  "identityManual.noFile": "No file",
  "identityManual.none": "No manual",
  "identityManual.noneHint":
    "Layouts that are not in any manual yet: pick the manual on the row.",
  "identityManual.empty": "No layouts in this manual.",
  "identityManual.noManuals": "No manuals yet. Start with New manual.",
  "identityManual.count": "Layouts: {n}",
  "identityManual.remove": "Delete manual",
  "identityManual.removeHint":
    "The layouts stay in Sankhya and go back to No manual.",
  "identityManual.removed": "Manual deleted.",
  "identityManual.missing": "Layout not in the Sankhya list",
  "identityManual.work": "Layout {layout}",
  "identityManual.error.identity_name_required": "Enter the manual name.",
  "identityManual.error.identity_name_taken":
    "There is already a manual with this name.",
  "identityManual.error.identity_not_found":
    "This manual no longer exists. Refresh the screen.",
  "identityManual.error.identity_file_pdf": "The manual file must be a PDF.",
  "registry.saveLayout": "Create",
  "registry.donePending":
    "{name} saved in the portal. Not synced with Sankhya yet: the reason is on its row.",
  "registry.error.view":
    "Nothing was saved: you are in a profile View, which is read only. Click “Exit this view” at the top of the screen and create it again.",
  "registry.error.layout_not_found":
    "This layout no longer exists. Refresh the screen.",
  "registry.unsynced": "Not synced with Sankhya",
  "registry.sync.send": "Send to Sankhya",
  "registry.sync.synced": "Layout synced with Sankhya.",
  "registry.sync.pending":
    "The layout is still only in the portal: Sankhya did not accept it. The reason is on its row.",
  "registry.sync.wait":
    "Sending this layout was just attempted. Wait two minutes and try again.",
  "registry.page.offLayout":
    "Sankhya is not accepting new records now (credentials or Sankhya execution turned off in Settings). You can still create: the layout stays in the portal as not synced and goes to Sankhya when it is back.",
  "registry.page.countUnsynced": "{n} only in the portal",
};

export const zh = {
  "nav.registryGroups": "产品分组",
  "nav.registryLines": "产品线代码",
  "nav.registryLayouts": "手册与版式",
  "productRegistration.lists.kind.layout": "包装版式",
  "registry.create.group": "新建分组",
  "registry.create.line": "新建产品线",
  "registry.create.layout": "新建版式",
  "registry.create.collection": "新建系列",
  "registry.create.subgroup": "新建子分组",
  "registry.createNamed.group": "新建分组“{name}”",
  "registry.createNamed.line": "新建产品线“{name}”",
  "registry.createNamed.layout": "新建版式“{name}”",
  "registry.createNamed.collection": "新建系列“{name}”",
  "registry.createNamed.subgroup": "新建子分组“{name}”",
  "registry.title.group": "新建产品分组",
  "registry.title.line": "新建产品线（产品线代码）",
  "registry.title.layout": "新建包装版式",
  "registry.hint.group":
    "分组在 Sankhya 中创建并由其编号。请选择类别，再选择或新建其上的系列和子分组。",
  "registry.hint.line": "产品线在 Sankhya 中创建并由其编号。",
  "registry.name.group": "分组名称",
  "registry.name.line": "产品线名称",
  "registry.name.layout": "版式名称",
  "registry.category": "类别",
  "registry.categoryHint":
    "新类别不能在门户创建：请让 Wellmix 在 Sankhya 中添加。",
  "registry.collection": "系列",
  "registry.subgroup": "子分组",
  "registry.newTag": "待创建",
  "registry.pickExisting": "选择已有的",
  "registry.manual": "所属手册",
  "registry.link": "版式文件",
  "registry.summary": "将在 Sankhya 中创建：{path}",
  "registry.save": "在 Sankhya 中创建",
  "registry.saving": "正在创建…",
  "registry.cancel": "取消",
  "registry.done": "{name} 已在 Sankhya 中创建，代码 {code}。",
  "registry.error.forbidden":
    "您的账号无权在此创建：产品组和产品线由拥有“产品登记”页面的人员创建，版式由拥有“手册与版式”页面的人员创建。",
  "registry.error.sankhya_off":
    "Sankhya 当前不接受新增（设置中的凭据或执行已关闭）。",
  "registry.error.invalid": "请检查填写内容（名称）。",
  "registry.error.exists": "已存在同名记录，请从列表中选择。",
  "registry.error.parent": "所选上级不存在或不属于上一层，请关闭后重试。",
  "registry.error.level":
    "Sankhya 不接受该层级的分组：请依次选择类别、系列和子分组。",
  "registry.error.failed": "无法在 Sankhya 中创建。",
  "registry.detail": "Sankhya 返回：{detail}",
  "registry.active": "启用",
  "registry.inactive": "停用",
  "registry.col.code": "代码",
  "registry.col.group": "分组",
  "registry.col.line": "产品线",
  "registry.col.layout": "版式",
  "registry.col.status": "状态",
  "registry.col.subgroupCode": "子分组代码",
  "registry.col.collectionCode": "系列代码",
  "registry.col.categoryCode": "类别代码",
  "registry.page.group.title": "产品分组",
  "registry.page.group.subtitle":
    "Sankhya 中可挂产品的分组及其子分组、系列和类别。新分组在 Sankhya 中创建。",
  "registry.page.line.title": "产品线代码",
  "registry.page.line.subtitle":
    "Sankhya 中的产品线（产品的产品线代码字段）。新产品线在 Sankhya 中创建。",
  "registry.page.layout.title": "视觉识别手册与包装版式",
  "registry.page.layout.subtitle":
    "每本手册汇集遵循其视觉识别的包装版式。手册保存在门户中，设计公司在产品工作中打开其文件；版式在门户中创建并发送到 Sankhya。仅 Wellmix 市场部可打开此页面。",
  "registry.page.search": "搜索",
  "registry.page.refresh": "从 Sankhya 刷新",
  "registry.page.refreshed": "已从 Sankhya 重新读取列表。",
  "registry.page.off":
    "Sankhya 当前不接受新增（设置中的凭据或执行已关闭）：可查看，不能创建。",
  "registry.page.noSankhya": "当前无法获取 Sankhya 列表（无凭据或离线）。",
  "registry.page.readError": "Sankhya 未返回列表：{detail}",
  "registry.page.count": "Sankhya 中 {n} 条",
  "registry.page.empty": "暂无内容。",

  "registry.file": "视觉识别手册（PDF）",
  "registry.fileHint":
    "PDF 保存在门户中，发送到 Sankhya 的链接需登录门户后打开文件。可留空。",
  "registry.uploading": "正在上传文件…",
  "registry.fileTooBig": "PDF 超过 {max} MB。",
  "registry.filePdf": "请选择 PDF 文件。",
  "registry.error.upload": "文件未能上传到存储，请重试。",
  "registry.error.upload_off":
    "文件上传仅在已发布的门户（Supabase 存储）中可用。",
  "registry.hint.layout":
    "版式保存在门户中并发送到 Sankhya，由其编号。请上传视觉识别手册 PDF。",
  "identityManual.one": "视觉识别手册",
  "identityManual.new": "新建手册",
  "identityManual.edit": "编辑手册 {name}",
  "identityManual.name": "手册名称",
  "identityManual.file": "手册文件（PDF）",
  "identityManual.fileKeep": "留空则保留当前文件。",
  "identityManual.save": "保存手册",
  "identityManual.saved": "手册已保存。",
  "identityManual.moved": "版式已归组。",
  "identityManual.open": "打开手册",
  "identityManual.noFile": "无文件",
  "identityManual.none": "未归入手册",
  "identityManual.noneHint": "尚未归入任何手册的版式：请在该行选择手册。",
  "identityManual.empty": "此手册中没有版式。",
  "identityManual.noManuals": "尚无手册。请从“新建手册”开始。",
  "identityManual.count": "版式：{n}",
  "identityManual.remove": "删除手册",
  "identityManual.removeHint": "版式仍保留在 Sankhya 中，并回到“未归入手册”。",
  "identityManual.removed": "手册已删除。",
  "identityManual.missing": "版式不在 Sankhya 列表中",
  "identityManual.work": "版式 {layout}",
  "identityManual.error.identity_name_required": "请填写手册名称。",
  "identityManual.error.identity_name_taken": "已有同名手册。",
  "identityManual.error.identity_not_found": "该手册已不存在。请刷新页面。",
  "identityManual.error.identity_file_pdf": "手册文件必须是 PDF。",
  "registry.saveLayout": "创建",
  "registry.donePending":
    "{name} 已保存在门户中，尚未与 Sankhya 同步：原因见该行。",
  "registry.error.view":
    "未保存任何内容：您正处于角色视图中，仅供查看。请点击页面顶部的“退出此视图”，然后重新创建。",
  "registry.error.layout_not_found": "该版式已不存在。请刷新页面。",
  "registry.unsynced": "未与 Sankhya 同步",
  "registry.sync.send": "发送到 Sankhya",
  "registry.sync.synced": "版式已与 Sankhya 同步。",
  "registry.sync.pending": "版式仍仅在门户中：Sankhya 未接受。原因见该行。",
  "registry.sync.wait": "刚刚尝试过发送此版式。请等待两分钟后重试。",
  "registry.page.offLayout":
    "Sankhya 当前不接受新增（设置中的凭据或执行已关闭）。仍可创建：版式会保存在门户中并标为未同步，待 Sankhya 恢复后自动发送。",
  "registry.page.countUnsynced": "{n} 个仅在门户中",
};
