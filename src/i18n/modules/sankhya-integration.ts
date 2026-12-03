/**
 * Dicionário de Configurações → Integração Sankhya (credenciais, códigos do
 * ERP e testes): mesmas chaves em pt, en e zh.
 */
export const pt = {
  "sankhyaLoad.full.entity.stockLocations": "Locais de estoque",
  "sankhyaLoad.full.entity.stockBalances": "Saldos de estoque por local",
  "sankhyaLoad.full.entity.productImages":
    "Fotos dos produtos (só baixa o que mudou)",
  "sankhyaLoad.full.entity.productCartons":
    "Caixas dos produtos (CBM e peças vazios; tira a caixa interna do C1)",
  "sankhyaLoad.full.auto": "Rodar até o fim",
  "sankhyaLoad.server.on": "Rodando no servidor",
  "sankhyaLoad.server.queue":
    "Fila: {list}. Última rodada: {last}. Pode fechar o navegador.",
  "sankhyaLoad.server.finished": "Carga no servidor concluída em {at}.",
  "sankhyaLoad.server.hint":
    "Rodar no servidor: o portal continua a carga sozinho, a cada 30 segundos, mesmo com o navegador fechado.",
  "sankhyaLoad.server.error":
    "Erro na última rodada ({n} seguidos; com 5 a fila para): {error}",
  "sankhyaLoad.server.stop": "Parar no servidor",
  "sankhyaLoad.server.startAll": "Rodar tudo no servidor",
  "sankhyaLoad.server.one": "No servidor",
  "sankhyaLoad.server.queued": "Na fila do servidor",
  "sankhyaLoad.daily.title": "Rodada diária automática",
  "sankhyaLoad.daily.hint":
    "Todo dia, às 23h10 (Brasília), o portal recarrega do Sankhya, sozinho, os cadastros e, em seguida, os pedidos de compra: o que nasceu no Sankhya entra no portal e o que mudou lá é atualizado. Cadastros da rodada: {list}. Um cadastro que falha fica de fora da rodada, com o erro aqui e o aviso aos administradores; os outros e os pedidos seguem.",
  "sankhyaLoad.daily.running": "Em andamento",
  "sankhyaLoad.daily.started": "Começou em {date}.",
  "sankhyaLoad.daily.finished": "Terminou em {date}.",
  "sankhyaLoad.daily.registry":
    "Última rodada com todos os cadastros atualizados: {date}.",
  "sankhyaLoad.daily.failed":
    "Cadastros que não atualizaram na rodada de {date}:",
  "sankhyaLoad.daily.orders": "Última carga completa dos pedidos: {date}.",
  "sankhyaLoad.daily.ordersLink": "Ver a carga dos pedidos",
  "sankhyaLoad.daily.images.done":
    "Fotos dos produtos: última passada completa em {date}; recomeça sozinha todo dia, depois da rodada.",
  "sankhyaLoad.daily.images.running":
    "Fotos dos produtos: passada em andamento ou interrompida (último avanço em {date}). Parada há mais de 6 horas, recomeça sozinha no dia seguinte.",
  "sankhyaLoad.daily.images.never":
    "Fotos dos produtos: a carga inicial ainda não rodou (comece pela tabela abaixo).",
  "sankhyaLoad.daily.run": "Rodar agora",
  "sankhyaLoad.daily.runConfirm":
    "Começar agora a rodada dos cadastros e dos pedidos? Leva algumas horas e roda no servidor.",
  "sankhyaLoad.daily.start.started":
    "Rodada começada. Pode fechar o navegador.",
  "sankhyaLoad.daily.start.mode": "A rodada só roda no banco de produção.",
  "sankhyaLoad.daily.start.running": "Já há uma rodada em andamento.",
  "sankhyaLoad.daily.start.busy":
    "Há uma carga em andamento (fila do servidor ou a carga dos pedidos pela tela). Espere terminar ou pare a fila.",
  "sankhyaLoad.daily.start.no_user":
    "Nenhum administrador ativo para rodar a carga.",
  "sankhyaLoad.daily.notify.subject":
    "A carga diária dos cadastros do Sankhya ficou incompleta",
  "sankhyaLoad.daily.notify.body":
    "Não atualizaram hoje: {list}. Os outros cadastros e os pedidos seguiram; estes ficam como estavam até a próxima rodada.",
  "sankhyaLoad.full.stop": "Parar",
  "orders.incoterm": "Incoterm",
  "orders.paymentCondition": "Condição de pagamento",
  "orders.fxRate": "Câmbio do pedido",
  "parties.legalName": "Razão social",
  "parties.stateRegistration": "Inscrição estadual",
  "sankhyaInt.erp.paymentFromTable":
    "Da tabela Condições de pagamento (aba própria).",
  "sankhyaInt.erp.topsFromProcess":
    "TOPs: cotação {quote} e pedido {order}, definidas nas regras de",
  "sankhyaInt.erp.volumeFixed": "Volume do item: sempre UN.",
  "sankhyaInt.erp.fixed":
    "Valores fixos: empresa {emp}, natureza {nat}, centro de resultado {cr}, projeto {proj}, comprador {vend}",
  "sankhyaInt.erp.fixedHint":
    "Respostas da Wellmix (empresa 3 = WELLMIX - SC, natureza 203005 = COMPRA INTERNACIONAL, centro de resultado 101006 = IMPORTACAO, projeto 0). Só mude se a regra mudar.",
  "paymentConditions.title": "Condições de pagamento",
  "paymentConditions.subtitle":
    "A mesma tabela do Sankhya (tipos de negociação, CODTIPVENDA), para compra e venda.",
  "paymentConditions.hint":
    "Carregada do Sankhya pela aba Carga do Sankhya (Carga completa → Condições de pagamento). Aqui dá para incluir e alterar; o envio das alterações ao Sankhya entra com a sincronização.",
  "paymentConditions.code": "Código (CODTIPVENDA)",
  "paymentConditions.name": "Descrição",
  "paymentConditions.active": "Ativa",
  "paymentConditions.notes": "Observação",
  "paymentConditions.source": "Origem",
  "paymentConditions.portal": "Portal",
  "paymentConditions.add": "Incluir",
  "paymentConditions.save": "Salvar",
  "paymentConditions.search": "Buscar",
  "paymentConditions.saved": "Condição {code} salva.",
  "paymentConditions.duplicate": "Já existe uma condição com o código {code}.",
  "paymentConditions.empty":
    "Nenhuma condição. Carregue do Sankhya na aba Carga do Sankhya ou inclua acima.",
  "sankhyaLoad.full": "Carga completa (migração do Sankhya)",
  "sankhyaLoad.full.hint":
    'Traz do Sankhya a tabela inteira, nesta ordem: condições de pagamento, fornecedores, clientes (pela VW_AD_CLIENTE_WELL, com o grupo econômico), produtos (com os grupos, que viram linhas), locais de estoque, saldos por local (da empresa da Integração) e o histórico de pedidos (notas das TOPs de importação, com itens, títulos e cadastros). Cada clique trabalha uns 40 segundos e guarda onde parou; "Rodar até o fim" continua sozinho enquanto a página estiver aberta. O Sankhya é a fonte: o que já tem vínculo é atualizado; o resto é criado ou vinculado (CNPJ/nome, SKU, nome da linha). Cada registro guarda todos os códigos do Sankhya (sankhyaRefs).',
  "sankhyaLoad.full.entity.paymentConditions": "Condições de pagamento",
  "sankhyaLoad.full.entity.partners": "Fornecedores (VW_AD_FORNECEDOR_WELL)",
  "sankhyaLoad.full.entity.sellers":
    "Vendedores / RCAs (VW_AD_VENDEDOR_WELL; liga ao login pelo e-mail)",
  "sankhyaLoad.full.entity.productSuppliers":
    "Fornecedores de cada produto (VW_AD_PRODUTO_FORNECEDOR_WELL, com os portos)",
  "sankhyaLoad.full.entity.stagePurchaseHeaders":
    "Análise: cabeçalhos de compra (VW_AD_PEDCOMPRA_CAB_WELL, cópia bruta)",
  "sankhyaLoad.full.entity.stagePurchaseItems":
    "Análise: itens de compra (VW_AD_PEDCOMPRA_ITEM_WELL, cópia bruta)",
  "sankhyaLoad.full.entity.stagePurchaseLinks":
    "Análise: de que documento cada compra foi gerada (TGFVAR, depois dos cabeçalhos)",
  "sankhyaLoad.full.entity.stagePurchaseTracks":
    "Análise: TRACK_ID de cada documento de compra (TGFCAB, só NUNOTA, TOP e track)",
  "sankhyaLoad.full.source.view": "Lido da view do portal",
  "sankhyaLoad.full.source.table": "A view falhou: lido da tabela",
  "sankhyaLoad.full.entity.customers": "Clientes (VW_AD_CLIENTE_WELL)",
  "sankhyaLoad.full.entity.products": "Produtos e grupos (VW_AD_PRODUTO_WELL)",
  "sankhyaLoad.full.status": "Situação",
  "sankhyaLoad.full.counts": "Resultado",
  "sankhyaLoad.full.updated": "Última execução",
  "sankhyaLoad.full.done": "Concluída",
  "sankhyaLoad.full.notStarted": "Não iniciada",
  "sankhyaLoad.full.running": "Até o código {after} · faltam {remaining}",
  "sankhyaLoad.full.missing": "Colunas que o ERP não tem: {columns}",
  "sankhyaLoad.full.start": "Começar",
  "sankhyaLoad.full.continue": "Continuar",
  "sankhyaLoad.full.reset": "Recomeçar",
  "sankhyaLoad.full.resetConfirm":
    "Recomeçar a carga do início? Nada é apagado: os registros são lidos de novo e atualizados.",
  "sankhyaLoad.full.finished": "{entity}: carga concluída.",
  "sankhyaLoad.full.partial":
    "{entity}: lote gravado. Clique em Continuar para seguir.",
  "sankhyaLoad.import.outcome.updated": "atualizado",
  "sankhyaInt.erp.codNat": "Natureza (CODNAT)",
  "sankhyaInt.erp.codCenCus": "Centro de resultado (CODCENCUS)",
  "sankhyaInt.erp.codProj": "Projeto (CODPROJ)",
  "sankhyaInt.erp.currency": "Moeda do pedido",
  "sankhyaInt.erp.codMoeda": "Código da moeda no Sankhya (CODMOEDA)",
  "sankhyaInt.erp.codMoedaHint":
    "A taxa de câmbio vai em cada pedido (ex.: 5,16).",
  "sankhyaInt.erp.erpNumberField": "Número de referência do pedido",
  "sankhyaInt.erp.erpNumberFieldHint":
    "NUNOTA é o número único do Sankhya; NUMNOTA é o número do pedido/nota. O vínculo interno usa sempre o NUNOTA.",
  "sankhyaLoad.import.entity": "Entidade",
  "sankhyaLoad.import.outcome.created": "criado",
  "sankhyaLoad.import.outcome.linked": "vinculado",
  "sankhyaLoad.import.outcome.existing": "já existia",
  "sankhyaLoad.import.outcome.skipped": "ignorado",
  "sankhyaLoad.import.outcome.protected":
    "protegido (envio ao Sankhya pendente)",
  "sankhyaLoad.import.outcome.failed": "pulado por erro",
  "sankhyaLoad.full.failed":
    "{n} fotos puladas por erro do Sankhya (a próxima passada tenta de novo)",
  "sankhyaLoad.title": "Mapeamento e amostra da carga",
  "sankhyaInt.title": "Integração Sankhya",
  "sankhyaInt.subtitle":
    "Credenciais, códigos do ERP para os pedidos do portal e testes de autenticação, consultas e criação de pedido.",
  "sankhyaInt.cred": "1. Credenciais",
  "sankhyaInt.cred.hint":
    "Client ID e Client Secret vêm da Área do Desenvolvedor da Sankhya; o X-Token, da tela Configurações Gateway do Sankhya Om. Ficam cifrados no banco e a tela nunca mostra o valor, só o final. Campo vazio mantém o que já está gravado; sem nada gravado, vale a variável de ambiente.",
  "sankhyaInt.cred.environment": "Ambiente",
  "sankhyaInt.cred.env.production": "Produção (api.sankhya.com.br)",
  "sankhyaInt.cred.env.sandbox": "Sandbox (api.sandbox.sankhya.com.br)",
  "sankhyaInt.cred.envHint":
    "O X-Token do Sankhya Om é de produção: no sandbox ele devolve invalid_client.",
  "sankhyaInt.cred.field.clientId": "Client ID",
  "sankhyaInt.cred.field.clientSecret": "Client Secret",
  "sankhyaInt.cred.field.xToken": "X-Token",
  "sankhyaInt.cred.keep": "Deixe vazio para manter",
  "sankhyaInt.cred.source.screen": "Gravado nesta tela ({hint})",
  "sankhyaInt.cred.source.env": "Variável de ambiente {env} ({hint})",
  "sankhyaInt.cred.source.missing": "Não informado",
  "sankhyaInt.cred.source.unreadable":
    "Gravado, mas não decifra (a chave do servidor mudou): grave de novo",
  "sankhyaInt.cred.clear": "Apagar o valor gravado nesta tela",
  "sankhyaInt.cred.save": "Salvar credenciais",
  "sankhyaInt.cred.saved":
    "Credenciais salvas. Rode o teste de autenticação abaixo.",
  "sankhyaInt.cred.noKey":
    "O servidor não tem chave para cifrar os segredos. Cadastre SANKHYA_ENCRYPTION_KEY (ou SESSION_SECRET) na Vercel e publique de novo; até lá, use as variáveis de ambiente.",
  "sankhyaInt.cred.updated": "Última alteração: {at}",
  "sankhyaInt.cred.ready": "Pronto para conectar em {base}.",
  "sankhyaInt.cred.missing": "Falta: {fields}.",
  "sankhyaInt.auth": "2. Teste de autenticação",
  "sankhyaInt.auth.hint":
    "Pede um token novo ao Sankhya e lê as empresas cadastradas. Só leitura.",
  "sankhyaInt.auth.run": "Testar autenticação",
  "sankhyaInt.auth.ok": "Autenticado em {base}.",
  "sankhyaInt.auth.authMs": "Autenticação",
  "sankhyaInt.auth.totalMs": "Autenticação + consulta",
  "sankhyaInt.auth.expires": "Validade do token",
  "sankhyaInt.auth.tokenLength": "Tamanho do token",
  "sankhyaInt.auth.companies": "Empresas ({total} no ERP; primeiras 5)",
  "sankhyaInt.auth.seconds": "{n} s",
  "sankhyaInt.auth.ms": "{n} ms",
  "sankhyaInt.auth.chars": "{n} caracteres",
  "sankhyaInt.needConfig":
    "Grave as credenciais na parte 1 para usar esta parte.",
  "sankhyaInt.erp": "3. Códigos do ERP para os pedidos",
  "sankhyaInt.erp.hint":
    "O que vai em cada pedido e nota enviados ao Sankhya. Os valores fixos seguem as respostas da Wellmix; as TOPs ficam em Processos.",
  "sankhyaInt.erp.q1":
    "Empresa que emite o pedido de compra (CODEMP; Wellmix: 3, WELLMIX - SC)",
  "sankhyaInt.erp.q3": "Condição de pagamento padrão (CODTIPVENDA)",
  "sankhyaInt.erp.q4vend": "Comprador (CODVEND; 0 = sem vendedor)",
  "sankhyaInt.yes": "Sim",
  "sankhyaInt.no": "Não",
  "sankhyaInt.erp.save": "Salvar códigos",
  "sankhyaInt.erp.saved": "Códigos salvos.",
  "sankhyaInt.erp.missing":
    "Ainda falta: {fields}. O pedido de teste só é enviado com tudo preenchido.",
  "sankhyaInt.erp.ordersOff":
    'O envio ao Sankhya (pedidos, notas e cadastros) liga e desliga em Integração Sankhya → Processos, "Execução no Sankhya".',
  "sankhyaInt.erp.updated": "Salvo em {at}",
  "sankhyaInt.error.sankhya_erp_incomplete":
    "Faltam códigos do ERP: {detail}. Preencha a parte 3.",
  "sankhyaInt.error.sankhya_not_found": "Não encontrado no Sankhya: {detail}.",
  "sankhyaInt.error.sankhya_no_encryption_key":
    "O servidor não tem chave para cifrar os segredos (SANKHYA_ENCRYPTION_KEY ou SESSION_SECRET).",
  "sankhyaInt.error.invalid_input": "Dados inválidos: {detail}",
  "sankhyaInt.error.unexpected":
    "Erro inesperado. Tente de novo; se continuar, veja os logs da Vercel.",
};

