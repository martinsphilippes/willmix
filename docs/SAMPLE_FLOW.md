# Amostras depois da inspeção e fotos reais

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
amostras, só depois da devolução validada pela trading
(`samples_return_required`), porque a amostra segue com o pedido.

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

## Retirada por produto (dono, 18/12/2026)

Pedido do dono: no passo Amostra (`/app/flow/production/sample`), o pedido de amostras aberto no passo mostra a mesma tabela de produtos da Embalagem (foto, nº, produto, de quem é a vez, prazo, 1º acesso e 1º download), e nessa tabela o fornecedor informa a **data da retirada das amostras** de cada produto.

- Cada produto do pedido de amostras (`orders.sampleOrder`) tem o item `sample_pickup__<item do pedido>` (data, do fornecedor, passo `production/sample`, marco Amostras; `LANE_KEYS.samplePickup`). O pedido novo nasce com eles; o já aberto ganha ao abrir o passo (`adoptSamplePickupLanesFor`, `src/lib/services/sample-pickup.ts`).
- A coluna "Retirada das amostras" tem o campo de data na própria linha, com "Salvar" (`LaneDateField`), e o "Preencher" no alto da coluna para os produtos marcados (`STEP_BULK_FILL`, tipo `date`). A data já informada vem no campo e pode ser alterada por quem a informou.
- Com a data de todos os produtos, o passo "Retirada das amostras" do pedido (`samples_picked`) é enviado sozinho com a data mais tarde (`afterSamplePickup`), e os envios ao Brasil e à China abrem como sempre. O formulário desse passo sai da tela quando o pedido tem a tabela.
- O pedido que não é de amostras não muda.

## Sem o envio com rastreio no pedido de amostras (dono, 18/12/2026)

Pedido do dono: dentro do pedido de amostras, o bloco "Amostra" pedia o rastreio do envio, que vinha do desenho de 14/11/2026 (amostras dentro do pedido principal, por courier). O pedido de amostras é um pedido próprio e segue o processo normal: Booking pelo operador logístico da Wellmix e despacho aéreo ou marítimo.

- No pedido de amostras (`orders.sampleOrder`), os passos "Envio ao show room no Brasil" e "Envio à agência na China" (`samples_brazil`, `samples_china`) não valem mais (`sampleStepApplies`): saem da tela, das pendências e dos marcos. Nada é apagado.
- Continuam (respostas do dono): a retirada por produto, o recebimento (show room no Brasil pela Wellmix, agência na China), as fotos e vídeos reais da agência com a aprovação do marketing e a devolução da amostra à trading.
- O recebimento vem logo depois da retirada (`afterOf`), e a conferência do show room abre com a retirada feita (`brazilSendStep`).
- As amostras de um pedido são enviadas juntas: os passos depois da retirada seguem por pedido, não por produto.
- O pedido que não é de amostras não muda.

## Fotos da amostra e aprovação (dono, 20/12/2026)

Pedido do dono: além de agendar o dia da retirada, o Supplier carrega ao menos uma foto de cada produto da amostra; a Wellmix (ou o parceiro GP do book) aprova a amostra, ou reprova com o motivo para o Supplier ajustar. A próxima etapa do fluxo só abre com a amostra aprovada.

- Cada produto do pedido de amostras (`orders.sampleOrder`) ganha, no passo Amostra (`production/sample`, marco Amostras), os itens do fornecedor e a aprovação (`sampleMediaSpecs`, `src/lib/services/sample-pickup.ts`; chaves em `LANE_KEYS`):
  - **Amostra de sempre**: a foto da caixa da amostra (`sample_photo_box__<item>`, obrigatória) e a foto do produto fora da caixa (`sample_photo_out__<item>`, opcional).
  - **Amostra emergencial** (`orders.sampleUrgent`; dono, 20/12/2026): a foto do produto na balança (`sample_photo_scale__<item>`, obrigatória), a foto na balança com água, se houver, para validar os ml (`sample_photo_water__<item>`, opcional) e o vídeo do produto (`sample_video__<item>`, obrigatório; arquivo de vídeo).
  - **Aprovação da amostra** (`sample_review__<item>`, da Wellmix), liberada com o obrigatório enviado (`prerequisitesOf`).
