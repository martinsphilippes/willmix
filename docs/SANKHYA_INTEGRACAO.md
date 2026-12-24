# Integração portal × Sankhya: mapa completo e plano dos pedidos (21/11/2026)

## A regra que vale hoje

A carga dos pedidos do Sankhya está pausada e os pedidos dela, ocultos, até o de-para da situação nova. As etapas pela TOP e a cadeia 1100 → 1104 das seções 9.3 a 9.6 descrevem o modelo de antes de 15/12/2026.

Em caso de conflito, vale a decisão mais nova; entre os itens abaixo, a de cima.

- **TOP 1100 e a carga pausada** (seção 9.8 e docs/INQUIRY_ORDER.md, 15; dono e técnico do Sankhya, 15/12/2026; vale por cima do que fala da 1101 e da carga dos pedidos): o Sankhya não marca mais a etapa pela TOP; o pedido de importação vai na **TOP 1100** (pai e filhos pelo `AD_NUNOTAPAI`, também as amostras, com `AD_TIPOIMPORTACAO` = A; `IMPORT_ORDER_FIXED.top`), e os pedidos da carga do Sankhya (`snk-…`) ficam ocultos no portal, sem apagar, com a carga dos pedidos pausada até o de-para da situação nova (`sankhyaLoadOrdersHidden`, `src/lib/sankhya-origin.ts`; regra na `CachedStore`; `SANKHYA_LOAD_ORDERS=on` volta).

<!-- fim da regra -->

Este documento descreve a integração inteira entre o portal Wellmix e o Sankhya:

- o que o portal lê do Sankhya e no que cada dado se converte;
- como esses dados entram nas etapas e nos marcos do portal;
- como o portal escreve de volta no Sankhya;
- quando o portal consulta o Sankhya ou pede uma ação;
- como cada caso se mantém sincronizado.

A seção "Pedidos" traz o modelo novo, que substitui a carga antiga do histórico, e o plano para refazê-la.

Os detalhes de cada parte continuam nos documentos de origem:

| Assunto                     | Documento                |
| --------------------------- | ------------------------ |
| Cargas e telas              | docs/SANKHYA.md          |
| Análise das views de pedido | docs/SANKHYA_PEDIDOS.md  |
| Regras de Processos         | docs/PROCESSES.md        |
| Marcos                      | docs/MILESTONES.md       |
| Boletos                     | docs/CUSTOMER_PAYMENT.md |
| Venda                       | docs/SALES_ORDERS.md     |

Os números de linha citados são do código em 21/11/2026.

## 0. Decisões do dono (21/11/2026)

| #   | Pergunta                                                                                              | Decisão                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| --- | ----------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1  | Compra para estoque precisa de uma solicitação de cliente?                                            | **Não.** A reposição é uma compra da própria Wellmix: não abre solicitação de cliente, vai direto para a cotação, e é lá que se abrem as solicitações aos fornecedores. O pedido de compra que vem do Sankhya entra sem solicitação de cliente.                                                                                                                                                                                                                                                                                                                                                                                                       |
| D2  | Onde guardar quanto de cada item já embarcou, foi recebido e está pendente?                           | Sem decisão de negócio. São campos novos no item do pedido (seção 4.3).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| D3  | Onde guardar a cadeia de documentos (um NUNOTA por TOP)?                                              | Sem decisão de negócio. Campo novo no pedido (seção 4.3).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| D4  | Onde ficam recebimento, qualidade e canal?                                                            | Sem decisão de negócio. Campos novos no pedido (seção 4.3).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| D5  | Pedido com parte embarcada: os marcos de embarque, desembaraço e nota ficam no embarque ou no pedido? | **No pedido, como "embarque parcial".** O pedido mostra quanto já embarcou e segue com o resto. Cada embarque tem o seu andamento.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| D6  | Quando apagar os 16.268 pedidos antigos?                                                              | Depois do plano aprovado e da carga de ensaio conferida (seção 9).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| D7  | De-para TOP → marco (seção 5.1)                                                                       | Segue a proposta, a confirmar com a Wellmix (21/11/2026). Validar na tela com casos reais. Refinamento do dono: **1104 sem pendência** = tudo embarcado, marco Embarque; **35 pendente** (`STATUS_SHIPPING` 3) = embarcado, faltando documento (BL, invoice, check list), marco Carregamento e documentos.                                                                                                                                                                                                                                                                                                                                            |
| D8  | `CANAL_ADUANEIRO` é o canal que pausa?                                                                | É o canal do desembaraço. Verde segue o fluxo; Vermelho e Cinza pausam o pedido, como na Entrega (docs/DELIVERY.md); Amarelo segue com aviso de conferência documental. A confirmar.                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| D9  | Embarque pelo portal com quantidade parcial?                                                          | Sim, pode ser parcial (a confirmar com o técnico do Sankhya na primeira escrita).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| D10 | Cotação 1002 e amostras 1003/140                                                                      | Ligar: a 1002 com a cotação de compra do portal e a 1003/140 com o fluxo de amostra.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| D11 | 1104 pendentes sem `STATUS_SHIPPING` e amostras 140 antigas pendentes                                 | Situação separada **"Aguardando definição"**, com os dois casos à vista para observar e ajustar depois.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| D12 | Os 2.125 pedidos interrompidos (1100, 1101 ou 1102 sem pendência e sem documento seguinte)            | Entram como encerrados **"Interrompido no Sankhya"**, sem pendências, numa lista para conferência (dono, 21/11/2026).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| D13 | Canal Amarelo                                                                                         | Segue o fluxo com aviso de conferência documental, sem pausar (dono, 21/11/2026).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| D14 | Número do pedido no portal                                                                            | **O do Sankhya, nunca só do portal** (dono, 21/11/2026): "o fluxo é criar primeiro um pedido no Sankhya para termos o número do pedido e usar ele aqui, assim o usuário vai conseguir passear de um sistema para o outro". O pedido da carga tem `number` = TRACK_ID (sem track, o NUNOTA). A solicitação e a encomenda mantêm o número do portal até virarem pedido; a reposição que vem do Sankhya já chega com o track (pedido feito). O pedido que nasce de uma solicitação do portal deve ser criado no Sankhya primeiro e ficar com o número de lá (a fazer); até lá o contador do portal começa em 10.000.000 para não bater com nenhum track. |

## 1. Como o portal fala com o Sankhya

- **Cliente da API:** `src/lib/integrations/sankhya-client.ts`, com credenciais criptografadas em `settings` (`sankhya.credentials`).
  - Cada chamada tem 25 s.
  - No erro "situação de concorrência" (a mesma sessão com duas chamadas ao mesmo tempo), a chamada é refeita até 3 vezes (`callService`, linha 276).
- **Serviços usados:**

| Serviço                           | Para quê                                                                                                                      | Função no portal  |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| `DbExplorerSP.executeQuery`       | Consultas SQL só de leitura (views, tabelas, funções). O portal recusa qualquer SQL que não seja SELECT (`assertReadOnlySql`) | `executeQuery`    |
| `CRUDServiceProvider.loadRecords` | Ler registros de uma entidade (Parceiro, Produto, ItemNota)                                                                   | `loadRecords`     |
| `DatasetSP.save`                  | Incluir ou alterar parceiro e produto                                                                                         | `datasetSave`     |
| `CACSP.incluirNota`               | Incluir uma nota (pedido, cotação, pedido de venda)                                                                           | `createNote`      |
| `CACSP.incluirAlterarItemNota`    | Incluir ou alterar itens de uma nota                                                                                          | `upsertNoteItems` |
| `SelecaoDocumentoSP.faturar`      | Gerar o documento da próxima TOP a partir do atual (o "faturar" do Sankhya)                                                   | `invoiceNotes`    |
| `CACSP.cancelarNota`              | Cancelar uma nota                                                                                                             | `cancelNotes`     |

- **Interruptor geral da escrita:** `sankhya.erp.ordersEnabled`, desligado por padrão.
  - Desligado, toda escrita automática vira "simulado": é registrada, mas não chega ao Sankhya.
  - Liga em Configurações → Sankhya → Processos ("Execução no Sankhya"). Ao ligar, grava `syncSince` (só sincroniza o que mudar depois disso), e a ação fica na auditoria.
  - As telas administrativas de teste (`actions/sankhya.ts`) escrevem direto, sem esse interruptor, só para o administrador.

## 2. Entradas: o que o portal lê e no que se converte

### 2.1 Cadastros (carga completa e fila do servidor)

Configurações → Sankhya → Carga do Sankhya → Carga completa. Cada carga lê por faixa de código, grava em lotes e guarda onde parou. O Sankhya é a fonte desses cadastros. Desde 02/12/2026 os cadastros são recarregados sozinhos toda noite, antes dos pedidos (seção 7.1 e docs/SANKHYA.md, "Rodada diária").

| Origem no Sankhya                                                               | Vira no portal                                                                                              | Chave                   | Observação                                                                  |
| ------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | ----------------------- | --------------------------------------------------------------------------- |
| `sankhya.VW_AD_FORNECEDOR_WELL` (`E_FORNECEDOR = 'S'`); TGFPAR se a view falhar | `parties` tipo fornecedor, com a linha da view em `sankhyaSupplier`                                         | `sankhyaCode` = CODPARC | Contato pela TGFCTT                                                         |
| `sankhya.VW_AD_CLIENTE_WELL`                                                    | `parties` tipo cliente, com grupo econômico, matriz, RCA (`rcaCode`) e a linha da view em `sankhyaCustomer` | CODPARC                 | docs/ECONOMIC_GROUPS.md                                                     |
| `sankhya.VW_AD_VENDEDOR_WELL`; TGFVEN se a view falhar                          | Lista de RCAs (`settings.sankhyaSellers`) e `users.sellerCode`, ligado pelo e-mail                          | CODVEND                 | Escolher RCA para cliente sem RCA                                           |
| `sankhya.VW_AD_PRODUTO_WELL`; TGFPRO se a view falhar                           | `products` e `product_lines` (grupos)                                                                       | CODPROD                 | Nomes da TGFPRO em `sankhyaRefs`                                            |
| `sankhya.VW_AD_PRODUTO_FORNECEDOR_WELL`                                         | `product_suppliers` com `source = "sankhya"` e os portos em `sankhyaPorts`                                  | produto × fornecedor    | Vários fornecedores por produto                                             |
| TGFGRU (`GRAU = 1`)                                                             | `product_families` (Categoria do grupo)                                                                     | CODGRUPOPROD            | docs/PARTNER_FAMILIES.md                                                    |
| TGFTPV                                                                          | `payment_conditions`                                                                                        | CODTIPVENDA             |                                                                             |
| TGFLOC                                                                          | `stock_locations`                                                                                           | CODLOCAL                |                                                                             |
| TGFEST (empresa da Integração)                                                  | `stock_movements` do tipo `sankhya_balance`, a diferença por local                                          | CODPROD × CODLOCAL      | O estoque do portal vem daqui                                               |
| TGFPRO.IMAGEM e AD_IMAGEM*                                                      | `product_photos` e `documents`                                                                              | CODPROD + versão        | Só baixa o que mudou; recomeça todo dia, também a passada que parou no meio |
| TGFVOA                                                                          | Caixas: CBM, peças, caixa interna                                                                           | CODPROD                 |                                                                             |

