# Workflow

Regras de avanço do pedido, avisos, pagamento ao fornecedor e o que cada um vê. O caminho do processo está em docs/SCOPE.md e a ordem dos marcos em docs/MILESTONES.md. O que valia antes dos marcos (status da RFQ, as 10 etapas, embalagem na RFQ, inspeção cega) está em docs/historico/WORKFLOW_ANTIGO.md.

## Regra de avanço

Fase 5g: depois de cada submissão, `syncMilestones` recalcula os 16 marcos (o marco conclui com os obrigatórios dele feitos e libera os que dependem dele), grava `order_milestones`, `orders.milestoneKey` e `orders.status` (derivado do marco atual), avisa quem faz os itens do marco que começou e encerra o pedido quando o último marco (Entrega e recebimento) tem os itens obrigatórios feitos e nenhum obrigatório do pedido está aberto. O responsável exibido é o papel do próximo item obrigatório aberto do marco atual (`responsibleOfItems`). O `evaluateStage` antigo saiu.

### Notificações: o que o aviso pede e com quem está

Cada aviso tem um tipo (`kind`): **ação** (precisa de quem recebe), **atenção** (atraso, problema, cancelamento), **novidade** ou **concluído**; e diz com quem está o assunto agora (`actor`: quem recebe, a Wellmix ou um papel parceiro; nulo quando não há o que fazer). A tela de Notificações agrupa em "Precisa de você", "Atenção" e "Novidades", e cada cartão mostra o tipo, "Agora é com você / com a Wellmix / com: Fornecedor" e o botão "Resolver"/"Abrir", que marca o aviso como lido e leva ao lugar. O texto sai no idioma de quem recebe (`notify({ text: (t) => … })`, com o nome traduzido da etapa e dos itens pendentes, nunca a chave interna como `DELIVERED`; valores com moeda formatados). Avisos antigos, sem tipo gravado, são classificados pelo assunto (`src/lib/notification-view.ts`). Quando a etapa seguinte abre, o responsável recebe uma ação; o cliente, ao ter o pedido criado, recebe uma novidade "agora é com o fornecedor".

## Pagamento ao fornecedor (fora do fluxo)

O pagamento da Wellmix ao fornecedor é negociado com cada um e costuma vencer meses depois da entrega, por isso não segura o pedido. Exceção do pedido de compra (13/11/2026): o **sinal** (parcelas no marco "pedido gerado") segura a produção até ser pago, e sem ele o fornecedor está em conta corrente (docs/PURCHASE_ORDER.md, seção 1a).

