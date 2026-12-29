# Solicitação de Container (dono, 21 e 22/12/2026)

## A regra que vale hoje

- **O portal fecha e envia sozinho** (dono, 22/12/2026): depois da Inspeção aprovada, junta as inspeções de um mesmo Supplier, local de envio, porto de destino e **Família** (a do portal, ajustável em Cadastros → Famílias; docs/PARTNER_FAMILIES.md) em 1 a 5 containers inteiros, cada um com 98% ou mais e dentro do peso, e envia ao agente de carga com a ficha "Booking Request" e o packing list (seções 1, 2, 4 e 9). Montar à mão continua possível em `/app/production/booking-requests`.
- **Quando sai**: 5 containers, na hora; de 2 a 4, quando `Prazo de entrega − trânsito ≤ ETD + X`; 1 acima de USD 50.000, na hora; 1 até esse valor, depois de perguntar aos Suppliers se adiantam a produção (seção 3). Os números ficam nas Configurações, aba Pedido e produção.
- **O agente de carga** (dono, 22/12/2026) tem no Booking do menu as solicitações que recebeu, uma pendência por solicitação e **2 dias** para responder (Configurações). Responde uma vez por todos os pedidos, com o número, armador, navio e viagem em campos separados, a **data de carregamento**, a saída, a chegada e o **draft de BL**, obrigatórios, ou diz **"Não consigo reservar"**, com o motivo, e a solicitação volta à Wellmix (seção 5). A invoice e o packing list saíram da resposta (dono, 28/12/2026): o Supplier os envia depois da estufagem, no Comex (docs/SHIPPING_DOCS.md). O passo `booking` só fica pronto com a solicitação enviada (`primeBookingGate`, erro `freight_booking_required`).
- **Data estimada de prontidão** (dono, 28/12/2026): o ETD mais tarde entre os pedidos **+ 2 dias** (Configurações, `freightReadyDays`). Aparece na solicitação, na ficha e, no passo Booking, em "Do Supplier para o booking".
- **A tela da solicitação** (dono, 28/12/2026): as informações no alto, os produtos, a ação embaixo; à direita, o histórico e a conversa (docs/ARQUITETURA.md, "Histórico e conversa à direita").
- **Valor por linha** (dono, 28/12/2026): na montagem, o valor total de cada linha e, na divisão, o unitário e o total de cada produto, só para quem vê o preço de compra. Na divisão a Wellmix **passa produtos entre os containers**, inteiros ou parte das caixas (seção 8).
- **Vão à parte**: a amostra emergencial, sozinha, por aéreo (`ensureAirBookings`).
- **Amostra só depois de validada** (dono, 24/12/2026): a normal e a emergencial entram na Solicitação de Container e no Booking com todos os produtos, os dados e as caixas aprovados no passo Amostra (docs/SAMPLE_FLOW.md).
- **O pedido de teste segue o mesmo fluxo do real** (dono, 23/12/2026: "não podemos ter fluxos distintos"): o `portalOnly` só impede o envio ao Sankhya; o booking fecha, é enviado e pergunta ao Supplier como no pedido real.
- **A inspeção é do pedido, N×1** (dono, 23/12/2026, seção 7): a inspeção parcial **não cria outro pedido**. Cada pedido tem uma ou mais inspeções; cada uma guarda as quantidades inspecionadas, com o número do pedido ("#10000024 · Inspeção 1"; na solicitação, "#10000024-1"), entra inteira na solicitação de container e segue sozinha **da Produção e da Solicitação de Container (ao mesmo tempo) ao recebimento**, sem se juntar de novo. Os passos **até as Amostras são do pedido**. O que falta fica nele, que **volta para a Pré-produção**, sem data, até o Supplier abrir a próxima. O pedido encerra com todas as inspeções recebidas.
- Nos testes, o booking direto passa por `releaseForBooking` (`tests/unit/setup.ts`).

- **O nome** (dono, 24/12/2026): a etapa e a solicitação se chamam **Solicitação de Container** (antes, Seleção de Booking e Solicitação de Booking). O passo seguinte segue Booking.

- **Montar abre numa tabela** (dono, 24/12/2026): uma linha por combinação (Supplier, local de envio, porto de destino e Família), nas colunas padrão; o clique abre o trabalho de **uma combinação só** (`?group=`).

