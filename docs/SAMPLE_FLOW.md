# Amostras depois da inspeção e fotos reais

## A regra que vale hoje

No pedido de amostras, o passo Amostra tem três blocos (dados e data da retirada, produtos aprovados, caixas por modal) e o envio segue pelo Booking e pelo embarque. A divisão 4 e 1 num pedido só, o rastreio à mão e a entrega pela agência são do desenho antigo.

Em caso de conflito, vale a decisão mais nova; entre os itens abaixo, a de cima.

- **O Booking só com a amostra validada** (dono, 24/12/2026: "só podem entrar para o booking depois da amostra ser validada"): a amostra normal e a emergencial só entram na Solicitação de Container e no Booking com a retirada (`samples_picked`) fechada, o que acontece sozinho quando a Wellmix (ou o GP do book) aprovou a amostra de **todos os produtos** e disse Sim aos dados e às caixas. Até lá o marco Booking espera a Amostra (`sampleHoldsBooking`, `samplesToValidate`). Validada, a emergencial ganha na hora a solicitação aérea e a normal entra na fila. O que entrou antes, sem resposta do agente, volta: a solicitação é cancelada e nasce outra depois da validação (`returnEarlySamples`). Os recebimentos, as fotos reais e a devolução vêm depois do embarque e não seguram.
- **A primeira inspeção abre a Amostra, e só nos pedidos de amostras** (dono, 23/12/2026): aprovada a primeira inspeção (inteira ou parcial) de uma Entrega, as amostras normais (1 a 5) do mesmo Master control entram no passo Amostra, sem esperar a inspeção da própria amostra (`releaseSampleOrders`, `src/lib/services/sample-release.ts`; a data fica em `orders.sampleReleasedAt`). A mesma inspeção **encerra a Pré-produção e a Inspeção** dessas amostras, sem a ciência nem o relatório delas (`closeReleasedSample`); o Booking espera a amostra validada. A amostra **não passa pela Produção**, o passo que vem depois da Amostra (dono, 24/12/2026): validada, vai direto à Solicitação de Container, e não tem os acompanhamentos de 5, 15 e 25 dias (`passesProduction`). A amostra que já tinha inspecionado uma parte por conta própria termina a inspeção dela. A **Entrega nunca passa pela Amostra** (`carriesSamples`): o registro de peças guardado nela é só registro, e o carregamento dela não espera a devolução da amostra. Cada amostra tem os passos do destino dela: 1 a 4 o show room no Brasil, 5 a agência na China (`sampleDestination`), como nas emergenciais (6 a 9 e 10). O pedido de antes de 17/12/2026, com as amostras dentro dele, segue como era.
- **Vídeo** (dono, 23/12/2026): o item do vídeo só aceita vídeo, na tela e no servidor (`videoOnly`, erro `video_only`), também no preenchimento em massa; cada caixa nova pede a **foto e o vídeo** dela (`ShippingBox.videoDocumentId`, `shipping_box_video`; as caixas de antes seguem sem o vídeo).
- **Pedidos de amostras de antes** (dono, 23/12/2026): os itens por produto entram ao abrir a lista do passo e no job diário (`adoptAllSamplePickupLanes`), para a pendência e o balão contarem sem ninguém abrir o pedido.
- **Passo Amostra em três blocos** (dono, 22/12/2026): no passo Amostra do pedido de amostras, "Como este passo anda" com todas as partes; 1. Dados do pedido para o booking com a data da retirada, uma por pedido (`order_shipping.pickupDate`); 2. Produtos com Pedido, Nas caixas e Falta; 3. Montagem de caixas por modal, só com o produto aprovado (`shipping_box_not_approved`); com tudo aprovado, o passo `samples_picked` fecha sozinho com essa data (`closeSamplePickupIfReady`), e só então aparece o quadro "Recebimento das amostras"; nas listas do passo, o pedido só está concluído com os dados e as caixas aprovados, e o desmembrado em inspeções aparece como "Parcialmente concluído" (`src/lib/shipping-progress.ts`). Sem o envio com rastreio (seção de mesmo nome, mesmo dia): no pedido de amostras, `samples_brazil` e `samples_china` não valem (`sampleStepApplies`); depois da retirada vêm os recebimentos, as fotos reais e a devolução, e o envio segue pelo Booking e pelo embarque do pedido (`brazilSendStep`). O carregamento só espera a devolução no pedido que a tem: a emergencial que vai ao Brasil (1 a 4) não a espera (dono, 23/12/2026). Fotos da amostra e aprovação (dono, 20/12/2026, seção de mesmo nome): cada produto tem a foto na balança, a balança com água (opcional), o vídeo e, na amostra de sempre, a foto da embalagem, com a aprovação da Wellmix ou do GP do book (`sample_review__<item>`, reprovar com o motivo devolve as fotos ao Supplier; GP em `/app/booking/gp/<book>#amostra-pedido`; `sampleMediaSpecs`).

