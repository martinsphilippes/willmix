# Condições do pedido e contatos do cliente (Nova solicitação)

## A regra que vale hoje

- Nova solicitação da Wellmix para o cliente: bloco do cliente no lugar da busca por foto/link (contatos sócio, comprador, financeiro e fiscal, logística; às cegas na 1ª vez, depois com "Editar"; nunca iguais aos do vendedor) e condições do pedido (TS ou Venda, formato WD ou Wellmix com Pleno…Super, Transportador obrigatório e Re-despacho do portal e do Sankhya, País de origem > Grupo de produto filtrando a busca (produto sem país não aparece), aviso "sem devoluções" com "Li e concordo") e, na lateral fixa (sticky), a Composição de containers (containers × programações, linha aberta mostra cada produto) acima do histórico de compras. Terceira rodada (seção 9): só TS (Venda e BRASIL desabilitados), re-despacho Sim/Não, grupo = família (grupo pai no Sankhya pela API), login do cliente obrigatório, rascunho (`request_drafts`) e a confirmação do pedido pelo cliente (status `AWAITING_CUSTOMER`, aviso + CNPJ da transportadora pela BrasilAPI). Quarta e quinta rodadas (seções 10 e 11): família = 1º nível da árvore de grupos do Sankhya (`TGFGRU.GRAU = 1`) de cada produto pelo DbExplorer, agrupada pelo nome (`fm:<NOME>`); composição fixa e histórico com rolagem própria na lateral; histórico de compras filtra pela família, clique acrescenta o produto e marca "No pedido", e a composição leva até a linha do produto. Sexta rodada (11.3 e 11.4): aviso ao trocar país ou família com produtos no pedido; histórico com cabeçalho fixo, foto e código Wellmix; código (e CNPJ do transportador) abaixo do cliente e do transportador. Seletor de produtos pela lupa (11.5): Grupo, Sub grupo e Coleção do grupo abaixo da família, foto grande, seleção múltipla, quantidade padrão e filtro visto. Quem chama o transportador (11.6): Cliente (ele informa as transportadoras na confirmação; rota PORTO_CLIENTE) ou Wellmix (o vendedor escolhe; com re-despacho, duas; rota VIA_DEPOSITO); previsão de preço pela cotação V2 do Sankhya (`FN_AD_ENC_COTACAO_V2_WELL`, VIP pelo nível, frete de entrega padrão nas Configurações). Limpeza (11.8): sem o quadro "Produto do catálogo Wellmix"; previsão automática só com Preço (com frete quando a Wellmix chama, WD quando é o cliente) e Valor total; Valor do transporte abaixo do Transportador; Valor total do pedido ao lado do Formato de venda; preço desejado só na compra para estoque (que limpa o cliente). 11.7: "+ Adicionar outro produto" recolhe os produtos anteriores na tabela "Produtos no pedido" (Abrir/Recolher, marca Incompleto); Produto (Nome), Descrição e Especificação só fora do catálogo; transportador só pela lista, sem busca. 11.9: quantidade padrão da lupa em caixas, produtos da lupa já recolhidos, preço sempre com frete (WD com frete no formato WD). 11.10: forma de pagamento (formas ativas das Configurações) abaixo do Valor total, com a previsão das parcelas, gravada em `orderTerms.paymentPlan` e pré-marcada no pedido. 11.18 (19/11/2026): TS e Venda só com produtos da base, "Código - Nome" e a descrição só leitura ao lado da busca, miniatura com zoom nas opções, modal "Ver o cálculo" da previsão, condições completas recolhidas num resumo e a programação de entregas pelo "Confirmar". 11.19: busca por palavras em qualquer ordem e sem acento em todos os campos com busca no banco, envio só pelo clique (Enter e espaço não enviam) e "Editar a encomenda" enquanto aguarda o cliente (ou na definição final da TS com produto novo, docs/WANTED_PRODUCTS.md; `requests.sentForm`, refeita no lugar com o mesmo número). 11.20: produto único no pedido (repetido abre a linha que já tem), uma linha aberta por vez e a aba Análise do histórico de compras (docs/PURCHASE_HISTORY.md seção 12: compras por ano e mês do grupo econômico e estimativa de demanda com a próxima compra 4 meses antes de acabar). 11.24 (21/11/2026): as condições em dois quadros, Condições do pedido (operação, formato, valor total e pagamento) e Entrega (re-despacho, transportador, valor do transporte, País de origem, grupo e o aviso), cada um com o seu resumo recolhido e o seu Editar. 11.25 (21/11/2026): o "+" ao lado do campo Cliente cadastra um cliente novo na própria tela (CNPJ que a Receita completa; CNPJ repetido oferece o existente; quem lança a solicitação, inclusive Vendas), que fica escolhido no pedido e vai para o Sankhya (`src/lib/services/quick-customer.ts`). 11.23 (21/11/2026): buscador único dos formulários (o `SearchPicker` do Produto, também com lista local, grupos e "Código - Item" abaixo; primeiro no RCA do cliente); o "País - Porto" que entrou junto foi desfeito no mesmo dia a pedido do dono (o campo voltou a ser só "País de origem"; `orderTerms.originPort` ficou só no tipo, para as gravadas nesse intervalo). 11.26 (22/11/2026): a previsão de preço mostra sempre os dois preços do formato escolhido, sem frete e com frete (WD: `PRECO_WD_REFERENCIA` e `PRECO_WD_COM_FRETE_REFERENCIA`; Wellmix: `PRECO_PRODUTO_META` e `PRECO_COM_FRETE_REFERENCIA`), e o valor total segue com frete, com o "Valor total - sem frete" abaixo, menor, em itálico e cinza escuro, só para consulta. 11.21: meses sem compra com zero, Valor e "Expandir tudo" na Análise, "Usar a recomendação" (repartida nas entregas pela demanda, sem mudar o percentual geral), "Exportar JSON" no modal do cálculo e o preço nomeado ("Preço WD - com frete"). 11.27 (22/11/2026): lembrete da confirmação do cliente, um por dia até o limite das Configurações (`customerConfirmReminderMax`, padrão 3), com o vendedor avisado no último (`src/lib/services/confirm-reminders.ts`, contagem em `orderTerms.confirmReminders`).
- **Família** (dono, 23/12/2026; docs/PARTNER_FAMILIES.md): o campo é a Família do portal, que agrega as Categorias do grupo do Sankhya. O seletor de produtos pela foto filtra por **Categoria do grupo** (só as da Família escolhida), Grupo, Sub grupo e Coleção do grupo. A chave é o código da Família; as seções 10.1 e 11.1 contam como era antes.

<!-- fim da regra -->

Pedido do dono (15/11/2026) para a tela `/app/requests/new`: um bloco do cliente no lugar da busca por foto ou link, condições no nível do pedido (tipo de operação, formato de venda, entrega, país de origem e grupo de produto) e um aviso claro de que não há devoluções.

## 1. Quem vê

- **Wellmix vendendo ao cliente** (representante ou vendedor; nova solicitação, fora do "adicionar produto"): tudo deste documento.
- **Compra para estoque** (caixa "Compra para estoque"): sem bloco do cliente e sem condições ("Compra para estoque: sem condições de venda nem contatos do cliente"). O país e o grupo também não são pedidos.
- **O próprio cliente** (login de cliente): a tela segue como antes, com o produto pelo catálogo ou por foto (docs/WANTED_PRODUCTS.md). Nada deste documento aparece para ele.
- **Adicionar produto a uma solicitação** (`?addTo=`): como antes (as condições ficam as da solicitação).

## 2. Bloco do cliente (no lugar de "Encontrar o produto por foto ou link")

- Coluna da direita, no alto (no celular, antes do formulário), card "Cliente".
- **Contatos:** Sócio, Comprador, Financeiro e Fiscal, Logística; cada um com telefone e e-mail. Todos obrigatórios.
- **Primeira vez pelo portal, às cegas:** enquanto o portal nunca atualizou os contatos do cliente, os campos chegam vazios. Nada do cadastro (e-mail, telefone, contato que vieram do Sankhya) vai para a tela, nem pela rota.
- **Depois de atualizados pelo portal:** a próxima venda mostra os quatro contatos, a data e quem atualizou, com "Editar contatos" (abre os campos preenchidos; "Cancelar edição" volta).
- **Grava junto com a solicitação** (os campos pertencem ao formulário pelo atributo `form`). Sem os contatos (cliente nunca atualizado e campos não enviados), o envio é recusado: "Preencha os contatos do cliente…".
- **Restrição:** nenhum contato pode ser igual ao do representante ou vendedor. O servidor compara:
  - o e-mail de quem está preenchendo e os e-mails dos logins ativos da Wellmix (admin e operador), sem diferenciar maiúsculas;
  - o telefone, só os dígitos (sem o 55 na frente), contra os telefones desses logins quando houver. **Hoje o login do portal não tem telefone**, então a regra de telefone ainda não tem com o que comparar (ver seção 7).
- **Validação:** telefone com 10 a 13 dígitos (DDD + número, com ou sem 55); e-mail válido.
- **Auditoria:** `party.contacts` ("atualizados pela primeira vez", "editados" ou "confirmados"), com o antes e o depois.

## 3. Condições do pedido (no formulário, antes dos produtos)

Card "Condições do pedido", logo abaixo de Cliente/Solicitante/RCA. Valem para todos os produtos do lote (cada solicitação do lote guarda a mesma cópia).

