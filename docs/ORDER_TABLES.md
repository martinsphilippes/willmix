# Tabelas padrão: pedidos e itens do pedido

## A regra que vale hoje

- **Completude, com quem está e prazo em toda lista de nível 1** (dono, 24/12/2026): a tabela que o passo do menu abre, em qualquer visão (Wellmix, Supplier, agência, despachante, cliente…), mostra em cada linha quanto das atividades dela naquele passo já foi feito, com quem está a pendência e o prazo (SLA) dela, com "Atrasada há N dias" em vermelho. Detalhe na seção "Completude, com quem está e prazo".
- **O que vem só da encomenda fica no fim** (dono, 28/12/2026): em Pedidos e nas listas dos passos ("Todos no passo"), Prazo e Forma de pagamento, Faturamento, VIP, Grupo econômico, Cliente nº e Cliente são as últimas colunas, antes das ações (`REQUEST_COLUMNS`, `OrderRequestHeads`, `OrderTermsTds part`): no pedido que não nasceu de uma encomenda elas vêm vazias. Encomendas, Reposição, Pre-order e Ordens de venda seguem a ordem abaixo.
- Tabelas padrão (dono, 22/11/2026): as mesmas colunas, na mesma ordem, em toda lista de pedidos (Nº do pedido, Data negociação, Tipo de venda, Prazo e Forma de pagamento, Faturamento, VIP, Grupo econômico, Cliente nº e nome, Status = o que espera, Situação = o momento do passo, Prazo resposta, Itens, Entregas, Total CBM, Valor total e Fornecedor interno) e em toda tabela de itens do pedido; `src/lib/order-table.ts` (`ORDER_COLUMNS`, `ORDER_ITEM_COLUMNS`, `orderTermsCells`). Aplicada em Encomendas e em Pedidos (lista e painel de itens; condições pela solicitação ligada, `src/lib/services/order-cells.ts`); em Cotação, Reposição e Ordens de venda (23/11/2026, só Wellmix) as colunas padrão vêm primeiro e as próprias da tela no fim (`src/components/order-standard-cells.tsx`; uma cotação = uma solicitação = um cliente); a tabela de itens também na página do pedido, nos produtos da cotação e na ordem de venda (padrão primeiro, colunas próprias no fim) e a lista "Todos no passo" das telas do fluxo (`flow-all.tsx`); a seção 3 lista o que o portal não tem (IPI, prazo do cadastro, boleto).

<!-- fim da regra -->

Pedido do dono (22/11/2026). Toda tela que lista pedidos (encomenda, pedido, cotação ou solicitação ao fornecedor) usa as mesmas colunas, na mesma ordem; e toda tela que lista os itens de um pedido usa outro conjunto fixo. O que colaborador externo não vê hoje continua sem ver.

A ordem das colunas e a leitura das condições do pedido ficam em `src/lib/order-table.ts` (`ORDER_COLUMNS`, `ORDER_ITEM_COLUMNS`, `orderTermsCells`); os textos, em `src/i18n/modules/order-table.ts`.

## 1. Tabela de pedidos

| #   | Coluna          | O que mostra                                                | De onde vem hoje                                      | Quem vê                |
| --- | --------------- | ----------------------------------------------------------- | ----------------------------------------------------- | ---------------------- |
| 1   | Nº do pedido    | O número do pedido (um só; o nº AFV saiu até segunda ordem) | `requests.number`                                     | Todos                  |
| 2   | Data negociação | Dia em que o pedido foi lançado                             | `requests.createdAt`                                  | Todos                  |
| 3   | Tipo de venda   | Trading Sales (encomenda) ou Wellmix STK (estoque)          | `orderTerms.operationType`; estoque e reposição = STK | Todos                  |
| 4   | Prazo pgto.     | Número de parcelas                                          | `orderTerms.paymentPlan.installments`                 | Todos                  |
| 5   | Forma pgto.     | Forma de pagamento escolhida no pedido                      | `orderTerms.paymentPlan.name`                         | Todos                  |
| 6   | Faturamento     | WX (Wellmix) ou WD (distribuidora)                          | `orderTerms.saleFormat`                               | Todos                  |
| 7   | VIP             | Nível do cliente no pedido                                  | `orderTerms.wellmixTier`                              | Wellmix                |
| 8   | Grupo econômico | Grupo do cliente no Sankhya                                 | `parties.economicGroupName`                           | Wellmix                |
| 9   | Cliente nº      | Código do cliente no Sankhya                                | `parties.sankhyaCode`                                 | Wellmix                |
| 10  | Cliente nome    |                                                             | `parties.name`                                        | Wellmix                |
| 11  | Status          | O que o pedido está esperando (de quem é a vez)             | `requestNextStep().who` (docs/TURNS.md)               | Todos                  |
| 12  | Situação        | O momento do passo em que ele está, com quem pode agir      | `requestNextStep()`                                   | Wellmix                |
| 13  | Prazo resposta  | Prazo (SLA) da ação esperada; vermelho quando atrasado      | `stepDue`                                             | Todos                  |
| 14  | Itens           | Quantos produtos diferentes                                 | `requestComposition`                                  | Todos                  |
| 15  | Entregas        | Quantas entregas foram programadas no pedido                | `schedule.items`                                      | Todos                  |
| 16  | Total CBM (m³)  | Cubagem total                                               | `encomendaTotals().cbm`                               | Todos                  |
| 17  | Valor total     | Valor previsto do pedido, com frete                         | `priceForecast.total`                                 | "Ver valores e margem" |
| 18  | Fornecedor      | A partir de quando o pedido o define                        | `orders.supplierId` do pedido da solicitação          | Wellmix                |