- **O Supplier também vê** (dono, 24/12/2026): as solicitações enviadas com a carga dele, com a ficha, o packing list, a resposta do agente e os documentos, pelo item do menu. Só acompanha, não age; recebe um aviso no envio e outro com o booking.

- **Packing list e valor da invoice** (dono, 24/12/2026, seção 9): a carga é o espelho do packing list, uma linha por produto e variação, e sai em Excel. O valor da invoice é o **Preço/kg do NCM × o peso líquido**; quem informa o Preço/kg é o despachante (por NCM desde 28/12/2026). O preço de compra nunca aparece aqui.

- **É um passo próprio** (dono, 23/12/2026): item do menu entre Produção e Booking, com esta tela. O pedido fica nela até a solicitação ser enviada e só então entra no Booking (`bookingHeldIds`); devolvida pelo agente ou cancelada, ele volta. O balão conta o que a Wellmix precisa fazer (`freight_booking`): o grupo cheio a que falta dado e a solicitação sem agente ou devolvida. O agente de carga segue respondendo no item Booking dele.

- **As inspeções que não fecham inteiras vão em containers cheios, e o resto fica na fila** (dono, 23/12/2026, seção 8): na aba Montar, a Wellmix marca as inspeções e escolhe quantas solicitações (de uma em diante) e só **quantos containers ficam em cada solicitação**; o portal reparte a carga por produto, cortando o mínimo de produtos, e grava um rascunho para cada uma. A inspeção que fica em mais de uma, ou com parte na fila, é dividida em partes do mesmo pedido (Inspeção 1A e 1B).

<!-- fim da regra -->

Depois da Inspeção aprovada, o portal junta as inspeções em containers cheios, fecha a solicitação quando a regra é atingida e a envia **sozinho** ao Operador de Carga (o agente de carga), com a ficha "Booking Request". A Wellmix acompanha e ainda pode montar à mão. A **amostra emergencial**, depois de validada, vai direto, sozinha, como solicitação do tipo **Aéreo** (`ensureAirBookings`).

## 1. O grupo

- Uma solicitação é de um **Supplier + local de envio do container + porto de destino + Família** (`groupKeyOf`); nada se mistura. Os quatro vêm da Inspeção aprovada (docs/INSPECTION_SHEET.md, seção 11).
- A **Família** é a do cadastro (dono, 23/12/2026), a mesma da Trade Sales, do book e do parceiro: sai da Categoria do grupo do produto pelo mapeamento de `/app/registry/family`. As quatro categorias fixas daqui saíram e viraram as quatro Famílias de partida. Mudar o mapeamento reagrupa os pedidos que ainda não estão numa solicitação; a solicitação gravada fica com a Família dela (`freight_bookings.category`).
- O que entra inteiro é a **Inspeção**, não o pedido: o pedido dividido em inspeções parciais (seção 7) entra uma parte por vez. Uma inspeção fica numa solicitação viva por vez; para ficar em mais de uma, ela é dividida (seção 8).
- O produto **não passa da Inspeção** sem as peças da caixa master e o CBM (`inspection_sheet_missing_packing`).
- De 1 a 5 containers inteiros, cada um com 98% ou mais (`MIN_CONTAINER_SHARE`), do container de referência das Configurações (40HC). O **peso** acima do limite do container impede (`over_weight`).

## 2. Quando o portal fecha (`decideClosing`)

1. **5 containers**: sai na hora.
2. **2 a 4 containers**: sai quando `Prazo de entrega − trânsito ≤ ETD + X`. Com folga, fica aberta recebendo inspeções e fecha sozinha X dias antes do embarque limite (Prazo de entrega − trânsito). Vale o Prazo de entrega mais cedo e o ETD mais tarde. A conta é pelo Prazo de entrega, a data prometida, e não pelo ETA (dono, 22/12/2026): depois do sinal o ETA é ETD + trânsito + 3 e nunca teria folga (docs/PRODUCTION.md).
3. **1 container com o valor dos itens acima de USD 50.000**: sai.
4. **1 container até esse valor**: o portal procura pedidos do mesmo grupo que ainda vão à Inspeção, com o ETD até 15 dias depois do ETD da solicitação, e pergunta aos Suppliers se adiantam a produção para o ETD da solicitação + 7 dias (seção 3). Só pergunta se o volume deles **enche outro container**. Sem ninguém a perguntar, sai com 1.