| Campo                            | Opções                                     | Obrigatório                        |
| -------------------------------- | ------------------------------------------ | ---------------------------------- |
| Tipo de operação                 | TS (Trading Sales) · Venda                 | Sim                                |
| Formato de venda                 | WD · Wellmix                               | Sim                                |
| Formato Wellmix (só com Wellmix) | Pleno · Mega · Hiper · Ultra · Evo · Super | Sim, com Wellmix                   |
| Entrega → Transportador          | Transportadoras do portal e do Sankhya     | Sim (dono, 15/11/2026: ao menos 1) |
| Entrega → Re-despacho            | As mesmas                                  | Não ("Sem re-despacho")            |
| País (de origem)                 | Países dos produtos do catálogo            | Sim                                |
| Grupo de produto                 | Grupos com produto no país escolhido       | Sim                                |

### 3.1 Entrega (Transportador e Re-despacho)

- **Portal:** parceiros do tipo Transportadora, ativos (produção em 15/11/2026: 6).
- **Sankhya:** `SELECT CODPARC, NOMEPARC, NOMECID FROM TGFPAR … WHERE TRANSPORTADORA = 'S' AND ATIVO = 'S'`, lido na hora e guardado por 30 minutos (`src/lib/services/delivery-carriers.ts`). Aparecem com "(Sankhya)". A transportadora do portal ligada ao mesmo código do Sankhya aparece uma vez.
- Sem o Sankhya configurado ou com erro, só as do portal, e a tela avisa.
- Gravado: `{ source: "portal" | "sankhya", code, name }` (o nome do momento da escolha).

### 3.2 País de origem > Grupo de produto

- A ordem é essa: escolher o país libera os grupos daquele país; com os dois escolhidos, a busca de produto de cada linha só oferece os produtos deles (`/api/products/search?scope=catalog&country=…&line=…`). Sem os dois, o campo de produto espera ("Escolha o país de origem e o grupo de produto…").
- **Grupo de produto** = a linha do produto (`products.lineId`), que é o grupo do Sankhya (TGFGRU, `CODGRUPOPROD`).
- **País de origem** = o país do fornecedor do produto: o fornecedor do cadastro (`supplierId`) ou, sem ele, o fornecedor que veio do Sankhya (`sankhyaRefs.CODPARCFORN` → parceiro com esse código). Siglas e grafias se juntam ("CN", "China" e "CHINA" = CHINA).
- **Sem país, não vende (dono, 15/11/2026):** produto sem fornecedor com país não aparece na lista de países nem na busca do pedido, e o servidor recusa. Produção em 15/11/2026 (consulta de leitura): de 13.909 produtos ativos, 4.184 têm país; **9.725 não têm fornecedor ligado no portal** (nem `supplierId` nem `CODPARCFORN` na carga, que trouxe só CODPROD, CODVOL e grupo da maioria). Exemplos: 25260 JARRA VIDRO BOROSSILICATO COM TAMPA LUME 1,5L (JARRAS INDIVIDUAIS), 25255 BOLA DE FUTEBOL SOCIAL N5 KICK PRO COLORFUL (BOLAS), 25250 CJ 4 PORTA CONDIMENTOS BOROSSILICATO HAPPY PRETO (PORTA TEMPEROS), 25246 BOLA INTERATIVA PARA PET BALLROPE (BRINQUEDOS), 25244 CJ 3 FORMAS ANTIADERENTE FENDI DELLY (FORMAS). Eles voltam assim que o fornecedor (e o país dele) chegar ao portal.
- O índice produto → país e grupo é lido do banco e guardado por 10 minutos por instância (`src/lib/services/product-origin.ts`).
- **Servidor:** todo produto do catálogo do lote precisa ser do país e do grupo escolhidos; senão o envio é recusado ("Há produto de outro país ou grupo…"). Produto fora do catálogo (sourcing) não tem cadastro para conferir e passa.

- **Fornecedor pela API do Sankhya (dono, 15/11/2026):** o portal já tem os fornecedores (parceiros com o código do Sankhya), mas a carga não trouxe o fornecedor da maioria dos produtos. Para esses (sem `supplierId` e sem `CODPARCFORN`), o índice lê `SELECT TOP 2000 CODPROD, CODPARCFORN FROM TGFPRO WHERE CODPARCFORN > 0 AND CODPROD > … ORDER BY CODPROD` em páginas (`src/lib/services/sankhya-product-suppliers.ts`), guarda 30 minutos e liga ao parceiro do portal com aquele código (fornecedor ou, se veio como outro tipo, qualquer parceiro com o código) para achar o país. Sem o Sankhya (ou com erro), esses produtos seguem sem país e tenta de novo em 2 minutos. Depois, a carga grava o fornecedor no banco e a leitura pela API deixa de ser necessária.

### 3.3 Aviso (disclaimer)

Caixa vermelha no fim das condições, sempre visível na venda ao cliente:

> **Atenção: sem devoluções** — Não nos responsabilizamos por defeitos ou quebras de produtos neste modelo de venda, ou seja, não há devoluções previstas para esta operação. Isto acontece, pois nosso processo prevê que o cliente seja o responsável pelas inspeções e aprovações necessárias durante o processo de produção.

A solicitação grava `noReturnsNotice: true` (o aviso estava na tela no envio) e mostra o aviso de novo nas condições da solicitação.

## 4. Dados (aditivos)

| Onde                                      | O quê                                                                                                                                                                                                           |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `parties.customerContacts` (JSON)         | `{ partner, buyer, finance, logistics }`, cada um `{ phone, email }`.                                                                                                                                           |
| `parties.customerContactsUpdatedAt`       | Quando o portal gravou. Nulo = nunca (a tela pede às cegas).                                                                                                                                                    |
| `parties.customerContactsUpdatedByUserId` | Quem gravou.                                                                                                                                                                                                    |
| `requests.orderTerms` (JSON)              | `{ operationType, saleFormat, wellmixTier, carrier, redispatch, originCountry, originCountryName, productLineId, productLineName, noReturnsNotice }`. Nulo nas antigas, na compra para estoque e na do cliente. |

Nada existente foi removido ou alterado.

## 5. Onde aparece depois

- Página da solicitação (`/app/requests/<id>`), card Solicitações: bloco "Condições do pedido" com tudo acima e o aviso. Só a Wellmix vê.

## 6. Código

- Regras puras: `src/lib/order-terms.ts` (listas, país, validação dos contatos).
- Servidor: `src/lib/services/order-terms.ts`, `customer-contacts.ts`, `product-origin.ts`, `delivery-carriers.ts`; ação `createRequestAction` (`src/app/app/actions.ts`).
- Rotas (só Wellmix com Solicitações): `GET /api/requests/order-options` (países e transportadoras; `?country=` = grupos) e `GET /api/customers/contacts?customer=`.
- Tela: `src/components/request-order-terms.tsx`, `request-customer-contacts.tsx`, `request-order-terms-view.tsx`.
- Testes: `tests/unit/order-terms.test.ts` e `tests/e2e/order-terms.spec.ts`.

## 7. Decisões do dono (15/11/2026, segunda rodada)

- Os contatos são do cliente (sócio, comprador, financeiro e logística dele) e ficam gravados no banco do portal (`parties.customerContacts`).
- Ao menos 1 transportador é obrigatório (o Re-despacho segue opcional).
- O aviso tem a caixa obrigatória **"Li e concordo"**; a solicitação grava `noReturnsAccepted: true`.
- Produto sem país de origem não é vendido: não aparece.
- A busca por foto ou link sai da tela da Wellmix (e, em 22/12/2026, também da tela do cliente; docs/WANTED_PRODUCTS.md).

## 8. Composição de containers (lateral direita)

- Card "Composição de containers" abaixo do bloco do cliente e acima do "Histórico de compras do cliente".
- **Tabela:** linhas = containers (Container 1, 2…); colunas = programações do pedido (nº e data).
- **Célula:** ocupação do container naquela programação = soma das caixas dos produtos do pedido dentro dele (CBM das caixas ÷ CBM do container), para baixo, como nos cartões das programações ("<1%" para quase nada). Cores: verde a partir de 95% (cheio), âmbar de 60%, cinza abaixo.
- **Conta (`src/lib/container-composition.ts`):** por programação, os produtos enchem os containers na ordem das linhas do formulário, em caixas master inteiras; a caixa que não cabe no que sobra vai para o container seguinte. Container de referência = o escolhido (20GP, 40GP, 40HC) na 1ª linha de produto; se outra linha escolheu outro, a tela avisa.
- **Linhas fechadas ao abrir**; "▸ Container N" abre a linha e mostra, por produto, a ocupação dele naquele container e as caixas.
- Produto sem caixa master ou CBM no cadastro, ou com a caixa maior que o container, fica fora da conta e é listado embaixo.
- **Ocupação mínima para enviar (dono, 07/12/2026):** em toda Nova solicitação com a composição ao lado (TS, Venda e Reposição, docs/REQUEST_SCREENS.md, e a de Encomendas, `/app/requests/new`), a solicitação só é criada com cada container de cada programação em pelo menos **98%** (o ideal é 100%).
  - Abaixo de 98% em algum container: o "Enviar" abre o modal "Ocupação dos containers insuficiente" com cada container que falta ("Programação 2 · Container 3: 61,5% ocupado (26,2 m³ livres)") e quantas caixas master de cada produto do pedido ainda cabem nele; a solicitação não é criada (só "Fechar e ajustar").
  - Todos com 98% ou mais, mas algum abaixo de 100%: o modal "Containers abaixo de 100%" diz onde ainda cabem itens, com "Enviar assim mesmo".
  - A conta é a mesma da tabela (o container de referência, a programação e as caixas inteiras); o percentual do modal tem uma casa decimal, para baixo.
  - O "Salvar rascunho" não passa pela trava. Formulário com campo obrigatório vazio mostra primeiro o que falta. Sem composição (nenhum produto com caixa master e CBM, ou sem programação), não há o que conferir.
  - **No servidor também:** o envio refaz a conta (`assertRequestOccupancy`, `src/lib/services/request-occupancy.ts`) com a caixa master e o CBM da mesma fonte da tela (`requestProductFills`, a variação quando há), as peças de cada programação e o container escolhido no card (campo `p<n>.container`; sem ele, o 40HC, como o card). Algum container abaixo de 98%: recusa com "container_occupancy". De 98% a 100% passa (a tela já avisou).
  - O "adicionar à solicitação" não passa pela trava (não tem a composição).
  - Código: `occupancyCheck` e `MIN_CONTAINER_SHARE` em `src/lib/container-composition.ts`; `ContainerOccupancyGate` em `src/components/container-composition.tsx`. Testes: `tests/unit/container-composition.test.ts` e o E2E `tests/e2e/container-occupancy-gate.spec.ts`.
  - **Carrinho da vitrine (dono, 07/12/2026):** a mesma regra no envio do carrinho (`/app/explore/cart`) e no "Solicitar orçamento agora" da página do produto. Só os itens que viram encomenda entram na conta; os de pronta entrega saem do estoque (ordem de venda) e ficam de fora. Numa entrega só, em peças, no 40HC de referência.
    - O resumo do carrinho mostra a Composição de containers desses itens, com o aviso de que só eles contam (`data-cart-composition`). O "Enviar" passa pelo mesmo modal: abaixo de 98% não envia; de 98% a 100%, "Enviar assim mesmo". Mudar a quantidade de um item recalcula a composição.
    - O "Solicitar orçamento agora" não tem a composição na página: o servidor recusa abaixo de 98% e a página do produto mostra o aviso (`explore.error.container_occupancy`).
    - No servidor: `assertCartOccupancy` em `src/lib/services/cart.ts` (pela `requestOccupancy`, com as linhas de `cartOccupancyRows`), antes de criar a encomenda ou a ordem de venda. Algum container abaixo de 98%: nada é criado e o carrinho fica como estava. Testes: `tests/unit/cart-occupancy.test.ts` e os E2E da vitrine (`happy-path.spec.ts`) e da pronta entrega (`purchase-demand.spec.ts`).
