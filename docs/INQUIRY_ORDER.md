# Pedido da consulta

## A regra que vale hoje

"Consulta" é a Pre-order da tela de hoje (docs/ARQUITETURA.md, "Um nome só para cada coisa"). O pedido só nasce pela tela de criação do pedido, com todos os itens decididos e os aprovados cadastrados, como Master control com uma Entrega por programação e, na origem book, cinco Amostras. No Sankhya, tudo vai na TOP 1100.

Em caso de conflito, vale a decisão mais nova; entre os itens abaixo, a de cima.

- **A Pre-order confirmada vira pedido na hora** (dono, 28/12/2026; seção 20): com todos os itens decididos e os aprovados cadastrados, o portal cria o pedido e o envia ao Sankhya, sem passar pela aba Encerradas nem pelo "Criar pedido". O que as regras não deixam (container abaixo de 98%, comprador, dados do Sankhya) fica em "Em andamento", com o "Criar pedido" e o aviso do motivo.
- **Pedido da Pre-order de compra** (dono, 23/12/2026; docs/PURCHASE_DEMAND.md, "Preço campeão e contraproposta automática"): nasce sozinho, um por fornecedor, com as datas diferentes no mesmo pedido e o plus charge da oferta vezes os containers. Na **reposição**, "Criar pedido" aceita container abaixo de 98% com a confirmação; nas outras origens a trava continua.
- **A Pre-order 1100 original é cancelada** (seção 19; dono, 23/12/2026): quando o pedido que nasceu de uma reposição do Sankhya já está no Sankhya, o portal cancela lá a nota 1100 de origem, com a observação dizendo para qual pedido ela foi. Só quando todos os produtos da nota já foram para um pedido (`src/lib/services/pre-order-redirect.ts`).
- **TOP 1100 e a carga pausada** (seção 15 e docs/SANKHYA_INTEGRACAO.md, 9.8; dono e técnico do Sankhya, 15/12/2026; vale por cima do que fala da 1101 e da carga dos pedidos): o Sankhya não marca mais a etapa pela TOP; o pedido de importação vai na **TOP 1100** (pai e filhos pelo `AD_NUNOTAPAI`, também as amostras, com `AD_TIPOIMPORTACAO` = A; `IMPORT_ORDER_FIXED.top`), e os pedidos da carga do Sankhya (`snk-…`) ficam ocultos no portal, sem apagar, com a carga dos pedidos pausada até o de-para da situação nova (`sankhyaLoadOrdersHidden`, `src/lib/sankhya-origin.ts`; regra na `CachedStore`; `SANKHYA_LOAD_ORDERS=on` volta).
- **Consulta conjunta por Supplier e família** (seção 14; dono, 07/12/2026): a consulta (e depois o pedido) é do Supplier e da família do book (`booking_lots.familyCode`); o item escolhido na Seleção entra na consulta aberta deles até ela virar pedido (`findJointConsulta`/`openJointConsulta`), a Seleção mostra os produtos dessa consulta e a Composição de containers (`src/components/joint-consulta.tsx`), e o "Criar pedido" exige cada container com 98% (aviso com "Criar assim mesmo" de 98% a 100%; no servidor, `inquiryOccupancy`). A Nova solicitação (TS, Venda e `/app/requests/new`) tem a mesma trava no "Enviar" (docs/ORDER_TERMS.md, seção 8), e o carrinho da vitrine também, só com os itens que viram encomenda (envio do carrinho e "Solicitar orçamento agora"; `assertCartOccupancy`, Composição no resumo do carrinho).
- Pedido da consulta (dono, 29/11/2026): na Consulta (`/app/supplier-requests/<id>`), o quadro "Pedido da consulta" com quantos itens estão decididos e cadastrados, o que falta em cada um e o "Criar pedido" (só com todos decididos e os aprovados cadastrados; `inquiryItemState`, `inquiryOrderSummary` em `src/lib/inquiry-order.ts`); a página de conferência `/app/supplier-requests/<id>/order` com fornecedor e condições, os itens prontos e a quantidade para o último ajuste (por entrega na programação; caixas, CBM e valor acompanham), que cria o pedido de compra de docs/PURCHASE_ORDER.md e o inclui no Sankhya (`CACSP.incluirNota` com a TOP do pedido de compra, só com a execução ligada; moeda diferente da das Configurações pela TSIMOE; falha fica no pedido com "Enviar ao Sankhya de novo"; registro em `process_events`, evento `order:sankhya_send`; `src/lib/services/inquiry-order.ts`). Respostas do dono (29/11/2026, seção 5): nasce na TOP 1100 (antes, 1101); o Sankhya gera o TRACK_ID, lido e guardado em `orders.sankhyaTrackId`; com programação, o pedido pai não vai ao Sankhya e cada entrega vai como um pedido próprio quando nasce (`sendRoundOrderToSankhya`); o pedido é único pelo track, e a carga não cria outro com o track de um pedido do portal. Tela de criação do pedido (dono e técnico do Sankhya, 01/12/2026, seção 7; vale por cima): quadro "Dados do pedido" (comprador, tipo de negociação, despachante, porto, incoterm, moeda e taxas, reposição e ETD/ETA/previsão por entrega; `src/lib/inquiry-order-terms.ts`), "Salvar rascunho" na consulta (`supplier_requests.orderDraft`) e, na aba Encerradas, o botão "Abrir rascunho do pedido" ou "Criar pedido"; o envio é o pedido de importação do técnico, hoje na TOP 1100 (dono, 01 e 15/12/2026; `buildImportNote`), o pedido pai e um pedido filho por entrega (`AD_NUNOTAPAI`), todos na confirmação (NUNOTA e track de cada entrega em `orders.purchaseRounds[]`, dados em `orders.importTerms`); amostras como filhos ainda não vão (7.4). O quadro "Gerar pedido de compra" da aba Encerradas saiu (dono, 01/12/2026, seção 8): o pedido só nasce pela tela de criação do pedido. Filhos na confirmação (dono, 01/12/2026, seção 9): os pedidos filhos nascem no portal na confirmação, em espera (`orders.held`, `spawnWaitingRounds`), e começam com a Preparação do pai pronta e o dia da entrega (`releaseRoundOrder`); Pedido → Pedidos abre em "Todos no passo" para a Wellmix. Um caminho só (dono, 01/12/2026, seção 10): o pedido direto da Estratégia de compra saiu (a opção, o painel e a ação); toda compra passa pela cotação e pela Consulta. Revisão com os arquivos do técnico (02/12/2026, seção 11): `AD_TIPOIMPORTACAO` (campo "Tipo de importação"), incoterm EXW/FOB/FCA, despachante e porto opcionais com sugestão por nome, item sem preço para o envio, e o pedido de amostras como filho do pai (`sendSampleOrderToSankhya`), hoje também na TOP 1100; Respostas do dono (02/12/2026, seção 12): tipo de importação pré-preenchido (Encomenda = Trading encomenda, Reposição = Conta e ordem); comissão em branco não vai. Sem duplicidade no Sankhya (02/12/2026, seção 13; vale por cima): cada documento leva a chave do portal na observação (`WMX-<id do pedido>-P|R<n>|S`, `portalNoteKey`) e todo envio confere antes no Sankhya o que já está lá (`sentDocuments`); envio sem resposta espera 2 minutos para reenviar; o NUNOTA é gravado assim que volta e o track que faltou é lido de novo (`refreshPortalTracks`, job diário, antes da carga e no "Enviar de novo"); a carga reconhece o pedido do portal também pelo NUNOTA (`portalDocuments`, sem `.catch`); o pedido de importação (`orders.importTerms` ou a entrega dele, `importOrderOf`) nunca passa pela nota genérica do adaptador, das regras de Processos nem do `buildPortalNote`; a tela tem `maxDuration` 300 e o envio para sozinho antes do limite. Itens depois do envio (dono, 02/12/2026, 13.6): o que muda no portal vai ao Sankhya em qualquer etapa, também no pedido de importação e nas entregas dele (`syncOrderItems`, preço em `AD_VLRUNITMOEORIG` pelo `importNoteItem`); do pedido em diante só o produto do item não é trocado nem acrescentado (`productFixedFrom`); `upsertNoteItems` manda o NUNOTA direto na `nota` e um item por chamada. Linha do tempo da Consulta (30/11/2026, seção 5.1): completude de todos os itens, Backlog em 100% só com o pedido (`inquiryItemPercent`), o pedido da consulta (contagens e "Criar pedido") dentro de 1. Backlog e "Necessita amostragem" como toggle no canto de "Produtos desta solicitação".

<!-- fim da regra -->

Dono, 29/11/2026. Já é possível cadastrar os produtos de uma consulta (docs/PRODUCT_REGISTRATION.md). O passo seguinte: quando a decisão de cada item está tomada e os aprovados estão cadastrados, a Consulta leva a uma página de conferência, e dali nasce o pedido de compra, que vai ao Sankhya e segue no bloco Pedido.

O pedido criado é o mesmo de docs/PURCHASE_ORDER.md (comprador Wellmix, raias, contrato, programação pai e filhos). O quadro "Gerar pedido de compra" da aba Encerradas continua como está. O que é novo: o quadro na Consulta, a página de conferência e o envio do pedido ao Sankhya na hora.

## 1. Quadro "Pedido da consulta" (na Consulta)

Em `/app/supplier-requests/<id>` (a tabela dos produtos da consulta), acima da tabela, para a Wellmix que abre Pedidos e tem "Gerar pedido de compra". Aparece depois da primeira decisão.

