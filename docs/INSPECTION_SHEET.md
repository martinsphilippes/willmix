# Relatório de inspeção por produto (planilha FOR-CI-0001_02)

## A regra que vale hoje

A inspeção é de cada Entrega, nunca do Master control, e uma Entrega pode ter várias, cada uma com as quantidades dela (N×1; docs/FREIGHT_BOOKING.md, seção 7; dono, 23/12/2026). As amostras normais não fazem a delas: a primeira inspeção aprovada de uma Entrega do mesmo Master control a encerra (docs/SAMPLE_FLOW.md). Uma linha por produto do pedido. O Supplier manda as fotos 1 a 6, o vídeo e os 8 dados; o portal traz a foto do book e a foto comercial da agência. Só o Supplier do pedido preenche; a Wellmix ou o GP diz Sim ou Não a cada evidência, e um Não devolve o produto na hora ao Supplier, que troca só o recusado (seção 10). O dado que confere com o portal já chega com Sim, e o EAN e o DUN válidos também, mesmo sem nada no portal. Com os Dados do pedido para o booking aprovados (seção 11), a Inspeção conclui. O vídeo da produção, a declaração de conformidade e a validação por linha das seções 1 a 9 saíram.

Em caso de conflito, vale a decisão mais nova; entre os itens abaixo, a de cima.

- **Sugestões do dono de 28/12/2026**:
  - **EAN e DUN validados pelo portal** (`codeValid`, `autoApprovedEvidence`): sem código no cadastro, o Sim é automático quando o dígito verificador confere e, no DUN, quando os 12 dígitos do meio são os do EAN do produto (ou a leitura da foto confirmou o número). Fica para a Wellmix só o código diferente do cadastro, o que a foto mostra outro número, o DUN de outro EAN, o que já é de outro produto (`review.conflict`, com o código dele na tela) e o que já levou um Não. O enviado antes desta regra já aparece com o Sim.
  - **Histórico com as rodadas e as fotos** (`src/lib/step-events.ts`; docs/ARQUITETURA.md, "Histórico e conversa à direita"): cada foto ou vídeo que entra ou sai (a apagada continua à vista no histórico), cada envio e cada validação, com a rodada, quantos Sim, quantos Não e o motivo de cada recusa; no alto, o total de rodadas, aprovações e recusas. Começa a contar dos registros a partir desta data.
  - **Completude** por produto, coluna logo depois da Situação (`sheetCompletion`): cada foto, o vídeo e cada dado contam o envio e o Sim. A lista do passo soma os produtos do pedido e os dados do booking (`inspectionPartsOf`), em vez de só 0, 50 ou 100%.
  - **Validação (Sim ou Não)** na tabela dos dados do booking: logo depois do produto e em amarelo enquanto não há decisão (`YesNoReview`); o mesmo amarelo nas fotos e nos dados do produto.
- **A segunda inspeção em diante** (dono, 23/12/2026): o Supplier só informa as caixas que vão sair; o relatório aprovado na primeira continua valendo (docs/FREIGHT_BOOKING.md, seção 7). A tabela dos dados do booking mostra **todos os produtos do pedido**, também o que já saiu inteiro (sem campo, sem validação), nesta ordem: Caixas no pedido, Peças no pedido, Caixas restantes, Peças restantes, Caixas nesta inspeção, Saldo (caixas), Saldo (peças). "Caixas no pedido" abre a lista de cada inspeção já feita, com as caixas e as peças que saíram (`splitTakes().parts`, `cartonLines[].history`).
- **EAN e DUN de qualquer variação** (dono, 23/12/2026): a linha junta as variações do produto, e o código lido vale quando é o de qualquer uma delas (`SheetRow.codes`, `systemFor`), não só o da que dá nome à linha.
- **O que a Wellmix valida nos dados do booking** (dono, 23/12/2026; pedido de compra): só as **caixas de cada produto**, com Sim ou Não na linha da tabela (`line.<item>`); o motivo aparece só com o Não. Totais e "O que falta inspecionar" não se validam (são conta do portal). O **porto de destino** a Wellmix muda na validação, e vale o que ela puser (`destinationPortOf`). **Local de envio**, **porto de origem** e **contato** são do Supplier: a Wellmix só vê. O pedido de amostras segue com o Sim ou Não em cada dado.
- **Inspeção do #10000023 copiada para o #10000024** (dono, 23/12/2026): a inspeção tinha sido feita no Master control; os 3 relatórios e as 18 variações aprovadas foram copiados para a Entrega 1 (Auditoria `inspection_sheet.copy`), e os do Master control ficaram. O EAN e o DUN são os da variação inspecionada, que não é a que dá nome à linha na entrega. Os dados do booking não foram copiados: a quantidade é outra.
- **O código do item não se valida** (dono, 23/12/2026): ele só diz qual produto está sendo inspecionado (`SheetRow.code`, "Código - Nome"); não se informa nem recebe Sim ou Não, e um Não gravado antes não segura mais o produto.
- **Só vídeo no lugar do vídeo** (dono, 23/12/2026): o vídeo do produto recusa foto e documento, na tela e no servidor (`videoOnly`).
- **Quem preenche e o que volta** (dono, 23/12/2026): um Não devolve o produto ao Supplier na hora, mesmo com o resto sem decisão; o dado que confere com o portal recebe Sim sozinho no envio (`autoApprovedEvidence`); a Wellmix não preenche dados, fotos, caixas nem quantidades (`isOrderSupplier`); o que falta inspecionar volta para a Pré-produção, sem data, até o Supplier abrir a nova inspeção (docs/FREIGHT_BOOKING.md, seção 7); os dados do booking mostram "Caixas no pedido", "Saldo (caixas)" e "Saldo (peças)".
- **Dados do pedido para o booking** (dono, 21/12/2026): no passo Inspeção do pedido de compra, o Supplier informa o contato (dono, 22/12/2026), o local de envio do container (sugere o endereço da Factory do book; lista dos endereços da Factory e dele, o novo entra sem repetir e sem mudar o cadastro, `party_addresses`), o porto de origem (portos do país, prioritário = preferencial do Sankhya), as caixas de cada produto (o portal calcula pesos e CBM) e o porto de destino vem do pedido (sem ele, a Wellmix põe na validação); no passo Amostra do pedido de amostras, a data da retirada e as caixas montadas por modal com os produtos já aprovados (foto, vídeo, medidas, cubagem e etiqueta; docs/SAMPLE_FLOW.md, "Passo Amostra em três blocos"); a Wellmix ou o GP valida (`order_shipping`, `src/lib/services/order-shipping.ts`); a Inspeção e a retirada das amostras só concluem com eles aprovados; no Booking, o resumo para o agente de carga e a data do agendamento e os containers (`import_steps.bookingDate`/`containerCount`, exigidos na amostra e na Entrega).
- **Inspeção pelo mapa do dono** (20/12/2026; vale por cima do resto do documento): uma linha por produto (variações juntas, `inspectionGroups`), fotos do sistema (a 1ª foto do item no book), fotos 1 a 6, a foto comercial da agência (7, o portal traz), o vídeo (substitui o vídeo da produção e a declaração de conformidade) e os 8 dados que o Supplier lê, com a regra dos 5% na hora (código: igual; "Enviar assim mesmo" com alerta à Wellmix) e a IA lendo peso, EAN e DUN nas fotos; a Wellmix ou o GP diz Sim ou Não a cada evidência (`inspection_sheets.review`), o Não com motivo põe o produto em Restrição e o Supplier troca só o recusado pelo link `?item=<produto>#ev-<chave>`; reprovar o produto (qualidade) continua à parte; linhas antigas não aprovadas recomeçam (`model`).
- Relatório de inspeção por produto (dono, 29/11/2026): a planilha FOR-CI-0001_02 como tabela no nível dos produtos do pedido (`/app/orders/<id>/inspection-sheet`, cartão "Relatório de inspeção" no pedido), para a Wellmix e o fornecedor do pedido; as cinco colunas de foto divididas em grupos (frente, verso e laterais; fora da embalagem e sortimento; balança sem e com a embalagem; caixa master na balança e marcações; arquivo sem fundo PNG/PSD), o fornecedor informa só o que o portal não tem (o relatório não muda o cadastro), a Wellmix valida ou devolve linha a linha, e os pedidos de compra novos ganham os itens automáticos `inspection_sheet_sent` e `inspection_sheet_approved` no passo Inspeção (a declaração de conformidade espera o envio; o passo, a validação); `src/lib/inspection-sheet.ts`, `src/lib/services/inspection-sheet.ts`, tabela `inspection_sheets`. Respostas do dono (29/11/2026, seção 5; valem por cima): validar a linha copia para o cadastro do produto o que o fornecedor informou e o cadastro não tinha (`productPatchOf`; campos novos `products.pack*Cm`, `dun14Master`/`dun14Inner`, `master*WeightKg`; a cópia vai também ao Sankhya, seção 5.5: EAN, pesos e medidas da peça pela sincronização do produto e as peças por caixa pela TGFVOA, `syncProductCartons`; o resto ainda não tem campo de destino), as fotos antigas do passo continuam, validar a linha é aprovar o SKU (uma decisão só, depois da declaração de conformidade; o cartão Produção leva ao relatório, `use_inspection_sheet`; devolver não conta tentativa e reprovar segue no cartão) e a coluna "medido" (`inspection_sheets.measured`: o fornecedor contesta o dado do portal, a Wellmix vê em vermelho e decide na validação se o medido vai para o cadastro). O relatório é o passo Inspeção (dono, 30/11/2026, seção 6; vale por cima): em todo pedido, o passo é relatório por produto → (pedido de compra) vídeo e declaração → Wellmix valida, devolve ou reprova o produto na mesma tabela (`rejectInspectionProduct`; o fornecedor diz o que corrigiu ao reenviar); saíram as fotos, o peso e as medidas por pedido, o item da aprovação dos SKUs, a tabela de SKUs do cartão Produção e as pendências de SKU (`RETIRED_INSPECTION_KEYS`, nada apagado); pedido antigo com a Inspeção por fazer é adotado (`adoptInspectionSheet`: ganha os itens do relatório e os antigos pendentes viram não obrigatórios e somem, `isRetiredInspectionItem`); a tabela (`InspectionSheetCard`) fica dentro de `/app/flow/production/inspection/<pedido>`, igual para a Wellmix e o fornecedor, e o "Marco atual" dessa tela vem dos marcos. Exigência (6.5, 30/11/2026): o relatório é exigido do pedido em andamento, a menos que o Sankhya o ponha num marco que já superou a inspeção ("Inspecionado" ou do Booking em diante, `doneMilestones`); aí a carga conclui os itens e a tabela fica só para consulta (`doneOutside`). Abrir o produto e o celular (dono, 19/12/2026, seção 9): o ícone padrão no fim da linha (preso à direita) e o nome abrem a tela só daquele produto (`?item=<item>` no passo e na tela cheia; `InspectionProductCard`, `src/components/inspection-product-card.tsx`), com os grupos de foto e os dados um embaixo do outro no celular ("Tirar foto" abre a câmera, a foto grava na hora), "Salvar e enviar este produto" (só ele, `submitInspectionSheet(..., only)`), anterior e próximo que gravam, e, no celular em pé, a lista dos produtos no lugar da tabela (`phoneList`).