- **Fixo na lateral:** a composição e o histórico ficam juntos num painel `sticky` (abaixo da barra do topo, `z-index` 20) que acompanha a rolagem da página nas telas grandes; no celular e no iPad em pé, ficam depois do formulário.

## 9. Terceira rodada (dono, 15/11/2026): o que mudou

Esta seção vale por cima das anteriores onde elas divergem.

### 9.1 Condições no formulário do vendedor

- **Tipo de operação:** hoje só **TS** (já marcado); **Venda** aparece desabilitada "(em breve)". O servidor recusa Venda (`order_terms_operation_disabled`). Desde 16/11/2026, a Venda tem tela própria no Produto novo, **Venda - Encomenda**, e o TS também, **TS - Trading Sales**. Nas duas o tipo é fixo pela tela (docs/REQUEST_SCREENS.md); esta tela de Encomendas continua como está.
- **País de origem:** com TS, **BRASIL** aparece desabilitado "(não vale no TS)" e o servidor recusa (`order_terms_country_disabled`). Produto sem país continua fora da lista.
- **Re-despacho:** deixou de ser uma transportadora; é **Sim/Não** obrigatório. Com Sim, quem informa a transportadora é o cliente, na confirmação (9.3).
- **Transportador:** continua obrigatório (portal + Sankhya).
- **Grupo de produto = família**, um nível acima da linha: o **grupo pai da linha no Sankhya** (`TGFGRU.CODGRUPAI`, nome em `DESCRGRUPOPROD`). Ex.: 70106001 "CJ COPOS" fica na família do grupo pai de 70106…. O portal só tinha o último nível (as linhas), então o pai e o nome vêm do Sankhya **pela API** (`SELECT TOP 2000 CODGRUPOPROD, DESCRGRUPOPROD, CODGRUPAI FROM TGFGRU …`, em páginas, 30 minutos em memória; `src/lib/services/sankhya-product-families.ts`). Chave da família: `sk:<CODGRUPAI>`. Linha sem código do Sankhya, sem pai ou com o Sankhya fora: a própria linha vale como família (`ln:<id da linha>`). A busca de produto filtra pelas linhas da família e pelo país; o servidor recusa produto de outra família ou país (`order_terms_mismatch`).
- **Aviso "sem devoluções"** saiu do formulário do vendedor (fica uma nota: "depois do envio, o cliente confirma…").
- **Login do cliente com acesso** passou a ser **obrigatório** na venda (`access_required`): é ele quem confirma. Cliente sem login ganha um em Cadastros antes.
- **Contatos do cliente** seguem obrigatórios para enviar (concluir a venda); o rascunho guarda sem conferir.

### 9.2 Rascunho

- Botão **"Salvar rascunho"** ao lado de Enviar (só a Wellmix, na venda ao cliente). Grava o formulário como está, **sem conferir nada** (`formNoValidate`): cliente, login, condições, contatos digitados, produtos (produto, variação, textos fora do catálogo, quantidade e programação), prazo e observação. Arquivos não entram.
- **"Seus rascunhos"** no alto da Nova solicitação: título (1º produto + quantos mais), cliente e data; **Continuar** reabre o formulário igual; **Apagar** tira da lista. Só quem criou vê.
- Enviado o pedido a partir de um rascunho, o rascunho some.
- Tabela nova `request_drafts` (`userId`, `customerId`, `customerName`, `title`, `itemCount`, `payload` com os campos `[nome, valor]`). Serviço `src/lib/services/request-drafts.ts`; ações `src/app/app/actions/request-drafts.ts`.

### 9.3 Confirmação do pedido pelo cliente

- A venda pela Wellmix nasce com a situação nova **"Aguardando confirmação do cliente"** (`AWAITING_CUSTOMER`). Enquanto isso **não entra na fila da Wellmix**: não abre o item de Sourcing nem avisa a Wellmix; quem é avisado é o login do cliente ("Confirme o pedido…"). A página da solicitação mostra à Wellmix o aviso de que espera o cliente.
- O **login do cliente com acesso** abre a solicitação e vê o cartão **"Confirme o seu pedido"**: o aviso "sem devoluções" com **"Li e concordo"** obrigatório e, com Re-despacho = Sim, o **CNPJ da transportadora**:
  - **Buscar** consulta o CNPJ na **BrasilAPI** (dados públicos da Receita, sem credencial; `GET /api/cnpj?cnpj=`) e mostra razão social, nome fantasia e endereço;
  - CNPJ com dígitos inválidos: recusado; não encontrado na Receita: recusado;
  - sem a consulta (BrasilAPI fora do ar ou modo memória dos testes): o cliente digita o nome, e a Wellmix é avisada para conferir o cadastro.
- **Confirmar pedido**: todas as solicitações do lote passam a "Solicitado" (entram na fila), com a confirmação gravada em `orderTerms.confirmation` (quando, quem, aviso aceito e a transportadora). A transportadora do re-despacho é a do cadastro com o mesmo CNPJ ou uma **nova** (tipo Transportadora, com os dados da Receita). Auditoria: `request.customer_confirm` e `party.create`.
- Só o login do cliente escolhido confirma, e só uma vez (`confirm_not_allowed`).
- Serviço `src/lib/services/customer-confirmation.ts`; ação `src/app/app/actions/customer-confirmation.ts`; cartão `src/components/customer-order-confirm.tsx`.

### 9.4 Dados (aditivos)

- `requests.status` ganha o valor `AWAITING_CUSTOMER`.
- `requests.orderTerms` ganha `redispatchRequired`, `productFamily`, `productFamilyName` e `confirmation`; os campos da rodada anterior (`redispatch`, `productLineId`, `productLineName`, `noReturnsAccepted`) ficam para as solicitações já gravadas.
- Tabela nova `request_drafts`.

## 10. Quarta rodada (dono, 15/11/2026): família, histórico → pedido e composição

### 10.1 Família

- A família ficou **dois níveis acima da linha** (o avô no Sankhya; o pai ainda era detalhado demais): `FAMILY_LEVELS_UP = 2` em `src/lib/services/product-origin.ts`. Árvore mais rasa: o nível mais alto abaixo do topo.
- **Mesmo nome = mesma família:** grupos do Sankhya com o mesmo nome em ramos diferentes viram uma família só, com todos os produtos deles (antes apareciam vários "iguais"). A chave é o nome sem acento e sem caixa: `fm:<NOME>` (ex.: `fm:UTILIDADES_DOMESTICAS`).

### 10.2 Histórico de compras do cliente → pedido

- **Filtro pela família:** com a família escolhida nas condições do pedido, o histórico (Sankhya: lista de pedidos e visão Produto; portal: pedidos gravados) mostra só os produtos dela, com o aviso "Só os produtos da família escolhida (N de outras famílias não aparecem)". Sem família, todos.
- **Clique no produto = mais um produto no pedido:** o nome do produto do catálogo é clicável ("Acrescentar ao pedido"); ele entra como uma linha nova (no lugar da primeira linha, se ela ainda está vazia), com a ficha e o mínimo dele, e a página rola até a linha. Item sem produto do catálogo (código do Sankhya sem produto no portal) não é clicável.
- **Marca de "já entrou":** produto que já está nas linhas aparece riscado com o check "✓ No pedido".
- Como o histórico sabe o produto e a família: o servidor liga o `CODPROD` de cada item do Sankhya ao produto do portal (`products.sankhyaCode`) e à família (`originsByCode`); no histórico do portal, pelo `productId` do item do pedido.
- Só na venda pela Wellmix; o login do cliente vê o histórico como antes.
- Código: `src/components/history-product-pick.tsx`; o contexto `request-customer-context.tsx` guarda os produtos das linhas e o pedido de acrescentar.

### 10.3 Composição de containers

- Com a linha do container aberta, **clicar no nome do produto leva a página até a linha dele no pedido**, com um destaque rápido.

## 11. Quinta rodada (dono e técnico do Sankhya, 15/11/2026)