### 2.2 Consultas na hora, sem gravar no portal

| Origem                                                                       | Onde aparece                                                                                                                                                                                                                                                                                                 | Gatilho                                                                                  |
| ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------- |
| `VW_AD_PEDCLIENTE_ITEM_WELL`                                                 | Histórico de compras do cliente na Nova solicitação, aba Análise                                                                                                                                                                                                                                             | Ao abrir                                                                                 |
| `FN_AD_ENC_COTACAO_V2_WELL` (a inversa do Superplan saiu em 21/12/2026, D14) | Previsão de preço da Nova solicitação, gravada em `requests.priceForecast` no envio; previsão dos itens do Book (`booking_items.analysis`, só com o NCM e a ficha do item, sem CODPROD) e a estimativa da contraproposta (`/api/price-forecast/booking-item`); substitui o Superplan, que saiu em 24/11/2026 | Na tela, no envio, ao fechar o book, no "Refazer a previsão" e quando o NCM do item muda |
| TGFPAR (`TRANSPORTADORA = 'S'`)                                              | Lista de transportadoras, com cache de 30 min                                                                                                                                                                                                                                                                | Ao abrir                                                                                 |
| Produto (`loadRecords`)                                                      | Busca e conferência do CODPROD na solicitação ao fornecedor                                                                                                                                                                                                                                                  | Ao buscar                                                                                |
| TGFTOP, TGFCAB (só a TOP)                                                    | Conferência antes de incluir ou faturar uma nota                                                                                                                                                                                                                                                             | Antes de escrever                                                                        |

### 2.3 Bases agregadas, gravadas no portal

| Origem                                    | Vira                                                                        | Atualização                                                      |
| ----------------------------------------- | --------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| `VW_AD_PEDCLIENTE_ITEM_WELL` + TGFVOA     | `customer_sales_monthly` (mês × cliente × produto) e `customer_sales_loads` | Cron diário `/api/jobs/customer-sales` e botão "Atualizar agora" |
| TGFFIN (`RECDESP = 1`) do pedido de venda | `orders.customerCharges`: boletos, linha digitável, baixa                   | Botão do financeiro e cron diário em `/api/jobs/reminders`       |

### 2.4 Pedidos

**A carga antiga do histórico** (TGFCAB das TOPs de importação, `sankhya-import.ts`) está **errada** e vai ser substituída. Ela criou um pedido por documento, ou seja, um por TOP. Foram 16.268 pedidos, dos quais uns 12 mil repetem a mesma compra. O modelo novo está na seção 4.

**A cópia para análise** (`sankhya_stage_rows`) traz as views de pedido como vêm, só para estudo: cabeçalhos e itens de compra e de venda e as ligações da TGFVAR (docs/SANKHYA_PEDIDOS.md). Ela não alimenta tela nem regra.

## 3. O que os dados mostraram (resumo de docs/SANKHYA_PEDIDOS.md)

- **Compra de importação, até a produção:** 1002 Cotação → 1100 Pre-order → 1101 Pedido de compra → 1102 Marketing → 1103 Check ETD/ETA → 1104 Ativação financeira / produção. É **um pedido ao fornecedor** que muda de TOP. Cada TOP é um documento novo, gerado do anterior e ligado pela TGFVAR. A etapa atual é o documento com `PEDIDO_PENDENTE = 'S'`.
- **Do embarque em diante:** 1104 → 35 Pedido de compra - embarque → 1 Pré-nota → 37 ou 1201, a nota de entrada. O embarque é **muitos para muitos**:
  - um pedido se divide em vários embarques;
  - um embarque junta até 77 pedidos, quase sempre do mesmo fornecedor (1.224 de 1.225).
- **A pendência mora no item.** Dos 411 pedidos pendentes em 1104, 191 já têm parte embarcada. Os campos que dizem isso são `QTD_ENTREGUE` e `ITEM_PENDENTE`.
- **O cabeçalho de compra já traz o acompanhamento,** calculado pela cadeia inteira da compra:

| Campo                | Valores                                          |
| -------------------- | ------------------------------------------------ |
| `STATUS_RECEBIMENTO` | Recebido, Recebimento parcial                    |
| `STATUS_QUALIDADE`   | Inspecionado, Inspecao parcial, Nao inspecionado |
| `CANAL_ADUANEIRO`    | Verde, Amarelo, Vermelho, Cinza                  |

Também vêm as datas de recebimento e de inspeção e a quantidade de processos de importação. Nos 411 pedidos em produção, 131 já têm recebimento parcial.

- **Venda:** 111 Pré-venda FV → 3 Ped venda WMS → 5 Nota de venda; também 61 → 3 → 5 e, na Suframa, 130 → 114 → 51.
  - A pré-venda pendente tem itens à espera de mercadoria: 24.400 itens de 3.887 produtos.
  - Desses produtos, 1.395 estão numa importação em andamento.

### 3.1 Primeiro ensaio da reconstrução (21/11/2026, SQL sobre a cópia)

Cada pedido é a ponta da cadeia de 1100 a 1104/1107: o documento mais avançado, sem sucessor nessas TOPs. Uma divisão (1100 que vira dois 1101) dá dois pedidos.

| Situação da ponta                                     | Pedidos                       | No portal                                                                                                                                        |
| ----------------------------------------------------- | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1104 sem pendência (tudo embarcado) e 1107            | 3.276                         | Encerrados (ou em embarque, conforme os embarques)                                                                                               |
| 1104 pendente                                         | 409                           | Em andamento: Produção, Inspeção, Embarque parcial; os sem `STATUS_SHIPPING` vão para "Aguardando definição"                                     |
| 1100 / 1102 / 1103 pendente                           | 47 / 15 / 1                   | Em andamento                                                                                                                                     |
| 1100, 1101 ou 1102 **sem pendência e sem sucessor**   | 1.102 + 754 + 269 = **2.125** | **Interrompidos:** o documento saiu de pendente sem gerar o seguinte e sem recebimento. Parecem cancelados ou substituídos no Sankhya (seção 10) |
| 1103 que seguiu pelo caminho antigo (30 Produção, 94) | 150                           | Caminho antigo, encerrados                                                                                                                       |
| **Total**                                             | **cerca de 6.000**            | Contra os 16.268 da carga antiga                                                                                                                 |

## 4. Modelo novo dos pedidos de compra

### 4.1 O que fica no portal e o que fica só como consulta

| Situação no Sankhya                                           | No portal                                                                                                                      | Por quê                                                                                 |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------- |
| Compra com documento pendente de 1100 a 1104                  | **Pedido** (`orders`), um por cadeia, com itens, etapa, marco e pendências                                                     | É onde a equipe trabalha                                                                |
| Embarque pendente (35 ou 1)                                   | **Embarque** (`containers` + `container_items`), ligado aos itens dos pedidos que leva                                         | O embarque tem o próprio andamento (booking, carregamento, embarque, desembaraço, nota) |
| Compra encerrada (sem documento pendente e recebida)          | **Pedido encerrado e leve:** itens, quantidades, preço, fornecedor e datas, sem etapas nem pendências                          | "Última compra", Estratégia de compra, preço de referência, país de origem              |
| Documentos de cada TOP já passada, impostos, histórico antigo | **Só consulta** na view                                                                                                        | O pedido guarda a lista de NUNOTAs, e o resto se lê quando precisa                      |
| Cotação 1002 e amostras 1003/140 pendentes                    | Ligadas (D10): a 1002 à cotação de compra do portal (`purchase_quotes`); a 1003/140 ao fluxo de amostra (docs/SAMPLE_ORDER.md) |                                                                                         |

**Até quando a compra fica viva no portal:** até o recebimento completo (`STATUS_RECEBIMENTO = Recebido`, sem documento pendente na cadeia). Nesse ponto o pedido se encerra, os marcos terminam e as pendências fecham. O pedido continua no banco como histórico leve.

### 4.2 De-para: view → portal

**Cadeia → pedido** (`orders`):