Dado que o portal não tem aparece como "—"; nada é inventado.

Saíram da lista (seguem na página do pedido e no CSV): Peças, Master, Inner, Cont./prog., Analista e Data (que virou "Data negociação").

### Onde já está aplicada

- **Encomendas** (`/app/requests`), para a Wellmix e para o cliente.
- **Pedidos** (`/app/orders`). As condições (tipo de venda, pagamento, faturamento, VIP, grupo, cliente nº, entregas, m³ e valor) vêm da solicitação ligada a cada pedido (`orders.requestId`), lidas só para as linhas da página (`src/lib/services/order-cells.ts`). Pedido que veio só do Sankhya, sem solicitação no portal, mostra "—" nessas colunas. Nesta tela:
  - Status = de quem é a vez (encerrado ou cancelado, isso mesmo); Situação = o marco atual (com "Travado" quando está); Prazo resposta = o prazo do marco.
  - **O Status é clicável** (dono, 24/11/2026, pedido repetido: "o status tem que ser clicável e direcionar para o local certo... padrão em toda linha de tabela que tenha status"): o selo de quem está com a vez ("Aguardando Wellmix") é um link para onde se faz a etapa em aguardo, o mesmo lugar da pendência, com a seta "›" (`StatusLink`, `src/components/status-link.tsx`). Encomendas e Reposição: pelo passo (`requestStepHref`, `src/lib/request-step-href.ts`: a confirmação do cliente na encomenda, o envio na página da encomenda, a Estratégia de compra e a decisão, o quadro da cotação de compra, a solicitação ao fornecedor ou o quadro da amostragem, o quadro "Gerar pedido de compra" e o pedido); Pedidos: o pedido; Cotação: o quadro da cotação de compra ou a solicitação ao fornecedor no passo dela; Cotação de compra: o quadro da cotação; Todos no passo: o pedido no passo (ou o pedido, quando o que falta é de outro passo). Sem lugar ou sem a tela, o selo fica como era. A Próxima ação de Encomendas usa o mesmo link.
  - Quem vê o quê: fornecedor e demais parceiros só veem Nº, Data, Status, Situação, Prazo e Itens (o que já viam); o cliente vê também as condições, as entregas e o m³ do pedido dele; VIP, grupo, cliente e fornecedor só a Wellmix; o valor, só com "Ver valores e margem".
  - Saíram da tabela: Progresso (a barra), a situação da linha (Em andamento, Travado…) e Atualizado. Os três filtros seguem valendo, acima da tabela.

- **Cotação** (`/app/supplier-requests`), **Reposição** (`/app/replenishment`) e **Ordens de venda** (`/app/sales-orders`), só para a Wellmix (dono, 23/11/2026): as colunas padrão primeiro, na ordem, e as colunas próprias de cada tela no fim. Cabeçalhos e células comuns em `src/components/order-standard-cells.tsx`.
  - **Cotação**: no fim, Origem, Resposta, Finalizada e, em Encerradas, o pedido ("Gerar pedido"). Saíram Quantidade, Containers por programação e "Criada em" (virou Data negociação). Status = de quem é a vez; Situação = o momento da cotação ou de cada produto; Prazo resposta = o prazo do convite ou o SLA. O fornecedor segue com a lista dele, sem as colunas de cliente e de venda.
  - **Um cliente por cotação**: cada cotação nasce de uma solicitação só, inteira (regra de 18/11/2026, `assertWholeRequest`), então o cliente e as condições vêm dessa solicitação. A cotação de book não tem cliente ("—"). Conferido em produção em 23/11/2026: nenhuma cotação com mais de uma solicitação.
  - **Reposição**: no fim, Fonte e Data desejada. Saíram Produto e Quantidade (o produto fica na dica da coluna Itens e na página da solicitação). Tipo de venda = Wellmix STK.
  - **Ordens de venda**: no fim, Sankhya e Entrega. A ordem sai do estoque e não tem solicitação ligada: Tipo de venda = Venda, Forma de pagamento = a condição da ordem, Valor = soma das linhas; Prazo, Faturamento, VIP, Entregas, m³ e Fornecedor ficam "—".

