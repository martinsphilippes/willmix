# Solicitação de Booking (dono, 21/12/2026)

## A regra que vale hoje

- Solicitação de Booking (dono, 21/12/2026): depois da Amostra ou da Inspeção, o pedido de compra entra no Booking com a ação da Wellmix, que junta os pedidos inspecionados de um mesmo Supplier, porto de origem e família numa solicitação marítima de 1 a 5 containers inteiros com 98% ou mais cada (`bookingPlan`, sugestão `suggestBooking`, filtros e janela de data, oportunidades dos pedidos com a inspeção em até 7 dias ou o sinal a pagar) em `/app/production/booking-requests`, e envia ao agente de carga (`freight_bookings`, `src/lib/freight-booking.ts`, `src/lib/services/freight-booking.ts`); só então o passo `booking` fica pronto para o agente (`primeBookingGate`, erro `freight_booking_required`), que responde o booking de todos os pedidos de uma vez; a amostra emergencial vai direto, como solicitação aérea (`ensureAirBookings`). Nos testes, o booking direto passa por `releaseForBooking` (`tests/unit/setup.ts`). Necessariamente 98% (dono, 21/12/2026). Inspeção parcial (dono, 21/12/2026, seção de mesmo nome): o que entra na solicitação é a quantidade inspecionada; caixas que cobrem menos do que falta fazem a parcial, com a nova data de inspeção do Supplier e o Sim da Wellmix junto da validação (`partial`); concluída a Inspeção, a parte vira um pedido só do portal (`orders.splitOfOrderId`, `inspectionPart`, itens com `sourceItemId`; nunca vai ao Sankhya, que fica com o original intacto) que segue para o Booking, e o original volta para a inspeção do que falta (ou fica parado, `splitDoneAt`, quando nada falta; `src/lib/inspection-split.ts`, `src/lib/services/inspection-split.ts`). Cores e reaproveitamento (dono, 21/12/2026): na parcial, o Supplier informa as peças de cada cor (`order_shipping.colorPieces`) e, na inspeção do resto, o que foi aprovado fica aprovado (só o que muda volta à Wellmix). Pendência "Montar a Solicitação de Booking" por grupo que já fecha um container cheio (`freight_booking`).

<!-- fim da regra -->

Depois da Amostra ou da Inspeção o pedido vai para o Booking (o pedido de entrega também segue para a Produção). Antes de o agente de carga ver o pedido:

1. **Amostra emergencial**: vai direto para o agente de carga como uma Solicitação de Booking do tipo **Aéreo**, sozinha (`ensureAirBookings`, ao abrir a tela das solicitações). Com o agente já no pedido, nasce enviada e o agente é avisado; sem ele, nasce em rascunho e a Wellmix escolhe o agente e envia.
2. **Os outros pedidos de compra**: ficam no Booking com a ação da Wellmix, que junta as caixas dos pedidos já inspecionados (com a cubagem e a data de entrega) numa Solicitação de Booking **marítima**.

## Regras da solicitação marítima

- Um Supplier, um porto de origem (`importTerms.portCode` do pedido ou do pai) e uma família (a do grupo do pedido ou do 1º produto) por solicitação (`groupKeyOf`): nunca mistura.
- De 1 a 5 containers inteiros, cada um com pelo menos 98% (o mesmo mínimo e o mesmo arredondamento da Composição de containers, `MIN_CONTAINER_SHARE`, `roundShare`). O container é o de referência das Configurações (40HC).
- **Necessariamente 98%** (dono, 21/12/2026): o pedido que sozinho não chega a 98% espera outros do mesmo grupo; não há "enviar assim mesmo".
- Com os dados do pedido para o booking da Inspeção (docs/INSPECTION_SHEET.md, seção 11), o pedido entra pelos totais conferidos ali (caixas informadas e CBM pela caixa master medida; uma linha com a caixa média); sem eles, pelas caixas e o CBM do cadastro do produto (ou da variação).
- As caixas master enchem os containers em ordem, as maiores primeiro (`bookingPlan`, pela `containerComposition`). Pedido com produto sem caixa master ou CBM fica de fora da conta, com o aviso.
- O pedido inteiro entra numa solicitação (o booking é do pedido, um por pedido) e um pedido fica numa solicitação viva (rascunho ou enviada) por vez.