O portal fecha sozinho só o que tem caixa, CBM, peso, local, portos, Supplier e Família (`closesAlone`). O pedido de teste (`portalOnly`) também.

A passada (`sweepFreightClosing`, uma por vez) corre de hora em hora (`/api/jobs/freight-bookings`, minuto 52) e logo depois de uma Inspeção aprovada ou da resposta do Supplier. O agente é o das Configurações ou, em branco, o único agente ativo. Sem um deles, a solicitação fica fechada em rascunho, com a pendência "Escolher o agente de carga".

Os números ficam em **Configurações → Pedido e produção**: trânsito (45), X (7), valor (50.000), janela (15), novo ETD (7), prazo da resposta (2) e o agente.

## 3. Adiantar a produção

- A pergunta (`freight_advances`) vai por aviso e pendência ao Supplier, na tela `/app/orders/<id>/advance`, com o novo ETD e o prazo de 2 dias.
- **Sim**: ele informa a **nova data de inspeção**, até o novo ETD. O ETD do pedido passa a ser o novo (se era depois), na hora, sem a Diretoria de compras (docs/PRODUCTION.md, "Mudança do ETD"; dono, 23/12/2026), e a inspeção fica marcada. O booking não espera o ETD + 7: espera a **inspeção** desse pedido. Aprovada, ela entra na solicitação, que fecha com o ETD do pedido como data da carga, mesmo com atraso no Prazo de entrega.
- O Sim só segura a solicitação se o volume encher outro container, e até a **data da inspeção que o Supplier assumiu + 1 dia** (dono, 22/12/2026): sem a inspeção aprovada até lá, sai com 1 container. Remarcar a inspeção depois do Sim não estende essa espera.
- **Não** ou sem resposta em 2 dias: sai com 1 container.
- A Wellmix vê as perguntas e as respostas na tela das solicitações.

## 4. A ficha "Booking Request"

Uma por solicitação, na tela e em PDF (em inglês, `/api/freight-bookings/<id>/sheet`), para a Wellmix, o agente e o Supplier da solicitação enviada. Leva o valor da invoice (seção 9), nunca o preço de compra. Gravada no envio (`freight_bookings.sheet` e `packing`): o que mudar depois no cadastro não muda o que o agente recebeu.

| Campo                          | De onde vem                                                                |
| ------------------------------ | -------------------------------------------------------------------------- |
| Purchase Order                 | os pedidos da solicitação                                                  |
| Booking Number / Loading Date  | a resposta do agente                                                       |
| Supplier Name, Loading Address | Supplier e local de envio da Inspeção                                      |
| Contact Person, E-mail / Phone | contato informado na Inspeção (salvo em `party_contacts` para as próximas) |
| Incoterm / Named Place         | o do pedido; no EXW, o local de envio; nos outros, o porto de origem       |
| Estimated Ready Date           | o ETD mais tarde entre os pedidos + 2 dias (Configurações)                 |
| Container Quantity / Type      | o plano; "40'HC - Standard"                                                |
| Commodity                      | a Família, em inglês, e os produtos                                        |
| Gross Weight, Total CBM        | os totais aprovados na Inspeção, também por container                      |
| Port of Loading / Discharge    | os da Inspeção                                                             |
| Inspection Status              | Approved com a Inspeção concluída                                          |
| Dangerous Goods                | Sim quando algum produto tem pilha ou bateria no cadastro; não se pergunta |
| Freight Reference              | a modalidade do frete: Sea ou Air (aéreo, só amostras)                     |
| Invoice Value                  | Preço/kg × peso líquido (seção 9); em branco enquanto faltar algum         |
| Special Instructions           | as observações da solicitação                                              |

O PDF não escreve chinês: o campo em chinês diz "full text in the portal".

## 5. As telas