export const en: Record<keyof typeof pt, string> = {
  "sankhyaLoad.full.entity.stockLocations": "Stock locations",
  "sankhyaLoad.full.entity.stockBalances": "Stock balances by location",
  "sankhyaLoad.full.entity.productImages":
    "Product photos (downloads only what changed)",
  "sankhyaLoad.full.entity.productCartons":
    "Product cartons (empty CBM and pieces; removes the C1 inner box)",
  "sankhyaLoad.full.auto": "Run to the end",
  "sankhyaLoad.server.on": "Running on the server",
  "sankhyaLoad.server.queue":
    "Queue: {list}. Last round: {last}. You can close the browser.",
  "sankhyaLoad.server.finished": "Server load finished at {at}.",
  "sankhyaLoad.server.hint":
    "Run on the server: the portal keeps loading by itself, every 30 seconds, even with the browser closed.",
  "sankhyaLoad.server.error":
    "Error in the last round ({n} in a row; the queue stops at 5): {error}",
  "sankhyaLoad.server.stop": "Stop on the server",
  "sankhyaLoad.server.startAll": "Run all on the server",
  "sankhyaLoad.server.one": "On the server",
  "sankhyaLoad.server.queued": "In the server queue",
  "sankhyaLoad.daily.title": "Automatic daily run",
  "sankhyaLoad.daily.hint":
    "Every day at 11:10 pm (Brasília), the portal reloads the master data from Sankhya on its own and then the purchase orders: what was created in Sankhya enters the portal and what changed there is updated. Master data in the run: {list}. A load that fails is left out of the run, with the error shown here and a notice to the administrators; the others and the orders go on.",
  "sankhyaLoad.daily.running": "Running",
  "sankhyaLoad.daily.started": "Started on {date}.",
  "sankhyaLoad.daily.finished": "Finished on {date}.",
  "sankhyaLoad.daily.registry":
    "Last run with all master data updated: {date}.",
  "sankhyaLoad.daily.failed": "Master data not updated in the run of {date}:",
  "sankhyaLoad.daily.orders": "Last complete order load: {date}.",
  "sankhyaLoad.daily.ordersLink": "See the order load",
  "sankhyaLoad.daily.images.done":
    "Product photos: last complete pass on {date}; it restarts on its own every day, after the run.",
  "sankhyaLoad.daily.images.running":
    "Product photos: pass running or interrupted (last progress on {date}). Stopped for more than 6 hours, it restarts on its own the next day.",
  "sankhyaLoad.daily.images.never":
    "Product photos: the initial load has not run yet (start it in the table below).",
  "sankhyaLoad.daily.run": "Run now",
  "sankhyaLoad.daily.runConfirm":
    "Start the master data and order run now? It takes a few hours and runs on the server.",
  "sankhyaLoad.daily.start.started": "Run started. You can close the browser.",
  "sankhyaLoad.daily.start.mode":
    "The run only works on the production database.",
  "sankhyaLoad.daily.start.running": "A run is already in progress.",
  "sankhyaLoad.daily.start.busy":
    "A load is in progress (server queue or the order load from the screen). Wait for it to finish or stop the queue.",
  "sankhyaLoad.daily.start.no_user": "No active administrator to run the load.",
  "sankhyaLoad.daily.notify.subject":
    "The daily Sankhya master data load was incomplete",
  "sankhyaLoad.daily.notify.body":
    "Not updated today: {list}. The other master data and the orders went on; these stay as they were until the next run.",
  "sankhyaLoad.full.stop": "Stop",
  "orders.incoterm": "Incoterm",
  "orders.paymentCondition": "Payment terms",
  "orders.fxRate": "Order exchange rate",
  "parties.legalName": "Legal name",
  "parties.stateRegistration": "State registration",
  "sankhyaInt.erp.paymentFromTable": "From the Payment terms table (own tab).",
  "sankhyaInt.erp.topsFromProcess":
    "TOPs: quotation {quote} and order {order}, set in the rules of",
  "sankhyaInt.erp.volumeFixed": "Item unit: always UN.",
  "sankhyaInt.erp.fixed":
    "Fixed values: company {emp}, nature {nat}, profit center {cr}, project {proj}, buyer {vend}",
  "sankhyaInt.erp.fixedHint":
    "Wellmix answers (company 3 = WELLMIX - SC, nature 203005 = COMPRA INTERNACIONAL, profit center 101006 = IMPORTACAO, project 0). Change only if the rule changes.",
  "paymentConditions.title": "Payment terms",
  "paymentConditions.subtitle":
    "The same table as Sankhya (payment types, CODTIPVENDA), for purchases and sales.",
  "paymentConditions.hint":
    "Loaded from Sankhya in the Sankhya load tab (Full load → Payment terms). Here you can add and edit; sending changes to Sankhya comes with the sync.",
  "paymentConditions.code": "Code (CODTIPVENDA)",
  "paymentConditions.name": "Description",
  "paymentConditions.active": "Active",
  "paymentConditions.notes": "Note",
  "paymentConditions.source": "Source",
  "paymentConditions.portal": "Portal",
  "paymentConditions.add": "Add",
  "paymentConditions.save": "Save",
  "paymentConditions.search": "Search",
  "paymentConditions.saved": "Term {code} saved.",
  "paymentConditions.duplicate": "A term with code {code} already exists.",
  "paymentConditions.empty":
    "No terms. Load them from Sankhya in the Sankhya load tab or add one above.",
  "sankhyaLoad.full": "Full load (migration from Sankhya)",
  "sankhyaLoad.full.hint":
    'Brings the whole table from Sankhya, in this order: payment terms, suppliers, customers (from VW_AD_CLIENTE_WELL, with the economic group), products (with their groups, which become lines), stock locations, balances by location (for the Integration company) and the order history (import TOP notes, with items, titles and master data). Each click works about 40 seconds and saves where it stopped; "Run to the end" keeps going by itself while the page is open. Sankhya is the source: linked records are updated; the rest is created or linked (CNPJ/name, SKU, line name). Each record keeps all its Sankhya codes (sankhyaRefs).',
  "sankhyaLoad.full.entity.paymentConditions": "Payment terms",
  "sankhyaLoad.full.entity.partners": "Suppliers (VW_AD_FORNECEDOR_WELL)",
  "sankhyaLoad.full.entity.sellers":
    "Sellers / RCAs (VW_AD_VENDEDOR_WELL; linked to the login by e-mail)",
  "sankhyaLoad.full.entity.productSuppliers":
    "Suppliers of each product (VW_AD_PRODUTO_FORNECEDOR_WELL, with the ports)",
  "sankhyaLoad.full.entity.stagePurchaseHeaders":
    "Analysis: purchase headers (VW_AD_PEDCOMPRA_CAB_WELL, raw copy)",
  "sankhyaLoad.full.entity.stagePurchaseItems":
    "Analysis: purchase items (VW_AD_PEDCOMPRA_ITEM_WELL, raw copy)",
  "sankhyaLoad.full.entity.stagePurchaseLinks":
    "Analysis: which document each purchase came from (TGFVAR, after the headers)",
  "sankhyaLoad.full.entity.stagePurchaseTracks":
    "Analysis: TRACK_ID of each purchase document (TGFCAB, only NUNOTA, TOP and track)",
  "sankhyaLoad.full.source.view": "Read from the portal view",
  "sankhyaLoad.full.source.table": "The view failed: read from the table",
  "sankhyaLoad.full.entity.customers": "Customers (VW_AD_CLIENTE_WELL)",
  "sankhyaLoad.full.entity.products": "Products and groups (VW_AD_PRODUTO_WELL)",
  "sankhyaLoad.full.status": "Status",
  "sankhyaLoad.full.counts": "Result",
  "sankhyaLoad.full.updated": "Last run",
  "sankhyaLoad.full.done": "Finished",
  "sankhyaLoad.full.notStarted": "Not started",
  "sankhyaLoad.full.running": "Up to code {after} · {remaining} left",
  "sankhyaLoad.full.missing": "Columns the ERP lacks: {columns}",
  "sankhyaLoad.full.start": "Start",
  "sankhyaLoad.full.continue": "Continue",
  "sankhyaLoad.full.reset": "Restart",
  "sankhyaLoad.full.resetConfirm":
    "Restart the load from the beginning? Nothing is deleted: records are read again and updated.",
  "sankhyaLoad.full.finished": "{entity}: load finished.",
  "sankhyaLoad.full.partial": "{entity}: batch saved. Click Continue to go on.",
  "sankhyaLoad.import.outcome.updated": "updated",
  "sankhyaInt.erp.codNat": "Nature (CODNAT)",
  "sankhyaInt.erp.codCenCus": "Profit center (CODCENCUS)",
  "sankhyaInt.erp.codProj": "Project (CODPROJ)",
  "sankhyaInt.erp.currency": "Order currency",
  "sankhyaInt.erp.codMoeda": "Currency code in Sankhya (CODMOEDA)",
  "sankhyaInt.erp.codMoedaHint":
    "The exchange rate goes on each order (e.g. 5.16).",
  "sankhyaInt.erp.erpNumberField": "Order reference number",
  "sankhyaInt.erp.erpNumberFieldHint":
    "NUNOTA is Sankhya's unique number; NUMNOTA is the order/invoice number. The internal link always uses NUNOTA.",
  "sankhyaLoad.import.entity": "Entity",
  "sankhyaLoad.import.outcome.created": "created",
  "sankhyaLoad.import.outcome.linked": "linked",
  "sankhyaLoad.import.outcome.existing": "already existed",
  "sankhyaLoad.import.outcome.skipped": "skipped",
  "sankhyaLoad.import.outcome.protected": "protected (pending send to Sankhya)",
  "sankhyaLoad.import.outcome.failed": "skipped after error",
  "sankhyaLoad.full.failed":
    "{n} photos skipped after a Sankhya error (the next pass retries them)",
  "sankhyaLoad.title": "Load mapping and sample",
  "sankhyaInt.title": "Sankhya integration",
  "sankhyaInt.subtitle":
    "Credentials, ERP codes for the portal's orders, and tests for authentication, queries and order creation.",
  "sankhyaInt.cred": "1. Credentials",
  "sankhyaInt.cred.hint":
    "Client ID and Client Secret come from the Sankhya Developer Area; the X-Token from the Gateway Settings screen in Sankhya Om. They are stored encrypted and the screen never shows the value, only its end. An empty field keeps what is saved; with nothing saved, the environment variable is used.",
  "sankhyaInt.cred.environment": "Environment",
  "sankhyaInt.cred.env.production": "Production (api.sankhya.com.br)",
  "sankhyaInt.cred.env.sandbox": "Sandbox (api.sandbox.sankhya.com.br)",
  "sankhyaInt.cred.envHint":
    "The Sankhya Om X-Token is a production token: on the sandbox it returns invalid_client.",
  "sankhyaInt.cred.field.clientId": "Client ID",
  "sankhyaInt.cred.field.clientSecret": "Client Secret",
  "sankhyaInt.cred.field.xToken": "X-Token",
  "sankhyaInt.cred.keep": "Leave empty to keep",
  "sankhyaInt.cred.source.screen": "Saved on this screen ({hint})",
  "sankhyaInt.cred.source.env": "Environment variable {env} ({hint})",
  "sankhyaInt.cred.source.missing": "Not set",
  "sankhyaInt.cred.source.unreadable":
    "Saved but cannot be decrypted (the server key changed): save it again",
  "sankhyaInt.cred.clear": "Delete the value saved on this screen",
  "sankhyaInt.cred.save": "Save credentials",
  "sankhyaInt.cred.saved":
    "Credentials saved. Run the authentication test below.",
  "sankhyaInt.cred.noKey":
    "The server has no key to encrypt secrets. Set SANKHYA_ENCRYPTION_KEY (or SESSION_SECRET) on Vercel and redeploy; until then, use the environment variables.",
  "sankhyaInt.cred.updated": "Last change: {at}",
  "sankhyaInt.cred.ready": "Ready to connect to {base}.",
  "sankhyaInt.cred.missing": "Missing: {fields}.",
  "sankhyaInt.auth": "2. Authentication test",
  "sankhyaInt.auth.hint":
    "Requests a new token from Sankhya and reads the registered companies. Read only.",
  "sankhyaInt.auth.run": "Test authentication",
  "sankhyaInt.auth.ok": "Authenticated at {base}.",
  "sankhyaInt.auth.authMs": "Authentication",
  "sankhyaInt.auth.totalMs": "Authentication + query",
  "sankhyaInt.auth.expires": "Token validity",
  "sankhyaInt.auth.tokenLength": "Token length",
  "sankhyaInt.auth.companies": "Companies ({total} in the ERP; first 5)",
  "sankhyaInt.auth.seconds": "{n} s",
  "sankhyaInt.auth.ms": "{n} ms",
  "sankhyaInt.auth.chars": "{n} characters",
  "sankhyaInt.needConfig": "Save the credentials in part 1 to use this part.",
  "sankhyaInt.erp": "3. ERP codes for orders",
  "sankhyaInt.erp.hint":
    "What goes on each order and note sent to Sankhya. Fixed values follow Wellmix's answers; the TOPs live in Processes.",
  "sankhyaInt.erp.q1": "Company that issues the order (CODEMP)",
  "sankhyaInt.erp.q3": "Default payment type (CODTIPVENDA)",
  "sankhyaInt.erp.q4vend": "Buyer (CODVEND; 0 = no salesperson)",
  "sankhyaInt.yes": "Yes",
  "sankhyaInt.no": "No",
  "sankhyaInt.erp.save": "Save codes",
  "sankhyaInt.erp.saved": "Codes saved.",
  "sankhyaInt.erp.missing":
    "Still missing: {fields}. The test order is only sent when everything is filled in.",
  "sankhyaInt.erp.ordersOff":
    'Sending to Sankhya (orders, notes and master data) is turned on and off in Sankhya integration → Processes, "Execution in Sankhya".',
  "sankhyaInt.erp.updated": "Saved at {at}",
  "sankhyaInt.error.sankhya_erp_incomplete":
    "ERP codes missing: {detail}. Fill in part 3.",
  "sankhyaInt.error.sankhya_not_found": "Not found in Sankhya: {detail}.",
  "sankhyaInt.error.sankhya_no_encryption_key":
    "The server has no key to encrypt secrets (SANKHYA_ENCRYPTION_KEY or SESSION_SECRET).",
  "sankhyaInt.error.invalid_input": "Invalid data: {detail}",
  "sankhyaInt.error.unexpected":
    "Unexpected error. Try again; if it persists, check the Vercel logs.",
};