| View de compra (cabeçalho)                    | Campo do portal                                           | Regra                                                                                    |
| --------------------------------------------- | --------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Cadeia de NUNOTAs (TGFVAR)                    | `orders.sankhyaChain` (novo)                              | Lista de {NUNOTA, TOP, pendente, data}, do mais antigo ao atual                          |
| NUNOTA pendente                               | `orders.sankhyaCode`                                      | Muda a cada TOP; o portal sempre fatura a partir dele                                    |
| `NUMNOTA`                                     | `orders.erpNumber`                                        | Conforme a escolha NUNOTA/NUMNOTA da Integração                                          |
| `COD_FORNECEDOR`                              | `orders.supplierId`                                       | Pelo `parties.sankhyaCode` do fornecedor                                                 |
| `CODEMP`                                      | `orders.customerId`                                       | A empresa Wellmix compradora (cadastro "EMP-n"), como hoje                               |
| —                                             | `orders.requestId`                                        | **Vazio** (D1): o pedido de reposição não tem solicitação de cliente. Ver seção 4.4      |
| `MOEDA_ORIGEM` / `VALOR_TOTAL_PEDIDO_ORIGEM`  | `fobCurrency` / `fobTotal`                                | Moeda de origem, não mais o R$ do VLRNOTA                                                |
| `COTACAO_MOEDA_ORIGEM`                        | `fxRate`                                                  |                                                                                          |
| `INCOTERM`                                    | `incoterm`                                                | EXW, FCA, FOB                                                                            |
| `COD_TIPO_NEGOCIACAO`                         | `paymentConditionId`                                      | Pela `payment_conditions.code`                                                           |
| `COD_PORTO_DESEMBARQUE`                       | `arrivalPort`                                             | Leva à transportadora padrão (docs/DELIVERY.md)                                          |
| `ETD`, `ETA`                                  | Produção e embarque (`production_tracks`, embarque)       |                                                                                          |
| `STATUS_SHIPPING`                             | Situação da produção                                      | 1 Produção, 2 Inspeção, 8 Aguardando aceite do fornecedor, 9 Compra programada           |
| `STATUS_QUALIDADE`, `DATA_INSPECAO`           | `orders.sankhyaQuality`, `sankhyaInspectedAt` (novos)     | Alimentam o marco Inspeção                                                               |
| `STATUS_RECEBIMENTO`, `DATA_RECEBIMENTO`      | `orders.sankhyaReceipt`, `sankhyaReceivedAt` (novos)      | Alimentam a Entrega e o encerramento                                                     |
| `CANAL_ADUANEIRO`, `QTD_PROCESSOS_IMPORTACAO` | `orders.customsChannel`, `sankhyaImportProcesses` (novos) | Verde segue; Vermelho e Cinza pausam o pedido (`pausedAt`); Amarelo segue com aviso (D8) |
| `TIPO_IMPORTACAO`                             | `operationMode`                                           | N Normal, E/T Encomenda, C Conta e ordem, A Amostra                                      |
| `DATA_ALTERACAO_PEDIDO`                       | `orders.sankhyaChangedAt` (novo)                          | Base da leitura incremental                                                              |
| Linha da view                                 | `orders.sankhyaRefs`                                      | Os códigos, como hoje                                                                    |

**Item do pedido** (`order_items`), pela view de itens do documento pendente:

| View de compra (item)                                    | Campo do portal            | Regra                                                |
| -------------------------------------------------------- | -------------------------- | ---------------------------------------------------- |
| `CODPROD`                                                | `productId`                | Pelo `products.sankhyaCode`                          |
| `SEQUENCIA`                                              | `sankhyaCode`              | Sequência no documento pendente                      |
| `QTD_NEGOCIADA`, `UNIDADE_NEGOCIADA`                     | `quantity`, `unit`         |                                                      |
| `PRECO_UNITARIO_ORIGEM`                                  | `unitPrice`                | Na moeda de origem                                   |
| `QTD_ENTREGUE`                                           | `shippedQty` (novo)        | O que já passou para embarque                        |
| Saldo (`QTD_NEGOCIADA − QTD_ENTREGUE`) e `ITEM_PENDENTE` | `pendingQty` (novo)        | É a pendência do item                                |
| `QTD_UNIDADES_POR_CAIXA`, `QTD_CAIXAS_CALCULADA`         | Embalagem do item          | Pela regra única de embalagem (`request-packing.ts`) |
| `IDENTIFICACAO_CONTAINER_ITEM`                           | Container previsto do item |                                                      |

**Embarque** (35 → 1 → nota):

| Origem                                             | Campo do portal                                          | Regra                                       |
| -------------------------------------------------- | -------------------------------------------------------- | ------------------------------------------- |
| Documento 35 pendente e a sua cadeia (35 → 1 → 37) | `containers` + `containers.sankhyaChain` (novo)          | Um embarque por documento 35                |
| Ligação 1104 → 35 por item (TGFVAR, `QTDATENDIDA`) | `container_items` (`orderId`, `orderItemId`, `quantity`) | É o "muitos para muitos"                    |
| `IDENTIFICACAO_CONTAINER_ITEM`                     | `containers.code`                                        |                                             |
| `ETD`, `ETA`                                       | `containers.etd`, `eta`                                  |                                             |
| `STATUS_SHIPPING` / TOP                            | `containers.status`                                      | planning, loading, shipped, arrived, closed |

### 4.3 Campos novos (só acréscimos ao esquema)

- **`orders`:**
  - `sankhyaChain`: lista dos documentos da cadeia (NUNOTA, TOP, pendente, data);
  - `sankhyaChangedAt`;
  - `sankhyaQuality`, `sankhyaInspectedAt`;
  - `sankhyaReceipt`, `sankhyaReceivedAt`;
  - `customsChannel`, `sankhyaImportProcesses`;
  - `shipmentState`: sem embarque, embarque parcial ou embarcado.
  - `sankhyaSituation`: em andamento, aguardando definição, encerrado, interrompido no Sankhya ou caminho antigo (a mesma do ensaio).
- **`order_items`:** `shippedQty`, `receivedQty`, `pendingQty`.
- **`containers`:** `sankhyaCode` (NUNOTA pendente), `sankhyaChain`, `supplierId`.

Nada é removido. Os pedidos do portal que já nascem no portal continuam iguais.

### 4.4 Pedido sem solicitação de cliente (D1)

Hoje `orders.requestId` é obrigatório: todo pedido nasce de uma solicitação. Com D1, o pedido de reposição que vem do Sankhya entra sem solicitação. Isso pede:

1. `orders.requestId` passa a aceitar vazio. A coluna fica, só deixa de ser obrigatória.
2. Revisar as cerca de 50 leituras de `order.requestId` no código. Telas e regras que abrem a solicitação do pedido passam a tratar o vazio: mostram "Reposição (Sankhya)" e escondem o que é só de cliente.
3. Na cotação de compra do portal (reposição → Estratégia → cotação → solicitação ao fornecedor), o pedido criado no portal segue o caminho de sempre. Só o pedido trazido do Sankhya entra direto.

Como relaxar o "obrigatório" é uma mudança num campo existente, ela vai num PR próprio, com essa revisão e o E2E.

**Feito em 21/11/2026.** No banco a coluna já aceitava vazio (o Supabase não tem `not null` em `requestId`); a mudança é do tipo e do esquema no código, sem mexer em dado:

- `orders.requestId` e `freight_quotes.requestId` (a cotação de frete copia o do pedido) opcionais.
- Leitura única da solicitação do pedido em `src/lib/services/order-request.ts` (`orderRequest`, que devolve nulo sem ir ao banco, e `orderRequestIds`, sem vazios), usada nas 16 leituras que o compilador apontou: página do pedido e ficha de compra, ficha do pedido, carga, ficha do produto, histórico de compras, programação, ficha de compra, recompra, auditoria, exploração do catálogo e a sincronização com o Sankhya.
- O resumo financeiro do pedido (`financialSummary`) só busca os pagamentos pela solicitação quando ela existe; sem ela, um filtro vazio traria os pagamentos soltos de outros pedidos.
- Na página do pedido, o pedido sem solicitação mostra o selo "Reposição (Sankhya)" no lugar do número da solicitação.
- Teste: `tests/unit/order-without-request.test.ts`.

## 5. Etapas, marcos e pendências

### 5.1 De-para do Sankhya para o marco (proposta inicial; a aprovada está na seção 9.4)

Os 16 marcos do portal (docs/MILESTONES.md) são: Pedido novo, Certificação, Material de arte, Arte, Contrato, Sinal, Pré-produção, Inspeção, Amostras, Produção, Booking e logística, Carregamento e documentos, Embarque, Desembaraço, Nota fiscal e transporte, Entrega e recebimento.

| Onde a compra está no Sankhya                                | Marco atual no portal                                                                                  | Marcos anteriores                                                            |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------- |
| 1100 Pre-order pendente                                      | Pedido novo                                                                                            | —                                                                            |
| 1101 Pedido de compra                                        | Contrato (assinado)                                                                                    | Feitos: Pedido novo; Certificação, Material de arte e Arte conforme o pedido |
| 1102 Marketing pendente                                      | Arte / Material de arte                                                                                | Pedido novo e Contrato feitos                                                |
| 1103 Check ETD/ETA pendente                                  | Pré-produção                                                                                           | Arte feita                                                                   |
| 1104 pendente, `STATUS_SHIPPING` 8 Aguardando aceite         | Sinal                                                                                                  |                                                                              |
| 1104 pendente, `STATUS_SHIPPING` 1 Produção ou vazio         | Produção                                                                                               | Sinal feito                                                                  |
| 1104 com `STATUS_QUALIDADE` Inspecao parcial ou Inspecionado | Inspeção (andamento ou feito)                                                                          |                                                                              |
| 1104 com parte embarcada (`QTD_ENTREGUE > 0`)                | **Embarque parcial** (D5): o pedido segue em Produção com o saldo e mostra o que já embarcou           |                                                                              |
| 1104 sem pendência (tudo embarcado)                          | Embarque (D7)                                                                                          | Produção e Inspeção feitos                                                   |
| Embarque 35 pendente (`STATUS_SHIPPING` 3 Embarcado)         | No embarque: Carregamento e documentos, faltando BL, invoice ou check list (D7; docs/SHIPPING_DOCS.md) | No pedido: Embarque                                                          |
| 1 Pré-nota pendente / `CANAL_ADUANEIRO` preenchido           | Desembaraço (Vermelho ou Cinza pausa; D8)                                                              | Carregamento e documentos feito                                              |
| `STATUS_RECEBIMENTO` Recebimento parcial                     | Nota fiscal e transporte, parcial                                                                      |                                                                              |
| `STATUS_RECEBIMENTO` Recebido, sem pendência na cadeia       | Entrega e recebimento feita, e o pedido se encerra                                                     | Todos feitos                                                                 |

Os marcos que só existem no portal (Certificação, Amostras, Booking) seguem as regras do portal. A carga não inventa conclusão para eles: marca feito só o que o Sankhya mostra que já passou, e o resto fica como item do portal a fazer.

### 5.2 Pendências para as pessoas