<!-- fim da regra -->

Mapa do processo, etapa Produção (R12 a R16 e R5). Decisões do dono em
14/11/2026, a partir do pedido de amostras (docs/SAMPLE_ORDER.md, 5 × 3 × Nm
por produto, Nm = variantes):

- **Divisão fixa:** de cada 5, **4 vão ao show room no Brasil** e **1 à
  agência de marketing na China**, ou seja, 4 × 3 × Nm e 1 × 3 × Nm.
- **Agência de marketing (China):** parceiro novo, com login próprio
  (papel `marketing_agency`), designado no pedido em Parceiros do pedido.
  Sem agência designada, a Wellmix faz a parte dela.
- **Fotos reais:** o **marketing aprova e ativa**. Ao aprovar, as fotos
  reais viram as principais do catálogo e o produto é liberado para venda.
- **Fotos de referência** (IA, fornecedor, originais): **guardadas e
  escondidas**. Saem da vitrine e continuam no cadastro.
- **"Devolve":** a amostra que foi para a China volta à trading, que a
  embarca com o pedido completo.

## Passo Amostra em três blocos (dono, 22/12/2026)

Regra em vigor do passo Amostra do pedido de amostras (`/app/flow/production/sample/<pedido>`), para o Supplier, a Wellmix e quem mais abre o passo. A tela segue a ordem:

- **0. Como este passo anda** (`StepFlowBar`): todas as partes do passo, com quem faz cada uma: os dados do pedido, cada foto, o vídeo e a aprovação da amostra por produto, a Montagem de caixas (peças nas caixas) e a validação da Wellmix. A foto opcional (balança com água) aparece como opcional e não segura o passo. O % é a média das partes obrigatórias (`sampleStages`).
- **1. Dados do pedido para o booking**: local de envio, porto de origem, porto de destino e a **data da retirada das amostras**, uma por pedido (`order_shipping.pickupDate`), no lugar da data por produto.
- **2. Produtos do pedido neste passo**: a tabela de sempre, com as colunas **Pedido**, **Nas caixas** e **Falta** (por variação quando há mais de uma). Saíram "Caixas numeradas" (a foto vem de cada caixa, no bloco 3) e "Retirada das amostras" (bloco 1).
- **3. Montagem de caixas**: "Montar caixa" abre o modal (os produtos numa tabela com buscador, as quantidades, foto e vídeo da caixa, medidas e etiqueta) e o resumo das caixas fica na tela, com o envio para a Wellmix e a validação. **Só o produto com a amostra aprovada entra na caixa** (`shipping_box_not_approved`, conferido no servidor), e o envio espera a aprovação de todos.

