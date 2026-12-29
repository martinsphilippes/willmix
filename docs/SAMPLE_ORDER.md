# Pedido de amostras (contrato secundário do pedido de compra)

## A regra que vale hoje

Só o pedido de origem book tem amostras: cinco pedidos filhos, Amostra 1 a 5, com 3 peças por variação cada (1 a 4 para o Brasil, 5 para a China), que entram no passo Amostra com a primeira inspeção aprovada de uma Entrega (docs/SAMPLE_FLOW.md), na TOP do pedido (1100). As quantidades 5 × 3 num documento só e a TOP 1003 são do desenho antigo.

Em caso de conflito, vale a decisão mais nova; entre os itens abaixo, a de cima.

- **Pedido de amostras filho do pai** (dono, 17/12/2026; vale por cima): o pedido de amostras nasce na criação do pedido como mais um filho do pai (`orders.sampleOrder`, `spawnSampleOrder`; chave "Pedido de amostras" na tela, ligada de saída), com 5 × 3 peças por variação e o contrato com as duas assinaturas, e vai ao Sankhya na confirmação (a TOP do pedido, 1100, com `AD_TIPOIMPORTACAO` = A e o `AD_NUNOTAPAI` do pai; a 1003 saiu, técnico do Sankhya); o pedido da consulta sem programação também vira pai de uma entrega (`orders.samplesApart`); o PDF e o Excel do contrato nunca são do pai, só da 1ª entrega e do pedido de amostras desde que nascem e das outras entregas quando saem da espera (`contractDocumentReady`). Cinco amostras e emergenciais (dono, 17/12/2026, seção "Cinco pedidos de amostra e as amostras emergenciais"; vale por cima): só o pedido de origem book (item de book só na 1ª compra do produto, `inquiryOrderOrigin`; book e fora de book não se misturam, `inquiry_order_mixed_origin`), e sempre ele, nasce com 5 pedidos filhos Amostra, cada um com 3 peças por variação (`spawnSampleOrders`, `orders.sampleIndex`); o pai é o "Master control" e os filhos "Entrega N" e "Amostra N" (`src/lib/order-kind.ts`); no Master control, "Fazer as amostras emergenciais" cria mais 5 com ETD = hoje + `urgentSampleEtdDays` (padrão 3; `sampleUrgent`, `sampleEtd`), que começam no Contrato e no Sinal e, com o sinal pago, abrem a etapa Amostras (1 a 4 ao Brasil, 5 à China; dono, 18/12/2026; `startUrgentSample`, `URGENT_SAMPLE_DEPS`) e, só com a amostra validada, o Booking do agente de carga (dono, 24/12/2026; docs/SAMPLE_FLOW.md); no Sankhya, chaves `S` e `S2`…`S10`.

<!-- fim da regra -->

> **17/12/2026 (dono; vale por cima do resto deste documento para os pedidos novos):** o pedido de amostras é um **pedido filho do pai**, nascido junto com o pedido. Ver "Pedido de amostras filho do pai", no fim.

> **02/12/2026 (docs/INQUIRY_ORDER.md, seção 12):** com programação de compra, o pedido de amostras existe só no primeiro filho (a amostra é do pedido); aceito pelo fornecedor, vai ao Sankhya como filho do pedido pai (desde 17/12/2026 na TOP do pedido com `AD_TIPOIMPORTACAO` = A; antes, na TOP 1003).

Mapa do processo, etapa Pedido: P10 (regras de mix) e P17 (contratos secundários de amostras). Decisões do dono (13/11/2026):

- **Quantidade**: para cada produto do pedido, **5 × 3 × Nm** peças, onde Nm é o número de variantes ativas do produto (sem variantes cadastradas, conta 1). É a "regra de mix/assortment" do quadro; o "12+3" do quadro não representa nada.
- **Documento à parte** do contrato (documento do pedido), com aceite próprio do fornecedor.
- **Decidir sempre**: antes de a Wellmix assinar o contrato, ela gera o pedido de amostras ou marca "sem amostras". A assinatura espera.
- Destino das amostras: o show room no Brasil e a agência de marketing na China. A retirada e os envios (R12 a R15) são da etapa Produção e ainda não estão no portal.

## Como funciona

1. As raias concluem e o pedido chega ao contrato (etapa "Contrato e assinaturas").
2. A Wellmix abre **Pedido de amostras** (`/app/orders/{id}/samples`, atalho na linha do pedido e no documento do pedido) e:
   - **Gera o pedido de amostras**: as linhas saem pela regra (produto, variantes, peças) e o fornecedor é avisado; ou
   - **Sem amostras neste pedido** (motivo opcional): o aceite do fornecedor fica dispensado.
3. Só então a Wellmix assina o contrato (`signature_samples_pending`). No documento do pedido, ela vê o aviso com o atalho.
4. O fornecedor do pedido abre a mesma tela, confere e **aceita** (nome completo + "li e concordo"), sobre a versão que viu (`hash`). A Wellmix é avisada.
5. A etapa do contrato conclui com as duas assinaturas, o pedido de amostras aceito (ou dispensado) e o sinal (docs/PURCHASE_ORDER.md, seção 1a).