- **Contagem:** itens, aprovados e cadastrados (sempre); sem cadastro, aguardando amostra, sem decisão, recusados e em pedido (só com algum).
- **O que falta para criar o pedido:** uma linha por item parado, com o motivo. O item sem cadastro leva a Cadastrar produto; o sem decisão ou sem amostra, ao item na consulta.
- **"Criar pedido":** aparece quando todos os itens têm decisão e todos os aprovados fora de pedido estão prontos. Antes disso, o quadro diz por que não dá.
- **"Ver os pedidos desta consulta":** quando algum item já está em pedido.

Vale para as três origens. A consulta de reposição ou de encomenda chega aqui como a solicitação da cotação vencedora, com o produto do catálogo; a de book, com o produto criado em Cadastrar produto.

### Situação de cada item (`inquiryItemState`)

| Situação           | Quando                                                                               |
| ------------------ | ------------------------------------------------------------------------------------ |
| Sem decisão        | aberta ou respondida                                                                 |
| Recusado           | recusada ou cancelada: fora do pedido                                                |
| Em pedido          | aprovada e já num pedido de compra                                                   |
| Aguardando amostra | aprovada, com "Necessita amostragem" e a amostra ainda não aprovada                  |
| Sem cadastro       | aprovada, sem produto                                                                |
| Sem CODPROD        | produto no portal sem o código do Sankhya. Só conta com a execução no Sankhya ligada |
| Pronto             | o resto                                                                              |

"Cadastrado" é o aprovado pronto ou já em pedido.

## 2. Página de conferência

`/app/supplier-requests/<id>/order`, "Confirmar o pedido da consulta nº N". Quem não gera pedido de compra volta à Consulta.

1. **Pedido da consulta:** a mesma contagem e o que falta.
2. **Fornecedor e condições:** fornecedor e CODPARC, comprador (a Wellmix do CODEMP), origem (Book, Encomenda, Reposição), moeda, incoterm, TOP do pedido de compra e se o envio ao Sankhya está ligado.
3. **Pedidos desta consulta** (quando há): número, itens, situação no Sankhya (NUNOTA, "Só no portal" ou "O envio falhou"), o que o último envio respondeu e **"Enviar ao Sankhya de novo"**.
4. **Itens do pedido:** os prontos, com foto, produto (SKU e CODPROD), variação, preço negociado (só com "Ver preço de compra"), incoterm, MOQ, prazo, peças por caixa e a **quantidade para o último ajuste**. Caixas, CBM, valor da linha e totais acompanham o que é digitado.
   - Com programação de compra, uma quantidade por entrega. Com variações de cor, as entregas ficam só para leitura (a divisão por cor é por entrega; ajusta-se na consulta).
   - Quantidade abaixo do MOQ combinado mostra um aviso, sem travar.
   - Desmarcar um item deixa-o para outro pedido. Já vêm marcados os da mesma programação do primeiro item, até 30 (limite do pedido). Programações diferentes na marcação mostram o aviso antes do envio.
5. **Fora deste pedido:** os outros itens, com a situação.

**"Criar pedido no Sankhya"** (sem a execução ligada, "Criar pedido"): cria o pedido de compra no portal com os itens marcados e as quantidades ajustadas, inclui o pedido no Sankhya e volta à página com o resultado e o "Abrir o pedido".

## 3. Envio ao Sankhya (`sendOrderToSankhya`)

- **Quando vai:** com as credenciais e a "execução no Sankhya" ligada (Configurações → Sankhya), como em Cadastrar produto. Desligada, o pedido fica só no portal e pode ser enviado depois, na mesma página.
- **O que vai:** `CACSP.incluirNota` com a **TOP do pedido de compra** das Configurações (`topOrder`, hoje 1101), empresa, natureza, centro de resultado e condição de pagamento das Configurações (ou a do pedido), o fornecedor pelo CODPARC, cada item pelo CODPROD com a quantidade e o preço negociado, e a observação "Portal Wellmix: pedido #N · consulta nº X". É a mesma montagem das regras de Processos (`buildPortalNote`).
- **Moeda:** igual à das Configurações do Sankhya, vai o código de lá. Diferente (a consulta em RMB, as Configurações em USD), o código sai da tabela de moedas do Sankhya (TSIMOE) pelo nome; sem um nome único que sirva, o envio para com o motivo, para o preço não entrar na moeda errada.
- **Conferido antes de criar o pedido:** com a execução ligada, o fornecedor precisa do CODPARC (`inquiry_order_supplier_code`) e cada produto do CODPROD (o item fica "Sem CODPROD").
- **Programação de compra:** o pedido pai não vai; cada entrega vai como um pedido próprio quando nasce (seção 5, item 3).
- **TRACK_ID:** lido da nota incluída e guardado no pedido (seção 5, itens 2 e 4).
- **Uma vez só:** com o NUNOTA gravado no pedido (`orders.sankhyaCode`), nada vai de novo. As regras de Processos também pulam o pedido que já tem nota. Antes de incluir, o portal confere no Sankhya se a nota já existe (seção 13).
- **Se falha:** o pedido existe no portal, fica com `erpSyncStatus = failed`, o motivo aparece em "Pedidos desta consulta" e o botão envia de novo (seção 13: conferindo antes).
- **Registro:** cada envio (feito, desligado ou com erro) fica em `process_events` com o evento `order:sankhya_send`.

## 4. Código

| Parte                        | Arquivo                                                                                                                             |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Regras puras                 | `src/lib/inquiry-order.ts`                                                                                                          |
| Leitura, confirmação e envio | `src/lib/services/inquiry-order.ts`                                                                                                 |
| Entregas ajustadas no pedido | `src/lib/services/purchase-order.ts` (`PurchaseOrderLine.rounds`)                                                                   |
| Ações                        | `src/app/app/actions/inquiry-order.ts`                                                                                              |
| Quadro da Consulta           | `src/app/app/supplier-requests/_components/inquiry-order-summary.tsx`                                                               |
| Página e tabela              | `src/app/app/supplier-requests/[id]/order/page.tsx`, `_components/inquiry-order-lines.tsx`                                          |
| Textos                       | `src/i18n/modules/inquiry-order.ts`                                                                                                 |
| Testes                       | `tests/unit/inquiry-order.test.ts`, `tests/unit/inquiry-order-send.test.ts`; `tests/e2e/booking-supplier-request.spec.ts` (passo 6) |
| Sem duplicidade (seção 13)   | `src/lib/services/import-order.ts`, `tests/unit/inquiry-order-resend.test.ts`                                                       |

Sem mudança de esquema.

## 5. Respostas do dono (29/11/2026)

1. **TOP:** o pedido nasce como **1101** (a TOP do pedido de compra das Configurações).
2. **TRACK_ID:** o Sankhya gera sozinho na inclusão. O portal lê o `AD_TRACKID` da nota incluída e guarda em `orders.sankhyaTrackId`; aparece em "Pedidos desta consulta".
3. **Programação de compra: um pedido por entrega.** Cada entrega é um pedido, com o seu documento para assinar, o seu faturamento e o seu pagamento, todos sob o pedido pai. É o modelo do portal (docs/PURCHASE_SCHEDULE.md: o pai guarda o total e a Preparação; cada entrega nasce como pedido filho no dia combinado). No Sankhya:
   - o **pedido pai não é enviado** (não é um documento). O envio dele fica registrado como "pedido pai" em `process_events`, e é essa marca que liga o envio das entregas;
   - **cada entrega vai ao Sankhya quando o pedido dela nasce** (`sendRoundOrderToSankhya`, chamado no nascimento do filho), com as peças daquela entrega e a observação "programação N do pedido pai #X";
   - a página mostra o pai ("um pedido por entrega, N de M nascidos") e, abaixo, cada entrega nascida com o NUNOTA, o track e o "Enviar ao Sankhya de novo".
4. **Unicidade pelo TRACK_ID:** o que identifica o pedido é o track; o NUNOTA muda a cada documento. A carga dos pedidos (por track) não cria outro pedido quando o track já está num pedido do portal (`portalTracks` em `src/lib/services/sankhya-orders-load.ts`).

## 5.1 Linha do tempo, pedido no Backlog e o toggle da amostragem (dono, 30/11/2026)

Vale por cima da seção 1 na Consulta (`/app/supplier-requests/<id>`):

- **Completude da Linha do tempo:** conta todos os itens da consulta (antes, só o aberto) e o Backlog só chega a 100% com os itens no pedido. Por item (`inquiryItemPercent`, `src/lib/inquiry-order.ts`): aberta 20%, respondida 40%, aguardando amostra 55% (amostra enviada 65%), sem cadastro 75%, sem CODPROD 85%, pronta 90%, em pedido 100%; recusada fica fora. Sem pedido, a completude geral é a do Backlog. No passo Cotação, "x de n itens decididos" quando a consulta tem mais de um item. No produto (`?view=item`), a mesma conta só do item.
- **Pedido da consulta dentro de 1. Backlog:** o quadro separado saiu da Consulta; as contagens e o "Criar pedido" (ou o motivo de não dar) ficam no bloco 1. Backlog da Linha do tempo, sem a lista item a item. A lista "O que falta para criar o pedido" continua no alto da página de conferência.
- **"Necessita amostragem" como toggle:** um interruptor simples no canto superior direito de "Produtos desta solicitação" (e, na cotação de compra, do quadro dos produtos); a explicação fica na dica ao passar o mouse.

## 6. Em aberto

Ver as seções 7.4 e 13.6.

## 7. Tela de criação do pedido, pai e filhos e rascunho (dono e técnico do Sankhya, 01/12/2026)

Vale por cima das seções 3 e 5 onde diferem. O técnico do Sankhya entregou o passo a passo do **pedido de importação (pré-pedido)** pela API, testado com pai e filho; o dono definiu que **todas as entregas vão ao Sankhya já na confirmação**, como pedidos filhos do pedido pai, e pediu o rascunho.

