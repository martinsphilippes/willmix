# Sankhya (ERP)

Integração com o Sankhya Om pela **API Gateway oficial** (https://developer.sankhya.com.br). Código: `src/lib/integrations/sankhya-client.ts` (cliente), `src/lib/integrations/sankhya-dictionary.ts` (dicionário de dados), `src/app/app/actions/sankhya.ts` (escritas) e a tela **Configurações → Sankhya** (`/app/settings/sankhya`, só o administrador).

## Credenciais (3 + 1 opcional)

| Variável                | De onde vem                                                                             |
| ----------------------- | --------------------------------------------------------------------------------------- |
| `SANKHYA_CLIENT_ID`     | Área do Desenvolvedor da Sankhya (a aplicação criada lá)                                |
| `SANKHYA_CLIENT_SECRET` | Área do Desenvolvedor da Sankhya                                                        |
| `SANKHYA_X_TOKEN`       | No Sankhya Om da empresa: tela **Configurações Gateway** (token da integração)          |
| `SANKHYA_BASE_URL`      | Opcional. `https://api.sankhya.com.br` (padrão) ou `https://api.sandbox.sankhya.com.br` |

Dois jeitos de informar: na tela **Configurações → Integração Sankhya** (tem prioridade) ou nas variáveis acima na Vercel (Production e Preview, e publicar de novo). Na tela, cada campo vazio mantém o valor gravado; sem nada gravado, vale a variável. Os segredos gravados pela tela ficam cifrados (AES-256-GCM) na tabela `settings` (chave `sankhya.credentials`), com a chave derivada de `SANKHYA_ENCRYPTION_KEY` ou, na falta, de `SESSION_SECRET` / `APPWRITE_API_KEY`; trocar esse segredo invalida o que foi gravado (a tela avisa "não decifra" e pede para gravar de novo). A tela nunca mostra os valores, só os 4 últimos caracteres; a auditoria registra só quais campos mudaram. Em produção sem nenhum desses segredos, a tela não grava credenciais. O cliente só aceita os dois endereços oficiais (o segredo não vai para outro host). As permissões no ERP são as do usuário vinculado ao token do gateway: o que ele não pode ver ou gravar no Sankhya, a API também recusa.

## Teste por curl

```bash
export SANKHYA_CLIENT_ID=...
export SANKHYA_CLIENT_SECRET=...
export SANKHYA_X_TOKEN=...
bash scripts/sankhya-curl.sh
```

Para não deixar os segredos no histórico do terminal, leia-os sem eco. No zsh (padrão do macOS): `read -rs "SANKHYA_CLIENT_SECRET?Client Secret: "`; no bash: `read -rsp "Client Secret: " SANKHYA_CLIENT_SECRET`; depois `export` as três. O X-Token da tela "Configurações Gateway" do Sankhya Om é de produção: contra o sandbox ele devolve `invalid_client`.

Autentica, lê 5 empresas (loadRecords), produtos (REST), busca tabelas no dicionário (SQL) e mostra as colunas de TDDLIG e TDDINS (para confirmar os nomes usados em `sankhya-dictionary.ts`). Mostra a resposta de cada passo; credencial errada para no passo 1 com o texto do Sankhya (`invalid_client`).

## Autenticação

`POST {BASE}/authenticate`, `Content-Type: application/x-www-form-urlencoded`, cabeçalho `X-Token`, corpo `grant_type=client_credentials&client_id=…&client_secret=…`. Devolve `access_token` (Bearer) com `expires_in` (≈ 300 s). O portal guarda o token em memória por instância até 30 s antes de vencer; um 401 renova uma vez. O login antigo (`/login` com usuário, senha, appkey e token) é legado e não é usado.

## O que o cliente faz

| Necessidade                                   | Como (serviço do Sankhya)                                                                                                                                                           |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Consultar qualquer entidade, com ligações     | `loadRecords` → `CRUDServiceProvider.loadRecords` (entidade, campos ou `*`, ligações por `path`, critério com `?`, paginação `hasMoreResult`)                                       |
| Ver todas as tabelas, campos e relações       | `searchTables` / `describeTable` → SQL nas tabelas do dicionário: `TDDTAB` (tabelas), `TDDINS` (entidades), `TDDCAM` (campos), `TDDLIG` (ligações). Inclui as personalizadas `AD_*` |
| SQL livre somente leitura                     | `executeQuery` → `DbExplorerSP.executeQuery` (só `SELECT`/`WITH`; o portal recusa o resto). Exige o usuário do gateway com acesso ao Explorador de banco                            |
| Incluir/alterar registro de qualquer entidade | `datasetSave` → `DatasetSP.save` (sem `pk` inclui, com `pk` altera)                                                                                                                 |
| Pedido de venda/compra, orçamento, cotação    | `createNote` → `CACSP.incluirNota` (módulo `mgecom`). O tipo da nota vem da **TOP** (`CODTIPOPER`) e do `TIPMOV` do ERP                                                             |
| Editar itens do pedido/cotação                | `upsertNoteItems` → `CACSP.incluirAlterarItemNota` (com `SEQUENCIA` altera o item); cabeçalho por `DatasetSP.save` na entidade `CabecalhoNota` com `pk` `NUNOTA`                    |
| Cancelar                                      | `cancelNotes` → `CACSP.cancelarNota` (faturadas não cancelam)                                                                                                                       |
| Faturar (pedido → nota)                       | `invoiceNotes` → `SelecaoDocumentoSP.faturar` (TOP de destino)                                                                                                                      |
| Sincronizar só o que mudou                    | `tableChanges` → `GatewayServiceProviderSP.logAlteracoesTabelas`; ou `modifiedSince` no loadRecords (exige o log de alterações ligado no ERP)                                       |
| API REST v1                                   | `rest("GET", "/v1/produtos")`, `/v1/vendas/pedidos` (incluir, alterar, consultar, cancelar), estoque, preços, parceiros, financeiro                                                 |

Entidades comuns: `Produto` (TGFPRO), `Parceiro` (TGFPAR, clientes e fornecedores), `CabecalhoNota` (TGFCAB) e `ItemNota` (TGFITE) para pedidos e cotações, `Estoque` (TGFEST), `TipoOperacao` (TGFTOP), `TipoNegociacao` (TGFTPV), `Vendedor` (TGFVEN), `Empresa` (TSIEMP), `Financeiro` (TGFFIN).

## Tela Configurações → Integração Sankhya

> Desde 02/12/2026 a Integração Sankhya é um item próprio do menu, logo abaixo de Configurações, com o título e as abas dela (docs/SETTINGS.md). Os endereços abaixo não mudaram; onde este documento diz "Configurações → Sankhya", leia "Integração Sankhya".

### Limpeza da integração (dono, 03/12/2026; vale por cima do que está abaixo)

A integração está em produção, não em teste. O que saiu e o que ficou:

- **Abas**: Integração, Carga, Condições de pagamento e Processos. A aba **Explorar dados** saiu (dicionário, consulta de entidade, gravação avulsa de registro, nota e cancelamento); o **SQL somente leitura** foi para a Integração (bloco 4, `#sql`, `?sql=…`). A aba **Pedidos** (ensaio: pedidos por situação, lista e detalhe da projeção) saiu; o quadro **Carga dos pedidos** foi para a aba Carga, junto da rodada diária e da carga dos cadastros. Os endereços antigos (`?tab=explore`, `?tab=orders`) caem na Integração e na Carga.
- **Integração**: ficam 1. Credenciais, 2. Teste de autenticação, 3. Códigos do ERP (em uso nos envios de pedido: empresa, moeda, CODTIPVENDA padrão, NUNOTA/NUMNOTA) e 4. SQL. Saíram as consultas de exemplo, o pedido ou cotação de teste e "O que o Sankhya exige para incluir" (`sankhya-test-order.ts`, `sankhya-required.ts`, ações `sankhyaTestOrderAction`/`sankhyaCancelTestAction` e `actions/sankhya.ts`).
- **Carga**: saíram a amostra e o mapeamento campo a campo por entidade (o de-para segue no código, `sankhya-mapping.ts`). Saíram do código a carga antiga do histórico de pedidos (entidade `orders` da carga completa, desligada desde 21/11/2026: `importSankhyaSet`, `sankhya-sample.ts`, `sankhyaImportSampleAction`, a chave `sankhya.legacyOrders`) e a cópia das views de venda (`stageSaleHeaders`, `stageSaleItems`, `stageSaleLinks`: gravadas e nunca lidas; as linhas `saleHeaders`/`saleItems`/`saleLinks` de `sankhya_stage_rows` foram apagadas). A cópia das views de compra continua (alimenta a carga dos pedidos).
- **Rotas**: saíram `/api/jobs/sankhya-orders` (rodada só com os pedidos, sem agendamento) e `/api/jobs/sankhya-sync` (sem agendamento; a sincronização roda no `/api/jobs/reminders` e no "Sincronizar agora"). Ficam `/api/jobs/sankhya-daily` (cron da Vercel) e `/api/jobs/sankhya-load` (pg_cron de 30 s).
- **Cadastrar produto → Campos e listas do Sankhya** (`/app/product-registration/sankhya`, botão no cabeçalho): **continua**. O envio do Cadastrar produto lê o de-para dos campos (`sankhya.productFieldMap`, dicionário `sankhya.productDictionary`) e as tabelas das listas (`sankhya.productLookupSources`) gravados ali.

`/app/settings/sankhya` (aba padrão; só o administrador; código em `src/app/app/settings/sankhya/_integration.tsx`, ações em `src/app/app/actions/sankhya-integration.ts`, configuração em `src/lib/integrations/sankhya-settings.ts`):

1. **Credenciais**: ambiente, Client ID, Client Secret e X-Token (ver acima), com a origem de cada um (tela ou variável).
2. **Teste de autenticação**: token novo + leitura das empresas; mostra tempos, validade e tamanho do token (nunca o token).
3. **Códigos do ERP** (chave `sankhya.erp` em `settings`): na tela só o que ainda se escolhe — tipo de negociação (CODTIPVENDA, escolhido da aba Condições de pagamento), moeda e CODMOEDA, e qual número do Sankhya vira o número do pedido (NUNOTA ou NUMNOTA). Os valores fixos das respostas da Wellmix (empresa 3, natureza 203005, centro de resultado 101006, projeto 0, comprador 0) ficam num bloco recolhido. As TOPs não são mais digitadas aqui: salvar as regras em Processos grava `topQuote` (regra "aguardando sinal → incluir nota") e `topOrder` (regra "assinado pelos dois"), usadas pelo adaptador e pelo pedido de teste. O volume é sempre UN (`volumeMode` fixo, `codVol` UN). `paymentFromSupplier` e `autoLink` continuam gravados mas saíram da tela (não tinham efeito). `ordersEnabled` liga em Processos → "Execução no Sankhya".
4. **Consultas de exemplo**: empresas, produto pela referência do fornecedor (REFFORN), parceiro pelo nome, TOPs de pedido/cotação e últimas notas das TOPs gravadas; mostra o pedido feito ao Sankhya, a tabela e o JSON.
5. **Pedido ou cotação de teste**: pré-visualização (confere no ERP parceiro, produto e TOP, lê TIPMOV e o volume, e mostra o JSON do `CACSP.incluirNota`), envio, o que ficou gravado (CabecalhoNota e ItemNota) e o cancelamento. Tudo na auditoria (`sankhya.note.test`, `sankhya.note.cancel`).

## Tela Configurações → Carga do Sankhya (mapeamento e amostra)

`/app/settings/sankhya?tab=load` (só o administrador; mapeamento em `src/lib/integrations/sankhya-mapping.ts`, amostra em `sankhya-sample.ts`, tela em `src/app/app/settings/sankhya/_load.tsx`). Primeiro passo da carga do histórico: **só leitura, nada é gravado no portal**.

| Sankhya                | Portal                    | Casamento com o que já existe |
| ---------------------- | ------------------------- | ----------------------------- |
| CabecalhoNota (TGFCAB) | `orders`                  | `erpNumber` = NUNOTA          |
| Parceiro (TGFPAR)      | `parties`                 | CNPJ/CPF ou nome              |
| ItemNota (TGFITE)      | `order_items`             | —                             |
| Produto (TGFPRO)       | `products`                | `sku` = REFFORN (código WX)   |
| GrupoProduto (TGFGRU)  | `product_lines`           | nome                          |
| Estoque (TGFEST)       | saldo inicial (calculado) | —                             |
| Financeiro (TGFFIN)    | `payments`                | —                             |

**TOP → marco na carga** (fase 5d, docs/MILESTONES.md): a carga avança o pedido pelos marcos (`advanceMilestones`, `src/lib/integrations/sankhya-import.ts`): pela TOP, o marco (`topMilestone`); os itens dos marcos antes dele ficam feitos ("Marco concluído no Sankhya (carga do histórico)"), os do marco da TOP ficam abertos. Os marcos do pedido (`order_milestones`) são sincronizados em sombra, com a espera (`held`) do pedido, sem avisos, eventos nem efeitos (a criação dos itens na carga também vai em sombra). FINALIZADO encerra tudo, como antes. **Fase 5g:** a carga **não cria mais linhas em `stages`**. Os itens nascem com o passo e o marco (`stageId` nulo); ficam feitos os dos marcos antes do da TOP e os que nasciam nas situações antigas antes da situação da TOP; `orders.status` recebe a situação da TOP (`TOP_STAGES`) e a sincronização dos marcos só a leva para a frente (`legacyStatusOf`), porque os passos do embarque desses pedidos não existem no portal; `orders.milestoneKey` e `order_milestones` ficam gravados.

**TOP → etapa → marco** (fase 4d, 15/11/2026; docs/MILESTONES.md "Sankhya, regras e painéis"): até a fase 5d a carga gravava só a etapa da TOP (`TOP_STAGES`, `advanceStages`). A tabela "TOP → etapa" da tela ganhou a coluna **Marco**, o marco que a etapa dá (`topMilestone`, pela `milestoneOfStatus`): 33 e 1101 → 1. Pedido novo; 1102 → 5. Contrato; 1104 → 6. Sinal; 1105 → 8. Inspeção; 1103 e 1106 → 13. Embarque; 1107 e 1109 → 14. Desembaraço; 1201 → 15. Nota fiscal e transporte; 1401, 1402 e 1403 → 16. Entrega e recebimento.

**Eventos de marco nas regras** (Configurações → Processos; docs/PROCESSES.md): além dos eventos das etapas antigas, que continuam valendo, as regras podem usar `milestone:<marco>:start` e `:done` (o marco começa ou conclui). Assim a TOP do Sankhya (cotação → pre-order → pedido) ou a movimentação de estoque pode seguir os marcos. Uma vez por pedido, só no recálculo por evento; a carga do histórico e o pedido em espera não disparam.

A amostra (1 a 5 por entidade) é coerente: as últimas notas das TOPs de importação (descrição com "IMP") e, delas, os parceiros, itens e financeiro; dos itens, os produtos; dos produtos, os grupos e o estoque. Tudo por SQL somente leitura com listas de inteiros. Se uma coluna do mapeamento não existir no ERP, a tela refaz a consulta com `*`, mostra as colunas que faltam e as que a tabela tem. Para cada registro, a tela mostra o valor convertido (e o original quando muda) e se já existe um cadastro equivalente no portal.

### Todas as colunas e ligações (10/11/2026)

- **Todas as colunas**: a amostra pede `SELECT *` (poucos registros) e cada entidade tem o bloco "Todas as colunas do Sankhya": coluna, destino no portal e o valor de cada registro. As colunas com valor e **sem destino** aparecem primeiro (campos `AD_` no topo); as vazias em todos os registros ficam numa linha no fim. É dali que se escolhe o que ainda mapear.
- **Ligações** (`src/lib/integrations/sankhya-relations.ts`): valores de outras tabelas, buscados à parte com `SELECT *` e tolerantes (tabela ou coluna que não existe deixa só aquele valor vazio). No mapeamento, são os campos com `via`.
  - Parceiro: cidade "Cidade - UF" (TSICID + TSIUFS), país (TSIPAI), endereço (TSIEND + NUMEND + COMPLEMENTO + TSIBAI + CEP), contato (primeiro de TGFCTT; o e-mail e o telefone dele quando o parceiro não tem). Do próprio TGFPAR: razão social (`legalName`), inscrição estadual (`stateRegistration`) e tipo de pessoa F/J (`personType`).
  - Produto: fornecedor e preço da última nota de importação com o produto (TGFITE + TGFCAB; preço ÷ câmbio da nota, na moeda do pedido), caixas master e interna pelos volumes alternativos (TGFVOA, sem o volume C1, que é resto de um processo antigo de cadastro (dono, 15/11/2026): o maior volume é a master; com dois ou mais, o menor acima de 1 é a interna), CBM da caixa master = o `M3` do volume da master no TGFVOA (dono, 15/11/2026: no WBU2191 a CX de 240 tem 0,31 × 0,635 × 0,75 m = 0,1476375 m³, igual ao M3 do volume; o `M3` da TGFPRO é por peça e não é usado; com outra quantidade por caixa no portal, o CBM do Sankhya não entra), observações = COMPLDESC + marca. Só preenchem o que estiver vazio no portal.
  - **Grupos internos ficam inativos** (dono, 15/11/2026; `isInternalGroup` em `sankhya-mapping.ts`): produto de grupo com código de 9 dígitos começando com 900 ou 910 (material de consumo, construção/reforma, hardware, software, EPI, ferramentas, folha/encargos, serviços de terceiros, imóveis, equipamentos...) entra e continua sempre inativo, mesmo com ATIVO = S. Não é mercadoria: não aparece no catálogo, na busca nem na Nova solicitação, mas continua no banco para os itens dos pedidos do histórico. Os grupos de 8 dígitos 901... (limpeza, organização) e 920101001 (amostras) são mercadoria e não entram nessa regra. Os 1.623 que estavam ativos foram desativados em 15/11/2026; a lista está em `settings` (chave `cleanup.internalGroups.20261115`) para desfazer, se preciso.
  - **Caixa master na hora** (15/11/2026; `src/lib/integrations/sankhya-carton.ts`): na Nova solicitação, o produto vindo do Sankhya sem peças por caixa ou sem CBM no portal (cadastro e ficha mestre) é consultado no TGFVOA na hora, só leitura, com limite de 4 s; o que vier preenche a programação pela quantidade e não é gravado. Sem Sankhya configurado, com erro ou sem volume, a tela segue como antes. Os produtos carregados antes de 15/11/2026 recebem o CBM pela carga extra **Caixas dos produtos** (entidade `productCartons` da Carga completa, `src/lib/integrations/sankhya-cartons.ts`, aprovada pelo dono em 15/11/2026): lê só o TGFVOA por faixa de CODPROD e, nos produtos do portal, grava o CBM vazio (com a mesma quantidade por caixa), as peças por caixa vazias e troca a caixa interna que veio do C1 pela certa (ou vazio). Não mexe em nome, SKU, medidas nem preço. Cursor em `settings` (`sankhya.load.productCartons`); roda na fila do servidor como as outras.
  - Pedido: condição de pagamento (CODTIPVENDA → `paymentConditionId`, pela tabela Condições de pagamento), Incoterm (CIF_FOB: C → CIF, F → FOB; `incoterm`), câmbio (`fxRate`), transportadora (CODPARCTRANSP → parceiro do tipo transportadora, `carrierId`), previsão de entrega (DTPREVENT, nas observações).
  - Título: forma de pagamento (CODTIPTIT → TGFTIT) e o câmbio do pedido.
- Colunas novas (aditivas): `parties.legalName`, `parties.stateRegistration`, `parties.personType`, `orders.incoterm`, `orders.paymentConditionId`, `orders.fxRate`. Publicar o esquema antes de usar. A ficha do parceiro mostra razão social e inscrição estadual; o pedido mostra Incoterm, condição de pagamento e câmbio (só a Wellmix).

### Migração (10/11/2026)

Decisão da Wellmix: o que hoje está no portal (vendas e cadastros equivalentes aos do Sankhya) é teste; o Sankhya passa a ser a fonte de todo o histórico.

1. **Configurações → Limpar dados de teste**: apaga as vendas (como antes; agora também os eventos de processo).
2. **Mesma tela, "Apagar também os cadastros que vêm do Sankhya"** (`src/lib/services/catalog-reset.ts`, ação `resetCatalogDataAction`, palavra APAGAR): só com as vendas já apagadas. Apaga fornecedores, clientes e transportadoras, produtos (com fotos, variações, fornecedores do produto, classificação fiscal), linhas, condições de pagamento e locais de estoque. Mantém usuários, os outros tipos de parceiro, o cliente "Estoque Wellmix" e as configurações. O que fica e apontava para um cadastro apagado: coluna obrigatória → sai junto; opcional → perde a ligação. Usuários não são apagados nem desativados: o fornecedor ou cliente que tem usuário fica (a carga o liga ao Sankhya pelo CNPJ ou nome). Zera os cursores da carga (`sankhya.load.*`).
3. **Carga do Sankhya → Carga completa**, nesta ordem: condições de pagamento, fornecedores (TGFPAR), clientes (VW_AD_CLIENTE_WELL, desde 18/11/2026; docs/ECONOMIC_GROUPS.md), produtos, locais de estoque, saldos por local, histórico de pedidos. "Rodar até o fim" reenvia sozinho enquanto a página estiver aberta.

### Limpar os testes do portal (12/11/2026)

**Configurações → Limpar dados de teste → "Apagar só os testes do portal (mantém o Sankhya)"** (`src/lib/services/portal-test-reset.ts`, ação `resetPortalTestsAction`, palavra APAGAR). Para refazer os testes e, no roll-out, zerar o que foi criado na fase de testes. A tela mostra antes quantos registros de cada tabela saem.

- Sai: bookings (lotes, itens, convites), solicitações ao fornecedor, agrupamentos da seleção, carrinho e chat; produtos, pedidos e solicitações sem `sankhyaCode` (a solicitação de um pedido do Sankhya fica); o que depende deles (obrigatório sai, opcional perde a ligação); documentos e fotos desses registros, com o arquivo, e documentos soltos que ninguém usa; avisos, histórico e confirmações dos registros apagados. A numeração de bookings, convites, solicitações ao fornecedor e solicitações (`request_number`; decisão do dono de 19/11/2026) recomeça do 1.
- Fica: tudo com `sankhyaCode` (nunca apaga linha com código), saldos `sankhya_balance`, usuários, parceiros (os sem código têm usuário), acordos de comissão, configurações e a carga do Sankhya.
- Pode rodar de novo: se parar no limite de tempo, continua de onde parou.

**Memória (19/11/2026)**: a tela e as três limpezas liam tabelas inteiras (pedidos, solicitações, requisitos, documentos, histórico, avisos) e a Vercel matava a instância por falta de memória ("instance was killed because it ran out of available memory"). Agora (`src/lib/services/reset-query.ts`):

- A tela não calcula nenhuma prévia ao abrir: cada quadro tem "Ver o que vai ser apagado" (`?preview=portal|sales|catalog`), e a prévia também aparece depois da limpeza daquele quadro. O formulário com a palavra só aparece com a prévia aberta.
- Testes do portal: raízes por filtro no banco (sem `sankhyaCode`, nulo ou vazio; tabelas só do portal); a solicitação sem código fica se o pedido do Sankhya aponta para ela, ou ela para ele (consulta pelos ids); dependentes, documentos, histórico e confirmações pelos ids do que sai, em pedaços de 1.000, só nas colunas que as regras usam (id, a coluna de ligação e `sankhyaCode`). Documento solto pelo filtro "todas as ligações nulas". Avisos não guardam o id do registro, só o link: lê só a coluna `link`.
- Vendas: as tabelas de venda saem inteiras, então a prévia só conta (`count`) e a limpeza apaga em páginas de 500 ids, das mais antigas para as mais novas; linha criada depois do início da rodada fica. Requisitos, etapas e marcos em espera (`held`) também saem (antes a lista sem filtro os escondia e eles sobravam). O resto (documentos, fotos, fichas, medições) é lido só nas colunas das regras; histórico e confirmações pela entidade de venda (filtro no banco) e pelos ids de pedidos, solicitações e do que sai fora das tabelas de venda.
- Cadastros: com vendas no portal a limpeza não roda, e a prévia só conta os cadastros (sem ler o que aponta para eles); sem vendas, lê só as colunas de ligação. "Vendas no portal" passou a ser alguma linha nas tabelas de venda.

**Duplicados de 11/11/2026**: o `SupabaseStore.list` parava em 10 mil linhas sem avisar; a carga, que procura o cadastro já existente na lista inteira de parceiros e produtos, não achava os de depois e criava de novo (4.341 produtos, 565 parceiros e 94 linhas com o mesmo código). Corrigido: a lista lê a tabela inteira (o total vem na primeira página, as outras em paralelo) e o lote de notas do histórico ficou de 1 a 3 (de 3 a 8 desde 12/11/2026, depois de a nota ficar rápida no portal). Cada nota do histórico lê só os parceiros, produtos e linhas dos códigos que ela usa (mais os nascidos no portal, sem código, que a carga liga por CNPJ, nome ou referência; `importContext` com escopo), em vez das tabelas inteiras. Os duplicados foram unificados no banco (decisão do dono): ficou o cadastro mais antigo de cada código, as ligações (`productId`, `lineId` e as colunas de parceiro) passaram para ele e uma cópia do que saiu está em `backup_dedupe_20261111_*`.

**Carga no servidor (11/11/2026)**: "Rodar tudo no servidor" (ou "No servidor" numa entidade) liga uma fila (`src/lib/integrations/sankhya-load-queue.ts`, settings `sankhya.load.server`) que roda mesmo com o navegador fechado. Ordem da fila: condições, locais, parceiros, produtos, saldos, pedidos, fotos dos produtos (só as que faltam). A cada 30 segundos (desde 11/11/2026; antes, a cada minuto) o agendador do Supabase (pg_cron + pg_net) chama `GET /api/jobs/sankhya-load`, que roda uma rodada de ~30 s da primeira entidade, com a pessoa que ligou a fila (admin ativo). Terminada a entidade, passa para a próxima; fila vazia desliga sozinha. O progresso é gravado a cada lote (uma rodada cortada no limite de 60 s da Vercel não perde o que já gravou) e lotes de parceiros e produtos são de até 120 linhas. Uma rodada de cada vez (trava de 90 s; o agendador às vezes entrega duas chamadas no mesmo instante, então cada rodada grava uma marca própria, espera 1,5 s e relê: só segue a que encontrar a sua — antes disso, em 11/11/2026, duas rodadas juntas gravaram 10 notas e 4 linhas em dobro, já unificadas); cinco erros seguidos param a fila e mostram o erro. A rota aceita `CRON_SECRET` ou a chave `sankhya.load.cronToken` (gerada ao ligar a fila e guardada no banco; o agendador a lê de lá). O agendador chama enquanto a fila está ativa ou a rodada diária está em andamento, em qualquer fase (02/12/2026: antes só com a fila ativa, e a rodada diária parava depois da cópia, sem refazer o ensaio, sem carregar e sem avisar a falha; no mesmo dia entrou a fase `registry`, dos cadastros, seção "Rodada diária" abaixo). A rodada tem um estado só (`sankhya.ordersDaily`, o nome de quando só tinha os pedidos), então a condição é uma só:

```sql
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.schedule('wellmix-sankhya-load', '30 seconds', $$
  select net.http_get(
    url := 'https://portal-wellmix.vercel.app/api/jobs/sankhya-load',
    headers := jsonb_build_object('Authorization', 'Bearer ' ||
      (select value #>> '{}' from public.settings where key = 'sankhya.load.cronToken' limit 1)),
    timeout_milliseconds := 60000)
  where exists (select 1 from public.settings
    where key = 'sankhya.load.server' and (value->>'active')::boolean)
     or exists (select 1 from public.settings
    where key = 'sankhya.ordersDaily'
      and value->>'phase' in ('registry', 'copy', 'projection', 'load'));
$$);
```

A cada chamada, a rota roda uma rodada da fila e, em seguida, o passo da rodada diária (`tickSankhyaDaily`): com a fila rodando ele só confere o tempo; com a fila parada, passa para a fase seguinte. Fila ligada pela rodada diária ou pela passada das fotos fica marcada (`sankhya.load.server.auto`), e a auditoria dessas rodadas guarda só o resumo (criados, atualizados...), sem a lista de até 500 registros que a carga à mão guarda.

O que a carga guarda para não perder vínculos:

- `sankhyaCode` em parceiro (CODPARC), produto (CODPROD), linha (CODGRUPOPROD), pedido (NUNOTA), item do pedido (SEQUENCIA, novo), pagamento (NUFIN) e local (CODLOCAL).
- `sankhyaRefs` (JSON, novo) em parceiro, produto, pedido, item e pagamento: todas as colunas COD* e NU*, SEQUENCIA e as de endereço (NUMEND, COMPLEMENTO, CEP, TIPPESSOA, TIPMOV, CIF_FOB, STATUSNOTA) do registro de origem. Guarda as ligações que o portal não tem como campo (empresa, vendedor, natureza, centro de resultado, cidade, bairro, logradouro, local do item...). Na carga completa de parceiros e produtos a consulta pede todas as colunas para isso.
- Marca: `products.brand` (MARCA), no cadastro do produto.

**Locais de estoque** (CODLOCAL): tabela `stock_locations` (TGFLOC). Saldos: TGFEST da empresa da Integração (CODEMP), somados por produto e local (os lotes/CONTROLE juntos). A carga grava a diferença entre o saldo do Sankhya e o do portal naquele local como movimentação `sankhya_balance` com `locationId`; rodar de novo só grava o que mudou. A tela Estoque mostra, abaixo de "No Brasil", a quantidade por local; Movimentações tem a coluna Local. As regras de Processos ganharam "Local de estoque": as entradas e saídas da regra vão para aquele local. Pedidos do histórico não contam no estoque (o estoque vem dos saldos).

**Fotos dos produtos** (14/11/2026, orientação do técnico da Sankhya; `src/lib/integrations/sankhya-images.ts`): entidade "Fotos dos produtos" da Carga completa, a última da fila do servidor.

- Leitura: `DbExplorerSP.executeQuery` com `SELECT CODPROD, NUVERSAOIMG, IMAGEM FROM TGFPRO WHERE CODPROD = n`, **uma foto por chamada** (a resposta passa de 1 MB), sempre pelo servidor. A imagem vem em hexadecimal (com ou sem `0x`); o formato sai dos primeiros bytes (JPEG, PNG, GIF, WebP, BMP). Nula ou que não é imagem = sem foto.
- Colunas e onde ficam no cadastro (`product_photos`, legenda "Sankhya: …"): `IMAGEM` → comercial, principal quando o produto não tem outra; `AD_IMAGEM05` (arte 800x800) → comercial; `AD_IMAGEM02` (origem China) → fornecedor; `AD_IMAGEM03` (arte) → outra; `AD_IMAGEM04` (balança) → balança. Coluna AD_ que o ERP não tem é avisada na tela ("colunas que faltam") e pulada.
- Passada por faixa de CODPROD: a lista traz `CODPROD`, `NUVERSAOIMG` e, por coluna, `CASE WHEN col IS NULL THEN 0 ELSE 1 END` (sem a imagem; vale no SQL Server e no Oracle). Só baixa a coluna com imagem cujo `NUVERSAOIMG` mudou ou que o portal ainda não tem; a coluna que ficou vazia sai do cadastro. Estado em `products.sankhyaImages` (`version`, foto de cada coluna). Três downloads em paralelo; cursor gravado a cada grupo.
- Arquivo original guardado inteiro (até 3000x3000) e miniatura JPEG de lado maior 640 px (`documents.thumbKey`). As listas e vitrines pedem `/api/files/<id>?thumb=1` (sem miniatura, vem o original); a galeria aberta e o link mostram o original. Foto trocada: a linha antiga de `product_photos` sai; o documento e o arquivo ficam (podem estar copiados numa ficha ou pedido).
- Link: `/produto/{CODPROD}.jpg` (IMAGEM), `/produto/{CODPROD}-mini.jpg` (miniatura), `-arte800`, `-china`, `-arte`, `-balanca` (e `-mini` no fim de cada um). Exige sessão; leva a `/api/files`, que confere o acesso.
- Atualização: o job diário (`/api/jobs/reminders`, 11:00 UTC, 08:00 em Brasília) recomeça a passada quando a anterior terminou há mais de 20 h e põe na fila do servidor, com a pessoa que ligou a fila da última vez (admin ativo; sem ela, o administrador ativo mais antigo). **Passada que parou no meio (02/12/2026):** a de 21/11/2026 parou no CODPROD 21755, com a fila desligada, e as fotos ficaram 11 dias sem atualizar, porque o job só recomeçava a passada terminada. Agora a passada que não terminou e não anda há mais de 6 h recomeça do início (`STALLED_AFTER_MS`; só baixa o que mudou, então o que já foi conferido custa uma consulta). Com a rodada diária dos cadastros e dos pedidos ainda em andamento, as fotos esperam o dia seguinte (entrariam na fila antes da cópia dos pedidos).
- Carga inicial: ~11,2 mil produtos ativos com foto. Na fila do servidor (rodadas de ~30 s a cada 30 s), algumas horas.
- Erro do gateway numa foto (HTTP 5xx ou conexão caída; em 14/11/2026 uma foto logo depois do CODPROD 53 dava HTTP 500 toda vez e parava a fila): uma nova tentativa depois de 1 s; falhou de novo, a foto é pulada ("pulado por erro"), o produto guarda a versão anterior (a próxima passada tenta de novo) e a tela lista "CODPROD COLUNA: erro" (as 100 mais recentes, também nos logs `[sankhya-images]`). Erro de permissão ou de SQL continua parando a rodada. O erro da fila na tela traz o status e o texto do Sankhya, não só o código.
- Permissão: o usuário da integração precisa de acesso ao `DbExplorerSP`; erro de permissão aparece na tela (erro da fila) com o texto do Sankhya, e aí é avisar o técnico.

**Histórico de pedidos**: TGFCAB das TOPs de importação por faixa de NUNOTA, em lotes de 3 a 10 notas (cada uma vira solicitação, pedido, itens, etapas e títulos, como na amostra). Já carregada = pulada.

**Histórico em espera até o go-live** (decisão do dono, 13/11/2026): os 16.268 pedidos da carga do histórico tinham 489 mil pendências abertas e 16 mil etapas ativas. Os lembretes geraram 52 mil avisos em dois dias (sino, e-mail e WhatsApp em mock), e as telas que leem pendências (Pendências, Pedidos, Solicitações ao fornecedor) chegaram a 47 s, com estouro de memória e de tempo no banco.

- **Marca:** pedidos, etapas e pendências desses pedidos ganharam `held` (coluna opcional em `orders`, `stages` e `requirements`). A situação real não muda.
- **Etapas e pendências:** a linha marcada fica fora das listas gerais, que filtram só por situação ou chave (Pendências, lembretes, SLA, torre, contagens). A leitura de um pedido (`orderId`), de uma etapa (`stageId`), por `id` e quem filtra `held` de propósito veem tudo, então a tela do pedido e as ações nele funcionam como antes. A regra fica em `hidesHeld` (`src/lib/db/store.ts`), nos três stores; no Supabase vira `held=not.is.true`, com índices parciais (`*_live_by_status`, `requirements_live_by_key`).
- **Pedidos:** a marca não esconde o pedido. As telas de pedidos continuam mostrando todos, e só as pendências por pedido (produção, embarque, desembaraço, certificação, artes, pagamento a confirmar e a pagar) leem `held: null` (`src/lib/services/tasks.ts`, `artwork.ts`). Contas a pagar continua mostrando as parcelas.
- **Resumos:** não trazem pendência de etapa em espera (`order_summaries.tasks` desses pedidos foi esvaziado).
- **Avisos:** os gerados por esses pedidos foram apagados.
- **Carga:** marca sozinha os pedidos novos do histórico até o go-live.
- **Situação real, sem avisos** (decisão do dono, 14/11/2026, fase 1 do plano dos marcos; docs/MAPA_PROCESSO.md): o pedido em espera é trabalhado como os outros. Aparece nos passos em que tem atividade no Overview dos blocos (marcado "Histórico") e na linha do tempo do pedido, com as tarefas de cada persona. Não gera avisos (sino, e-mail, WhatsApp): `notify` ignora o aviso cujo link é de pedido em espera (`isHeldOrderLink`, `src/lib/services/notifications.ts`). As pendências da atividade em aberto (itens das etapas em andamento ou bloqueadas) aparecem à parte na tela Pendências, por página de 50 pedidos e com a mesma regra de quem faz (`heldTasksFor`, `src/lib/services/tasks.ts`); ficam fora da lista geral, das bolinhas do menu, dos lembretes e do SLA, para a tela não voltar a pesar como em 13/11.

- **Situação em 02/12/2026** (docs/REMINDERS.md, seção 4): os 513 pedidos abertos vieram do Sankhya e estão sem a marca (`orders.held` nulo desde a carga de 23/11/2026), mas 19.494 itens deles ainda a têm (`requirements.held`). A marca no item não tira o pedido do lembrete de prazo. Se os pedidos vindos do Sankhya devem gerar lembrete é decisão em aberto do dono.

**Go-live** (Configurações → Go-live, `/app/settings/go-live`, só admin): mostra quantos pedidos, etapas e pendências estão em espera. Antes, traga a situação real do Sankhya; depois, marque a confirmação e clique em "Fazer o go-live". A liberação desliga a marca nas cargas seguintes e tira `held` em partes, 100 pedidos por gravação e até 1.500 por rodada, com barra de andamento (`src/lib/services/go-live.ts`). Em 13/11/2026 uma gravação única das 613 mil linhas encheu o disco do banco. Fechou a tela: para onde estava e continua na volta. No fim, reconstrua os resumos (Configurações → Resumos dos pedidos) ou espere a reconstrução da noite. Estado em `settings` (`sankhya_history_hold`); auditoria `sankhya.go_live.start` e `sankhya.go_live`.

**Incluir no Sankhya a partir do portal**: parceiro leva razão social, tipo de pessoa, inscrição estadual e os códigos de endereço (de `sankhyaRefs`; nascido no portal, o CODCID é procurado pela cidade "Nome - UF" em TSICID/TSIUFS); produto leva a marca; a nota leva a condição de pagamento do pedido (senão a da Integração), o Incoterm (CIF_FOB) e o câmbio (VLRMOEDA). Integração → **6. O que o Sankhya exige para incluir** (`sankhya-required.ts`) lê do catálogo do banco do ERP (SQL Server ou Oracle) as colunas NOT NULL sem padrão de TGFPAR, TGFPRO, TGFCAB e TGFITE e mostra, para cada uma, se o portal envia (cadastro, valor fixo, gerada pelo Sankhya) ou se falta. Faltando, o valor fixo vai em Processos → valores fixos dos cadastros. Resultado no ERP da Wellmix (SQL Server, 10/11/2026): faltavam só DTALTER/DTCAD (datas de controle), DHTIPOPER (versão da TOP), CODEMPNEGOC e NUMNOTA no cabeçalho e CODEMP no item. As datas e a versão da TOP o Sankhya preenche ao incluir (status "Preenchida pelo Sankhya"); CODEMPNEGOC (= empresa), NUMNOTA (0, o Sankhya numera) e o CODEMP do item passaram a ir explícitos. A conferência cobre também as tabelas que o portal só lê, com o motivo: grupos (TGFGRU) e condições (TGFTPV) nascem no Sankhya e vêm pela carga; locais (TGFLOC) são do Sankhya/WMS; o saldo (TGFEST) muda pelas notas e TOPs, nunca gravado direto; o financeiro (TGFFIN) é só consulta (decisão 16). Pedido e cotação são a nota (TGFCAB + TGFITE).

### Gravar a amostra no portal

Botão **Gravar no portal** na mesma aba (`src/lib/integrations/sankhya-import.ts`, ação `sankhyaImportSampleAction`, auditoria `sankhya.import`). Decisões da Wellmix (10/11/2026): os pedidos do Sankhya entram como **pedidos normais**, a **TOP define a etapa** e os **valores ficam em R$**.

- Cada nota (das N últimas, 1 a 5) vira uma solicitação (`ORDERED`) + pedido (`erpNumber` = NUNOTA, `erpSyncStatus` = synced, `fobTotal` = VLRNOTA em BRL) + itens (TGFITE) + os itens do portal com passo e marco (fase 5g: sem etapas). Os itens antes da situação e do marco da TOP ficam feitos (nota "Marco concluído no Sankhya (carga do histórico)"), o pedido fica na situação da TOP; FINALIZADO encerra o pedido.
- TOP → etapa (`TOP_STAGES` em `sankhya-mapping.ts`): 33 e 1101 pedido → Pedido criado; 1104 ATV FIN/PRODUÇÃO → Pagamento ao fornecedor; 1102 MARKETING → Embalagem; 1105 INSPECTION → Inspeção; 1103 CHECK ETD/ETA e 1106 CHECK-IN → Embarque; 1107 EMBARCADO e 1109 VALIDAÇÃO DI → Desembaraço; 1201 NOTA IMPORTAÇÃO → Transporte; 1401 RECEBIMENTO WMS → Entregue; 1402 FECHAMENTO → Encerramento; 1403 FINALIZADO → encerrado. Cotações, pré-pedidos, amostras e notas avulsas não viram pedido.
- Fornecedor = parceiro da nota; cliente = a empresa da nota (TSIEMP, código `EMP-<CODEMP>`). Produtos sem grupo vão para a linha "Importados do Sankhya". Financeiro (TGFFIN) vira pagamento ao fornecedor/recebimento em BRL, pendente ou confirmado pela baixa.
- **Vínculo**: coluna opcional `sankhyaCode` em `parties`, `product_lines`, `products` e `payments` (índice `by_sankhya`). Rodar de novo não duplica: reaproveita pelo código; sem código, por CNPJ/nome, SKU = REFFORN ou nome da linha (e grava o código). Estoque não é gravado (o portal calcula).
- **Produção**: antes do primeiro uso, publicar o esquema (Actions → "Publicar esquema Appwrite") para criar as colunas `sankhyaCode`.

## Tela Configurações → Sankhya: explorar dados

`/app/settings/sankhya?tab=explore`. Teste de conexão, busca no dicionário (tabela → entidades, campos e ligações, com link para a tabela ligada), consulta de entidade com ligações e paginação, SQL somente leitura, e as escritas: registro (DatasetSP.save), pedido/orçamento/cotação (CACSP) e cancelamento. Leituras rodam no servidor por GET; escritas são Server Actions do admin, com zod e registro na auditoria (`sankhya.*`). Erros mostram o código e o texto do Sankhya.

## Validado contra o ERP da Wellmix (10/11/2026, produção)

- Autenticação em `https://api.sankhya.com.br` (o X-Token do Sankhya Om é de produção; no sandbox dá `invalid_client`). Token de ~2300 caracteres, `expires_in` 300.
- `loadRecords`: `entities.total`, `hasMoreResult`, `metadata.fields.field[].name` e células `f0`, `f1`… no formato `{"$": "valor"}` (37 empresas; 1 = WELLMIX - MTZ, 2 = WELLMIX - SP, 3 = WELLMIX - SC).
- REST `GET /v1/produtos`: `{"produtos": [...]}` com `codigoProduto`, `nome`, `referencia` (EAN), `referenciaFornecedor`, `volume`, `ncm`, `pesoBruto` etc. Atenção: a chave da data vem como `"dataAlteracao:"` (com dois-pontos no nome).
- `DbExplorerSP.executeQuery`: `fieldsMetadata[].name` + `rows` (matriz).
- Dicionário: TDDLIG tem `NUINSTORIG`, `NUINSTDEST`, `TIPLIGACAO`, `EXPRESSAO`, `NOMELIGACAO`…; TDDINS tem `NUINSTANCIA`, `NOMETAB`, `NOMEINSTANCIA`, `DESCRINSTANCIA`, `NUINSTANCIAPAI`… (os nomes usados em `sankhya-dictionary.ts` conferem).
- Tabelas personalizadas de importação existentes: `AD_NFIMPORTACAO` (Notas Importação Wellmix), `AD_NFIMPORTACAOFILHA` (Notas Filha), `DEV_VW_NOTANACIO` (Notas Nacionalização).

`bash scripts/sankhya-curl.sh codigos` lista os códigos para o pedido (TOPs de compra, tipos de negociação, vendedores/compradores, locais) e as colunas de `AD_NFIMPORTACAO`.

## Sincronização portal → Sankhya (fase 3)

Decisões 8 e 14: o que nasce ou muda no portal vai para o Sankhya, e os dois ficam iguais (`src/lib/integrations/sankhya-sync.ts`, `src/lib/integrations/sankhya.ts`).

- **Fornecedor e cliente** (`parties` supplier/customer) → Parceiro (TGFPAR) por `DatasetSP.save`: NOMEPARC, RAZAOSOCIAL (ao incluir), TIPPESSOA (CPF = F), CGC_CPF, EMAIL, TELEFONE, ATIVO, FORNECEDOR ou CLIENTE = S, mais os **campos fixos** do parceiro.
- **Produto** → Produto (TGFPRO): DESCRPROD, REFFORN (SKU), REFERENCIA (EAN), NCM, CODVOL (UN), CODGRUPOPROD (grupo da linha, obrigatório ao incluir), pesos, medidas em metros, ATIVO, mais os campos fixos do produto.
- Antes de incluir, procura no Sankhya (CNPJ/CPF ou nome; REFFORN): se já existe, só **vincula** (`sankhyaCode`) e manda os dados do portal. Depois de incluir, lê o código gerado do mesmo jeito.
- **Pedido**: depois das duas assinaturas, `getSankhyaAdapter().createOrder` usa a nota já ligada (cotação/pre-order das regras de processo) ou inclui o pedido com a TOP de pedido; sem a execução ligada, segue manual como antes. A regra "assinado → faturar para 1101" pula a nota que já está na TOP. O pedido de importação (tela de criação do pedido da Consulta, `orders.importTerms`, e as entregas dele) não passa por este adaptador nem pela regra "incluir nota": o documento dele é o da tela (docs/INQUIRY_ORDER.md, seção 13.3). **Itens** do pedido ligado: quantidade e preço alterados e itens novos vão para a nota (`CACSP.incluirAlterarItemNota`); item que saiu do pedido é avisado (remover no Sankhya). Vale em qualquer etapa, também no pedido de importação (1101) e nas entregas dele, com o preço na moeda de origem; do pedido (1101) em diante só o produto do item não é trocado nem acrescentado (dono, 02/12/2026; docs/INQUIRY_ORDER.md, 13.6). O `incluirAlterarItemNota` vai com o NUNOTA direto no objeto `nota` e um item por chamada, como na documentação do Sankhya. Cancelamento: regra de processo.
- **Pendente** = criado depois de `syncSince` (gravado na primeira vez que a execução é ligada) e sem código, ou alterado depois de `sankhyaSyncedAt`. A carga grava `sankhyaSyncedAt`: o que veio do Sankhya não volta duplicado.
- **Quando roda**: logo depois das telas de cadastro de parceiro e de produto gravarem; no job diário (`/api/jobs/reminders`) e no botão "Sincronizar agora" (Configurações → Processos), que mostra as pendências. Só com a execução no Sankhya ligada. Cada envio fica em `process_events` (`sync:party|product|order:create|update`).
- **Campos fixos** (Configurações → Processos): JSON com colunas que o Sankhya exige ao incluir e o portal não tem (ex.: `{"USOPROD": "R"}`). A recusa do Sankhya aparece em "Últimos eventos" com o texto dele.
- **Cadastrar produto** (docs/PRODUCT_REGISTRATION.md, "SKU e campos fiscais na inclusão", dono, 27/11/2026): a inclusão pela tela Cadastrar produto não procura pelo REFFORN, lê o CODPROD da resposta do `DatasetSP.save`, grava o REFFORN = "WX" + CODPROD (o SKU da Wellmix) quando o Sankhya não preenche e leva os campos fiscais que dependem do NCM pelo valor da maioria dos produtos com o mesmo NCM (`src/lib/ncm-fiscal.ts`).

## Decisões da Wellmix (10/11/2026)

| #   | Tema                     | Decisão                                                                                                                                                            | Onde está                                                |
| --- | ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------- |
| 1   | Empresa                  | Pedido de compra sempre na empresa 3 (WELLMIX - SC)                                                                                                                | Integração → códigos (`codEmp` = 3)                      |
| 2   | TOP × status             | Hoje a TOP marca a etapa; vai ser descontinuada (uma TOP só para o pedido). O portal ganha uma tela de processos: status → movimentação de estoque                 | Processos (docs/PROCESSES.md); carga usa `TOP_STAGES`    |
| 3   | CODTIPVENDA              | É a tabela de condições de pagamento (compra e venda); o portal tem uma igual, vista e editada em Configurações                                                    | Aba Condições de pagamento (`payment_conditions`)        |
| 4   | CODLOCAL                 | O portal não usa: quem cuida é o WMS                                                                                                                               | Não é enviado nem mostrado                               |
| 5   | CODVOL                   | Sempre UN                                                                                                                                                          | Integração → códigos (volume fixo UN)                    |
| 6   | Cadastros                | Fornecedores, produtos e clientes inteiros vão para o portal                                                                                                       | Carga do Sankhya → Carga completa                        |
| 7   | Códigos do produto       | REFFORN = código interno (SKU), CODPROD = código único (vínculo), REFERENCIA = EAN                                                                                 | `products.sku`, `sankhyaCode`, `ean`                     |
| 8   | Novos cadastros          | Produto, fornecedor, cliente e pedido novos no portal são criados no Sankhya pela integração                                                                       | Fase 3: sincronização (abaixo) e regras de processo      |
| 9   | Moeda                    | Pedido em USD (502 de 518) com o câmbio no pedido (ex.: 5,16); moeda de origem do fornecedor (RMB) registrada à parte                                              | Carga: USD = VLRNOTA ÷ VLRMOEDA; códigos: moeda/CODMOEDA |
| 10  | Incoterm                 | Campo próprio no pedido: FOB (380), EXW (137), nenhum CIF                                                                                                          | A mapear (nome da coluna)                                |
| 11  | Natureza                 | 203005 (COMPRA INTERNACIONAL), centro de resultado 101006 (IMPORTACAO), projeto 0                                                                                  | Integração → códigos                                     |
| 12  | Momento de envio         | Cotação (1002) → pre-order (1100) → pedido (1101), feitos pelo planejamento: cada passo é um gatilho de status que escreve a TOP no Sankhya (sem mexer no estoque) | Configurações → Processos (docs/PROCESSES.md)            |
| 13  | Número de referência     | Configurável: NUNOTA ou NUMNOTA                                                                                                                                    | Integração → códigos (`erpNumberField`)                  |
| 14  | Alteração/cancelamento   | Sempre refletem no Sankhya: os dois sistemas ficam sincronizados                                                                                                   | Fase 3: sincronização (abaixo) e regras de processo      |
| 15  | Faturamento              | Evento de status no portal que escreve a TOP no Sankhya                                                                                                            | Configurações → Processos (docs/PROCESSES.md)            |
| 16  | Frete, financeiro, notas | Só consulta (o que o portal não tem como entrada)                                                                                                                  | Explorar dados / leitura                                 |
| 17  | Pedido de teste          | Depois que todos os dados estiverem no portal                                                                                                                      | Integração → parte 5                                     |

Depois de testadas as cargas, a Wellmix trunca as mesmas tabelas no portal e importa de novo, para ficar igual ao Sankhya.

### Carga completa dos cadastros

Aba Carga do Sankhya → **Carga completa** (`src/lib/integrations/sankhya-full-load.ts`, ação `sankhyaFullLoadAction`): condições de pagamento (TGFTPV, uma linha por CODTIPVENDA), fornecedores e clientes (TGFPAR com FORNECEDOR ou CLIENTE = S; quem é os dois vira dois cadastros com o mesmo `sankhyaCode`) e produtos (TGFPRO, com os grupos de cada lote virando linhas). Lê por faixas de código (`CODIGO > a AND CODIGO <= b`, vale no Oracle e no SQL Server), com a faixa ajustada para ~100–400 linhas por lote; cada clique trabalha ~40 s e guarda o cursor em `settings` (`sankhya.load.<entidade>`). O Sankhya é a fonte desses cadastros: os que já têm vínculo são atualizados (a especificação do produto só é preenchida se estiver vazia). "Recomeçar" volta o cursor ao início sem apagar nada. Desde 02/12/2026 a carga roda sozinha toda noite (seção "Rodada diária", abaixo, com a regra de quem manda em cada campo); os botões da tela continuam.

### Views do Sankhya (20/11/2026)

O TI da Wellmix montou views prontas para o portal (dicionário `DICIONARIO-VIEWS-5.csv`). A carga completa passa a ler delas; as tabelas ficam como reserva.

| Entidade da carga                               | View                                                     | Se a view falhar          |
| ----------------------------------------------- | -------------------------------------------------------- | ------------------------- |
| Fornecedores (`partners`)                       | `sankhya.VW_AD_FORNECEDOR_WELL`, só `E_FORNECEDOR = 'S'` | TGFPAR com FORNECEDOR = S |
| Vendedores / RCAs (`sellers`, nova)             | `sankhya.VW_AD_VENDEDOR_WELL`                            | TGFVEN                    |
| Clientes (`customers`)                          | `sankhya.VW_AD_CLIENTE_WELL` (desde 18/11/2026)          | —                         |
| Produtos (`products`)                           | `sankhya.VW_AD_PRODUTO_WELL`                             | TGFPRO                    |
| Produto × fornecedor (`productSuppliers`, nova) | `sankhya.VW_AD_PRODUTO_FORNECEDOR_WELL`                  | —                         |

Regras (`src/lib/integrations/sankhya-views.ts`; decisões do dono de 20/11/2026):

- **Os nomes das tabelas continuam valendo.** A linha da view de produto vira uma linha com os nomes da TGFPRO (`COD_PRODUTO` → `CODPROD`, `COD_GRUPO` → `CODGRUPOPROD`, `COD_FORNECEDOR_PRINCIPAL` → `CODPARCFORN`, `COD_PAIS_ORIGEM` → `CODPAIS`, `COD_PORTO_PREFERENCIAL` → `AD_IDPORTO`...). Assim o país de origem (pelo `CODPARCFORN`), a escrita no Sankhya e o histórico de notas, que lê as tabelas, não mudam. Os códigos da view se somam aos já gravados em `sankhyaRefs`, sem apagar nenhum.
- **O que a view não tem não se apaga.** A view de produto não tem `CARACTERISTICAS` (especificação) nem `ESTMIN` (estoque mínimo). Os valores do portal ficam como estão e o TI vai acrescentar as duas colunas; quando vierem com esses nomes, voltam a valer.
- **Fornecedor principal.** No produto sem fornecedor no portal, vale o fornecedor principal do cadastro do produto (`CODPARCFORN`) antes do fornecedor da última nota de importação. O que foi escolhido no portal não muda.
- **Fornecedores.** Endereço, cidade e país vêm prontos da view. O contato continua pela TGFCTT. A linha inteira da view fica em `parties.sankhyaSupplier`, com tipo de fornecedor, incoterm, plus charge e despesa de origem. O tipo do cadastro no portal não muda pelo `TIPO_FORNECEDOR`.
- **Vários fornecedores por produto.** A view produto × fornecedor grava em `product_suppliers`, a mesma tabela dos vínculos do portal, com `source = "sankhya"` e um vínculo por par. Os portos do par ficam em `sankhyaPorts` (porto, país, preferencial, origem, processos em 360 dias, última compra, último preço e moeda, validado). Também ficam `sankhyaPreferential`, `sankhyaValidated` e `sankhyaLastPurchaseAt`. O último preço do Sankhya só entra no vínculo sem preço, e a cotação vale mais. Par que sai da view fica, com `sankhyaListed = false`. O principal continua em `products.supplierId`. Esses vínculos aparecem em "Fornecedores deste produto", com "País - Porto". A Estratégia de compra e a cotação de compra já usam `product_suppliers` e passam a considerar esses fornecedores. O filtro "País - Porto" de famílias e produtos na Nova solicitação usou esses portos (21/11/2026; docs/ORDER_TERMS.md seção 11.23) e foi desfeito no mesmo dia a pedido do dono: a Nova solicitação voltou a filtrar só pelo país.
- **Vendedores.** A carga `sellers` (e o botão da lista de RCAs no cadastro do cliente) troca a cópia da lista (`settings.sankhyaSellers`), agora com tipo, tipo Wellmix, e-mail, telefone, gerente, equipe, região e estados. Ela também liga o vendedor ao login da equipe pelo e-mail: só o login da Wellmix sem código de vendedor, um único vendedor ativo com o mesmo e-mail e o código ainda sem dono. Nunca troca o que o administrador gravou, e cada ligação vai para a auditoria (`team.seller_code`). A lista continua servindo para escolher o RCA do cliente sem RCA (docs/CUSTOMER_RCA.md, seção 7).
- A tela da carga mostra de onde cada carga leu ("Lido da view do portal" ou "A view falhou: lido da tabela") e as colunas do dicionário que a view não trouxe. Fotos (`TGFPRO.IMAGEM`), caixas (`TGFVOA`) e transportadoras (`TGFPAR`) continuam nas tabelas.

### Fornecedor trocado de tipo no portal (26/11/2026)

A carga procurava o fornecedor pelo código **e** pelo tipo "Fornecedor". O cadastro trocado no portal para Trading, Supplier ou Factory não era achado, e a carga criava outro Fornecedor com o mesmo código. Foi o que aconteceu com a NINGBO HOME-IN (62387): virou Trading em 17/11/2026, e a carga de 20/11/2026 criou um Fornecedor novo, que recebeu os pedidos, produtos, containers e o login. Os books e as solicitações ao fornecedor continuaram no Trading.

- **Mescla (dono, 26/11/2026).** Ficou um cadastro só, com o tipo **Supplier** (`supplier_partner`; no mesmo dia, Supplier e Trading viraram um tipo só, Supplier/Trading, chave `trading`: docs/PARTNER_TYPES.md). Foi mantido o de 20/11, que tinha 187 pedidos, 947 produtos, 833 vínculos produto × fornecedor, 76 containers e o login. Os 3 books e as 4 solicitações ao fornecedor do Trading passaram para ele, e os códigos do Sankhya (`sankhyaRefs`) dos dois foram somados. O cadastro do Trading foi apagado. Os dois cadastros como estavam ficaram na auditoria (`party.merge`). A YIWU SEAWAY (54134) tinha o mesmo par Trading + Fornecedor. Foi mesclada do mesmo jeito, a pedido do dono. Ficou o cadastro de 20/11, com 244 pedidos, 1120 produtos, 105 containers e o login. O Trading dela não tinha ligações.
- **Regra nova** (`src/lib/sankhya-supplier.ts`): o fornecedor do Sankhya é achado pelo código entre o Fornecedor, a Trading, o Supplier e a Factory (os tipos da cotação de compra). Com dois cadastros no mesmo código, vale o Fornecedor. A carga atualiza o cadastro achado sem mudar o tipo. Vale para a carga de fornecedores (view e TGFPAR), o fornecedor principal do produto, produto × fornecedor e a carga dos pedidos e containers (`sankhya-orders-load.ts`).
- **Telas de produto** (lista, ficha e exportação): o fornecedor de um desses tipos aparece com o nome e fica no seletor. Antes, a ficha mostrava "Sem fornecedor", e salvar o produto apagava o fornecedor dele.
- A escrita no Sankhya (`sankhya-sync.ts`) continua só para o Fornecedor e o cliente. O Supplier não é enviado.

### Rodada diária: os cadastros e os pedidos atualizam sozinhos (02/12/2026)

Até 02/12/2026 nenhum cadastro do Sankhya atualizava sozinho. Só a carga dos pedidos tinha rodada diária, e os cadastros dependiam do administrador recomeçar cada carga na tela (as últimas eram de 11 a 20/11/2026). Fornecedor ou fábrica criados no Sankhya depois da carga não existiam no portal, e o "Criar pedido" da Consulta exige o CODPARC do fornecedor.

**Todo dia, às 02:10 UTC (23:10 em Brasília)**, o cron da Vercel chama `/api/jobs/sankhya-daily`, que começa a rodada (`src/lib/services/sankhya-daily.ts`, estado em `settings`, chave `sankhya.ordersDaily`). É uma rodada só, num estado só:

| Fase         | O que faz                                                                                                                                  |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `registry`   | Recomeça (`resetFullLoad`) e carrega de novo os cadastros, pela fila da carga no servidor, na ordem de `SERVER_LOAD_ORDER` (tabela abaixo) |
| `copy`       | Copia as quatro views de compra dos pedidos (docs/SANKHYA_INTEGRACAO.md, seção 9.6)                                                        |
| `projection` | O banco refaz o ensaio                                                                                                                     |
| `load`       | A carga dos pedidos no portal                                                                                                              |

Os cadastros vêm antes dos pedidos porque o pedido aponta para o fornecedor e o produto do portal. O horário é depois do expediente no Brasil (o que foi cadastrado no Sankhya durante o dia entra na mesma noite) e deixa a rodada inteira terminar antes da manhã: os cadastros levam umas 2 horas e os pedidos começam em seguida.

Quando algo falha:

- **Um cadastro que não termina** (cinco erros seguidos no Sankhya, por exemplo uma view que não responde) **fica de fora da rodada**: o erro fica guardado (`registry.failed`), os administradores recebem o aviso no portal e a tela mostra o cadastro e o erro. Os outros cadastros e os pedidos seguem, com o que o portal já tinha daquele cadastro. A rodada do dia seguinte tenta de novo.
- **Fila parada à mão** durante os cadastros ("Parar no servidor"): a rodada inteira para e avisa. Quem parou quis parar.
- Os cadastros têm 4 horas; passou, o que falta fica para o dia seguinte e os pedidos seguem. A rodada inteira tem 10 horas.
- Nos pedidos nada mudou: a fase que falha para a rodada, e os pedidos ficam como estavam.
- Não começa por cima de outra rodada, da fila ligada por uma pessoa nem da carga dos pedidos rodando pela tela (`running` ou `busy`). Nesse dia não há rodada; a tela mostra a data da última.

Na tela (Configurações → Sankhya → Carga do Sankhya, quadro **Rodada diária automática**, acima da Carga completa): a fase, o início e o fim, a última rodada com todos os cadastros atualizados (`lastRegistryAt`), os cadastros que ficaram de fora com o erro, a última carga completa dos pedidos, a situação da passada das fotos e o botão **Rodar agora** (o administrador começa a mesma rodada sem esperar o cron; ação `sankhyaDailyStartAction`). O andamento de cada cadastro continua na tabela da Carga completa (situação, contagens e "Atualizado em"). Só no Supabase (no modo memória a rodada não começa).

#### O que atualiza sozinho e quando

| O quê (entidade da carga)                         | Origem no Sankhya                          | Quando                                                 | Leva (carga de 11 a 20/11/2026) |
| ------------------------------------------------- | ------------------------------------------ | ------------------------------------------------------ | ------------------------------- |
| Condições de pagamento (`paymentConditions`)      | TGFTPV                                     | Rodada diária, 23:10 (Brasília)                        | menos de 1 min                  |
| Locais de estoque (`stockLocations`)              | TGFLOC                                     | Rodada diária                                          | menos de 1 min                  |
| Fornecedores (`partners`)                         | `VW_AD_FORNECEDOR_WELL` (TGFPAR se falhar) | Rodada diária                                          | ~12 min (5,7 mil)               |
| Vendedores / RCAs (`sellers`)                     | `VW_AD_VENDEDOR_WELL` (TGFVEN se falhar)   | Rodada diária                                          | segundos                        |
| Clientes (`customers`)                            | `VW_AD_CLIENTE_WELL`                       | Rodada diária                                          | ~36 min (26,7 mil)              |
| Produtos e linhas (`products`)                    | `VW_AD_PRODUTO_WELL` (TGFPRO se falhar)    | Rodada diária                                          | ~21 min (19 mil)                |
| Produto × fornecedor (`productSuppliers`)         | `VW_AD_PRODUTO_FORNECEDOR_WELL`            | Rodada diária                                          | ~4 min                          |
| Saldos de estoque por local (`stockBalances`)     | TGFEST                                     | Rodada diária                                          | ~36 min                         |
| Caixas dos produtos (`productCartons`)            | TGFVOA                                     | Rodada diária                                          | ~7 min                          |
| Pedidos de compra (cópia, ensaio e carga)         | views de compra, TGFVAR e TGFCAB           | Rodada diária, logo depois dos cadastros               | docs/SANKHYA_INTEGRACAO.md, 9.6 |
| Fotos dos produtos (`productImages`)              | TGFPRO.IMAGEM e AD_IMAGEM*                 | Todo dia, 08:00 (Brasília), pelo `/api/jobs/reminders` | ~25 min quando nada mudou       |
| Base de vendas por cliente                        | `VW_AD_PEDCLIENTE_ITEM_WELL` + TGFVOA      | Todo dia, 01:40 (Brasília), `/api/jobs/customer-sales` | docs/TRADE_COMERCIAL.md         |
| Boletos do cliente                                | TGFFIN                                     | Todo dia, 08:00 (Brasília), e o botão do financeiro    | docs/CUSTOMER_PAYMENT.md        |
| Listas do Cadastrar produto (grupo, linha, marca) | as tabelas de `sankhya-lookups.ts`         | Ao abrir a tela, com cópia de 12 horas                 | docs/PRODUCT_REGISTRATION.md    |
| Transportadoras                                   | TGFPAR                                     | Ao abrir a tela, com cópia de 30 minutos               |                                 |

**Não atualiza sozinho:** as famílias (`product_families`: carrega quando a tabela está vazia ou pelo "Atualizar do Sankhya" do administrador).

#### Quem manda em cada campo (conferido no código em 02/12/2026)

A rodada diária usa a mesma carga completa de sempre, sem mudar nenhuma regra dela. O que muda é a frequência: o que a carga sobrescreve passa a ser sobrescrito toda noite. A regra, campo a campo (`src/lib/integrations/sankhya-import.ts`):

| Cadastro              | O Sankhya manda (a carga sobrescreve sempre)                                                                                                                                                 | Só quando o Sankhya tem valor (não apaga o do portal)                             | Só preenche o que está vazio no portal                                                                                                                   | A carga nunca mexe                                                                                            |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Fornecedor            | Nome, CNPJ/CPF, e-mail e telefone (**vazios no Sankhya e no contato da TGFCTT, ficam vazios no portal**), ativo, a linha da view (`sankhyaSupplier`)                                         | Contato, razão social, inscrição estadual, tipo de pessoa, cidade, país, endereço | —                                                                                                                                                        | O tipo (Fornecedor, Trading, Supplier, Factory), as famílias, os logins, as observações e o resto do cadastro |
| Cliente               | O mesmo do fornecedor, mais o RCA (`rcaCode`; "0" = sem vendedor), o grupo econômico, a matriz e a linha da view (`sankhyaCustomer`)                                                         | O mesmo do fornecedor                                                             | —                                                                                                                                                        | Os RCAs escolhidos no portal para o cliente sem RCA (`rcaPortal`), os contatos do pedido, os logins e o resto |
| Produto               | Nome, SKU (REFFORN), EAN, NCM, peso bruto e líquido, altura, largura e comprimento da peça, marca, ativo (grupo interno = sempre inativo), a linha (pelo grupo) e os códigos (`sankhyaRefs`) | Estoque mínimo (só se a coluna `ESTMIN` vier; a view não tem)                     | Fornecedor principal, preço e moeda da última compra, peças por caixa master e inner, CBM (com a mesma quantidade por caixa), observações, especificação | Fotos, aprovação, medidas e pesos das caixas, atributos, certificações e o resto da ficha                     |
| Linha (grupo)         | Nome e ativo                                                                                                                                                                                 | —                                                                                 | —                                                                                                                                                        | Requisitos, manual, certificações exigidas, família                                                           |
| Produto × fornecedor  | Portos, preferencial, validado, última compra e "está na view" (`sankhya*`)                                                                                                                  | —                                                                                 | Preço e moeda do vínculo (a cotação vale mais)                                                                                                           | SKU do fornecedor, mínimo e prazo; par que sai da view fica, marcado                                          |
| Condição de pagamento | Nome e ativa                                                                                                                                                                                 | —                                                                                 | —                                                                                                                                                        | Observações                                                                                                   |
| Local de estoque      | Nome e ativo                                                                                                                                                                                 | —                                                                                 | —                                                                                                                                                        | Observações                                                                                                   |
| Saldo de estoque      | O saldo de cada produto e local: a carga grava a diferença como movimentação `sankhya_balance`                                                                                               | —                                                                                 | —                                                                                                                                                        | As movimentações do portal (entram na conta do saldo atual)                                                   |
| Caixas (TGFVOA)       | A caixa interna que veio do volume C1 (troca pela certa, ou vazio)                                                                                                                           | —                                                                                 | CBM da master (com a mesma quantidade por caixa) e peças por caixa                                                                                       | Nome, SKU, medidas e preço                                                                                    |
| Vendedores            | A lista inteira de RCAs (`settings.sankhyaSellers`)                                                                                                                                          | —                                                                                 | O código de vendedor do login da equipe, pelo e-mail (só login sem código)                                                                               | O código que o administrador gravou                                                                           |

O que isso quer dizer na prática:

- **Campo que o Sankhya manda, editado no portal:** a edição fica até chegar ao Sankhya (regra de 02/12/2026, abaixo, "Cadastro com envio pendente fica protegido"). O portal envia logo depois de gravar o cadastro (sincronização da fase 3, acima), com a execução no Sankhya ligada (ligada em produção desde 27/11/2026). Enviado, o Sankhya e o portal ficam iguais e a carga volta a atualizar o cadastro.
- **Razão social, inscrição estadual, cidade, país e endereço** do parceiro que já existe no Sankhya não são enviados pelo portal: editados no portal, voltam ao valor do Sankhya na rodada seguinte (quando o Sankhya tem valor).
- **E-mail e telefone** do parceiro: se o Sankhya não tem (nem no cadastro nem no contato), a carga apaga o do portal. Com a execução ligada o portal envia os dois ao gravar, então normalmente o Sankhya tem.
- **Produto inativo no portal e ativo no Sankhya** volta a ficar ativo, e o contrário. O produto novo aguardando aprovação não tem código do Sankhya e não é tocado, a não ser que o SKU dele já exista no Sankhya (aí a carga o vincula e traz os campos, inclusive o ativo).
- O login, o tipo e as famílias do parceiro, as fotos, os preços negociados e o fornecedor escolhido no produto nunca são tocados.

#### Cadastro com envio pendente fica protegido da carga (dono, 02/12/2026)

Na primeira versão da rodada diária, a carga desfazia toda noite a edição feita no portal que não tinha chegado ao Sankhya (envio recusado) e marcava o cadastro como sincronizado, de modo que a pendência sumia. O dono decidiu: **o cadastro com envio pendente ao Sankhya fica protegido da carga, em vez de ter a edição desfeita.**

- **O que é envio pendente** (`src/lib/sankhya-pending.ts`, as mesmas regras da lista de "Sincronizar agora"): fornecedor, cliente ou produto com código do Sankhya, alterado no portal depois do último envio (`updatedAt` depois de `sankhyaSyncedAt` e de `syncSince`). Só o que o portal envia: Trading, Supplier, Factory, a empresa do grupo e o produto aguardando aprovação não contam.
- **O que a carga faz com ele:** nada. O cadastro inteiro fica como está no portal, a linha da carga sai como **protegido (envio ao Sankhya pendente)**, com a contagem na tabela da Carga completa e no resumo da auditoria, e o cadastro continua pendente (a carga não o marca como enviado).
- **Quando volta a atualizar:** quando o envio passa. A sincronização grava `sankhyaSyncedAt`, o Sankhya já tem o que o portal tinha, e a rodada seguinte atualiza o cadastro normalmente. O envio é tentado ao gravar a tela, todo dia às 08:00 (`/api/jobs/reminders`) e no "Sincronizar agora" (Configurações → Processos), que lista as pendências; a recusa do Sankhya aparece em "Últimos eventos".
- **Enquanto o Sankhya recusar o envio, o cadastro fica fora da carga.** É o preço da proteção: o que mudar no Sankhya nesse cadastro não entra no portal até alguém resolver a recusa (corrigir o dado no portal ou o cadastro no Sankhya). A contagem de protegidos na tabela da carga mostra quantos são.
- **Cadastro nascido no portal e ainda não enviado** (sem código, criado depois de `syncSince`), que a carga acha no Sankhya pelo CNPJ, nome ou SKU: a carga só grava o código. Os dados do portal ficam e vão ao Sankhya como alteração, como a sincronização já fazia ao vincular.
- **Só com a execução no Sankhya ligada.** Com ela desligada nada vai ser enviado, então o Sankhya segue mandando e a carga sobrescreve, como antes.
- **Fotos e caixas não criam pendência.** Toda gravação no cadastro conta como alteração (`updatedAt`), também as que vêm do próprio Sankhya fora da carga dos cadastros: a foto nova e a caixa preenchida faziam o produto voltar ao Sankhya como "alterado no portal" e, com a proteção, o deixariam fora da carga até o envio passar. Agora essas duas cargas mantêm o cadastro como estava (`keepSynced`): em dia continua em dia, pendente continua pendente.
- Os outros pontos da lista acima não mudam: razão social, inscrição estadual, cidade, país e endereço do parceiro continuam voltando ao valor do Sankhya, a não ser que o cadastro esteja com envio pendente.

Testes: `tests/unit/sankhya-load-protect.test.ts`.

## Pendências (decisões com a Wellmix)

1. Nomes das colunas do Incoterm e da moeda de origem do fornecedor no TGFCAB (provavelmente campos AD_).
2. Fase 2 feita (docs/PROCESSES.md): ligar a execução no Sankhya depois de conferir a simulação.
3. Fase 3 feita (seção abaixo): conferir os campos que o Sankhya exige ao incluir parceiro e produto (campos fixos) no primeiro uso.
4. Automatizações candidatas: importar/atualizar produtos, parceiros, estoque e preços do Sankhya (com `logAlteracoesTabelas`); criar no ERP o pedido de compra/venda quando o pedido nasce no portal; enviar a tabela de frete (AD_FREINT, hoje CSV) por `DatasetSP.save`; ler títulos financeiros (a receber/pagar, boletos) e NF-e emitidas para conciliar com o portal.
5. Rodada diária dos cadastros: **decidido em 02/12/2026**, o cadastro com envio pendente ao Sankhya fica protegido da carga (seção "Cadastro com envio pendente fica protegido da carga"). Melhoria possível, sem decisão pendente: gravar só o cadastro que mudou (hoje a carga regrava os ~50 mil cadastros toda noite).

## Cadastros de teste para apagar no fim do teste do Sankhya

Anotados para apagar no portal **e** no Sankhya quando o teste de inclusão terminar:

- **Produto da solicitação ao fornecedor nº 1** (`supplier_requests.id` `4138bcd8-e113-417a-bdb4-4e51c1c6e1bf`, item "WD STRIBY VERT", código da fábrica/REFFORN `MY-059A`, booking nº 1). O produto é criado na tela `/app/supplier-requests/4138bcd8-e113-417a-bdb4-4e51c1c6e1bf?view=item` (11/11/2026). Para achar o id e o CODPROD: `select "productId" from supplier_requests where id = '4138bcd8-e113-417a-bdb4-4e51c1c6e1bf'` e `select id, name, sku, "sankhyaCode" from products where id = <productId>`. Apagar também: a ligação dos itens (`booking_items.productId`), `product_suppliers`, a ficha mestre (`purchase_sheets.orderId` = id do produto), a foto copiada e, na solicitação, `productId`/`productAction`/`productLinkedAt`; no Sankhya, o TGFPRO com esse CODPROD (ou REFFORN `MY-059A`).
