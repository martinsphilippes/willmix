# Cadastrar produto

## A regra que vale hoje

Em caso de conflito, vale a decisão mais nova; entre os itens abaixo, a de cima.

- **O Layout se troca na ficha do produto** (dono, 02/01/2027): em Produtos, aba Cadastro, o quadro "Layout da embalagem" busca entre os layouts cadastrados, e o "Salvar ficha" grava no Sankhya e no cadastro do portal. Detalhe na seção "Layout da embalagem na ficha do produto".
- **O layout nasce no portal, mesmo sem o Sankhya** (dono, 02/01/2027): em Layouts de embalagem, o layout é gravado no portal (`packaging_layouts`) e depois enviado ao Sankhya. Recusado, desligado ou fora do ar, ele fica na tabela com "Não sincronizado com o Sankhya", o motivo e o botão "Enviar ao Sankhya"; o portal tenta de novo de hora em hora. O Cadastrar produto só oferece o layout depois que ele tem o código do Sankhya. Grupo e Cód. da Linha continuam nascendo só no Sankhya.
- **A embalagem é obrigatória para enviar ao Sankhya** (dono, 30/12/2026): Situação da embalagem, Tipo da embalagem e Layout da embalagem (`required: "sankhya"`).
- **Layouts de embalagem, numa tabela só** (dono, 02/01/2027: "não faz mais sentido a hierarquia de manual de identidade"): em Cadastros → Layouts de embalagem (`/app/registry/layout`), só para o Marketing da Wellmix. O arquivo do layout é o Manual de identidade visual; a situação é um toggle e o lápis troca o nome ou o arquivo, com histórico. Detalhe na seção de mesmo nome.
- **O Layout da embalagem só se escolhe** (dono, 30/12/2026): no Cadastrar produto, o campo busca e usa um layout já cadastrado. "Criar novo layout" existe só em Layouts de embalagem.
- **O filho tem descrição, B2C e modelo próprios** (dono, 30/12/2026): no quadro "Variações: produtos filhos", a descrição do filho é aberta para editar (sem mexer, segue a do pai com a variação no fim; "Usar a descrição automática" desfaz), a Descrição B2C também (em branco, vai a do pai) e a caixa Variação de modelo leva o Sortimento Modelo do filho ao Sankhya (`AD_SORT_MODELO`, S ou N; o campo do pai saiu do formulário quando há filhos). Ficam em `registration.values` à parte dos campos do pai (`CHILD_FIELDS`, `childSentValues`, `src/lib/product-registration.ts`).
- **Características na ficha do produto** (dono, 18/12/2026): na ficha do produto (`/app/products/<id>`, aba Cadastro), o quadro Características do Cadastrar produto abaixo de Fornecedores e negociação, lido do Sankhya na hora pelo CODPROD (TGFPRO e as sub-abas de composição, cor e Pantone; `readProductFeatures`, `src/lib/services/product-features.ts`) e gravado lá pelo "Salvar ficha", só o que mudou e antes de gravar a ficha (falhou, nada grava; `featureChanges`, `src/lib/product-features.ts`), com o digitado guardado por login até o Sankhya gravar e mostrado de volta na tela do erro (`form_drafts` `features:<produto>`); sem o Sankhya, sem código ou sem resposta, só o aviso, sem formulário. Material, Cor e Pantone (dono, 22/12/2026) e a Capacidade (dono, 23/12/2026) existem só nesse quadro e de lá alimentam o portal; no quadro Produto e na Ficha mestre, só no Novo produto e no produto sem código do Sankhya.
- **Teste só pela Carga de teste** (dono, 24/12/2026): o quadro "Cópia de teste só no portal" e o botão "Criar a cópia de teste" saíram; para testar as etapas, docs/CARGA_TESTE.md. O que tem `portalOnly` (consulta, produto e pedidos) continua sem nunca ir ao Sankhya.
- **Medidas da peça e o M3; embalagem e caixas só na inspeção** (dono, 15/12/2026): no Cadastrar produto, altura, largura e profundidade da peça obrigatórias e o M3 calculado delas pelo portal (`productM3`); embalagem individual e caixas master e inner só no Relatório de inspeção (`inspectionOnly`; colunas `innerLengthCm`… do relatório, `products.innerBox*Cm`, TGFVOA IN pela validação; docs/INSPECTION_SHEET.md, seção 8), e `ALTURA`/`LARGURA`/`ESPESSURA` do produto no Sankhya com a embalagem quando ela existe.
- **Produto pai e produtos filhos** (dono, 11/12/2026): com variações do mesmo item do book na consulta (mesma embalagem), o Cadastrar produto abre o do pai (`variantFamily`, `RegistrationContext.variants`): um formulário só e o quadro "Variações: produtos filhos" com a cor solicitada e o Pantone de cada uma (da Seleção, achados na lista do Sankhya; o que falta abre os campos `f.var.<id>.<campo>`); "Cadastrar os N produtos" cria e envia cada filho (`registerFamily`, descrição do pai + " - VARIAÇÃO"), `?single=1` cadastra uma variação só. O Pantone é texto aberto (dono, 11/12/2026, "Pantone em texto aberto"): a lista `AD_PANTONES` só sugere e, no envio, o digitado acha o código pela chave ou é incluído nela (`ensurePantone`). Na Seleção, a coluna Pantone ao lado da variação (`packing.variations[].pantone` → `supplier_requests.variant.pantone`, à vista do Supplier; docs/SUPPLIER_REQUESTS.md, "Pantone da variação na Seleção").
- **Vídeo do item: assistir inteiro antes de cadastrar** (dono, 11/12/2026): o vídeo do item do book ao lado da Arte no Cadastrar produto, num player só com play e pausa; o "Cadastrar produto" só sai para o login que o assistiu inteiro (tempo tocando conferido no servidor), sem pausa maior que X e com a janela fechada até X segundos depois do fim (`videoWatchIdleSeconds`), e um login não toca dois vídeos ao mesmo tempo (`video_watches`, `src/lib/video-watch.ts`).
- Cadastrar produto (dono, 26/11/2026): o produto do book aprovado na cotação saiu da tela da cotação para uma tela própria, logo depois de Cotação no menu (`/app/product-registration`, passo `new-product/registration`, tela própria `productRegistration` que segue a de cotações, pendência `product_registration`), com todos os campos da tela do Sankhya (aba Compras) e das 72 colunas da planilha de cadastro já preenchidos com o que o processo juntou (`src/lib/product-registration.ts`, rascunho em `supplier_requests.registration`); "Cadastrar produto" cria o produto no portal e envia ao Sankhya pela API (`DatasetSP.save` na TGFPRO, só com a execução no Sankhya ligada), com o de-para dos campos AD_ achado no dicionário do Sankhya (TDDCAM/TDDOPC) e corrigível pelo administrador (`sankhya.productDictionary`, `sankhya.productFieldMap`); na cotação, o bloco Produto virou o atalho. Segunda rodada (dono, 27/11/2026): Supplier e Factory do book (só o Supplier vai ao Sankhya, CODPARCFORN), Grupo e Cód. Linha escolhidos nas listas do Sankhya com busca (o Grupo mostra Sub grupo, Coleção e Categoria = família, com aviso de divergência da família do book; `groupPath`, `lineForGroup`), as mesmas listas em Tipo de embalagem, Unidades, Marca (CODMARCA + MARCA), Marca Wellmix e País (`src/lib/services/sankhya-lookups.ts`, tabelas corrigíveis pelo administrador) e "É semelhante a algum do catálogo?" numa coluna fixa à direita, que traz para o rascunho só os campos que o processo não preencheu (`applySimilarProduct`); seção 8 com as perguntas ao técnico do Sankhya. Lista rica (dono, 27/11/2026, seção de mesmo nome): cards do passo, "O que mais falta", foto, dados do item, completude e obrigatórios faltando, responsável e prazo (`registrationOverview`, `registrationCompleteness`). SKU e campos fiscais na inclusão (dono, 27/11/2026, seção de mesmo nome): o REFFORN é o SKU da Wellmix ("WX" + CODPROD), nasce na inclusão e não é digitado (campo `generated`; o produto da cotação nasce sem SKU); a inclusão não procura repetido, lê o CODPROD da resposta (`returnFields`) e leva os campos fiscais que dependem do NCM pela maioria dos produtos do Sankhya com o mesmo NCM (`src/lib/ncm-fiscal.ts`, prévia na seção Fiscal, `registration.fiscal`). Devolutiva do técnico do Sankhya (28/11/2026, seção de mesmo nome; vale por cima do que está antes): só os campos do dicionário devolvido (saíram os nomes em texto de Supplier e Factory, Empresa, Cores disponíveis e Código IPI; entraram a fábrica em `CODFAB`, Observações e Informações adicionais), a marca vai pelo nome (`MARCA`), o código Wellmix (`REFFORN`) vai "0" e o Sankhya gera (o portal só lê), composição, cores, Pantone e sazonalidade são vários por produto nas sub-abas (`AD_*PROD`), as caixas vão como volumes alternativos (TGFVOA, inner e depois master) e o M3 da peça sai da master; ordem do envio em `sendNow` (produto, caixas, sub-abas, leitura do código), fixos em `CREATE_DEFAULTS`, o que nunca vai em `NEVER_SEND`. Ajustes depois do primeiro envio (dono, 29/11/2026, seção de mesmo nome): escolhidos da multi-seleção dentro do campo, obrigatórios com asterisco e campo amarelo (`RequiredWatcher`) e os condicionais (`REQUIRED_IF`: medidas da caixa só com as peças, pilha só com o tipo de alimentação), gerente de produto obrigatório e só com as opções do Sankhya (`normalizeOptions`), sem CBM, grade de 12 colunas (`FIELD_SPAN`), sem o quadro "Produto" e com as tabelas do Sankhya em `/app/product-registration/sankhya` (administrador), e a arte e as outras fotos do item copiadas para o produto. Cabeçalho, conversa com o GP e ordem dos blocos (dono, 30/11/2026, seção de mesmo nome): o GP de quem travou o book (ou o do produto) no canto do cabeçalho, sem edição, e as miniaturas das outras fotos; a conversa com o GP na coluna da direita (`supplier_requests.registrationChat`), que o GP abre só para consultar e responder (quem cadastra é o time de cadastro, `canRegister`); blocos Identificação (códigos Wellmix, Sankhya e da fábrica, Grupo e linha, "Descrição B2C"), Medidas e pesos (com master e inner), Características, Situação, Alimentação, Certificações, Embalagem, Fiscal, Informações adicionais e Supplier e Factory; unidades de venda e de compra fora da tela, sempre UN. Quem faz o quê (dono, 01/12/2026, seção de mesmo nome): o GP faz tudo do book e não cadastra (Gerente de produto sem o Cadastrar produto no padrão; o cadastro do item dele só para consultar, acinzentado); o Cadastro cadastra e não trabalha books (sem a tela Book no padrão); o Planejamento não cadastra; o Comprador cadastra (correção do dono de 04/12/2026: tem a tela Cadastrar produto); aplicado também nas funções gravadas em produção; os atalhos do cabeçalho só com a tela de destino. Grupo, Cód. da Linha e Layout: buscar e cadastrar (dono, 01/12/2026, seção de mesmo nome): os três campos têm "Criar novo…" no fim da busca (opção `create` do `SearchPicker`), que abre um modal com o texto digitado e inclui no Sankhya sem recarregar o formulário (`src/components/registry-create.tsx`, `src/lib/services/sankhya-registry.ts`: `AD_LINHA`, `GrupoProduto` com o código da `VW_AD_PROXIMO_GRUPO_WELL`, `AD_LAYOUTS`; no grupo, Categoria só escolhe e Coleção e Sub grupo escolhem ou criam); o Layout virou lista e vai como código em `AD_CODLAYOUT`; em Cadastros, Grupos de produto, Cód. da Linha e Layouts de embalagem (`/app/registry/<group|line|layout>`); só com a execução no Sankhya ligada.

<!-- fim da regra -->

Pedido do dono (26/11/2026, com a imagem da tela "Produto" do Sankhya e a planilha de cadastro `Pasta1.xlsx`, aba CADASTRO): depois que os dois lados concordam na cotação, vem a etapa de criar o produto, quando ele não existe (veio do book). Essa parte saiu da tela da cotação, onde acontece a negociação, e ganhou uma tela própria, **Cadastrar produto**, logo depois de Cotação no menu (dentro do grupo Cotação). Nela a Wellmix faz o cadastro do produto do book para o Sankhya, com tudo o que foi preenchido no processo para aquele item, e com todos os campos do cadastro do Sankhya para preencher no portal e enviar pela API.

## 1. Menu, lista e pendência