export const zh: Record<keyof typeof pt, string> = {
  "sankhyaLoad.full.entity.stockLocations": "库位",
  "sankhyaLoad.full.entity.stockBalances": "各库位库存结存",
  "sankhyaLoad.full.entity.productImages": "产品照片（只下载有变化的）",
  "sankhyaLoad.full.entity.productCartons":
    "产品外箱（补空的 CBM 和件数；去掉 C1 内盒）",
  "sankhyaLoad.full.auto": "一直运行到结束",
  "sankhyaLoad.server.on": "正在服务器上运行",
  "sankhyaLoad.server.queue": "队列：{list}。上一轮：{last}。可以关闭浏览器。",
  "sankhyaLoad.server.finished": "服务器加载已于 {at} 完成。",
  "sankhyaLoad.server.hint":
    "在服务器上运行：门户每 30 秒自动继续加载，即使关闭浏览器。",
  "sankhyaLoad.server.error":
    "上一轮出错（连续 {n} 次；达到 5 次队列停止）：{error}",
  "sankhyaLoad.server.stop": "停止服务器运行",
  "sankhyaLoad.server.startAll": "全部在服务器上运行",
  "sankhyaLoad.server.one": "在服务器上",
  "sankhyaLoad.server.queued": "在服务器队列中",
  "sankhyaLoad.daily.title": "每日自动运行",
  "sankhyaLoad.daily.hint":
    "每天 23:10（巴西利亚时间），系统自动从 Sankhya 重新加载主数据，随后加载采购订单：Sankhya 中新建的进入系统，变更的被更新。本轮主数据：{list}。失败的主数据本轮跳过，错误显示在此并通知管理员；其余主数据和订单继续。",
  "sankhyaLoad.daily.running": "进行中",
  "sankhyaLoad.daily.started": "开始于 {date}。",
  "sankhyaLoad.daily.finished": "结束于 {date}。",
  "sankhyaLoad.daily.registry": "上次全部主数据更新完成：{date}。",
  "sankhyaLoad.daily.failed": "{date} 这一轮未更新的主数据：",
  "sankhyaLoad.daily.orders": "上次完整订单加载：{date}。",
  "sankhyaLoad.daily.ordersLink": "查看订单加载",
  "sankhyaLoad.daily.images.done":
    "产品照片：上次完整检查于 {date}；每天在本轮之后自动重新开始。",
  "sankhyaLoad.daily.images.running":
    "产品照片：检查进行中或已中断（最后进度：{date}）。停止超过 6 小时，次日自动重新开始。",
  "sankhyaLoad.daily.images.never":
    "产品照片：初始加载尚未运行（请在下方表格中开始）。",
  "sankhyaLoad.daily.run": "立即运行",
  "sankhyaLoad.daily.runConfirm":
    "现在开始主数据和订单的运行吗？需要几个小时，在服务器上运行。",
  "sankhyaLoad.daily.start.started": "已开始。可以关闭浏览器。",
  "sankhyaLoad.daily.start.mode": "仅在生产数据库上运行。",
  "sankhyaLoad.daily.start.running": "已有一轮正在进行。",
  "sankhyaLoad.daily.start.busy":
    "有加载正在进行（服务器队列或页面上的订单加载）。请等待完成或停止队列。",
  "sankhyaLoad.daily.start.no_user": "没有可运行加载的在职管理员。",
  "sankhyaLoad.daily.notify.subject": "Sankhya 主数据每日加载不完整",
  "sankhyaLoad.daily.notify.body":
    "今日未更新：{list}。其余主数据和订单已继续；这些保持原状，直到下一轮。",
  "sankhyaLoad.full.stop": "停止",
  "orders.incoterm": "贸易术语",
  "orders.paymentCondition": "付款条件",
  "orders.fxRate": "订单汇率",
  "parties.legalName": "公司法定名称",
  "parties.stateRegistration": "州税务登记号",
  "sankhyaInt.erp.paymentFromTable": "来自“付款条件”表（单独标签）。",
  "sankhyaInt.erp.topsFromProcess":
    "TOP：询价 {quote}，订单 {order}，在以下规则中设置：",
  "sankhyaInt.erp.volumeFixed": "明细单位：始终为 UN。",
  "sankhyaInt.erp.fixed":
    "固定值：公司 {emp}，性质 {nat}，利润中心 {cr}，项目 {proj}，采购员 {vend}",
  "sankhyaInt.erp.fixedHint":
    "Wellmix 的答复（公司 3 = WELLMIX - SC，性质 203005 = COMPRA INTERNACIONAL，利润中心 101006 = IMPORTACAO，项目 0）。仅在规则变化时修改。",
  "paymentConditions.title": "付款条件",
  "paymentConditions.subtitle":
    "与 Sankhya 相同的表（交易类型，CODTIPVENDA），用于采购和销售。",
  "paymentConditions.hint":
    "通过“Sankhya 数据导入”标签从 Sankhya 加载（完整导入 → 付款条件）。可在此新增和修改；修改同步到 Sankhya 将随同步功能提供。",
  "paymentConditions.code": "代码（CODTIPVENDA）",
  "paymentConditions.name": "描述",
  "paymentConditions.active": "启用",
  "paymentConditions.notes": "备注",
  "paymentConditions.source": "来源",
  "paymentConditions.portal": "门户",
  "paymentConditions.add": "新增",
  "paymentConditions.save": "保存",
  "paymentConditions.search": "搜索",
  "paymentConditions.saved": "条件 {code} 已保存。",
  "paymentConditions.duplicate": "已存在代码为 {code} 的条件。",
  "paymentConditions.empty":
    "没有条件。请在“Sankhya 数据导入”标签中从 Sankhya 加载，或在上方新增。",
  "sankhyaLoad.full": "完整导入（从 Sankhya 迁移）",
  "sankhyaLoad.full.hint":
    "按以下顺序从 Sankhya 导入整张表：付款条件、供应商、客户（来自 VW_AD_CLIENTE_WELL，含经济集团）、产品（含分组，转为产品线）、库位、各库位结存（集成设置中的公司）以及订单历史（进口 TOP 单据，含明细、账款和主数据）。每次点击运行约 40 秒并记录进度；“一直运行到结束”会在页面打开期间自动继续。Sankhya 是数据来源：已关联的记录会被更新；其余的会新建或关联（CNPJ/名称、SKU、产品线名称）。每条记录都保存其全部 Sankhya 代码（sankhyaRefs）。",
  "sankhyaLoad.full.entity.paymentConditions": "付款条件",
  "sankhyaLoad.full.entity.partners": "供应商（VW_AD_FORNECEDOR_WELL）",
  "sankhyaLoad.full.entity.sellers":
    "销售员 / RCA（VW_AD_VENDEDOR_WELL；按电子邮件关联登录）",
  "sankhyaLoad.full.entity.productSuppliers":
    "每个产品的供应商（VW_AD_PRODUTO_FORNECEDOR_WELL，含港口）",
  "sankhyaLoad.full.entity.stagePurchaseHeaders":
    "分析：采购单抬头（VW_AD_PEDCOMPRA_CAB_WELL，原始副本）",
  "sankhyaLoad.full.entity.stagePurchaseItems":
    "分析：采购单明细（VW_AD_PEDCOMPRA_ITEM_WELL，原始副本）",
  "sankhyaLoad.full.entity.stagePurchaseLinks":
    "分析：每笔采购由哪个单据生成（TGFVAR，在抬头之后）",
  "sankhyaLoad.full.entity.stagePurchaseTracks":
    "分析：每个采购单据的 TRACK_ID（TGFCAB，仅 NUNOTA、TOP 和 track）",
  "sankhyaLoad.full.source.view": "从门户视图读取",
  "sankhyaLoad.full.source.table": "视图失败：从数据表读取",
  "sankhyaLoad.full.entity.customers": "客户（VW_AD_CLIENTE_WELL）",
  "sankhyaLoad.full.entity.products": "产品和分组（VW_AD_PRODUTO_WELL）",
  "sankhyaLoad.full.status": "状态",
  "sankhyaLoad.full.counts": "结果",
  "sankhyaLoad.full.updated": "上次运行",
  "sankhyaLoad.full.done": "已完成",
  "sankhyaLoad.full.notStarted": "未开始",
  "sankhyaLoad.full.running": "已到代码 {after} · 剩余 {remaining}",
  "sankhyaLoad.full.missing": "ERP 中没有的列：{columns}",
  "sankhyaLoad.full.start": "开始",
  "sankhyaLoad.full.continue": "继续",
  "sankhyaLoad.full.reset": "重新开始",
  "sankhyaLoad.full.resetConfirm":
    "从头重新开始导入？不会删除任何内容：记录会重新读取并更新。",
  "sankhyaLoad.full.finished": "{entity}：导入完成。",
  "sankhyaLoad.full.partial": "{entity}：本批已保存。点击“继续”以继续。",
  "sankhyaLoad.import.outcome.updated": "已更新",
  "sankhyaInt.erp.codNat": "性质（CODNAT）",
  "sankhyaInt.erp.codCenCus": "利润中心（CODCENCUS）",
  "sankhyaInt.erp.codProj": "项目（CODPROJ）",
  "sankhyaInt.erp.currency": "订单币种",
  "sankhyaInt.erp.codMoeda": "Sankhya 中的币种代码（CODMOEDA）",
  "sankhyaInt.erp.codMoedaHint": "汇率记录在每个订单上（例如 5.16）。",
  "sankhyaInt.erp.erpNumberField": "订单参考号",
  "sankhyaInt.erp.erpNumberFieldHint":
    "NUNOTA 是 Sankhya 的唯一编号；NUMNOTA 是订单/发票号。内部关联始终使用 NUNOTA。",
  "sankhyaLoad.import.entity": "实体",
  "sankhyaLoad.import.outcome.created": "已新建",
  "sankhyaLoad.import.outcome.linked": "已关联",
  "sankhyaLoad.import.outcome.existing": "已存在",
  "sankhyaLoad.import.outcome.skipped": "已跳过",
  "sankhyaLoad.import.outcome.protected": "受保护（待发送至 Sankhya）",
  "sankhyaLoad.import.outcome.failed": "因错误跳过",
  "sankhyaLoad.full.failed": "{n} 张照片因 Sankhya 错误被跳过（下一轮会重试）",
  "sankhyaLoad.title": "导入映射与样本",
  "sankhyaInt.title": "Sankhya 集成",
  "sankhyaInt.subtitle":
    "凭证、门户订单使用的 ERP 代码，以及认证、查询和创建订单的测试。",
  "sankhyaInt.cred": "1. 凭证",
  "sankhyaInt.cred.hint":
    "Client ID 和 Client Secret 来自 Sankhya 开发者区；X-Token 来自 Sankhya Om 的网关设置页面。它们加密保存，页面从不显示其值，只显示结尾。空字段保留已保存的值；未保存时使用环境变量。",
  "sankhyaInt.cred.environment": "环境",
  "sankhyaInt.cred.env.production": "生产（api.sankhya.com.br）",
  "sankhyaInt.cred.env.sandbox": "沙箱（api.sandbox.sankhya.com.br）",
  "sankhyaInt.cred.envHint":
    "Sankhya Om 的 X-Token 属于生产环境：在沙箱中会返回 invalid_client。",
  "sankhyaInt.cred.field.clientId": "Client ID",
  "sankhyaInt.cred.field.clientSecret": "Client Secret",
  "sankhyaInt.cred.field.xToken": "X-Token",
  "sankhyaInt.cred.keep": "留空则保持不变",
  "sankhyaInt.cred.source.screen": "已在此页面保存（{hint}）",
  "sankhyaInt.cred.source.env": "环境变量 {env}（{hint}）",
  "sankhyaInt.cred.source.missing": "未设置",
  "sankhyaInt.cred.source.unreadable":
    "已保存但无法解密（服务器密钥已更改）：请重新保存",
  "sankhyaInt.cred.clear": "删除此页面保存的值",
  "sankhyaInt.cred.save": "保存凭证",
  "sankhyaInt.cred.saved": "凭证已保存。请运行下面的认证测试。",
  "sankhyaInt.cred.noKey":
    "服务器没有用于加密的密钥。请在 Vercel 设置 SANKHYA_ENCRYPTION_KEY（或 SESSION_SECRET）并重新部署；在此之前请使用环境变量。",
  "sankhyaInt.cred.updated": "最后修改：{at}",
  "sankhyaInt.cred.ready": "可以连接到 {base}。",
  "sankhyaInt.cred.missing": "缺少：{fields}。",
  "sankhyaInt.auth": "2. 认证测试",
  "sankhyaInt.auth.hint": "向 Sankhya 申请新令牌并读取已登记的公司。只读。",
  "sankhyaInt.auth.run": "测试认证",
  "sankhyaInt.auth.ok": "已在 {base} 认证。",
  "sankhyaInt.auth.authMs": "认证",
  "sankhyaInt.auth.totalMs": "认证 + 查询",
  "sankhyaInt.auth.expires": "令牌有效期",
  "sankhyaInt.auth.tokenLength": "令牌长度",
  "sankhyaInt.auth.companies": "公司（ERP 中共 {total} 家；前 5 家）",
  "sankhyaInt.auth.seconds": "{n} 秒",
  "sankhyaInt.auth.ms": "{n} 毫秒",
  "sankhyaInt.auth.chars": "{n} 个字符",
  "sankhyaInt.needConfig": "请先在第 1 部分保存凭证。",
  "sankhyaInt.erp": "3. 订单使用的 ERP 代码",
  "sankhyaInt.erp.hint":
    "发送到 Sankhya 的每个订单和单据中包含的内容。固定值遵循 Wellmix 的答复；TOP 在“流程”中设置。",
  "sankhyaInt.erp.q1": "开具订单的公司（CODEMP）",
  "sankhyaInt.erp.q3": "默认付款方式（CODTIPVENDA）",
  "sankhyaInt.erp.q4vend": "采购员（CODVEND；0 = 无销售员）",
  "sankhyaInt.yes": "是",
  "sankhyaInt.no": "否",
  "sankhyaInt.erp.save": "保存代码",
  "sankhyaInt.erp.saved": "代码已保存。",
  "sankhyaInt.erp.missing": "仍缺少：{fields}。全部填写后才会发送测试订单。",
  "sankhyaInt.erp.ordersOff":
    "发送到 Sankhya（订单、单据和主数据）在“Sankhya 集成 → 流程”的“在 Sankhya 中执行”中开启或关闭。",
  "sankhyaInt.erp.updated": "保存于 {at}",
  "sankhyaInt.error.sankhya_erp_incomplete":
    "缺少 ERP 代码：{detail}。请填写第 3 部分。",
  "sankhyaInt.error.sankhya_not_found": "在 Sankhya 中未找到：{detail}。",
  "sankhyaInt.error.sankhya_no_encryption_key":
    "服务器没有用于加密的密钥（SANKHYA_ENCRYPTION_KEY 或 SESSION_SECRET）。",
  "sankhyaInt.error.invalid_input": "数据无效：{detail}",
  "sankhyaInt.error.unexpected":
    "意外错误。请重试；如仍出现，请查看 Vercel 日志。",
};