- **Passos do fluxo** (aba "Todos no passo" de cada tela de passo, `src/components/flow-all.tsx`), só para a Wellmix (23/11/2026): colunas padrão primeiro e, no fim, "Em aberto no passo" e "Há quantos dias". Desde 24/12/2026, também Completude, Com quem está e Prazo, na lista da Wellmix e na do parceiro (seção "Completude, com quem está e prazo"). A aba Pendências do passo é uma lista de tarefas, não de pedidos, e não muda.

## Completude, com quem está e prazo

Pedido do dono (24/12/2026): "em todas as tabelas de nível 1 (ex.: /app/flow/order/art, /app/flow/production/sample), em qualquer visão, temos que ter os campos de completude das atividades de cada linha, naquele passo, como acontece em /app/supplier-requests" e "sempre temos que ter visibilidade de com quem está a atividade (ou pendência) e o SLA desta atividade pendente e se está atrasada ou não".

As três colunas vêm de `src/components/situation-cells.tsx`, iguais em toda lista:

| Coluna        | Peça           | O que mostra                                                                                        |
| ------------- | -------------- | --------------------------------------------------------------------------------------------------- |
| Completude    | `CompletionTd` | O percentual e a barra; "3 de 5 atividades" ao passar o mouse. Só conta as atividades daquele passo |
| Com quem está | `TurnTd`       | "Aguardando Supplier", "Aguardando Wellmix"; quem está com a vez lê "Aguardando você"               |
| Prazo         | `SlaTd`        | A data do prazo e "Faltam N dias", "Vence hoje" ou, em vermelho, "Atrasada há N dias"               |

- **Nas listas dos passos** (`/app/flow/<bloco>/<passo>`, abas Pendências e Todos), a conta é uma só: `stepSituations` (`src/lib/services/step-situation.ts`) junta as atividades do passo na linha, e `situationOf` (`src/lib/step-situation.ts`) tira a completude, a vez (a pendência de prazo mais curto) e o prazo. Pedido com vários produtos é uma linha só: a completude soma os produtos.
- **Nas listas com tela própria**, a mesma leitura com a regra do assunto: Books (o preparo e, depois do envio, os itens trabalhados), Trade Sales e Reposição (confirmar, escolher a estratégia, decidir a compra e gerar o pedido), Pre-order, Estratégia de compra, Pre-order de compra, Solicitação de Container, Cadastrar produto, Ordens de venda, Carteira, contagens do estoque, fichas do Supplier e Revisões.
- **Prazo**: toda atividade tem um, configurável no portal (dono, 24/12/2026; docs/SLA_PANEL.md, "A regra que vale hoje"): a lista usa `activityDueAt` com os dias das Configurações, nunca `dueAt={null}`. As três colunas ficam onde estão, fora do começo da tabela (dono, 24/12/2026). A conta é de `dueSla` (`src/lib/due.ts`). O dia do prazo ainda não é atraso; o prazo por hora (bolsão das agências, trava do book) atrasa na hora.
- **Sem parceiro definido**, a atividade está com a Wellmix, que é quem designa. As atividades da importação usam o prazo do marco do pedido.
- **De fora, com o motivo no teste**: Seleção de itens (a linha sai quando é escolhida ou recusada), saldo do Estoque, painel do cliente, Financeiro (os títulos têm vencimento) e Produtos (catálogo).
- O teste `tests/unit/situation-cells-rule.test.ts` reprova a lista de nível 1 sem as três colunas; passo novo com tela própria entra em `LISTS`.

## 2. Tabela de itens do pedido