<!-- fim da regra -->

Pedido do dono em 29/11/2026: na etapa de Inspeção, o fornecedor (supplier)
envia **cada foto da planilha** "Inspection Report" (FOR-CI-0001_02),
**informa o que o portal ainda não tem** de cada produto do pedido, e a
Wellmix e o fornecedor veem **a tabela da planilha no nível dos produtos do
pedido**, para a Wellmix **validar e dar o passo como concluído**.

Tela: pedido → cartão **Relatório de inspeção** →
`/app/orders/<id>/inspection-sheet`. Abrem a Wellmix e o fornecedor do
pedido; o cliente e os outros parceiros nunca.

## 1. A tabela

Uma linha por produto do pedido (`order_items`), com as 29 colunas da
planilha na ordem dela. A coluna do produto fica fixa à esquerda, com a
situação da linha.

### Colunas de foto (D a H), divididas em grupos

| Coluna da planilha                                       | Grupos de foto (chave)                                                        |
| -------------------------------------------------------- | ----------------------------------------------------------------------------- |
| D. Item dentro da embalagem (Front – Back – Sides)       | Frente (`packed_front`), Verso (`packed_back`), Laterais (`packed_sides`)     |
| E. Item fora da embalagem; no sortimento, fotos exigidas | Item fora da embalagem (`unpacked`), Sortimento: cada variação (`assortment`) |
| F. Item na balança                                       | Sem a embalagem (`scale_unpacked`), Com a embalagem (`scale_packed`)          |
| G. Caixa master na balança, com as marcações             | Caixa master na balança (`master_scale`), Marcações da caixa (`master_marks`) |
| H. Item sem fundo (transparente), PSD ou PNG             | Arquivo sem fundo (`cutout`)                                                  |

- Cada grupo aceita até 8 fotos e precisa de pelo menos uma para a linha ser
  enviada. O grupo **Sortimento** só é obrigatório quando o item do pedido
  tem mais de uma cor ou a variação informa o sortimento.
- A coluna F da planilha diz "sem a embalagem", mas o exemplo preenchido traz
  as duas fotos (com e sem a embalagem na balança); por isso os dois grupos.
- As fotos são reduzidas no aparelho (como as outras fotos do portal). O
  arquivo sem fundo sobe como veio (PNG ou PSD), para não perder a
  transparência.
- Os arquivos ficam no pedido (`documents`, visibilidade "supplier"): tirar a
  foto do grupo não apaga o arquivo.

### Colunas de dado (A a C e I a AC)

| Coluna                                                | De onde vem                                                              |
| ----------------------------------------------------- | ------------------------------------------------------------------------ |
| Track Number                                          | `orders.sankhyaTrackId` (só o portal)                                    |
| Wellmix Code                                          | SKU do produto (só o portal)                                             |
| Factory Code                                          | variação do pedido ou `products.supplierSku`; sem ele, o fornecedor      |
| Produto: comprimento, largura, altura (sem embalagem) | variação ou cadastro; sem eles, o fornecedor                             |
| Embalagem: comprimento, largura, altura               | o fornecedor (o portal não tem a embalagem da peça)                      |
| EAN-13                                                | `products.ean`; sem ele, o fornecedor (13 dígitos)                       |
| DUN-14 master e inner                                 | o Sankhya (só consulta; seção 8)                                         |
| Currency (USD/RMB) e Price                            | preço do item do pedido; sem ele, o fornecedor                           |
| Peças na caixa master e na inner                      | variação ou cadastro; sem elas, o fornecedor (inner é opcional)          |
| Order of the Carton                                   | conta: peças do pedido ÷ peças na master, para cima                      |
| Order Pieces                                          | quantidade do item do pedido (só o portal)                               |
| CBM (por caixa)                                       | variação ou cadastro (ou as medidas da caixa master); senão o fornecedor |
| CBM Total                                             | conta: CBM por caixa × caixas do pedido                                  |
| G.W e N.W da peça                                     | variação ou cadastro; sem eles, o fornecedor                             |
| G.W e N.W da caixa master                             | o fornecedor                                                             |