- **Condição no cadastro do fornecedor** (`parties.paymentTerms`, só a Wellmix edita em Cadastros → fornecedor → "Condição de pagamento ao fornecedor"): até 6 parcelas, cada uma com % do FOB, marco (pedido gerado, embarque, entrega ao cliente) e dias depois do marco; soma 100%. Observação livre em `paymentTermsNote`. Sem condição = "não configurada" (nada é presumido).
- **Cópia no pedido**: o pedido guarda a condição do dia em que nasceu (`orders.supplierPaymentTerms`); mudar o cadastro depois não mexe nele, até a Wellmix usar "Usar a condição atual do cadastro" no pedido, o que só vale enquanto o pedido não tem pagamento ao fornecedor lançado (`terms_has_payments`). Pedidos antigos (sem cópia) seguem a condição atual do fornecedor até o primeiro pagamento de parcela, que fixa no pedido a condição que valia.
- **Com o ETD do pedido marcado** (dono, 23/12/2026; docs/PRODUCTION.md, "Mudança do ETD"), embarque = ETD e entrega = ETA do pedido, com uma ou várias inspeções. Sem ETD, vale a linha abaixo.
- **Marcos**: pedido gerado = criação do pedido; embarque = "Data de embarque" do Embarque (ou o "Embarque confirmado", ou a conclusão do marco Embarque); entrega = a "Entrega realizada" (ou o recebimento confirmado, ou a conclusão do marco Entrega e recebimento). Fase 5g: pelos itens e pelos marcos, não mais pelas etapas. Vencimento = marco + dias; sem o marco, a parcela "aguarda".
- **Parcelas**: valor = % do FOB (a última fica com o resto dos centavos). A condição é salva na ordem em que vence (marco, depois dias). Pagamento feito para uma parcela ("Parcela 1/2", gravado pelas ações rápidas e pelo registro à mão da parcela da vez) quita aquela parcela; o resto do dinheiro na moeda do FOB quita as parcelas na ordem fixa da condição (marco, dias), não muda quando as datas chegam: recebido, depois pago, depois solicitado. A parcela da vez é a primeira a vencer com valor em aberto. Percentuais valem em centésimos e somam exatamente 100%. Situação: vencida, vence em 7 dias, programada, aguardando o marco, solicitada (dados copiados/pedido ao financeiro), paga (falta o fornecedor confirmar), recebida, cancelada (pedido cancelado).
- **Onde fica**: Gestão → **Contas a pagar** (`/app/payables`, uma linha por parcela, vencidas primeiro, filtros por situação e fornecedor, fornecedores sem condição listados); card **Pagamento ao fornecedor** no pedido (Wellmix: cronograma e pagamento da parcela da vez; fornecedor do pedido: só a previsão); **Previsão de pagamentos** na conta corrente do fornecedor, onde ele confirma o recebimento. Pendências da Wellmix ganham as parcelas vencidas ou da semana e o job diário manda um resumo.
- **Pedido ao banco/financeiro → pago**: as ações rápidas registram o pagamento como solicitado; quando ele sai, a Wellmix usa "Marcar como pago" no card (câmbio do banco em destaque, com a cotação automática do dia só de referência, e comprovante; os dois opcionais), sem criar outro pagamento. Pagamento feito sem o câmbio do banco aparece no Financeiro como "Falta o câmbio do banco…", com "Informar câmbio" na própria linha do pedido. O "Já pagou?" fica para pagamentos feitos por fora (também em pedido sem FOB). O fornecedor tem a pendência "Confirmar recebimento" até confirmar na conta corrente, e o job diário o lembra de pagamento feito há mais de 3 dias ainda não confirmado. Nos pedidos antigos, só os pagamentos lançados até a confirmação feita pela etapa contam como recebidos; os lançados depois seguem pedindo a confirmação. O lembrete ao fornecedor e o resumo à Wellmix saem no máximo uma vez a cada 20 horas, mesmo que o job rode de novo.
- **Pedidos pagos no fluxo antigo** (algum item da etapa antiga concluído) não ganham parcelas: o card diz que foram pagos pela etapa e nada vai para Contas a pagar, Pendências ou o resumo diário.
- **Observação da condição** (`paymentTermsNote`) aparece para o fornecedor na conta corrente dele; o campo avisa isso.
- **Pedidos com os itens da etapa antiga de pagamento** (fase 5g): os itens do passo do Financeiro que não são o sinal (`isOffFlowItem`) não seguram marco nenhum, não viram tarefa e não são liberados; a passada que liberava a etapa parada (`releaseOffFlowStages`, auditoria `stage.off_flow`) saiu com o registro das etapas.
- **Cancelamento pelo cliente**: continua até a produção começar e até haver pagamento ao fornecedor feito: pagamento confirmado/recebido ou, nos pedidos antigos, o recebimento confirmado na etapa (agora inclui a Embalagem, porque o pedido não para mais no pagamento).

## Quem preenche

Wellmix (admin e operador) pode preencher qualquer requisito. Os demais só preenchem requisitos do próprio papel e em pedidos em que o seu parceiro está designado (`ROLE_PARTY_FIELD`).

## Quem vê o quê no pedido