| #   | Coluna              | O que mostra                                         | De onde vem hoje                                                  |
| --- | ------------------- | ---------------------------------------------------- | ----------------------------------------------------------------- |
| 1   | Seq.                | A ordem do produto no pedido                         | Ordem em que foram pedidos                                        |
| 2   | Foto                |                                                      | Fotos do cadastro do produto                                      |
| 3   | Situação            | O momento do passo em que o produto está             | `requestDisplayStatus`                                            |
| 4   | Status              | O que ele espera (de quem é a vez)                   | `requestNextStep().who`                                           |
| 5   | Prazo resposta      | Prazo (SLA) da ação esperada                         | `stepDue`; sem ação com prazo, o prazo da solicitação             |
| 6   | Código Wellmix      |                                                      | `products.sku`                                                    |
| 7   | Descrição           | Nome, variação e a especificação pedida (numa linha) | `requests.productName`, `specification`                           |
| 8   | Valor s/ IPI        | "—": o portal ainda não tem (dono, 22/11/2026)       | —                                                                 |
| 9   | Valor com IPI       | Preço Wellmix (não WD) por peça, sem frete           | `priceForecast.wellmixPrice` (`PRECO_PRODUTO_META`)               |
| 10  | Valor IPI com frete | Preço Wellmix por peça, com frete                    | `priceForecast.wellmixWithFreight` (`PRECO_COM_FRETE_REFERENCIA`) |
| 11  | Pçs na caixa        | Peças por caixa master                               | `RequestPacking.perBox`                                           |
| 12  | Pçs na inner        | Peças por caixa inner                                | `RequestPacking.inner`                                            |
| 13  | Qtd. caixas         | Caixas master do pedido                              | `RequestPacking.boxes`                                            |
| 14  | Qtd. peças          | Peças do pedido                                      | `TotalsLine.pieces`                                               |
| 15  | CBM total (m³)      |                                                      | `RequestPacking.cbmTotal`                                         |

- Os três valores só aparecem para quem tem "Ver valores e margem".
- Os dois preços Wellmix passaram a ser gravados junto com a previsão de venda (`wellmixPrices`, campos novos dentro de `requests.priceForecast`, sem coluna nova no banco). Previsão gravada antes disso mostra só o "com frete", e só quando o formato não era WD.
- No nível do produto não há linha que abra mais informação; o nome leva à ficha do produto.
- Saíram desta tabela MOQ, Programações e Pedido (seguem nos totais do pedido, na ficha do produto e no CSV).

Aplicada na **página do pedido da encomenda** (`/app/requests/batch/<id>`, enviada e rascunho) e no **painel de itens da tela Pedidos** (os itens da linha escolhida). No painel de Pedidos saíram Cód. do item, Cor, Peso, Preço unitário de compra, Valor, Fornecedor, Pedido e Progresso (seguem na página do pedido); os dois preços Wellmix aparecem quando o pedido é de um produto só com solicitação no portal. Aplicada também (23/11/2026), com as colunas padrão primeiro e as próprias da tela no fim:

- **Página do pedido** (`/app/orders/<id>`, "Itens do pedido"): no fim, Preço unitário e Total de compra (FOB), só com "Ver preço de compra". Situação, Status e Prazo são os do pedido (o marco atual, de quem é a vez e o prazo do marco), iguais em todos os itens. A variação foi para dentro da Descrição. Foto, Código e Pçs na inner só para quem já via a foto (Wellmix e certificadora); m³ só a Wellmix; os preços Wellmix só com "Ver valores e margem" e quando o pedido é de um produto só.
- **Cotação** ("Produtos da cotação", só Wellmix): no fim, Inner exigida. Situação, Status e Prazo são os da cotação; os preços Wellmix vêm da encomenda de cada produto.
- **Ordem de venda** (`/app/sales-orders/<id>`): no fim, Preço unitário da ordem, Reserva e Remover. Os três valores padrão ficam "—" (a ordem não guarda preço com e sem IPI); a quantidade segue editável na coluna Qtd. peças.

Falta nas listas dos passos do fluxo.

## 3. Decisões do dono (22/11/2026)

1. **Nº do pedido**: o número do portal; quando o pedido existe no Sankhya, o Track ID aparece junto.
2. **Prazo e forma de pagamento**: os que ficaram registrados no pedido (a forma escolhida e o número de parcelas). Sem campo novo no cadastro do cliente.
3. **IPI**: o valor com IPI é o preço Wellmix (não WD). Sem IPI o portal não tem por enquanto ("—").
4. **Largura**: a tabela de pedidos tem 18 colunas e rola para o lado; fica assim.