| Onde                                          | O que                                                                                                                                                                                                                                       |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Menu, grupo Cotação                           | Item **Cadastrar produto** depois de Cotação (passo `new-product/registration` em `src/lib/flow.ts`, tela `productRegistration`). Também no Overview do grupo.                                                                              |
| Lista (`/app/product-registration`)           | Uma linha por produto aprovado na cotação que veio do book: cotação, produto, fornecedor, book, situação, CODPROD e o rascunho. Abas **A cadastrar** (esperando a amostra, a cadastrar, falta o Sankhya) e **Cadastrados** (com o CODPROD). |
| Um produto (`/app/product-registration/<id>`) | O `id` é o da solicitação ao fornecedor (a cotação aprovada).                                                                                                                                                                               |
| Pendências                                    | "Cadastrar o produto: cotação nº N" (tipo `product_registration`) quando a amostra está aprovada e o produto ainda não existe; conta no item do menu. Para a Wellmix com a tela Cadastrar produto.                                          |
| Tela da cotação                               | O bloco Produto virou um atalho: "Abrir em Cadastrar produto" (e, com o produto, o nome, se foi criado ou associado e o CODPROD). O resto da cotação não mudou.                                                                             |

Situações (`registrationState`, `src/lib/product-registration.ts`): **Esperando a amostra** (dá para preencher e gravar o rascunho; cadastrar só com a amostra aprovada, regra de 12/11/2026), **A cadastrar**, **Falta o Sankhya** (produto no portal sem CODPROD) e **Cadastrado**.

### Quem abre

Tela própria no controle de acesso, **Cadastrar produto** (`productRegistration`, grupo Cotação em Funções e acessos). Nasce para o Comprador, o Gerente de produto, o Cadastro e as diretorias; nas funções já gravadas pelo administrador, segue a tela Cotação (`SCREEN_PARENT`), como a Estratégia de compra. O designer, Vendas e a Qualidade, que abrem Produtos, não a recebem. Associar a um produto existente, a vitrine e o CODPROD digitado continuam pedindo também a tela Cotação e Produtos, como antes.

## 2. O formulário

Os campos são a união da tela do Sankhya (aba Compras) com as 72 colunas da planilha de cadastro (70 campos e as duas fotos), em seções: Identificação, Grupo e linha, Supplier e Factory, Unidades e situação, Certificações, Características do produto, Alimentação (pilhas e baterias), Embalagem, A peça (medidas e pesos), Caixa master, Caixa inner, Fiscal e Informações adicionais. O catálogo fica em `REGISTRATION_FIELDS`; o teste `tests/unit/product-registration.test.ts` confere que cada coluna da planilha e cada campo da imagem têm o seu campo.

- Medidas em metros, como na planilha (no portal, o produto guarda em centímetros). Números aceitam vírgula ou ponto.
- Sim/Não para as chaves do Sankhya (vão como S/N); datas vão como DD/MM/AAAA; o NCM só com os dígitos.
- **Listas do Sankhya com busca** (dono, 27/11/2026): Grupo, Cód. Linha, Cód. Tipo Embalagem, Unidade padrão, Unid. Compra, Marca, Marca Wellmix e País de origem são escolhidos nas opções lidas do Sankhya: digita-se e a lista vai filtrando (o buscador padrão dos formulários, `SearchPicker`). O código vai ao Sankhya; a Marca vai com o código (CODMARCA) e o nome (MARCA). O que o processo trouxe continua preenchido: o código gravado, ou a opção com o mesmo nome (ex.: a embalagem "COLOR BOX" do book). Sem a lista (Sankhya fora do ar), o campo volta a ser código e nome digitados. Ver "Listas do Sankhya" abaixo.
- Os outros campos de código (Parceiro fornecedor, Porto) têm o código e o nome ao lado; só o código vai ao Sankhya.
- Campos de lista do dicionário (ex.: Situação Embalagem, Gerente de Produto, Tipo Pilha/Bateria) viram uma lista com as opções do TDDOPC.
- Obrigatórios: para cadastrar no portal, a descrição e o Grupo; para enviar ao Sankhya, também a marca e a unidade padrão. O REFFORN (SKU) não é mais obrigatório nem digitado: nasce na inclusão (seção "SKU e campos fiscais na inclusão", 27/11/2026).

### Grupo e linha (dono, 27/11/2026)

- Só se preenchem o **Grupo** e o **Cód. Linha**. O Grupo vem da árvore de grupos do Sankhya (TGFGRU, os do último nível); escolhido, a tela mostra, só para ler, o Grupo, o **Sub grupo**, a **Coleção do grupo** e a **Categoria do grupo** com código e nome (ex.: 10902001 BONECAS FASHION → 10902000 FASHION → 10900000 BONECAS → 10000000 BRINQUEDO; `groupPath`). O Sankhya preenche esses três sozinho a partir do Grupo; o portal não os envia.
- A **Categoria do grupo** vem do Sankhya e pertence a uma **Família** do portal, a escolhida no book (docs/PARTNER_FAMILIES.md). Os grupos da família do book vêm primeiro na lista; escolher um de outra família mostra o aviso de divergência.
- O produto do portal fica na linha desse grupo (`product_lines.sankhyaCode`); grupo sem linha no portal ganha a linha, como na carga do Sankhya (`lineForGroup`).
- Sem a árvore do Sankhya (fora do ar, ou no modo de testes), o campo mostra as linhas do portal, como antes.

### Supplier e Factory (dono, 27/11/2026)

As duas entidades do book, já preenchidas:

| Campo                                                  | De onde                                                                     | Sankhya                                    |
| ------------------------------------------------------ | --------------------------------------------------------------------------- | ------------------------------------------ |
| Supplier                                               | O Supplier do book (o fornecedor da cotação; sem cadastro, o nome digitado) | Só no portal                               |
| Supplier no Sankhya (parceiro fornecedor preferencial) | O código do Supplier no Sankhya                                             | CODPARCFORN: **é o Supplier que vai**      |
| Factory                                                | A fábrica do book (o cadastro estimado pela planilha)                       | Só no portal                               |
| Código fabricante (nº da loja)                         | O nº da loja digitado na importação do book                                 | Só no portal (sem campo achado no Sankhya) |
| Factory: endereço/telefone (Fornec. Adress Phone)      | O nº da loja e o endereço/telefone da fábrica                               | AD_DADOSFABRICANTE                         |
| Factory code (código do item na fábrica)               | O código da fábrica do item (SKU)                                           | AD_FACTORYCODE                             |
| SKU Wellmix (Referência do fornecedor)                 | Nasce na inclusão: "WX" + CODPROD (só leitura; dono, 27/11/2026)            | REFFORN                                    |

- Ao lado de cada campo, a coluna do Sankhya para onde ele vai, ou "Só no portal".

### O que vem preenchido

| Campo                                      | De onde                                                                                       |
| ------------------------------------------ | --------------------------------------------------------------------------------------------- |
| Descrição (português) e Descrição inglês   | Nome e descrição do item do book                                                              |
| Supplier e Factory                         | O book (ver a tabela acima)                                                                   |
| País de origem e Porto de embarque         | Os mais frequentes nos outros produtos do mesmo fornecedor no Sankhya (`sankhyaRefs`)         |
| Lead time de compra                        | Prazo combinado na negociação                                                                 |
| Gerente de produto                         | O responsável pelo book (ou quem abriu a cotação)                                             |
| Certificações (INMETRO, ANATEL, ANVISA)    | As exigidas pela linha da família do book, quando só uma linha tem essa família               |
| Composição, cores, cor solicitada          | Material, cores do item e a variação da Seleção                                               |
| Capacidade, alimentação, tipo de embalagem | Capacidade (ml), função/bateria e embalagem do item                                           |
| Qtde de peças na embalagem                 | As peças por embalagem da Seleção (sets)                                                      |
| Medidas e pesos da peça                    | Medidas (cm → m) e pesos do item                                                              |
| Caixa master e inner                       | Peças por caixa, CBM e inner do item (a cópia da cotação, já com a caixa alterada na Seleção) |
| NCM                                        | NCM do item do book                                                                           |
| Informações adicionais                     | "O que a Wellmix precisa" e a programação do book                                             |
| Unidades, Solicita compra, Catálogo...     | Padrões: UN; Solicita compra, Permite comprar/vender e Catálogo = Sim; os outros = Não        |

Nada é inventado: o que o processo não tem fica em branco. As fotos (a do item e as da amostra) ficam no alto da tela; não vão ao Sankhya por aqui.

## 3. Botões

- **Gravar rascunho**: grava o formulário na cotação (`supplier_requests.registration`). Os outros dois botões gravam o rascunho antes de qualquer coisa: com uma recusa, nada do que foi digitado se perde, e a tela aponta os campos.
- **Cadastrar produto** (sem produto): cria o produto no portal com o formulário (nome, linha, SKU = código fabricante, marca, NCM, medidas, pesos, caixas, CBM, Pantone...), a ficha mestre e o fornecedor como antes (`createProductFromRequest`), liga os itens do book marcados e tenta enviar ao Sankhya. O produto nasce fora da vitrine, como antes.
- **Gravar e enviar ao Sankhya** (com produto): grava o formulário no produto e envia de novo (inclui sem CODPROD; altera com CODPROD).
- Com o produto cadastrado continuam na tela, com as regras de antes: liberar na vitrine, ligar mais itens e o CODPROD digitado ou buscado no Sankhya (para quem abre também a Cotação).

### É semelhante a algum do catálogo? (dono, 27/11/2026)

No lugar do "Já existe no catálogo?" (que associava a cotação a um produto existente), uma **coluna fixa à direita** (acompanha a rolagem, por cima do resto) com os produtos parecidos: as sugestões pelo código da fábrica e pela descrição, ou a busca por nome, código ou CODPROD.

- Escolhido um, **Associar** grava o rascunho (nada do que foi digitado se perde) e abre o quadro **Trazer do produto semelhante**.
- O quadro lista só os campos que o processo (book, seleção, negociação e fornecedor) **não** preencheu e que o semelhante tem, com o valor dele; os padrões (S/N, unidade) contam como não preenchidos. Vêm marcados os que estão vazios; o que já foi digitado aparece ao lado ("agora: …").
- **Trazer os marcados** copia para o rascunho só esses campos (`applySimilarProduct`, auditoria `product_registration.similar`). O produto da cotação continua novo: nada é associado.
- De onde vem o cadastro do semelhante: o do Sankhya (a linha da TGFPRO pelo CODPROD, pelo mesmo de-para do envio, ao contrário; `valuesFromSankhyaRow`), completado pelo do portal; sem o Sankhya, só o do portal (marca pelo nome, que a lista acha pelo código).

## 4. Envio ao Sankhya

- `DatasetSP.save` na entidade **Produto** (TGFPRO), como a sincronização já fazia (`sankhya-sync.ts`), agora com todos os campos que têm coluna. Na inclusão vão também os valores fixos dos cadastros (Configurações → Sankhya → Processos) e ATIVO = S.
- Inclui sempre um produto novo, sem conferir repetido (dono, 27/11/2026; os repetidos ficam por conta do "É semelhante" e do "associar a um produto que já existe"). O CODPROD vem na resposta do `DatasetSP.save` (`returnFields`); sem ele, o maior CODPROD com a mesma descrição e o mesmo grupo (e o código da fábrica e o Supplier, quando foram). O vínculo é gravado logo, para um novo envio alterar em vez de incluir de novo. Ver "SKU e campos fiscais na inclusão" abaixo.
- Só envia com a credencial do Sankhya e a **execução no Sankhya ligada** (a mesma chave dos pedidos). Sem uma delas, o produto fica cadastrado no portal, a tela diz o motivo e o "Gravar e enviar ao Sankhya" fica para depois. Em produção, em 26/11/2026, a execução estava desligada.
- O resultado fica na cotação (`registration.sendStatus`, `sendDetail`, `skipped`), em `process_events` (`sync:product:create|update`) e na Auditoria (`product.registration_send`). Recusa do Sankhya não desfaz o produto do portal.

### SKU e campos fiscais na inclusão (dono, 27/11/2026)

A primeira inclusão real (cotação nº 3, ESPELHO, NCM 7009.92.00) foi recusada pelo Sankhya: "Código Sit.Trib.IPI Entrada deve ser informado" (CSTIPIENT). No mesmo envio, o REFFORN tinha o código do Supplier digitado. Decisões do dono:

- **SKU = REFFORN = "WX" + CODPROD.** No Sankhya da Wellmix, o REFFORN é o SKU (código WX; ex.: CODPROD 25253 → WX25253), não o código do fornecedor nem o da fábrica. Produto que ainda não existe não tem SKU. O campo "SKU Wellmix (Referência do fornecedor)" ficou só de leitura (`generated` no catálogo): não é obrigatório, não vem pré-preenchido, não é copiado do semelhante, não entra no rascunho nem no envio do formulário. Depois da inclusão, o portal lê o REFFORN do produto no Sankhya; vazio, grava "WX" + CODPROD (`wellmixSku`, `ensureSku`) e copia para o SKU do portal (`products.sku`). Reenviar não troca um REFFORN que o Sankhya já tem.
- O produto criado da cotação nasce sem SKU no portal (`createProductFromRequest`); o código da fábrica fica no código do fornecedor (`supplierSku`) e no AD_FACTORYCODE. O Supplier vai no CODPARCFORN.
- **Campos fiscais pelo NCM.** Na inclusão, os campos fiscais da TGFPRO que dependem do NCM vão com o valor que a maioria dos produtos do Sankhya com o mesmo NCM tem, coluna por coluna (empate: o do produto mais recente; os ativos primeiro, sem ativo valem os inativos; até os 300 mais recentes). Colunas (`NCM_FISCAL_COLUMNS`, `src/lib/ncm-fiscal.ts`): CSTIPIENT, CSTIPISAI, TEMIPICOMPRA, TEMIPIVENDA, CODIPI, CODENQIPIENT, CODENQIPISAI, GRUPOICMS, GRUPOICMS2, CLASSUBTRIB, CODESPECST, GRUPOPIS, GRUPOCOFINS, NATEFDCONTM410M810 e as cargas médias PERCCMTNAC/IMP/EST/MUN/FED. Ficam de fora as que dependem do item: origem (ORIGPROD), "Usado como" (USOPROD) e a exceção da TIPI (CODEXNCM). Só as colunas que existem no dicionário lido.
- Ordem dos valores na inclusão: os fixos das Configurações (Processos → Produto (TGFPRO)), depois os do NCM, depois o formulário (o de depois vale). Sem produto com o NCM no Sankhya, ficam só os fixos, e o detalhe do envio diz isso. Na alteração (produto com CODPROD), os fiscais não vão: quem muda é o cadastro do Sankhya.
- Na tela, a seção **Fiscal** mostra antes da inclusão o que vai (lido na hora no Sankhya, pelo NCM gravado: coluna, nome do campo, valor e "x de n" produtos) e, depois, o que foi (`registration.fiscal`). O detalhe do envio leva o SKU e o resumo do NCM.

### De-para dos campos (TGFPRO)

- Colunas padrão conhecidas: DESCRPROD, REFFORN, MARCA, AD_CODMARCAWELL, CODGRUPOPROD, CODPARCFORN, CODPAIS, AD_IDPORTO, CODVOL, CODVOLCOMPRA, AD_DESCONTINUADO, ALTURA, LARGURA, ESPESSURA, PESOLIQ, PESOBRUTO e NCM.
- Os campos personalizados (AD_*) do Sankhya da Wellmix não estão no código: a coluna é achada no **dicionário do Sankhya** (TDDCAM da TGFPRO) pela descrição do campo, que é o nome na tela dele ("Gerente de Produto", "Factory Code", "Obrig. Certif. INMETRO"...) ou o cabeçalho da planilha. As opções das listas vêm do TDDOPC.
- A credencial é a de Configurações → Integração Sankhya (ou as variáveis de ambiente), a mesma do resto da integração.
- O dicionário é lido sozinho na primeira vez que a tela abre com a credencial e guardado no portal (`settings`, chave `sankhya.productDictionary`); o administrador lê de novo pelo botão "Ler os campos do Sankhya" no quadro **Campos no Sankhya**, no fim da tela.
- No mesmo quadro, o administrador corrige a coluna de um campo ou digita "-" para não enviá-lo (`sankhya.productFieldMap`). Com o dicionário lido, coluna que não existe nele não vai (o Sankhya recusaria o cadastro inteiro). Duas vezes a mesma coluna: fica o primeiro campo.
- Campo com valor e sem coluna fica só no portal, e a tela lista quais não foram.
- Os campos só do portal (o nome do Supplier e o da Factory) nunca vão.

### Listas do Sankhya (dono, 27/11/2026)

| Lista               | Tabela                                                     |
| ------------------- | ---------------------------------------------------------- |
| Grupo               | TGFGRU (a árvore, `sankhyaProductGroups`, guardada 30 min) |
| Unidades            | TGFVOL (CODVOL, DESCRVOL)                                  |
| Marca               | TGFMAR (CODIGO, DESCRICAO)                                 |
| País de origem      | TSIPAI (CODPAIS, DESCRICAO)                                |
| Cód. Linha          | Achada no dicionário: a ligação de AD_CODLINHA (TDDLGC)    |
| Marca Wellmix       | Achada no dicionário: a ligação de AD_CODMARCAWELL         |
| Cód. Tipo Embalagem | Achada no dicionário: a ligação de AD_CODTIPOEMB           |

- As listas ficam guardadas no portal por 12 horas (`sankhya.productLookups`, `src/lib/services/sankhya-lookups.ts`). No fim da tela, o administrador vê, no quadro **Listas do Sankhya**, de onde vem cada uma, quantas opções vieram e o erro, se houve; corrige a tabela de uma lista escrevendo `TABELA.CODIGO.NOME` (`sankhya.productLookupSources`) e lê de novo com "Atualizar as listas do Sankhya".
- As tabelas das três listas personalizadas são uma das perguntas ao técnico (seção 8).

## 5. Esquema (aditivo)

- `supplier_requests.registration` (JSON): os valores do formulário, quem gravou e quando, e o último envio; desde 27/11/2026, também os campos fiscais que foram na inclusão pelo NCM (`registration.fiscal`: NCM, quantos produtos e os valores). Sem coluna nova no banco.
- Nenhuma tela, rota ou campo saiu. O bloco antigo da cotação continua no código (`RequestProductCard`), usado pela tela nova com o produto já cadastrado; as ações dele voltam para a tela nova com `home=registration`.
- Rascunhos gravados antes de 27/11/2026 com a linha do portal (`lineId`) valem como o Grupo.

## 6. Código

| Parte        | Arquivo                                                                                                                                                             |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Regras puras | `src/lib/product-registration.ts` (catálogo, de-para, valores, pré-preenchimento, situação) e `src/lib/ncm-fiscal.ts` (campos fiscais pelo NCM, SKU "WX" + CODPROD) |
| Serviço      | `src/lib/services/product-registration.ts` (lista, tela, rascunho, cadastrar, enviar, dicionário, de-para, pendência)                                               |
| Ações        | `src/app/app/actions/product-registration.ts`                                                                                                                       |
| Listas       | `src/lib/services/sankhya-lookups.ts` (listas do Sankhya, tabelas, cópia de 12 h)                                                                                   |
| Telas        | `src/app/app/product-registration/page.tsx`, `[id]/page.tsx` e `_components/` (formulário, listas com busca, semelhante)                                            |
| Textos       | `src/i18n/modules/product-registration.ts` (pt, en e zh)                                                                                                            |
| Testes       | `tests/unit/product-registration.test.ts` (com o envio ao Sankhya simulado) e `tests/unit/ncm-fiscal.test.ts`; E2E do book ao pedido passando pela tela nova        |

## 7. Em aberto (para o dono decidir)

1. **Caixas master e inner no Sankhya**, 2. **Fotos** e 3. **Execução no Sankhya**: o dono leva as perguntas ao técnico do Sankhya (seção 8; dono, 27/11/2026: as fotos devem ir, falta saber como).
2. **Supplier e Factory**: resolvido (27/11/2026): os dois vêm do book e o Supplier é o que vai ao Sankhya (CODPARCFORN).

## 8. Perguntas ao técnico do Sankhya (27/11/2026)

Contexto: o portal inclui e altera o produto na TGFPRO pela API (`DatasetSP.save`, entidade Produto), procura o CODPROD pelo REFFORN depois de incluir, e lê o dicionário (TDDCAM e TDDOPC da TGFPRO) para achar os campos personalizados pela descrição.

**1. Caixas master e inner**

1. Onde cadastrar as duas caixas: nos volumes alternativos (TGFVOA)? Qual é o nome da entidade para o `DatasetSP.save` e quais campos são obrigatórios (CODPROD, CODVOL, QUANTIDADE, DIVIDEMULTIPLICA, M3, medidas, pesos...)?
2. Quais unidades (CODVOL da TGFVOL) usar para a caixa master e para a inner?
3. O M3 da TGFVOA é o volume de uma caixa, em m³? As medidas são em metros?
4. O campo AD_QTPDPECAS ("Qtd. Peças por Caixa") da TGFPRO é a quantidade da caixa master? Devemos preencher?

**2. Fotos** (o dono quer mandar)

1. A foto de origem vai em AD_IMAGEM02 ("Origem China 400x400") e a do produto na balança em AD_IMAGEM04 ("Produto Balança 200x200")? E AD_IMAGEM01 ("Imagem Compras 400x400") e a IMAGEM padrão?
2. Como gravar um campo de imagem (BLOB) pela API: o `DatasetSP.save` aceita a imagem em base64? Ou há outro serviço?
3. Formato e tamanho: JPG ou PNG? Precisamos redimensionar para 400x400 e 200x200 antes de enviar?

**3. Inclusão do produto pela API**

1. Podemos incluir e alterar produtos pela API antes de ligar a escrita dos pedidos?
2. Há regra ou gatilho na inclusão do produto que precisamos saber (campos obrigatórios por customização, "Cadastro Revisado" AD_CAD_REVISADO, "Validado" AD_VALIDADO)?
3. O produto deve nascer ativo (ATIVO = S) ou inativo, para o Cadastro revisar?
4. O REFFORN é único por produto? É seguro achar o CODPROD por ele depois de incluir?

**4. Tabelas das listas**

1. Em que tabela ficam as opções de Cód. Linha (AD_CODLINHA), Marca Wellmix (AD_CODMARCAWELL) e Cód. Tipo Embalagem (AD_CODTIPOEMB)? Quais as colunas do código e da descrição?
2. Marca: a tabela é a TGFMAR (CODIGO, DESCRICAO)? A coluna MARCA (texto) deve ir junto com o CODMARCA?
3. Cód. Tipo Embalagem (AD_CODTIPOEMB, pesquisa) e Tipo de Embalagem (AD_TIPOEMBALAGEM, lista de 120 opções): qual usar? Os dois?
4. Sub Grupo, Coleção do Grupo e Categoria do Grupo (AD_SUBGRUPO, AD_COLECAO, AD_CATEGORIA) são preenchidos pelo Sankhya ao gravar o Grupo? Ou devemos enviar?
5. Gerente de Produto (AD_GP_RESPONSAVEL) é uma lista fixa de 6 opções: o valor é o código do usuário? Como entra um gerente novo?

**5. Medidas da peça e da embalagem**

1. A planilha tem as medidas da peça e as da embalagem individual. No dicionário há ALTURA/LARGURA/ESPESSURA e AD_EMBALTURA/AD_EMBLARGURA/AD_EMBESPESSURA/AD_EMBPROFUNDIDADE ("Produto sem Embalagem (m)"). Confirma: peça → AD_EMB* e embalagem individual → ALTURA/LARGURA/ESPESSURA? (Hoje o portal manda a peça em ALTURA/LARGURA/ESPESSURA.)
2. Os rótulos parecem trocados: AD_EMBESPESSURA diz "Profundidade" e AD_EMBPROFUNDIDADE diz "Espessura". Qual é qual?

**6. Outros campos**

1. "Descrição venda" e "Empresa" da planilha: em que campos da TGFPRO? (Não achamos pelo nome.)
2. "Fornec.Adress Phone" (AD_DADOSFABRICANTE) é o endereço/telefone da fábrica? No exemplo vem "668", o nº da loja. Há um campo para o código da fábrica?

## Lista rica (dono, 27/11/2026)

A lista `/app/product-registration` continua no nível do produto, com mais do que já temos de cada item (`registrationOverview`, `src/lib/services/product-registration.ts`):

- **Cards do passo** (sempre os em aberto): A cadastrar, Prontos para cadastrar, Esperando a amostra, Falta o Sankhya, Atrasados e Completude média, com quantos têm obrigatório faltando. Abaixo, **O que mais falta**: os seis campos em branco mais comuns, com a contagem.
- **Tabela**: Foto, Cotação nº e Produto (com o código da fábrica e a variação) fixos à esquerda; Situação; **Completude** (os campos preenchidos sobre o total, sem os Sim/Não, que já nascem com "Não"; `registrationCompleteness`, `src/lib/product-registration.ts`); **O que falta** (os obrigatórios em vermelho e quantos campos estão em branco, a lista na dica); **Responsável** (quem gravou o último rascunho ou, antes dele, o GP do book); **Prazo**; Fornecedor; Book; Quantidade; Preço combinado (só com "Ver preço de compra"); NCM; CODPROD; Rascunho.
- **Buscador** acima da tabela, sempre à vista: acha em qualquer coluna, com as palavras em qualquer ordem e sem acento (o da tabela padrão, `alwaysSearch` em `Table`; antes só aparecia a partir de 6 linhas). Vale também nas duas listas de Consultas.
- **Completude** pelos mesmos valores da tela do produto: o que o processo preencheu mais o rascunho.
- **Prazo**: corre a partir da amostra aprovada (com "Necessita amostragem") ou da aprovação da cotação. Usa o prazo "Cadastro e fiscal" das Configurações (`purchaseRegistrationSlaDays`, padrão 3 dias). Antes da amostra, "Corre depois da amostra".

## Devolutiva do técnico do Sankhya (28/11/2026; aplicada em 29/11/2026)