- `/app/production/booking-requests` (Wellmix; "Solicitação de Container" no menu, passo `production/booking-selection`): **Montar**, a tabela das combinações e, no clique, o quadro de uma só, com **o que o portal vai fazer** (fecha, espera até quando, pergunta a quem, ou o que falta), a sugestão, as caixas de marcar com os containers e o peso na hora, e as oportunidades; **Solicitações**, a lista.
- **O agente** abre a mesma tela pelo Booking do menu (o endereço `/app/flow/production/booking` leva para ela): uma linha por solicitação, nas abas **A responder**, **Em conferência na Wellmix**, **Confirmadas** e **Todas** (`bookingAnswerState`). Pedido com o booking aberto fora de uma solicitação aparece embaixo, com o link.
- `/app/production/booking-requests/<id>`: no alto, a rota, a data estimada de prontidão, os containers, o peso e o CBM; depois a ficha com o PDF e o draft de BL, os pedidos, a carga (o packing list, com a ocupação de cada container) e, por último, a ação de quem está com a vez. À direita, o histórico (aberta, enviada, mudada, respondida, recusada, validada, cancelada) e a conversa. Cancelar devolve os pedidos à fila (não depois de respondido).
- **A resposta** vale para todos os pedidos: o **número**, a **data de carregamento** (em que o container chega ao local de carga), **armador**, **navio** e **viagem**, cada um no seu campo (por aéreo, companhia e voo), o **draft de BL** (por aéreo, o AWB), a **saída (ETD)** e a **chegada (ETA)**, todos obrigatórios na tela. As datas do navio são **só informação**: não mudam o ETD nem o ETA do pedido. A Wellmix valida ou recusa todos de uma vez. No pedido, o agente só acompanha: responde na solicitação.
- **Prazo**: 2 dias do envio (`freightBookingAnswerDays`), de novo depois de uma recusa da Wellmix (`restartAnswer`). Vencido, a pendência fica atrasada e sai um aviso, uma vez, ao agente e à Wellmix (`notifyLateAnswers`, no job de hora em hora).
- **"Não consigo reservar"** (`declineBooking`): só antes de responder, com o motivo. A solicitação volta a rascunho com os mesmos pedidos, sai do agente e vira pendência da Wellmix, que troca o agente ou a data estimada de prontidão e envia de novo, ou cancela. O portal não a reenvia sozinho.
- **Pendência da Wellmix** (`freight_booking`): só o que o portal não fecha sozinho (o grupo cheio a que falta algum dado ou que só fecha dividindo uma inspeção) e a solicitação sem agente ou devolvida por ele. Resumo pronto em `kpi_snapshots` (docs/RESUMOS.md). **Do agente** (`freight_answer`): responder cada solicitação, no lugar das pendências por pedido. **Do Supplier** (`freight_advance`): responder o adiantamento.

## 6. A trava no passo Booking e onde está

No pedido de compra (não o Master control nem os da carga do Sankhya), o passo `booking` só fica pronto com o pedido numa solicitação enviada (`primeBookingGate`, erro `freight_booking_required`). O pedido com o booking respondido antes segue como estava. Antes da solicitação enviada, o pedido conta na Solicitação de Container e não no Booking (dono, 23/12/2026); aberto no passo Booking, a tela da Wellmix leva à Solicitação de Container.

O draft de BL fica na solicitação (`blDocumentId`; erro `freight_booking_document_required`), também na amostra emergencial e quando a Wellmix responde pelo agente. No booking refeito, o documento já enviado vale até ser trocado. O passo Booking de um pedido fora de solicitação pede só o número (`input: "text"`). O packing list e a invoice das respostas de 24 a 28/12/2026 (`packingListDocumentId`, `invoiceDocumentId`) e o documento único "Freight Reference" das respostas de antes de 24/12/2026 seguem com o link.

- Tabelas `freight_bookings`, `freight_advances` e `party_contacts` (a coluna `freight_bookings.familyCode` ficou no banco, sem uso).
- Regras puras: `src/lib/freight-booking.ts`. Serviços: `src/lib/services/freight-booking.ts` (fila, ficha, envio, resposta) e `src/lib/services/freight-closing.ts` (fechamento e adiantamento). PDF: `src/lib/freight-sheet-pdf.ts`. Textos: `src/i18n/modules/freight-booking.ts`, `freight-closing.ts` e `freight-answer.ts`.
- Testes: `tests/unit/freight-booking-rules.test.ts`, `freight-booking.test.ts`, `freight-closing.test.ts` e `freight-split.test.ts`.