- Cada marco em andamento abre os itens do portal para quem faz, pela regra de sempre (docs/TURNS.md e Pendências).
- A pendência do item (saldo a embarcar, saldo a receber) aparece no pedido e no "Com quem está".
- **Pedidos que chegam pela carga inicial:** só os em andamento (411 em produção, 15 em marketing, 47 pre-orders, 1 em check ETD/ETA, 46 embarques e 4 pré-notas) ganham pendências. Os encerrados entram sem pendências.
- **"Aguardando definição"** (D11): os 1104 pendentes sem `STATUS_SHIPPING` (172) e as amostras 140 antigas pendentes (16) entram numa situação à parte. Ganham uma lista própria com exemplos dos dois casos, sem marco inventado, até a Wellmix dizer onde ficam.
- Até o go-live, a carga respeita a marca "em espera" (`held`, docs/SANKHYA.md "Histórico em espera"): não gera aviso por e-mail ou WhatsApp, mas os pedidos aparecem na situação real. Desde 21/12/2026 a carga não marca mais (decisões D2 e D12b do dono, docs/LIMPEZA_GO_LIVE.md).

## 6. Escrita: portal → Sankhya

### 6.1 O que já existe no código

| O que                           | Gatilho no portal                                                            | Serviço / tabela                                                                 | Volta para o portal                                                      | Proteções                                                                                                          |
| ------------------------------- | ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------- | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| Parceiro (fornecedor e cliente) | Gravar o cadastro (`syncSoon`) e cron diário                                 | `DatasetSP.save` em Parceiro (TGFPAR). Procura por CNPJ ou nome antes de incluir | `parties.sankhyaCode`, `sankhyaSyncedAt`                                 | Só com a execução ligada; registro em `process_events` (`sync:party:*`); erro tenta de novo na rodada seguinte     |
| Produto                         | Gravar ou aprovar o produto, cron                                            | `DatasetSP.save` em Produto (TGFPRO). Procura pelo REFFORN                       | `products.sankhyaCode`                                                   | Igual; produto aguardando aprovação não vai                                                                        |
| Itens do pedido                 | Mudou quantidade ou preço                                                    | `CACSP.incluirAlterarItemNota` (TGFITE)                                          | `orders.sankhyaSyncedAt`                                                 | Item removido no portal não é apagado no Sankhya, só avisado                                                       |
| Pedido assinado                 | As duas assinaturas                                                          | `CACSP.incluirNota` na TOP do pedido (`topOrder`), ou o NUNOTA que já existe     | `orders.sankhyaCode`, `erpNumber`, `erpSyncStatus`                       | Desligado = mock, e o número é informado à mão; não envia duas vezes                                               |
| Pedido da consulta (importação) | Tela de criação do pedido e "Enviar ao Sankhya de novo"                      | `CACSP.incluirNota` na 1101, pai e um filho por entrega (`buildImportNote`)      | `orders.sankhyaCode`, `sankhyaTrackId`, `purchaseRounds[]`               | Chave do portal na observação e conferência antes de incluir; nunca pela linha de cima (INQUIRY_ORDER.md, 13)      |
| Pre-order 1100 redirecionada    | O pedido novo da reposição já está no Sankhya, com todos os produtos da nota | Observação em `CabecalhoNota` e `CACSP.cancelarNota`                             | `process_events` (`order:sankhya_redirect`)                              | Só 1100 pendente e sem item desconhecido; erro não afeta o pedido; job diário tenta de novo (INQUIRY_ORDER.md, 19) |
| Regras de Processos             | Eventos: pedido assinado, cancelado, faturado; início e fim de cada marco    | Incluir nota, faturar para a TOP da regra, cancelar                              | NUNOTA novo em `orders.sankhyaCode`; `process_events` com antes e depois | Uma vez por evento e pedido; o marco é marcado antes de disparar; erro não derruba o fluxo                         |
| Ordem de venda                  | Confirmar a ordem                                                            | `CACSP.incluirNota` na `salesTop`                                                | `sales_orders.erpNumber`, `erpStatus`                                    | Sem a TOP ou desligado: pendente, número à mão; não tenta de novo sozinho                                          |

### 6.2 O que muda com o modelo novo

- **Avanço de etapa = faturar o documento pendente.** Quando o marco do portal que corresponde à próxima TOP conclui, a regra de Processos fatura o NUNOTA pendente para essa TOP. Por exemplo, Contrato concluído → 1101; Arte concluída → 1102.
  - O documento novo entra em `orders.sankhyaChain` e vira o `sankhyaCode`.
  - O de-para marco → TOP é a tabela da seção 5.1 lida ao contrário, e fica nas regras de Processos, editável pelo administrador.
- **Embarque:** montar o embarque no portal (itens e quantidades dos pedidos) fatura do 1104 para a 35 só as quantidades do embarque.
  - **A conferir com o técnico do Sankhya:** se o `SelecaoDocumentoSP.faturar` aceita quantidade parcial por item. Os dados mostram que o Sankhya faz isso (1.636 pedidos divididos). Se a API não aceitar, o embarque continua sendo montado no Sankhya e o portal só lê.
- **Cadastros:** não mudam (6.1).
- **O Sankhya manda nos campos que ele calcula:** TOP, recebimento, qualidade, canal, quantidade entregue. O portal nunca escreve neles; só lê.

### 6.3 Ações que dependem do Sankhya (nota fiscal, boleto)

| Ação                                | Hoje                                                                                           | Proposta                                                                                                                                                               |
| ----------------------------------- | ---------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Nota fiscal de entrada (importação) | Feita no Sankhya; o portal não acompanha                                                       | A leitura incremental traz a nota (37 ou 1201) e o `STATUS_RECEBIMENTO`. O passo do portal conclui sozinho                                                             |
| Nota fiscal de venda (DANFE)        | Registrada à mão no portal (`registerSalesInvoice`)                                            | Ler a nota 5 gerada a partir do pedido 3 (TGFVAR) e preencher o número e a data. O financeiro só confere                                                               |
| Boleto                              | Lido da TGFFIN (botão e cron diário). Gerar no Sankhya não existe; o portal avisa o financeiro | Continua: o financeiro gera no Sankhya, e o portal lê e destrava o pedido quando o boleto é pago. Gerar pelo portal depende do serviço do Sankhya, ainda não levantado |
| Faturamento do pedido               | Botão "Registrar faturamento" e a regra `order:invoiced`, sem TOP padrão                       | O de-para do faturamento entra na tabela da seção 5.1                                                                                                                  |

## 7. Sincronismo: como cada lado fica igual ao outro

**Hoje não existe** leitura de volta do status das notas depois de uma escrita (ver o levantamento da seção 6.1). A única volta real é a dos boletos. O modelo novo fecha essa lacuna assim:

1. **Leitura incremental a cada 15 minutos** (orientação do TI):
   - compra e venda pelo `DATA_ALTERACAO_PEDIDO >=` (última leitura − 5 min), em páginas de 4.000 por `NUNOTA, SEQUENCIA`, sem subconsulta no `IN`;
   - a página encolhe se a view demorar, como na cópia de análise;
   - cada documento alterado atualiza a cadeia, o item e o embarque;
   - a chave de cada registro é o NUNOTA e a cadeia, então ler de novo não duplica.
2. **Quem manda em cada campo:**
   - **Sankhya:** TOP e documento pendente, quantidades entregues e recebidas, recebimento, qualidade, canal, valores, notas e boletos;
   - **portal:** tarefas, documentos, conversas, responsáveis, aprovações e o que só existe no portal;
   - **conflito:** o lado dono do campo vence, e a mudança fica na auditoria.
3. **Escrita com confirmação.** Toda escrita do portal (faturar, incluir, cancelar):
   - fica em `process_events`;
   - na leitura seguinte, o portal confere se o documento novo apareceu na view;
   - se não apareceu em 2 leituras, abre uma pendência "Conferir no Sankhya" para o administrador.
4. **Conferência automática** a cada leitura e toda noite, com o resultado numa tela do administrador:
   - cada compra é um pedido só;
   - os totais de cada pedido (itens, quantidade, valor) batem com a view;
   - todo item pendente na view está pendente no portal, com o mesmo saldo;
   - as quantidades de cada embarque batem com a TGFVAR.
5. **Cadastros:** a carga completa traz o Sankhya para o portal, e a sincronização leva o portal ao Sankhya (`syncSince`, `sankhyaSyncedAt`). A marca `sankhyaSyncedAt` evita que o que acabou de vir do Sankhya volte para lá. O cadastro com envio pendente ao Sankhya (alterado no portal e ainda não enviado) fica protegido da carga até o envio passar (dono, 02/12/2026; docs/SANKHYA.md, "Cadastro com envio pendente fica protegido da carga").

### 7.1 O que atualiza sozinho e quando (02/12/2026)

A leitura incremental a cada 15 minutos (item 1) ainda não existe. O que existe é uma **rodada diária** que recarrega tudo, cadastros e depois pedidos, num estado só (`src/lib/services/sankhya-daily.ts`, `sankhya.ordersDaily`; docs/SANKHYA.md, "Rodada diária", com a regra de quem manda em cada campo dos cadastros).

| Do Sankhya para o portal                                                                                                               | Quando (Brasília)                                  | Quem começa                                                 | Se falhar                                                                                       |
| -------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- | ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Cadastros: condições de pagamento, locais, fornecedores, vendedores, clientes, produtos e linhas, produto × fornecedor, saldos, caixas | Todo dia, 03:00 (06:00 UTC); umas 2 horas          | Cron da Vercel `/api/jobs/sankhya-daily`, fase `registry`   | O cadastro que falha fica de fora, com aviso aos administradores; os outros e os pedidos seguem |
| Pedidos de compra: cópia das views, ensaio e carga (marcos, embarques, cancelados, reposição)                                          | Na mesma rodada, logo depois dos cadastros         | A própria rodada, fases `copy`, `projection` e `load` (9.6) | A rodada para na fase, com aviso; os pedidos ficam como estavam                                 |
| Fotos dos produtos                                                                                                                     | Todo dia, 08:00 (11:00 UTC)                        | `/api/jobs/reminders` → `scheduleImageRefresh`              | A passada parada há mais de 6 h recomeça no dia seguinte                                        |
| Base de vendas por cliente (`customer_sales_monthly`)                                                                                  | Todo dia, 01:40 (04:40 UTC)                        | Cron `/api/jobs/customer-sales`                             | docs/TRADE_COMERCIAL.md                                                                         |
| Boletos do cliente (`orders.customerCharges`)                                                                                          | Todo dia, 08:00, e o botão do financeiro           | `/api/jobs/reminders`                                       |                                                                                                 |
| Previsão de preço dos itens dos books fechados                                                                                         | De hora em hora, no minuto 17                      | Cron `/api/jobs/booking-forecasts`                          | Erro do Sankhya: de novo uma vez por dia                                                        |
| Listas do Cadastrar produto; transportadoras                                                                                           | Ao abrir a tela (cópia de 12 horas; de 30 minutos) | A tela                                                      |                                                                                                 |