## A tela

`/app/production/booking-requests` (atalho no alto do passo Produção → Booking, com quantos pedidos esperam):

- **Montar** (Wellmix): filtros de Supplier, porto, família, janela de data (pronto de… até…, pela data de entrega ou, sem ela, o dia da inspeção) e nº do pedido; um quadro por grupo com os pedidos, CBM, quantos containers cheios dá e a **sugestão do portal** (`suggestBooking`: o maior número de containers cheios, até 5, com os pedidos mais antigos primeiro), "Marcar a sugestão", a caixa de marcar por pedido e os containers dos marcados na hora (quantos, a ocupação de cada um, quanto falta para os 98%). "Gravar o rascunho" só sai com o plano válido; o servidor confere de novo.
- **Oportunidades** em cada grupo: os pedidos do mesmo grupo em pré-produção com a inspeção prevista em até 7 dias (`inspectionScheduledAt` ou início da produção + 7) e os com o sinal a pagar (a inspeção vem uns 8 dias depois), com o volume somado e os containers que daria; quando esperar fecha mais containers, o aviso diz quantos.
- **Solicitações**: rascunhos, enviadas e canceladas. O agente de carga vê só as enviadas a ele.

`/app/production/booking-requests/<id>`: resumo, ocupação de cada container, produtos com as caixas e os pedidos com o booking de cada um. A Wellmix escolhe o agente e **envia** (o agente entra no pedido, `orders.logisticsId`, e é avisado; sem agente escolhido, a solicitação vai enviada e a própria Wellmix responde o booking nela, como no passo Booking sem agente no pedido) ou **cancela** (os pedidos voltam à fila; não depois do booking respondido). O agente responde o **número do booking** uma vez, e ele vai para o passo Booking de cada pedido (`submitStep` de sempre). A Wellmix valida ou recusa o de todos de uma vez (`validateStep`).

## A trava no passo Booking

No pedido de compra (não o Master control nem os da carga do Sankhya), o passo `booking` só fica pronto com o pedido numa solicitação enviada (a amostra emergencial, sempre): `primeBookingGate`/`bookingHeld` em `src/lib/services/import-flow.ts`; o envio direto recusa com `freight_booking_required`. O pedido que já tinha o booking respondido antes segue como estava.

## Onde está

- Tabela `freight_bookings` (`FreightBooking` em `src/lib/db/schema.ts`).
- Regras puras: `src/lib/freight-booking.ts` (testes em `tests/unit/freight-booking-rules.test.ts`).
- Serviço: `src/lib/services/freight-booking.ts` (testes em `tests/unit/freight-booking.test.ts`); ações em `src/app/app/actions/freight-booking.ts`; montagem na tela em `src/components/freight-booking-builder.tsx`.
- Textos: `src/i18n/modules/freight-booking.ts`.

## Leituras a confirmar com o dono

- "Linha de produto" lida como a **família** (o 1º nível do grupo do Sankhya, a mesma da consulta conjunta), não o grupo.
- Quem tem a ação: a Wellmix com a tela Produção. **Pendência** (dono, 21/12/2026): "Montar a Solicitação de Booking", uma por grupo da fila (Supplier, porto e família) que já fecha ao menos um container cheio (a sugestão do portal), com o atalho para a tela de montar filtrada pelo grupo; some quando a solicitação é gravada (`freight_booking`, `freightBookingTasks` em `src/lib/services/tasks.ts`, no passo Produção → Booking). As Pendências leem o resumo pronto (`kpi_snapshots` `freight-booking-tasks`, `readFreightBookingTasks`), refeito com as levas de gravação dos resumos (também `freight_bookings` e `order_shipping`) e na reconstrução de toda noite (docs/RESUMOS.md). O atalho do passo segue com a contagem.
- O agente responde só o número do booking (o passo é de texto); o arquivo do booking fica para depois, se o dono quiser.

