/**
 * Importar vários books (dono, 05/12/2026; docs/BOOKING.md, "Importar vários
 * books"): carga pela pasta do Drive ou por um .zip, com as regras da carga.
 * Mesmas chaves em pt, en e zh.
 */
export const pt = {
  "bookingBatch.open": "Importar vários books",
  "bookingBatch.title": "Importar vários books",
  "bookingBatch.subtitle":
    'Uma pasta do Google Drive ou um .zip com as planilhas: as regras da carga dizem quais planilhas formam cada book. Cada book nasce em rascunho, pela mesma importação do "Importar book".',
  "bookingBatch.back": "Voltar",
  "bookingBatch.backToBatches": "Cargas",
  "bookingBatch.new": "Nova carga",
  "bookingBatch.source": "Origem",
  "bookingBatch.driveUrl": "Link da pasta do Google Drive",
  "bookingBatch.driveHint":
    'A pasta compartilhada como "Qualquer pessoa com o link". As subpastas entram também.',
  "bookingBatch.zip": "Ou um arquivo .zip",
  "bookingBatch.zipHint":
    "Até 50 MB. Para cargas maiores, use a pasta do Drive.",
  "bookingBatch.rules": "Regras da carga",
  "bookingBatch.template": "Molde do nome do arquivo",
  "bookingBatch.templateHint":
    'Peças separadas por "_": CIDADE, DIAMES, LOJA (Nº da loja), TIPO (Tipo de item) e IGNORAR. Ex.: YIWU_1016_D3-7993_Glass Cup.xls com CIDADE_DIAMES_LOJA_TIPO. A última peça fica com o resto do nome; sem a data, o arquivo também vale.',
  "bookingBatch.joinParts":
    'Juntar as partes ("_part1", "_part 2"…) no mesmo book',
  "bookingBatch.groupBy": "Formam o mesmo book as planilhas com",
  "bookingBatch.groupByStore": "a mesma loja",
  "bookingBatch.groupByDay": "o mesmo dia",
  "bookingBatch.groupByType": "o mesmo tipo de item",
  "bookingBatch.groupByHint":
    "Nada marcado: cada planilha vira um book. O nome de dentro da planilha é a Fábrica (Factory); o Supplier fica em branco até a Wellmix escolher.",
  "bookingBatch.currency": "Moeda padrão",
  "bookingBatch.submit": "Ler a origem e montar o plano",
  "bookingBatch.submitting": "Lendo a origem…",
  "bookingBatch.list": "Cargas anteriores",
  "bookingBatch.empty": "Nenhuma carga ainda.",
  "bookingBatch.col.created": "Criada em",
  "bookingBatch.col.source": "Origem",
  "bookingBatch.col.books": "Books",
  "bookingBatch.col.status": "Situação",
  "bookingBatch.col.store": "Nº da loja",
  "bookingBatch.col.day": "Dia",
  "bookingBatch.col.type": "Tipo de item",
  "bookingBatch.col.files": "Planilhas",
  "bookingBatch.col.book": "Book",
  "bookingBatch.col.items": "Itens",
  "bookingBatch.status.ready": "Plano pronto",
  "bookingBatch.status.running": "Em andamento",
  "bookingBatch.status.done": "Concluída",
  "bookingBatch.status.cancelled": "Parada",
  "bookingBatch.book.pending": "Na fila",
  "bookingBatch.book.running": "Importando…",
  "bookingBatch.book.done": "Criado",
  "bookingBatch.book.error": "Erro",
  "bookingBatch.book.skipped": "Fora da carga",
  "bookingBatch.stat.files": "Arquivos",
  "bookingBatch.stat.books": "Books no plano",
  "bookingBatch.stat.done": "Books criados",
  "bookingBatch.stat.items": "Itens importados",
  "bookingBatch.stat.errors": "Com erro",
  "bookingBatch.rulesSummary":
    "Supplier {supplier} · molde {template} · partes {parts} · mesmo book: {group} · {currency} · {incoterm}",
  "bookingBatch.yes": "juntas",
  "bookingBatch.no": "separadas",
  "bookingBatch.none": "cada planilha",
  "bookingBatch.replan": "Refazer o plano com estas regras",
  "bookingBatch.editRules": "Mudar as regras",
  "bookingBatch.start": "Começar a carga",
  "bookingBatch.supplier": "Supplier",
  "bookingBatch.supplierHint":
    "O mesmo Supplier em todos os books da carga. Vazio: o book nasce sem Supplier (o nome de dentro da planilha vai para a Fábrica) e a Wellmix escolhe depois.",
  "bookingBatch.supplierFromSheet": "Em branco (escolher depois)",
  "bookingBatch.supplierFromSheetShort": "em branco",
  "bookingBatch.error.batch_supplier_invalid":
    "Escolha um Supplier ou Trading ativo do cadastro.",
  "bookingBatch.starting": "Começando…",
  "bookingBatch.serverRunning":
    "Importando no servidor, um book por vez. Esta tela se atualiza sozinha.",
  "bookingBatch.serverNote":
    "A carga roda no servidor: pode fechar a tela ou desligar o computador. Um book que já está no portal (mesmas planilhas, loja e tipo) não é criado de novo.",
  "bookingBatch.book.reused": "Já estava no portal: ligado, sem criar outro.",
  "bookingBatch.pause": "Pausar",
  "bookingBatch.resume": "Continuar a carga",
  "bookingBatch.retry": "Tentar de novo os com erro",
  "bookingBatch.cancel": "Parar a carga",
  "bookingBatch.cancelConfirm":
    "Parar a carga? Os books já criados continuam; os que faltam ficam de fora.",
  "bookingBatch.runningNote":
    'Um book por vez. Deixe esta tela aberta; se fechar, a carga continua de onde parou quando você voltar e tocar em "Continuar a carga".',
  "bookingBatch.progress": "{done} de {total} books",
  "bookingBatch.ignored": "Arquivos fora do plano",
  "bookingBatch.ignored.not_sheet": "não é planilha (.xlsx ou .xls)",
  "bookingBatch.ignored.name_pattern": "o nome não segue o molde",
  "bookingBatch.ignored.no_type": "sem o Tipo de item no nome",
  "bookingBatch.stepFailed":
    'A importação deste book não respondeu. Toque em "Continuar a carga".',
  "bookingBatch.error.drive_url_invalid":
    "O link não é de uma pasta do Google Drive.",
  "bookingBatch.error.drive_private":
    'A pasta ou o arquivo não está compartilhado com o link. No Drive: Compartilhar → "Qualquer pessoa com o link".',
  "bookingBatch.error.drive_not_found": "Pasta não encontrada no Drive.",
  "bookingBatch.error.drive_fetch_failed":
    "Não deu para ler o Drive agora. Tente de novo.",
  "bookingBatch.error.drive_empty": "A pasta está vazia.",
  "bookingBatch.error.source_required":
    "Informe o link da pasta do Drive ou escolha um .zip.",
  "bookingBatch.error.zip_required": "O .zip não chegou. Escolha de novo.",
  "bookingBatch.error.zip_invalid": "O arquivo não é um .zip válido.",
  "bookingBatch.error.zip_empty": "O .zip está vazio.",
  "bookingBatch.error.batch_no_books":
    "Nenhuma planilha segue o molde do nome. Confira o molde.",
  "bookingBatch.error.batch_template_type":
    "O molde precisa ter a peça TIPO (Tipo de item é obrigatório no book).",
  "bookingBatch.error.batch_started":
    "A carga já começou: as regras não mudam mais.",
  "bookingBatch.error.batch_not_found": "Carga não encontrada.",
  "bookingBatch.error.batch_cancelled": "A carga foi parada.",
  "bookingBatch.error.batch_file_missing":
    "A planilha não está mais na origem.",
  "bookingBatch.error.too_large": "Planilha grande demais para importar.",
};