| Do portal para o Sankhya                           | Quando                                                                                 |
| -------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Fornecedor, cliente e produto criados ou alterados | Logo depois de gravar; o que ficou pendente, todo dia às 08:00 (`/api/jobs/reminders`) |
| Pedido da consulta, entregas e pedido de amostras  | Na confirmação do pedido e quando cada filho nasce (docs/INQUIRY_ORDER.md)             |
| Produto do Cadastrar produto                       | No "Cadastrar produto" (docs/PRODUCT_REGISTRATION.md)                                  |

**Só à mão:** as Categorias do grupo (`product_families`, "Atualizar do Sankhya"), as cópias de venda para análise e o "Rodar agora" da rodada (Configurações → Sankhya → Carga do Sankhya).

O agendador de 30 segundos do Supabase (pg_cron `wellmix-sankhya-load`) é quem anda com a fila e com a rodada: chama `/api/jobs/sankhya-load` enquanto a fila está ativa ou a rodada está em `registry`, `copy`, `projection` ou `load` (docs/SANKHYA.md, "Carga no servidor").

## 8. Vendas

- **Ficam só como consulta**, como hoje: histórico do cliente, Análise e Painel comercial.
- **A base agregada** `customer_sales_monthly` continua.
- **A venda feita no portal** (oferta → ordem de venda) segue o docs/SALES_ORDERS.md: inclui o pedido de venda na `salesTop`, e a leitura incremental passa a trazer a nota 5 e o boleto.
- **Pré-venda à espera de mercadoria:** a ligação com a compra pelo produto (seção 3) pode virar a "demanda em espera" na Reposição. É uma decisão futura, não entra neste plano.

## 9. Plano de execução

Cada etapa é um PR com testes e E2E. Nada apaga dados até a etapa 5.

1. **Esquema aditivo:** os campos da seção 4.3. **Feito em 21/11/2026:** `orders.sankhyaChain`, `sankhyaChangedAt`, `sankhyaQuality`, `sankhyaInspectedAt`, `sankhyaReceipt`, `sankhyaReceivedAt`, `customsChannel`, `sankhyaImportProcesses`, `shipmentState` (`none`, `partial`, `shipped`) e `sankhyaSituation` (a situação do ensaio: `in_progress`, `awaiting_definition`, `closed`, `interrupted`, `legacy_path`); `order_items.shippedQty`, `receivedQty`, `pendingQty`; `containers.sankhyaCode` (com índice), `sankhyaChain`, `supplierId`. Todos opcionais; os pedidos do portal ficam com eles vazios.
2. **Pedido sem solicitação (D1):** `requestId` opcional e a revisão das leituras (seção 4.4). **Feito em 21/11/2026.**
3. **Carga de ensaio a partir da cópia já no banco** (`sankhya_stage_rows`), sem chamar o Sankhya. **Feita em 21/11/2026:**
   - `scripts/sankhya-projection.sql` monta, no próprio Postgres, um pedido por cadeia (a ponta de 1100 a 1104/1107) e um embarque por documento 35. Grava na tabela de ensaio `sankhya_projection` (apaga e refaz só ela) com situação, marco, estado do embarque, a cadeia de documentos, os itens com o que já embarcou (pela TGFVAR, `QTDATENDIDA`; o `QTD_ENTREGUE` não serve para isso) e o saldo, os status de recebimento, qualidade e canal e os embarques ligados;
   - a tela **Configurações → Sankhya → Pedidos do Sankhya (ensaio)** (`src/app/app/settings/sankhya/_orders.tsx`, só o administrador) mostra as contagens por situação, marco e motivo, a lista com busca por NUNOTA (de qualquer documento da cadeia) ou fornecedor e o detalhe de cada pedido e embarque;
   - para montar de novo depois de uma cópia nova das views, o Claude roda o script pela ferramenta do Supabase.

   **Resultado de 21/11/2026:**

   | Situação                      | Pedidos                                                                                                                                             |
   | ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
   | Em andamento                  | 366: Pedido novo 47, Arte 15, Pré-produção 1, Sinal 2, Produção 210 (135 com embarque parcial), Carregamento e documentos 88, Desembaraço 3         |
   | Encerrado                     | 2.139                                                                                                                                               |
   | Caminho antigo                | 11                                                                                                                                                  |
   | Interrompido no Sankhya (D12) | 2.125                                                                                                                                               |
   | Aguardando definição          | 1.382: 197 em produção sem `STATUS_SHIPPING`; 1.185 sem pendência e sem documento seguinte (1.046 em 1104, a maioria de 2024 e 2025, e 139 em 1103) |

   Embarques: 1.510, dos quais 48 em andamento (35 pendente ou pré-nota pendente). Montado na produção em 21/11/2026, 02:30 UTC.

   O encerramento vale quando tudo embarcou e nenhum embarque está aberto, mesmo sem a coluna de recebimento (212 pedidos têm os embarques fechados sem `STATUS_RECEBIMENTO`).

4. **Validação:** o dono e a Wellmix conferem o relatório e o de-para da seção 5.1.
5. **Limpeza (feita em 21/11/2026, a pedido do dono, sem cópia de segurança: "estão errados, ponto") e carga real.** Saíram de vez os 16.268 pedidos da carga antiga e tudo o que veio com eles: 185.457 itens, 161.448 etapas, 613.413 pendências, 50.875 marcos, 16.268 resumos, 27.809 títulos, as 16.268 solicitações da carga e os indicadores prontos. Antes, foi conferido que nenhuma outra tabela (documentos, conversas, avisos, auditoria, estoque, containers e as demais 40 que apontam para pedido) tinha algo ligado a eles. Ficaram as 3 solicitações feitas no portal, todos os cadastros e a cópia das views. A carga antiga ("Histórico de pedidos", entidade `orders` da Carga do Sankhya, e o "Gravar no portal" da amostra) ficou **desligada** (chave `sankhya.legacyOrders`; só os testes da regra antiga a ligam), para os pedidos errados não voltarem. A carga real está no código desde 21/11/2026 e roda pelo administrador em Configurações → Sankhya → Pedidos do Sankhya (ensaio), quadro **Carga no portal** ("Carregar os pedidos no portal"; a tela segue sozinha em passos de até 35 s). Regras (`src/lib/integrations/sankhya-orders-plan.ts`, gravação em `src/lib/services/sankhya-orders-load.ts`, teste `tests/unit/sankhya-orders-load.test.ts`):
   - lê o ensaio (`sankhya_projection`) e, da cópia dos cabeçalhos, a empresa compradora (`CODEMP`); não chama o Sankhya;
   - um pedido por cadeia, com id fixo `snk-<NUNOTA da ponta>` (rodar de novo atualiza, sem duplicar), sem solicitação de cliente (D1); cliente = a empresa Wellmix que compra (`EMP-<CODEMP>`; a que falta ganha o cadastro "Empresa N (Sankhya)"); fornecedor pelo código do Sankhya (tipo fornecedor; sem cadastro, o pedido é pulado e o motivo aparece no quadro); `sankhyaCode` = NUNOTA da ponta, `erpNumber` = NUMNOTA (ou o NUNOTA), moeda pelo texto do Sankhya ("USD - DOLAR" e "RMB PARA US$" = USD), cadeia, recebimento, qualidade, canal, embarque e situação nos campos da seção 4.3;
   - itens `snk-<NUNOTA>-<SEQUENCIA>` com o produto pelo código, preço, embarcado (`shippedQty`), saldo (`pendingQty`) e, no recebido, `receivedQty`;
   - **em andamento:** os itens do portal (pendências) pela regra de sempre, com os marcos anteriores ao marco do ensaio feitos, menos, antes do embarque, os que só o portal tem (Certificação, Amostras, Booking) e a Inspeção, feita só com `STATUS_QUALIDADE` "Inspecionado"; com a carga já embarcada (Carregamento em diante), tudo o que vem antes fica feito (correção de 21/11/2026: na primeira carga, 91 pedidos já embarcados apareciam em Inspeção ou Booking). Rodar a carga de novo avança os marcos dos pedidos já carregados (só marca feito o que está pendente, nunca reabre). Os marcos que andam pelos passos do embarque e do desembaraço (`import_steps`: Booking, documentos de carga, desembaraço, nota) também: a carga grava como validados os passos dos marcos que já passaram, só os que não existem (correção de 21/11/2026: na segunda carga, os 91 pedidos embarcados paravam em Booking, que não tem pendência e só conclui pelo passo); canal Vermelho ou Cinza pausa o pedido (`pauseReason` `channel_red`/`channel_grey`, D8); com o histórico em espera, só as pendências entram com `held` (sem avisos até o go-live); o pedido nunca, para aparecer em Pedidos e nos Overviews na situação real (correção de 21/11/2026: na carga por track os 6.256 pedidos entraram em espera e sumiram das listas; a marca foi tirada dos pedidos no banco);
   - **encerrado, interrompido (D12) e caminho antigo:** situação Encerrado (`CLOSED`), data do recebimento, da última mudança ou do pedido, sem pendências; **aguardando definição** (D11): aberto, sem marco e sem pendências;
   - um embarque (container) por documento 35 (o item que o Sankhya divide em duas linhas do 35 é somado numa só; correção de 21/11/2026, 3 embarques; o 35 que sai de um documento do meio da cadeia, como o 1104 que depois virou 1107, vai para o pedido da ponta. As compras de 2020 a 2022 pelo caminho 117 → 33 → 30 → 35 entram como histórico encerrado (dono, 21/11/2026: "traga como histórico encerrado"): um pedido por documento 30 (399, com a cadeia 117/33 e os 8.452 itens do 30), situação Encerrado, sem pendências, e as 2 ainda pendentes no Sankhya (112067 e 112069) com a marca `pendingInSankhya` no ensaio; os 10 que saem da cadeia nova (1103 → 30) seguem como "Caminho antigo" e recebem as linhas dos embarques do 30 seguinte. Ficam de fora só as amostras 140 (4 documentos) e a 94 (1)), id `snk-35-<NUNOTA>`, com a situação (em carregamento, embarcado, no desembaraço ou encerrado), ETD, ETA, fornecedor e o que cada pedido leva (`container_items` por item, com as caixas pela proporção do item);
   - no fim, começa a reconstrução dos resumos (o job da madrugada termina o que faltar).