- As colunas aparecem na tabela de produtos do passo, ao lado da "Retirada das amostras", com a instrução no alto (`samplePhotos.hint`/`.urgent`); cada produto aberto (`?item=`) tem o envio das fotos e, para a Wellmix, o "Aprovar" e o "Reprovar" com o motivo (pelo menos 10 letras), com as fotos e o vídeo à vista (`laneInputKeys`).
- Reprovada (`decideRequirement`), as fotos e o vídeo enviados voltam para o fornecedor com o motivo, e ele é avisado; reenviados, a aprovação volta a esperar.
- **GP do book** (docs/GP_BOOK.md): no pedido de amostras nascido de um book do GP, o GP também aprova ou reprova, na tela do book dele (`/app/booking/gp/<book>#amostra-pedido`, quadro "Amostras do pedido para aprovar", `sampleReviewViews`, `reviewGpSampleAction`), abre só essas fotos e o vídeo (`gpBookSeesFile`) e tem a pendência "Aprovar a amostra". A Wellmix continua podendo aprovar.
- O passo "Retirada das amostras" do pedido (`samples_picked`) só fecha com a data **e** a aprovação de todos os produtos (`afterSamplePickup`, chamado também pela aprovação); sem isso, o recebimento e os passos seguintes não abrem.
- Pedido de amostras já aberto ganha os itens ao abrir o passo (`adoptSamplePickupLanesFor`), só enquanto a retirada não fechou; o que já passou dela não volta a esperar. O pedido que não é de amostras não muda.

### Fotos pedidas na amostra (dono, 20/12/2026; vale por cima da lista acima)

Pedido do dono: "Para amostras emergenciais: adicionar uma foto das caixas com os itens dentro, numeradas. Para as amostras normais, vamos solicitar as mesmas da amostra emergencial, mais: foto da embalagem."

- **Amostra emergencial**: a foto do produto na balança (obrigatória), a foto na balança com água, se houver (opcional), a **foto das caixas com os itens dentro, numeradas** (`sample_photo_numbered__<item>`, obrigatória) e o vídeo do produto (obrigatório).
- **Amostra de sempre**: as mesmas da emergencial e a **foto da embalagem** (`sample_photo_package__<item>`, obrigatória). A foto da caixa e a do produto fora da caixa (`sample_photo_box`, `sample_photo_out`) deixam de ser pedidas, também nos pedidos de amostras já abertos (dono, 21/12/2026: "essas coisas de antes pode deixar de pedir, o que vale é que fique igual a emergencial com uma foto a mais da embalagem"): ao abrir o passo, com a retirada ainda não fechada, a que não foi enviada vira não obrigatória e some da tela e da aprovação (`isRetiredSamplePhoto`, `RETIRED_SAMPLE_PHOTO_KEYS`); a que já foi enviada fica à vista.
- A aprovação espera todo o obrigatório que existe no pedido (`SAMPLE_REQUIRED_MEDIA`, `blockedBy`). Pedido de amostras aberto, com a retirada ainda não fechada, ganha os itens novos ao abrir o passo (`adoptSamplePickupLanesFor`).

## Preenchimento em massa das fotos e tipo do pedido no cabeçalho (dono, 21/12/2026)

- **Preenchimento em massa:** no passo Amostra, a tabela de produtos ganhou o "Preencher" da Embalagem também nas colunas das fotos da amostra (caixa, fora da caixa, balança, balança com água, caixas numeradas e embalagem) e no vídeo (`STEP_BULK_FILL["production/sample"]`, tipo `video` só com arquivo de vídeo), além da data da retirada. A mesma foto ou o mesmo vídeo vai para os produtos marcados, pelo envio de sempre de cada item. A aprovação da amostra continua produto a produto.
- **Tipo do pedido no cabeçalho:** o cabeçalho das telas do pedido no passo, também na tela do produto (`?item=`), mostra o tipo do pedido (`orderKindLabel`, `src/lib/order-kind.ts`). Por exemplo: "Amostra emergencial 1", "Amostra 2", "Entrega 1" ou "Master control".