O técnico devolveu o dicionário (`Dicionario-Portal-Wellmix-28-11-v3.xlsx`) com o de-para campo a campo, e o dono tirou da aba Dicionário os campos que não ficam no formulário. O que está nesta seção vale por cima das seções 2, 4 e 8, onde elas dizem diferente (o "WX" + CODPROD, a marca pelo código, a maioria fiscal sobre todos os produtos).

### Campos do formulário

- **Saíram** (não estão no Excel): nome do Supplier e da Factory em texto, código do fabricante (nº da loja), contato do fornecedor, Empresa, Cores disponíveis, Código IPI e as "Informações adicionais" antigas. Rascunho antigo: as informações adicionais passam para o campo novo e a composição, as cores e o Pantone em texto viram o nome (a lista acha o código).
- **Entraram**: **Factory no Sankhya (fábrica)** (`factory` → `CODFAB`, o CODPARC da fábrica), **Observações** (`obsInfo` → `AD_OBSWELLMIX`) e **Informações adicionais** (`specificationInfo` → `AD_OBS_GP_COMPRAS`).
- **Rótulos do Excel**: "Descrição complementar", "Supplier no Sankhya (parceiro fornecedor preferencial)", "SKU na Factory/Supplier (código do item na fábrica)" (`factoryCode` → `AD_FACTORYCODE`), "Unidade de venda/fatura" e "Código Wellmix (gerado pelo Sankhya)" (`supplierRef` → `REFFORN`, só leitura).

### De-para que mudou

| Campo                                                                      | Coluna                                                                        | Regra                                           |
| -------------------------------------------------------------------------- | ----------------------------------------------------------------------------- | ----------------------------------------------- |
| Descrição (pt e inglês)                                                    | `DESCRPROD`, `AD_DESCRPRODINGLES`                                             | até 100 caracteres                              |
| Descrição complementar                                                     | `CARACTERISTICAS`                                                             | texto longo (nunca `COMPLDESC`)                 |
| Marca                                                                      | `MARCA`                                                                       | vai o **nome**; o `CODMARCA` o Sankhya preenche |
| Marca Wellmix                                                              | `AD_CODMARCAWELL`                                                             | código da lista                                 |
| ANATEL, INMETRO, ANVISA                                                    | `AD_OBRIGACERT`, `AD_OBRIGACERTINM`, `AD_OBRIGACERTANV`                       | S/N                                             |
| Controle remoto, lava-louças, forno, micro-ondas                           | `AD_C_REMOTO`, `AD_LAVALOUCAS`, `AD_FORNO`, `AD_MICROONDAS`                   | S/N                                             |
| Medidas da peça                                                            | `AD_EMBALTURA`, `AD_EMBLARGURA`, `AD_EMBESPESSURA`                            | metros                                          |
| Embalagem individual                                                       | `ALTURA`, `LARGURA`, `ESPESSURA`                                              | metros                                          |
| Capacidade                                                                 | `AD_CAPACIDADEVOL`                                                            | texto ("450ML")                                 |
| Gerente de produto, situação da embalagem, tipos de alimentação e de pilha | `AD_GP_RESPONSAVEL`, `AD_SITUACAOEMB`, `AD_TIPOALIMENTACAO*`, `AD_TIPOPILHA*` | o número da opção                               |
| Porto                                                                      | `AD_IDPORTO`                                                                  | código da lista `AD_PORTO`                      |

Nunca vão (`NEVER_SEND`): `CODMARCA`, `AD_COMPOSICAOT`, `AD_CORESDISP`, `AD_PANTONE`, `AD_TIPOEMBALAGEM` e `COMPLDESC`.

### Opções que vêm do Sankhya

| Campo                                    | De onde                                                                             |
| ---------------------------------------- | ----------------------------------------------------------------------------------- |
| Grupo                                    | `TGFGRU` ativo, analítico e abaixo de 900000000                                     |
| Cód. linha                               | `AD_LINHA` (CODLINHA, LINHA)                                                        |
| Tipo de embalagem                        | `AD_TIPOSEMBALAGEM`                                                                 |
| Unidades                                 | `TGFVOL`                                                                            |
| Marca                                    | `TGFMAR`; vazia, os nomes da `AD_MARCASWELL` (só o nome vai)                        |
| Marca Wellmix                            | `AD_MARCASWELL`                                                                     |
| País                                     | `TSIPAI`                                                                            |
| Porto                                    | `AD_PORTO` (ID, PORTO)                                                              |
| Composição, Cores, Pantone               | `AD_COMPOSICOES`, `AD_CORES`, `AD_PANTONES` (CODIGO, DESCRICAO), vários por produto |
| Sazonalidade                             | `AD_SAZONALIDADE` (CODIGO, SAZONALIDADE), vários por produto                        |
| Supplier e fábrica                       | parceiros do portal com código do Sankhya (`/api/product-registration/partners`)    |
| Opções fixas (gerente, situação, pilhas) | dicionário do Sankhya (TDDOPC)                                                      |

As listas têm versão (`LOOKUPS_VERSION`): mudou a tabela, a cópia antiga é lida de novo. O dicionário é lido de novo depois de 12 horas (campos novos, como o `AD_OBRIGACERTANV`).

### Ordem do envio (`sendNow`)

1. **Produto** (`Produto`). Na inclusão, nesta ordem (o de depois vale): fixos (`CREATE_DEFAULTS`: `REFFORN` "0", `AD_BELGOS` S, `USOPROD` R, `UTILIZAWMS` S, `USALOCAL` S, `ORIGPROD` 1, `TEMICMS` S, `DECVLR` 3, `DECQTD` 4), os das Configurações, os fiscais do NCM, o `CODIPI` da `TGFIPN` e o formulário, com `M3` e `ATIVO` S. Na alteração, só o formulário, sem `REFFORN`.
2. **Caixas** (`VolumeAlternativo`, TGFVOA): inner (`IN`) e depois master (`CX`), com `QUANTIDADE`, `AD_ALTURA`, `AD_LARGURA`, `AD_ESPESSURA`, `DIVIDEMULTIPLICA` M, `ATIVO` S e `AD_VOLGUARANI` (CX = S, IN = N). Caixa sem as três medidas não vai e aparece em "não foram". A que o produto já tem é alterada pela chave.
3. **Sub-abas** (`AD_COMPOSICAOPROD`, `AD_CORPROD`, `AD_PANTONEPROD`, `AD_SAZONALIDADEPROD`): inclui o que falta e tira (`DatasetSP.removeRecord`) o que saiu do formulário.
4. **Código Wellmix**: lê o `REFFORN` que o Sankhya gerou e grava no SKU do produto do portal. O portal nunca escreve o `REFFORN`.

Um passo de depois que falha não desfaz o produto: o envio fica com erro, com o que não foi, e "Enviar de novo" refaz.

Antes de incluir, o portal confere: marca, unidade, peso bruto, NCM e o M3 da peça (master: volume ÷ peças; sem as medidas, o CBM digitado; sem master, a embalagem individual); o NCM na `TGFIPN`; e os campos de IPI (`TEMIPICOMPRA`, `TEMIPIVENDA`, `CSTIPIENT`, `CSTIPISAI`), que vêm dos produtos com o mesmo NCM. Faltando, não inclui e diz o que falta.

Fiscal pelo NCM: os 10 produtos mais recentes ativos, de revenda e com Marca Wellmix (sem nenhum, os ativos; sem ativo, todos), a maioria por coluna. Colunas: `ORIGPROD`, `TEMICMS`, `TEMIPICOMPRA`, `TEMIPIVENDA`, `CSTIPIENT`, `CSTIPISAI`, `CODIPI`, `CLASSUBTRIB`, `CODESPECST`, `GRUPOPIS`, `GRUPOCOFINS`, `DECVLR`, `DECQTD`.

### O que falta (com o técnico ou com a Wellmix)

- **Parceiro novo no Sankhya**: o portal só escolhe Supplier e fábrica que já têm código. A inclusão do parceiro pela API espera `AD_TIPOFORN`, cidade (`CODCID`) e endereço.
- **Fotos**: qual campo é a principal, o formato e onde ficam as demais.
- **Código de barras**: EAN do produto e o da caixa (14 dígitos): quem gera.
- **Marca nativa** (`TGFMAR`) ainda vazia: até a carga, valem os nomes das marcas Wellmix.
- **Layout da embalagem**: segue texto em `AD_LAYOUTEMB`. (Mudou em 01/12/2026: é o código do layout em `AD_CODLAYOUT`; ver "Grupo, Cód. da Linha e Layout: buscar e cadastrar".)
- **Nunca provados pela API**: alterar produto, incluir caixas e a primeira inclusão com o usuário do portal. O técnico pede o primeiro teste com `ATIVO` N e `AD_VOLGUARANI` N; o portal manda S nos dois.
- **Nenhum produto foi incluído com o de-para antigo**: a única tentativa (27/11) foi recusada pelo Sankhya por falta do CST do IPI (conferido em `process_events` em 29/11).

## Ajustes do formulário depois do primeiro envio (dono, 29/11/2026)

O primeiro produto incluído pela tela (CODPROD 25267, código Wellmix WX25267, gerado pelo Sankhya) foi sem a caixa master, o gerente de produto e o tipo de alimentação. O que mudou:

- **Multi-seleção**: os escolhidos ficam dentro do campo, antes da busca (`MultiField`).
- **Gravar de novo altera**: com o CODPROD, "Gravar e enviar" altera o produto, a caixa que já existe (pela chave) e as sub-abas (inclui e tira).
- **Opções fixas do Sankhya** (gerente de produto, tipos de alimentação e de pilha, situação da embalagem): só as opções da lista aparecem; o valor que o processo traz vira o código (pelo nome ou pelo começo dele, "Well" → WELLINGTON RODRIGUES) e o que não é opção sai (`normalizeOptions`).
- **Obrigatórios**: asterisco vermelho e o campo vazio em amarelo (dono, 24/12/2026), que volta ao normal ao preencher (`RequiredWatcher`). Sempre: descrição, grupo, marca, gerente de produto, unidade, peso bruto, peças da caixa master e NCM. Conforme o que foi preenchido (`REQUIRED_IF`): as três medidas da caixa só com as peças da caixa (master e inner), o tipo e a quantidade de pilha só com o tipo de alimentação (produto e acessório) e o motivo só no descontinuado. Com o envio ao Sankhya ligado, faltando obrigatório o portal recusa antes de criar o produto.
- **CBM saiu** (master e inner): o Sankhya calcula pelas três medidas. O CBM do produto no portal e o M3 da peça saem das medidas da master.
- **Tamanho dos campos**: grade de 12 colunas, de 4 a 6 campos por linha, cada um do tamanho do seu conteúdo; correlatos na mesma linha (`FIELD_SPAN`, `ROW_START`). Gerente, sazonalidade, hotsell e combate numa linha.
- **Rascunho gravado vale sozinho**: o campo que a pessoa esvaziou não volta com o valor do processo.
- **Saíram da tela** o quadro "Produto" (associar a um produto do catálogo e CODPROD à mão) e as tabelas "Campos no Sankhya" e "Listas do Sankhya". "Liberar na vitrine" ficou no quadro do alto; as duas tabelas foram para `/app/product-registration/sankhya`, só do administrador (link na lista).
- **Fotos**: o produto nasce com a foto principal do item, a arte da Wellmix posta na Seleção (como foto de embalagem) e as outras fotos da linha do book. Antes ia só a principal. Fotos para o Sankhya continuam à espera do técnico.

## Cabeçalho, conversa com o GP e ordem dos blocos (dono, 30/11/2026)

Vale por cima do que está antes nesta tela (`/app/product-registration/<id>`):

- **Cabeçalho**: no canto superior direito, o **Gerente de Produto**, sem edição (`ManagerBox`, `_components/manager-chat.tsx`). Com o produto já cadastrado, o GP dele (`sankhyaRefs.AD_GP_RESPONSAVEL`; sem ele, o que foi no cadastro); sem o produto, quem travou o book (`booking_locks`, a trava do book ou a do tipo de item) e, com a trava já liberada, quem gravou a escolha na Seleção de itens (`registrationManager` em `src/lib/services/product-registration.ts`). O valor vai pela lista de GPs do Sankhya; nome fora dela aparece com o aviso, e o envio pede o GP como antes. O formulário não muda o GP: as gravações usam sempre o do cabeçalho (`forcedManager`). No canto inferior direito, as miniaturas das outras fotos do item (cada uma abre a galeria nela).
- **Conversa com o GP**: na coluna da direita, fixa acima de "É semelhante a algum do catálogo?" (`RegistrationChat`). As mensagens ficam em `supplier_requests.registrationChat` (coluna nova, jsonb); quem escreve avisa só no portal o GP ou, quando é o GP, quem já escreveu e quem gravou o cadastro (`postRegistrationChat`, `registrationChatAction`). Quem cadastra é o time de cadastro de produtos; o GP trabalhou o book até deixá-lo pronto e só tira as dúvidas: ele abre a tela sem ter a tela Cadastrar produto, só para consultar (campos travados, sem botões, sem o "semelhante" e sem liberar a vitrine; aviso `productRegistration.readOnly`) e responder na conversa (`RegistrationContext.readOnly`, `canRegister`). Outras pessoas da Wellmix sem a tela continuam sem acesso.
- **Ordem dos blocos** (`REGISTRATION_SECTIONS`): Identificação (Código Wellmix, Código Sankhya = CODPROD só leitura, SKU na Factory/Supplier, descrições, marcas, Grupo e linha, sazonalidade, hotsell, combate; "Descrição complementar" virou **Descrição B2C**), Medidas e pesos (com as caixas master e inner), Características, Alimentação, Certificações, Embalagem, Fiscal, Informações adicionais e Supplier e Factory. "Situação" (descontinuado, solicita compra, catálogo, MAPA, dumping...) fica logo depois de Características (dono, 30/11/2026). As colunas do Sankhya de cada campo não mudaram.
- **Unidades fixas**: "Unidade de venda/fatura" (CODVOL) e "Unid. compra" (CODVOLCOMPRA) saíram do formulário e vão sempre "UN - UNIDADE" (`fixed` no campo; `cleanValues` grava assim).