6. **Leitura incremental de 15 minutos** e a conferência automática.
7. **Escrita do avanço de etapa** (regras de Processos com o de-para marco → TOP), testada primeiro no modo simulado e depois ligada.
8. **Nota de venda e nota de entrada** pela leitura (seção 6.3).

## 9.1 TRACK_ID: o código do pedido (21/11/2026)

O técnico do Sankhya acrescentou às views de compra o `TRACK_ID` (`TGFCAB.AD_TRACKID`), o número que segue o pedido de importação do começo ao fim. O que ele conferiu está em docs/SANKHYA_TRACK_ID.md. **Um pedido do portal = um `TRACK_ID`; a NUNOTA é só a etapa.**

Situação da primeira carga (21/11/2026, 16:24): 6.422 pedidos (6.023 das cadeias 1100 → 1104 e 399 das compras 33 → 30), 86.081 itens, 1.510 embarques com 38.306 linhas (5 embarques sem linha: amostras 140 e a 94). Os 366 em andamento estão no marco certo: 88 em Carregamento, 3 em Desembaraço, 129 em Inspeção, 82 em Booking, 15 em Arte e 47 em Pedido novo. Essa carga usou a cadeia da TGFVAR, porque a cópia das views (20/11, 23:53) é de antes do track.

O que o track muda:

1. **Chave do pedido:** o track, no lugar da ponta da cadeia. Da 1002 à 1104 o track passa igual em 100% das ligações. A cadeia que usamos dá o mesmo pedido quando as etapas estão ligadas. A diferença aparece nos 58 tracks com 2 a 5 documentos 1104 (o mesmo pedido dividido), que a carga atual separa em pedidos diferentes.
2. **Etapa e embarque pela view:** a CAB traz `ETAPA_PREORDER` … `ETAPA_PRODUCAO` (S/N) e `ETAPA_EMBARQUE`, `ETAPA_PRENOTA` e `ETAPA_ENTRADA` (N/P/S), somando todas as 1104 do track. Isso substitui o que hoje sai do `STATUS_SHIPPING` e da soma da TGFVAR.
3. **Embarque por item:** no 35, na pré-nota e na entrada, o track vem no item (`VW_AD_PEDCOMPRA_ITEM_WELL.TRACK_ID`). Assim cada linha do embarque cai direto no pedido, sem subir a TGFVAR.
4. **As perguntas dos três casos:**
   - "Aguardando definição", 1104 pendente sem `STATUS_SHIPPING`: passa a ser lida pelas etapas da view.
   - "Sem documento seguinte": o track mostra se outra 1104 do mesmo pedido seguiu.
   - "Interrompido": o track mostra se o pedido continuou em outro documento.
   - O que ainda sobrar sem explicação vira pergunta com o track.
   - Os "gêmeos" de mesmo fornecedor, valor e quantidade têm tracks diferentes: são pedidos separados até a Wellmix dizer que algum foi relançamento.
5. **Cotação 1002 e amostras 1003 e 140** têm track: é por ele que se ligam ao pedido (D10).

Passos:

1. O dono copia, na Carga do Sankhya, **"Análise: TRACK_ID de cada documento de compra"**: NUNOTA, TOP e `AD_TRACKID` direto da TGFCAB, nas TOPs 1002, 1003, 140, 1100 a 1107, 117, 33 e 30 (entidade `stagePurchaseTracks`, conjunto `purchaseTracks`). A view do cabeçalho com as etapas por track ficou lenta demais para copiar inteira (21/11/2026: a cópia chegou à página mínima de 100 linhas e nenhuma passou dos 25 s). O resto da view já está na cópia de 20/11. As etapas e o track dos itens do embarque saem da cópia, pela TGFVAR até a 1104, como no documento do técnico.
2. Conferir no banco os números do documento do técnico (tracks por TOP, ligações com o mesmo track, tracks com mais de uma 1104, embarques com vários tracks) e quanto cada um dos três casos muda.
3. Refazer o ensaio por track (um pedido por track das TOPs 1100 a 1104, etapas pela view, embarques pelo track do item) e mostrar ao dono o antes e depois.
4. Com o dono de acordo, a carga grava por track. Os pedidos da carga de 21/11 (todos em espera, sem trabalho no portal) dão lugar aos pedidos por track, e as compras 33 → 30 sem track seguem como estão.

### 9.2 O que a cópia do track mostrou (21/11/2026, 19:44)

A cópia de `purchaseTracks` trouxe 23.620 documentos em 5 segundos, e os números batem com os do técnico:

- **Mesmo track entre as etapas:** em todas as ligações, sem diferença: 1002 → 1100 (766), 1100 → 1101 (4.475), 1101 → 1102 (3.891), 1102 → 1103 (3.614), 1103 → 1104 (3.521) e 1100 → 1104 (47).
- **Pedidos divididos:** 58 tracks com mais de uma 1104.
- **Compras antigas:** 33 e 30 também têm track (390 e 395).
- **Sem track:** 9 de 43 das 1003 e a única 1107.

Os 6.422 pedidos da carga são 6.240 tracks. 182 pedidos são parte de um pedido que já está em outra linha.

O que o track resolve nos três casos (pedidos da carga cujo track tem outro pedido):

| Caso                                          | Pedidos | Com outro pedido no mesmo track      | Sem outro documento no track |
| --------------------------------------------- | ------- | ------------------------------------ | ---------------------------- |
| Interrompido (1100, 1101, 1102 sem pendência) | 2.125   | 110 (48 chegam a uma 1104)           | 2.015                        |
| Sem documento seguinte (1103, 1104)           | 1.185   | 113 (41 com a outra parte encerrada) | 1.072                        |
| 1104 pendente sem `STATUS_SHIPPING`           | 197     | 6                                    | 191                          |

O track junta as partes de um mesmo pedido e confirma que os "gêmeos" são pedidos diferentes. Mas a maior parte dos três casos é de tracks que pararam ali mesmo, sem outro documento. O track não explica por que pararam. Essa resposta continua com a Wellmix, agora com o número do track.

### 9.3 Carga por TRACK_ID (dono, 21/11/2026: "pode apagar tudo e refazer por track")

- **Ensaio:** `scripts/sankhya-projection.sql` ganhou a junção por track, um comando no fim do script.
  - As pontas de cadeia do mesmo track viram um pedido só. A chave é o track; sem track, "-NUNOTA".
  - A situação vem da ponta mais adiantada: em andamento, depois encerrado, depois aguardando definição, depois interrompido.
  - Os itens vêm das pontas que valem. A interrompida só conta se o track inteiro parou.
  - A cadeia lista todos os documentos do track (cópia `purchaseTracks`), e os embarques levam o track de cada pedido.
  - Os 10 documentos 30 que vêm da cadeia nova entram pelo track deles. O "Caminho antigo" do 1103 some na junção.
  - Prévia de 21/11: 6.256 pedidos por track, vindos de 6.422 pontas de cadeia:

    | Situação             | Pedidos |
    | -------------------- | ------- |
    | Em andamento         | 366     |
    | Encerrado            | 2.543   |
    | Interrompido         | 2.040   |
    | Aguardando definição | 1.306   |
    | Caminho antigo       | 1       |

- **Carga:**
  - O pedido tem o id `snk-t<track>` e o campo novo `orders.sankhyaTrackId`, com índice.
  - O `sankhyaCode` e o `erpNumber` são os da ponta principal.
  - O item tem o id `snk-t<track>-<NUNOTA>-<SEQUENCIA>`, porque o track junta mais de um documento.
  - A linha do embarque cai no pedido pelo track do documento de origem. Se esse documento não tiver o item, ela vai para o item da ponta principal com a mesma sequência.
- **Duas rodadas ao mesmo tempo** (aba fechada com a rodada ainda no servidor e "Continuar" de novo; 21/11/2026, "duplicate key … snk-t46553"): a carga ganhou uma trava (`lockUntil` no andamento, o tempo do passo mais 30 s), e o pedido que outra rodada já gravou segue como atualização em vez de erro.
- **Número = TRACK_ID (D14):** a carga grava `orders.number` = track (sem track, o NUNOTA da ponta), também nos pedidos já gravados. No banco, em 21/11/2026, os 6.256 pedidos foram renumerados assim (6.240 pelo track e 16 pelo NUNOTA), e o contador `order_number` foi para 10.000.000.
- **Limpeza da carga de 21/11:** `scripts/sankhya-orders-reset.sql` apaga os pedidos `snk-…`, os embarques `snk-35-…` e tudo o que aponta para eles, nas 36 tabelas com `orderId`, e zera o andamento da carga. Os pedidos do portal, os cadastros e a cópia das views ficam.

### 9.4 De-para aprovado e a 1100 como reposição (dono, 21/11/2026: "Aprovado, pode seguir com a tabela e a reposição")

Substitui a tabela da seção 5.1. Cada pedido fica na linha mais adiantada que já aconteceu. "Hoje" é a data da carga. A regra fica em `trackMilestone` e `trackSituation` (`src/lib/integrations/sankhya-orders-plan.ts`), e o ensaio (`scripts/sankhya-projection.sql`) mostra a mesma tabela, sem as datas.