- **Só o Supplier preenche** (dono, 23/12/2026): as fotos e o vídeo da amostra, os dados e as caixas; a Wellmix confere e decide.
- **Recebimento das amostras** (dono, 22/12/2026): o quadro do pé da tela, que se chamava "Amostra", só aparece com a retirada fechada e diz o que ele é: a chegada das amostras no Brasil e na China, as fotos reais e a devolução.
- **Listas do passo** (dono, 22/12/2026): com os produtos aprovados, o pedido ainda não está concluído. A aba Pendências e a "Todos no passo" mostram também o que falta do pedido e com quem está: informar os dados, montar as caixas, enviar, corrigir o recusado (Supplier) ou validar (Wellmix), e a aba Pendências tem a coluna **Caixas** (peças nas caixas / peças do pedido; verde só com tudo aprovado). O que foi enviado entra nas Pendências da Wellmix, e o que falta, nas do Supplier, no lugar da "Retirada das amostras", que fecha sozinha. A mesma pendência vale para os dados do pedido na Inspeção do pedido de compra (`src/lib/shipping-progress.ts`, `src/lib/services/shipping-progress.ts`, `orderShippingTasks`).
- O produto só aparece "Concluído" com a amostra aprovada, também para o Supplier.
- O passo "Retirada das amostras" do pedido (`samples_picked`) fecha sozinho, com a data do bloco 1, quando todos os produtos estão aprovados **e** a Wellmix disse Sim a todos os dados e caixas (`closeSamplePickupIfReady`).
- Pedido já aberto: a data por produto e a foto das caixas numeradas que não foram enviadas deixam de ser pedidas e somem (`RETIRED_SAMPLE_KEYS`, `isRetiredSampleItem`). As que já foram informadas ficam gravadas, e a data única é informada de novo no bloco 1.
- Na tela de um produto (`?item=`), os blocos 1 e 3, que são do pedido, não aparecem.

## Sequência (cartão Amostras do pedido)

Abre no pedido de compra **com pedido de amostras gerado**, depois do SKU
aprovado (pedido no Embarque ou adiante). Pedido "sem amostras" não tem nada
disto.

| Passo                                                 | Quem faz                              | Depois de                                |
| ----------------------------------------------------- | ------------------------------------- | ---------------------------------------- |
| Retirada das amostras (data)                          | Trading (fornecedor)                  | SKU aprovado                             |
| Envio ao show room no Brasil (rastreio + comprovante) | Trading                               | Retirada                                 |
| Envio à agência na China (rastreio + comprovante)     | Trading                               | Retirada                                 |
| Amostras recebidas pela agência (data)                | Agência (China)                       | Envio à China                            |
| Fotos e vídeos reais de cada produto                  | Agência (China)                       | Recebimento                              |
| Aprovação (troca as fotos e ativa a venda)            | Marketing                             | Envio das fotos do produto               |
| Amostra devolvida à trading                           | Agência; a trading valida que recebeu | Fotos de **todos** os produtos aprovadas |

**Carregamento do container** (cartão Container na origem): no pedido com
amostras (o pedido de amostras da China, ou o de antes de 17/12/2026), só depois da devolução validada pela trading
(`samples_return_required`), porque a amostra segue com o pedido. A amostra
emergencial que vai ao show room no Brasil (1 a 4) não passa pela agência e não
tem esse passo: carrega sem esperar a devolução (dono, 23/12/2026).

O cartão mostra a divisão por produto (Brasil, China, total).

## Fotos e vídeos reais (`/app/orders/<id>/real-media`)

- A agência envia por produto: várias fotos e vídeos de uma vez. Precisa de
  ao menos uma foto, porque só vídeo não troca a foto do catálogo.
- O marketing tem a permissão "Aprovar as fotos e vídeos reais" em Equipe →
  Funções e acessos. O padrão é a função designer (marketing); o
  administrador também aprova. O marketing aprova ou pede para refazer, com
  motivo, e a agência é avisada.
- **Aprovado:**
  - as fotos entram no cadastro como `kind = "real"`, e a primeira vira a
    principal;
  - a vitrine mostra só as reais quando existem (`realFirst`);
  - o produto fica ativo;
  - a Wellmix é avisada de que o produto está à venda com fotos reais.
- Os vídeos ficam guardados como documentos do produto, visíveis para a
  Wellmix e para quem enviou.
- Pendências: "Fotos e vídeos reais" para a agência (sem agência designada,
  para quem aprova) e "Aprovar fotos reais" para o marketing.

## Dados

- `orders.marketingAgencyId` (novo, opcional).
- Tipo de parceiro e papel `marketing_agency`.
- Passos `samples_picked`, `samples_brazil`, `samples_china`,
  `samples_china_received` e `samples_returned` em `import_steps`, grupo
  "samples".