Regras:

- **O que o portal já tem aparece pronto e não é digitado**; o fornecedor só
  vê campo aberto no que falta (em amarelo enquanto vazio). Zero no cadastro
  conta como dado que falta.
- O relatório **guarda só o que o fornecedor informou**
  (`inspection_sheets.values`); o cadastro do produto só muda quando a
  Wellmix valida a linha (seção 5.1).
- Peso bruto precisa ser maior que o líquido (peça e caixa master).
- Moeda e preço só aparecem para quem vê o preço de compra do pedido
  (`canSeeOrderPurchasePrice`): o fornecedor do pedido e a Wellmix com a
  permissão.

## 2. O fluxo

1. **Fornecedor** envia as fotos (cada uma grava na hora) e digita os dados;
   "Salvar" guarda o rascunho e "Salvar e enviar para validação" envia **as
   linhas completas** (as incompletas ficam em rascunho). A Wellmix pode
   preencher no lugar dele.
2. Linha enviada não muda mais.
3. **Wellmix** valida cada linha ("Validar", ou "Validar todas as enviadas")
   ou **devolve** com o que corrigir; o fornecedor é avisado, a linha volta a
   aceitar fotos e dados e ele reenvia.
4. Com **todas as linhas validadas**, o relatório está concluído.

Situações da linha: A preencher (`draft`), Enviado (`submitted`), Validado
(`approved`) e Devolvido (`rejected`).

## 3. No passo Inspeção do pedido de compra

Os pedidos de compra **novos** ganham dois itens no passo Inspeção, que o
sistema confere sozinho (ninguém marca à mão; o atalho leva à tela):

| Item (chave)                                                              | De quem    | Conclui quando                             |
| ------------------------------------------------------------------------- | ---------- | ------------------------------------------ |
| Relatório de inspeção enviado (`inspection_sheet_sent`)                   | Fornecedor | todas as linhas enviadas (ou já validadas) |
| Relatório de inspeção validado pela Wellmix (`inspection_sheet_approved`) | Wellmix    | todas as linhas validadas                  |

- A **declaração de conformidade** do fornecedor espera também o relatório
  enviado; a validação espera o envio.
- O passo Inspeção (e o embarque) só conclui com o relatório validado, além
  dos SKUs aprovados de docs/PRODUCTION.md.
- Linha devolvida: "enviado" volta a pendente até o reenvio.
- Prazos: o envio usa o prazo das fotos e do vídeo
  (`purchaseInspectionMediaSlaDays`) e a validação o da aprovação dos SKUs
  (`purchaseInspectionReviewSlaDays`).
- **Pedidos abertos antes desta entrega** não ganham os itens (como nas
  outras mudanças do passo): a tela do relatório abre e funciona neles, mas
  não segura o passo.

Pendências: "Preencher o relatório de inspeção" e "Corrigir o relatório de
inspeção" (fornecedor) e "Validar o relatório de inspeção" (Wellmix), no
passo Produção → Inspeção. Avisos: envio → Wellmix; devolução → fornecedor.

## 4. Onde está no código

- Regra sem banco: `src/lib/inspection-sheet.ts` (colunas, grupos de foto,
  `sheetRow`, `parseSheetValue`, `sheetProgress`).
- Serviço: `src/lib/services/inspection-sheet.ts`; ações:
  `src/app/app/actions/inspection-sheet.ts`; tela:
  `src/app/app/orders/[id]/inspection-sheet/page.tsx`.
- Tabela `inspection_sheets` (uma linha por item do pedido: `photos` por
  grupo, `values`, situação, quem enviou e quem validou).
- Itens do passo: `INSPECTION_SHEET_SENT_KEY` e
  `INSPECTION_SHEET_APPROVED_KEY` (`src/lib/purchase-lanes.ts`), conferidos
  em `src/lib/services/purchase-gates.ts`.
- Textos: `src/i18n/modules/inspection-sheet.ts` (pt, en, zh).

## 5. Respostas do dono (29/11/2026)

As quatro decisões que ficaram em aberto na primeira entrega. Onde o texto
das seções de cima diz outra coisa, vale o que está aqui.

### 5.1 Validar copia para o cadastro do produto

Quando a Wellmix valida a linha, o cadastro do produto recebe **o que o
fornecedor informou e o cadastro não tinha** (`productPatchOf`,
`copyToProduct`). Nunca passa por cima de um dado que o cadastro já tem, e
nunca copia moeda, preço, track ou quantidade do pedido.

| Coluna do relatório                     | Campo do cadastro (`products`)                        |
| --------------------------------------- | ----------------------------------------------------- |
| Factory Code                            | `supplierSku`                                         |
| Produto: comprimento, largura, altura   | `lengthCm`, `widthCm`, `heightCm`                     |
| Embalagem: comprimento, largura, altura | `packLengthCm`, `packWidthCm`, `packHeightCm` (novos) |
| EAN-13                                  | `ean`                                                 |
| DUN-14 master e inner                   | `dun14Master`, `dun14Inner` (novos)                   |
| Peças na master e na inner              | `masterBoxQty`, `innerBoxQty`                         |
| CBM (por caixa)                         | `cbm`                                                 |
| G.W e N.W da peça                       | `grossWeightKg`, `netWeightKg`                        |
| G.W e N.W da caixa master               | `masterGrossWeightKg`, `masterNetWeightKg` (novos)    |

- Os campos novos do cadastro passam a alimentar o relatório dos próximos
  pedidos do mesmo produto (o fornecedor não digita de novo).
- A mudança vai para a auditoria (`inspection_sheet.product_update`, com o
  antes e o depois) e os itens automáticos do produto são conferidos de novo.
- Vai também ao Sankhya (seção 5.5).
- Quando o dado do pedido vem da variação do item, o relatório continua
  mostrando a variação (ela vale antes do cadastro).

### 5.2 As fotos antigas do passo

Em 29/11 a resposta foi mantê-las. Em 30/11, vendo a tela, o dono mandou
tirar o que o relatório substitui: saíram (seção 6.2).

### 5.3 Validar a linha e aprovar o SKU: uma decisão só

Nos pedidos com o relatório no passo, **validar a linha é aprovar o SKU**
(a rodada de `sku_inspections` nasce junto, `inspectSku` com `viaSheet`):

- o cartão Produção troca o "Aprovar" pelo atalho "Aprovar pelo relatório de
  inspeção"; aprovar por lá é recusado (`use_inspection_sheet`);
- valem as regras da aprovação do SKU (docs/PRODUCTION.md): só depois da
  **declaração de conformidade** (a tela mostra "falta a declaração" no lugar
  do "Validar"), nunca com as tentativas esgotadas, e o reprovado só depois
  de o fornecedor dizer o que corrigiu;
- **Devolver** a linha é só correção do relatório (foto ruim, dado errado):
  não conta tentativa nem mexe no ETD;
- **Reprovar** o produto (qualidade) continua no cartão Produção, com as
  tentativas, o ETD (que não muda mais desde 23/12/2026) e o cancelamento.

Pedidos sem os itens do relatório continuam aprovando o SKU pelo cartão.

### 5.4 "Medido": o fornecedor contesta o dado do portal

Nas colunas do cadastro (a tabela de 5.1) em que o portal já tem o dado, a
célula mostra o dado e, abaixo, o campo **medido**: o fornecedor informa o
que mediu **quando é diferente** (igual ao portal não é gravado;
`inspection_sheets.measured`). Moeda, preço, track, código Wellmix e peças
do pedido não se contestam.

