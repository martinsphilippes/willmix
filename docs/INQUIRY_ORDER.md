# Pedido da consulta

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
- **Uma vez só:** com o NUNOTA gravado no pedido (`orders.sankhyaCode`), nada vai de novo. As regras de Processos também pulam o pedido que já tem nota.
- **Se falha:** o pedido existe no portal, fica com `erpSyncStatus = failed`, o motivo aparece em "Pedidos desta consulta" e o botão envia de novo.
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

Ver a seção 7.4.

## 7. Tela de criação do pedido, pai e filhos e rascunho (dono e técnico do Sankhya, 01/12/2026)

Vale por cima das seções 3 e 5 onde diferem. O técnico do Sankhya entregou o passo a passo do **pedido de importação (pré-pedido)** pela API, testado com pai e filho; o dono definiu que **todas as entregas vão ao Sankhya já na confirmação**, como pedidos filhos do pedido pai, e pediu o rascunho.

### 7.1 Dados do pedido (a tela)

A página `/app/supplier-requests/<id>/order` ganhou o quadro **Dados do pedido**, antes dos itens:

| Campo                                      | Vai ao Sankhya como                                                                  | De onde vem o que aparece                                                                                      |
| ------------------------------------------ | ------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| Comprador                                  | `CODVEND`                                                                            | último pedido do fornecedor no Sankhya; senão o código de vendedor de quem está logado; senão as Configurações |
| Tipo de negociação                         | `CODTIPVENDA`                                                                        | último pedido do fornecedor; senão as Configurações                                                            |
| Despachante                                | `AD_CODDESPACHANTE`                                                                  | último pedido do fornecedor                                                                                    |
| Porto de embarque                          | `AD_PORTOEMBARQUE`                                                                   | último pedido do fornecedor                                                                                    |
| Incoterm                                   | `AD_INCOTERM` (e `CIF_FOB`)                                                          | a consulta                                                                                                     |
| Moeda do pedido e taxa em R$               | `CODMOEDA`, `VLRMOEDA`                                                               | moeda das Configurações do Sankhya e o câmbio do dia do portal                                                 |
| Taxa da moeda de origem                    | `AD_CODMOEDAORIG`, `AD_VLRMOEDAORIG`                                                 | a moeda do preço negociado (não se troca) e o câmbio do dia; 1 se for a mesma                                  |
| É reposição?                               | `AD_REPOSICAO`                                                                       | Sim quando a consulta veio só de reposição                                                                     |
| Observação                                 | `OBSERVACAO`                                                                         | digitada (vai depois de "Portal Wellmix: pedido #N · consulta nº X")                                           |
| Por entrega: ETD, ETA, previsão na Wellmix | `AD_DTETD`/`AD_DTETDORIG`, `AD_DTETA`/`AD_DTETAORIG`, `DTPREVENT`/`AD_DTPREVWELLMIX` | ETD = data da entrega na programação (ou hoje + prazo); ETA = ETD + 50 dias; Wellmix = ETA + 10 dias           |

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
- **Parcial:** cada documento vai uma vez. Se uma entrega falha, o pai e as que foram ficam; "Enviar ao Sankhya de novo" inclui só o que falta. A página mostra o NUNOTA do pai e o de cada entrega.
- **Dados do pedido** confirmados ficam em `orders.importTerms` (é deles que o reenvio sai).
- **Carga dos pedidos:** não cria pedido nem reposição para o track que já está num pedido do portal ou numa entrega dele.
- **Caminho da chamada:** o portal chama pelo Gateway (`/gateway/v1/mgecom/service.sbr`), o mesmo do cadastro de produto. O teste do técnico foi pela sessão do usuário (`MobileLoginSP.login` + `openItemMenu`); pelo Gateway está "documentado, não testado". O primeiro pedido real diz se o Gateway aceita; se recusar, a mensagem aparece em "Pedidos desta consulta".

Esquema (aditivo): `supplier_requests.orderDraft` e `orders.importTerms`.

### 7.4 Em aberto