export const en: Record<keyof typeof pt, string> = {
  "bookingBatch.open": "Import several books",
  "bookingBatch.title": "Import several books",
  "bookingBatch.subtitle":
    'A Google Drive folder or a .zip with the spreadsheets: the load rules say which spreadsheets form each book. Each book is created as a draft by the same import as "Import book".',
  "bookingBatch.back": "Back",
  "bookingBatch.backToBatches": "Loads",
  "bookingBatch.new": "New load",
  "bookingBatch.source": "Source",
  "bookingBatch.driveUrl": "Google Drive folder link",
  "bookingBatch.driveHint":
    'The folder shared as "Anyone with the link". Subfolders are included.',
  "bookingBatch.zip": "Or a .zip file",
  "bookingBatch.zipHint":
    "Up to 50 MB. For larger loads, use the Drive folder.",
  "bookingBatch.rules": "Load rules",
  "bookingBatch.template": "File name pattern",
  "bookingBatch.templateHint":
    'Parts separated by "_": CIDADE (city), DIAMES (day), LOJA (store no.), TIPO (item type) and IGNORAR (ignore). E.g. YIWU_1016_D3-7993_Glass Cup.xls with CIDADE_DIAMES_LOJA_TIPO. The last part takes the rest of the name; files without the date also work.',
  "bookingBatch.joinParts":
    'Join the parts ("_part1", "_part 2"…) in the same book',
  "bookingBatch.groupBy": "Spreadsheets form the same book when they have",
  "bookingBatch.groupByStore": "the same store",
  "bookingBatch.groupByDay": "the same day",
  "bookingBatch.groupByType": "the same item type",
  "bookingBatch.groupByHint":
    "Nothing checked: each spreadsheet becomes a book. The name inside the spreadsheet is the Factory; the Supplier stays blank until Wellmix chooses it.",
  "bookingBatch.currency": "Default currency",
  "bookingBatch.submit": "Read the source and build the plan",
  "bookingBatch.submitting": "Reading the source…",
  "bookingBatch.list": "Previous loads",
  "bookingBatch.empty": "No loads yet.",
  "bookingBatch.col.created": "Created",
  "bookingBatch.col.source": "Source",
  "bookingBatch.col.books": "Books",
  "bookingBatch.col.status": "Status",
  "bookingBatch.col.store": "Store no.",
  "bookingBatch.col.day": "Day",
  "bookingBatch.col.type": "Item type",
  "bookingBatch.col.files": "Spreadsheets",
  "bookingBatch.col.book": "Book",
  "bookingBatch.col.items": "Items",
  "bookingBatch.status.ready": "Plan ready",
  "bookingBatch.status.running": "In progress",
  "bookingBatch.status.done": "Finished",
  "bookingBatch.status.cancelled": "Stopped",
  "bookingBatch.book.pending": "Queued",
  "bookingBatch.book.running": "Importing…",
  "bookingBatch.book.done": "Created",
  "bookingBatch.book.error": "Error",
  "bookingBatch.book.skipped": "Left out",
  "bookingBatch.stat.files": "Files",
  "bookingBatch.stat.books": "Books in the plan",
  "bookingBatch.stat.done": "Books created",
  "bookingBatch.stat.items": "Items imported",
  "bookingBatch.stat.errors": "With errors",
  "bookingBatch.rulesSummary":
    "Supplier {supplier} · pattern {template} · parts {parts} · same book: {group} · {currency} · {incoterm}",
  "bookingBatch.yes": "joined",
  "bookingBatch.no": "separate",
  "bookingBatch.none": "each spreadsheet",
  "bookingBatch.replan": "Rebuild the plan with these rules",
  "bookingBatch.editRules": "Change the rules",
  "bookingBatch.start": "Start the load",
  "bookingBatch.supplier": "Supplier",
  "bookingBatch.supplierHint":
    "The same Supplier for every book in this load. Empty: the book has no Supplier (the name inside the sheet goes to the Factory) and Wellmix chooses it later.",
  "bookingBatch.supplierFromSheet": "Blank (choose later)",
  "bookingBatch.supplierFromSheetShort": "blank",
  "bookingBatch.error.batch_supplier_invalid":
    "Choose an active Supplier or Trading from the registry.",
  "bookingBatch.starting": "Starting…",
  "bookingBatch.serverRunning":
    "Importing on the server, one book at a time. This page refreshes by itself.",
  "bookingBatch.serverNote":
    "The load runs on the server: you can close this page or turn off the computer. A book already in the portal (same sheets, store and type) is not created again.",
  "bookingBatch.book.reused":
    "Already in the portal: linked, not created again.",
  "bookingBatch.pause": "Pause",
  "bookingBatch.resume": "Continue the load",
  "bookingBatch.retry": "Retry the ones with errors",
  "bookingBatch.cancel": "Stop the load",
  "bookingBatch.cancelConfirm":
    "Stop the load? Books already created stay; the remaining ones are left out.",
  "bookingBatch.runningNote":
    'One book at a time. Keep this screen open; if you close it, the load continues where it stopped when you come back and tap "Continue the load".',
  "bookingBatch.progress": "{done} of {total} books",
  "bookingBatch.ignored": "Files left out of the plan",
  "bookingBatch.ignored.not_sheet": "not a spreadsheet (.xlsx or .xls)",
  "bookingBatch.ignored.name_pattern": "the name does not follow the pattern",
  "bookingBatch.ignored.no_type": "no item type in the name",
  "bookingBatch.stepFailed":
    'This book\'s import did not respond. Tap "Continue the load".',
  "bookingBatch.error.drive_url_invalid":
    "The link is not a Google Drive folder.",
  "bookingBatch.error.drive_private":
    'The folder or file is not shared by link. In Drive: Share → "Anyone with the link".',
  "bookingBatch.error.drive_not_found": "Folder not found in Drive.",
  "bookingBatch.error.drive_fetch_failed":
    "Could not read Drive right now. Try again.",
  "bookingBatch.error.drive_empty": "The folder is empty.",
  "bookingBatch.error.source_required":
    "Enter the Drive folder link or choose a .zip.",
  "bookingBatch.error.zip_required":
    "The .zip did not arrive. Choose it again.",
  "bookingBatch.error.zip_invalid": "The file is not a valid .zip.",
  "bookingBatch.error.zip_empty": "The .zip is empty.",
  "bookingBatch.error.batch_no_books":
    "No spreadsheet follows the name pattern. Check the pattern.",
  "bookingBatch.error.batch_template_type":
    "The pattern needs the TIPO part (item type is required in the book).",
  "bookingBatch.error.batch_started":
    "The load has started: the rules can no longer change.",
  "bookingBatch.error.batch_not_found": "Load not found.",
  "bookingBatch.error.batch_cancelled": "The load was stopped.",
  "bookingBatch.error.batch_file_missing":
    "The spreadsheet is no longer in the source.",
  "bookingBatch.error.too_large": "Spreadsheet too large to import.",
};