- A Wellmix vê "Medido: …" em vermelho na célula.
- Ao validar uma linha com diferença, a caixa **"Atualizar o cadastro com o
  medido pelo fornecedor"** (desmarcada) decide se o medido vai para o
  cadastro, por cima do dado atual. Sem marcar, o cadastro fica como está e
  a diferença fica registrada no relatório.
- "Validar todas as enviadas" nunca leva o medido ao cadastro.
- As contas (caixas do pedido, CBM total) seguem pelo dado do portal.

### 5.5 A cópia vai também ao Sankhya (dono, 29/11/2026)

Logo depois de copiar para o cadastro, a validação manda a mudança ao
Sankhya, **só com a execução no Sankhya ligada** (Configurações → Processos)
e sem nunca derrubar a validação: o resultado de cada envio fica no registro
da sincronização (`process_events`, `sync:product:update`).

| O que mudou no cadastro              | Como vai                                                                            |
| ------------------------------------ | ----------------------------------------------------------------------------------- |
| EAN-13                               | produto (`REFERENCIA`), pela sincronização de sempre (`syncSoon`, docs/SANKHYA.md)  |
| G.W e N.W da peça                    | produto (`PESOBRUTO`, `PESOLIQ`)                                                    |
| Comprimento, largura, altura da peça | produto (`ESPESSURA`, `LARGURA`, `ALTURA`, em metros)                               |
| Peças na caixa master e na inner     | volumes alternativos (TGFVOA, `QUANTIDADE` da `CX` e da `IN`; `syncProductCartons`) |

- A sincronização do produto é a mesma das outras telas: manda os campos do
  produto que ela sempre manda, não só os que mudaram.
- Caixa que o produto ainda não tem no Sankhya precisa das três medidas
  (regra do técnico, 28/11/2026): a master nasce com as medidas da caixa do
  cadastro; sem elas (e a inner, que o cadastro não tem medidas), não vai, e
  o registro diz por quê.
- Produto sem código no Sankhya segue a regra da sincronização (o novo é
  incluído; o antigo sem vínculo não é enviado).

**Não vão ao Sankhya**, porque o portal não tem o campo de destino no
dicionário devolvido pelo técnico: código da fábrica, medidas da embalagem
da peça, DUN-14 (master e inner), CBM por caixa e os pesos da caixa master.
Ficam no cadastro do portal. Pergunta ao técnico do Sankhya: em que campo
de `TGFPRO` ou `TGFVOA` cada um deles deve ser gravado?

## 6. O relatório é o passo Inspeção (dono, 30/11/2026)

O dono abriu `/app/flow/production/inspection/<pedido>` e viu o relatório por
produto somado ao que já existia ("Itens deste passo" com fotos e medidas por
pedido, o "Resultado da inspeção" antigo e um "Marco atual" errado), sem
clareza. Decisão: **o passo Inspeção é o relatório por produto**, em todo
pedido, e o que ele substitui sai. Vale por cima das seções 3, 5.2 e 5.3.

### 6.1 O que é o passo agora

| Ordem | Quem       | O quê                                                                                        |
| ----- | ---------- | -------------------------------------------------------------------------------------------- |
| 1     | Fornecedor | Relatório por produto: as fotos de cada grupo e os dados que o portal não tem (e o "medido") |
| 2     | Fornecedor | Só no pedido de compra: vídeo da produção e declaração de conformidade                       |
| 3     | Wellmix    | Em cada produto: **validar** (aprova o SKU), **devolver** ou **reprovar o produto**          |

- **Validar**: a linha fica validada, o SKU aprovado e o cadastro recebe o
  que faltava (seções 5.1, 5.4 e 5.5). No pedido de compra, depois da
  declaração de conformidade.
- **Devolver**: correção do relatório (foto ruim, dado errado). Não conta
  tentativa.
- **Reprovar o produto** (qualidade): é a reprovação do SKU de
  docs/PRODUCTION.md, agora na mesma tabela (`rejectInspectionProduct`):
  conta a tentativa e o produto volta à produção; o ETD não muda (dono,
  23/12/2026; docs/PRODUCTION.md, "Mudança do ETD"). A linha volta ao fornecedor, que ao
  reenviar escreve **o que foi corrigido** (obrigatório,
  `inspection_sheet_fix_required`).
- Com todos os produtos validados, o passo conclui e o pedido segue.

Itens do passo no pedido novo (`INSPECTION` em `src/lib/workflow/templates.ts`):
`inspection_sheet_sent` e `inspection_sheet_approved` em todo pedido; no
pedido de compra, também `production_video`, `supplier_conformity` e a
aprovação da pré-produção. O sistema confere os dois do relatório em
qualquer pedido (`refreshPurchaseGates`).

### 6.2 O que saiu

| Saiu                                                                                   | Por quê                                                          |
| -------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| Foto sem embalagem, Foto com embalagem, Foto na balança (uma por pedido)               | O relatório pede as fotos por produto, em grupos                 |
| Peso medido e as medidas da inspeção cega (bruto, medidas, caixas, CBM, material, cor) | O relatório tem as colunas por produto e o "medido"              |
| "Inspeção aprovada pela Wellmix (todos os SKUs)" como item à parte                     | Validar a linha já aprova o SKU                                  |
| Quadro "Resultado da inspeção" (comparação por pedido)                                 | Fica só como histórico, recolhido, quando o pedido tem algo nele |
| Tabela "Inspeção por SKU" do cartão Produção                                           | As três decisões e a correção ficam na tabela do relatório       |
| Pendências "Corrigir SKU reprovado" e "Inspecionar de novo"                            | São a linha devolvida e a linha reenviada do relatório           |

Lista das chaves aposentadas: `RETIRED_INSPECTION_KEYS`
(`src/lib/purchase-lanes.ts`). Pedido novo não nasce com elas. Nada é
apagado: o que já foi enviado nesses itens continua no pedido.

### 6.3 Pedidos abertos antes desta entrega