A Wellmix vê tudo. Cliente e fornecedor veem o andamento (etapas começadas ou concluídas). Um parceiro (agência, despachante, companhia marítima, transportador) vê só a etapa em que tem o que fazer (mesmo antes de ela começar) e nunca os valores das etapas dos outros (`stageVisibleTo` em `src/lib/order-view.ts`); o despachante também lê o Embarque (BL, navio, chegada), de que precisa para desembaraçar. O cartão do pedido (cliente, fornecedor, valores, data) só aparece ao parceiro se sobrar algo útil (o despachante vê fornecedor, modalidade e NCM; agência e companhia marítima, o fornecedor; o transportador, nada dele). O transportador, em vez dele, vê **Carga e entrega** (`cargoViewForOrder`): mercadoria, caixas, volume e peso previstos na ficha de compra (como na cotação de frete), chegada do navio (com navio e data de embarque), liberação aduaneira e onde entregar (o cliente do pedido: endereço, cidade, contato). O transportador não vê o fornecedor em lugar nenhum (`canSeeSupplier`). Multas: o parceiro vê só as dele.

## Control Tower: por etapa, com os pontos de ação em cima (`/app`)

Decisão do dono (11/11/2026): a torre mostra o **processo de hoje** (docs/PURCHASE_ORDER.md), por etapa, e não ação a ação. O fluxo antigo (solicitação do cliente, RFQ, cotação, ficha de compra) saiu da torre. Código: `src/lib/services/tower-board.ts` (quadrados e regras), `src/lib/tower-stages.ts` (etapas e pontos de ação), `src/components/tower-stages.tsx` (tela). O Progresso da lista de Pedidos usa a mesma regra de passos (`journey.ts`).

De cima para baixo:

1. **Financeiro** (só com Finanças): o que foi lançado (vendido, recebido, comprado, pago), como antes.
2. **Precisa de ação agora**: chips com o que alguém precisa resolver. Cada chip tem a tela onde se resolve (`ACTION_CARDS`) e só aparece para quem a abre, então **cada perfil vê o que pode efetivamente atuar** (`?card=CHAVE`). Entram: o que espera a Wellmix (Booking fechado para selecionar, solicitação para decidir, aprovada sem produto, aprovada sem pedido de compra, arte para validar, contrato para assinar), atrasados, bloqueados, documento rejeitado ou para validar, numerário, canal, produto reprovado, arte com problema, produção atrasada, acompanhamento vencido, recebido com diferença, container para devolver, sem número no Sankhya, cancelamento, certificação vencendo, multa, revisão e, com Finanças, parcelas e a receber. Zero fica cinza e à vista.
3. **Processo por etapa**: nove cards. Cada lote, solicitação ou pedido está em uma etapa só (a soma fecha) e o quadrado mostra a contagem e os atrasados. Tocar abre os passos (`?stage=ETAPA&group=QUADRADO`) e a lista do passo aparece abaixo; etapa de um passo só abre a lista direto. Zero também aparece: ver o que não está acontecendo faz parte do processo.
   - **Booking** (planilhas): rascunho, fechado (pronto para a seleção), em andamento.
   - **Solicitação ao fornecedor**: com o fornecedor (aberta ou contraproposta esperando), com a Wellmix para decidir, aprovada sem produto, aprovada sem pedido de compra.
   - **Preparação, arte e certificação**: pedidos de compra (e os importados do Sankhya à parte). As três raias aparecem **em paralelo** (não somam): fornecedor (faca, foto em alta, MOQ, prazo), agência (arte e arte final, que só vem com a arte validada e o certificado), Wellmix validando a arte, certificadora.
   - **Contrato e assinaturas**: falta a Wellmix assinar, falta o fornecedor assinar (e os do Sankhya à parte).
   - **Produção e inspeção**: inspeção e inspeção com problema; produção na fábrica em paralelo.
   - **Embarque e mar**: esperando reserva, esperando o navio sair, no mar. **Porto e alfândega**. **Entrega**: esperando caminhão, a caminho, entregue (falta confirmar); recebimento no armazém em paralelo. **Encerrado**: encerrados e cancelados no mês.
