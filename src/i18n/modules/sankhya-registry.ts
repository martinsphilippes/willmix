/**
 * Grupo, Cód. da Linha e Layout da embalagem: buscar e cadastrar no Sankhya
 * (dono, 01/12/2026; docs/PRODUCT_REGISTRATION.md, "Grupo, Cód. da Linha e
 * Layout: buscar e cadastrar"). Mesmas chaves em pt, en e zh.
 */
export const pt = {
  "nav.registryGroups": "Grupos de produto",
  "nav.registryLines": "Cód. da Linha",
  "nav.registryLayouts": "Layouts de embalagem",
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
  "registry.brand": "Marca Wellmix",
  "registry.link": "Arquivo do layout",
  "registry.summary": "Será criado no Sankhya: {path}",
  "registry.save": "Cadastrar no Sankhya",
  "registry.saving": "Cadastrando…",
  "registry.cancel": "Cancelar",
  "registry.done": "{name} cadastrado no Sankhya com o código {code}.",
  "registry.error.forbidden":
    "Seu login não pode cadastrar aqui (só o administrador e quem tem a tela Cadastrar produto).",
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
  "registry.page.group.title": "Grupos de produto",
  "registry.page.group.subtitle":
    "Os grupos do Sankhya que recebem produto, com Sub grupo, Coleção e Categoria. O novo grupo é incluído no Sankhya.",
  "registry.page.line.title": "Cód. da Linha",
  "registry.page.line.subtitle":
    "As linhas do Sankhya (o campo Cód. da Linha do produto). A nova linha é incluída no Sankhya.",
  "registry.page.layout.title": "Layouts de embalagem",
  "registry.page.layout.subtitle":
    "Os layouts de embalagem do Sankhya, com a marca e a arte. O novo layout é incluído no Sankhya.",
  "registry.page.line.note":
    "Esta é a linha do Sankhya (Cód. da Linha). As linhas do portal, que são os grupos do último nível com o manual e o checklist de preparação, ficam em",
  "registry.page.search": "Buscar",
  "registry.page.refresh": "Atualizar do Sankhya",
  "registry.page.refreshed": "Lista lida de novo do Sankhya.",
  "registry.page.off":
    "O Sankhya não está aceitando inclusões agora (credencial ou execução no Sankhya desligada nas Configurações): dá para ver, mas não para cadastrar.",
  "registry.page.noSankhya":
    "Sem a lista do Sankhya agora (sem credencial ou fora do ar).",
  "registry.page.readError": "O Sankhya não devolveu a lista: {detail}",
  "registry.page.count": "{n} no Sankhya",
  "registry.page.countMore": "{n} no Sankhya; mostrando {shown}. Use a busca.",
  "registry.page.empty": "Nada para mostrar.",

  "registry.file": "Arquivo do layout (PDF)",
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
    "O layout é incluído no Sankhya, que dá o código. Informe a marca e envie o PDF do layout.",
  "registry.error.invalid": "Confira o que foi preenchido (nome e marca).",
};

export const en = {
  "nav.registryGroups": "Product groups",
  "nav.registryLines": "Line codes",
  "nav.registryLayouts": "Packaging layouts",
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
  "registry.brand": "Wellmix brand",
  "registry.link": "Layout file",
  "registry.summary": "Will be created in Sankhya: {path}",
  "registry.save": "Create in Sankhya",
  "registry.saving": "Creating…",
  "registry.cancel": "Cancel",
  "registry.done": "{name} created in Sankhya with code {code}.",
  "registry.error.forbidden":
    "Your login cannot create here (only the administrator and those with the Register product screen).",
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
  "registry.page.group.title": "Product groups",
  "registry.page.group.subtitle":
    "The Sankhya groups that take products, with Subgroup, Collection and Category. A new group is created in Sankhya.",
  "registry.page.line.title": "Line codes",
  "registry.page.line.subtitle":
    "The Sankhya lines (the product's Line code field). A new line is created in Sankhya.",
  "registry.page.layout.title": "Packaging layouts",
  "registry.page.layout.subtitle":
    "The Sankhya packaging layouts, with brand and artwork. A new layout is created in Sankhya.",
  "registry.page.line.note":
    "This is the Sankhya line (Line code). The portal lines, which are the last-level groups with the manual and the preparation checklist, are in",
  "registry.page.search": "Search",
  "registry.page.refresh": "Refresh from Sankhya",
  "registry.page.refreshed": "List read again from Sankhya.",
  "registry.page.off":
    "Sankhya is not accepting new records now (credentials or Sankhya execution turned off in Settings): you can view, but not create.",
  "registry.page.noSankhya":
    "The Sankhya list is unavailable now (no credentials or offline).",
  "registry.page.readError": "Sankhya did not return the list: {detail}",
  "registry.page.count": "{n} in Sankhya",
  "registry.page.countMore": "{n} in Sankhya; showing {shown}. Use the search.",
  "registry.page.empty": "Nothing to show.",

  "registry.file": "Layout file (PDF)",
  "registry.fileHint":
    "The PDF is kept in the portal and the link sent to Sankhya opens the file with the portal login. May be left blank.",
  "registry.uploading": "Uploading the file…",
  "registry.fileTooBig": "The PDF is larger than {max} MB.",
  "registry.filePdf": "Choose a PDF file.",
  "registry.error.upload": "The file was not uploaded to storage. Try again.",
  "registry.error.upload_off":
    "File upload only works on the published portal (Supabase storage).",
  "registry.hint.layout":
    "The layout is created in Sankhya, which assigns the code. Enter the brand and upload the layout PDF.",
  "registry.error.invalid": "Check what was filled in (name and brand).",
};