### Leituras confirmadas pelo dono (22/12/2026)

- O valor em USD é o dos itens da inspeção pelo câmbio do dia do portal; sem preço ou câmbio, conta zero.
- O pedido com o sinal a pagar aparece nas oportunidades, mas não recebe a pergunta de adiantamento (a produção não começou).
- Com mais de um agente de carga ativo e nenhum padrão nas Configurações, a solicitação espera a Wellmix escolher.
- A saída e a chegada do navio informadas pelo agente não mudam o ETD nem o ETA do pedido.
- A data estimada de prontidão só muda na solicitação devolvida pelo agente.
- O prazo de 2 dias do agente recomeça quando a Wellmix recusa o booking.

### Leitura a confirmar com o dono

- Todo pedido tem ETD, ETA e Prazo de entrega (dono, 22/12/2026; docs/PRODUCTION.md): não há mais regra para a falta deles.

## 7. Inspeção parcial (dono, 21/12/2026)

O que entra na Solicitação de Container é a quantidade **inspecionada**, que pode ser menor que a do pedido. Respostas do dono:

1. **Só no portal**: o Sankhya fica só com o pedido original, que não muda (nem a quantidade dos itens: mudar o item no portal iria ao Sankhya na sincronização).
2. **O que falta** (dono, 23/12/2026, no lugar da nova data): fica no pedido original, acompanhado na **Pré-produção**, e o Supplier abre dali a nova inspeção quando estiver pronto.
3. **A Wellmix autoriza** a parcial junto com a validação da inspeção.

Como funciona:

- Nos dados do pedido para o booking (passo Inspeção, docs/INSPECTION_SHEET.md, seção 11), as **caixas de cada produto** dizem quanto foi inspecionado (caixas × peças na caixa, até o que falta). Caixas que cobrem menos do que falta fazem a inspeção **parcial**: a tela mostra "as caixas cobrem X de Y pcs que faltam", e o aviso da parcial. A Wellmix autoriza com o Sim nas caixas de cada produto (dono, 23/12/2026); o Não devolve ao Supplier as caixas daquele produto (`src/lib/inspection-split.ts`, `src/lib/order-shipping.ts`).
- Com a **Inspeção concluída** (os produtos e os dados do pedido para o booking aprovados), a parte inspecionada vira a **Inspeção K do pedido**, com as quantidades dela, o relatório, os dados do booking com as caixas e o que o pedido já fez, e segue para o Booking. Nas variações de um produto, a parte se reparte pelo que falta de cada uma; as cores de cada item, como o Supplier informou (seção "Cores…" abaixo; `applyInspectionSplit`, chamado quando o item "Relatório de inspeção validado" fecha, `src/lib/services/inspection-split.ts`).
- **Como é gravada**: a inspeção é uma linha da tabela `orders` ligada ao pedido (`splitOfOrderId`, `inspectionPart`; os itens com `sourceItemId`), porque os passos do Booking ao recebimento (documentos, containers, embarque, recebimento) já leem por essa chave. Para o portal ela **não é um pedido** (`isInspection`, `src/lib/milestone-release.ts`): usa o número do pedido (o número só é único entre os pedidos: índice `number_order_unique`), não tem valor nem parcela, não conta nos totais e a busca pelo número abre o pedido.
- **De quem é cada passo** (`orderHasMilestone`): a inspeção tem só Produção, Booking, Carregamento, Embarque, Desembaraço, Transporte e Entrega (`INSPECTION_MILESTONES`); o pedido todo inspecionado em partes (`splitDoneAt`), só até as Amostras. O passo aberto no lugar errado leva ao certo (`MasterStepCard`).
- **Na tela do pedido**, o quadro "Inspeções deste pedido" mostra cada uma, as peças, onde está e o que falta inspecionar (`OrderInspectionsCard`).
- **Parcelas do Supplier**: são do pedido, pelo valor inteiro. Vencem junto com o pedido, pelo ETD dele (dono, 23/12/2026; docs/PRODUCTION.md, "Mudança do ETD"), e não pela data de cada inspeção.
- Cancelar o pedido cancela as inspeções dele.
- O **original volta para a Pré-produção com o que falta**: os itens da Inspeção e da Produção voltam a pendentes, os dados do booking voltam a rascunho (o relatório de cada produto segue aprovado, seção abaixo) e a data da inspeção que passou sai. Ele espera o Supplier clicar em **"Abrir nova inspeção com o que falta"** (`order_shipping.awaitingOpenAt` e `production_tracks.restAwaitingAt`, que andam juntos; `openNextInspection`, `InspectionRemainderCard`, na tela do pedido na Pré-produção). A pendência e o balão ficam na Pré-produção do Supplier; a ciência do início continua gravada. Aberta a inspeção, a Pré-produção conclui e o pedido volta para a Inspeção, com prazo novo (`preProductionDone`). Até lá ninguém preenche, e a Wellmix só vê o que falta. O produto já todo inspecionado segue aprovado. A próxima inspeção já mostra só o que falta (`takenBySplits`).
- Quando **nada mais falta**, a última parte também vira inspeção (`splitDoneAt`) e o pedido encerra quando todas forem recebidas (`allInspectionsClosed`). A inspeção única, com o pedido inteiro, não se separa: o próprio pedido segue.
- **Parcialmente concluído nas listas** (dono, 22/12/2026): o pedido inspecionado em partes aparece nas listas dos passos como "Parcialmente concluído", com as peças já inspecionadas, o total e quantas inspeções, enquanto algo faltar; sem nada mais a inspecionar, "Tudo inspecionado, em partes" (`splitProgressOf`, `SplitProgressNote`).
- A inspeção **nunca vai ao Sankhya**: sem documento próprio, fora da sincronização dos itens e do envio das entregas (`sendRoundOrderToSankhya`, `sendNote`, assinatura).