### 11.1 Família = 1º nível da árvore

- A API de produtos do Sankhya só traz o último nível do grupo (`codigoGrupoProduto`). A **família é o primeiro nível da árvore** (`TGFGRU.GRAU = 1`). Substitui os critérios das seções 9 e 10 (pai e avô).
- Consulta passada pelo técnico, pelo DbExplorer (`DbExplorerSP.executeQuery`, o mesmo caminho da API de custo), **só produtos ativos**, em páginas de 2 mil pelo `CODPROD`:

```sql
SELECT P.CODPROD, F.CODGRUPOPROD AS COD_FAMILIA, RTRIM(F.DESCRGRUPOPROD) AS FAMILIA
FROM TGFPRO P
JOIN TGFGRU G1 ON G1.CODGRUPOPROD = P.CODGRUPOPROD
LEFT JOIN TGFGRU G2 ON G2.CODGRUPOPROD = G1.CODGRUPAI
LEFT JOIN TGFGRU G3 ON G3.CODGRUPOPROD = G2.CODGRUPAI
LEFT JOIN TGFGRU G4 ON G4.CODGRUPOPROD = G3.CODGRUPAI
JOIN TGFGRU F ON F.CODGRUPOPROD = CASE WHEN G1.GRAU = 1 THEN G1.CODGRUPOPROD
  WHEN G2.GRAU = 1 THEN G2.CODGRUPOPROD WHEN G3.GRAU = 1 THEN G3.CODGRUPOPROD
  ELSE G4.CODGRUPOPROD END
WHERE P.ATIVO = 'S' AND P.CODPROD > <último> ORDER BY P.CODPROD
```

- Exemplo testado pelo técnico: 7429 → 160000000 "CERAMICA"; 21952 → 90000000 "WELLCLEAN".
- Cada produto do portal pega a família pelo seu código do Sankhya (`products.sankhyaCode` = `CODPROD`), guardada 30 minutos (`sankhyaFamiliesByProduct`, em `src/lib/services/sankhya-product-families.ts`). Sem ela (produto sem código, Sankhya fora): a raiz da árvore de grupos da linha; sem a árvore, o nome da linha. Famílias de mesmo nome continuam uma só (`fm:<NOME>`).

### 11.2 Lateral: composição fixa, histórico rola dentro do bloco

- Nas telas grandes, a **Composição de containers fica fixa** no alto da lateral (até 60% da altura, com rolagem própria se passar), e o **Histórico de compras do cliente rola dentro do espaço que sobra** (`data-request-history-scroll`). Ver os produtos ou pedidos mais abaixo no histórico não tira a composição da tela.

### 11.3 Trocar o país ou a família com produtos no pedido

- Com produto do catálogo no pedido, trocar o **país** ou a **família** abre um aviso: "Este pedido já tem produtos do país e da família escolhidos. Recomendamos terminar este pedido assim e começar outro depois…".
- **Manter e terminar este pedido** (o botão em foco): a troca é desfeita, nada muda.
- **Trocar e remover os produtos**: a troca vale e todas as linhas de produto saem (fica uma linha vazia; a composição e as marcas do histórico acompanham).
- Sem produto do catálogo no pedido, a troca é direta, sem aviso.

### 11.4 Histórico com cabeçalho fixo, foto e código Wellmix; resumo do cliente e do transportador (dono, 15/11/2026)

- **Histórico de compras do cliente**: o cabeçalho (título, filtros e abas) fica fixo no topo do bloco e só a lista rola. Cada produto mostra à esquerda a foto principal do cadastro (`products.photoIds[0]`, por `/api/files`; sem foto, um quadro vazio) e o código é o **da Wellmix** (`products.sku`); o código do Sankhya só aparece quando o produto não está no catálogo do portal. A ligação é por `src/lib/services/product-faces.ts` (SKU e foto por id, em lotes de 200).
- **Cliente** (busca no topo): ao escolher, logo abaixo aparece "Código X · Nome" (código do parceiro no Sankhya, `parties.sankhyaCode`; sem ele, "—").
- **Transportador**: um campo de busca filtrava a lista por nome, código (CODPARC) ou CNPJ (saiu em 16/11/2026, seção 11.7), e abaixo do escolhido aparece "Código · CNPJ · Nome". O CNPJ vem de `TGFPAR.CGC_CPF` (Sankhya) ou de `parties.taxId` (portal); o código, de `CODPARC` ou `parties.sankhyaCode`. A lista mostra o código antes do nome.

### 11.5 Seletor de produtos pela lupa (dono, 16/11/2026)

Ao lado da busca de produto de cada linha, uma **lupa** abre o seletor (um só na tela, fora das linhas: acrescentar troca a linha vazia sem fechar o seletor). Só com o país e a família do pedido escolhidos.

- **Filtros**: Grupo, Sub grupo e Coleção do grupo, os três níveis da árvore de grupos do Sankhya logo abaixo da família (TGFGRU, de cima para baixo: família = GRAU 1, Grupo = 2º nível, Sub grupo = 3º, Coleção do grupo = 4º). O grupo de cada produto vem da consulta do técnico (`TGFPRO.CODGRUPOPROD`, coluna `COD_GRUPO`) ou, sem ela, do código da linha; sobe-se na árvore até a família. Mesmo nome no mesmo nível = uma opção só (como a família). Cada filtro mostra só as opções que sobram com os outros (com a contagem), e a lista acompanha; trocar um nível limpa os de baixo.
- **Lista**: tabela paginada (12 por página, por nome) só com Foto (grande, 160 px) e Nome; o código Wellmix e as marcas "No pedido" e "Visto" ficam sob o nome.
- **Acrescentar**: clique na foto ou no nome acrescenta ao pedido e o seletor continua aberto. O seletor à esquerda da foto (e "Selecionar todos desta página") acrescenta vários de uma vez. Produto que já está no pedido não entra de novo.
- **Quantidade padrão** (caixas master desde 16/11/2026, seção 11.9; antes em peças): cada produto acrescentado entra com caixas × peças por caixa, nunca abaixo do pedido mínimo em caixas inteiras; vazia, o pedido mínimo como sempre.
- **Filtro visto**: "Marcar este filtro como visto" guarda a combinação atual (Grupo, Sub grupo, Coleção). As opções mostram "✓ … · visto" quando todos os produtos delas já entraram num filtro visto, ou "n/m vistos"; os produtos ganham a marca "Visto" e o rodapé diz "n de m produtos da família já vistos". Fica no navegador de quem usa (por cliente, país e família), não no banco.
- Leitura: `GET /api/products/browse` (`browseOrigin` em `src/lib/services/product-origin.ts`), para quem busca no catálogo. Nome, SKU e foto vêm do índice de origem (10 minutos).

### 11.6 Quem chama o transportador e a previsão de preço pela cotação V2 (dono, 16/11/2026)

- **Quem chama o transportador?** (Cliente ou Wellmix), ao lado de Re-despacho, é obrigatória. Re-despacho = Sim agora só quer dizer que o pedido tem **duas transportadoras**: a do pedido e a do re-despacho. Quem chama define quem as vincula:
  - **Wellmix**: o vendedor escolhe na solicitação o Transportador (portal ou Sankhya) e, com Sim, também o **Transportador do re-despacho** (`orderTerms.carrier` e `orderTerms.redispatch`). O cliente não informa nenhuma na confirmação.
  - **Cliente**: os campos de transportadora saem da solicitação. Na confirmação, o cliente informa pelo CNPJ a **transportadora do pedido** (`confirmation.carrier`) e, com Sim, a do re-despacho (`confirmation.redispatchCarrier`). Cada CNPJ é buscado na BrasilAPI e cadastrado como Transportadora se ainda não existir.
  - Solicitações antigas (sem `carrierCaller`) seguem como eram: o vendedor escolheu o transportador e o cliente informou o re-despacho.
- **Previsão de preço ao cliente final**: a ida é a cotação de encomenda V2 do Sankhya (`FN_AD_ENC_COTACAO_V2_WELL`, 71 posições; docs/INTEGRATIONS.md item 8). Ela leva:
  - o **VIP** pelo formato: WD = 5; Wellmix pelo nível (Pleno 1, Mega 2, Hiper 3, Ultra 5, Evo 1,42857143, Super 4). Regra mantida pelo dono em 17/12/2026, depois da validação do técnico do Sankhya (14/12/2026: no rascunho TS da Hiper Diferente, CJ 5 cortadores 14406, a cotação usou VIP 5 pelo formato WD; o técnico disse que o cliente é VIP 2, preço R$ 2,32). O VIP **não** vem do cadastro do cliente no Sankhya (a view de clientes traz `CLASSIFICACAO`/`COD_CLASSIFICACAO`, por exemplo HIPER = 2, MEGA = 4, PLENO = 6, gravados em `parties.sankhyaCustomer` sem uso na cotação), e a tabela dos níveis fica como está;
  - a **rota** por quem chama (Cliente → `PORTO_CLIENTE`, Wellmix → `VIA_DEPOSITO`); sem a escolha, inclusive na compra para estoque, `VIA_DEPOSITO` (dono, 25/11/2026);
  - o **frete de entrega** total das Configurações (padrão R$ 8.000; vazio = pendente);
  - o RCA do cliente como vendedor e a data de hoje.
- A tela mostra o preço do produto, o frete por peça, as referências com frete e WD e o aviso de frete pendente. Também diz o que foi enviado (formato, VIP, rota e frete).

### 11.7 Produtos recolhidos, campos de texto fora e transportador sem busca (dono, 16/11/2026)