Cada rodada de uma programação de compra (pedido filho) tem o próprio contrato e o próprio pedido de amostras; a Wellmix marca "sem amostras" nas rodadas que não precisam.

## Itens e prazos

| Item                                                                | Quem       | Depende de                | Prazo                          |
| ------------------------------------------------------------------- | ---------- | ------------------------- | ------------------------------ |
| `sample_order` "Pedido de amostras definido"                        | Wellmix    | início do contrato        | `purchaseSignatureSlaDays` (2) |
| `sample_order_supplier` "Pedido de amostras aceito pelo fornecedor" | fornecedor | pedido de amostras gerado | `purchaseSignatureSlaDays` (2) |
| `order_signed_wellmix`                                              | diretorias | `sample_order`            | `purchaseSignatureSlaDays` (2) |

Os dois itens só concluem pela tela do pedido de amostras (`sample_order_required`).

## Dados

Sem tabela nem coluna nova: o documento (linhas, decisão, quem e quando, versão) fica no `value` do item `sample_order`; o aceite, no `value` de `sample_order_supplier`. Pedidos já abertos antes desta entrega não têm os itens e seguem como antes.

## Código

- Regras puras: `src/lib/sample-order.ts` (`sampleQuantity`, `sampleLines`, `sampleOrderHash`).
- Serviço: `src/lib/services/sample-order.ts`; ação: `src/app/app/actions/sample-order.ts`; tela: `src/app/app/orders/[id]/samples/page.tsx`.
- Ordem: `prerequisitesOf` em `src/lib/purchase-lanes.ts`; itens em `PURCHASE_CONTRACT_REQUIREMENTS` (`src/lib/workflow/templates.ts`).
- Textos: `src/i18n/modules/sample-order.ts`. Testes: `tests/unit/purchase-order.test.ts` e o E2E do caminho principal.

## Pedido de amostras filho do pai (dono, 17/12/2026)

Pedido do dono: "o pedido de amostra criado juntamente com a criação do pedido, sendo este mais um pedido filho do pai"; e "nos documentos gerados em PDF e Excel temos que gerar apenas o dos filhos que estão na hora de ir para a produção; hoje estamos gerando do pedido pai, o que está errado". Respostas do dono às dúvidas (mesmo dia):

| Dúvida                                     | Resposta do dono                                                                                                                    |
| ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| Pedido de uma entrega só (sem programação) | **Vira pai + entrega + amostra**, como a programação (o pai não tem documento)                                                      |
| "Sem amostras"                             | **Chave na criação**: "Pedido de amostras" na tela de criação do pedido, ligada de saída; desligada, o filho das amostras não nasce |
| Como o fornecedor confirma                 | **Contrato com as duas assinaturas**, igual às entregas (no lugar do aceite simples da tela de amostras)                            |
| Documento das entregas da 2ª em diante     | **Quando a entrega sai da espera** (no dia de começar, com a Preparação do pai pronta)                                              |

Como ficou:

1. **Criação do pedido** (`/app/supplier-requests/<id>/order`, `confirmInquiryOrder`): o pedido nasce pai, com a marca `orders.samplesApart`; sem programação, com uma entrega só, no dia da criação (`createPurchaseOrder`, opção `samplesApart`). As entregas nascem em espera como antes (`spawnWaitingRounds`) e, com a chave ligada (`importTerms.samples`), o **pedido de amostras** nasce junto (`spawnSampleOrder`, `src/lib/services/purchase-rounds.ts`): `orders.sampleOrder`, filho do pai, em espera, com 5 × 3 peças por variação de cada produto do pai e o preço negociado.
2. **Itens antigos fora:** com `samplesApart`, nem o pai nem os filhos têm "Pedido de amostras definido" e "aceito pelo fornecedor" a fazer (`templates.ts`); a assinatura da Wellmix não espera a tela de amostras. A 1ª entrega guarda, feito e não obrigatório, o registro do que foi pedido (`recordSamplesOnFirstRound`), só como registro: desde 23/12/2026 quem passa pela Amostra são os pedidos de amostras, nunca a entrega (docs/SAMPLE_FLOW.md).
3. **Contrato das amostras:** o pedido de amostras sai da espera com a Preparação do pai pronta, sem esperar data (`spawnParent`), e começa no contrato com as duas assinaturas, como uma entrega. O pai só encerra depois de ele também começar.
4. **Sankhya:** na confirmação vão o pai, as entregas e o pedido de amostras (técnico do Sankhya, 17/12/2026: a mesma TOP do pedido, 1100, só com `AD_TIPOIMPORTACAO` = A, e o `AD_NUNOTAPAI` do pai; a TOP 1003 não é mais usada; chave `WMX-<id do pai>-S`), na mesma conferência de duplicidade (`sendNote`); o NUNOTA e o track ficam no pedido de amostras. O envio pelo aceite (`sendSampleOrderToSankhya`) segue só para os pedidos antigos.
5. **Documento (PDF e Excel):** nunca o do pai (`contractDocumentReady`, `src/lib/purchase-rounds.ts`); a 1ª entrega e o pedido de amostras desde que nascem; as outras entregas quando saem da espera. Vale também para os pedidos antigos. As rotas `/api/orders/<id>/purchase-order` e `/xlsx` respondem 409 (`document_not_ready`) para o pai; a tela `/app/orders/<id>/purchase-order` do pai (e da entrega em espera) lista os documentos dos filhos com o PDF e o Excel de cada um; o "Baixar o contrato" do passo Embalagem só aparece com o documento. No pai, o quadro da programação mostra o pedido de amostras.