### 7.1 Dados do pedido (a tela)

A página `/app/supplier-requests/<id>/order` ganhou o quadro **Dados do pedido**, antes dos itens:

| Campo                                      | Vai ao Sankhya como                                                                  | De onde vem o que aparece                                                                                                          |
| ------------------------------------------ | ------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- |
| Comprador                                  | `CODVEND`                                                                            | quem abriu a tela (código de vendedor da ficha da pessoa); sem código, em branco e obrigatório (seção 16)                          |
| Tipo de negociação                         | `CODTIPVENDA`                                                                        | fixa: a condição preferencial do cadastro do fornecedor no Sankhya (seção 17)                                                      |
| Despachante                                | `AD_CODDESPACHANTE`                                                                  | fixo: regra das Configurações pelo nome dos produtos (seção 17)                                                                    |
| Porto de embarque                          | `AD_PORTOEMBARQUE`                                                                   | fixo: porto respondido na consulta; senão o do último pedido (seção 17)                                                            |
| Incoterm                                   | `AD_INCOTERM` (e `CIF_FOB`)                                                          | a consulta                                                                                                                         |
| Moeda do pedido e taxa em R$               | `CODMOEDA`, `VLRMOEDA`                                                               | moeda das Configurações do Sankhya e o câmbio do dia do portal                                                                     |
| Taxa da moeda de origem                    | `AD_CODMOEDAORIG`, `AD_VLRMOEDAORIG`                                                 | a moeda do preço negociado (não se troca) e o câmbio do dia; 1 se for a mesma                                                      |
| É reposição?                               | `AD_REPOSICAO`                                                                       | Sim quando a consulta veio só de reposição                                                                                         |
| Observação                                 | `OBSERVACAO`                                                                         | digitada (vai depois de "Portal Wellmix: pedido #N · consulta nº X")                                                               |
| Por entrega: ETD, ETA, previsão na Wellmix | `AD_DTETD`/`AD_DTETDORIG`, `AD_DTETA`/`AD_DTETAORIG`, `DTPREVENT`/`AD_DTPREVWELLMIX` | ETA = Prazo de entrega (a programação, ou a Pre-order + 120 dias); ETD = ETA − 48 dias; Wellmix = ETA + 10 dias (dono, 22/12/2026) |

"Último pedido do fornecedor" é o pedido de compra (TOP 1101) mais recente dele no Sankhya, lido na abertura da tela, só com a execução ligada. Os códigos são digitados (número); os nomes não aparecem ainda (7.4).

Com a execução no Sankhya ligada, todos são obrigatórios para criar o pedido (`inquiry_order_terms`; chegada depois do embarque e previsão depois da chegada). Desligada, nada é exigido.

### 7.2 Rascunho

- **"Salvar rascunho"** grava na consulta o que está na tela: os dados do pedido, os itens marcados e as quantidades (`supplier_requests.orderDraft`, no primeiro produto da consulta). Não confere nada. É da consulta, não do login: qualquer um que gera pedido abre.
- Ao reabrir, a tela volta como foi salva. Criar o pedido apaga o rascunho.
- **Consultas finalizadas** (aba Encerradas da lista): a linha pronta para pedido tem um botão só, **"Abrir rascunho do pedido"** se há rascunho, senão **"Criar pedido"**; os dois levam a esta tela. A linha que já virou pedido tem "Ver os pedidos". O quadro "Gerar pedido de compra" no alto da aba continua.

### 7.3 Envio: o pedido pai e um filho por entrega, todos na confirmação

- **Documento:** `CACSP.incluirNota`, um por chamada, com o corpo do técnico (`buildImportNote`, `src/lib/inquiry-order-terms.ts`). Fixos em `IMPORT_ORDER_FIXED`: TOP **1101** (dono, 01/12/2026; o documento do técnico trazia 1100, de outra etapa), CODEMP 3, CODEMPNEGOC 503, CODNAT 203005, CODCENCUS 101006, CODLOCALORIG 10101. Preço negociado em `AD_VLRUNITMOEORIG` (moeda de origem), `VLRUNIT` e `VLRTOT` zerados e `INFORMARPRECO` falso (o Sankhya calcula). O TRACK_ID não é enviado (o Sankhya gera; o portal lê depois).
- **Pedido pai:** o pedido criado, com o total de cada item e as datas da 1ª entrega; sem `AD_NUNOTAPAI`.
- **Pedidos filhos:** com programação de compra, um por entrega, na mesma confirmação, com as peças e as datas daquela entrega e `AD_NUNOTAPAI` = NUNOTA do pai. O NUNOTA e o track de cada um ficam na programação do pedido pai (`orders.purchaseRounds[].sankhyaCode`/`sankhyaTrackId`); quando o pedido da entrega nasce no portal (docs/PURCHASE_SCHEDULE.md), ele recebe esse documento (`sendRoundOrderToSankhya`), sem incluir outro.
- **Sem programação:** só o pedido (ele é o pai de quem vier depois).
- **Parcial:** cada documento vai uma vez. Se uma entrega falha, o pai e as que foram ficam; "Enviar ao Sankhya de novo" inclui só o que falta, depois de conferir no Sankhya o que já está lá (seção 13). A página mostra o NUNOTA do pai e o de cada entrega.
- **Dados do pedido** confirmados ficam em `orders.importTerms` (é deles que o reenvio sai).
- **Carga dos pedidos:** não cria pedido nem reposição para o track que já está num pedido do portal ou numa entrega dele, nem para o documento (NUNOTA) deles enquanto o track não foi lido (seção 13.2).
- **Caminho da chamada:** o portal chama pelo Gateway (`/gateway/v1/mgecom/service.sbr`), o mesmo do cadastro de produto. O teste do técnico foi pela sessão do usuário (`MobileLoginSP.login` + `openItemMenu`); pelo Gateway está "documentado, não testado". O primeiro pedido real diz se o Gateway aceita; se recusar, a mensagem aparece em "Pedidos desta consulta".

Esquema (aditivo): `supplier_requests.orderDraft` e `orders.importTerms`.

### 7.4 Em aberto

1. **TOP 1101:** definido pelo dono (01/12/2026): nesta etapa o pedido é **1101**. O 1100 do documento do técnico era o exemplo de outra etapa; o resto do corpo vale igual.
2. **O que o pai leva:** confirmado pelo dono (01/12/2026): o pai vai com o total dos itens, e cada filho com as peças da sua entrega.
3. **Pedidos de amostras** (pós inspeção) como filhos do mesmo pai (dono, 01/12/2026): **ainda não enviados**. Falta saber o que o documento leva: a TOP, os itens e as quantidades (as amostras de docs/SAMPLE_FLOW.md) e o preço.
4. **Listas com nome** para Comprador, Tipo de negociação, Despachante e Porto: hoje são códigos digitados. Falta saber de que tabelas do Sankhya vêm o despachante e o porto.
5. **Padrão das datas** (ETA = ETD + 50 dias; Wellmix = ETA + 10 dias): valeu de 01/12 a 22/12/2026; hoje, docs/PRODUCTION.md, "Prazo de entrega, ETD e ETA".
6. **Andamento pelo Sankhya:** a carga não atualiza no pedido do portal a etapa, o embarque e o recebimento do mesmo track (docs/SANKHYA_INTEGRACAO.md, seção 7).
7. **Código de linha, Grupo e Layout de embalagem** (itens 1, 2 e 4 do documento do técnico): são do cadastro de produto, não desta tela; ficam para docs/PRODUCT_REGISTRATION.md.

## 8. O pedido só nasce pela tela (dono, 01/12/2026)