- **Produtos no pedido**: ao clicar "+ Adicionar outro produto", os produtos que estavam abertos se recolhem numa tabela **"Produtos no pedido"**, abaixo da ficha nova (e do botão). Cada linha mostra nº, foto, produto (nome da ficha; fora do catálogo, o nome digitado), variação, quantidade, **Preenchimento** (Completo ✓ ou **Incompleto** em âmbar) e as ações **Abrir** e **Remover**. Aberta, a ficha volta ao lugar com tudo o que foi preenchido e tem **Recolher** no título. Recolhida, a ficha continua no formulário (escondida) e vai no envio.
- Produtos acrescentados de uma vez (histórico de compras, seletor pela lupa) entram todos abertos; cada um se recolhe pelo próprio "Recolher". Rascunho com vários produtos: só o último abre.
- **Incompleto** = sem produto escolhido (e não é fora do catálogo), sem quantidade ou com algum campo obrigatório inválido (variação, nome e descrição fora do catálogo, quantidade). A marca aparece também no título da ficha aberta. Ao enviar com uma ficha recolhida incompleta, ela se abre para mostrar o campo.
- **Produto (Nome), Descrição e Especificação** saíram da tela do pedido (sobra da versão anterior), inclusive o quadro só de leitura do produto do catálogo. Os textos da ficha vão escondidos no formulário e o servidor grava os da ficha, como antes; ficha sem descrição usa o nome. **Fora do catálogo** os três campos continuam: não há ficha e eles são a única descrição do que se procura (encomenda B14).
- **Transportador**: saiu o campo "Buscar por nome, código ou CNPJ"; fica só a lista "Escolha o transportador" (com o resumo Código · CNPJ · Nome abaixo). Com Wellmix chamando o transportador e Re-despacho = Sim, abre-se a segunda lista igual, do transportador do re-despacho (como na 11.6).

### 11.8 Previsão automática só com o Preço, valor do transporte e valor total (dono, 16/11/2026)

- **Quadro "Produto do catálogo Wellmix"** saiu da venda da Wellmix. Fica só um aviso para leitor de tela.
- **Previsão de preço ao cliente final**:
  - **Sem o botão Calcular**: com o produto escolhido, a conta roda sozinha. Ela roda de novo (com espera de 0,6 s) sempre que muda algo que vai para a API: quantidade, cliente, formato, nível, quem chama o transportador ou valor do transporte.
  - O quadro verde mostra só o **Preço** e o **Valor total** (preço × quantidade). O Preço é o "Preço com frete (referência)" (`PRECO_COM_FRETE_REFERENCIA`) quando a Wellmix chama o transportador, e o "Preço WD" (`PRECO_WD_REFERENCIA`) quando é o cliente (desde a 11.9: sempre com frete; WD com frete no formato WD).
  - Saíram as demais linhas, a linha "Enviado" e a "Memória de cálculo do Sankhya (auditoria)". Os avisos de frete pendente, erro e modo manual continuam.
- **Valor do transporte (R$)**: um campo logo abaixo do Transportador (quando a Wellmix chama). É o total da entrega, gravado em `orderTerms.deliveryFreightBrl`. Quando preenchido, vai em `@FRETE_ENTREGA_BRL` no lugar do frete padrão das Configurações; vazio, vale o padrão.
- **Valor total** do pedido: ao lado de "Formato de venda", na mesma linha. É a soma do valor total de cada produto, inclusive dos recolhidos em "Produtos no pedido".
- **Informar o preço de venda desejado** (preço máximo de compra): saiu em 21/12/2026 (dono, D14 de docs/LIMPEZA_GO_LIVE.md: a conta era a inversa do antigo Superplan; volta com a volta da V2). Ao marcar a compra para estoque, o cliente sai da busca, que fica em branco.

### 11.9 Lupa em caixas, produtos recolhidos e preço pelo formato (dono, 16/11/2026)

- **Quantidade padrão da lupa em caixas master**: cada produto entra com caixas × peças por caixa (`masterCartonQty` da ficha), nunca abaixo do pedido mínimo em caixas inteiras. Produto sem peças por caixa não converte: entra com o mínimo e a ficha aberta.
- **Recolhidos**: com a quantidade padrão, os produtos da lupa entram já recolhidos em "Produtos no pedido"; sem ela, abertos como antes. Com todos recolhidos, "+ Adicionar outro produto" abre a ficha nova, que tem a lupa.
- **Correção**: com a ficha do produto demorando (Sankhya), acrescentar dois produtos seguidos pela lupa apagava o primeiro e as linhas ficavam sem a quantidade. As linhas agora são lidas no momento em que a ficha chega.
- **Preço da previsão**: formato **WD** → `PRECO_WD_COM_FRETE_REFERENCIA`; **Wellmix chamando o transportador** (formato Wellmix) → `PRECO_COM_FRETE_REFERENCIA`; formato Wellmix com o cliente chamando → também `PRECO_COM_FRETE_REFERENCIA` (o preço é sempre com frete; sem valor digitado, o frete padrão das Configurações). No formato WD, o **Valor do transporte (R$)** aparece mesmo com o cliente chamando, vai em `@FRETE_ENTREGA_BRL` e é gravado em `orderTerms.deliveryFreightBrl`.

### 11.10 Forma de pagamento e previsão de pagamento (dono, 16/11/2026)

- **Onde**: nas condições do pedido, logo abaixo da linha do **Valor total**. O campo é **Forma de pagamento**, obrigatório na venda ao cliente pela Wellmix, com as formas **ativas** de Configurações → Formas de pagamento do cliente (`/app/settings/payment-plans`), na ordem da lista. Desde 03/12/2026, as condições do Sankhya marcadas "Venda TS" em Cadastros → Condições de pagamento (docs/CUSTOMER_PAYMENT.md, seção 9). A forma com alçada aparece com "(com aprovação por alçada)".
- **Previsão de pagamento**: ao escolher, aparece cada parcela com o percentual, o momento (evento + dias: No pedido, No embarque, Na Presença de Carga, Na entrega) e o valor previsto. O valor é o Valor total do pedido × o percentual, mais os juros compostos ao mês nas parcelas depois da entrega, a mesma conta do pedido (docs/CUSTOMER_PAYMENT.md). Parcela de 0% mostra "sem cobrança". Sem Valor total (produtos sem preço previsto), os valores ficam "—". As datas não aparecem aqui: saem no pedido, quando cada evento acontece.
- **Gravação**: a solicitação guarda uma cópia da forma em `orderTerms.paymentPlan` (id, nome, parcelas, juros e alçada; sem coluna nova). O servidor recusa sem forma ou com forma inativa ou inexistente (`order_terms_payment_plan`). O rascunho guarda a escolha.
- **No pedido**: a seção "Pagamento do cliente" já vem com a forma da solicitação marcada. A escolha que vale, com alçada, vendedor, NUNOTA e boletos, continua sendo feita lá.
- Código: `PaymentPlanField` em `src/components/request-order-terms.tsx`, `resolveRequestPaymentPlan` em `src/lib/services/order-terms.ts`, o tipo `RequestPaymentPlan` em `src/lib/order-terms.ts`.

## 11.11 Sétima rodada (dono, 17/11/2026)

Vale para as três telas (Encomendas, TS e Venda), que usam o mesmo código (`src/app/app/_new-request/new-request-screen.tsx`; as páginas só passam o `mode`).

- **Mais de um contato por área:** no bloco Cliente, o "+" ao lado de Sócio, Comprador, Financeiro e Fiscal e Logística acrescenta mais uma linha de telefone e e-mail (até 5 extras por área), com a lixeira para tirar. O primeiro de cada área continua obrigatório; cada extra acrescentado também precisa de telefone e e-mail válidos e diferentes dos do vendedor. Campos `contact.<área>.<n>.phone|email`; gravados no mesmo JSON `parties.customerContacts`, em `more` (aditivo; o JSON antigo segue valendo).
- **Salvar dados do cliente:** botão no bloco Cliente que grava os contatos na hora, sem enviar o pedido (`saveCustomerContactsAction`, mesmas regras e auditoria do envio). Gravado, o bloco volta para a visão com "Editar".
- **Rascunho automático:** a tela grava o pedido sozinha a cada pausa (digitação, escolha, produto que entra ou sai pela lupa ou pelo histórico), sem recarregar (`autosaveRequestDraftAction`, `src/components/request-draft-autosave.tsx`). Abrir a tela não cria rascunho; o primeiro salvamento cria e põe `?draft=` no endereço, os seguintes gravam por cima. O "Salvar rascunho" continua; o envio apaga o rascunho como antes. Fora da entrada da Reposição (sem rascunho) e do login do cliente.
- O histórico de compras perdeu o texto "Do Sankhya, consultado agora".
- "+ Adicionar outro produto" rola a tela até o produto novo.

## 11.12 Rascunhos nas listas (dono, 17/11/2026)

- **Onde ficam:** além do quadro "Seus rascunhos" na própria tela, os rascunhos aparecem no alto das listas, com a situação **Rascunho** e "Continuar": em **Encomendas** (`/app/requests`) os da Nova solicitação, de TS e de Venda; em **Reposição** (`/app/replenishment`) os da entrada da Reposição (`/app/new-request/sale?from=replenishment`). Só de quem criou, das telas que a pessoa abre (`listDraftsForList`, `draftResumeHref`).
- Em Encomendas, os rascunhos aparecem na primeira página, com qualquer filtro de situação e com o tipo "Todos" ou "Encomenda"; a busca vale pelo título e pelo cliente do rascunho.
- **Entrada da Reposição com rascunho:** antes ela não tinha rascunho. Agora tem o mesmo de sempre ("Salvar rascunho", o automático e a lista no alto), marcado pelo campo `from=replenishment` do formulário; vale para quem abre a fila (ação "Abrir reposição" e tela Encomendas), mesmo sem a tela de Venda. O rascunho da Reposição só abre nessa entrada, e o da Venda comum só na Venda.
- O histórico de compras perdeu a explicação "Pedidos de venda do cliente no Sankhya, do mais recente para o mais antigo…".

