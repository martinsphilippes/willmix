/**
 * Dicionário de Configurações → Integração Sankhya (credenciais, códigos do
 * ERP e testes): mesmas chaves em pt, en e zh.
 */
export const pt = {
  "sankhyaInt.req.table.TGFPAR":
    "Parceiro: fornecedor, cliente, transportadora",
  "sankhyaInt.req.table.TGFPRO": "Produto",
  "sankhyaInt.req.table.TGFCAB": "Pedido e cotação: cabeçalho da nota",
  "sankhyaInt.req.table.TGFITE": "Pedido e cotação: itens da nota",
  "sankhyaInt.req.table.TGFGRU": "Grupo de produto (linha)",
  "sankhyaInt.req.table.TGFTPV": "Condição de pagamento",
  "sankhyaInt.req.table.TGFLOC": "Local de estoque",
  "sankhyaInt.req.table.TGFEST": "Estoque (saldo por local)",
  "sankhyaInt.req.table.TGFFIN": "Financeiro (títulos)",
  "sankhyaInt.req.why.TGFGRU":
    "O portal não inclui grupos: as linhas do portal se ligam a um grupo que já existe no Sankhya (código do grupo). Grupo novo é criado no Sankhya e vem pela carga.",
  "sankhyaInt.req.why.TGFTPV":
    "Decisão 3: a tabela de condições do portal espelha a do Sankhya; condição nova é criada no Sankhya e vem pela carga.",
  "sankhyaInt.req.why.TGFLOC": "Os locais são do Sankhya/WMS; o portal só lê.",
  "sankhyaInt.req.why.TGFEST":
    "O portal nunca grava saldo: o estoque do Sankhya muda pelas notas (a TOP de cada regra de Processos movimenta).",
  "sankhyaInt.req.why.TGFFIN":
    "Decisão 16: financeiro é só consulta; os títulos nascem no Sankhya pela nota e pela TOP.",
  "sankhyaInt.req.mode.create": "O portal inclui no Sankhya",
  "sankhyaInt.req.mode.read": "O portal só lê",
  "sankhyaInt.req.auto": "Preenchida pelo Sankhya ao incluir",
  "sankhyaInt.req.read.portal": "O portal tem",
  "sankhyaInt.req.read.fixed": "O portal tem (valor fixo)",
  "sankhyaInt.req.read.generated": "Gerada pelo Sankhya",
  "sankhyaInt.req.read.auto": "Preenchida pelo Sankhya",
  "sankhyaInt.req.read.missing": "O portal não tem",
  "sankhyaInt.req": "6. O que o Sankhya exige para incluir",
  "sankhyaInt.req.hint":
    "Lê no banco do Sankhya as colunas obrigatórias (sem valor padrão) de todas as tabelas da integração. Nas que o portal inclui (parceiro, produto e o pedido/cotação, que é a nota: cabeçalho e itens) confere se o portal as envia: pelo cadastro, por um valor fixo (Integração e Processos → valores fixos dos cadastros) ou geradas pelo Sankhya. O Sankhya ainda completa algumas pelo dicionário dele; o pedido de teste (parte 5) é a prova final.",
  "sankhyaInt.req.run": "Conferir no Sankhya",
  "sankhyaInt.req.status": "O portal envia?",
  "sankhyaInt.req.portal": "Sim, do cadastro",
  "sankhyaInt.req.fixed": "Sim, valor fixo",
  "sankhyaInt.req.generated": "Gerada pelo Sankhya",
  "sankhyaInt.req.missing": "Falta",
  "sankhyaInt.req.missingList":
    "Colunas obrigatórias que o portal ainda não envia: {columns}. Ponha um valor fixo em Processos → valores fixos dos cadastros ou me diga de onde vêm.",
  "sankhyaInt.req.ok": "O portal envia todas as colunas obrigatórias.",
  "sankhyaInt.req.error": "Não deu para ler o catálogo do banco: {detail}",
  "sankhyaLoad.full.entity.stockLocations": "Locais de estoque",
  "sankhyaLoad.full.entity.stockBalances": "Saldos de estoque por local",
  "sankhyaLoad.full.entity.orders":
    "Histórico de pedidos, carga antiga (desligada em 21/11/2026)",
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
  "sankhyaLoad.all":
    "Todas as colunas do Sankhya ({total}; {filled} com valor, {unmapped} com valor e sem destino no portal)",
  "sankhyaLoad.allHint":
    "Tudo o que o ERP devolveu para estes registros, inclusive os campos personalizados (AD_). As colunas sem destino aparecem primeiro: diga quais importam para mapearmos.",
  "sankhyaLoad.allEmpty": "Vazias em todos os registros: {columns}",
  "sankhyaLoad.col.column": "Coluna",
  "sankhyaLoad.col.target": "Destino no portal",
  "sankhyaInt.erp.paymentFromTable":
    "Da tabela Condições de pagamento (aba própria).",
  "sankhyaInt.erp.topsFromProcess":
    "TOPs: cotação {quote} e pedido {order}, definidas nas regras de",
  "sankhyaInt.erp.volumeFixed": "Volume do item: sempre UN.",
  "sankhyaInt.erp.fixed":
    "Valores fixos: empresa {emp}, natureza {nat}, centro de resultado {cr}, projeto {proj}, comprador {vend}",
  "sankhyaInt.erp.fixedHint":
    "Respostas da Wellmix (empresa 3 = WELLMIX - SC, natureza 203005 = COMPRA INTERNACIONAL, centro de resultado 101006 = IMPORTACAO, projeto 0). Só mude se a regra mudar.",
  "sankhyaInt.tab.payment": "Condições de pagamento",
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
  "sankhyaLoad.full.entity.stageSaleHeaders":
    "Análise: cabeçalhos de venda (VW_AD_PEDCLIENTE_CAB_WELL, cópia bruta)",
  "sankhyaLoad.full.entity.stageSaleLinks":
    "Análise: de que documento cada venda foi gerada (TGFVAR, depois dos itens de venda)",
  "sankhyaLoad.full.entity.stageSaleItems":
    "Análise: itens de venda pendentes ou alterados em 90 dias (VW_AD_PEDCLIENTE_ITEM_WELL)",
  "sankhyaLoad.full.source.view": "Lido da view do portal",
  "sankhyaLoad.full.source.table": "A view falhou: lido da tabela",
  "sankhyaLoad.full.entity.customers": "Clientes (VW_AD_CLIENTE_WELL)",
  "sankhyaLoad.full.entity.products": "Produtos e linhas (VW_AD_PRODUTO_WELL)",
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
  "sankhyaLoad.import.entity.customers": "Cliente",
  "sankhyaLoad.import.entity.productSuppliers": "Produto × fornecedor",
  "sankhyaLoad.import.entity.sellers": "Vendedor",
  "sankhyaLoad.import.entity.paymentConditions": "Condição de pagamento",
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
  "sankhyaLoad.import": "Gravar a amostra no portal",
  "sankhyaLoad.import.hint":
    "Grava no portal as últimas notas de importação (1 a 5), cada uma como pedido normal: a etapa vem da TOP (tabela abaixo) e os valores ficam em R$. Junto vão os fornecedores, a empresa (como cliente), os produtos, as linhas e o financeiro das notas. O que já existe é reaproveitado (pelo código do Sankhya, CNPJ/nome, SKU ou nome da linha) e nada é duplicado: rodar de novo não cria repetidos. Estoque não é gravado (o portal calcula).",
  "sankhyaLoad.import.run": "Gravar no portal",
  "sankhyaLoad.import.confirm":
    "Gravar esta amostra do Sankhya no portal? Os pedidos, cadastros e títulos criados ficam no portal.",
  "sankhyaLoad.import.done":
    "Carga feita: {created} criados, {linked} vinculados a cadastros existentes, {existing} já estavam no portal, {skipped} ignorados.",
  "sankhyaLoad.import.entity": "Entidade",
  "sankhyaLoad.import.code": "Código no Sankhya",
  "sankhyaLoad.import.outcome": "Resultado",
  "sankhyaLoad.import.outcome.created": "criado",
  "sankhyaLoad.import.outcome.linked": "vinculado",
  "sankhyaLoad.import.outcome.existing": "já existia",
  "sankhyaLoad.import.outcome.skipped": "ignorado",
  "sankhyaLoad.import.outcome.protected":
    "protegido (envio ao Sankhya pendente)",
  "sankhyaLoad.import.outcome.failed": "pulado por erro",
  "sankhyaLoad.full.failed":
    "{n} fotos puladas por erro do Sankhya (a próxima passada tenta de novo)",
  "sankhyaLoad.import.entity.productGroups": "Linha de produto",
  "sankhyaLoad.import.entity.products": "Produto",
  "sankhyaLoad.import.entity.partners": "Fornecedor",
  "sankhyaLoad.import.entity.companies": "Empresa (cliente)",
  "sankhyaLoad.import.entity.orders": "Pedido",
  "sankhyaLoad.import.entity.financial": "Financeiro",
  "sankhyaLoad.import.stages": "TOP do Sankhya → etapa do pedido no portal",
  "sankhyaLoad.import.stage": "Etapa no portal",
  "sankhyaLoad.import.closed": "pedido encerrado",
  "sankhyaInt.tab.load": "Carga do Sankhya",
  "sankhyaLoad.title": "Mapeamento e amostra da carga",
  "sankhyaLoad.hint":
    "Antes de trazer o histórico do Sankhya para o portal: cada entidade do ERP, o campo do portal que recebe cada coluna e a regra de conversão. A amostra lê de 1 a 5 registros de cada uma (as últimas notas de importação e, a partir delas, parceiros, itens, produtos, grupos, estoque e financeiro) e mostra o valor que iria para o portal e o cadastro equivalente que já existe. Só leitura: nada é gravado.",
  "sankhyaLoad.size": "Registros por entidade",
  "sankhyaLoad.run": "Trazer amostra",
  "sankhyaLoad.summary": "Amostra: {list}",
  "sankhyaLoad.computed": "calculado no portal",
  "sankhyaLoad.mapping": "Mapeamento campo a campo",
  "sankhyaLoad.col.sankhya": "Sankhya ({table})",
  "sankhyaLoad.col.portal": "Portal ({table})",
  "sankhyaLoad.col.rule": "Regra",
  "sankhyaLoad.noField": "sem campo no portal",
  "sankhyaLoad.inPortal": "No portal",
  "sankhyaLoad.new": "novo",
  "sankhyaLoad.missing":
    "O Sankhya não tem estas colunas do mapeamento: {columns}. A amostra veio com todas as colunas da tabela; veja a lista abaixo para corrigir os nomes.",
  "sankhyaLoad.sql": "SQL enviado ao Sankhya",
  "sankhyaLoad.raw": "Registros do Sankhya (JSON)",
  "sankhyaLoad.columns": "Colunas que a tabela tem",
  "sankhyaLoad.entity.orders": "Pedidos",
  "sankhyaLoad.entity.partners": "Fornecedores e clientes",
  "sankhyaLoad.entity.orderItems": "Itens dos pedidos",
  "sankhyaLoad.entity.products": "Produtos",
  "sankhyaLoad.entity.productGroups": "Linhas de produto",
  "sankhyaLoad.entity.stock": "Estoque",
  "sankhyaLoad.entity.financial": "Financeiro",
  "sankhyaLoad.about.orders":
    'Notas das TOPs de importação (descrição com "IMP"), as mais recentes primeiro. No portal viram pedidos; a etapa vem da TOP.',
  "sankhyaLoad.about.partners":
    "Parceiros das notas da amostra. Fornecedor e cliente vêm das marcas FORNECEDOR e CLIENTE; o portal casa pelo CNPJ/CPF ou pelo nome.",
  "sankhyaLoad.about.orderItems":
    "Itens das notas da amostra, com a descrição do produto.",
  "sankhyaLoad.about.products":
    "Produtos dos itens da amostra. O portal casa pelo código WX (REFFORN = SKU). Medidas em metros viram centímetros.",
  "sankhyaLoad.about.productGroups":
    "Grupos dos produtos da amostra; no portal, linhas de produto.",
  "sankhyaLoad.about.stock":
    "Saldo por local dos produtos da amostra. O portal calcula o estoque (recebimentos − saídas): o saldo do ERP entraria como saldo inicial.",
  "sankhyaLoad.about.financial":
    "Títulos a pagar e a receber das notas da amostra (valores em R$).",
  "sankhyaInt.tab.general": "Geral",
  "sankhyaInt.tab.integration": "Integração Sankhya",
  "sankhyaInt.tab.explore": "Sankhya: explorar dados",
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
  "sankhyaInt.erp.q2order": "TOP do pedido de compra (CODTIPOPER)",
  "sankhyaInt.erp.q2quote": "TOP da cotação (CODTIPOPER)",
  "sankhyaInt.erp.q3": "Condição de pagamento padrão (CODTIPVENDA)",
  "sankhyaInt.erp.q3supplier":
    "Quando o fornecedor tiver prazo próprio no Sankhya, usar o dele",
  "sankhyaInt.erp.q4vend": "Comprador (CODVEND; 0 = sem vendedor)",
  "sankhyaInt.erp.q4local": "Local de estoque (CODLOCAL)",
  "sankhyaInt.erp.volume": "Volume do item",
  "sankhyaInt.erp.volume.product": "O do produto no Sankhya",
  "sankhyaInt.erp.volume.fixed": "Fixo",
  "sankhyaInt.erp.codVol": "Volume fixo (CODVOL)",
  "sankhyaInt.erp.q5":
    "Ligar fornecedor e produto do portal ao Sankhya (produto pela referência WX; fornecedor pelo CNPJ ou nome, com conferência)",
  "sankhyaInt.yes": "Sim",
  "sankhyaInt.no": "Não",
  "sankhyaInt.erp.save": "Salvar códigos",
  "sankhyaInt.erp.saved": "Códigos salvos.",
  "sankhyaInt.erp.missing":
    "Ainda falta: {fields}. O pedido de teste só é enviado com tudo preenchido.",
  "sankhyaInt.erp.ordersOff":
    'O envio ao Sankhya (pedidos, notas e cadastros) liga e desliga em Integração Sankhya → Processos, "Execução no Sankhya".',
  "sankhyaInt.erp.updated": "Salvo em {at}",
  "sankhyaInt.q": "4. Consultas de exemplo",
  "sankhyaInt.q.hint":
    "Escolha um exemplo e veja o que o Sankhya devolve. Só leitura. Para qualquer outra tabela, use a aba Sankhya: explorar dados.",
  "sankhyaInt.q.ex.companies": "Empresas",
  "sankhyaInt.q.ex.product": "Produto pela referência do fornecedor",
  "sankhyaInt.q.ex.partner": "Parceiro (fornecedor) pelo nome",
  "sankhyaInt.q.ex.tops": "TOPs de pedido e cotação",
  "sankhyaInt.q.ex.notes": "Últimas notas das TOPs configuradas",
  "sankhyaInt.q.term": "Termo de busca",
  "sankhyaInt.q.run": "Consultar",
  "sankhyaInt.q.request": "O que foi pedido ao Sankhya",
  "sankhyaInt.q.json": "Resultado em JSON",
  "sankhyaInt.q.rows": "{n} linhas",
  "sankhyaInt.order": "5. Pedido ou cotação de teste",
  "sankhyaInt.order.hint":
    "Monta a nota com os códigos da parte 3 e um parceiro e um produto que existem no Sankhya (busque-os na parte 4). Primeiro pré-visualize; depois envie. A nota fica no ERP: confira e cancele aqui mesmo.",
  "sankhyaInt.order.kind": "Tipo",
  "sankhyaInt.order.kind.order": "Pedido de compra (TOP {top})",
  "sankhyaInt.order.kind.quote": "Cotação (TOP {top})",
  "sankhyaInt.order.codParc": "Parceiro (CODPARC)",
  "sankhyaInt.order.codProd": "Produto (CODPROD)",
  "sankhyaInt.order.quantity": "Quantidade",
  "sankhyaInt.order.unitPrice": "Valor unitário",
  "sankhyaInt.order.preview": "Pré-visualizar",
  "sankhyaInt.order.previewTitle":
    "Será enviado ao Sankhya (CACSP.incluirNota)",
  "sankhyaInt.order.previewNote":
    "No envio, o portal confere no Sankhya o parceiro, o produto e a TOP, e lê de lá o TIPMOV e o volume do produto.",
  "sankhyaInt.order.send": "Enviar ao Sankhya",
  "sankhyaInt.order.ok": "Nota incluída no Sankhya: NUNOTA {nunota}.",
  "sankhyaInt.order.header": "Cabeçalho gravado (CabecalhoNota)",
  "sankhyaInt.order.items": "Itens gravados (ItemNota)",
  "sankhyaInt.order.cancel": "Cancelar esta nota no Sankhya",
  "sankhyaInt.order.cancelReason": "Teste de integração do portal Wellmix",
  "sankhyaInt.order.justification": "Justificativa",
  "sankhyaInt.order.cancelled": "Nota {nunota} cancelada no Sankhya.",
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
  "sankhyaInt.req.table.TGFPAR": "Partner: supplier, customer, carrier",
  "sankhyaInt.req.table.TGFPRO": "Product",
  "sankhyaInt.req.table.TGFCAB": "Order and quotation: note header",
  "sankhyaInt.req.table.TGFITE": "Order and quotation: note items",
  "sankhyaInt.req.table.TGFGRU": "Product group (line)",
  "sankhyaInt.req.table.TGFTPV": "Payment terms",
  "sankhyaInt.req.table.TGFLOC": "Stock location",
  "sankhyaInt.req.table.TGFEST": "Stock (balance by location)",
  "sankhyaInt.req.table.TGFFIN": "Financial (titles)",
  "sankhyaInt.req.why.TGFGRU":
    "The portal does not create groups: portal lines link to a group that already exists in Sankhya (group code). New groups are created in Sankhya and come through the load.",
  "sankhyaInt.req.why.TGFTPV":
    "Decision 3: the portal payment-terms table mirrors Sankhya's; new terms are created in Sankhya and come through the load.",
  "sankhyaInt.req.why.TGFLOC":
    "Locations belong to Sankhya/WMS; the portal only reads them.",
  "sankhyaInt.req.why.TGFEST":
    "The portal never writes balances: Sankhya stock changes through notes (each Processes rule's TOP moves it).",
  "sankhyaInt.req.why.TGFFIN":
    "Decision 16: financial data is query-only; titles are created in Sankhya by the note and the TOP.",
  "sankhyaInt.req.mode.create": "The portal creates it in Sankhya",
  "sankhyaInt.req.mode.read": "The portal only reads",
  "sankhyaInt.req.auto": "Filled by Sankhya on create",
  "sankhyaInt.req.read.portal": "The portal has it",
  "sankhyaInt.req.read.fixed": "The portal has it (fixed value)",
  "sankhyaInt.req.read.generated": "Generated by Sankhya",
  "sankhyaInt.req.read.auto": "Filled by Sankhya",
  "sankhyaInt.req.read.missing": "The portal does not have it",
  "sankhyaInt.req": "6. What Sankhya requires to create records",
  "sankhyaInt.req.hint":
    "Reads from the Sankhya database the required columns (no default value) of every integration table. For the ones the portal creates (partner, product and the order/quotation, which is the note: header and items) it checks whether the portal sends them: from the record, as a fixed value (Integration and Processes → fixed master-data values) or generated by Sankhya. Sankhya still fills some through its dictionary; the test order (part 5) is the final proof.",
  "sankhyaInt.req.run": "Check in Sankhya",
  "sankhyaInt.req.status": "Does the portal send it?",
  "sankhyaInt.req.portal": "Yes, from the record",
  "sankhyaInt.req.fixed": "Yes, fixed value",
  "sankhyaInt.req.generated": "Generated by Sankhya",
  "sankhyaInt.req.missing": "Missing",
  "sankhyaInt.req.missingList":
    "Required columns the portal does not send yet: {columns}. Set a fixed value in Processes → fixed master-data values or say where they come from.",
  "sankhyaInt.req.ok": "The portal sends every required column.",
  "sankhyaInt.req.error": "Could not read the database catalog: {detail}",
  "sankhyaLoad.full.entity.stockLocations": "Stock locations",
  "sankhyaLoad.full.entity.stockBalances": "Stock balances by location",
  "sankhyaLoad.full.entity.orders":
    "Order history, old load (switched off on 21/11/2026)",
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
  "sankhyaLoad.all":
    "All Sankhya columns ({total}; {filled} with a value, {unmapped} with a value and no target in the portal)",
  "sankhyaLoad.allHint":
    "Everything the ERP returned for these records, including custom fields (AD_). Columns without a target come first: tell us which matter so we can map them.",
  "sankhyaLoad.allEmpty": "Empty in every record: {columns}",
  "sankhyaLoad.col.column": "Column",
  "sankhyaLoad.col.target": "Target in the portal",
  "sankhyaInt.erp.paymentFromTable": "From the Payment terms table (own tab).",
  "sankhyaInt.erp.topsFromProcess":
    "TOPs: quotation {quote} and order {order}, set in the rules of",
  "sankhyaInt.erp.volumeFixed": "Item unit: always UN.",
  "sankhyaInt.erp.fixed":
    "Fixed values: company {emp}, nature {nat}, profit center {cr}, project {proj}, buyer {vend}",
  "sankhyaInt.erp.fixedHint":
    "Wellmix answers (company 3 = WELLMIX - SC, nature 203005 = COMPRA INTERNACIONAL, profit center 101006 = IMPORTACAO, project 0). Change only if the rule changes.",
  "sankhyaInt.tab.payment": "Payment terms",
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
  "sankhyaLoad.full.entity.stageSaleHeaders":
    "Analysis: sales headers (VW_AD_PEDCLIENTE_CAB_WELL, raw copy)",
  "sankhyaLoad.full.entity.stageSaleLinks":
    "Analysis: which document each sale came from (TGFVAR, after the sales items)",
  "sankhyaLoad.full.entity.stageSaleItems":
    "Analysis: sales items pending or changed in 90 days (VW_AD_PEDCLIENTE_ITEM_WELL)",
  "sankhyaLoad.full.source.view": "Read from the portal view",
  "sankhyaLoad.full.source.table": "The view failed: read from the table",
  "sankhyaLoad.full.entity.customers": "Customers (VW_AD_CLIENTE_WELL)",
  "sankhyaLoad.full.entity.products": "Products and lines (VW_AD_PRODUTO_WELL)",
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
  "sankhyaLoad.import.entity.customers": "Customer",
  "sankhyaLoad.import.entity.productSuppliers": "Product × supplier",
  "sankhyaLoad.import.entity.sellers": "Seller",
  "sankhyaLoad.import.entity.paymentConditions": "Payment term",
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
  "sankhyaLoad.import": "Save the sample in the portal",
  "sankhyaLoad.import.hint":
    "Saves the latest import notes (1 to 5) in the portal, each as a regular order: the stage comes from the TOP (table below) and amounts stay in BRL. Their suppliers, the company (as customer), products, lines and financial entries come along. What already exists is reused (by Sankhya code, CNPJ/name, SKU or line name) and nothing is duplicated: running it again creates no repeats. Stock is not saved (the portal computes it).",
  "sankhyaLoad.import.run": "Save in the portal",
  "sankhyaLoad.import.confirm":
    "Save this Sankhya sample in the portal? The orders, records and entries created stay in the portal.",
  "sankhyaLoad.import.done":
    "Load done: {created} created, {linked} linked to existing records, {existing} were already in the portal, {skipped} skipped.",
  "sankhyaLoad.import.entity": "Entity",
  "sankhyaLoad.import.code": "Sankhya code",
  "sankhyaLoad.import.outcome": "Result",
  "sankhyaLoad.import.outcome.created": "created",
  "sankhyaLoad.import.outcome.linked": "linked",
  "sankhyaLoad.import.outcome.existing": "already existed",
  "sankhyaLoad.import.outcome.skipped": "skipped",
  "sankhyaLoad.import.outcome.protected": "protected (pending send to Sankhya)",
  "sankhyaLoad.import.outcome.failed": "skipped after error",
  "sankhyaLoad.full.failed":
    "{n} photos skipped after a Sankhya error (the next pass retries them)",
  "sankhyaLoad.import.entity.productGroups": "Product line",
  "sankhyaLoad.import.entity.products": "Product",
  "sankhyaLoad.import.entity.partners": "Supplier",
  "sankhyaLoad.import.entity.companies": "Company (customer)",
  "sankhyaLoad.import.entity.orders": "Order",
  "sankhyaLoad.import.entity.financial": "Financial",
  "sankhyaLoad.import.stages": "Sankhya TOP → order stage in the portal",
  "sankhyaLoad.import.stage": "Stage in the portal",
  "sankhyaLoad.import.closed": "order closed",
  "sankhyaInt.tab.load": "Sankhya load",
  "sankhyaLoad.title": "Load mapping and sample",
  "sankhyaLoad.hint":
    "Before bringing the Sankhya history into the portal: each ERP entity, the portal field that receives each column and the conversion rule. The sample reads 1 to 5 records of each (the latest import notes and, from them, partners, items, products, groups, stock and financial) and shows the value that would go into the portal and the matching record that already exists. Read only: nothing is saved.",
  "sankhyaLoad.size": "Records per entity",
  "sankhyaLoad.run": "Fetch sample",
  "sankhyaLoad.summary": "Sample: {list}",
  "sankhyaLoad.computed": "computed in the portal",
  "sankhyaLoad.mapping": "Field-by-field mapping",
  "sankhyaLoad.col.sankhya": "Sankhya ({table})",
  "sankhyaLoad.col.portal": "Portal ({table})",
  "sankhyaLoad.col.rule": "Rule",
  "sankhyaLoad.noField": "no portal field",
  "sankhyaLoad.inPortal": "In the portal",
  "sankhyaLoad.new": "new",
  "sankhyaLoad.missing":
    "Sankhya does not have these mapped columns: {columns}. The sample came with all the table's columns; see the list below to fix the names.",
  "sankhyaLoad.sql": "SQL sent to Sankhya",
  "sankhyaLoad.raw": "Sankhya records (JSON)",
  "sankhyaLoad.columns": "Columns the table has",
  "sankhyaLoad.entity.orders": "Orders",
  "sankhyaLoad.entity.partners": "Suppliers and customers",
  "sankhyaLoad.entity.orderItems": "Order items",
  "sankhyaLoad.entity.products": "Products",
  "sankhyaLoad.entity.productGroups": "Product lines",
  "sankhyaLoad.entity.stock": "Stock",
  "sankhyaLoad.entity.financial": "Financial",
  "sankhyaLoad.about.orders":
    'Notes of the import TOPs (description containing "IMP"), newest first. In the portal they become orders; the stage comes from the TOP.',
  "sankhyaLoad.about.partners":
    "Partners of the sample notes. Supplier and customer come from the FORNECEDOR and CLIENTE flags; the portal matches by CNPJ/CPF or name.",
  "sankhyaLoad.about.orderItems":
    "Items of the sample notes, with the product description.",
  "sankhyaLoad.about.products":
    "Products of the sample items. The portal matches by WX code (REFFORN = SKU). Measurements in meters become centimeters.",
  "sankhyaLoad.about.productGroups":
    "Groups of the sample products; product lines in the portal.",
  "sankhyaLoad.about.stock":
    "Balance per location of the sample products. The portal computes stock (receipts − outflows): the ERP balance would be the opening balance.",
  "sankhyaLoad.about.financial":
    "Payables and receivables of the sample notes (amounts in BRL).",
  "sankhyaInt.tab.general": "General",
  "sankhyaInt.tab.integration": "Sankhya integration",
  "sankhyaInt.tab.explore": "Sankhya: explore data",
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
  "sankhyaInt.erp.q2order": "Purchase order TOP (CODTIPOPER)",
  "sankhyaInt.erp.q2quote": "Quotation TOP (CODTIPOPER)",
  "sankhyaInt.erp.q3": "Default payment type (CODTIPVENDA)",
  "sankhyaInt.erp.q3supplier":
    "When the supplier has its own terms in Sankhya, use them",
  "sankhyaInt.erp.q4vend": "Buyer (CODVEND; 0 = no salesperson)",
  "sankhyaInt.erp.q4local": "Stock location (CODLOCAL)",
  "sankhyaInt.erp.volume": "Item unit",
  "sankhyaInt.erp.volume.product": "The product's unit in Sankhya",
  "sankhyaInt.erp.volume.fixed": "Fixed",
  "sankhyaInt.erp.codVol": "Fixed unit (CODVOL)",
  "sankhyaInt.erp.q5":
    "Link the portal's supplier and product to Sankhya (product by WX reference; supplier by CNPJ or name, with review)",
  "sankhyaInt.yes": "Yes",
  "sankhyaInt.no": "No",
  "sankhyaInt.erp.save": "Save codes",
  "sankhyaInt.erp.saved": "Codes saved.",
  "sankhyaInt.erp.missing":
    "Still missing: {fields}. The test order is only sent when everything is filled in.",
  "sankhyaInt.erp.ordersOff":
    'Sending to Sankhya (orders, notes and master data) is turned on and off in Sankhya integration → Processes, "Execution in Sankhya".',
  "sankhyaInt.erp.updated": "Saved at {at}",
  "sankhyaInt.q": "4. Example queries",
  "sankhyaInt.q.hint":
    "Pick an example and see what Sankhya returns. Read only. For any other table, use the Sankhya: explore data tab.",
  "sankhyaInt.q.ex.companies": "Companies",
  "sankhyaInt.q.ex.product": "Product by supplier reference",
  "sankhyaInt.q.ex.partner": "Partner (supplier) by name",
  "sankhyaInt.q.ex.tops": "Order and quotation TOPs",
  "sankhyaInt.q.ex.notes": "Latest notes of the configured TOPs",
  "sankhyaInt.q.term": "Search term",
  "sankhyaInt.q.run": "Query",
  "sankhyaInt.q.request": "What was asked of Sankhya",
  "sankhyaInt.q.json": "Result as JSON",
  "sankhyaInt.q.rows": "{n} rows",
  "sankhyaInt.order": "5. Test order or quotation",
  "sankhyaInt.order.hint":
    "Builds the note with the codes from part 3 and a partner and product that exist in Sankhya (find them in part 4). Preview first, then send. The note stays in the ERP: check it and cancel it right here.",
  "sankhyaInt.order.kind": "Type",
  "sankhyaInt.order.kind.order": "Purchase order (TOP {top})",
  "sankhyaInt.order.kind.quote": "Quotation (TOP {top})",
  "sankhyaInt.order.codParc": "Partner (CODPARC)",
  "sankhyaInt.order.codProd": "Product (CODPROD)",
  "sankhyaInt.order.quantity": "Quantity",
  "sankhyaInt.order.unitPrice": "Unit price",
  "sankhyaInt.order.preview": "Preview",
  "sankhyaInt.order.previewTitle":
    "Will be sent to Sankhya (CACSP.incluirNota)",
  "sankhyaInt.order.previewNote":
    "When sending, the portal checks the partner, product and TOP in Sankhya and reads TIPMOV and the product's unit from there.",
  "sankhyaInt.order.send": "Send to Sankhya",
  "sankhyaInt.order.ok": "Note created in Sankhya: NUNOTA {nunota}.",
  "sankhyaInt.order.header": "Saved header (CabecalhoNota)",
  "sankhyaInt.order.items": "Saved items (ItemNota)",
  "sankhyaInt.order.cancel": "Cancel this note in Sankhya",
  "sankhyaInt.order.cancelReason": "Wellmix portal integration test",
  "sankhyaInt.order.justification": "Justification",
  "sankhyaInt.order.cancelled": "Note {nunota} cancelled in Sankhya.",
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
  "sankhyaInt.req.table.TGFPAR": "合作方：供应商、客户、承运商",
  "sankhyaInt.req.table.TGFPRO": "产品",
  "sankhyaInt.req.table.TGFCAB": "订单和询价：单据抬头",
  "sankhyaInt.req.table.TGFITE": "订单和询价：单据明细",
  "sankhyaInt.req.table.TGFGRU": "产品分组（产品线）",
  "sankhyaInt.req.table.TGFTPV": "付款条件",
  "sankhyaInt.req.table.TGFLOC": "库位",
  "sankhyaInt.req.table.TGFEST": "库存（各库位结存）",
  "sankhyaInt.req.table.TGFFIN": "财务（账款）",
  "sankhyaInt.req.why.TGFGRU":
    "门户不新建分组：门户的产品线关联到 Sankhya 中已有的分组（分组代码）。新分组在 Sankhya 中创建并通过导入带入。",
  "sankhyaInt.req.why.TGFTPV":
    "决定 3：门户的付款条件表与 Sankhya 一致；新的付款条件在 Sankhya 中创建并通过导入带入。",
  "sankhyaInt.req.why.TGFLOC": "库位属于 Sankhya/WMS；门户只读取。",
  "sankhyaInt.req.why.TGFEST":
    "门户从不写入结存：Sankhya 的库存通过单据变化（流程规则中的 TOP 产生库存移动）。",
  "sankhyaInt.req.why.TGFFIN":
    "决定 16：财务仅供查询；账款由单据和 TOP 在 Sankhya 中生成。",
  "sankhyaInt.req.mode.create": "门户在 Sankhya 中新建",
  "sankhyaInt.req.mode.read": "门户只读取",
  "sankhyaInt.req.auto": "新建时由 Sankhya 填写",
  "sankhyaInt.req.read.portal": "门户有此数据",
  "sankhyaInt.req.read.fixed": "门户有此数据（固定值）",
  "sankhyaInt.req.read.generated": "由 Sankhya 生成",
  "sankhyaInt.req.read.auto": "由 Sankhya 填写",
  "sankhyaInt.req.read.missing": "门户没有此数据",
  "sankhyaInt.req": "6. 在 Sankhya 中新建记录的必填项",
  "sankhyaInt.req.hint":
    "从 Sankhya 数据库读取所有集成表的必填列（无默认值）。对于门户新建的表（合作方、产品以及订单/询价，即单据：抬头和明细），检查门户是否发送：来自记录、固定值（集成和流程 → 主数据固定值）或由 Sankhya 生成。Sankhya 还会通过其字典补全部分字段；测试订单（第 5 部分）是最终验证。",
  "sankhyaInt.req.run": "在 Sankhya 中检查",
  "sankhyaInt.req.status": "门户是否发送？",
  "sankhyaInt.req.portal": "是，来自记录",
  "sankhyaInt.req.fixed": "是，固定值",
  "sankhyaInt.req.generated": "由 Sankhya 生成",
  "sankhyaInt.req.missing": "缺少",
  "sankhyaInt.req.missingList":
    "门户尚未发送的必填列：{columns}。请在“流程 → 主数据固定值”中设置固定值，或说明其来源。",
  "sankhyaInt.req.ok": "门户会发送所有必填列。",
  "sankhyaInt.req.error": "无法读取数据库目录：{detail}",
  "sankhyaLoad.full.entity.stockLocations": "库位",
  "sankhyaLoad.full.entity.stockBalances": "各库位库存结存",
  "sankhyaLoad.full.entity.orders": "订单历史，旧加载（2026/11/21 已停用）",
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
  "sankhyaLoad.all":
    "Sankhya 的全部列（{total} 列；{filled} 列有值，{unmapped} 列有值但在门户中没有对应字段）",
  "sankhyaLoad.allHint":
    "ERP 为这些记录返回的全部内容，包括自定义字段（AD_）。没有对应字段的列排在前面：请告诉我们哪些重要，以便映射。",
  "sankhyaLoad.allEmpty": "所有记录中都为空：{columns}",
  "sankhyaLoad.col.column": "列",
  "sankhyaLoad.col.target": "门户中的字段",
  "sankhyaInt.erp.paymentFromTable": "来自“付款条件”表（单独标签）。",
  "sankhyaInt.erp.topsFromProcess":
    "TOP：询价 {quote}，订单 {order}，在以下规则中设置：",
  "sankhyaInt.erp.volumeFixed": "明细单位：始终为 UN。",
  "sankhyaInt.erp.fixed":
    "固定值：公司 {emp}，性质 {nat}，利润中心 {cr}，项目 {proj}，采购员 {vend}",
  "sankhyaInt.erp.fixedHint":
    "Wellmix 的答复（公司 3 = WELLMIX - SC，性质 203005 = COMPRA INTERNACIONAL，利润中心 101006 = IMPORTACAO，项目 0）。仅在规则变化时修改。",
  "sankhyaInt.tab.payment": "付款条件",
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
  "sankhyaLoad.full.entity.stageSaleHeaders":
    "分析：销售单抬头（VW_AD_PEDCLIENTE_CAB_WELL，原始副本）",
  "sankhyaLoad.full.entity.stageSaleLinks":
    "分析：每笔销售由哪个单据生成（TGFVAR，在销售明细之后）",
  "sankhyaLoad.full.entity.stageSaleItems":
    "分析：待处理或 90 天内变更的销售明细（VW_AD_PEDCLIENTE_ITEM_WELL）",
  "sankhyaLoad.full.source.view": "从门户视图读取",
  "sankhyaLoad.full.source.table": "视图失败：从数据表读取",
  "sankhyaLoad.full.entity.customers": "客户（VW_AD_CLIENTE_WELL）",
  "sankhyaLoad.full.entity.products": "产品和产品线（VW_AD_PRODUTO_WELL）",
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
  "sankhyaLoad.import.entity.customers": "客户",
  "sankhyaLoad.import.entity.productSuppliers": "产品 × 供应商",
  "sankhyaLoad.import.entity.sellers": "销售员",
  "sankhyaLoad.import.entity.paymentConditions": "付款条件",
  "sankhyaInt.erp.codNat": "性质（CODNAT）",
  "sankhyaInt.erp.codCenCus": "利润中心（CODCENCUS）",
  "sankhyaInt.erp.codProj": "项目（CODPROJ）",
  "sankhyaInt.erp.currency": "订单币种",
  "sankhyaInt.erp.codMoeda": "Sankhya 中的币种代码（CODMOEDA）",
  "sankhyaInt.erp.codMoedaHint": "汇率记录在每个订单上（例如 5.16）。",
  "sankhyaInt.erp.erpNumberField": "订单参考号",
  "sankhyaInt.erp.erpNumberFieldHint":
    "NUNOTA 是 Sankhya 的唯一编号；NUMNOTA 是订单/发票号。内部关联始终使用 NUNOTA。",
  "sankhyaLoad.import": "将样本保存到门户",
  "sankhyaLoad.import.hint":
    "将最新的进口单据（1 到 5 张）保存到门户，每张作为普通订单：阶段由 TOP 决定（见下表），金额保留为雷亚尔。同时导入其供应商、公司（作为客户）、产品、产品线和财务记录。已存在的记录会被复用（按 Sankhya 代码、CNPJ/名称、SKU 或产品线名称），不会重复：再次运行也不会产生重复。库存不保存（由门户计算）。",
  "sankhyaLoad.import.run": "保存到门户",
  "sankhyaLoad.import.confirm":
    "将此 Sankhya 样本保存到门户？创建的订单、档案和款项将保留在门户中。",
  "sankhyaLoad.import.done":
    "导入完成：新建 {created} 条，关联到已有档案 {linked} 条，门户中已存在 {existing} 条，跳过 {skipped} 条。",
  "sankhyaLoad.import.entity": "实体",
  "sankhyaLoad.import.code": "Sankhya 代码",
  "sankhyaLoad.import.outcome": "结果",
  "sankhyaLoad.import.outcome.created": "已新建",
  "sankhyaLoad.import.outcome.linked": "已关联",
  "sankhyaLoad.import.outcome.existing": "已存在",
  "sankhyaLoad.import.outcome.skipped": "已跳过",
  "sankhyaLoad.import.outcome.protected": "受保护（待发送至 Sankhya）",
  "sankhyaLoad.import.outcome.failed": "因错误跳过",
  "sankhyaLoad.full.failed": "{n} 张照片因 Sankhya 错误被跳过（下一轮会重试）",
  "sankhyaLoad.import.entity.productGroups": "产品线",
  "sankhyaLoad.import.entity.products": "产品",
  "sankhyaLoad.import.entity.partners": "供应商",
  "sankhyaLoad.import.entity.companies": "公司（客户）",
  "sankhyaLoad.import.entity.orders": "订单",
  "sankhyaLoad.import.entity.financial": "财务",
  "sankhyaLoad.import.stages": "Sankhya TOP → 门户订单阶段",
  "sankhyaLoad.import.stage": "门户中的阶段",
  "sankhyaLoad.import.closed": "订单已结束",
  "sankhyaInt.tab.load": "Sankhya 数据导入",
  "sankhyaLoad.title": "导入映射与样本",
  "sankhyaLoad.hint":
    "在把 Sankhya 历史数据导入门户之前：每个 ERP 实体、接收每一列的门户字段以及转换规则。样本读取每个实体 1 到 5 条记录（最新的进口单据，以及由此得到的合作方、明细、产品、分组、库存和财务），并显示将写入门户的值和门户中已存在的对应记录。只读：不保存任何内容。",
  "sankhyaLoad.size": "每个实体的记录数",
  "sankhyaLoad.run": "获取样本",
  "sankhyaLoad.summary": "样本：{list}",
  "sankhyaLoad.computed": "由门户计算",
  "sankhyaLoad.mapping": "逐字段映射",
  "sankhyaLoad.col.sankhya": "Sankhya（{table}）",
  "sankhyaLoad.col.portal": "门户（{table}）",
  "sankhyaLoad.col.rule": "规则",
  "sankhyaLoad.noField": "门户无对应字段",
  "sankhyaLoad.inPortal": "门户中",
  "sankhyaLoad.new": "新",
  "sankhyaLoad.missing":
    "Sankhya 中没有这些映射列：{columns}。样本已返回该表的所有列；请参考下面的列表修正名称。",
  "sankhyaLoad.sql": "发送到 Sankhya 的 SQL",
  "sankhyaLoad.raw": "Sankhya 记录（JSON）",
  "sankhyaLoad.columns": "该表包含的列",
  "sankhyaLoad.entity.orders": "订单",
  "sankhyaLoad.entity.partners": "供应商和客户",
  "sankhyaLoad.entity.orderItems": "订单明细",
  "sankhyaLoad.entity.products": "产品",
  "sankhyaLoad.entity.productGroups": "产品线",
  "sankhyaLoad.entity.stock": "库存",
  "sankhyaLoad.entity.financial": "财务",
  "sankhyaLoad.about.orders":
    "进口 TOP（描述含“IMP”）的单据，最新的在前。在门户中成为订单；阶段由 TOP 决定。",
  "sankhyaLoad.about.partners":
    "样本单据的合作方。供应商和客户由 FORNECEDOR 和 CLIENTE 标记决定；门户按 CNPJ/CPF 或名称匹配。",
  "sankhyaLoad.about.orderItems": "样本单据的明细，含产品描述。",
  "sankhyaLoad.about.products":
    "样本明细中的产品。门户按 WX 代码匹配（REFFORN = SKU）。以米为单位的尺寸转换为厘米。",
  "sankhyaLoad.about.productGroups": "样本产品的分组；在门户中为产品线。",
  "sankhyaLoad.about.stock":
    "样本产品按地点的余额。门户自行计算库存（入库 − 出库）：ERP 余额将作为期初余额。",
  "sankhyaLoad.about.financial": "样本单据的应付和应收款项（金额为雷亚尔）。",
  "sankhyaInt.tab.general": "常规",
  "sankhyaInt.tab.integration": "Sankhya 集成",
  "sankhyaInt.tab.explore": "Sankhya：浏览数据",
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
  "sankhyaInt.erp.q2order": "采购订单的 TOP（CODTIPOPER）",
  "sankhyaInt.erp.q2quote": "询价的 TOP（CODTIPOPER）",
  "sankhyaInt.erp.q3": "默认付款方式（CODTIPVENDA）",
  "sankhyaInt.erp.q3supplier": "供应商在 Sankhya 中有自己的账期时，使用其账期",
  "sankhyaInt.erp.q4vend": "采购员（CODVEND；0 = 无销售员）",
  "sankhyaInt.erp.q4local": "库存地点（CODLOCAL）",
  "sankhyaInt.erp.volume": "明细单位",
  "sankhyaInt.erp.volume.product": "使用 Sankhya 中产品的单位",
  "sankhyaInt.erp.volume.fixed": "固定",
  "sankhyaInt.erp.codVol": "固定单位（CODVOL）",
  "sankhyaInt.erp.q5":
    "将门户的供应商和产品与 Sankhya 关联（产品按 WX 参考号；供应商按 CNPJ 或名称，需人工确认）",
  "sankhyaInt.yes": "是",
  "sankhyaInt.no": "否",
  "sankhyaInt.erp.save": "保存代码",
  "sankhyaInt.erp.saved": "代码已保存。",
  "sankhyaInt.erp.missing": "仍缺少：{fields}。全部填写后才会发送测试订单。",
  "sankhyaInt.erp.ordersOff":
    "发送到 Sankhya（订单、单据和主数据）在“Sankhya 集成 → 流程”的“在 Sankhya 中执行”中开启或关闭。",
  "sankhyaInt.erp.updated": "保存于 {at}",
  "sankhyaInt.q": "4. 示例查询",
  "sankhyaInt.q.hint":
    "选择一个示例，查看 Sankhya 返回的内容。只读。其他表请使用“Sankhya：浏览数据”标签。",
  "sankhyaInt.q.ex.companies": "公司",
  "sankhyaInt.q.ex.product": "按供应商参考号查产品",
  "sankhyaInt.q.ex.partner": "按名称查合作方（供应商）",
  "sankhyaInt.q.ex.tops": "订单和询价的 TOP",
  "sankhyaInt.q.ex.notes": "已配置 TOP 的最新单据",
  "sankhyaInt.q.term": "搜索词",
  "sankhyaInt.q.run": "查询",
  "sankhyaInt.q.request": "向 Sankhya 发出的请求",
  "sankhyaInt.q.json": "JSON 结果",
  "sankhyaInt.q.rows": "{n} 行",
  "sankhyaInt.order": "5. 测试订单或询价",
  "sankhyaInt.order.hint":
    "使用第 3 部分的代码以及 Sankhya 中已存在的合作方和产品（可在第 4 部分查找）生成单据。先预览，再发送。单据会留在 ERP 中：可在此查看并取消。",
  "sankhyaInt.order.kind": "类型",
  "sankhyaInt.order.kind.order": "采购订单（TOP {top}）",
  "sankhyaInt.order.kind.quote": "询价（TOP {top}）",
  "sankhyaInt.order.codParc": "合作方（CODPARC）",
  "sankhyaInt.order.codProd": "产品（CODPROD）",
  "sankhyaInt.order.quantity": "数量",
  "sankhyaInt.order.unitPrice": "单价",
  "sankhyaInt.order.preview": "预览",
  "sankhyaInt.order.previewTitle": "将发送到 Sankhya（CACSP.incluirNota）",
  "sankhyaInt.order.previewNote":
    "发送时，门户会在 Sankhya 中核对合作方、产品和 TOP，并从中读取 TIPMOV 和产品单位。",
  "sankhyaInt.order.send": "发送到 Sankhya",
  "sankhyaInt.order.ok": "单据已在 Sankhya 中创建：NUNOTA {nunota}。",
  "sankhyaInt.order.header": "已保存的抬头（CabecalhoNota）",
  "sankhyaInt.order.items": "已保存的明细（ItemNota）",
  "sankhyaInt.order.cancel": "在 Sankhya 中取消此单据",
  "sankhyaInt.order.cancelReason": "Wellmix 门户集成测试",
  "sankhyaInt.order.justification": "理由",
  "sankhyaInt.order.cancelled": "单据 {nunota} 已在 Sankhya 中取消。",
  "sankhyaInt.error.sankhya_erp_incomplete":
    "缺少 ERP 代码：{detail}。请填写第 3 部分。",
  "sankhyaInt.error.sankhya_not_found": "在 Sankhya 中未找到：{detail}。",
  "sankhyaInt.error.sankhya_no_encryption_key":
    "服务器没有用于加密的密钥（SANKHYA_ENCRYPTION_KEY 或 SESSION_SECRET）。",
  "sankhyaInt.error.invalid_input": "数据无效：{detail}",
  "sankhyaInt.error.unexpected":
    "意外错误。请重试；如仍出现，请查看 Vercel 日志。",
};