export const zh = {
  "nav.registryGroups": "产品分组",
  "nav.registryLines": "系列代码",
  "nav.registryLayouts": "包装版式",
  "productRegistration.lists.kind.layout": "包装版式",
  "registry.create.group": "新建分组",
  "registry.create.line": "新建系列",
  "registry.create.layout": "新建版式",
  "registry.create.collection": "新建系列集",
  "registry.create.subgroup": "新建子分组",
  "registry.createNamed.group": "新建分组“{name}”",
  "registry.createNamed.line": "新建系列“{name}”",
  "registry.createNamed.layout": "新建版式“{name}”",
  "registry.createNamed.collection": "新建系列集“{name}”",
  "registry.createNamed.subgroup": "新建子分组“{name}”",
  "registry.title.group": "新建产品分组",
  "registry.title.line": "新建系列（系列代码）",
  "registry.title.layout": "新建包装版式",
  "registry.hint.group":
    "分组在 Sankhya 中创建并由其编号。请选择类别，再选择或新建其上的系列集和子分组。",
  "registry.hint.line": "系列在 Sankhya 中创建并由其编号。",
  "registry.name.group": "分组名称",
  "registry.name.line": "系列名称",
  "registry.name.layout": "版式名称",
  "registry.category": "类别",
  "registry.categoryHint":
    "新类别不能在门户创建：请让 Wellmix 在 Sankhya 中添加。",
  "registry.collection": "系列集",
  "registry.subgroup": "子分组",
  "registry.newTag": "待创建",
  "registry.pickExisting": "选择已有的",
  "registry.brand": "Wellmix 品牌",
  "registry.link": "版式文件",
  "registry.summary": "将在 Sankhya 中创建：{path}",
  "registry.save": "在 Sankhya 中创建",
  "registry.saving": "正在创建…",
  "registry.cancel": "取消",
  "registry.done": "{name} 已在 Sankhya 中创建，代码 {code}。",
  "registry.error.forbidden":
    "您的账号无权在此创建（仅管理员和拥有“产品登记”页面的人员）。",
  "registry.error.sankhya_off":
    "Sankhya 当前不接受新增（设置中的凭据或执行已关闭）。",
  "registry.error.invalid": "请检查填写内容（名称和品牌）。",
  "registry.error.exists": "已存在同名记录，请从列表中选择。",
  "registry.error.parent": "所选上级不存在或不属于上一层，请关闭后重试。",
  "registry.error.level":
    "Sankhya 不接受该层级的分组：请依次选择类别、系列集和子分组。",
  "registry.error.failed": "无法在 Sankhya 中创建。",
  "registry.detail": "Sankhya 返回：{detail}",
  "registry.active": "启用",
  "registry.inactive": "停用",
  "registry.col.code": "代码",
  "registry.col.group": "分组",
  "registry.col.line": "系列",
  "registry.col.layout": "版式",
  "registry.col.status": "状态",
  "registry.page.group.title": "产品分组",
  "registry.page.group.subtitle":
    "Sankhya 中可挂产品的分组及其子分组、系列集和类别。新分组在 Sankhya 中创建。",
  "registry.page.line.title": "系列代码",
  "registry.page.line.subtitle":
    "Sankhya 中的系列（产品的系列代码字段）。新系列在 Sankhya 中创建。",
  "registry.page.layout.title": "包装版式",
  "registry.page.layout.subtitle":
    "Sankhya 中的包装版式及其品牌和图稿。新版式在 Sankhya 中创建。",
  "registry.page.line.note":
    "这是 Sankhya 的系列（系列代码）。门户的产品线（末级分组，含手册和准备清单）在",
  "registry.page.search": "搜索",
  "registry.page.refresh": "从 Sankhya 刷新",
  "registry.page.refreshed": "已从 Sankhya 重新读取列表。",
  "registry.page.off":
    "Sankhya 当前不接受新增（设置中的凭据或执行已关闭）：可查看，不能创建。",
  "registry.page.noSankhya": "当前无法获取 Sankhya 列表（无凭据或离线）。",
  "registry.page.readError": "Sankhya 未返回列表：{detail}",
  "registry.page.count": "Sankhya 中 {n} 条",
  "registry.page.countMore": "Sankhya 中 {n} 条；显示 {shown} 条，请使用搜索。",
  "registry.page.empty": "暂无内容。",

  "registry.file": "版式文件（PDF）",
  "registry.fileHint":
    "PDF 保存在门户中，发送到 Sankhya 的链接需登录门户后打开文件。可留空。",
  "registry.uploading": "正在上传文件…",
  "registry.fileTooBig": "PDF 超过 {max} MB。",
  "registry.filePdf": "请选择 PDF 文件。",
  "registry.error.upload": "文件未能上传到存储，请重试。",
  "registry.error.upload_off":
    "文件上传仅在已发布的门户（Supabase 存储）中可用。",
  "registry.hint.layout":
    "版式在 Sankhya 中创建并由其编号。请填写品牌并上传版式 PDF。",
};