## 11.13 Rascunho reaberto sem os produtos (dono, 18/11/2026)

- **O que acontecia:** ao reabrir um rascunho, a leitura dos produtos era a mesma do envio (estrita). Bastava um campo incompleto numa linha (a programação gerada com uma data ainda sem quantidade, por exemplo) para a tela descartar todos os produtos. Em seguida, o rascunho automático gravava a tela vazia por cima.
- **Agora:** o rascunho volta como foi salvo (`parseRequestItems(form, { lenient: true })` e `parseRequestSchedule(..., { draft: true })`): a quantidade em branco ou inválida da programação vira zero, e a programação que não dá para ler (ou é de outro produto) sai só daquela linha. O envio continua estrito.
- **O rascunho automático só grava depois de uma ação da pessoa na tela** (tecla, clique ou toque). Abrir um rascunho, com a tela se completando sozinha, nunca grava por cima.
- **Quem vê o rascunho:** só quem criou (listar, abrir, gravar por cima e apagar conferem o login). Depois: o administrador vê os de todos em Encomendas (19/11/2026) e, desde 21/11/2026, também os continua e envia (`canContinueDraft`; docs/ORDER_LEVEL_LISTS.md, seção 9, "Concluir e enviar pelo botão").

## 11.14 Contatos opcionais para a equipe interna (dono, 18/11/2026)

- Quando o Solicitante está na Equipe Interna (a lista de `/app/team`: login ativo de administrador ou operador da Wellmix), os contatos do bloco Cliente são **opcionais**: o pedido sai sem eles. O bloco continua na tela, com o aviso "Opcional para a equipe interna", e pode ser preenchido e salvo ("Salvar dados do cliente").
- O que for preenchido continua conferido (telefone e e-mail válidos, diferentes dos do vendedor); um contato todo em branco fica de fora, e um meio preenchido é cobrado. Tudo em branco não grava nada.
- Quem não está na equipe (um representante externo, quando houver) segue com todos os contatos obrigatórios, como antes.
- Código: `contactsOptionalFor` (src/lib/services/customer-contacts.ts) e `contactIssues(..., { optional })` (src/lib/order-terms.ts).

## 11.15 Todos os logins do cliente e o valor do transporte (dono, 18/11/2026)

- **Login do cliente com acesso não se escolhe mais** na Nova solicitação (Encomendas, TS e Venda): o campo só mostra "Todos os logins do cliente (N)". A venda da Wellmix sem login escolhido (`requestedForUserId` nulo, com as condições do pedido) vai para **todos os logins daquele cliente**: qualquer um vê a solicitação, confirma o pedido e recebe o aviso de confirmar (`forAllCustomerLogins` em src/lib/auth/permissions.ts, `canConfirm` e `notifyCustomerToConfirm`). As solicitações antigas sem as condições do pedido e as com um login escolhido seguem como antes. O pedido (depois da confirmação) segue a regra de antes para o cliente.
- **Valor do transporte (R$) também quando o cliente chama o transportador:** só a escolha da transportadora sai; o valor aparece, entra na previsão de preço e é gravado em `orderTerms.deliveryFreightBrl` (antes, só quando a Wellmix chamava ou no formato WD).

## 11.16 Previsão de venda gravada no envio (dono, 18/11/2026)

- O **Valor total** da Nova solicitação (preço previsto × quantidade de cada produto) era calculado só na tela. Para o **Preço total** da lista de Encomendas (docs/ORDER_LEVEL_LISTS.md, seção 5), o servidor refaz a mesma cotação V2 de cada produto **depois do envio** (sem atrasar a resposta) e grava em `requests.priceForecast`: preço por peça, peças, total, R$, base (com frete ou WD com frete), formato, nível, quem chama o transportador, frete enviado, situação da cotação e a data. O número do navegador não é aceito.
- A consulta é uma só (`forecastQuery` em `src/lib/services/request-price-forecast.ts`), usada também pela tela (`/api/price-forecast`).
- Sem o Sankhya, ou com a cotação sem resposta, a solicitação nasce igual e fica sem previsão ("—" na lista). As solicitações de antes de 18/11/2026 não têm previsão.
- Coluna nova `requests.priceForecast` (JSON, aditiva; publicada no Supabase).

## 11.17 Rótulos curtos e containers na cotação (dono, 18/11/2026)

- **Rótulos curtos** no bloco do pedido e no gerador de cada produto (TS e Venda): "Quantidade de entregas programadas" virou **"# Entregas"** e "Containers por entrega programada" virou **"Containers/Entrega"** (en "# Deliveries" e "Containers/Delivery"; zh "交货次数" e "集装箱/交货"). As explicações longas continuam nas dicas.
- **Containers/Entrega vai para a cotação V2** (até 19/11/2026; depois saiu da chamada da tela, porque o preço não muda com os containers: docs/ECONOMIC_GROUPS.md) como `QTD_CONTAINERS` (antes ia como nulo, o padrão do Sankhya): o mesmo número do gerador da linha (das peças de cada programação, da caixa master, do CBM e do container escolhido); com entregas de tamanhos diferentes, o maior. Sem caixa ou CBM, continua nulo. Caminho: `PriceForecast` (lê a carga da linha) → `/api/price-forecast?containers=` → `productInput` (src/lib/integrations/price-forecast.ts). Aparece na memória de cálculo de quem vê valores e margem. A previsão gravada no envio (11.16) ainda vai sem os containers: o container escolhido no gerador não fica gravado na solicitação.

## 11.18 Oitava rodada nas telas TS e Venda (dono, 19/11/2026)

Pedido do dono para `/app/new-request/**` (TS - Trading Sales e Venda - Encomenda). A Nova solicitação de Encomendas (`/app/requests/new`) só ganha o que é comum (itens 1, 3, 4, 5, 6, 7, 8 e 9); o "fora do catálogo" continua nela.

1. **RCA do cliente:** sem RCA vinculado, o campo abre para escolher; o que fechar a venda fica padrão por 30 dias (docs/CUSTOMER_RCA.md, seção 7.1).
2. **Só produtos da base:** sem "Produto ainda não está no catálogo: quero que a Wellmix encontre fornecedores" (`catalogOnly`); o servidor recusa produto fora do catálogo nessas telas (`catalog_only`). Desde 22/12/2026 a TS tem a exceção do produto novo por foto (docs/WANTED_PRODUCTS.md); a Venda segue só com a base.
3. **"Código - Nome do produto"** abaixo da busca, como no cliente encontrado (`data-request-product-summary`; código = SKU, `ProductFill.code`).
4. **"Ver o cálculo"** na previsão de preço: modal com os parâmetros enviados à cotação V2 e o que ela devolveu, com o que é cada um e o preço da tela destacado (`data-price-forecast-audit`). Só para quem tem "Ver valores e margem" (decisão do dono, 19/11/2026: a memória de cálculo tem custo e margem).
5. **"Gerar as entregas programadas":** os campos dividem a largura toda do cartão, em uma linha ou mais (antes, na entrega única, as colunas vazias deixavam os campos espremidos e espaço em branco à direita; `data-generate-fill`).
6. **Condições do pedido** completas se recolhem sozinhas num resumo de uma linha (Operação | Formato | Re-despacho | Transportador | Origem e grupo | Pagamento | Valor total), com Editar e Recolher; voltam a recolher quando ficam completas de novo (`data-order-terms-collapsed`, `data-order-terms-body`).
7. **Programação de entregas ao cliente:** botão "Confirmar" recolhe o bloco num resumo (Entregas | Intervalo | 1ª entrega | Última), com Editar; desligado enquanto há data fora de ordem ou antes da permitida (`data-order-plan-confirm`, `data-order-plan-summary`).
8. **Busca de produto:** cada opção com a miniatura da primeira foto (`primaryPhotoDocumentId`) à esquerda do nome, que amplia ao passar o mouse (`src/components/hover-zoom-photo.tsx`; o histórico de compras usa a mesma).
9. **Descrição do produto** escolhido à direita da busca, só leitura (e a especificação, quando há; `data-request-product-description`).

Testes: `tests/e2e/new-request-round.spec.ts`, `tests/e2e/order-terms.spec.ts` (helper `editOrderTerms`), `tests/unit/request-rca-open.test.ts`.

## 11.19 Busca por palavras, envio só pelo clique e editar a encomenda (dono, 19/11/2026)

1. **Busca por palavras** em todos os campos com busca no banco (produto, cliente, fornecedor e os demais parceiros, destinatário das mensagens): cada palavra digitada precisa estar no nome, em qualquer ordem e lugar, sem diferenciar acento ("dobravel varal" acha "Varal vertical dobrável"). No Supabase, uma consulta com as palavras como foram digitadas e outra com coringa nas vogais e no "c" (o banco não ignora acento), juntas e conferidas sem acento (`src/lib/db/store.ts`: `searchWords`, `likeWord`, `matchesWords`; `SupabaseStore.listRaw`).
2. **Envio só pelo clique** (decisão do dono, 19/11/2026): na Nova solicitação (Encomendas, TS e Venda), Enter num campo e Enter ou espaço com o foco em "Enviar" ou "Salvar rascunho" não mandam a solicitação; só o clique ou o toque (`src/components/keyboard-submit-guard.tsx`).
3. **Editar a encomenda** (decisão do dono, 19/11/2026: só enquanto está "Aguardando cliente"; a exceção é a TS com produto novo, que reabre com o Supplier escolhido, docs/WANTED_PRODUCTS.md): o envio guarda o formulário como foi enviado (`requests.sentForm`, na 1ª solicitação do lote). Na página da encomenda, "Editar a encomenda" reabre a tela de onde ela saiu com os dados como estavam (rascunho marcado com `editOf` e o mesmo número; aviso "Editando a encomenda #N"). O envio refaz a encomenda no lugar: mesmo número, mesmo lote e os mesmos ids nas posições que já existiam; o cliente confirma de novo. A versão de antes fica no histórico (`request.edited`); se a nova falhar, a de antes volta. Encomendas enviadas antes de 19/11/2026 não têm o formulário guardado e não mostram o botão (`src/lib/services/request-edit.ts`).