**Histórico.** De 21 a 23/12/2026 a parte inspecionada virava outro pedido do portal, com número próprio, e ficava presa na Arte e na Produção. Só um nasceu assim, o #10000039 (teste do dono), convertido na Inspeção 1 do #10000024 com o sim do dono, sem cópia.

### Cores e o que a inspeção do resto reaproveita (dono, 21/12/2026)

- **Cores**: na parcial, o item com mais de uma cor que não vai inteiro pede ao Supplier as peças de cada cor inspecionadas (cada uma até o que falta dela, a soma igual às peças do item nesta inspeção; `order_shipping.colorPieces`, `needsColors`, `colorsValid`). A parte leva essas cores; o item que vai com tudo o que falta leva o que falta de cada cor (`remainingColors`, pelo que as partes anteriores já levaram, `splitTakes`). As cores entram no Sim ou Não das caixas do produto.
- **Reaproveitar o aprovado** (dono, 23/12/2026): na inspeção seguinte o Supplier só informa as **caixas que vão sair**. O relatório de cada produto (fotos, vídeo, EAN e demais dados) segue aprovado, com o que foi enviado na primeira, sem reenvio nem nova conferência. O relatório que a regra anterior (21/12) tinha posto de volta em rascunho, com tudo aprovado, também vale como aprovado (`sheetStatusOf`; leitura que sai quando não houver mais pedido partido antes de 23/12/2026). Nos dados do pedido para o booking, o local, os portos, e o contato ficam como estavam; as caixas e as cores são de cada inspeção.

## 8. Dividir o plano: os containers cheios vão, o resto fica na fila (dono, 23/12/2026)

O caso que pediu a regra: o #10000024 tinha três inspeções com 407 m³, 6 containers, e só a primeira já passava de 4. Nenhuma combinação de inspeções inteiras fechava de 1 a 5 containers com 98%.