O primeiro pedido real (#10000003) saiu pelo quadro antigo "Gerar pedido de compra" da aba Encerradas: sem a tela de criação, sem os dados do pedido, sem ir ao Sankhya e de uma consulta com itens ainda sem decisão. Por isso:

- **O quadro "Gerar pedido de compra" saiu da aba Encerradas.** O pedido das consultas só nasce pela tela de criação do pedido (`/app/supplier-requests/<id>/order`), aberta pelo botão da linha ("Criar pedido" ou "Abrir rascunho do pedido"), pelo quadro da Consulta ou pelo atalho no item. A tela exige a decisão de todos os itens e os aprovados cadastrados, e é nela que se revisam os campos antes de confirmar.
- **Número do pedido × Sankhya:** o número do portal (#10000003) é a numeração do portal; não é o TRACK_ID nem o NUNOTA. O que o Sankhya devolve aparece em "Pedidos desta consulta" (NUNOTA e track do pai e de cada entrega) e fica em `orders.sankhyaCode`/`sankhyaTrackId`.
- **Pedidos filhos da programação no portal:** começam a tempo do Prazo de cada entrega, depois da Preparação do pai (docs/PURCHASE_SCHEDULE.md); antes disso aparecem como programações no pedido pai e, na tela do pedido da consulta, uma linha por entrega com o documento do Sankhya. Em aberto: o dono decide se os filhos devem nascer no portal já na confirmação.
- **Pedido → Pedidos (`/app/flow/order/orders`):** a tela abre na aba Pendências (o que espera quem está logado); o pedido novo aparece na aba "Todos no passo".

O pedido de compra direto da Estratégia de compra (docs/PURCHASE_DEMAND.md) segue com o seu painel próprio.

## 9. Filhos na confirmação e a tela de início dos pedidos (dono, 01/12/2026)

- **Os pedidos filhos nascem no portal já na confirmação** (`spawnWaitingRounds`, chamado pela confirmação da tela do pedido), um por entrega, com as peças dela e o documento do Sankhya daquela entrega. Nascem **em espera** (`orders.held`, o mesmo mecanismo do histórico em espera): aparecem nas telas de pedidos e na tela do pedido da consulta ("em espera até a Preparação do Master control e o dia de começar a entrega"), sem pendências e sem avisos.
- **Quando começam:** com a Preparação do pai concluída e o dia de começar chegado (antes do Prazo de entrega; docs/PURCHASE_SCHEDULE.md, "Quando cada entrega começa"), o filho sai da espera, recebe a Preparação pronta do pai (artes, certificado) e começa no contrato (`releaseRoundOrder`; o gatilho é o de sempre, `spawnDueRounds`). O pai só encerra quando o último filho começa.
- A Preparação continua uma só, no pai. (O "Liberar" do go-live do histórico, que tirava a espera também destes filhos, saiu em 21/12/2026: decisão D2 do dono, docs/LIMPEZA_GO_LIVE.md.)
- **Pedido → Pedidos** (`/app/flow/order/orders`) é a tela de início dos pedidos: para a Wellmix abre em "Todos no passo", com o pedido que acabou de nascer; as Pendências ficam na outra aba (`?tab=pending`).
- **Pedido #10000003 desfeito** (01/12/2026): o pedido, o item, as 36 pendências, os marcos, o resumo, a solicitação interna e os 267 avisos foram apagados; a consulta nº 3 voltou a ficar sem pedido e o contador voltou a 10000002. O registro de auditoria ficou.

## 10. Um caminho só para o pedido (dono, 01/12/2026)

Regra do dono: todo o trabalho do Backlog acaba na Consulta, e é dela que o pedido nasce; caminho antigo ou alternativo sai do sistema.

O que saiu:

- **Pedido direto da Estratégia de compra** ("fornecedor da última compra, sem cotação"): a opção, o painel "Gerar pedido de compra" de Em andamento e a ação por trás. Na Estratégia ficam "Cotar com a última compra" e "Cotar com outros parceiros"; as duas abrem a cotação, que vira Consulta, que vira pedido pela tela de criação do pedido.
- **Quadro "Gerar pedido de compra"** da aba Encerradas (seção 8), com a ação e o componente dele.

Caminhos que criam pedido hoje:

| Caminho                                                                  | Situação                                  |
| ------------------------------------------------------------------------ | ----------------------------------------- |
| Tela de criação do pedido da Consulta (`confirmInquiryOrder`)            | **o caminho do portal**                   |
| Pedidos filhos da programação (`spawnWaitingRounds`)                     | parte do caminho acima                    |
| Carga dos pedidos do Sankhya (`sankhya-orders-load`)                     | entrada dos pedidos que já existem no ERP |
| Importação antiga do Sankhya (`sankhya-import`, Configurações → Sankhya) | a conferir com o dono se ainda é usada    |

Ficou no código, sem entrada na tela, para sair numa limpeza seguinte: `createDirectPurchaseOrder` e `orderFromStrategy` (serviços) e os trechos de "Em andamento" que mostram decisão de pedido direto. Em produção não há nenhuma decisão desse tipo.

## 11. Revisão com os arquivos do técnico do Sankhya (02/12/2026)

O técnico mandou o passo a passo revisto, a planilha de de-para (abas APIs, Belgos envia, Cabeçalho, Item, Pai e filho, Produto, Grupo, Linha, Layout) e os exemplos testados (pedido pai, filho, amostra, consulta, produto, grupo, linha e layout). Conferência com o que o portal envia:

| Ponto                         | Arquivos do técnico                                                                                             | Portal                                                                                                                                                                                                                                                      |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Serviço e corpo do pedido     | `CACSP.incluirNota`, um pedido por chamada, cabeçalho e itens do exemplo                                        | igual (`buildImportNote`)                                                                                                                                                                                                                                   |
| Pai e filhos                  | pai sem `AD_NUNOTAPAI`; um filho por entrega com o NUNOTA do pai                                                | igual                                                                                                                                                                                                                                                       |
| TRACK_ID                      | não enviar; um por pedido (pai 122160, filho 122161)                                                            | igual: lido depois e guardado no pedido e em cada entrega                                                                                                                                                                                                   |
| Fixos                         | CODEMP 3, CODEMPNEGOC 503, CODNAT 203005, CODCENCUS 101006, TIPMOV O, CODLOCALORIG 10101, transporte e cobrança | igual                                                                                                                                                                                                                                                       |
| Preço                         | `AD_VLRUNITMOEORIG` obrigatório; `VLRUNIT`/`VLRTOT` zerados; `INFORMARPRECO` False                              | igual; **ajustado:** item sem preço negociado para o envio com o motivo (antes ia 0)                                                                                                                                                                        |
| Tipo de importação            | `AD_TIPOIMPORTACAO`: N, E, C, T (A na amostra)                                                                  | **faltava; entrou** (campo "Tipo de importação" na tela: Encomenda quando a consulta veio de encomenda, senão Normal)                                                                                                                                       |
| Incoterm                      | EXW, FOB, FCA                                                                                                   | **ajustado** (a tela oferecia CIF; `CIF_FOB` vai sempre F, como no exemplo)                                                                                                                                                                                 |
| Obrigatórios                  | só comprador e tipo de negociação (além de produto, quantidade, unidade e preço)                                | **ajustado:** despachante e porto deixaram de ser obrigatórios (sem valor, o campo não vai)                                                                                                                                                                 |
| Listas com nome               | comprador = TGFVEN, tipo de negociação = TGFTPV, despachante = parceiro, porto = AD_PORTO                       | **entrou:** os quatro campos sugerem código e nome com o que o portal já guarda (vendedores, condições de pagamento, despachantes cadastrados e portos); o código digitado continua valendo                                                                 |
| Amostra                       | pedido à parte, TOP 1003, `AD_TIPOIMPORTACAO` = A, `AD_NUNOTAPAI` do pai                                        | **entrou:** `sendSampleOrderToSankhya`, quando o fornecedor aceita o pedido de amostras, com as peças de amostra de cada produto e o preço negociado; registro em `process_events` (`order:sankhya_sample`); só para pedidos que foram ao Sankhya pela tela |
| Leitura do pedido             | `CRUDServiceProvider.loadRecords` na CabecalhoNota                                                              | o portal lê o `AD_TRACKID` pelo DbExplorer (mesmo dado)                                                                                                                                                                                                     |
| Autenticação                  | login direto (`MobileLoginSP`), testado; Gateway como alternativa                                               | o portal usa o Gateway, como no cadastro de produto                                                                                                                                                                                                         |
| Produto, Grupo, Linha, Layout | `DatasetSP.save` nas entidades Produto, GrupoProduto, AD_LINHA e AD_LAYOUTS                                     | já feitos em docs/PRODUCT_REGISTRATION.md (REFFORN "0", `AD_CODLAYOUT`, código do grupo pela view, `ATIVO` = S)                                                                                                                                             |

### Em aberto depois da revisão

1. **TOP 1100 × 1101 (conflito):** o técnico repete, no passo a passo e na planilha, que pedido, reposição, encomenda e conta e ordem entram na **1100** e que "o desdobramento nas etapas seguintes (1100 vira 1101, 1102 e seguintes) acontece dentro do Sankhya e não passa pela API". O único teste de inclusão foi na 1100. O dono definiu **1101** em 01/12, e é o que o portal envia. Decidir com o técnico antes do primeiro pedido real.
2. **Amostra que atende mais de um pedido:** o técnico pediu para combinar o vínculo. Hoje cada pedido (ou cada entrega) tem o seu pedido de amostras, filho do mesmo pai.
3. **Tipo de importação "T" (trading encomenda) e "C" (conta e ordem):** a tela deixa escolher; falta a regra de quando o portal deve marcar sozinho.
4. **% e valor de comissão** (`AD_PERCCOMISSAO`, `AD_VLRCOMISSAO`): vão 0; o técnico marcou "a informar pelo portal".

## 12. Respostas do dono à revisão (02/12/2026)

1. **TOP 1101, definitivo.** O pedido do portal entra já na 1101; o 1100 dos arquivos do técnico não vale para esta etapa.
2. **A amostra é do pedido, só no primeiro filho.** Com programação de compra, só a 1ª entrega tem o pedido de amostras (definir, aceite do fornecedor e o envio ao Sankhya na TOP 1003, filho do mesmo pai). As outras entregas nascem sem esses itens e seguem direto para a assinatura. Sem programação, a amostra é do próprio pedido. **Desde 17/12/2026 (dono):** o pedido de amostras é um pedido filho do pai, nascido na criação do pedido e enviado ao Sankhya na confirmação (docs/SAMPLE_ORDER.md, "Pedido de amostras filho do pai").
3. **Tipo de importação pré-preenchido:** consulta que veio de Encomenda, **Trading encomenda**; de Reposição, **Conta e ordem**; de Book, Normal. Quem cria o pedido pode trocar.
4. **Comissão:** está fixada no Sankhya, então o portal não envia. Os campos "Comissão (%)" e "Valor da comissão" ficam abertos na tela; em branco, não vão; preenchidos, vão `AD_PERCCOMISSAO` e `AD_VLRCOMISSAO`.

## 13. Sem duplicidade no Sankhya (02/12/2026)

Um levantamento só de leitura achou quatro caminhos em que o portal podia incluir duas notas para o mesmo pedido, ou a carga criar outro pedido para o que o portal já tem. Os quatro foram confirmados no código e corrigidos. Em produção não havia nenhum pedido criado pelo portal (todos os pedidos são da carga), então não há nota antiga a tratar. Vale por cima das seções 3 e 7 onde diferem.

### 13.1 Reenvio depois do tempo estourado

**O que acontecia:** cada chamada ao Sankhya tem 25 s. Se o Sankhya gravava a nota e a resposta não chegava, o pedido ficava "falhou", sem NUNOTA, e o "Enviar ao Sankhya de novo" incluía outra nota.

**Como ficou** (`sendNote`, `src/lib/services/inquiry-order.ts`):

- **Chave do portal na nota.** Cada documento leva, na `OBSERVACAO`, a chave `WMX-<id do pedido>-<documento>` (`portalNoteKey`, `src/lib/inquiry-order-terms.ts`): `P` no pedido pai, `R<n>` na entrega n e `S` no pedido de amostras. Exemplo: `Portal Wellmix: pedido #10000007 (WMX-0b0d…7d10-P) · consulta nº 3`. A chave usa o id do pedido, e não o número, porque o número do portal pode voltar (o #10000003 desfeito na seção 9).
- **Conferência antes de incluir.** Todo envio começa por uma consulta ao Sankhya (`sentDocuments`): as notas do fornecedor nas TOPs 1101 e 1003 cuja observação tem a chave do pedido. O documento que já está lá fica com o NUNOTA e o track dele, e nada é incluído de novo; o registro diz "já estava no Sankhya". Só o que não aparece é incluído.
- **Conferência falhou, nada vai.** Se essa consulta falha, o envio para com o motivo e não inclui nada. O mesmo se o Sankhya acha a chave do pedido numa nota mas a observação não diz qual documento é (texto cortado ou mexido): o motivo traz o NUNOTA para conferir.
- **Envio sem resposta.** Tempo estourado, rede ou erro 5xx do gateway: o portal confere na hora se a nota já aparece. Se aparece, segue com ela. Se não, o pedido fica "falhou" com o motivo "Sem resposta do Sankhya…", e o "Enviar de novo" **espera 2 minutos** (`SEND_COOLDOWN_MS`): antes disso responde "Aguarde N s" e não envia, porque o Sankhya ainda pode estar gravando a nota que a conferência não vê.
- **Duas notas com a mesma chave** (duplicidade que já exista no Sankhya): o portal fica com a mais antiga e o registro lista as outras, para conferir e cancelar lá.
- **Pedido de amostras** (`sendSampleOrderToSankhya`): leva a chave `S` e faz a mesma conferência antes de incluir.
- O motivo do erro passou a trazer o texto do Sankhya (antes aparecia só o código, como `sankhya_service`).

**Por que a observação:** é o único campo de texto livre do documento que o técnico testou. Um campo próprio no cabeçalho (por exemplo `AD_PEDIDOPORTAL`, com índice) seria mais firme, porque a observação pode ser editada no Sankhya; fica como pergunta para o técnico (13.6).

### 13.2 Track não lido

**O que acontecia:** se a leitura do `AD_TRACKID` depois da inclusão falhava, o pedido ficava com o NUNOTA e sem o track, e a falha ia só para o log do servidor. A carga diária reconhecia o pedido do portal só pelo track e criaria outro pedido `snk-t<track>`. A consulta dessa proteção ainda tinha um `.catch(() => [])`: com o banco falhando, a carga seguia sem proteção nenhuma.

**Como ficou:**

- **O NUNOTA é gravado assim que volta**, antes da leitura do track (antes, só depois). O motivo do track não lido fica no registro do envio (`process_events`), na página.
- **O track é lido de novo** (`refreshPortalTracks`): no job diário (`/api/jobs/reminders`), antes de a carga diária dos pedidos começar (`tickSankhyaDaily`, `src/lib/services/sankhya-daily.ts`) e no "Enviar ao Sankhya de novo", que agora aparece também quando só falta o track. Vale para o pedido, para cada entrega da programação e para o pedido da entrega que já nasceu.
- **A carga reconhece o pedido do portal também pelo NUNOTA** (`portalDocuments`, `src/lib/services/sankhya-orders-load.ts`): compara os documentos do track (a ponta, as pontas juntadas e a cadeia inteira, `trackDocuments`) com o NUNOTA do pedido do portal e de cada entrega. Vale mesmo depois de o pedido andar no Sankhya (o portal guarda o 1101 e a ponta já é o 1102). Reconhecido assim, a carga grava no pedido do portal o track do ensaio. O quadro da carga conta esses pedidos (`portalOrders`).
- **O erro não é mais engolido:** se a consulta dos pedidos do portal falha, o passo da carga falha. Na carga diária, a rodada para e os administradores são avisados (docs/SANKHYA_INTEGRACAO.md, 9.6).
- **Duplicado de carga anterior:** se uma carga antiga já tinha criado o `snk-t<track>` de um pedido do portal, a carga não o atualiza mais e lista o caso em "pulados", com os dois números. **Nada é apagado sozinho.**

### 13.3 Nota genérica depois das duas assinaturas

**O que acontecia:** depois das duas assinaturas, o pedido sem número do ERP ia para o adaptador genérico (`getSankhyaAdapter`), que incluía uma nota na `topOrder` (1101) pela montagem das regras de Processos (`buildPortalNote`), sem os dados do pedido de importação. Para um pedido da consulta cujo envio tinha falhado, saía uma 1101 errada; o "Enviar de novo" depois incluiria a certa ao lado. O mesmo valia para o pedido de uma entrega (os dados ficam no pai) e para uma regra de Processos configurada como "incluir nota".

**Como ficou:** pedido de importação é o que tem `orders.importTerms`, ou a entrega de um que tem (`importOrderOf`, `src/lib/services/import-order.ts`). Para ele:

- a assinatura não envia nada ao Sankhya (`sendOrderToErp`). O aviso à Wellmix diz que o envio não foi concluído, manda usar o "Enviar ao Sankhya de novo" e **não incluir o pedido à mão**, e leva à tela do pedido da consulta;
- o adaptador genérico devolve "pendente" e a regra de Processos "incluir nota" é pulada, com o motivo no registro;
- `buildPortalNote` recusa montar a nota (a última barreira, para qualquer caminho genérico futuro).

O pedido já **nasce** com os dados do pedido (`createPurchaseOrder` recebe `importTerms`; antes eram gravados num passo seguinte, e um corte entre os dois deixava o pedido sem a marca).

### 13.4 Tempo da tela

- A página `/app/supplier-requests/<id>/order` declara `maxDuration = 300` (vale para o "Criar pedido" e o "Enviar ao Sankhya de novo"). Antes, com o tempo padrão, pai e filhos em sequência podiam ser cortados no meio.
- O envio tem 240 s contados desde o começo da confirmação. Antes de cada entrega, se não cabe mais um documento (80 s: inclusão, conferência e track), **o envio para sozinho**: o pedido fica "falhou" com "o tempo da tela acabou… N de M entregas no Sankhya", e o "Enviar de novo" completa.
- **Corte no meio:** o NUNOTA de cada documento é gravado assim que volta. Se a ação for cortada entre a inclusão e a gravação, a conferência do reenvio (13.1) acha a nota pela chave. Se for cortada antes de os pedidos das entregas nascerem no portal, o reenvio os cria (`spawnWaitingRounds`, só com o pai ainda fora do Sankhya; quem já nasceu fica como está).

### 13.5 Testes

`tests/unit/inquiry-order-resend.test.ts` (os quatro caminhos, com o Sankhya simulado guardando as notas), `tests/unit/sankhya-orders-load.test.ts` (reconhecimento pelo NUNOTA, duplicado antigo e a consulta que falha), `tests/unit/inquiry-order-terms.test.ts` (a chave).

Sem mudança de esquema.

### 13.6 Em aberto

1. **Itens depois de o pedido ir ao Sankhya: decidido (dono, 02/12/2026).** **O que acontece no portal é escrito no Sankhya em qualquer etapa que o exija**, também no pedido 1101 criado pela tela e nos pedidos das entregas. O que não faz sentido do pedido (1101) em diante é **trocar o produto do item**. No código (`syncOrderItems`, `src/lib/integrations/sankhya-sync.ts`):
   - o pedido de importação e as entregas dele entram nas pendências de itens como qualquer pedido nascido no portal, cada um com o seu documento (NUNOTA);
   - quantidade ou preço alterado no portal vai para o item que já está na nota, pela `SEQUENCIA` dele. No pedido de importação, no mesmo formato da inclusão (`importNoteItem`): preço na moeda de origem em `AD_VLRUNITMOEORIG`, `VLRUNIT` e `VLRTOT` zerados e preço não informado, para o Sankhya calcular;
   - **do pedido em diante o produto não é trocado nem acrescentado** (`productFixedFrom`, a `topOrder` das Configurações, 1101; o pedido de importação sempre): produto do portal que a nota não tem não é incluído, e o registro em "Últimos eventos" diz qual. Antes do pedido (cotação e pre-order) o item novo entra, como sempre;
   - item que saiu do portal não é apagado no Sankhya: o registro avisa, como antes;
   - nota que o Sankhya não acha: erro, sem escrita, e o pedido continua pendente.

   **A falha antiga.** A reescrita falhava sempre com "É necessário informar o atributo 'NUNOTA'": o portal mandava o NUNOTA num `cabecalho` e todos os itens juntos. Pela documentação do Sankhya ("Incluir e Alterar Itens de Movimentos", `CACSP.incluirAlterarItemNota`), o NUNOTA vai direto no objeto `nota` e é **um item por chamada**; `upsertNoteItems` (`sankhya-client.ts`) passou a mandar assim. **Ainda não foi testado contra o Sankhya de verdade:** em 02/12/2026 não havia em produção nenhum pedido nascido no portal. Conferir no primeiro pedido real que tiver um item alterado depois do envio (o resultado fica em "Últimos eventos", Configurações → Processos).

   **Histórico desta decisão.** Uma primeira leitura (PR 812, no ar por menos de uma hora em 02/12/2026) tirou o pedido de importação das pendências e parou de reescrever qualquer nota da 1101 em diante. Estava errada e foi desfeita no mesmo dia: o dono se referia só à troca do produto.

2. **Campo próprio para a chave do portal** no cabeçalho da nota (técnico do Sankhya), no lugar da observação.
3. **Etapas antigas da nota:** a conferência olha as TOPs 1101 e 1003. Se o Sankhya cancela a nota, ela sai da TGFCAB e o reenvio inclui outra (é o esperado).

## 14. Ocupação mínima para criar o pedido (dono, 07/12/2026)

A mesma regra da Nova solicitação (docs/ORDER_TERMS.md, seção 8) vale no pedido da consulta: cada container de cada entrega precisa ter **no mínimo 98%** de ocupação; o ideal é 100%.

- A página `/app/supplier-requests/<id>/order` mostra a **Composição de containers** dos itens marcados, com as quantidades digitadas por entrega e a caixa master e o CBM de cada item, no container de referência das Configurações (o 40HC).
- Ao clicar em "Criar pedido":
  - **abaixo de 98%**, um aviso diz quais containers faltam e o pedido não é criado;
  - **de 98% a 100%**, o aviso diz onde ainda cabem itens e oferece **"Criar assim mesmo"**.
- "Salvar rascunho" grava como está.
- **No servidor**, `confirmInquiryOrder` refaz a conta (`inquiryOccupancy`, `itemsOccupancy` em `src/lib/services/request-occupancy.ts`) e recusa com `container_occupancy` abaixo de 98%.
- Para encher os containers, acrescente à consulta itens do mesmo Supplier e família pela Seleção de itens (docs/SUPPLIER_REQUESTS.md, "Consulta conjunta por Supplier e família").

## 15. Pedido de importação na TOP 1100, sem etapa pela TOP (dono e técnico do Sankhya, 15/12/2026; vale por cima)

O Sankhya mudou a estrutura dos pedidos: a etapa não é mais marcada pela TOP (1100 → 1101 → 1102…), e a situação do pedido passa a um campo próprio. O técnico reenviou o passo a passo das APIs do portal (01/12/2026), parte 3:

- o pedido de importação é incluído pelo `CACSP.incluirNota` na **TOP 1100**, um pedido por chamada; os filhos (uma entrega da programação cada) ligados ao pai pelo `AD_NUNOTAPAI`; o pai vai sem o campo;
- o corpo é o mesmo que o portal já montava (`buildImportNote`, seções 7 e 11): CODEMP 3, CODEMPNEGOC 503, CODNAT 203005, CODCENCUS 101006, CODLOCALORIG 10101, preço do item em `AD_VLRUNITMOEORIG` e `VLRUNIT`/`VLRTOT` zerados, o `TRACK_ID` gerado pelo Sankhya (o portal só lê);
- o NUNOTA volta em `responseBody.pk.NUNOTA.$`;
- a amostra segue na TOP 1003 com `AD_TIPOIMPORTACAO` = A; reposição com `AD_REPOSICAO` = S; encomenda e conta e ordem pelo `AD_TIPOIMPORTACAO` (E, C);
- o `addpedido` do site de desenvolvedores é de venda e não serve para este pedido;
- o portal chama pelo Gateway (`api.sankhya.com.br/gateway/v1/mgecom/service.sbr`), a "Alternativa pelo Gateway" do passo a passo, com o mesmo token das outras chamadas.

No código, só mudou a TOP do pedido (`IMPORT_ORDER_FIXED.top`, de 1101 para 1100); a tela de criação do pedido mostra a TOP de lá. Pedidos já enviados na 1101 ficam como estão. Se a gravação der erro, o técnico pediu o retorno completo da chamada: a mensagem do Sankhya fica no registro do envio (`process_events`, evento `order:sankhya_send`) e na tela do pedido, com o "Enviar ao Sankhya de novo".

A TOP do pedido de compra das Configurações → Integração Sankhya (`topOrder`, ainda 1101) é a da nota genérica, que o pedido de importação nunca usa (seção 13.3); não mudou.

**A assinatura não passa o 1100 para 1101 (dono, 21/12/2026; docs/LIMPEZA_GO_LIVE.md, D1).** A regra padrão de Processos "Assinado pelos dois → faturar para a TOP 1101" (docs/PROCESSES.md) pedia ao Sankhya para faturar para 1101 o 1100 da entrega ou da amostra recém-assinada. No pedido de importação (o pai, as entregas e as amostras, `importOrderOf`) e no pedido só do portal, nenhuma regra de "faturar para a TOP" roda mais: o evento fica registrado como pulado (`IMPORT_ORDER_NO_ADVANCE`) e o pedido fica na TOP em que nasceu. O cancelamento pela regra ("cancelado → cancelar a nota") segue como estava, à espera da resposta do dono.

## 16. Comprador e condição de pagamento na tela de criação do pedido (dono, 16/12/2026; vale por cima)

- **Comprador**: quem abriu a tela, pelo código de vendedor da ficha da pessoa (`users.sellerCode`, o CODVEND). Vale também sobre o rascunho salvo por outra pessoa. Sem código na ficha, o campo fica em branco e é obrigatório para ir ao Sankhya: escolhe-se na lista. Saíram o comprador do último pedido e o comprador fixo das Configurações como ponto de partida.
- **Tipo de negociação (condição de pagamento)**: a condição prioritária do Supplier. O Sankhya ainda não tem esse campo (a `VW_AD_FORNECEDOR_WELL` não traz condição); até ele chegar pela API, é a condição mais usada nos pré-pedidos do fornecedor (TGFCAB na TOP do pedido de importação, `CODTIPVENDA` contado; no empate, a mais recente), desde que esteja entre as condições ativas; sem nenhuma, a padrão das Configurações (`preferredPaymentCode` em `src/lib/inquiry-order-terms.ts`, leitura em `lastSupplierTerms`). Quando o campo existir, troca-se só essa leitura.
- Despachante, porto e incoterm seguem vindo do último pedido do fornecedor.

## 17. Criar pedido nas Pendências e com quem está (dono, 16/12/2026)

- A consulta encerrada e pronta (o mesmo "Criar pedido" da aba Encerradas: os aprovados fora de pedido, todos cadastrados e com a amostra aprovada, `requestOrderState` = `ready`) vira a pendência **"Criar o pedido da consulta nº N"** (tipo `inquiry_order`, `inquiryOrderTasks` em `src/lib/services/tasks.ts`), que leva a `/app/supplier-requests/<id>/order`. Vai a quem cria o pedido da consulta (`canOrderInquiry`: Pedidos e `purchaseOrder.generate`; `kindGate`), sem prazo próprio, e some quando o pedido nasce. Vale por cima da decisão 5 do docs/TURNS.md para a consulta.
- Na aba Encerradas, embaixo do selo da coluna "No prazo" ("Em atraso" ou "Dentro do SLA"), a linha pronta mostra **com quem está**: "Com quem está: criar o pedido" e o balão "Quem pode agir" com as pessoas e as funções dessa porta (`inquiryOrderResponsible`, `src/lib/services/supplier-request-turns.ts`).
- O tipo "Decidir a resposta do fornecedor" (`supplier_request`) ganhou o nome no filtro das Pendências (antes aparecia a chave `tasks.group.supplier_request`).

## 17. Condição, porto e despachante fixos (dono, 16/12/2026; vale por cima da seção 16)

O técnico do Sankhya pôs na view de fornecedores (`VW_AD_FORNECEDOR_WELL`) as colunas `COD_COND_PAGTO_PREFERENCIAL` e `COND_PAGTO_PREFERENCIAL` (o código é o da `VW_AD_CONDPAGTO_IMPORT_WELL`; dos 165 estrangeiros ativos, 140 têm a condição). Com isso, três campos deixam de ser escolhidos na tela de criação do pedido e passam para o quadro "Fornecedor e condições", só para leitura, com a origem de cada um. O servidor recalcula os três ao criar o pedido, por cima do que vier do formulário ou do rascunho (`fixedTerms`, `withFixed` em `src/lib/services/inquiry-order.ts`; regras em `src/lib/inquiry-order-fixed.ts`).

| Campo                                  | De onde vem                                                                                                                                                                                                                                                        | Sem o dado                                                                                                                                                                                       |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Condição de pagamento (`CODTIPVENDA`)  | a condição preferencial do cadastro do fornecedor no Sankhya, lida na hora pela view (`preferredSupplierPayment`)                                                                                                                                                  | **o pedido não é criado** (escolha do dono): aviso na tela, botão desligado e o servidor recusa com `inquiry_order_supplier_payment`; cadastra-se a condição no fornecedor do Sankhya e volta-se |
| Porto de embarque (`AD_PORTOEMBARQUE`) | o porto que o fornecedor respondeu na consulta (o primeiro, se respondeu mais de um), achado pelo nome na lista de portos do Sankhya (`portFromAnswer`)                                                                                                            | o porto do último pedido do fornecedor no Sankhya; sem ele, vai sem porto (não é obrigatório)                                                                                                    |
| Despachante (`AD_CODDESPACHANTE`)      | regra das Configurações → Pedido e produção → "Despachante do pedido de importação": basta um produto do pedido com um dos termos no nome (sem acento nem maiúsculas) para ir o despachante da regra (padrão 55418, GREEN COAST); sem nenhum, o padrão (80, MAFRA) | —                                                                                                                                                                                                |

- Termos de padrão: Cálice de vidro, Cálice de cristal, Espelho, Taça de vidro e Taça de cristal (`inquiryBrokerTerms`, um por linha; códigos em `inquiryBrokerMatchCode` e `inquiryBrokerDefaultCode`). O nome olhado é o do produto cadastrado, o nome e a descrição do item.
- O porto respondido existe só na consulta que nasceu de uma cotação de compra (`supplier_requests.quoteResponseId` → `purchase_quote_responses.port`). A consulta do Book não tem porto respondido e usa o do último pedido.
- Saiu a regra da "condição mais usada" da seção 16. O Comprador segue como lá: quem abriu a tela.

## 18. Nada se digita em "Dados do pedido" (dono, 16/12/2026; vale por cima das seções 7, 12, 16 e 17)

Todos os dados do pedido de importação vêm do processo, das Configurações e do Sankhya. O bloco "Dados do pedido" virou leitura, e o servidor recalcula tudo ao criar o pedido, sem olhar o formulário (`inquiryOrderView`, `confirmInquiryOrder`). O rascunho guarda só os itens marcados e as quantidades.

| Campo                                                                                 | Como fica                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Comprador (`CODVEND`)                                                                 | quem abriu a tela, e **só um Comprador cria o pedido**: o código de vendedor do login tem de ser de um vendedor ativo do Sankhya do tipo Comprador (os analistas e assistentes de compras; a lista `sankhyaSellers` da carga dos vendedores). Sem essa lista (modo de teste), vale a função Comprador do portal. O administrador não é exceção. Quem não é Comprador vê o aviso e o botão desligado; o servidor recusa com `inquiry_order_buyer_not_buyer` ou `inquiry_order_buyer_no_code` (`buyerCheck` em `src/lib/inquiry-order-fixed.ts`) |
| Incoterm                                                                              | o da Pre-order (o combinado com o fornecedor)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Moeda do pedido e taxa (`CODMOEDA`, `VLRMOEDA`)                                       | a moeda negociada com o fornecedor, com a taxa do dia em R$ do portal; a moeda de origem é a mesma, com taxa 1                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| É reposição (`AD_REPOSICAO`)                                                          | Sim só quando a Pre-order nasceu de uma Reposição; Book e TS, Não. Vai ao Sankhya                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Tipo de importação (`AD_TIPOIMPORTACAO`)                                              | sempre Normal, menos a encomenda de Vendas TS (`orderTerms.operationType = "ts"`), que é Trading encomenda. Saiu o "Conta e ordem" da reposição (seção 12)                                                                                                                                                                                                                                                                                                                                                                                     |
| Comissão (`AD_PERCCOMISSAO`) e plus charge (`AD_PLUSCHARGE`, `AD_CODMOEDAPLUSCHARGE`) | só no EXW, do cadastro do fornecedor no Sankhya; o plus charge da Pre-order de compra é o da oferta, por container (seção 18.5)                                                                                                                                                                                                                                                                                                                                                                                                                |
| Entregas (ETD, ETA e chegada na Wellmix)                                              | pela programação da Pre-order: ETA no Prazo de entrega, ETD 48 dias antes, Wellmix 10 dias depois (dono, 22/12/2026)                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Observação                                                                            | saiu da tela; a nota leva só a chave do portal                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |

Compradores em 16/12/2026: no Sankhya, LUCAS BORGES (740), TAMIRIS CRISPIM (656), RUTE AGUIAR (679), GABRIEL SOUSA (681) e HELLEN SANTOS (641). No portal, a função Comprador está também em logins que não são Compradores no Sankhya, e Gabriel e Hellen não têm login com o código: o dono pediu que os dois lados fiquem iguais (acerto de cadastro, a fazer na Equipe).

### 18.1 Ocupação arredondada, sem casas (dono, 16/12/2026)

Em toda "Composição de containers" (Nova solicitação, carrinho, Seleção, Consulta e criação do pedido) a ocupação aparece sem casas, **arredondada** ("99,5%" vira "100%"; antes era cortada para baixo, e 99,8% aparecia 99%), e o mesmo arredondamento vale na trava: o container cheio é o que dá 100%, e o mínimo de 98% é conferido na ocupação arredondada (97,5% já passa) (`roundShare` e `sharePercent` em `src/lib/container-composition.ts`). As duas casas, feitas antes no mesmo dia, saíram a pedido do dono.

Na criação do pedido, a Composição recebe a data de cada programação no formato do banco (a tela mandava a data já formatada, e a Composição mostrava "Data inválida").

### 18.2 Compradores na Equipe (16/12/2026)

A função Comprador saiu dos logins de teste "Comprador" e "Usuario" e do login do Well (administrador; Gerente no Sankhya). Gabriel Sousa (681) e Hellen Santos (641), Compradores no Sankhya, ainda não têm login no portal: o dono cria pela Equipe. A troca da função está na seção 18.3.

### 18.3 Analista de compras e Assistente de compras (dono, 16/12/2026; vale por cima da regra do Comprador da seção 18)

Para o portal falar a língua do Sankhya, a função "Comprador" virou duas, com os nomes dos cargos de lá:

- **Analista de compras**: a função de sempre, renomeada (a chave continua `buyer`; nada gravado muda).
- **Assistente de compras** (`purchasing_assistant`): função nova, com as mesmas telas, ações e avisos do Analista. Sem configuração própria em Equipe → Funções e acessos, ela copia a do Analista, também o que o administrador mudou nele (`resolveFunctions`); quem procura a função de compras pelo código acha as duas (`functionKeys`, `PURCHASING_FUNCTIONS` em `src/lib/db/schema.ts`: avisos dos marcos, pendências da produção).
- **Quem cria o pedido**: quem tem uma das duas funções e, com o envio ao Sankhya ligado, o código de vendedor na ficha (o CODVEND do pedido). Saiu a conferência pelo tipo "Comprador" do Sankhya. O administrador continua sem criar.
- A importação da equipe sugere Assistente de compras para o cargo "Assistente de compras" e Analista para os outros cargos de compras.
- Logins em 16/12/2026: Analistas Lucas Borges (740), Tamiris Crispim (656), Rute Aguiar (679) e Maria Luiza Wensel (sem código); Assistentes Joicy Fagundes (650) e Matheus Lazarte (sem código). Gabriel Sousa (681) e Hellen Santos (641) ainda sem login.

### 18.4 Quem cria o pedido é quem cadastrou os produtos (dono, 16/12/2026; vale por cima da 18.3)

O comprador do pedido é o Analista ou Assistente de compras que cadastrou os produtos da Pre-order: quem iniciou a trava do cadastro (docs/PRODUCT_REGISTRATION.md, "Trava da Pre-order no cadastro"). Nas Pre-orders cadastradas antes da trava, quem cadastrou o primeiro produto (`registration.savedByUserId` do primeiro enviado). Outra pessoa, mesmo Analista ou Assistente, vê o aviso com o nome de quem cria e o botão desligado; o servidor recusa com `inquiry_order_buyer_not_registrant` (`inquiryRegistrant`, `buyerCheck`). Sem ninguém registrado (nenhum produto cadastrado), vale a regra da 18.3.

## 18. "Comprador" vira "Importador" nos Dados do pedido (dono, 16/12/2026)

- O campo "Comprador *" do quadro Dados do pedido (`inquiryOrder.form.buyerCode`, o código de vendedor do Sankhya de quem cria o pedido) passou a se chamar **Importador** (Importer, 进口商), como o rótulo da empresa no cabeçalho (`inquiryOrder.terms.buyer`). Só o nome muda: o valor e o envio ao Sankhya são os mesmos.

### 18.5 Condição de compra, comissão e plus charge do fornecedor (técnico do Sankhya e dono, 16/12/2026)

O Sankhya passou a ter no cadastro do fornecedor a condição de compra (`AD_INCOTERM`: EXW, FOB, FCA ou FOBEXW = "FOB e EXW"), a comissão (`AD_COMISSAOFORNECEDOR`) e o plus charge (`AD_PLUSCHARGE`, em `AD_CODMOEDAPLUSCHARGE`: 1 USD, 2 EUR, 3 RMB, 4 BRL). A `VW_AD_FORNECEDOR_WELL` entrega `INCOTERM_PADRAO`, `PLUS_CHARGE_*` e `PERC_COMISSAO_FORNECEDOR`; para o FOBEXW, também `INCOTERM_1` (FOB), `INCOTERM_2` (EXW), `PLUS_CHARGE_EXW` e `PERC_COMISSAO_EXW`.

- **Pedido**: a tela de criação lê a linha do fornecedor na view (`supplierRecord`) e, só com o incoterm EXW da Pre-order, leva a comissão e o plus charge dele (`exwCharges` em `src/lib/inquiry-order-fixed.ts`; FOBEXW usa os valores do EXW; a moeda do plus charge é a coluna `PLUS_CHARGE_*` com "MOEDA", e sem ela RMB). Vão no pedido de importação `AD_PERCCOMISSAO`, `AD_PLUSCHARGE` e `AD_CODMOEDAPLUSCHARGE` (`buildImportNote`). FOB e FCA não levam (o Sankhya também zera). Sem os valores no cadastro, nada vai e o Sankhya preenche com o do fornecedor; a tela diz isso.
- **Plus charge da oferta** (dono, 23/12/2026): na Pre-order de compra em EXW, vale o valor por container que o fornecedor informou, na moeda dele, no lugar do cadastro. O Master control leva o valor vezes os containers do pedido; cada Entrega, vezes os dela (`withQuotedPlus`, `termsForContainers`). A comissão segue do cadastro.
- O fornecedor FOBEXW exige o incoterm no pedido: o pedido sempre leva o da Pre-order (EXW, FOB ou FCA; obrigatório com o Sankhya ligado).
- **A fazer**: a inclusão do fornecedor estrangeiro pelo portal (`syncParty`, `DatasetSP.save` na entidade Parceiro) ainda não manda `AD_INCOTERM`, `AD_COMISSAOFORNECEDOR`, `AD_PLUSCHARGE` e `AD_CODMOEDAPLUSCHARGE`. O Sankhya agora recusa a inclusão do estrangeiro ativo sem `AD_INCOTERM` (e, no EXW/FOBEXW, sem comissão e plus charge maiores que zero). O Book e a cotação só oferecem FOB e EXW (`SHEET_INCOTERMS`); FCA só no pedido.

### 18.6 Importador pelo despachante; o administrador também cria (dono e técnico do Sankhya, 16/12/2026)

- **Importador**: segue o despachante. Com o despachante padrão (80, MAFRA), o importador é a WELLMIX - SC, a empresa do pedido (CODEMP 3, negociação 503), sem trading. Com o despachante da regra (55418, GREEN COAST), o importador é a trading Trust Trade: o pedido leva o código de parceiro dela em `AD_TRADECHINA` (técnico do Sankhya: campo do cabeçalho na própria inclusão, opcional; código inexistente recusa). O código fica nas Configurações → Pedido e produção, ao lado da regra do despachante (`inquiryTradeChinaCode`, padrão 61139). O quadro "Fornecedor e condições" mostra o importador; o campo do código de vendedor nos Dados do pedido volta a se chamar "Analista de compras" (o "Importador" da 18 anterior confundia com a empresa).
- **Comissão e plus charge**: em linhas separadas nos Dados do pedido ("Comissão (%)" e "Plus charge"), só no EXW.
- **Quem cria**: quem cadastrou os produtos da Pre-order ou o administrador. O analista do pedido é sempre quem cadastrou: o código de vendedor dele vai no `CODVEND` e ele fica como responsável interno do pedido (`ownerUserId`), também quando o administrador cria. Sem o código de quem cadastrou, com o Sankhya ligado, o pedido não sai (`inquiry_order_buyer_registrant_no_code`).
- A Pre-order de 15/12/2026 (lote `5f110afb…`) ficou com a Maria Luiza, que cadastrou todos os produtos.

### 18.7 Código de vendedor não é exigido (técnico do Sankhya e dono, 16/12/2026; vale por cima da 18.3, da 18.6 e da linha "Comprador" da 18)

O técnico do Sankhya confirmou que o pedido de importação não precisa do vendedor (`CODVEND`). Quem cria segue o mesmo (quem cadastrou os produtos da Pre-order, com a função Analista ou Assistente de compras, ou o administrador), mas o código de vendedor na ficha (Equipe) deixou de ser exigido:

- Com o código na ficha de quem cadastrou, ele vai no `CODVEND`, como antes. Sem ele, o pedido vai ao Sankhya sem `CODVEND` (`buildImportNote`), e o campo "Analista de compras" dos Dados do pedido mostra só o nome de quem cadastrou (dono, 16/12/2026: sem comentário ao lado do nome).
- Saíram o aviso e as recusas `inquiry_order_buyer_no_code` e `inquiry_order_buyer_registrant_no_code` (`buyerCheck` em `src/lib/inquiry-order-fixed.ts`); `missingTerms` só reclama do código preenchido com algo que não é número.
- O analista do pedido no portal (`ownerUserId`) continua sendo quem cadastrou.

### 18.8 Importador com código e filial (dono, 16/12/2026)

No quadro "Fornecedor e condições" da conferência do pedido, o Importador vem como "código - nome" (o código de parceiro do Sankhya da empresa; com a trading, o código dela, o mesmo de `AD_TRADECHINA`) e, na linha de baixo, menor, a filial e a empresa de negociação com os códigos que o pedido leva (`CODEMP` 3, WELLMIX - SC, e `CODEMPNEGOC` 503, de `IMPORT_ORDER_FIXED`; `inquiryOrder.terms.importerBranch`). Nada muda no envio.

### 18.9 "Origem de Compra" no lugar do "É reposição?" (dono, 17/12/2026)

Nos Dados do pedido da conferência, o campo "É reposição?" virou **Origem de Compra**: a origem pelo próprio lançamento da Pre-order (Book, quando nasceu de um book; senão, pelas demandas: Encomenda e/ou Reposição) e, embaixo, as variantes Book, Encomenda e Reposição, com a(s) do pedido destacada(s). A linha de baixo mostra o que vai ao Sankhya em `AD_REPOSICAO` ("Reposição no Sankhya: Sim/Não"), que não mudou (Sim só com todas as demandas vindas da Reposição).

### 18.10 Importador pelo nome curto; o código da analista no pedido (dono, 17/12/2026)

- No quadro "Fornecedor e condições" da conferência do pedido, o Importador com o despachante padrão vem pelo nome curto da empresa, como no Sankhya ("3 - WELLMIX - SC"), e não pela razão social (WELLMIX IMPORTACAO DE UTILIDADES LTDA), que é a mesma das outras filiais (`IMPORT_ORDER_COMPANY_LABEL` em `src/lib/inquiry-order-terms.ts`). Com a trading, segue o nome dela. Nada muda no envio.
- O dono pediu que o pedido de compra nunca leve vendedor, mas leve o código da analista de compras para registrar no Sankhya quem é a responsável. É o que o envio já faz: no Sankhya, o código da analista é o cadastro dela como **Comprador** na tabela de vendedores e compradores (TGFVEN, tipo Comprador: Lucas Borges 740, Tamiris Crispim 656, Rute Aguiar 679, Gabriel Sousa 681, Hellen Santos 641), e o pedido de compra o guarda no campo `CODVEND`, que no pedido de compra é o comprador. Nenhum vendedor de verdade vai no pedido. Quem não tem o código na ficha (Equipe) vai sem o responsável no Sankhya (seção 18.7); em 17/12/2026, Maria Luiza Wensel não tem cadastro de Comprador no Sankhya, e o pedido #10000007 (NUNOTA 1568164 e as cinco entregas) foi sem ele.
- A "Origem do pedido" ficou como está (seções 18.9 e o quadro "Fornecedor e condições"): o dono desconsiderou o pedido.

## 19. A Pre-order 1100 original é cancelada (dono, 23/12/2026)

Dono: "Cancela a original do Sankhya com observação apontando para qual pedido ela foi redirecionada." Sem isso, a mesma compra ficava duas vezes no Sankhya: a Pre-order 1100 de onde a reposição veio e o pedido novo do portal.

1. **Quando:** depois do "Criar pedido", só com o pedido novo (o pai e todas as entregas) já no Sankhya. Pedido só do portal (`portalOnly`), envio desligado ou que falhou: a original fica como está.
2. **A nota inteira, uma vez só:** o Sankhya cancela a nota, não o item. Os produtos dela podem ir para pedidos diferentes (duas famílias, ou um produto deixado para depois), então ela é cancelada quando o último vai, e a observação cita todos os pedidos. Até lá segue aberta, e a tela diz quantos produtos faltam. Produto da reposição cancelado no portal não segura a nota; o que foi para um pedido depois cancelado segura.
3. **A observação:** "Redirecionada no portal Wellmix para o pedido nº X (Sankhya N, track T)", na frente da observação que a nota já tinha, gravada antes do cancelamento, e também na justificativa dele. Se o Sankhya não deixa alterar a observação, o texto fica só na justificativa, e o registro diz isso.
4. **Conferência antes:** a nota tem de ser uma 1100 ainda pendente e sem item que o portal não conhece. Fora disso nada é escrito, e o motivo aparece. A nota que já não está no Sankhya conta como cancelada (o reenvio depois de um envio sem resposta não repete nada).
5. **Falhou:** o pedido novo não é afetado. O motivo fica em "Pedidos desta Pre-order" e no registro de Processos (`order:sankhya_redirect`, com a nota original em `nunotaBefore`), a Wellmix recebe um aviso na primeira falha, e tentam de novo o job diário (`preOrderRedirects`) e o "Enviar ao Sankhya de novo".
6. **Não volta sozinha:** cancelar depois o pedido do portal não reabre a Pre-order original.

O cancelamento usa `CACSP.cancelarNota`, e a observação, `DatasetSP.save` em `CabecalhoNota`. Os dois foram testados só com o Sankhya simulado; o primeiro pedido real confirma se o Sankhya aceita alterar a observação de uma 1100. Teste: `tests/unit/pre-order-redirect.test.ts`. Sem mudança de esquema.

## 20. A Pre-order confirmada vira pedido na hora (dono, 28/12/2026)

Pedido do dono: "Pre-order que foi confirmada já deve virar de imediato pedido, sem figurar em encerrada para depois se clicar ainda em criar pedido".

- **Quando:** na última coisa que faltava, a decisão do último item ou o cadastro do último aprovado (`autoOrderAfterResponse`, chamado pelas ações). O produto que ainda espera o código do Sankhya entra na passada de 15 minutos (`autoOrderWaiting`, `/api/jobs/purchase-quotes`).
- **Como:** `autoOrderInquiry` (`src/lib/services/inquiry-auto-order.ts`) chama a mesma `confirmInquiryOrder` da tela, com as quantidades combinadas, um pedido por programação e em nome de quem cadastrou os produtos (sem ele, de quem aprovou). Valem todas as travas da tela, inclusive os 98% do container, e o envio ao Sankhya é o mesmo.
- **Quando não passa:** nada é forçado. Quem cadastrou recebe o aviso com o motivo, e o "Criar pedido" segue na linha e nas Pendências. É uma tentativa por conjunto de itens (`audit_log`, `io-…`), para não repetir o aviso. Com um rascunho do pedido gravado, o portal espera a pessoa.
- **Abas:** "Encerradas" só tem a que já virou pedido ou a toda recusada ou cancelada (`requestClosed`). A confirmada que ainda não virou fica em "Em andamento", com o que falta na coluna Pedido (`requestDecided`, `requestOrderState`).