### Quem faz o quê (dono, 01/12/2026)

- **GP (Gerente de produto)**: dono do book. Vê e faz tudo do book (travar, destravar, trabalhar os itens e a Seleção). Não cadastra: no padrão do código, a função Gerente de produto não tem mais a tela Cadastrar produto (`FUNCTION_SCREENS.product_manager`). Abre o cadastro do item dele só para consultar e responder na conversa, com os campos acinzentados.
- **Cadastro (time de cadastro de produtos)**: cadastra. Tem a tela Cadastrar produto e não tem mais a tela Book no padrão (`FUNCTION_SCREENS.catalog`): não edita nem trabalha books.
- No cabeçalho do cadastro, os atalhos (consulta, book e produto) aparecem só para quem abre a tela de destino; sem a tela, o produto aparece como texto.
- **Comprador**: ~~não cadastra (dono, 01/12/2026)~~. **Cadastra (dono, 04/12/2026, corrige a de 01/12/2026: "a decisão anterior foi errada, o comprador cadastra produto")**: a tela Cadastrar produto voltou para o Comprador no padrão do código (`FUNCTION_SCREENS.buyer`) e na função gravada em produção (Equipe → Funções e acessos). Com a fase 1 do go-live, a área Cadastrar produto já está liberada.
- **Planejamento**: não cadastra (dono, 01/12/2026). O padrão do código já não tinha a tela; em produção ela vinha herdada da Cotação e foi tirada.
- Em produção valem as funções gravadas em Equipe → Funções e acessos. Antes, o Gerente de produto e o Comprador herdavam o Cadastrar produto pela Cotação (`SCREEN_PARENT`) e o Cadastro tinha o Book. Aplicado em 01/12/2026 (a pedido do dono), só nessas três funções e só nessas telas: Comprador e Gerente de produto sem o Cadastrar produto; Cadastro com o Cadastrar produto e sem o Book. As três passaram a ter a lista de telas conhecidas (`knownScreens`), para não herdarem de novo. Na mesma data, também o Planejamento (sem o Cadastrar produto, com `knownScreens`). As diretorias continuam com o Cadastrar produto.

## Grupo, Cód. da Linha e Layout: buscar e cadastrar (dono, 01/12/2026)

Os três campos vêm do Sankhya e, quando falta a opção, quem cadastra cria ali mesmo, sem sair da tela. As APIs são as que a consultoria do Sankhya passou em 01/12/2026 ("Wellmix: APIs para o portal"), testadas por ela em produção com o usuário da consultoria; falta o teste com o usuário do portal.

### Na tela do produto

- A busca de Grupo, Cód. da Linha e Layout da embalagem tem, no fim da lista, a opção **"Criar novo grupo"** (ou linha, ou layout), que vai mostrando o texto digitado ("Criar novo grupo “BONECAS DE PANO”"). Enter sem nenhuma opção achada abre o cadastro.
- A opção abre um modal com o nome já preenchido. O que foi digitado no formulário do produto não se perde: nada recarrega, e o recém-criado fica escolhido no campo.
- **Grupo**: Categoria (só escolhe, entre as da família do book; com uma só, ela já vem), Coleção e Sub grupo (escolhe um que existe ou cria, pelo mesmo "criar novo"). Com a Coleção nova, o Sub grupo também é novo. O modal mostra o caminho que será criado.
- **Cód. da Linha**: só o nome.
- **Layout da embalagem** (só em Layouts de embalagem desde 30/12/2026): nome e o PDF do layout (a Marca Wellmix saiu, dono, 30/12/2026) (pode ficar em branco). A lista começa vazia; por isso o campo abre a busca mesmo sem opções.
- Só aparece para quem cadastra (administrador ou a tela Cadastrar produto) e com o Sankhya aceitando inclusões (credencial e "execução no Sankhya" ligada; o layout não depende disso desde 02/01/2027). Sem isso, os campos seguem como antes.

### No Sankhya

| O quê         | Como                                                                                                                                                                                          |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cód. da Linha | `DatasetSP.save` na `AD_LINHA` (`LINHA`); o Sankhya numera e o `CODLINHA` volta na resposta                                                                                                   |
| Grupo         | o próximo código pela `VW_AD_PROXIMO_GRUPO_WELL` (`CODGRUPAI` = nível de cima) e `DatasetSP.save` na `GrupoProduto` (`CODGRUPOPROD`, `DESCRGRUPOPROD`, `CODGRUPAI`, `ANALITICO`, `ATIVO = S`) |
| Layout        | `DatasetSP.save` na `AD_LAYOUTS` (`DESCRICAO`, `LINK`, `ATIVO = S`); o Sankhya numera                                                                                                         |

- Os nomes vão em maiúsculas, como o Sankhya guarda. O do grupo tem até 30 letras.
- `ANALITICO` = S só no grupo (último nível); Coleção e Sub grupo vão com N. Se a view disser o contrário para o nível escolhido, nada é criado e a tela avisa.
- Categoria nova (primeiro nível) não entra pela API: pedir à Wellmix.
- Nível "novo" com o nome de um que já existe ali usa o que existe. Grupo, linha ou layout com nome repetido não é criado.
- O grupo novo ganha na hora a linha do portal (`product_lines`, como na carga) e fica em `sankhya.createdGroups`, para aparecer em todas as instâncias antes de a árvore guardada (30 min) ser lida de novo. A linha e o layout novos entram na cópia das listas (`sankhya.productLookups`).
- Cada inclusão fica na Auditoria (`sankhya_registry.group`, `.line`, `.layout`).
- O **Layout da embalagem** do produto deixou de ser texto (`AD_LAYOUTEMB`): é o código do layout, enviado em `AD_CODLAYOUT`. O texto que já estava em rascunhos fica só como nome (`layoutCodeOnly`) e nunca vai como código; quem cadastra escolhe ou cria o layout.

### PDF do layout (dono, 02/12/2026; vale por cima da versão de 01/12)

- No lugar do link digitado, quem cadastra envia o **PDF do layout**. O arquivo fica no armazenamento privado do portal (bucket `arquivos`), registrado como documento interno.
- O link gravado no Sankhya (`AD_LAYOUTS.LINK`) é o endereço do portal que abre o arquivo: `<portal>/api/files/<id do documento>`. Só abre com login do portal, da equipe da Wellmix. Sem login, o navegador vai para a entrada e, depois dela, abre o PDF.
- Nada fica público. A versão de 01/12/2026 punha os PDFs num bucket público (`layouts`); o dono não quis, e o bucket nem chegou a ser criado.
- O navegador sobe o arquivo direto por um link assinado (passa do limite da Vercel); o servidor confere que é PDF antes de incluir o layout. Só no portal publicado (modo Supabase).
- Alternativa em aberto: guardar o arquivo dentro do Sankhya (base64). Depende de a consultoria criar um campo de arquivo na `AD_LAYOUTS` e dizer como enviar.
- Código: `src/lib/services/layout-files.ts`, `signLayoutFileAction`, a volta pelo login em `src/app/api/files/[id]/route.ts`.

### Layouts de embalagem

Pedido do dono, 02/01/2027: "não faz mais sentido a hierarquia de manual de identidade visual, ela é o campo do layout que mora o arquivo". O manual deixou de ser um nível acima dos layouts (30/12/2026): é o PDF do próprio layout.

- **A tela** (`/app/registry/layout`, no menu "Layouts de embalagem") é uma tabela só, com busca e ordem por qualquer coluna: Código, Layout, Manual de identidade visual (abre o PDF), Situação e Ações.
- **Situação**: o toggle ativa e desativa o layout no Sankhya (`AD_LAYOUTS.ATIVO`). O inativo deixa de ser oferecido no produto; quem já o usa continua com ele. O layout que ainda não está no Sankhya mostra o aviso e o "Enviar ao Sankhya" no lugar do toggle.
- **Ações**: o lápis troca o nome ou o PDF, no Sankhya e no portal, e mostra o histórico (quem, quando, o antes e o depois, com o PDF anterior). O histórico sai da Auditoria (entidade `packaging_layout`) e começa em 02/01/2027.
- **Quem abre e muda**: a tela de acesso própria `visualIdentity`, de fábrica só na função Designer (o Marketing) e no administrador. O administrador muda em Funções e acessos.
- **A agência** abre o manual no quadro "Material para a arte" do Artwork pronto e na foto comercial, pelo layout do Cadastrar produto ou, sem ele, o da ficha ou o do Sankhya (`productManual`, `sankhyaLayout`). O arquivo segue interno: abre pelo trabalho, como as fotos (docs/AGENCY_POOL.md).
- **O que saiu**: os quadros por manual, criar e excluir manual e escolher o manual do layout. A tabela `identity_manuals` ficou no banco, vazia e sem uso.
- Código: `src/app/app/registry/[kind]/_components/layouts.tsx`, `updateLayout`, `setLayoutActive` e `layoutHistory` em `src/lib/services/sankhya-registry.ts`, `src/lib/services/layout-manual.ts`. Testes: `tests/unit/sankhya-registry.test.ts`, `tests/unit/layout-manual.test.ts`, `tests/unit/agency-work.test.ts`, `tests/e2e/layouts.spec.ts`.

### Layout que o Sankhya ainda não tem

Pedido do dono, 02/01/2027: "mesmo que não se crie no Sankhya devemos ser capazes de criar no portal, e na tabela fica o aviso que não está sincronizado com o Sankhya".

- `createLayout` grava a linha em `packaging_layouts` e envia em seguida (`sendLayout`). A falha fica em `syncError`; sem `sankhyaCode`, a linha aparece na tela como não sincronizada.
- Nova tentativa: o botão da linha (`retryLayoutSyncAction`) ou a rodada de hora em hora (`pushPendingLayouts`, em `/api/jobs/registration-fields`). Antes de incluir, procura no Sankhya um layout ativo com o mesmo nome e usa o código dele, para não duplicar. Duas tentativas do mesmo layout ficam a pelo menos 2 minutos uma da outra.
- Na visão por perfil nada se grava, nem no portal: a tela diz para sair da visão (docs/PROFILE_VIEW.md).

### Em Cadastros

Três telas novas, depois de Materiais: **Grupos de produto**, **Cód. da Linha** e **Layouts de embalagem** (`/app/registry/group`, `/line` e `/layout`). Cada uma mostra o que o Sankhya tem (busca, "Atualizar do Sankhya") e o botão de criar, com o mesmo modal. Sem atalhos de uma para a outra no alto da tela: cada uma se abre pelo menu (dono, 01/12/2026). Vê quem abre Produtos; cria quem cadastra (os layouts, só o Marketing, desde 30/12/2026).

A antiga tela **Linhas** (`/app/lines`) não era o Cód. da Linha: as linhas do portal são os grupos do último nível do Sankhya. Elas nascem na carga e quando um grupo é escolhido ou criado. Desde 03/12/2026 (dono, "Regras pela Família"; docs/PARTNER_FAMILIES.md) a tela saiu: as regras (checklist, certificações, IA, agência e divisão) ficam na família, em Cadastros → Famílias (Categoria), e as três tabelas daqui usam a tabela padrão, com todas as linhas.

Código: `src/lib/sankhya-registry.ts`, `src/lib/services/sankhya-registry.ts`, `src/app/app/actions/sankhya-registry.ts`, `src/components/registry-create.tsx`, a opção `create` do `SearchPicker`, `src/app/app/registry/[kind]/page.tsx`.

Uma informação por coluna (dono, 06/12/2026; docs/FLOW_MENU.md, "Tabelas dos passos", regra 1): em Grupos de produto, o código e o nome do Sub grupo, da Coleção e da Categoria saíram do "código - nome" numa célula só e viraram colunas separadas (Cód. sub grupo | Sub grupo | Cód. coleção | Coleção | Cód. categoria | Categoria); em Layouts de embalagem, Cód. marca | Marca Wellmix. Sem valor, "—".

### Ainda não confirmado