- **Onde**: `/app/production/booking-requests`, aba Montar. Quando os marcados dão ao menos 1 container cheio e não fecham inteiros numa solicitação, abre sozinho "Containers de cada solicitação". Se fecham e dão 2 ou mais, a Wellmix abre com "Dividir este plano".
- **O que a Wellmix escolhe**: quantas solicitações (de 1 a 10) e os containers de cada uma (de 1 a 5). Até 5 containers cheios, o portal propõe uma solicitação só com eles: a inspeção de 1,4 container vai com 1 e deixa 0,4 na fila. Acima disso, propõe a divisão que corta menos produtos.
- **Mudar à mão** (dono, 28/12/2026): em cada produto, "Passar" leva todas as caixas ou parte delas para outra solicitação ou para a fila (`moveCartons`); os 98% e o peso são conferidos de novo (`splitFromManual`), e "Refazer a divisão do portal" desfaz.
- **O que o portal faz** (`splitBooking`, `src/lib/freight-split.ts`, a mesma conta na tela e no servidor): junta o mesmo produto das inspeções marcadas, põe os produtos inteiros que cabem e só corta um para fechar o container. Cada solicitação segue as regras de sempre: 98% por container e o peso. O que não enche outro container **fica na fila**.
- **A inspeção dividida** (`divideInspection`, `src/lib/services/inspection-split.ts`): cada parte é uma inspeção do mesmo pedido, com as caixas, as peças, as cores, o relatório e os totais dela, e segue sozinha até o recebimento. O nome guarda o número da inspeção: 1A, 1B (`orders.inspectionLabel`, `inspectionTag`); a contagem de inspeções não muda (`countInspections`). O pedido inspecionado inteiro, sem inspeção à parte, ganha as partes dele aqui. O pedido não muda, e nada vai ao Sankhya. As variações e as cores vão em ordem, uma depois da outra.
- **Não se divide** a amostra nem a inspeção cujas caixas por produto não batem com os totais aprovados: vão inteiras.
- O resultado são **rascunhos**: a Wellmix confere e envia cada um. Enquanto divide, o fechamento automático fica parado (`withClosingPaused`). Cancelar um rascunho devolve as partes à fila; elas não se juntam de novo.
- **O fechamento automático não divide inspeção**: o grupo que só fecha dividindo vira pendência da Wellmix, e a tela diz isso no lugar de mandar esperar.
- Fica na Auditoria (`order.inspection_divided`).

## 9. O packing list e o valor da invoice (dono, 24/12/2026)

- **Uma linha por produto e variação**, sem somar as variações (`packingOf`, `src/lib/services/freight-packing.ts`; contas em `src/lib/freight-packing.ts`): foto, código (em destaque; o nome vem embaixo, cortado), variação, pedido, peças, caixas, peso líquido, peso bruto, CBM, Preço/kg e valor, com os totais. Os números são os aprovados na Inspeção ou na Amostra. As caixas de um produto com variações se repartem pelas peças de cada uma.
- **Exportar**: "Exportar o packing list (Excel)", no bloco Carga, em inglês e com as fotos (`/api/freight-bookings/<id>/packing-list`), para quem vê a solicitação.
- **Gravado no envio** (`freight_bookings.packing`): o que mudar depois no cadastro não muda o que o agente recebeu. Só o Preço/kg que faltava é lido do cadastro depois (`withCurrentPrices`).
- **Valor da invoice** = Preço/kg (USD) × peso líquido. Falta o de algum produto: o portal não mostra um total parcial, diz quais produtos faltam.
- **Preço/kg é do NCM** (`ncm_prices`; dono, 28/12/2026): o **despachante** informa uma vez e vale para todos os produtos do NCM (`src/lib/services/product-price-kg.ts`).
  - **Produto existente**, já num pedido de compra aberto, cujo NCM não tem o valor: pendência do despachante, na tabela "NCM sem Preço/kg" da Mesa do NCM.
  - **Produto novo do book**: assim que o NCM entra no item (digitado ou reconhecido pelo portal), sem valor gravado, o despachante recebe o aviso na hora, uma vez por NCM (`requestNcmPrices`), e a pendência fica até ele informar. Também dá para informar junto com o NCM, na própria Mesa.
  - O valor gravado no próprio produto (`products.pricePerKg`, ficha do produto) vale na frente do valor do NCM. É onde entra o do Sankhya; **o campo do Sankhya com o Preço/kg ainda não é conhecido**, então hoje nada vem de lá.
  - O produto pedido e ainda sem NCM aparece sozinho na tabela, e o valor fica nele. A Wellmix também pode informar.
- **Carga perigosa**: só pela pilha ou bateria do cadastro do produto (`productsWithBattery`). A pergunta saiu da Inspeção; a coluna `order_shipping.dangerousGoods` ficou no banco, sem uso.