4. **Visões gerais** (`?filter=`), exceções e a visão comercial por container: na coluna da direita, abaixo de "Precisa de ação agora", em cards de linha de cima a baixo; a lista escolhida aparece na coluna do processo.

**Disposição (pedido do dono, 11/11/2026)**: Financeiro em cima, na largura toda. Abaixo, à esquerda (3/4), o processo em três linhas de três cards da mesma altura; à direita (1/4, fixa ao rolar a tela), "Precisa de ação agora" mostrando só os pontos com algo pendente para quem está logado (os de zero ficam ocultos; sem nenhum, "Nada pendente para você") e as visões gerais. A cor de cada linha fica na borda de cima do card, em degradê, e marca o avanço (índigo → azul-céu → esmeralda); dentro do card a cor é só alerta: vermelho com prazo (SLA) estourado, âmbar com prazo vencendo em até 2 dias (`RISK_DAYS`, só pedidos em andamento). Tocar num card abre os passos logo abaixo da linha dele, e a lista do passo logo abaixo dos passos. No celular: financeiro, ação, processo e visões gerais, um embaixo do outro. O portal todo ficou mais largo: o conteúdo ocupa metade do espaço que sobrava nas laterais (`.portal-wide` em `globals.css`: `(tela + 80rem) / 2`).

**Pedido importado do Sankhya** (sem `orders.flow`, só para ter visibilidade): aparece pela etapa que a TOP definiu, com o selo "Sankhya" na lista e num passo próprio na preparação e no contrato. Não tem raias nem contrato, e prazo vencido e bloqueio do portal não valem para ele (nem entram em "Atrasados" ou "Bloqueados").

Os quadrados "Containers abertos" e "Itens para revisão" continuam em Containers e Revisões (a revisão também é um chip de ação).

## Documentos

Substituir um arquivo do mesmo requisito cria nova versão (`version`, `previousDocumentId`); o anterior é mantido. Download em `/api/files/[id]` com checagem de sessão, pedido e visibilidade.

## Conformidade (certificações)

A linha de produto pode exigir certificações (`requiredCertifications`, ex.: Inmetro). Ao nascer o pedido, se o produto não tem certificação válida (não vencida) de cada tipo exigido, abre-se o item `compliance.missingCertification` na fila de revisão e a etapa ORDER_CREATED ganha o requisito obrigatório `compliance_check` (Wellmix). Registrar ou validar a certificação resolve o item e conclui o requisito sozinho. Sem exigência na linha, nada muda.

## Confirmação de visualização

`acknowledgements` registra `viewed` (automático ao baixar um documento ou ao ver um pagamento na conta corrente) e `confirmed` (ato explícito). São eventos diferentes: visualizar nunca vale como confirmar.

## Pendências e lembretes

`pendingTasksFor(user)` lista o que o usuário precisa fazer (itens liberados pelos marcos em andamento, RFQs a responder, seleção, sinal). `runReminders` (cron diário em `/api/jobs/reminders`) avisa o responsável de marcos vencidos: um aviso por pessoa por dia, com a lista dos pedidos dela; na Wellmix, só o analista dono do pedido e quem tem a função do item (docs/REMINDERS.md; antes, um aviso por marco a cada 24h para o papel inteiro).

## Pós-venda

Ao concluir DELIVERED, abre-se um registro em `after_sales` (entidade própria; as etapas não mudam) e o cliente recebe a pendência "Avalie a compra". Ele responde nota, experiência, problemas, custos percebidos, sugestões e interesse em recompra; a Wellmix é avisada e encerra. Do pedido encerrado saem "Comprar de novo" (origem `replenishment`) e "Quero nova proposta" (origem `proposal`), que criam uma solicitação normal pré-preenchida e ligada ao pedido de origem.