O que o portal continua sem ter: uma data de negociação própria (uso a data em que o pedido foi lançado), o valor "Wellmix STK" gravado (mostro STK no estoque da Wellmix e na reposição) e o VIP no cadastro do cliente (fica no pedido; há um sexto nível, Evo).

## 4. Preço de compra nunca para o cliente (dono, 23/11/2026)

O preço original, negociado com o fornecedor, **nunca** aparece para o cliente, em nenhuma tabela. Nas tabelas padrão, o preço de compra (Preço unitário e Total FOB na página do pedido) só sai por `canSeeOrderPurchasePrice` (a Wellmix com "Ver preço de compra", o fornecedor do pedido e o despachante do pedido); os três valores padrão são preços de venda Wellmix, e mesmo esses só com "Ver valores e margem". O teste `tests/unit/purchase-price-customer.test.ts` trava que o login de cliente fica de fora em qualquer combinação. Coluna nova com preço de compra: sempre atrás dessa mesma função, nunca atrás de "é Wellmix ou é dono do pedido".

## 5. O fornecedor na tabela padrão (dono, 24/11/2026)

O dono viu a lista de cotações do fornecedor (`/app/purchase-quotes`) com só oito colunas e pediu o padrão inteiro. Agora a lista dele tem as 18 colunas, na ordem padrão, e a tabela dos produtos da cotação tem as 15 da tabela de itens, com "Seu preço" e "Sua resposta" no fim.

O que cada coluna mostra para ele:

| Coluna                                                                                  | Para o fornecedor                                                                                                          |
| --------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Nº, Data negociação                                                                     | O número da cotação e o dia do convite.                                                                                    |
| Tipo de venda, Prazo, Forma de pagamento, Faturamento, VIP, Grupo econômico, Cliente nº | "—": são as condições da venda da Wellmix ao cliente dela, que não saem para quem é de fora.                               |
| Cliente                                                                                 | "Wellmix" (quem compra dele). O cliente final nunca aparece.                                                               |
| Status, Situação, Prazo resposta                                                        | De quem é a vez, o momento da resposta dele e o prazo do convite.                                                          |
| Itens, Entregas                                                                         | Produtos da cotação e programações.                                                                                        |
| Total CBM                                                                               | Pela caixa da ficha dele; sem ficha, pela do nosso cadastro. Só sai quando todo produto tem a conta (`supplierQuotesCbm`). |
| Valor total                                                                             | O total da resposta dele, na moeda dele.                                                                                   |
| Fornecedor                                                                              | A empresa dele.                                                                                                            |

Na tabela de itens: Código é o código Wellmix do produto; Valor s/ IPI, Valor com IPI e Valor IPI com frete ficam "—" (preços de venda da Wellmix); o preço dele segue na coluna "Seu preço".

## 6. Compra na tabela de itens (dono, 09/12/2026)

Na tabela de itens do pedido, logo depois da **Descrição**, três colunas novas: **Incoterm | Moeda | Valor compra** (`ORDER_ITEM_COLUMNS`, `PURCHASE_ITEM_COLUMNS` em `src/lib/order-table.ts`). O valor é só o número (a moeda está na coluna antes, `purchaseNumber`), por peça. Só aparecem para quem vê o preço de compra (seção 4: `canSeeOrderPurchasePrice`/`canSeePurchasePrice`); o cliente nunca as vê.

De onde vem cada uma, por tela:

| Tela                           | Incoterm                                                                | Moeda                | Valor compra                                                                                         |
| ------------------------------ | ----------------------------------------------------------------------- | -------------------- | ---------------------------------------------------------------------------------------------------- |
| Página do pedido               | `orders.incoterm` ou o do pedido de importação (`importTerms.incoterm`) | `orders.fobCurrency` | `order_items.unitPrice` (o antigo "Preço unit." do fim da tabela veio para cá; o Total segue no fim) |
| Pedidos (itens da linha)       | `orders.incoterm`                                                       | `orders.fobCurrency` | `order_items.unitPrice`                                                                              |
| Ordem de venda                 | o do pedido de compra de onde vem a mercadoria                          | idem                 | o item desse pedido de compra                                                                        |
| Cotação de compra (Wellmix)    | a resposta que levou o produto                                          | idem                 | o preço fechado do produto nela; sem vencedor, "—"                                                   |
| Cotação de compra (fornecedor) | a resposta dele                                                         | idem                 | o preço que ele enviou (era o "Seu preço" do fim da tabela)                                          |
| Encomenda (produtos)           | o do pedido ligado                                                      | idem                 | o item do pedido ligado; sem pedido, "—"                                                             |