export const zh: Record<keyof typeof pt, string> = {
  "bookingBatch.open": "批量导入 Book",
  "bookingBatch.title": "批量导入 Book",
  "bookingBatch.subtitle":
    "Google Drive 文件夹或包含表格的 .zip：导入规则决定哪些表格组成同一个 Book。每个 Book 以草稿创建，与“导入 Book”相同。",
  "bookingBatch.back": "返回",
  "bookingBatch.backToBatches": "导入批次",
  "bookingBatch.new": "新批次",
  "bookingBatch.source": "来源",
  "bookingBatch.driveUrl": "Google Drive 文件夹链接",
  "bookingBatch.driveHint":
    "文件夹需设为“知道链接的任何人”可查看。包含子文件夹。",
  "bookingBatch.zip": "或 .zip 文件",
  "bookingBatch.zipHint": "最大 50 MB。更大的批次请使用 Drive 文件夹。",
  "bookingBatch.rules": "导入规则",
  "bookingBatch.template": "文件名格式",
  "bookingBatch.templateHint":
    "以“_”分隔：CIDADE（城市）、DIAMES（日期）、LOJA（店铺号）、TIPO（物品类型）和 IGNORAR（忽略）。例：YIWU_1016_D3-7993_Glass Cup.xls 对应 CIDADE_DIAMES_LOJA_TIPO。最后一段包含其余名称；没有日期的文件也可以。",
  "bookingBatch.joinParts": "将分段（“_part1”、“_part 2”…）合并到同一个 Book",
  "bookingBatch.groupBy": "以下相同的表格组成同一个 Book",
  "bookingBatch.groupByStore": "同一店铺",
  "bookingBatch.groupByDay": "同一天",
  "bookingBatch.groupByType": "同一物品类型",
  "bookingBatch.groupByHint":
    "都不勾选：每个表格为一个 Book。表格中的名称为工厂（Factory）；Supplier 留空，由 Wellmix 选择。",
  "bookingBatch.currency": "默认币种",
  "bookingBatch.submit": "读取来源并生成计划",
  "bookingBatch.submitting": "正在读取来源…",
  "bookingBatch.list": "以往批次",
  "bookingBatch.empty": "还没有批次。",
  "bookingBatch.col.created": "创建时间",
  "bookingBatch.col.source": "来源",
  "bookingBatch.col.books": "Book",
  "bookingBatch.col.status": "状态",
  "bookingBatch.col.store": "店铺号",
  "bookingBatch.col.day": "日期",
  "bookingBatch.col.type": "物品类型",
  "bookingBatch.col.files": "表格",
  "bookingBatch.col.book": "Book",
  "bookingBatch.col.items": "物品",
  "bookingBatch.status.ready": "计划就绪",
  "bookingBatch.status.running": "进行中",
  "bookingBatch.status.done": "已完成",
  "bookingBatch.status.cancelled": "已停止",
  "bookingBatch.book.pending": "排队中",
  "bookingBatch.book.running": "导入中…",
  "bookingBatch.book.done": "已创建",
  "bookingBatch.book.error": "错误",
  "bookingBatch.book.skipped": "未导入",
  "bookingBatch.stat.files": "文件",
  "bookingBatch.stat.books": "计划中的 Book",
  "bookingBatch.stat.done": "已创建的 Book",
  "bookingBatch.stat.items": "已导入物品",
  "bookingBatch.stat.errors": "有错误",
  "bookingBatch.rulesSummary":
    "Supplier {supplier} · 格式 {template} · 分段 {parts} · 同一 Book：{group} · {currency} · {incoterm}",
  "bookingBatch.yes": "合并",
  "bookingBatch.no": "分开",
  "bookingBatch.none": "每个表格",
  "bookingBatch.replan": "按这些规则重新生成计划",
  "bookingBatch.editRules": "修改规则",
  "bookingBatch.start": "开始导入",
  "bookingBatch.supplier": "Supplier",
  "bookingBatch.supplierHint":
    "本次导入的所有 Book 使用同一个 Supplier。留空：Book 暂无 Supplier（表格中的名称作为工厂），由 Wellmix 稍后选择。",
  "bookingBatch.supplierFromSheet": "留空（稍后选择）",
  "bookingBatch.supplierFromSheetShort": "留空",
  "bookingBatch.error.batch_supplier_invalid":
    "请选择注册表中启用的 Supplier 或 Trading。",
  "bookingBatch.starting": "正在开始…",
  "bookingBatch.serverRunning":
    "正在服务器上导入，每次一个 Book。本页面会自动刷新。",
  "bookingBatch.serverNote":
    "导入在服务器上运行：可以关闭本页面或关闭电脑。门户中已有的 Book（相同表格、店铺和类型）不会重复创建。",
  "bookingBatch.book.reused": "门户中已有：已关联，不重复创建。",
  "bookingBatch.pause": "暂停",
  "bookingBatch.resume": "继续导入",
  "bookingBatch.retry": "重试有错误的",
  "bookingBatch.cancel": "停止导入",
  "bookingBatch.cancelConfirm":
    "停止导入？已创建的 Book 保留，剩余的不再导入。",
  "bookingBatch.runningNote":
    "一次一个 Book。请保持此页面打开；如关闭，回来后点“继续导入”即可从中断处继续。",
  "bookingBatch.progress": "{done} / {total} 个 Book",
  "bookingBatch.ignored": "未纳入计划的文件",
  "bookingBatch.ignored.not_sheet": "不是表格（.xlsx 或 .xls）",
  "bookingBatch.ignored.name_pattern": "名称不符合格式",
  "bookingBatch.ignored.no_type": "名称中没有物品类型",
  "bookingBatch.stepFailed": "此 Book 的导入没有响应。请点“继续导入”。",
  "bookingBatch.error.drive_url_invalid": "该链接不是 Google Drive 文件夹。",
  "bookingBatch.error.drive_private":
    "文件夹或文件未通过链接共享。在 Drive 中：共享 →“知道链接的任何人”。",
  "bookingBatch.error.drive_not_found": "在 Drive 中找不到该文件夹。",
  "bookingBatch.error.drive_fetch_failed": "暂时无法读取 Drive，请重试。",
  "bookingBatch.error.drive_empty": "文件夹为空。",
  "bookingBatch.error.source_required": "请填写 Drive 文件夹链接或选择 .zip。",
  "bookingBatch.error.zip_required": ".zip 未上传成功，请重新选择。",
  "bookingBatch.error.zip_invalid": "该文件不是有效的 .zip。",
  "bookingBatch.error.zip_empty": ".zip 为空。",
  "bookingBatch.error.batch_no_books": "没有表格符合文件名格式，请检查格式。",
  "bookingBatch.error.batch_template_type":
    "格式中必须有 TIPO（Book 必须有物品类型）。",
  "bookingBatch.error.batch_started": "导入已开始，规则不能再修改。",
  "bookingBatch.error.batch_not_found": "找不到该批次。",
  "bookingBatch.error.batch_cancelled": "该批次已停止。",
  "bookingBatch.error.batch_file_missing": "该表格已不在来源中。",
  "bookingBatch.error.too_large": "表格太大，无法导入。",
};