1. **TOP 1101:** definido pelo dono (01/12/2026): nesta etapa o pedido é **1101**. O 1100 do documento do técnico era o exemplo de outra etapa; o resto do corpo vale igual.
2. **O que o pai leva:** confirmado pelo dono (01/12/2026): o pai vai com o total dos itens, e cada filho com as peças da sua entrega.
3. **Pedidos de amostras** (pós inspeção) como filhos do mesmo pai (dono, 01/12/2026): **ainda não enviados**. Falta saber o que o documento leva: a TOP, os itens e as quantidades (as amostras de docs/SAMPLE_FLOW.md) e o preço.
4. **Listas com nome** para Comprador, Tipo de negociação, Despachante e Porto: hoje são códigos digitados. Falta saber de que tabelas do Sankhya vêm o despachante e o porto.
5. **Padrão das datas** (ETA = ETD + 50 dias; Wellmix = ETA + 10 dias): confirmado pelo dono (01/12/2026), fica como está.
6. **Andamento pelo Sankhya:** a carga não atualiza no pedido do portal a etapa, o embarque e o recebimento do mesmo track (docs/SANKHYA_INTEGRACAO.md, seção 7).
7. **Código de linha, Grupo e Layout de embalagem** (itens 1, 2 e 4 do documento do técnico): são do cadastro de produto, não desta tela; ficam para docs/PRODUCT_REGISTRATION.md.

## 8. O pedido só nasce pela tela (dono, 01/12/2026)

O primeiro pedido real (#10000003) saiu pelo quadro antigo "Gerar pedido de compra" da aba Encerradas: sem a tela de criação, sem os dados do pedido, sem ir ao Sankhya e de uma consulta com itens ainda sem decisão. Por isso:

- **O quadro "Gerar pedido de compra" saiu da aba Encerradas.** O pedido das consultas só nasce pela tela de criação do pedido (`/app/supplier-requests/<id>/order`), aberta pelo botão da linha ("Criar pedido" ou "Abrir rascunho do pedido"), pelo quadro da Consulta ou pelo atalho no item. A tela exige a decisão de todos os itens e os aprovados cadastrados, e é nela que se revisam os campos antes de confirmar.
- **Número do pedido × Sankhya:** o número do portal (#10000003) é a numeração do portal; não é o TRACK_ID nem o NUNOTA. O que o Sankhya devolve aparece em "Pedidos desta consulta" (NUNOTA e track do pai e de cada entrega) e fica em `orders.sankhyaCode`/`sankhyaTrackId`.
- **Pedidos filhos da programação no portal:** continuam nascendo no dia de cada entrega, depois da Preparação do pai (docs/PURCHASE_SCHEDULE.md); antes disso aparecem como programações no pedido pai e, na tela do pedido da consulta, uma linha por entrega com o documento do Sankhya. Em aberto: o dono decide se os filhos devem nascer no portal já na confirmação.
- **Pedido → Pedidos (`/app/flow/order/orders`):** a tela abre na aba Pendências (o que espera quem está logado); o pedido novo aparece na aba "Todos no passo".

O pedido de compra direto da Estratégia de compra (docs/PURCHASE_DEMAND.md) segue com o seu painel próprio.

## 9. Filhos na confirmação e a tela de início dos pedidos (dono, 01/12/2026)

- **Os pedidos filhos nascem no portal já na confirmação** (`spawnWaitingRounds`, chamado pela confirmação da tela do pedido), um por entrega, com as peças dela e o documento do Sankhya daquela entrega. Nascem **em espera** (`orders.held`, o mesmo mecanismo do histórico em espera): aparecem nas telas de pedidos e na tela do pedido da consulta ("em espera até a Preparação do pedido pai e o dia da entrega"), sem pendências e sem avisos.
- **Quando começam:** com a Preparação do pai concluída e o dia da entrega chegado, o filho sai da espera, recebe a Preparação pronta do pai (artes, certificado) e começa no contrato (`releaseRoundOrder`; o gatilho é o de sempre, `spawnDueRounds`). O pai só encerra quando o último filho começa.
- A Preparação continua uma só, no pai. O "Liberar" do go-live do histórico (Configurações) tira a espera de tudo o que estiver em espera, inclusive destes filhos.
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
2. **A amostra é do pedido, só no primeiro filho.** Com programação de compra, só a 1ª entrega tem o pedido de amostras (definir, aceite do fornecedor e o envio ao Sankhya na TOP 1003, filho do mesmo pai). As outras entregas nascem sem esses itens e seguem direto para a assinatura. Sem programação, a amostra é do próprio pedido.
3. **Tipo de importação pré-preenchido:** consulta que veio de Encomenda, **Trading encomenda**; de Reposição, **Conta e ordem**; de Book, Normal. Quem cria o pedido pode trocar.
4. **Comissão:** está fixada no Sankhya, então o portal não envia. Os campos "Comissão (%)" e "Valor da comissão" ficam abertos na tela; em branco, não vão; preenchidos, vão `AD_PERCCOMISSAO` e `AD_VLRCOMISSAO`.