- O teste das três inclusões com o usuário do portal (a consultoria testou com o dela).
- O que a `VW_AD_PROXIMO_GRUPO_WELL` devolve em `ANALITICO` para cada nível (o portal espera S abaixo de um Sub grupo e N acima).
- Se o `AD_CODLAYOUT` já está na tela do produto no Sankhya: campo fora do dicionário não é enviado.

## Folha do pedido: DUN, embalagem, EAN e LI (dono, 06/12/2026)

Para a folha do contrato ter tudo antes da assinatura (docs/ORDER_SIGNATURE.md, seção 2e):

- **DUN-14 da caixa master** e **DUN-14 da caixa inner**: campos novos no bloco Embalagem, só do portal (não vão ao Sankhya); no Cadastrar, vão ao produto (`products.dun14Master`/`dun14Inner`, só dígitos).
- **Medidas da embalagem individual** (altura, largura e profundidade, que já iam ao Sankhya): vão também ao produto do portal (`products.packHeightCm`/`packWidthCm`/`packLengthCm`).
- **EAN**: lido do Sankhya na inclusão, junto com o código Wellmix (`readSku` lê `REFFORN` e `REFERENCIA`); nada novo é enviado.
- **LI**: a escolhida na Mesa do NCM para o item do book vai ao produto (`products.importLicense`).

## Lista por consulta e uma informação por coluna (dono, 06/12/2026)

Duas propostas aprovadas pelo dono, pela regra "lista → consulta → produtos → produto" de docs/FLOW_MENU.md ("Pedido, depois produto" e "Regras de consistência de cada tela"):

1. **Uma linha por consulta.** `/app/product-registration` lista as consultas de onde os produtos vieram (a solicitação ao fornecedor; os produtos abertos juntos têm o mesmo `batchId`, a antiga sem ele é a própria solicitação: `registrationInquiryKey`). Colunas: Consulta (nº, fixo) | Fornecedor (fixo) | Origem (Book nº, com o link, ou Cotação de compra) | Produtos | Cadastrados (x de y) | Completude média (a soma dos campos preenchidos dos produtos em aberto) | O que mais falta (o obrigatório que mais falta) | Próxima ação (a mais urgente, com quantos produtos) | Com quem está | Prazo (data) | Situação do prazo. Mesmo com um produto só, a consulta aparece (a mesma regra em toda linha). As abas: "A cadastrar" com as consultas que têm algum produto em aberto e "Cadastrados" com as que já estão todas cadastradas; os cards do passo continuam no alto, contando produtos. `registrationInquiries`, `registrationOverview(..., { inquiry })` em `src/lib/services/product-registration.ts`.
2. **Produtos da consulta:** `/app/product-registration?consulta=<chave>` (a chave aceita também o id de qualquer solicitação da consulta) mostra o cabeçalho da consulta (voltar, nº, fornecedor, cadastrados x de y, "Abrir a consulta") e a tabela dos produtos dela, em aberto e cadastrados; cada produto abre o cadastro de sempre (`/app/product-registration/<id>`, sem mudança). Os links que já levavam a um produto (Consulta, pendência `product_registration`, ficha do produto, conversa com o GP) continuam indo direto ao produto.
3. **Uma informação por coluna na tabela dos produtos.** Antes: Produto (nome + código · variação), O que falta (obrigatórios + "N campos em branco"), Responsável (nome + papel), Prazo (selo + data). Agora: Produto | Código | Variação; O que falta (os obrigatórios que faltam, por nome) | Faltam (nº) | Em branco (nº); Responsável | Papel (Último rascunho ou GP do book); Prazo (data) | Situação do prazo (selo). Entrou a **Próxima ação** (`registrationNextAction`): Completar o cadastro (falta obrigatório), Cadastrar o produto, Enviar ao Sankhya ou Esperar a amostra.

Testes: `tests/unit/product-registration.test.ts` (a linha da consulta e o nível da consulta) e `tests/e2e/purchase-strategy.spec.ts` (abre a consulta antes do produto; `data-registration-inquiry`, `data-registration-inquiry-requests`, `data-registration-inquiry-open`).

## Perguntas do memorial de certificação (dono, 06/12/2026)

A certificadora precisa de dados que o Sankhya não tem (docs/CERTIFICATION.md, "Memorial de certificação por produto"). O dono decidiu perguntar já no cadastro, para o memorial do pedido nascer completo. Na seção **Certificações** entram as perguntas do memorial (`MEMORIAL_QUESTIONS`, campos `cm*`): restrição de faixa etária, possui EVA, pó/pasta/líquido/gel, cordão, ímã, pilha inclusa, laser, grampo, saco plástico, fecho metálico, material exterior (pelúcia), enchimento, costura e fixação de componentes.

- Só no portal (`portalOnly`): não vão ao Sankhya.
- O Sim/Não começa em branco ("—"): sem resposta, o memorial continua pedindo a resposta no passo Certificação; nunca vira "Não" sozinho.
- Não são obrigatórias para cadastrar e não contam na completude do cadastro (`memorial` no campo).
- O memorial do pedido lê as respostas pelo mesmo id, com a origem "Cadastrar produto".

## O cadastro não espera a amostra; arte à vista (dono, 10/12/2026)

Vale por cima das linhas acima que falam de "Esperando a amostra" (situação, pendência, prazo e card).

- **Aprovado pela Wellmix, é para cadastrar**, com ou sem "Necessita amostragem" e com a amostra ainda pendente: a situação é **A cadastrar** (`registrationState` não devolve mais `waiting_sample`; o valor fica no tipo e nos rótulos), a pendência "Cadastrar o produto" nasce na aprovação e acende o contador do menu, e o prazo corre da aprovação da cotação. Criar ou associar o produto também não espera a amostra (`supplier-request-product.ts` sem a trava `request_product_sampling_pending`).
- ~~A amostra continua travando o pedido de compra~~ (corrigido pelo dono no mesmo dia): **aprovado pela Wellmix, o pedido de compra também não espera a amostra**. A aprovação mostra que o GP ficou satisfeito sem ela, mesmo que a marca "Necessita amostragem" tenha ficado esquecida. `samplingApproved` (`src/lib/supplier-request-sampling.ts`) é verdadeiro para todo item aprovado: Criar pedido da Consulta (`inquiryItemState`), `listPurchaseCandidates` e o estado "pronto para pedido" (`requestOrderState`). Na mesma data o dono decidiu que a aprovação fecha a amostragem (docs/SUPPLIER_SAMPLING.md, "A aprovação fecha a amostragem").
- **Arte da Wellmix ao lado da foto** no cabeçalho do produto (`RegistrationContext.artDocumentId` = `supplier_requests.variant.artDocumentId`, a arte do SKU gravada na Seleção de itens; `data-registration-art`), com o mesmo tamanho e ampliação da foto principal.

Testes: `tests/unit/product-registration.test.ts` (A cadastrar e pendência com a amostra pendente) e `tests/unit/supplier-request-sampling.test.ts` (produto antes da amostra; o pedido de compra só depois).

## Itens do book: a relação vem da Seleção (dono, 10/12/2026)

A relação de um item de book com outros itens de books é decidida na Seleção de itens. No Cadastrar produto, o quadro "Itens do book ligados ao produto" só aparece quando a Seleção juntou outros itens ao escolhido (alternativas, grupo comparado ou bloco), e eles já vêm marcados. Escolhido sozinho, nada é perguntado de novo: os itens com o mesmo código da fábrica em outros books deixaram de ser sugeridos. Fica só o botão discreto **Ligar outro item do book** (`data-registration-item-link`, `?itens=1`), que abre a busca nos books (`?iq=`, `data-registration-item-search`; o campo fica no cadastro e envia pelo formulário de busca `registration-item-search`); o achado entra desmarcado e o usuário marca o que é o mesmo produto.

Correção (dono, 10/12/2026): só a comparação viva da Seleção junta itens; estar na mesma consulta nunca junta (cada item da consulta é um produto, com quantidade e arte próprias). As alternativas de uma solicitação cancelada ou recusada do mesmo item (a de uma escolha que a Seleção já trocou) deixaram de entrar no quadro (`selectionItemIds`).

## Produto pai e produtos filhos (variações; dono, 11/12/2026)

Pedido do dono: um produto da consulta pode ter várias variações. No cadastro,
preenche-se o produto pai uma vez e, ao enviar ao Sankhya, cada variação vira
um produto filho, com o nome da variação em "Cores solicitadas" e o Pantone
dela em "Pantone". O que a Seleção não trouxe aparece para preencher em cada
variação.

- **Quem é pai de quem.** As solicitações aprovadas da mesma consulta, do mesmo
  item do book e da mesma embalagem, uma por variação (`variantFamily`,
  `src/lib/services/product-registration.ts`). Com duas ou mais, o cadastro de
  qualquer uma abre o do pai (`RegistrationContext.variants`); a lista mostra
  "Produto pai: N variações" na coluna Variação. Embalagens diferentes do mesmo
  item continuam produtos separados (caixa, pesos e medidas mudam).
- **A tela.** O formulário é o do pai: a descrição sem a variação
  (`parentDescription`) e sem os campos Cores solicitadas e Pantone
  (`FormExtras.hiddenFields`). Abaixo, o quadro "Variações: produtos filhos"
  (`_components/variant-family.tsx`) com uma linha por variação: a consulta, a
  variação (e o Pantone da Seleção), a descrição que o filho terá, a cor
  solicitada, o Pantone e o produto/CODPROD. Os dois campos vêm da variação e
  do Pantone da Seleção, achados nas listas do Sankhya (`matchMultiNames`; o
  Pantone "286 C" acha "PANTONE 286 C"). Quando os dois já estão na lista, a
  linha só mostra; quando falta um deles, abrem os dois campos de lista
  (`f.var.<solicitação>.requestedColor` e `.pantone`). "Cadastrar cada
  variação separada" (`?single=1`) volta ao cadastro de um produto só, como
  antes.
- **Gravar.** O rascunho do pai vai para cada filho (`saveRegistrationDraft`
  com `family`), cada um com a cor solicitada e o Pantone dele (`childValues`).