## Inspeção parcial (dono, 21/12/2026)

O que entra na Solicitação de Booking é a quantidade **inspecionada**, que pode ser menor que a do pedido. Respostas do dono:

1. **Só no portal**: o Sankhya fica só com o pedido original, que não muda (nem a quantidade dos itens: mudar o item no portal iria ao Sankhya na sincronização).
2. **A nova data**: o Supplier informa a nova data de inspeção do que falta.
3. **A Wellmix autoriza** a parcial junto com a validação da inspeção.

Como funciona:

- Nos dados do pedido para o booking (passo Inspeção, docs/INSPECTION_SHEET.md, seção 11), as **caixas de cada produto** dizem quanto foi inspecionado (caixas × peças na caixa, até o que falta). Caixas que cobrem menos do que falta fazem a inspeção **parcial**: a tela mostra "as caixas cobrem X de Y pcs que faltam", o aviso da parcial, e o envio exige a **nova data de inspeção** (`order_shipping.nextInspectionAt`). A Wellmix dá Sim ou Não ao dado "Inspeção parcial" (`partial`, junto dos outros); o Não devolve ao Supplier as caixas e a data (`src/lib/inspection-split.ts`, `src/lib/order-shipping.ts`).
- Com a **Inspeção concluída** (os produtos e os dados do pedido para o booking aprovados), a parte inspecionada vira um **pedido do portal** (`orders.splitOfOrderId`, `inspectionPart`; os itens com `sourceItemId`), "Entrega N · inspeção K", com tudo o que o original já fez (itens concluídos, passos, relatório de inspeção, dados do booking com as caixas, produção), e segue para o Booking como qualquer pedido. Nas variações de um produto, a parte se reparte pelo que falta de cada uma; as cores de cada item, como o Supplier informou (seção "Cores…" abaixo; `applyInspectionSplit`, chamado quando o item "Relatório de inspeção validado" fecha, `src/lib/services/inspection-split.ts`).
- O **original volta para a inspeção do que falta**: os itens da Inspeção e da Produção voltam a pendentes, o relatório e os dados do booking voltam a rascunho (com o que já foi aprovado reaproveitado, seção abaixo) e o prazo da inspeção vira a data do Supplier. A próxima inspeção já mostra só o que falta (`takenBySplits`).
- Quando **nada mais falta**, a última parte também vira pedido e o original fica **parado** (`held`, `splitDoneAt`): as partes seguem.
- **Parcialmente concluído nas listas** (dono, 22/12/2026): o pedido desmembrado em mais de uma inspeção aparece nas listas dos passos como "Parcialmente concluído", com as peças já inspecionadas, o total e quantas inspeções, enquanto algo faltar; sem nada mais a inspecionar, "Concluído em partes", no lugar de "Em espera" (`splitProgressOf`, `SplitProgressNote`).
- O pedido da parte **nunca vai ao Sankhya**: sem documento próprio, fora da sincronização dos itens e do envio das entregas (`sendRoundOrderToSankhya`, `sendNote`, assinatura).

### Cores e o que a inspeção do resto reaproveita (dono, 21/12/2026)

- **Cores**: na parcial, o item com mais de uma cor que não vai inteiro pede ao Supplier as peças de cada cor inspecionadas (cada uma até o que falta dela, a soma igual às peças do item nesta inspeção; `order_shipping.colorPieces`, `needsColors`, `colorsValid`). A parte leva essas cores; o item que vai com tudo o que falta leva o que falta de cada cor (`remainingColors`, pelo que as partes anteriores já levaram, `splitTakes`). As cores entram no Sim ou Não da parcial.
- **Reaproveitar o aprovado**: na inspeção do resto, o relatório de cada produto volta a rascunho, mas o que a Wellmix aprovou fica aprovado. Mudar um dado ou uma foto devolve só aquilo para a conferência (`reopenChanged`), e o produto em que nada mudou volta aprovado no reenvio, sem a Wellmix (`submitInspectionSheet`). Nos dados do pedido para o booking, o local e os portos aprovados ficam (mudar devolve à conferência); as caixas, a parcial e as cores são de cada inspeção.