- Tabela nova `real_media`, uma linha por item do pedido: `status`
  (`sent`/`approved`/`rejected`), `documentIds`, `reason`, quem e quando.
- Documento tipo `real_media` e foto `real`.

Serviço em `src/lib/services/sample-flow.ts`; divisão em
`src/lib/sample-order.ts` (`sampleSplit`).

## Recebimento no show room do Brasil

Pedido do dono (14/11/2026): o recebimento das amostras no show room, com a
conferência e o aviso a vendas.

- Abre quando a trading registra o envio ao Brasil. Fica no cartão Amostras
  do pedido, quadro **Recebimento no show room (Brasil)**, e vira pendência
  "Receber as amostras no show room" para a Wellmix. No menu, ela conta em
  **Vendas → Amostras** (tipo `showroom_receive`).
- A Wellmix confere, por produto, as peças **esperadas (4 × 3 × Nm)** e as
  **recebidas**. Com diferença, a observação é obrigatória. A foto é
  opcional.
- O registro conclui o passo "Amostras recebidas no show room"
  (`samples_brazil_received`), que só se fecha por aqui.
- Avisos:
  - **vendas** recebe o aviso com os produtos que chegaram. São os logins
    com a ação "Aviso de pedido de compra a vendas", em Equipe → Funções e
    acessos;
  - com diferença, a **trading** é avisada e a Wellmix recebe o alerta.
- **Vendas → Amostras** (docs/FLOW_MENU.md) passa a contar a amostra a
  partir do recebimento conferido, não mais do envio.
- Dados: tabela `showroom_receipts`, uma por pedido, com as linhas
  esperado/recebido, `divergent`, observação, foto, quem e quando.

## Fica para depois

## Sem o envio com rastreio no pedido de amostras (dono, 18/12/2026)

Pedido do dono: dentro do pedido de amostras, o bloco "Amostra" pedia o rastreio do envio, que vinha do desenho de 14/11/2026 (amostras dentro do pedido principal, por courier). O pedido de amostras é um pedido próprio e segue o processo normal: Booking pelo operador logístico da Wellmix e despacho aéreo ou marítimo.

- No pedido de amostras (`orders.sampleOrder`), os passos "Envio ao show room no Brasil" e "Envio à agência na China" (`samples_brazil`, `samples_china`) não valem mais (`sampleStepApplies`): saem da tela, das pendências e dos marcos. Nada é apagado.
- Continuam (respostas do dono): a retirada, o recebimento (show room no Brasil pela Wellmix, agência na China), as fotos e vídeos reais da agência com a aprovação do marketing e a devolução da amostra à trading.
- O recebimento vem logo depois da retirada (`afterOf`), e a conferência do show room abre com a retirada feita (`brazilSendStep`).
- As amostras de um pedido são enviadas juntas: os passos depois da retirada seguem por pedido, não por produto.
- O pedido que não é de amostras não muda.

## Fotos da amostra e aprovação (dono, 20/12/2026)

Pedido do dono: além de agendar o dia da retirada, o Supplier carrega ao menos uma foto de cada produto da amostra; a Wellmix (ou o parceiro GP do book) aprova a amostra, ou reprova com o motivo para o Supplier ajustar. A próxima etapa do fluxo só abre com a amostra aprovada.

- Cada produto do pedido de amostras (`orders.sampleOrder`) ganha, no passo Amostra (`production/sample`, marco Amostras), os itens do fornecedor e a aprovação (`sampleMediaSpecs`, `src/lib/services/sample-pickup.ts`; chaves em `LANE_KEYS`):
  - **Amostra de sempre**: a foto da caixa da amostra (`sample_photo_box__<item>`, obrigatória) e a foto do produto fora da caixa (`sample_photo_out__<item>`, opcional).
  - **Amostra emergencial** (`orders.sampleUrgent`; dono, 20/12/2026): a foto do produto na balança (`sample_photo_scale__<item>`, obrigatória), a foto na balança com água, se houver, para validar os ml (`sample_photo_water__<item>`, opcional) e o vídeo do produto (`sample_video__<item>`, obrigatório; arquivo de vídeo).
  - **Aprovação da amostra** (`sample_review__<item>`, da Wellmix), liberada com o obrigatório enviado (`prerequisitesOf`).