Pedido com a Inspeção ainda por fazer é **adotado** (`adoptInspectionSheet`):
ganha os dois itens do relatório, e os itens antigos **pendentes** deixam de
ser obrigatórios (`required = false`, com a nota "Substituído pelo relatório
de inspeção por produto") e somem das telas e das Pendências
(`isRetiredInspectionItem`). Item antigo já enviado fica como está. Pedido
com a Inspeção concluída não muda.

A adoção roda sozinha quando alguém abre o relatório ou o passo do pedido.
Em produção, os pedidos abertos foram adotados de uma vez na publicação
(30/11/2026), pela mesma regra.

### 6.4 A tela do passo (`/app/flow/production/inspection/<pedido>`)

A mesma para a Wellmix e para o fornecedor do pedido, na ordem:

1. Cabeçalho do pedido. O **Marco atual** vem dos marcos (o primeiro em
   andamento), não mais da etapa antiga: o pedido com a Inspeção e o Booking
   em andamento aparecia como "13. Embarque" e agora aparece "8. Inspeção".
2. **Como anda a inspeção deste pedido**: os três passos de 6.1 com a
   contagem (enviados e validados) e, dentro do passo 2, o vídeo e a
   declaração com o envio ali mesmo.
3. **Relatório de inspeção**: a tabela (`InspectionSheetCard`), com "Abrir em
   tela cheia" (`/app/orders/<id>/inspection-sheet`). As ações voltam para a
   tela do passo.
4. Inspeção agendada (cartão Produção, só a data e a observação).
5. "Inspeção no formato antigo (histórico)", recolhido, só quando existe.

No pedido, o cartão "Relatório de inspeção" e o atalho do item levam à tela
do passo; o cartão Produção mostra o atalho no lugar da tabela de SKUs.

### 6.5 De quais pedidos o relatório é exigido (dono, 30/11/2026)

**Dos pedidos em andamento**, a menos que uma atualização do Sankhya ponha o
pedido num marco que já superou a inspeção. Nesse caso a carga dos pedidos
conclui os itens da Inspeção (como já fazia com os outros marcos) e o
relatório deixa de ser exigido.

"Já superou a inspeção", na leitura do Sankhya (`doneMilestones`,
`src/lib/integrations/sankhya-orders-plan.ts`):

- a qualidade "Inspecionado" (ou a data de inspeção, sem ser parcial);
- o marco do **Booking em diante** (Booking, Carregamento, Embarque,
  Desembaraço, Nota, Entrega). Antes desta decisão só contava a carga já
  embarcada; o Booking marcado à mão no Sankhya (`STATUS_SHIPPING` 10)
  deixava a Inspeção aberta.

O marco "Produção" do Sankhya é o pedido ainda por inspecionar: a Inspeção
continua aberta e o relatório é exigido.

Na tela, o pedido com a Inspeção concluída assim mostra o aviso "concluída
pelo Sankhya", e a tabela fica só para consulta (`doneOutside`). Se o
Sankhya voltar atrás, a carga reabre os itens que ela mesma concluiu.

## 7. Medidas da caixa master (dono, 11/12/2026)

As medidas da caixa master saíram do Cadastrar produto (docs/PRODUCT_REGISTRATION.md, "Medidas da master, DUN-14 e o bloco Embalagem"): só o relatório as tem. Colunas novas, depois das peças do pedido e antes do CBM: **Comprimento, Largura e Altura da caixa master (cm)** (`masterLengthCm`/`masterWidthCm`/`masterHeightCm`), obrigatórias, que o fornecedor informa quando o cadastro não tem e contesta ("medido") quando tem.

A validação da linha copia para o cadastro (`products.boxLengthCm`/`boxWidthCm`/`boxHeightCm`) e leva a caixa ao Sankhya (`syncProductCartons`): a master que ainda não existe lá nasce com as peças e as três medidas; a que existe recebe as peças e as medidas. As medidas vão também quando só elas mudaram.

## 8. DUN-14 pelo Sankhya (dono, 15/12/2026; vale por cima)

O DUN-14 da master e o da inner saíram do que o fornecedor informa: quem gera é o Sankhya (`STP_CALCULA_EAN14`, docs/PRODUCT_REGISTRATION.md, "DUN-14 pelo Sankhya"), e o portal lê o EAN_CX, o EAN_IN e o EAN_C1 da consulta de produto. As duas colunas continuam na tabela, só para consulta, com o que veio do Sankhya (`source: "portal"`, opcionais); o fornecedor não digita nem contesta ("medido"), e a validação da linha não leva o DUN-14 ao cadastro (saiu de `INSPECTION_PRODUCT_FIELDS`). O que já foi digitado antes fica guardado no relatório, sem uso.

## 8. Medidas da caixa inner e da embalagem (dono, 15/12/2026)

Todas as medidas de caixa e de embalagem saíram do Cadastrar produto (docs/PRODUCT_REGISTRATION.md, "Medidas da peça e o M3; embalagem e caixas só na inspeção"): só o relatório as tem.

- Colunas novas, depois das medidas da master: **Comprimento, Largura e Altura da caixa inner (cm)** (`innerLengthCm`/`innerWidthCm`/`innerHeightCm`), exigidas quando a linha tem peças na inner (`INNER_SIZE_FIELDS`). A validação copia para o cadastro (`products.innerBoxLengthCm`/`innerBoxWidthCm`/`innerBoxHeightCm`, colunas novas) e leva a inner ao Sankhya (`syncProductCartons`, TGFVOA IN): nasce com as peças e as medidas, ou a que existe recebe as medidas; vai também quando só as medidas mudaram.
- As medidas da **embalagem individual** (colunas que já existiam) seguem obrigatórias aqui; validadas, vão ao cadastro (`products.pack*Cm`) e ao Sankhya em `ALTURA`/`LARGURA`/`ESPESSURA` do produto pela sincronização.

## 9. Abrir o produto no passo e a tela do produto no celular (dono, 19/12/2026)

Pedido do dono, na tela do passo Inspeção vista pelo fornecedor: a tabela do relatório não tinha, no fim da linha, a caixa padrão das listas para abrir o produto; e, no celular, os lugares de carregar as fotos e as informações têm de ficar um em cima do outro (a pessoa tira a foto, carrega e, ao rolar, tira a próxima), dentro do passo do produto.

### 9.1 Abrir o produto

- A tabela do relatório ganhou a coluna padrão das listas, no fim da linha: o ícone de abrir (`OpenLink`, `data-inspection-sheet-open`). Como a tabela é muito larga, a coluna fica **presa à direita** (o ícone aparece sem rolar até o fim), e o nome do produto, na coluna presa à esquerda, também abre (`data-inspection-sheet-name`).
- O endereço é o padrão dos passos por produto: `/app/flow/production/inspection/<pedido>?item=<item do pedido>` (`orderInStepHref`). A Inspeção não tem itens por produto, então o produto do endereço é a linha do relatório (`sheetLine` em `flow-order-step.tsx`). Na tela cheia, `/app/orders/<id>/inspection-sheet?item=<item>`.
- No celular em pé (abaixo de `sm`), a tela do passo mostra a **lista dos produtos** no lugar da tabela larga (`ProductPhoneList`, `data-inspection-phone-list`: foto, nome, situação e quanto falta); o toque abre o produto. A tabela inteira continua em "Abrir em tela cheia" e do tablet para cima.

### 9.2 A tela do produto (`InspectionProductCard`, `src/components/inspection-product-card.tsx`)

A linha do relatório de um produto, numa tela só dela. As mesmas regras, campos e ações da tabela: nada muda no que se grava. De cima para baixo:

1. **O produto**: "Produto N: nome", a situação, "produto N de total", a volta "← Todos os produtos do pedido" e o que falta ("Para enviar este produto faltam X foto(s) e Y dado(s)"; completo, "pronto para enviar").
2. **Fotos**: os 10 grupos na ordem da planilha ("Foto 1 de 10"), cada um num quadro na largura toda; o que falta em amarelo, o que foi enviado com a miniatura e o "tirar". Em tela de toque, dois botões lado a lado: **Tirar foto** (abre a câmera direto, uma foto por vez) e **Escolher fotos** (as que já estão no aparelho, várias de uma vez); com mouse, só "Escolher fotos". A foto grava na hora, sem "Salvar", e a tela continua no produto, no mesmo ponto.
3. **Dados a informar**: primeiro o que o portal não tem (em amarelo o que falta), um campo por linha, com o teclado numérico nos números; depois **Dados que o portal já tem**, com o campo do "medido" embaixo de cada um.
4. **Salvar**, **Salvar e enviar este produto** (envia só este produto; os outros ficam como estão) e **← Anterior / Próximo →**, que gravam o que foi digitado antes de mudar de produto.
5. **Validação** (Wellmix e GP): a mesma célula da tabela (validar, devolver, reprovar), na largura do quadro.

Em tela larga, os quadros de foto e os campos ficam lado a lado pela largura do quadro (2 ou 3 colunas, `@container`); no celular, sempre um embaixo do outro.

### 9.3 Regras

- **Enviar pela tela do produto envia só aquele produto** (`submitInspectionSheet(..., only)`): incompleto, o erro fala do produto (`inspection_sheet_product_incomplete`); já enviado, `inspection_sheet_locked`. O "Salvar e enviar para validação" da tabela segue enviando todas as linhas completas.
- **Erro não apaga o digitado**: o formulário da tela do produto é um `ActionForm` (`saveInspectionSheetStateAction`); o aviso aparece junto dos botões e entra na tela sozinho (o `ActionForm` rola até o aviso, em todo o portal).
- As ações voltam para o produto aberto (`returnTo` com `?item=`, ou `focusItem` na tela cheia).
- **1º acesso** (docs/STEP_TOUCHES.md): a tela do produto grava a 1ª vez com o produto (`?item=`), no passo e na tela cheia; o histórico do passo mostra o nome do produto.
- A conversa da lateral é a do pedido no passo (uma só, a mesma da tabela), para não espalhar conversas por produto.
- **Foto do produto na linha**: passou a seguir a regra das tabelas dos passos (`orderLinePhotos`: a arte da variação, depois a foto do item do book da solicitação do fornecedor). Antes vinha a foto do cadastro, que é interna e chegava quebrada para o fornecedor.

### 9.4 Decisões tomadas na implementação (a confirmar com o dono)

- "Tirar foto" abre a câmera direto só nesta tela (no resto do portal o botão de foto abre o seletor do aparelho). Motivo: menos toques por foto, e em alguns Android o seletor não oferece a câmera.
- No celular em pé, a tabela dá lugar à lista de produtos só na tela do passo; a tela cheia mantém a tabela.
- A coluna de abrir fica presa à direita só nesta tabela (as outras têm poucas colunas e não precisam).

Testes: `tests/unit/inspection-product.test.ts` (envio de um produto só) e `checkInspectionProductScreen` no caminho principal do E2E (`tests/e2e/helpers.ts`: ícone em toda linha, celular empilhado sem rolagem lateral, foto e gravação sem sair do produto, lista no celular).

## 10. Inspeção pelo mapa do dono (20/12/2026; vale por cima das seções 1 a 9)

O dono mandou o mapa "INSPEÇÃO" e pediu para **não manter nada do que havia**: o que se pede ao Supplier, a ordem e a validação seguem o mapa. Respostas dele no mesmo dia (perguntas 1 a 10 da conversa).

### 10.1 O que se pede, nesta ordem (uma linha por produto)

| Ordem | O quê                                                                                                                                                                                                | Quem                                                  | Chave                                    |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- | ---------------------------------------- |
| 0     | **Fotos do sistema**: a primeira foto do item no book (na balança, sobre a lousa branca com as anotações), para o Supplier comparar com o que foi vendido. Só para ver.                              | portal                                                | `supplier_requests.item.photoDocumentId` |
| 1     | Produto sem embalagem na balança                                                                                                                                                                     | Supplier                                              | `scale_unpacked`                         |
| 2     | Produto com os 6 lados da embalagem                                                                                                                                                                  | Supplier                                              | `package_sides`                          |
| 3     | Produto com as cores misturadas (só com mais de uma variação ou cor)                                                                                                                                 | Supplier                                              | `assortment`                             |
| 4     | Etiqueta do produto na embalagem                                                                                                                                                                     | Supplier                                              | `package_label`                          |
| 5     | Caixa master, com o DUN legível                                                                                                                                                                      | Supplier                                              | `master_dun`                             |
| 6     | Caixa inner, com o DUN da inner (só com caixa inner)                                                                                                                                                 | Supplier                                              | `inner_dun`                              |
| 7     | **Foto comercial** feita pela agência: a que ela enviou no passo Artwork (seção 10.8), que o portal traz para conferir se é o mesmo produto                                                          | portal                                                | `commercial`                             |
| —     | **Vídeo** do produto com e sem embalagem, funcionando (até 3 arquivos)                                                                                                                               | Supplier                                              | `video`                                  |
| —     | **Dados** (8 do mapa; o código do item só identifica o produto): EAN, DUN da master, peças na caixa, peso líquido, peso bruto, CBM, peças na inner e DUN da inner (os dois últimos só com inner)     | Supplier informa o que leu; o portal mostra o que tem | `values`                                 |
| —     | **Medidas** da embalagem e das caixas master e inner (resposta 6): continuam pedidas quando o portal não as tem (o Cadastrar produto e o Sankhya só as têm daqui), mas **não passam pela validação** | Supplier                                              | `values`                                 |

- **Uma linha por produto, não por variação** (dono): as variações do mesmo item do book, na mesma embalagem, ficam numa linha só (`inspectionGroups`; chave `bookingItemId` + unidades da solicitação). O relatório fica no primeiro item; a foto 3 mostra as cores. O que o portal tem vem do primeiro item.
- Saíram (nada apagado): os grupos de foto antigos (frente, verso, laterais, fora da embalagem, balança com embalagem, master com marcações, arquivo sem fundo), Track, Factory Code, medidas da peça, moeda e preço, caixas e CBM total, pesos da master e o "medido".

- **Foto 8, Fechamento da bateria** (dono, 22/12/2026): obrigatória no produto com pilha ou bateria (tipo de alimentação do Cadastrar produto, `usesBattery`).
- **Caixa master e CBM** (dono, 22/12/2026): o produto não é aprovado sem os dois (`inspection_sheet_missing_packing`), porque o booking depende deles.

### 10.2 A regra dos 5% (com a IA)

- O Supplier informa os dados do mapa **sempre**, mesmo quando o portal os tem (é o que ele leu no produto). O portal compara (`withinTolerance`): número até **5% para cima ou para baixo**; código (EAN, DUN) **igual** (só os dígitos). Sem o dado no portal, não há comparação.
- **Na hora**: enquanto digita, o campo fora fica vermelho com o aviso (`InspectionToleranceWatch`), e aparece o botão **"Enviar assim mesmo (com alerta para a Wellmix)"** (resposta 5). "Enviar" com valor fora recusa (`inspection_sheet_out_of_range`); "Enviar assim mesmo" envia e grava o alerta (`inspection_sheets.alerts`), que a Wellmix vê no produto e no aviso.
- **IA** (`aiReadPhoto`, depois da resposta, sem segurar a foto): lê o peso no visor da foto 1 (compara com o peso líquido informado), o EAN da etiqueta da foto 4 e os DUNs das fotos 5 e 6 (`AI_READ_TARGETS`, `inspection_sheets.aiCheck`). A leitura que não bate vira alerta como o dos 5%. Só com a IA em modo api; sem leitura, nada acontece.

### 10.3 A validação (Wellmix ou o GP do book)

- **Sim ou Não em cada evidência**: cada foto que vale, a foto comercial, o vídeo e cada um dos dados (`inspection_sheets.review`). O **Não exige o motivo**. Só Sim, faltando alguma: fica gravado ("Gravar a validação").
- **Sim automático** (dono, 23/12/2026): no envio, o dado do mapa que confere com o do portal (seção 10.2) recebe Sim sozinho (`review.auto`; na tela, "Sim · confere com o portal"). Ficam para uma pessoa o dado que o portal não tem, o que a IA leu diferente na foto e o que já levou um Não. A Wellmix pode trocar o Sim automático por Não.
- **Todas Sim**: o produto está **Aprovado** (o SKU de cada variação aprovado e o cadastro recebe o que o Supplier informou e não tinha; com a marca, também o informado diferente; o EAN só com uma variação; nunca o DUN). Resposta 7.
- **Algum Não**: o produto fica em **Restrição: parado até resolver** (resposta 1) **na hora em que o Não é gravado**, mesmo com outras decisões em aberto (dono, 23/12/2026); o que ficou sem decisão se decide no reenvio. O registro antigo gravado como enviado com um Não é lido como Restrição (`sheetStatusOf`). O Supplier recebe o aviso com o link **direto na evidência recusada** (`?item=<produto>#ev-<chave>`), vê a lista do que foi recusado no alto do produto, e **só pode trocar o que foi recusado** (e as medidas). Pode responder a cada Não; na foto comercial a resposta é obrigatória (não há o que trocar). No reenvio, só o recusado volta a esperar a decisão, com o Não anterior e a resposta à vista.
- **"Não" × "Reprovar o produto"** (resposta 8): o **Não** de uma foto ou de um dado diz que a **evidência** está ruim (foto tremida, ângulo errado, DUN ilegível, número errado): o Supplier manda de novo só ela, **sem contar tentativa nem mexer no ETD**. **Reprovar o produto** é **problema de qualidade no próprio produto**: continua como era (conta tentativa; o ETD não muda desde 23/12/2026, docs/PRODUCTION.md; o Supplier diz o que corrigiu), contada uma vez pelo produto.
- "Sim para tudo o que falta" e o "Aprovar todos" da lista dizem Sim ao que espera decisão.

### 10.4 Vídeo da produção e declaração de conformidade (resposta 4)

O vídeo do produto na inspeção **substitui** o vídeo da produção e a declaração de conformidade do pedido de compra: o pedido novo não nasce com eles (`PURCHASE_INSPECTION_REQUIREMENTS`), e no pedido aberto os pendentes deixam de ser obrigatórios e saem das telas (`adoptInspectionSheet`, `RETIRED_INSPECTION_KEYS`); o enviado fica como histórico. A aprovação do SKU não espera mais a declaração.

### 10.5 Pedidos já em inspeção (resposta 10)

Passam para o modelo novo: a linha gravada antes (`model` vazio) volta a **rascunho**, a não ser que já tenha sido aprovada; as fotos com o mesmo sentido (balança sem embalagem e sortimento) e as medidas continuam valendo; o resto se envia de novo. Nada é apagado.

### 10.6 Onde está

`src/lib/inspection-sheet.ts` (regras), `src/lib/services/inspection-sheet.ts` (`reviewInspectionEvidence`, `submitInspectionSheet` com `anyway` e `replies`, `aiReadPhoto`), `src/components/inspection-product-card.tsx` (a tela do produto, na ordem do mapa), `src/components/inspection-sheet-card.tsx` (a lista: fotos e vídeo, dados, alertas e validação por produto), `src/components/inspection-tolerance-watch.tsx`, textos em `src/i18n/modules/inspection-v2.ts`. Colunas novas em `inspection_sheets`: `model`, `review`, `alerts`, `aiCheck`. Testes: `tests/unit/inspection-sheet.test.ts`, `tests/unit/purchase-order.test.ts` (o caminho do Não, do link e do "Enviar assim mesmo") e o E2E do caminho principal.

### 10.7 Leituras minhas (a confirmar com o dono)

- **Foto 7**: ver a seção 10.8 (o dono, no mesmo dia: a foto vem do passo Artwork).
- O código do item não recebe Sim ou Não (dono, 23/12/2026): é ele que diz qual produto está sendo inspecionado.
- Os dados de uma linha com variações vêm do primeiro item; o EAN aprovado só vai ao cadastro com uma variação na linha (cada variação tem o seu).

### 10.8 Foto comercial enviada pela agência no passo Artwork (dono, 20/12/2026)

O dono viu um produto com uma foto 7 errada: a agência ainda não tinha enviado a foto comercial, e o portal mostrava a arte da Seleção no lugar. Decisão: **além do artwork, a agência envia no passo Artwork a foto comercial padrão do produto**, e a foto 7 da inspeção lê **só essa foto**.

- **Onde**: na tela do produto no passo Artwork (`/app/flow/order/art/<pedido>?item=<item>`), o quadro "Foto comercial (agência)" (`CommercialPhotoCard`). Envia a agência do pedido (ou a Wellmix); a última enviada vale; tirar não apaga o arquivo.
- **Onde fica**: no item do pedido (`order_items.commercialPhotoIds`); o arquivo é do pedido, visível ao Supplier e à agência. Desde 30/12/2026, a da agência passa pela validação do time dela e, validada, uma cópia vira a foto principal do produto no portal e no Sankhya (docs/AGENCY_POOL.md, "O time da agência valida").
- **Não segura o pedido**: nem o Artwork nem a Pré-produção. É feita na etapa do Artwork, antes da produção, e conta no prazo do trabalho da agência, que só termina com a arte e a foto (dono, 23/12/2026; docs/AGENCY_POOL.md).
- **Na inspeção**: a foto 7 é a última foto comercial de um dos itens do produto no pedido; sem ela, a de um item do mesmo produto no pedido pai ou numa entrega irmã (`commercialPhotoOf`). **Sem nenhuma, a foto 7 fica fora da validação**, com o aviso "a agência ainda não enviou", e entra quando a foto chegar. A foto `commercial` do cadastro e a arte da Seleção não valem mais como foto 7.
- Código: `src/lib/services/commercial-photo.ts`, `src/app/app/actions/commercial-photo.ts`, `src/components/commercial-photo-card.tsx`.

### 10.9 Ajustes finos (dono, 20/12/2026)

1. **Dados na tabela**: na lista dos produtos do pedido no passo (`/app/flow/production/inspection/<pedido>`), cada dado do mapa (menos o código) e cada medida tem o seu campo na própria linha, com "Salvar os dados", "Salvar e enviar os produtos completos" e o "Enviar assim mesmo" (`FieldCell`, `saveInspectionSheetAction`). As fotos e o vídeo continuam na tela de cada produto.
2. **"Código - Nome"**: o código do item (SKU, ou o código do Sankhya) antes do nome, na lista e no título da tela do produto (`codeAndName`).
3. **Pesos pela balança das fotos**: a IA escreve no campo vazio o peso líquido pelo visor da foto 1 e o peso bruto do item pelo peso da caixa master da foto 5 dividido pelas peças na master (sem ela, o da caixa inner da foto 6 pelas peças na inner; `aiWeightFill`). A leitura roda antes de a tela voltar (até 25 s), então o peso já aparece no campo; o campo mostra "Preenchido pela IA com a balança da foto N" e o Supplier corrige se precisar. O que ele já digitou não é trocado. Na restrição, só no dado recusado.
4. **Conferência cega**: quem é de fora (o Supplier) não vê o que o portal tem dos dados do mapa (`view.blind`; a Wellmix e o GP do book veem). O alerta dos 5% continua na hora: a tela pergunta a `/api/inspection/check`, que responde só "bate" ou "não bate", nunca o valor. A validação da Wellmix não mudou.
5. O quadro "Fotos do sistema" virou **"Foto do book"**.
6. **A foto do book na linha e no cabeçalho** (dono, 20/12/2026, mesmo dia): a foto da primeira coluna da lista dos produtos e a do cabeçalho da tela do produto são a foto do book (`systemPhotoIds[0]`; sem ela, a regra das tabelas dos passos), e o quadro "Foto do book" à parte saiu (repetia a mesma imagem). A miniatura do cabeçalho abre a galeria com as fotos do item no book.

## 11. Dados do pedido para o booking (dono, 21/12/2026)

Depois da inspeção de cada produto, o Supplier informa, **no nível do pedido** (o mapa "DADOS TOTAIS PARA ENVIO DO BOOKING"), o que o agente de carga precisa para o booking. Respostas do dono no mesmo dia (perguntas 1 a 7 da conversa).

### 11.1 Pedido de compra (no passo Inspeção)

Quadro "Dados do pedido para o booking" (`OrderShippingCard`) logo abaixo da lista dos produtos:

1. **Local de envio do container**: sugere o endereço da **Factory do book** (o `supplierId` do book). O Supplier escolhe da lista dos endereços salvos da Factory e dele (sem repetir) ou digita outro e escolhe **salvar na lista da Factory ou na dele**: o endereço novo entra na lista (`party_addresses`, sem repetir pelo `addressKey`) e **não muda o endereço do cadastro** nem vai ao Sankhya (resposta 2).
2. **Porto de origem**: a lista dos portos do país do Supplier (a mesma da cotação): a de Configurações → Pedido e produção → Portos de embarque (`originPorts`; dono, 29/12/2026), hoje com 22 da China: os 20 da planilha do Cesar e, por decisão do dono, GAOSHA - GUANGDONG e JIANGMEN, que têm vínculos no Sankhya, e, para os outros países, os do Sankhya. Vem com o **prioritário** já escolhido, que é o porto marcado como preferencial no Sankhya para o Supplier (resposta 3). Sem portos do país na lista, o campo vira texto livre.
3. **Porto de destino** (lista de busca, dono, 28/12/2026: os portos cadastrados em Configurações → Pedido e produção, um por linha, `destinationPorts`; lista vazia, o porto segue digitado; o padrão é a lista do Cesar, de 29/12/2026, em `src/lib/port-lists.ts`, com 25 portos e o aeroporto de Guarulhos). O nome curto dos pedidos antigos ("SANTOS") conta como o mesmo porto (`portKey`) e aparece com o nome da lista, sem reescrever o pedido. O valor vem do pedido (`orders.arrivalPort`); a Wellmix pode mudar na validação, e vale o que ela puser, também na Solicitação de Container (dono, 23/12/2026). Sem ele, não aprova.
4. **Caixas**: **um número por produto** (resposta 1), já sugerido (peças do pedido ÷ peças na caixa master), e o portal calcula o peso líquido total, o peso bruto total e o CBM total pelos dados da inspeção de cada produto (`cartonTotals`). Antes de "Caixas", a coluna **Caixas no pedido** (as do pedido inteiro) e, depois, o **Saldo (caixas)**: as que ainda faltavam menos as desta inspeção, na hora em que se digita (`CartonBalance`; dono, 23/12/2026). Ao lado, o **Saldo (peças)**: as peças que as caixas digitadas deixam para outra inspeção (a última caixa, incompleta, vale só o que falta; caixas a mais aparecem negativas). O produto já todo inspecionado não aparece.
5. **Contato** (dono, 22/12/2026): o Supplier informa o **contato** para o agente de carga (nome, e-mail e telefone, obrigatórios), escolhendo dos salvos ou digitando outro, que fica salvo (`party_contacts`). A carga perigosa não se pergunta mais: sai da pilha ou bateria do cadastro do produto (dono, 24/12/2026; docs/FREIGHT_BOOKING.md, seção 9).
6. **Validação** (dono, 23/12/2026): a Wellmix (ou o GP do book) diz **Sim ou Não** às caixas de cada produto, na coluna Validação da tabela (`YesNoReview`). O Não exige o motivo, e o Supplier corrige só as caixas daquele produto. Nada mais se valida neste quadro.
7. **A Inspeção só conclui** com estes dados aprovados, além dos produtos (resposta 5): o item "Relatório de inspeção enviado" espera o envio deles, e o "validado" espera a aprovação (`inspectionSheetVerdict`).

### 11.2 Pedido de amostras (no passo Amostra)

O mesmo quadro, com as caixas no lugar das caixas por produto:

Desde 22/12/2026, em blocos separados da tela, com a data da retirada entre os dados do pedido (docs/SAMPLE_FLOW.md, "Passo Amostra em três blocos").

1. **Montar caixa** (modal): o Supplier escolhe, entre os produtos e variações **com a amostra aprovada**, **quanto vai na caixa**, limitado ao que ainda falta (a quantidade do pedido menos o que já está em caixas; `sampleRemaining`). A lista tem um buscador por nome, variação ou código (dono, 23/12/2026).
2. Fecha a caixa com a **foto**, as **medidas** (comprimento, largura e altura; o portal calcula a cubagem) e o **código da etiqueta**. Uma caixa pode ser tirada (o que estava nela volta a faltar).
3. Os mesmos **local de envio**, **porto de origem** e **porto de destino**.
4. Só envia com **todas as peças em caixas** (resposta 6). A Wellmix (ou o GP) diz Sim ou Não ao local, aos portos e a cada caixa.
5. **A retirada das amostras (`samples_picked`) só fecha** com as caixas e os dados aprovados, a data da retirada entre eles, e a amostra de cada produto aprovada (resposta 6; `closeSamplePickupIfReady`).

### 11.3 Booking

- No passo Booking, o quadro "Do Supplier para o booking" mostra ao agente de carga o local, os portos, as caixas, os pesos e o CBM (`ShippingSummaryCard`, totais gravados no envio, `order_shipping.totals`).
- O agente registra, com o número do booking, a **data do agendamento** e a **quantidade de containers** (`import_steps.bookingDate`, `containerCount`). Os dois são exigidos no pedido de amostras e no pedido de compra do tipo **Entrega** (resposta 7) e opcionais nos outros.

### 11.4 Onde está

`src/lib/order-shipping.ts` (regras), `src/lib/services/order-shipping.ts` (vista, gravação, caixas, envio, validação, resumo do booking), `src/app/app/actions/order-shipping.ts`, `src/components/order-shipping-card.tsx`, `src/components/shipping-summary-card.tsx`, textos em `src/i18n/modules/order-shipping.ts`. Tabelas novas `order_shipping` e `party_addresses`; colunas novas `import_steps.bookingDate` e `containerCount`. Testes: `tests/unit/order-shipping.test.ts`, `tests/unit/purchase-order.test.ts` (a inspeção espera os dados do pedido), `tests/unit/purchase-rounds.test.ts` (a retirada espera as caixas) e o E2E do caminho principal.

## 12. Busca, preenchimento em massa e validação na hora (dono, 21/12/2026)

Na tabela dos produtos da inspeção (`InspectionSheetCard`, no passo e na tela cheia):

- **Busca:** a caixa de busca da tabela padrão (`TableTools`, `alwaysSearch`, sem paginar) filtra as linhas ao digitar, em todas as colunas e no valor dos campos.
- **Preenchimento em massa, como na Embalagem:** a caixa de marcar em cada linha que quem vê preenche (`BulkSelectRow`, `BulkSelectAll`) e o "Preencher" no alto de cada coluna de dado (`InspectionBulkFillButton`, `src/components/inspection-bulk-fill.tsx`). O valor é conferido antes e vai para o campo de cada produto marcado com o dado aberto. Nada grava até o "Salvar" ou o "Enviar" da tabela.
- **Validação na hora:** todo campo de dado (`data-sheet-field`, na tabela e na tela do produto) é conferido quando a célula muda (`InspectionToleranceWatch`), pela mesma regra do servidor (`sheetValueProblem` em `src/lib/inspection-sheet.ts`):
  - EAN com 13 dígitos e DUN com 14, os dois com o dígito verificador do GTIN (`gtinCheckDigitOk`);
  - peças: inteiro maior que zero;
  - pesos, CBM e medidas: número maior que zero.
- **O erro:** aparece embaixo do campo e some assim que o valor é corrigido. Com um campo inválido, o "Salvar" e o "Enviar" não saem e levam ao primeiro campo errado.
- **Os 5% do portal:** só o valor válido é comparado. Antes, o EAN ou o DUN fora do formato era respondido como "bate" pela conferência cega, sem aviso.
- **No servidor:** o `parseSheetValue` também passou a recusar o EAN e o DUN com o dígito verificador errado.