- **Cadastrar e enviar.** "Cadastrar os N produtos" (ou "Gravar e enviar os N
  produtos ao Sankhya", quando todos já têm produto) chama `registerFamily`:
  para cada variação, cria o produto no portal (ou altera o que já existe) e
  inclui/altera no Sankhya, um depois do outro, com a descrição do pai e a
  variação no fim ("CANECA - AZUL", `variationDescription`; sem repetir quando
  a descrição já tem a variação). O rascunho guarda a descrição do pai. Um
  envio que falha não desfaz os outros; o resultado é o pior deles.
- **Item do book.** O item do book fica ligado ao produto da primeira
  variação; as outras não são mais recusadas por "item já ligado a outro
  produto" (`siblingProductIds` em `createProductFromRequest`). Antes, a
  segunda variação do mesmo item não conseguia ser cadastrada.
- **Confirmado pelo dono (11/12/2026):** a descrição de cada filho leva a
  variação no fim, para os produtos não terem o mesmo nome no portal e no
  Sankhya.

### Pantone em texto aberto (dono, 11/12/2026; vale por cima)

O Pantone é o código da cor, não uma escolha numa lista. No Cadastrar produto (e na linha de cada variação do produto pai) ele virou um campo de texto aberto: quem cadastra digita "286 C" (vários separados por vírgula, ponto e vírgula ou "|"; o composto "231C+4975C" é um só), e a lista do Sankhya (`AD_PANTONES`, 1.121 registros em 11/12/2026, cadastrados à mão e repetidos) aparece só como sugestão (`<datalist>`, `free-text-field.tsx`). O campo grava só o texto (`pantone:name`).

No envio, no passo das sub-abas, cada Pantone digitado acha o código pela chave (`pantoneKey`: sem espaço, pontuação, maiúsculas e o prefixo "PANTONE"; "Pantone 286 C" = "286c"), primeiro na cópia da lista e depois no próprio Sankhya; o que não existir é incluído na `AD_PANTONES` (`DESCRICAO` em maiúsculas, o Sankhya numera) e ligado ao produto na `AD_PANTONEPROD` (`ensurePantone` em `src/lib/services/sankhya-registry.ts`, `resolveFreeText`, campo `freeText` em `src/lib/product-registration.ts`, auditoria `sankhya_registry.pantone`). O resultado do envio diz "Pantone novo no Sankhya: …". As cores solicitadas seguem na lista.

## Vídeo do item: assistir inteiro antes de cadastrar (dono, 11/12/2026)

O vídeo que o book traz em cada item (docs/BOOKING.md, "Vídeo do item") aparece no cabeçalho do Cadastrar produto, ao lado da Arte da Wellmix ("Vídeo do item", com "Assistido ✓" ou "Assistir antes de cadastrar"). Quando existe, assistir é atividade obrigatória.

- **Player sem controles** (pedido do dono): abre num modal só com Play e Pausa; sem barra para avançar, sem velocidade, sem tela cheia, sem baixar (`RegistrationVideo`, `src/app/app/product-registration/_components/registration-video.tsx`). Trocar de aba ou minimizar a janela pausa o vídeo.
- **Concluído só com o vídeo inteiro**: o player manda um sinal ao servidor de 5 em 5 segundos e a cada play ou pausa; o servidor soma o tempo tocando entre os sinais (`video_watches.playedMs`) e, no fim, só aceita se o tempo tocado cobre a duração (`enoughPlayed`: 90%, ou a duração menos um sinal). Pular para o fim não vale e volta ao início.
- **Aberto depois do fim**: terminado, a janela precisa ser fechada em até X segundos; aberta por mais tempo, não conta (quem deu o play e saiu do computador) e a tela pede "Assistir de novo". **Pausa** (resposta do dono, 11/12/2026): pausado, ou sem sinal (computador dormindo), por mais de X segundos, o vídeo volta ao início. X = Configurações → Book e consulta, "Vídeo do item no Cadastrar produto: segundos de pausa e depois do fim" (`videoWatchIdleSeconds`, padrão 30, de 5 a 600).
- **Um vídeo por vez por login** (resposta do dono, 11/12/2026): com um vídeo tocando (outra aba, outro computador), o novo não começa e a tela diz qual consulta está tocando; o outro que parou de mandar sinal libera sozinho em 20 segundos (`VIDEO_LOCK_TTL_MS`).
- **Quem assiste** (resposta do dono, 11/12/2026): quem cadastra. O "Cadastrar produto" só sai para o login que assistiu o vídeo atual do item (recusa `registration_video_unwatched`); outra pessoa do Cadastro assiste também. O GP, que só consulta, pode assistir sem exigência. Trocado o vídeo no book, o novo precisa ser assistido.
- **Nas Pendências** (dono, 11/12/2026): enquanto o login que cadastra não assistiu o vídeo atual de um item a cadastrar, ele tem a pendência "Assistir o vídeo do item: consulta nº N" (tipo `product_registration_video`, grupo "Vídeo do item a assistir", no passo Cadastrar produto do menu, ao lado da de cadastrar), que leva à tela do item e some quando ele assiste ou o produto é cadastrado (`registrationTaskDrafts`).
- **Onde fica**: cada abertura é uma linha de `video_watches` (aberto, tocando, pausado, terminado, `done` = assistido, `expired` = aberto demais depois do fim, `closed` = fechado antes do fim); regras em `src/lib/video-watch.ts`, banco em `src/lib/services/video-watch.ts`, ações em `src/app/app/actions/video-watch.ts`. Fechar a aba do navegador no lugar da janela do vídeo não conclui.

## Medidas da master, DUN-14 e o bloco Embalagem (dono, 11/12/2026; vale por cima)

Pedido do dono: "Os campos altura, largura e profundidade da master saem do formulário para serem preenchidos apenas na etapa de Inspeção"; "os DUN-14 da caixa master ou inner não são cadastrados no formulário, são informações geradas pelo Sankhya"; "o bloco Embalagem deve ficar imediatamente depois de Medidas e peso; tipo de embalagem e as quantidades de peças já foram registrados na seleção do item".

- **Medidas da master** (`masterHeight`/`masterWidth`/`masterDepth`): marca `inspectionOnly` no catálogo. Fora da tela, do rascunho (`cleanValues`), dos obrigatórios (saíram do `REQUIRED_IF`), da completude e do semelhante. As peças por caixa master continuam no formulário.
  - O M3 da peça, que o Sankhya exige na inclusão, sai da embalagem individual (altura, largura e profundidade da embalagem, no bloco Embalagem); sem ela, a inclusão aponta esses três campos.
  - A caixa master (TGFVOA CX) não vai mais no cadastro: pela regra do técnico ela só nasce com as três medidas. Nasce na validação do Relatório de inspeção (docs/INSPECTION_SHEET.md, seção 7).
- **DUN-14 da master e da inner** (`dunMaster`/`dunInner`): campos `generated`, só mostrados (o do produto, `products.dun14Master`/`dun14Inner`), nunca digitados nem gravados pelo formulário. Hoje o portal os recebe do Relatório de inspeção; a leitura do Sankhya depois da inclusão espera o técnico dizer em que campo o Sankhya grava o DUN gerado.
- **Ordem dos blocos**: Identificação, Medidas e pesos, **Embalagem**, Características, Situação, Alimentação, Certificações, Fiscal, Informações adicionais e Supplier e Factory.
- **Tipo de embalagem e peças na embalagem** vêm da Seleção: o tipo pelo nome do book (a lista do Sankhya acha o código), e as peças na embalagem pela embalagem escolhida (`supplier_requests.variant.units`; a unitária é 1).
- **Peças no display** (correção do dono, 11/12/2026): a Seleção passa a registrar, no quadro de embalagens do item, o campo "Peças no display" (`selection_groups.packing.display`, inteiro; vazio = sem display). Ele vai em cada item da Consulta (`supplier_requests.variant.display`) e chega preenchido no Cadastrar produto (Qtde de peças no display), que continua editável. Com o display preenchido, a escolha deixa de ser a combinação trivial (`trivialPacking`), como o Pantone.
- **DUN-14 pela API do produto** (dono, 11/12/2026): deveria vir na consulta do produto ao Sankhya. Enquanto não vier, fica como está: o portal recebe pelo Relatório de inspeção; quando a API trouxer o campo, a leitura entra junto com a do SKU e do EAN (`readSku`).

## DUN-14 pelo Sankhya (técnico do Sankhya, 15/12/2026; vale por cima)

O técnico explicou que criar o produto não gera o EAN das caixas. Primeiro o produto precisa da Referência (o EAN da unidade, `REFERENCIA`), que também não nasce na criação. Depois, o EAN de cada caixa é calculado pela `STP_CALCULA_EAN14`:

- A chamada é `ActionButtonsSP.executeSTP`, ação 21, entidade `VolumeAlternativo`, com o mesmo login de sempre e uma chamada por volume.
- O parâmetro `INICIO` é "1" na CX e "2" na IN e na C1.
- A resposta volta só com o status. O código se lê na consulta de produto (`EAN_CX`, `EAN_IN` e `EAN_C1` da `VW_AD_PRODUTO_WELL`).

No portal (`src/lib/integrations/sankhya-box-ean.ts`, `refreshBoxEans` em `sankhya-sync.ts`):

- **Cálculo**: calcula só a caixa que já existe no produto (TGFVOA) e ainda está sem EAN, e só com a Referência preenchida no Sankhya. Sem a Referência, não chama, porque o código sairia em branco, e registra o motivo. Roda em dois momentos:
  - no fim do envio do Cadastrar produto;
  - depois que a validação do Relatório de inspeção leva a caixa ao Sankhya (`syncProductCartons`), que vem logo depois do envio do EAN da unidade (`syncSoon`).
- **Leitura**: o que a consulta de produto traz vai para o produto: `EAN_CX` vira o DUN-14 da master (`products.dun14Master`) e `EAN_IN` (sem ele, `EAN_C1`) vira o da inner (`dun14Inner`).
- **Carga diária**: a carga dos produtos também lê `EAN_CX`, `EAN_IN` e `EAN_C1` da view (`boxEanFields`). O código vazio não apaga o que o portal tem.
- **Registro**: cada cálculo fica no registro da sincronização (`process_events`, `sync:product:update`).

## Cópia de teste só no portal (dono, 15/12/2026)

Pedido do dono: um produto igual ao que espera o Cadastrar produto e, dele, um pedido, os dois só no portal, sem o Sankhya, para seguir o fluxo e testar as etapas seguintes. **Não tira o item original da Consulta**: o trabalho feito até ali é real e continua pelo caminho normal do portal. A cópia será apagada depois dos testes.

- **Saiu em 24/12/2026** (dono: "para só usar o modo que criamos agora de testes"): botão, ação e serviço. No lugar, a Carga de teste (docs/CARGA_TESTE.md). O que segue é o que ainda vale para tudo o que tem `portalOnly`.
- Nada da cópia vai ao Sankhya: o envio do Cadastrar produto (`sendNow`, fica "off" com o motivo `portal_only`), o pedido de importação (`sendNote`, também o "Enviar ao Sankhya de novo"), a sincronização dos produtos e dos itens do pedido (`listPendingSync`, `syncSoon`, caixas), a nota genérica da assinatura, das regras de Processos e do adaptador recusam o que tem `portalOnly`. Teste: `tests/unit/portal-test-copy.test.ts`.
- Os avisos e as pendências da cópia seguem como os de um pedido de verdade (é o que se quer testar).
- Para apagar depois: os registros com `portalOnly = true` em `supplier_requests`, `products` e `orders`, e o que pende deles (itens, requisitos, marcos, documentos, conversas e a solicitação ligada ao pedido).
- **Apagada em 17/12/2026** (pedido do dono: "o pedido #10000001 e seus filhos foi uma criação falsa de teste"): os pedidos #10000001 a #10000006, as 6 solicitações deles, o item de consulta nº 3 e o produto "[TESTE] PORTA CONDIMENTO DE VIDRO", com itens, requisitos, marcos, resumos, fotos, ficha de compra, ligação ao fornecedor, histórico e avisos. Cópia de tudo no esquema `backup_testcopy_20261217` do Supabase. Os dois arquivos das fotos do produto de teste ficaram no armazenamento, sem nenhum registro apontando para eles.

Na tela (dono, 15/12/2026), os dois campos de DUN-14 mostram "Lido do Sankhya: EAN_CX" e "Lido do Sankhya: EAN_IN / EAN_C1" no lugar de "Só no portal" (`readFrom` do campo): o portal não envia o código, só o lê da consulta de produto.

## Medidas da peça e o M3; embalagem e caixas só na inspeção (dono, 15/12/2026; vale por cima)

Pergunta do dono: as medidas da embalagem estavam obrigatórias no cadastro. Respostas do dono no mesmo dia: "vamos colocar a altura, largura e comprimento do item e o Sankhya calcula o M3. E deixamos todas as caixas a serem configuradas as medidas no momento da inspeção"; o item é **a peça**, o **portal calcula o M3** e a **embalagem só na inspeção**.

- **Medidas da peça** (`height`/`width`/`depth`, produto sem embalagem, `AD_EMBALTURA`/`AD_EMBLARGURA`/`AD_EMBESPESSURA`): obrigatórias para enviar ao Sankhya (asterisco e campo vermelho).
- **M3 da peça** (`TGFPRO.M3`, que o Sankhya exige na inclusão, prova do técnico de 28/11/2026): o portal calcula altura × largura × profundidade da peça (`productM3`) e envia; sem as três, a inclusão aponta esses campos. Não há campo M3 na tela.
- **Embalagem individual** (`packHeight`/`packWidth`/`packDepth`) e **caixa inner** (`innerHeight`/`innerWidth`/`innerDepth`): `inspectionOnly`, como as da master desde 11/12/2026 (fora da tela, do rascunho, dos obrigatórios e da completude; saíram do `REQUIRED_IF`). As peças por caixa master e inner continuam no formulário.
- **Caixas no Sankhya**: nenhuma caixa vai na inclusão sem as três medidas; a inner e a master nascem (ou recebem as medidas) na validação do Relatório de inspeção (docs/INSPECTION_SHEET.md, seção 8).
- **Embalagem no Sankhya**: `ALTURA`/`LARGURA`/`ESPESSURA` do produto são da embalagem individual (técnico, 28/11/2026). A sincronização do produto (`productValues`) leva as da embalagem quando o produto as tem (vindas da inspeção); sem elas, as da peça, como antes.

## Próxima ação como botão (dono, 15/12/2026)

Na lista do Cadastrar produto, a coluna **Próxima ação** é um botão nas duas tabelas (a das consultas e a dos produtos de uma consulta):

- **Completar o cadastro** abre o cadastro do produto já no primeiro obrigatório que falta (`/app/product-registration/<id>#missing`): o `RequiredWatcher` rola até o campo amarelo e põe o cursor nele.
- **Cadastrar** e **Enviar ao Sankhya** abrem o cadastro do produto, onde está o botão.
- **Esperando a amostra** não é ação desta tela e fica sem botão.

Botão de verdade (vermelho no "Completar o cadastro", branco nos outros) e, na tabela dos produtos, a coluna logo depois de Situação, à vista num notebook de 1366 px sem rolar (dono, 15/12/2026; o E2E `booking-supplier-request` confere e fotografa nessa largura). Na tabela das consultas, o botão leva ao produto de prazo mais curto entre os que têm aquela ação (`RegistrationInquiryRow.nextRequestId`); o número entre parênteses continua dizendo quantos produtos da consulta estão nela.

## Cor da variação fora da lista do Sankhya (dono, 15/12/2026)

A cor solicitada de cada variação vem do nome digitado na Seleção (CEREJA, VERDE E AREIA…) e só vai ao Sankhya com o código da lista de cores (`AD_CORES`). Sem o mesmo nome na lista, o campo mostra "Do processo: …, fora da lista do Sankhya" e, para quem cria nas listas do Sankhya (`canCreateRegistry`, com a execução ligada), o botão **Incluir "<nome>" na lista de cores do Sankhya** (`createColorAction` → `createColor`): procura antes o mesmo nome na cópia do portal e no Sankhya ao vivo (achou: usa o que existe), senão inclui, põe na cópia do portal na hora (`appendLookupOption`) e registra em `audit_log` (`sankhya_registry.color`). A cor incluída já fica escolhida no campo. Vale no quadro "Variações: produtos filhos" e no campo de cores do produto sem variações. Também dentro da busca do campo (dono, 15/12/2026): ao digitar uma cor que não está na lista, a última opção é **+ Incluir "<DIGITADO>" na lista de cores do Sankhya**, que inclui e já escolhe.

## Rascunho automático (dono, 15/12/2026)

"Quando atualiza, sai e volta, estou perdendo os dados": o Cadastrar produto grava sozinho. A cada pausa de 1,5 s na digitação (também nas listas com busca, que mudam um campo escondido), ao esconder a aba, ao fechar a página e ao sair da tela pelo menu, o formulário inteiro vai para o mesmo rascunho do "Gravar rascunho" (`autosaveRegistrationAction` → `saveRegistrationDraft`, em `supplier_requests.registration`), sem recarregar; só grava quando os campos mudaram. No rodapé fixo, "Salvo automaticamente às HH:MM" (ou o aviso para usar "Gravar rascunho" se falhar). Como a tela abre com o rascunho, o que foi digitado volta. O texto digitado numa lista com busca e não escolhido (ex.: "As3421" no Grupo sem tocar numa opção) não é valor do campo e não é gravado. Não vale no modo só leitura do GP. Componente `_components/registration-autosave.tsx`; o E2E `booking-supplier-request` digita, espera o "Salvo" e confere depois de recarregar.

## Trava da Pre-order no cadastro (dono, 16/12/2026)

Quem cadastra os produtos de uma Pre-order fica com ela inteira e é quem cria o pedido (docs/INQUIRY_ORDER.md, seção 18.4).

- **Iniciar**: na tela do produto (`/app/product-registration/<id>`), o quadro "Cadastro desta Pre-order" tem o botão "Iniciar o cadastro desta Pre-order", só para quem tem a ação "Cadastrar produto" (de fábrica, o Analista e o Assistente de compras; docs/EQUIPE_ACESSOS.md, seção 18; o administrador não inicia). Abrir a tela não trava. Sem trava, o formulário do produto ainda não cadastrado é só leitura e o servidor recusa gravar (`registration_lock_start`).
- **Travada**: a trava fica em todos os itens da Pre-order (`supplier_requests.registrationLock`, `{ userId, lockedAt }`). Só quem travou grava o rascunho, usa o semelhante e cadastra os produtos (`lockGuard` em `saveRegistrationDraft`, `registerProduct`, `sendRegistration`, `registerFamily` e `applySimilarProduct`; os outros veem com quem está e recebem `registration_locked`). O produto já cadastrado (reenvio ao Sankhya, correções) não depende da trava.
- **Prazo**: cada produto tem as horas das Configurações → Book e consulta, "Prazo de cada produto no cadastro" (`registrationLockSlaHours`, padrão 4), contadas da trava ou de quando o produto ficou pronto (aprovação), o que vier depois (`lockDueAt`). Na lista do Cadastrar produto, o responsável é quem travou ("Com a Pre-order travada") e o prazo é esse. Sem trava, segue o prazo "Cadastro e fiscal" em dias.
- **Fim**: com todos os produtos aprovados da Pre-order cadastrados, a trava se solta sozinha (`activeLock`), mas quem travou continua sendo quem cria o pedido.
- **Liberar antes**: "Liberar a trava" para quem travou, o gestor dele (cadeia do "Responde a") e o administrador (`releaseRegistrationLock`).
- Regras puras em `src/lib/registration-lock.ts`; serviço em `src/lib/services/registration-lock.ts`; ação `registrationLockAction`; testes em `tests/unit/registration-lock.test.ts`.

## Linha de produto vem do book (dono, 17/12/2026)

O campo Cód. Linha (`productLine`, `AD_CODLINHA`) saiu da tela: a linha é escolhida ou criada na capa do book, obrigatória lá (docs/BOOKING.md, "Linha de produto na capa do book"), e o cadastro a leva em toda gravação e no envio (`fromBook`, `withBookLine`).

## Campos alterados fora da tela (dono, 18/12/2026)

O dono pediu que os 18 produtos do pedido 10000007 (Master control, entregas e amostras) tivessem o tipo de embalagem **4 - COLOR BOX**, como se estivesse no Cadastrar produto, e que isso fosse ao Sankhya (`AD_CODTIPOEMB`) e ao Packing do contrato.

- O valor fica no cadastro do produto (`supplier_requests.registration.values.packageType` = `"4"`), e `registration.pendingFields` lista os campos trocados fora da tela que ainda vão ao Sankhya.
- `pushPendingRegistrationFields` (`src/lib/services/product-registration.ts`), pela rota `/api/jobs/registration-fields` (de hora em hora, minuto 41, ou na hora com a chave do agendador), envia só esses campos, na alteração do produto (`pk` CODPROD), e limpa a lista; o resultado fica no cadastro (`sendStatus`/`sendDetail`) e em `process_events`. Execução desligada ou sem credencial: nada vai e a lista espera.
- O Packing da folha do pedido (PDF e Excel do contrato) passa a vir primeiro do tipo de embalagem do Cadastrar produto, pelo nome da lista do Sankhya (`AD_TIPOSEMBALAGEM`: "COLOR BOX"); sem ele, o da variação ou o da ficha de compra, como antes (`src/lib/services/order-sheet.ts`).

## Características na ficha do produto (dono, 18/12/2026)

O dono pediu o quadro **Características** na ficha do produto (`/app/products/<id>`, aba Cadastro), no espaço em branco abaixo de "Fornecedores e negociação", para atualizar as características também por ali, e escolheu (18/12/2026) **ler e gravar no Sankhya** e **com as cores e o Pantone, igual ao Cadastrar produto**.

- **O quadro:** os mesmos campos do bloco Características do Cadastrar produto (seção `features` de `REGISTRATION_FIELDS`: som, luz, movimento, roda livre, fricção, à corda, bate e volta, controle remoto, faixa etária, composição, cores solicitadas, Pantone, sortimento, capacidade, lava-louças, forno e micro-ondas), com as mesmas listas do Sankhya, em grade compacta na coluna da direita (`CompactRegistrationFields`, `src/app/app/product-registration/_components/registration-form.tsx`). Só a Wellmix o vê; o Novo produto não o tem (o produto ainda não existe no Sankhya).
- **Leitura na hora:** ao abrir a ficha, o quadro lê o produto no Sankhya pelo CODPROD (`readProductFeatures`, `src/lib/services/product-features.ts`): as colunas do bloco na TGFPRO (pelo dicionário e o de-para do administrador, `resolveColumns`) e as sub-abas `AD_COMPOSICAOPROD`, `AD_CORPROD` e `AD_PANTONEPROD`, com os nomes pelas listas (`registrationLookups`). Carrega à parte (`Suspense`): a ficha não espera o Sankhya. O portal não guarda cópia: o Sankhya é a fonte.
- **Só aviso, sem formulário,** quando não dá para ler: produto só do portal ou integração desligada (`off`), produto sem CODPROD (`no_code`) ou o Sankhya sem resposta ou sem o produto (`error`, com o motivo). Sem o formulário, o "Salvar ficha" não manda nada ao Sankhya e nada é apagado lá.
- **Gravação pelo "Salvar ficha":** vai ao Sankhya só o que mudou neste quadro em relação ao que foi lido (`featureChanges`, `src/lib/product-features.ts`): Sim/Não com o "Não" como padrão, número pelo valor ("3" = "3,0"), listas pelo conjunto dos códigos e o Pantone pelo texto normalizado. As colunas trocadas vão numa alteração da TGFPRO (`Produto`, chave CODPROD; campo esvaziado vai em branco) e as sub-abas pela diferença (inclui o que entrou, tira o que saiu); o Pantone digitado acha o código pela chave ou é incluído na `AD_PANTONES` (`ensurePantone`), como no Cadastrar produto. Nada mudou no quadro: nenhuma chamada ao Sankhya.
- **Antes da ficha:** o envio ao Sankhya vem depois de ler e conferir a ficha inteira e antes de gravar no portal (`updateProductSheetAction`, campos `features.on` e `features.base`); se falhar, nada da ficha é gravado e a tela mostra o motivo (`product_features_failed`, `_off`, `_no_code`). Registro em `audit` (`product.features`).
- **O digitado não se perde:** o rascunho da tela devolve os campos da ficha, mas o quadro chega depois dele (lido do Sankhya à parte). Por isso, no começo de cada "Salvar ficha", o que mudou no quadro fica guardado por login e produto (`form_drafts`, chave `features:<produto>`; `rememberTypedFeatures`, `typedFeatureValues`) e é apagado quando o Sankhya grava (`forgetTypedFeatures`). Na tela do erro (`?error=`, até 30 minutos), o quadro mostra o digitado por cima do que está no Sankhya, com o aviso "O que você mudou neste quadro ainda não foi para o Sankhya" (`typedFeaturesDraft`, `data-product-features-typed`); a base continua a do Sankhya, e o próximo "Salvar ficha" manda o digitado. A visão por perfil não guarda nem lê.
- **Quem pode:** quem salva a ficha (Wellmix com a tela Produtos); a visão por perfil só consulta (`ProfileViewReadonlyError`). "Criar nova cor" na lista de cores só para quem cadastra no Sankhya (`canCreateRegistry`), como no Cadastrar produto.
- **Material, Cor e Pantone só aqui** (dono, 22/12/2026): saíram do quadro Produto da ficha, onde repetiam Composição, Cores solicitadas e Pantone. Ao salvar, os nomes do quadro também ficam em `products.material`, `color` e `pantone` (`featureLook`, `src/lib/product-features.ts`), que a especificação, a folha do pedido e o briefing da arte leem; campo vazio desde antes não apaga o do portal, esvaziado agora limpa. Sem o Sankhya no ar, o portal fica como estava. Continuam no quadro Produto só onde Características não tem o que ler: o Novo produto e o produto sem CODPROD ou só do portal.
- **Capacidade num campo só** (dono, 23/12/2026): havia dois, a Capacidade Volumétrica deste quadro (Sankhya, `AD_CAPACIDADEVOL`) e a Capacidade (ml) da Ficha mestre (só no portal). Ficou a deste quadro; a da Ficha mestre saiu da tela do produto com código do Sankhya. O "Salvar ficha" grava no Sankhya e passa o valor para `purchase_sheets.capacityMl` (`featureCapacity`, `capacityMlOf`: "80ML" e "80" são 80; "1,8L" é 1800), de onde sai a especificação, que acompanha o que se digita. Trocada para algo que não é volume ("500G") ou esvaziada, a da ficha também esvazia. Sem mexer no campo, a ficha com valor fica como está e a vazia é preenchida. O Cadastrar produto também leva a capacidade do formulário à ficha (antes ficava a do book, mesmo corrigida ali).
- **Testes:** `tests/unit/product-features.test.ts` (regras, leitura, gravação e o rascunho do digitado, com o Sankhya simulado) e `tests/e2e/product-features.spec.ts` (o lugar do quadro e o aviso sem o Sankhya). Conferido também na tela, com um Sankhya simulado só na máquina de teste (18/12/2026): salvar sem mexer não chama a gravação; com mudanças, vai só o que mudou (TGFPRO, sub-abas e o Pantone novo); com a gravação recusada e a leitura lenta, nada da ficha é salvo e o digitado volta ao quadro.

## Layout da embalagem na ficha do produto (dono, 02/01/2027)

Pedido do dono: "no cadastro do produto, tem que ser possível o usuário editar o Layout que o produto está vinculado". O Cadastrar produto já deixava escolher, mas a ficha (`/app/products/<id>`) não mostrava o campo, e o produto que veio do Sankhya não passa pelo Cadastrar produto.

- **O quadro "Layout da embalagem"** fica na aba Cadastro, acima de Características, com a mesma leitura e a mesma gravação dele (`LAYOUT_FIELDS`, `src/lib/product-features.ts`; coluna `AD_CODLAYOUT`). Só escolhe entre os layouts ativos; criar segue em Layouts de embalagem.
- **Ao salvar**, a troca vai ao Sankhya e também ao cadastro do portal (`supplier_requests.registration`), para a aba "Cadastro no Sankhya", o manual da agência e um reenvio não voltarem ao layout antigo. A cópia da ordem de serviço do produto vence na hora (`expireServiceOrder`).
- **Trocar, não esvaziar**: o layout é obrigatório no Sankhya; deixar em branco o que estava preenchido recusa a ficha (`product_features_layout_required`).
- **Produto fora do Sankhya** (sem CODPROD ou só do portal): o quadro também aparece, e o layout fica só no portal, em `products.packageLayoutCode` e `packageLayoutName` e no cadastro do Cadastrar produto, quando há (`readPortalLayout`). Se o produto ainda vai ser cadastrado, o Cadastrar produto já abre com ele.
- **Testes:** `tests/unit/product-features.test.ts`, "Layout da embalagem na ficha".