| #   | Situação no Sankhya                                                | Marco no portal                                                                |
| --- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------ |
| 1   | 1100 pendente                                                      | Não é pedido: **reposição aberta** (`/app/replenishment`)                      |
| 2   | 1101 pendente                                                      | Pedido novo                                                                    |
| 3   | 1102 pendente                                                      | Arte                                                                           |
| 4   | 1103 pendente                                                      | Revisão (marco Contrato, antes da assinatura)                                  |
| 5   | 1104 pendente, `STATUS_SHIPPING` 8                                 | Sinal                                                                          |
| 6   | 1104 pendente, `STATUS_SHIPPING` 1 ou vazio, sem inspeção          | Produção                                                                       |
| 7   | 1104 com `STATUS_QUALIDADE` "Inspeção parcial"                     | Inspeção                                                                       |
| 8   | 1104 "Inspecionado" ou com `DATA_INSPECAO`                         | Booking                                                                        |
| 9   | Como 8, nada embarcado e o ETD da 1104 passou há no máximo 30 dias | Embarque (o 35 sai uns 14 dias depois do navio)                                |
| 10  | 1104 sem pendência, embarque 35 aberto, ETA do 35 no futuro        | Embarque, com os documentos de carga a conferir                                |
| 11  | Hoje ≥ ETA do 35, pré-nota pendente ou canal preenchido            | Desembaraço (Vermelho ou Cinza pausa)                                          |
| 12  | Pré-nota emitida, 35 ainda pendente                                | Nota fiscal e transporte; a previsão é o ETA da 1104 (`sankhyaRefs.ETA_FINAL`) |
| 13  | `STATUS_RECEBIMENTO` "Recebimento parcial"                         | Entrega e recebimento, parcial                                                 |
| 14  | Recebido e nada pendente no track                                  | Encerrado                                                                      |

- **Linha 9, cuidado com o ETD velho:** o ETD da 1104 não é atualizado (61 dos 99 pedidos pendentes sem inspeção tinham o ETD no passado). Por isso a linha 9 vale só para pedido inspecionado, sem nada embarcado e com o ETD de até 30 dias atrás. ETD mais antigo fica em Booking.
- **Vários embarques:** com a 1104 sem pendência, o pedido fica no marco do embarque aberto menos adiantado. Com a 1104 pendente e parte embarcada, o marco segue as linhas 5 a 9, com o selo "Embarque parcial".
- **Caso 1:** a 1104 pendente sem `STATUS_SHIPPING` (191 pedidos) e a 1101 pendente entram em andamento pelas linhas 2 e 6 a 9. Na carga seguinte, quem estava em "Aguardando definição" ganha as pendências do portal.
- **Inspeção feita:** conta o "Inspecionado", ou a `DATA_INSPECAO` preenchida fora da "Inspeção parcial" (22/11/2026: na parcial a data já vem preenchida, e 142 pedidos tinham ficado em Booking por isso).
- A carga nunca reabre o que foi feito no portal. O que ela mesma deu como feito e o de-para diz que ainda não passou volta a pendente, assim como os passos que ela validou (22/11/2026, para corrigir as cargas anteriores).
- **1100 → reposição:** é uma reposição por item, para o Estoque Wellmix, com id `snk-r<track>-<NUNOTA>-<SEQUENCIA>`, número = TRACK_ID e data desejada = `DATA_PEDIDO` da 1100.
  - Pendente no Sankhya (47 tracks): fica aberta (`REQUESTED`) na fila de `/app/replenishment`.
  - Sem pendência (1.058): é Pre-order reprovada e **não entra no portal** (dono, 22/11/2026: "nem deveriam ser carregadas"). A carga apaga a reposição que uma rodada anterior gravou, se ela não andou no portal.
  - O pedido `snk-t<track>` de cargas anteriores sai, com itens, pendências, marcos, passos, resumo e eventos.
  - Rodar de novo atualiza a situação enquanto a reposição não andou no portal.
  - Na primeira carga (22/11/2026) a retirada um a um passou do tempo da página no bloco com muitos pedidos de 1100. Os 1.082 pedidos foram tirados direto no banco, e a retirada passou a ser em paralelo.
  - No mesmo dia, as 1100 com centenas de itens (até 919; 22.597 itens nas 1.105) também passavam do tempo, gravadas uma a uma. As reposições novas passaram a ser gravadas em lote, e as que já existem só são regravadas se o Sankhya mudou.
  - Ainda em 22/11, perto do fim, blocos de 10 pedidos em andamento, cada um com as pendências a criar, passavam dos 60 s. Como o andamento só era salvo no fim do bloco, o bloco era refeito a cada "Continuar". Agora o passo para no pedido em que o prazo vence e salva até ali.
  - Quando a 1100 passar a 1101 no Sankhya, ela vira pedido com o mesmo track. Isso entra no sincronismo de 15 minutos (seção 7, ainda por fazer).

### 9.5 Respostas do técnico: confirmado × rascunho, cancelados, TOP 32 e STATUS_SHIPPING (23/11/2026)

Conferido pelo técnico na produção do Sankhya, sobre 12 tracks de exemplo e os dois com `STATUS_SHIPPING` 8.

- **Etapa do track = último documento confirmado** (`STATUS_NOTA = L`). O documento com `A` é rascunho da etapa seguinte e não conta como etapa atingida.
- **Sem pendência e sem documento seguinte = encerrado no meio do processo (cancelado)**, em qualquer etapa (1100 a 1104). O Sankhya não tem campo de cancelamento nem motivo. Dono, 23/11/2026: esses **não entram no portal**, como as 1100 reprovadas. No ensaio ficam como "Interrompido", e a carga tira o pedido que uma rodada anterior gravou (`isCancelledTrack`, contador `cancelledTracks`).
- **Exceção, a TOP 32 (Pré-venda INV +):** a 1104 sem embarque cujo track tem um documento 32 seguiu por outro caminho (entrada direta, sem ligação na TGFVAR). Entra no portal como **encerrado**, com `reason = direct_entry` e o documento em `directEntry`. Por isso a cópia `purchaseTracks` passou a trazer a TOP 32. Volume do técnico: 916 tracks com 1104 confirmada, sem pendência e sem embarque; 272 com TOP 32 e 644 sem nada depois.
- **1104 pendente ainda em rascunho (`A`):** a etapa atingida é a 1103, então o marco é Contrato, a não ser que a inspeção já tenha acontecido.
- "Aguardando definição" deixa de existir na prática: todos os casos viraram andamento, encerrado ou cancelado.

**STATUS_SHIPPING** (`AD_STATUSSHIPPING`, lista do cabeçalho marcada à mão; vazio = ninguém marcou):

| Valor | Significado                  | Uso no portal                                                            |
| ----- | ---------------------------- | ------------------------------------------------------------------------ |
| 1     | Produção                     | Segue os eventos (inspeção, ETD)                                         |
| 2     | Inspeção                     | Segue os eventos (no portal o pedido em produção já aparece em Inspeção) |
| 3     | Embarcado                    | No embarque 35: container embarcado                                      |
| 4     | Registro                     | Não muda o marco (só 34 embarques de 2020)                               |
| 5     | Outras Despesas              | Não muda o marco (sem uso)                                               |
| 6     | Finalizado                   | Não muda o marco (10 embarques)                                          |
| 7     | Aguardando Documento Final   | Não muda o marco (sem uso)                                               |
| 8     | Aguardando Aceite Fornecedor | 1104 pendente sem inspeção: Sinal (o aceite e o sinal andam juntos)      |
| 9     | Compra Programada            | Não muda o marco (1 track de 2021)                                       |
| 10    | Booking solicitado           | Adianta o marco para Booking                                             |
| 11    | Aguardando embarque          | Adianta o marco para Carregamento e documentos                           |

**O status não segue a ordem dos números nem acompanha o pedido.** Na cópia de 20/11/2026, das 3.692 notas 1104: 2.715 estão vazias, 967 com 1, 6 com 3, 2 com 8, 1 com 9 e 1 com 10; nenhuma com 2, 7 ou 11. Das 955 com "1 Produção", 330 já estão "Inspecionado" e 745 já receberam a carga, ou seja, o campo fica parado no primeiro valor. Nos embarques 35, 1.450 de 1.510 estão com 3. Por isso o marco continua saindo dos documentos e dos eventos (inspeção, ETD, ETA, pré-nota, recebimento), e o status só entra quando marca algo à frente deles (10 e 11) ou no 8.

- **Tracks 116371 e 117616 (8):** 1104 confirmada, aguardando o aceite do fornecedor, sem embarque. O 116371 já está "Inspecionado", então o 8 perde para a inspeção e ele fica em Booking; o 117616 fica em Sinal.

### 9.8 Pedidos do Sankhya fora do portal (dono, 15/12/2026; vale por cima de 9.3 a 9.6)

O Sankhya deixou de marcar a etapa do pedido pela TOP: a situação vai para um campo próprio. Sem o de-para dessa situação com os marcos do portal, a carga de 9.4 e 9.5 (etapa = último documento confirmado) não serve mais. Até o de-para existir:

- os pedidos que a carga criou (id `snk-…`, 3.327 em 15/12/2026) e o que pende deles (resumo, marcos, itens, pendências, containers `snk-35-…` e itens de container) somem das listas do portal: Pedidos, Pendências, painéis, lembretes, contagens. **Nada é apagado.** A regra fica na camada de dados (`CachedStore`, `hidesSankhyaLoad`/`isLoadRow` em `src/lib/sankhya-origin.ts`), e desde 24/12/2026 (dono) **é o banco que tira essas linhas das listas**, na própria consulta (`withoutLoadParams`): antes o portal lia os 3.409 pedidos e descartava 3.327 a cada lista. Tabela nova presa ao pedido entra em `LOAD_COLUMNS`, com a coluna que a liga a ele. Na mesma data (dono), o pedido oculto deixou de **abrir pelo endereço**: a leitura pelo id, ou de linhas filtradas por `id`, `orderId` ou `containerId`, responde que ele não existe, e com ela a tela do pedido, os arquivos e as ações (antes, quem tinha o endereço ainda abria). Só a carga, a limpeza e a rotina que as confere veem, com `includeSankhyaLoad`; a rotina dos resumos pula esses pedidos (`isHiddenLoadOrder`), para não apagar o resumo de um pedido que está só escondido. Com `SANKHYA_LOAD_ORDERS=on` tudo volta a aparecer;
- a rodada diária (9.6) fecha depois dos cadastros, sem copiar as views de compra, refazer o ensaio nem carregar pedidos; o "Carregar" da carga dos pedidos não roda e diz por quê (`LOAD_PAUSED_REASON`);
- as reposições vindas da Pre-order 1100 (`snk-r…`, Reposição) ficam como a última carga as deixou, sem atualização;
- os pedidos criados no portal (Consulta → Criar pedido) seguem: vão ao Sankhya na TOP 1100 (docs/INQUIRY_ORDER.md, seção 15).