- As colunas aparecem na tabela de produtos do passo, com a instrução no alto (`samplePhotos.hint`/`.urgent`); cada produto aberto (`?item=`) tem o envio das fotos e, para a Wellmix, o "Aprovar" e o "Reprovar" com o motivo (pelo menos 10 letras), com as fotos e o vídeo à vista (`laneInputKeys`).
- Reprovada (`decideRequirement`), as fotos e o vídeo enviados voltam para o fornecedor com o motivo, e ele é avisado; reenviados, a aprovação volta a esperar.
- **GP do book** (docs/GP_BOOK.md): no pedido de amostras nascido de um book do GP, o GP também aprova ou reprova, na tela do book dele (`/app/booking/gp/<book>#amostra-pedido`, quadro "Amostras do pedido para aprovar", `sampleReviewViews`, `reviewGpSampleAction`), abre só essas fotos e o vídeo (`gpBookSeesFile`) e tem a pendência "Aprovar a amostra". A Wellmix continua podendo aprovar.
- O passo "Retirada das amostras" do pedido (`samples_picked`) só fecha com a aprovação de todos os produtos e os dados do pedido aprovados (seção "Passo Amostra em três blocos"); sem isso, o recebimento e os passos seguintes não abrem.
- Pedido de amostras já aberto ganha os itens ao abrir o passo (`adoptSamplePickupLanesFor`), só enquanto a retirada não fechou; o que já passou dela não volta a esperar. O pedido que não é de amostras não muda.

### Fotos pedidas na amostra (dono, 20/12/2026; vale por cima da lista acima)

Pedido do dono: "Para amostras emergenciais: adicionar uma foto das caixas com os itens dentro, numeradas. Para as amostras normais, vamos solicitar as mesmas da amostra emergencial, mais: foto da embalagem."

- **Amostra emergencial**: a foto do produto na balança (obrigatória), a foto na balança com água, se houver (opcional) e o vídeo do produto (obrigatório). A foto das caixas numeradas (`sample_photo_numbered`) saiu em 22/12/2026: a foto vem de cada caixa, na Montagem de caixas.
- **Amostra de sempre**: as mesmas da emergencial e a **foto da embalagem** (`sample_photo_package__<item>`, obrigatória). A foto da caixa e a do produto fora da caixa (`sample_photo_box`, `sample_photo_out`) deixam de ser pedidas, também nos pedidos de amostras já abertos (dono, 21/12/2026: "essas coisas de antes pode deixar de pedir, o que vale é que fique igual a emergencial com uma foto a mais da embalagem"): ao abrir o passo, com a retirada ainda não fechada, a que não foi enviada vira não obrigatória e some da tela e da aprovação (`isRetiredSampleItem`, `RETIRED_SAMPLE_KEYS`); a que já foi enviada fica à vista.
- A aprovação espera todo o obrigatório que existe no pedido (`SAMPLE_REQUIRED_MEDIA`, `blockedBy`). Pedido de amostras aberto, com a retirada ainda não fechada, ganha os itens novos ao abrir o passo (`adoptSamplePickupLanesFor`).

## Preenchimento em massa das fotos e tipo do pedido no cabeçalho (dono, 21/12/2026)

- **Preenchimento em massa:** no passo Amostra, a tabela de produtos ganhou o "Preencher" da Embalagem também nas colunas das fotos da amostra (balança, balança com água e embalagem) e no vídeo (`STEP_BULK_FILL["production/sample"]`, tipo `video` só com arquivo de vídeo). A mesma foto ou o mesmo vídeo vai para os produtos marcados, pelo envio de sempre de cada item. A aprovação da amostra continua produto a produto.
- **Tipo do pedido no cabeçalho:** o cabeçalho das telas do pedido no passo, também na tela do produto (`?item=`), mostra o tipo do pedido (`orderKindLabel`, `src/lib/order-kind.ts`). Por exemplo: "Amostra emergencial 1", "Amostra 2", "Entrega 1" ou "Master control".