Pedidos criados antes de 17/12/2026 seguem como estavam (o pedido de amostras pela tela `/app/orders/<id>/samples` no contrato da 1ª entrega), a não ser que a Wellmix use, no quadro da programação do pai, o botão **"Gerar o pedido de amostras"** (dono, 17/12/2026, para o pedido #10000007; `adoptSampleOrder`): o pai e os filhos passam ao jeito novo, os itens antigos do pedido de amostras fecham como não obrigatórios (o da 1ª entrega guarda o que foi pedido), o pedido de amostras nasce filho do pai e vai ao Sankhya (só ele: o pai e as entregas já estão lá). Recusa o pedido em que a amostra já foi decidida pelo jeito antigo.

## Cinco pedidos de amostra e as amostras emergenciais (dono, 17/12/2026; vale por cima)

- **Só no pedido de origem book, e sempre nele.** Na criação do pedido (`confirmInquiryOrder`), o pedido de origem book nasce com os pedidos de amostra; o que não vem de book, sem nenhum. Item de book é o que veio de book **só na primeira compra do produto** (respostas do dono, 17/12/2026): a consulta ligada a um item do book (`supplier_requests.bookingItemId`) e o produto sem compra anterior em pedido não cancelado (`inquiryOrderOrigin`). Book e fora de book **não se misturam** num pedido: a tela avisa e o "Criar pedido" recusa (`inquiry_order_mixed_origin`). A chave "Pedido de amostras" da tela virou um aviso que diz qual dos dois casos é (`data-inquiry-order-samples="book|none"`).
- **Cinco pedidos de amostra**, filhos do pai, cada um com **3 peças de cada variação** de cada produto (`SAMPLE_ORDER_COUNT`, `SAMPLE_PIECES_PER_VARIANT`, `sampleChildQuantity` em `src/lib/sample-order.ts`; `spawnSampleOrders` em `src/lib/services/purchase-rounds.ts`). O nº de cada um fica em `orders.sampleIndex` (1 a 5). A 1ª entrega guarda o total das cinco (5 × 3 por variação), como antes.
- **Nomes**: com pedidos filhos, o pai é o **Master control**; os filhos, **Entrega N** (programação) e **Amostra N** (amostra), as emergenciais **Amostra emergencial N** (`src/lib/order-kind.ts`: `childKindLabel`, `childSortKey`, `childKey`).
- **Amostras emergenciais**: no Master control, o botão "Fazer as amostras emergenciais" (`spawnUrgentSampleOrders`, ação `spawnUrgentSamplesAction`; Wellmix com a tela Pedidos e `purchaseOrder.generate`) cria mais cinco pedidos de amostra iguais (10 no total; `sampleIndex` 6 a 10, `sampleUrgent`), com **ETD = hoje + X dias** (`orders.sampleEtd`; X nas Configurações → Pedido e produção, `urgentSampleEtdDays`, padrão 3). Uma vez só por pedido, só no pai que já tem as amostras da criação. Não esperam a Preparação do pai. **Caminho (dono, 18/12/2026; corrige o "direto para o Booking" de 17/12):** começam no **Contrato** (as duas assinaturas), depois o **Sinal**; com o sinal pago abrem juntas a etapa **Amostras** (o fluxo de envio: retirada, envio, recebimento, fotos reais e devolução) e o **Booking**, que continua com o agente de carga (por aéreo, com BL e invoice como sempre). Embalagem, Arte, Certificação, Pré-produção e Inspeção nascem concluídas, com a nota de por quê (`startUrgentSample`, `URGENT_SKIPPED_MILESTONES`); a ordem está em `URGENT_SAMPLE_DEPS` (`src/lib/milestones.ts`, modo `"urgent"` do `contractFirst`). **Destino:** as emergenciais 1 a 4 vão ao show room no Brasil e a 5 à agência na China, como os 4 × 3 e 1 × 3 por variação de sempre (`urgentSampleDestination`; cada uma só com os passos do destino dela, `sampleStepApplies`, e a divisão pelo destino em `sampleSplit`). O ETD de hoje + X dias sai também no PDF e no Excel do contrato dela. O botão só aparece para quem gera pedido de compra (`purchaseOrder.generate`). Com o pai já no Sankhya, vão logo.
- **Sankhya**: cada pedido de amostra é um documento (TOP do pedido, tipo de importação A, `AD_NUNOTAPAI` do pai) com a sua chave na observação: `S` para a amostra 1 (a de sempre) e `S2` a `S10` para as outras (`sampleNoteDoc`, `portalNoteKey`); a emergencial vai com as datas pelo ETD dela (`deliveryFromEtd`).