Para voltar (com o de-para pronto e a carga refeita): a variável `SANKHYA_LOAD_ORDERS=on` na Vercel liga de novo a carga e mostra os pedidos; os testes da carga ligam assim.

## 10. Em aberto

1. Confirmação da Wellmix do de-para da seção 5.1 (D7). Até lá vale a proposta, validada na tela com casos reais.
2. Confirmação de D8 (canal) e de D9 (embarque parcial pela API, na primeira escrita).
3. Gerar boleto pelo portal: existe serviço no Sankhya para isso? (Em verificação com a Wellmix.)
4. Os 1.046 pedidos em 1104 sem pendência e sem documento seguinte (nem embarque nem recebimento), quase todos de 2024 e 2025: foram cancelados, desmembrados ou embarcados por outro caminho? Estão em "Aguardando definição" na tela de ensaio.

## 9.6 Carga diária automática dos pedidos (dono, 30/11/2026)

Até aqui, pôr cada pedido no marco de hoje pedia três coisas feitas à mão:
copiar as views de compra (Configurações → Sankhya → Carga do Sankhya), montar
o ensaio (`scripts/sankhya-projection.sql`, rodado no banco a pedido) e
carregar os pedidos (Configurações → Sankhya → Pedidos do Sankhya, "Carregar
os pedidos no portal"). O dono pediu a carga sozinha, todo dia.

**Todo dia**, a rodada diária do Sankhya
(`src/lib/services/sankhya-daily.ts`, estado em `sankhya.ordersDaily`) passa
por estas fases, depois da fase dos cadastros:

| Fase         | O que faz                                                                                                                               |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------- |
| `copy`       | Recomeça e copia as quatro cópias de compra (`stagePurchaseHeaders`, `Items`, `Links`, `Tracks`) pela fila da carga no servidor         |
| `projection` | O banco refaz o ensaio: `sankhya_projection_start()` agenda no pg_cron uma execução de `sankhya_projection_refresh()` (o SQL do script) |
| `load`       | A carga dos pedidos no portal (`runOrdersLoadStep`), em passos, com as regras da seção 9 (marcos, embarques, cancelados, reposição)     |

**Encadeada com os cadastros (02/12/2026).** De 30/11 a 02/12/2026 a rodada
só tinha os pedidos e começava às 06:10 UTC, pelo cron
`/api/jobs/sankhya-orders` (arquivo `sankhya-orders-daily.ts`). Agora o cron
da Vercel chama `/api/jobs/sankhya-daily` às **06:00 UTC (03:00 em
Brasília)**: a rodada começa pela fase `registry`, que recarrega os cadastros
(fornecedores, clientes, produtos, produto × fornecedor, vendedores,
condições, locais, saldos e caixas; docs/SANKHYA.md, "Rodada diária"), e as
fases dos pedidos vêm logo depois, no mesmo estado. Assim as duas nunca
disputam a fila (antes, uma carga de cadastros ainda rodando às 06:10 deixava
o dia sem carga de pedidos: a rodada devolvia `busy`), e o pedido novo já
encontra o fornecedor e o produto criados no Sankhya no mesmo dia. Um
cadastro que falha não segura os pedidos. A rota `/api/jobs/sankhya-orders`
(rodada só com os pedidos, para chamar à mão) saiu em 03/12/2026, na limpeza
da integração (docs/SANKHYA.md, "Limpeza da integração"), junto com a aba
Pedidos (ensaio) da tela: a carga dos pedidos ficou na aba Carga.

Quem anda com a rodada é o agendador de 30 segundos que já move a fila
(`/api/jobs/sankhya-load`): depois da rodada da fila, ele chama
`tickSankhyaDaily`.
O agendador do Supabase precisa chamar também com a rodada em andamento
(`sankhya.ordersDaily` em `registry`, `copy`, `projection` ou `load`; docs/SANKHYA.md,
"Carga no servidor"). Até 02/12/2026 ele só chamava com a fila ativa: a
rodada parava depois da cópia e a falha não era avisada. A primeira rodada
(01/12/2026) parou na cópia dos cabeçalhos: a view
`VW_AD_PEDCOMPRA_CAB_WELL` não devolveu 100 linhas em 25 s (a última cópia
completa dela é de 20/11/2026).

A sincronização do portal para o Sankhya (`listPendingSync`) não reescreve
os itens dos pedidos que vieram desta carga (id `snk-…`): eles são espelho
do ERP.

Ela também não inclui o produto da Consulta que ainda não tem código do
Sankhya (o do Cadastrar produto, ligado a um item em
`supplier_requests.productId`; `sentByRegistration`): o SKU dele nasce na
inclusão feita pela tela de cadastro, e a inclusão genérica, que procura o
produto pelo SKU depois de gravar, incluiria outro a cada rodada. O produto
do "Novo produto" segue na inclusão genérica, como antes.

**Pedidos que o portal incluiu no Sankhya** (02/12/2026;
docs/INQUIRY_ORDER.md, seção 13.2): a carga não cria outro pedido para eles.
Reconhece o pedido do portal pelo TRACK_ID e, enquanto o track não foi lido,
pelo NUNOTA: o do pedido e o de cada entrega da programação, comparados com
todos os documentos do track (`trackDocuments`). Reconhecido pelo NUNOTA, o
track do ensaio é gravado no pedido do portal. Antes de a carga começar, a
rodada relê no Sankhya os tracks que faltam (`refreshPortalTracks`); se essa
leitura falha, a carga segue, porque o NUNOTA já protege. A consulta dos
pedidos do portal não tem mais `.catch`: se ela falha, o passo falha e a
rodada para, em vez de carregar sem a proteção. O `snk-t<track>` que uma carga
antiga tenha criado para um pedido do portal aparece em "pulados" e não é
apagado sozinho.

Travas:

- não começa por cima de uma carga ligada à mão (fila do servidor ativa ou a
  carga dos pedidos em andamento pela tela), nem de outra rodada do dia;
- a cópia que não termina (falhas seguidas no Sankhya, ou parada à mão)
  **para a rodada**: o ensaio nunca é refeito sobre uma cópia pela metade, e
  os pedidos ficam como estavam;
- o ensaio tem 30 minutos e a rodada inteira 10 horas (eram 8, só com os
  pedidos); passou, para;
- quando para, os administradores recebem o aviso no portal e a tela mostra
  a fase e o erro.

Na tela (Configurações → Sankhya → Pedidos do Sankhya, quadro "Carga no
portal"): a linha **Carga diária automática**, com a fase, o início, o erro e
a última rodada completa. Os botões da carga à mão continuam. A rodada
inteira (cadastros, pedidos e o "Rodar agora") aparece em Carga do Sankhya,
quadro "Rodada diária automática".

As funções do banco ficam em `supabase/sankhya-projection-fn.sql`, gerado de
`scripts/sankhya-projection.sql` por `node scripts/sankhya-projection-fn.mjs`.
Mudou o SQL do ensaio: gerar de novo e aplicar no Supabase. Só no Supabase
(no modo memória a rodada não começa).

É esta carga que aplica a regra da Inspeção de docs/INSPECTION_SHEET.md, 6.5:
o pedido que o Sankhya pôs no Booking em diante (ou "Inspecionado") tem a
Inspeção concluída e o relatório por produto dispensado.

### 9.7 A view do cabeçalho de compra: lenta (teste de 02/12/2026)

A cópia do cabeçalho (`VW_AD_PEDCOMPRA_CAB_WELL`) não completa desde 20/11/2026
à noite, e por isso a rodada diária dos pedidos para na fase `copy`. O dono
pediu o teste com página menor que 100 linhas (02/12/2026, em produção, só a
cópia do cabeçalho):

| Página     | Resultado                                                        |
| ---------- | ---------------------------------------------------------------- |
| 100 linhas | Estoura os 25 s da chamada (as rodadas de 01/12 e 02/12)         |
| 50 linhas  | Estoura os 25 s (duas chamadas, as duas)                         |
| 10 linhas  | A primeira página passou em 24 s; as quatro seguintes estouraram |

São cerca de 2,4 s por linha: os 28.908 cabeçalhos levariam umas 19 horas.
Diminuir a página não resolve, e o piso (`MIN_PAGE`) ficou em 100.

**Correção (02/12/2026, resposta do técnico):** a view **não mudou** desde
22/11/2026; `ETD`, `ETA`, `STATUS_SHIPPING` e os dois portos continuam nela
(93 colunas). A conclusão anterior veio de as 10 linhas serem pedidos antigos
com essas colunas em branco, e a cópia não grava as colunas nulas
(`stageRow`). A conferência das colunas (`STAGE_REQUIRED_COLUMNS`,
`missingStageColumns`) fica: usa a lista de colunas que o Sankhya devolve, não
as linhas.

O que pesa, segundo o técnico, são as colunas de etapa (`ETAPA_*`,
`TRACK_ID`, `QTD_TRACKS`) e as somas dos itens: cerca de 20 s por 1.000
linhas cada grupo, e as outras colunas cerca de 2 s. Por isso a cópia do
cabeçalho deixou o `SELECT *` e lê só as colunas que o ensaio e a carga usam
(`PURCHASE_HEADER_COLUMNS` em `src/lib/integrations/sankhya-stage.ts`; o
track continua vindo da TGFCAB, `purchaseTracks`). Coluna nova que o ensaio
passe a ler entra nessa lista. Se ainda estourar, mandar ao técnico o SELECT
e a mensagem de erro.