Testes: `tests/unit/request-edit.test.ts`, `tests/unit/db-lookup.test.ts`, `tests/unit/supabase-store.test.ts` e o 2º teste de `tests/e2e/new-request-round.spec.ts`.

## 11.20 Produto único no pedido e aba Análise (dono, 19/11/2026)

1. **Sem produto repetido.** Ao escolher na busca um produto que já está noutra linha do pedido:
   - a linha nova sai;
   - as demais recolhem;
   - a linha que já tinha o produto abre para editar, com o aviso "Este produto já estava no pedido" (`data-request-item-duplicate`).
2. **Uma linha aberta por vez.** Abrir uma linha na tabela "Produtos no pedido" recolhe as outras. Dos produtos que entram pelo histórico ou pela lupa sem quantidade, só o último fica aberto.
3. **Aba Análise.** O produto da linha aberta vai para o contexto da tela (`focusProduct`), e a aba Análise do histórico de compras mostra a análise dele (docs/PURCHASE_HISTORY.md, seção 12).

## 11.21 Análise com meses vazios, "Usar a recomendação" e o preço nomeado (dono, 20/11/2026)

1. **Aba Análise:** meses sem compra com zero até o mês de hoje, a coluna Valor (com "Ver valores e margem") e "Expandir tudo / Recolher tudo" (docs/PURCHASE_HISTORY.md 12.1).
2. **"Usar a recomendação":** a quantidade sugerida vai para o produto aberto, repartida nas entregas do pedido pela demanda de cada uma. A distribuição entre as lojas do grupo é respeitada e o percentual geral do pedido entre as entregas não muda (docs/PURCHASE_HISTORY.md 12.1).
3. **"Exportar JSON"** no canto superior direito do modal "Ver o cálculo". O arquivo traz:
   - o que foi enviado à função, por nome (`inputs`);
   - o que ela devolveu (`outputs`);
   - a resposta do portal (`answer`).

   Serve para importar no Sankhya e conferir o que divergiu (`cotacao-<produto>-<data>.json`). O `QuickDialog` ganhou `headerActions`.

4. **Preço nomeado:** em vez de "Preço", a tela diz qual preço está mostrando, sempre com frete: "Preço WD - com frete" ou "Preço Wellmix · Hiper - com frete". Sem formato escolhido, mostra "Preço - com frete".

## 11.22 Caixa inner exigida pelo cliente (dono, 21/11/2026)

Em cada produto da Nova solicitação (Encomendas, TS e Venda), abaixo da programação: **"Caixa inner exigida pelo cliente"**, "Não" por padrão ou "Sim" com as **peças por inner** (obrigatórias com "Sim"). O inner do cadastro do produto não conta como pedido do cliente: aparece só como dica, sem marcar sozinho. Grava em `requests.innerRequirement`; o rascunho e "Editar a encomenda" voltam com ele; a embalagem da encomenda usa a exigência antes do cadastro. Na cotação de compra, o fornecedor vê a exigência travada e não informa inner (docs/PURCHASE_DEMAND.md, "Inner do cliente, material do catálogo e Sem peso").

## 11.23 Buscador único e País - Porto (dono, 21/11/2026)

Pedido do dono: (1) o "RCA do cliente" era uma lista simples; vira um **componente único**, para reutilizar em todos os formulários, igual ao de Produto: busca por palavras soltas (qualquer ordem, sem acento nem caixa), foto nas opções quando houver e, escolhido, o texto **"Código - Item"** logo abaixo do campo. (2) O **País (de origem)** vira a combinação **"País - Porto"**, porque o pedido fica restrito a um único porto e uma família.

- **Componente único:** o mesmo `SearchPicker` do Produto (`src/components/search-picker.tsx`), agora com dois modos: `endpoint` (busca no servidor, como Produto e Cliente) ou `options` (lista já na tela, busca local com as mesmas regras do banco: `searchWords`/`matchesWords`). Também `summary` ("Código - Item" abaixo do campo), `group` (títulos na lista, ex.: "RCAs já cadastrados para este cliente" e "Outros vendedores"), `disabled` por opção (ex.: BRASIL no TS) e `keywords` (palavras a mais que a busca considera). Textos padrão em `listPickerLabels` (`listPicker.*`). Para trocar outra lista de seleção do sistema: `<SearchPicker options={…} summary name="…" marker="…" />`; o campo escondido mantém o `name` e as ações não mudam.
- **RCA do cliente (cliente sem RCA, seção 7.1 de docs/CUSTOMER_RCA.md):** o buscador no lugar do `<select>`; grava o CODVEND em `rcaCode`, mostra o nome na lista e "CODPARC - APELIDO" abaixo do campo. Com um só RCA do cliente, ele já vem escolhido (como antes).
- **País - Porto:** os portos de cada produto vêm do vínculo produto × fornecedor do Sankhya (`product_suppliers.sankhyaPorts`, só os pares ainda na view, só os portos do país do produto) e do porto preferencial do produto (`sankhyaRefs.AD_IDPORTO`, nome pelo código visto nos vínculos). A lista (`originPorts`, em `/api/requests/order-options` como `ports`) traz cada "PAÍS - PORTO" com quantos produtos embarcam nele; um produto com dois portos conta nos dois. Produto do país **sem porto** no Sankhya fica em **"PAÍS - Porto não informado"** (por último no país), para não sumir da venda (hoje são ~78% dos produtos ativos). Sem país pelo fornecedor, o país do porto do vínculo passa a valer.
- **Filtro:** o Grupo de produto, a busca de produto (`port` em `/api/products/search`) e a lupa (`/api/products/browse`) só oferecem os produtos do país, do porto e da família. O porto escolhido é gravado em `orderTerms.originPort` (código; "" = não informado) e `originPortName`; o servidor confere que o porto existe e que todo produto do catálogo é desse porto (`order_terms_mismatch`). Solicitação ou rascunho de antes, sem o porto, continua valendo para qualquer porto; o rascunho antigo volta sem o país (escolher de novo).
- **Telas:** o campo "País - Porto (de origem)" nas condições do pedido; o resumo recolhido e os detalhes da solicitação mostram "PAÍS - PORTO".
- **Código:** `src/lib/services/product-origin.ts` (`originPorts`, `originPortName`, `portMatches`, `ProductOrigin.ports`), `src/lib/services/order-terms.ts`, `src/components/request-order-terms.tsx`, `src/components/request-people-fields.tsx`; testes `tests/unit/order-terms.test.ts`, `tests/unit/search-picker-local.test.ts` e os E2E `customer-rca.spec.ts` e o `chooseOrderOrigin` de `tests/e2e/helpers.ts`.
- **Fica para depois:** o histórico de compras continua filtrando só pela família (não pelo porto); trocar as outras listas de seleção do sistema pelo buscador, uma tela por vez.
- **País - Porto desfeito (dono, 21/11/2026, com o print do campo em `/app/new-request/ts`):** "quero que retorne a atualização anterior, onde tinha apenas os países". O campo voltou a ser **"País de origem"**, só com os países (como na seção 9), e a busca, a lupa e o Grupo de produto voltaram a filtrar só pelo país e pela família. Voltaram ao que eram antes do País - Porto: `request-order-terms.tsx`, `request-order-terms-view.tsx`, `order-terms-labels.ts`, `request-customer-context.tsx`, `request-product-fields.tsx`, `product-browser.tsx`, `product-origin.ts`, `order-terms.ts` (serviço), `product-search.ts`, as rotas `/api/products/search`, `/api/products/browse` e `/api/requests/order-options`; o módulo de textos `origin-port` virou `list-picker`, só com os textos do buscador. O buscador único (RCA do cliente e o `SearchPicker` com lista local) continua. `orderTerms.originPort`/`originPortName` ficam no tipo, só para as encomendas gravadas nesse intervalo; nada mais os lê nem grava.

## 11.24 Condições do pedido e Entrega em dois quadros (dono, 21/11/2026)

Pedido do dono (com três imagens da tela): o quadro único "Condições do pedido" vira **dois quadros**. Assim quem lança sabe que está nas condições do pedido e, ao passar dessa parte, entra na entrega.

- **Quadro 1, "Condições do pedido":** Tipo de operação, Formato de venda (e o nível Wellmix), Valor total, Forma de pagamento e a Previsão de pagamento. A dica passa a ser "Valem para todos os produtos desta solicitação: tipo de operação, formato de venda e forma de pagamento".
- **Quadro 2, "Entrega":**
  - campos: Re-despacho, Quem chama o transportador, a transportadora e a do re-despacho (quando a Wellmix chama), Valor do transporte, País de origem e Grupo de produto (família);
  - por último, o aviso de que o cliente confirma o pedido;
  - o subtítulo "ENTREGA" de antes virou o título do quadro;
  - a dica: "Como o pedido sai do fornecedor e chega ao cliente. Escolha o país e o grupo antes dos produtos".
- **Recolher:** como antes, os dois quadros se recolhem juntos quando tudo está preenchido, cada um no seu resumo de uma linha:
  - Condições: Operação, Formato, Pagamento e Valor total;
  - Entrega: Re-despacho, Transportador e Origem e grupo.

  Cada quadro tem o seu "Editar" e "Recolher". O "Editar" de um quadro abre só ele, e faltando algo os dois abrem.

- **Não muda:** os campos, os nomes enviados no formulário, as validações, o rascunho, a previsão de preço e o envio. O envoltório `data-order-terms` continua com todos os campos. Cada quadro tem `data-order-terms-section="conditions"` ou `"delivery"`, com o seu `data-order-terms-body`, o seu `data-order-terms-collapsed` e o seu `data-order-terms-toggle`. A leitura das condições na solicitação enviada continua num quadro só.
- **Código:** `src/components/request-order-terms.tsx`, textos `orderTerms.hint`, `orderTerms.deliveryHint` e `orderTerms.collapsed.deliveryHint` (pt, en e zh).
- **Testes:** `tests/e2e/new-request-round.spec.ts` (cada campo no seu quadro, os dois resumos, o "Editar" de um quadro abrindo só ele e o "Recolher" de cada um), `tests/e2e/order-terms.spec.ts` e o `editOrderTerms` de `tests/e2e/helpers.ts`, que abre os dois quadros.

## 11.25 Cadastro rápido de cliente pelo "+" (dono, 21/11/2026)

Pedido do dono (com o print do campo Cliente): um "+" ao lado do campo Cliente da Nova solicitação, para cadastrar um cliente novo só com os dados principais, na própria tela, sem ir para outra.

Decisões do dono (21/11/2026):

| #   | Pergunta                    | Decisão                                                                                                                                                                            |
| --- | --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Quais campos                | O CNPJ, que a Receita (BrasilAPI) completa com razão social, nome fantasia, cidade e UF, telefone e e-mail; dá para corrigir antes de salvar. Obrigatórios: CNPJ e nome.           |
| 2   | CNPJ que já é de um cliente | Bloqueia: não cria outro e oferece o cliente que existe ("Usar este cliente").                                                                                                     |
| 3   | Quem vê o "+"               | Quem lança a solicitação: todo login da Wellmix que abre a Nova solicitação (Encomendas, TS ou Venda), inclusive Vendas. Editar o cliente depois continua em Cadastros → Clientes. |

- **Tela:** o "+" fica ao lado da busca do campo Cliente (`RequestCustomerField`, `data-quick-customer-open`); some na "Compra para estoque". Abre o quadro "Cliente novo" (`src/components/quick-customer.tsx`, um `<dialog>`):
  - o CNPJ com 14 dígitos procura primeiro o cliente que já existe;
  - sem ele, a Receita preenche Nome (fantasia), Razão social, Cidade, UF, Telefone e E-mail;
  - sem resposta da Receita, ou com o CNPJ não encontrado, os dados se digitam.
- **Ao salvar:**
  - o cliente fica escolhido no campo, e o resto da tela reage como numa escolha normal (contatos, login do cliente, RCA e histórico);
  - aparece "Cliente X cadastrado e escolhido no pedido";
  - os campos do quadro não têm `name` e não vão no envio da solicitação. O envio por teclado continua barrado (`KeyboardSubmitGuard`), e o Enter no quadro salva o cliente.
- **Como grava** (`src/lib/services/quick-customer.ts`), igual aos clientes da carga do Sankhya:
  - tipo cliente, CNPJ só com dígitos, pessoa jurídica, país BRASIL e cidade "CIDADE - UF";
  - ativo, com auditoria `party.create`;
  - envio ao Sankhya (`syncSoon`), como no cadastro completo.
- **Trava do CNPJ:** procura o CNPJ só com dígitos (carga) e com máscara (cadastro completo) entre os clientes. Se for de um inativo, não cria e pede a reativação em Cadastros → Clientes.
- **Servidor:** `src/app/app/actions/quick-customer.ts`. `findCustomerByCnpjAction` procura antes de preencher. `quickCustomerAction` confere em zod o CNPJ (dígitos verificadores), o nome e o e-mail, e confere o papel: Wellmix com a Nova solicitação (`canOpenNewRequest`). Quem é de fora ou não abre a Nova solicitação recebe `forbidden`.
- **Fica de fora:** o login do cliente novo. Só o administrador cria o login (Cadastros → Clientes), e é o login do cliente que confirma o pedido. Também fica de fora o cliente pessoa física (CPF), que continua pelo cadastro completo.
- **Testes:**
  - `tests/unit/quick-customer.test.ts`: como grava, a escolha devolvida, a trava com e sem máscara e do inativo, as validações e quem pode;
  - `tests/e2e/quick-customer.spec.ts`: a Vera (Vendas) cadastra pelo "+", o cliente fica escolhido na mesma tela, o mesmo CNPJ oferece o existente e a busca acha o cliente novo.

## 11.26 Preço sem frete e com frete do formato (dono, 22/11/2026)

Pedido do dono: ao consultar o preço na API, a tela traz sempre os dois preços do formato escolhido, sem frete e com frete. Vale para as três telas da Nova solicitação (`/app/new-request/ts`, `/app/new-request/sale` e `/app/requests/new`), que usam o mesmo quadro.

- **A consulta não muda:** a cotação V2 do Sankhya (`FN_AD_ENC_COTACAO_V2_WELL`) já devolve as quatro colunas, e `/api/price-forecast` já manda todas para a tela. Muda só o que o quadro verde mostra.
- **Quais colunas:**

  | Formato                              | Sem frete             | Com frete                       |
  | ------------------------------------ | --------------------- | ------------------------------- |
  | WD                                   | `PRECO_WD_REFERENCIA` | `PRECO_WD_COM_FRETE_REFERENCIA` |
  | Wellmix (Pleno…Super) ou sem formato | `PRECO_PRODUTO_META`  | `PRECO_COM_FRETE_REFERENCIA`    |

- **Na tela:** nesta ordem, "Preço WD - sem frete" (ou "Preço Wellmix · Hiper - sem frete"), "Preço WD - com frete", "Valor total - com frete" e "Valor total - sem frete" (menor, abaixo). Sem formato escolhido, "Preço - sem frete" e "Preço - com frete". Coluna sem valor mostra "—".
- **O que continua com frete:** o Valor total da linha (preço com frete × quantidade), a soma do pedido nas condições, a previsão de pagamento e o Preço total gravado no envio (`requests.priceForecast`, seção 11.16).
- **Valor total - sem frete** (dono, 22/11/2026, depois do merge): abaixo do "Valor total - com frete", o preço sem frete × quantidade, em letra menor, itálico e cinza escuro (não preto). É só consulta: não entra na soma do pedido nem na previsão de pagamento. Sem quantidade, mostra o mesmo aviso do total com frete.
- **Decisão do dono (22/11/2026):** no formato Wellmix, o preço sem frete é `PRECO_PRODUTO_META`.
- **"Ver o cálculo":** as duas colunas que estão na tela aparecem destacadas, com "Na tela".
- **Código:** `src/components/price-forecast.tsx` (`priceNoFreight`, `shownColumns`); textos `priceForecast.priceOfNoFreight`, `priceForecast.priceNoFormatNoFreight` e `priceForecast.rowTotalWithFreight` em `src/i18n/modules/new-request-ui.ts`. Os testes E2E `order-terms.spec.ts` (Wellmix · Hiper) e `new-request-round.spec.ts` (WD) conferem os dois preços.

## 11.27 Cotação na confirmação e lembrete da confirmação (dono, 22/11/2026)

Pedido do dono: "1 - manda direto para a Estratégia, quero que já vá direto essa cotação para os fornecedores, tanto o da última compra como todos os outros parceiros da mesma família do produto, da linha. 2 - criar o lembrete da confirmação do cliente".

- **Cotação na confirmação:** o cliente confirma e a encomenda entra sozinha na Estratégia de Compra, sem o "Enviar para cotação"; a cotação sai na hora. As regras estão em docs/PURCHASE_DEMAND.md, "Cotação na confirmação do cliente".
- **Lembrete da confirmação** (`src/lib/services/confirm-reminders.ts`, regras em `src/lib/confirm-reminders.ts`):
  - roda no job diário `/api/jobs/reminders` (8h de Brasília);
  - um lembrete por dia para cada encomenda que espera o cliente há pelo menos um dia (20 h de folga para o horário do job). O lote inteiro recebe um aviso só;
  - vai para o mesmo login do aviso inicial: o login com acesso ou, sem ele, todos os logins ativos do cliente. Chega pelo portal, e-mail e WhatsApp (os dois ainda simulados), no idioma do login: "Lembrete: confirme o pedido nº N";
  - para no limite das Configurações, "Lembretes ao cliente para confirmar a encomenda" (`customerConfirmReminderMax`, padrão 3, de 0 a 10; 0 desliga);
  - com o último lembrete, o vendedor que lançou a encomenda é avisado uma vez ("Cliente ainda não confirmou: encomenda nº N · cliente"); sem ele ativo, o administrador;
  - cliente sem login ativo: não há quem lembrar e a contagem não anda (o administrador já tem "Login do cliente a definir");
  - a contagem fica em `orderTerms.confirmReminders` (`count`, `lastAt`, `sellerNotifiedAt`) de cada solicitação do lote, sem coluna nova. "Editar a encomenda" refaz as condições e zera a contagem; a encomenda refeita volta a avisar o cliente;
  - a Wellmix vê na encomenda, abaixo do "Aguardando o cliente", "Lembretes enviados ao cliente: N · último em …"; a auditoria registra cada lembrete (`request.confirm_reminder`, sem login: "Sistema").
- **Testes:** `tests/unit/auto-quote-confirm.test.ts` (regras e job com o relógio) e `tests/e2e/turns.spec.ts`.

## 12. Em aberto (para o dono)

- **Telefone do representante/vendedor:** o login do portal não tem telefone; a regra "não pode ser igual ao do representante" confere só o e-mail.
- **Carga no banco (outro dia):** o fornecedor de cada produto (`TGFPRO.CODPARCFORN`) e a família de cada produto (a consulta da seção 11.1), para não depender da leitura pela API.
- **Envio ao Sankhya:** tipo de operação, formato, transportadora e re-despacho ainda não vão para a nota do Sankhya.
- **Venda (tipo de operação):** fica desabilitada até o dono liberar; com ela, BRASIL volta a valer.
