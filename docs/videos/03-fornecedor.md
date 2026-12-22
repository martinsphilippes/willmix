# Série FOR · Fornecedor

Vídeos para quem fabrica e vende para a Wellmix na China. O fornecedor entra no portal e vê **Pendências** (início), **Notificações**, **Mensagens**, **Cotações**, **Solicitações ao fornecedor**, **Pedidos** e **Conta corrente**. Ele **não vê** o cliente final, outros fornecedores, o preço de venda nem a margem (docs/SCOPE.md, docs/ACCESS.md). Cliente, outro fornecedor e demais parceiros recebem "não encontrado" ao abrir uma tela dele (confirmado: `supplier.b@china.com` recebe 404 na solicitação e no pedido do Shenzhen Supplier A).

Antes de gravar: leia o [GUIA.md](GUIA.md) (formato, ambiente, elementos de tela) e o [02-cliente.md](02-cliente.md) (episódio-modelo). Os episódios seguem a seção 5 do guia, com duas diferenças próprias desta série: (a) cada episódio traz a tabela **"Legendas na tela em EN e ZH"** (rótulos copiados das chaves `en` e `zh` do dicionário) e (b) a **narração completa em EN e em ZH**, cena a cena, para as gravações em outros idiomas.

## Contas e idiomas de gravação

| Conta (senha `wellmix123`) | Papel                | Idioma da tela e da narração |
| -------------------------- | -------------------- | ---------------------------- |
| `supplier.a@china.com`     | Li Wei, Shenzhen Supplier A | **zh** (gravação principal) |
| `supplier.b@china.com`     | Chen Yu, Guangzhou Supplier B | **en** (mesma sequência, outra conta) |

- O roteiro-base (cenas, 🎬 e 🎙 em pt) serve de guia para o editor e para quem revisa. Para gravar em **zh** ou **en**, use a coluna do idioma na tabela de legendas e a tabela de narração completa do episódio.
- O fornecedor B só tem dados se a sequência for repetida na conta dele (nenhum dado de A aparece para ele). Para gravar em en, repita os passos de preparação com o Guangzhou Supplier B (planilha de booking de B, solicitação a B).
- Nomes de botões, menus e campos vêm **sempre** do dicionário do sistema, no idioma da gravação (guia, seção 2). Nada foi traduzido à mão: onde o texto aparece com `{n}`, `{product}` etc., o valor entra no lugar.
- Esconda a faixa de demonstração e o seletor **DEMO** (guia, seção 7.3). Entre por `/login?intro=off`.

## A história

Todos os episódios acompanham a **Jarra de vidro 1,5 L (UTL-001)**. Na gravação de demonstração, o item aparece como "Glass jar 1.5L with bamboo lid" (código UTL-001), porque a planilha do fornecedor é em inglês. Mantenha esse nome na tela e diga "a jarra" na narração.

## O que foi lido para escrever esta série

`docs/SCOPE.md`, `WORKFLOW.md`, `ACCESS.md`, `SUPPLIER_REQUESTS.md`, `QUOTE_FLOW.md`, `RFQ_STANDBY.md`, `ARQUITETURA.md` (etapa Die Cut e Pendências do fornecedor), `PURCHASE_FLOW.md`, `ORDER_SIGNATURE.md`, `PRODUCTION.md`, `IMPORT_FLOW.md`, `ARTWORK.md`; o código de `src/lib/services/tasks.ts`, `src/components/task-list.tsx`, `src/app/app/{tasks,quotes,supplier-requests,orders,account,notifications}`, `src/components/{die-cut-step-card,quote-flow-cards,import-flow-card,production-card,requirement-form}.tsx`, `src/lib/workflow/templates.ts` e os dicionários (pt, en, zh); e os E2E `happy-path.spec.ts` e `booking-supplier-request.spec.ts`. As telas principais foram abertas num build de produção em modo memória (capturas em zh).

## Estado do negócio que o roteiro respeita

- **Dois caminhos até o pedido.** O produto novo vem do **Book**: a Wellmix escolhe o item na Seleção e pergunta ao Supplier do book se ele faz (a solicitação na Pre-order, FOR-02). A **recompra** de produto do catálogo (encomenda do cliente ou reposição) vira **Pre-order de compra** (antes "cotação de compra"), enviada a um ou mais fornecedores; cada um responde sem ver os outros (FOR-03). Os dois caminhos chegam ao mesmo pedido e ao Die Cut (FOR-04). A RFQ e a cotação antigas ("Análise do Booking", `/app/quotes`) saíram em 11/11/2026 (docs/historico/QUOTE_FLOW.md).
- **"Pre-order" na tela** (docs/QUOTATION.md, seção 10, 16/12/2026): a antiga "Consulta" se chama Pre-order nas telas (menu do fornecedor "Meus books → Pre-orders"); os endereços não mudaram.
- E-mail e WhatsApp são mock: só o **sino** e a tela **Notificações** avisam de verdade. Não prometa mensagem por e-mail nem por WhatsApp.
- A assinatura do documento do pedido é um **aceite no portal** (ou o PDF assinado enviado de volta), não um certificado digital (docs/ORDER_SIGNATURE.md).
- **Etapas do fornecedor (17/12/2026)**: a faixa "Etapas que chegam até você" tem **11 etapas**, do Book à Invoice: Analisar o Book, Responder a solicitação, Carregar a amostragem, Die Cut, Assinar o pedido, Confirmar sinal, Inspeção, Amostra, Transportadora, Carregamento e Invoice. **Ficha de compra** e **Aprovar a arte** saíram (não são passos do fornecedor no mapa; docs/historico/EVOLUTION_PLAN.md, "Pendências do fornecedor: sem Ficha de compra e Aprovar a arte"), e com elas os episódios **FOR-05** e **FOR-06**. O fornecedor não aprova a arte: quem aprova é o Marketing da Wellmix.
- **Revisão de 17/12/2026:** FOR-03, FOR-04, FOR-08 e FOR-09 foram reescritos pelas telas de hoje (textos copiados dos dicionários e regras do código, com as telas principais conferidas em capturas em zh do teste do caminho principal); o FOR-01 ganhou a faixa de 11 etapas. ⚠ FOR-02, FOR-07 e FOR-10 não foram revistos nessa rodada: confira as telas deles antes de gravar.

| ID     | Episódio                                             | Duração-alvo | Situação     |
| ------ | ---------------------------------------------------- | ------------ | ------------ |
| FOR-01 | Seu painel: as pendências por etapa                  | 4:00         | roteirizado  |
| FOR-02 | Responder à solicitação do Booking                   | 3:30         | roteirizado  |
| FOR-03 | Responder à Pre-order de compra (cotação)            | 4:30         | roteirizado (17/12/2026) |
| FOR-04 | Die Cut: faca da caixa, foto em alta, pedido mínimo e prazo | 3:45   | roteirizado (17/12/2026) |
| FOR-05 | Ficha de compra                                      | —            | fora da série (17/12/2026) |
| FOR-06 | Aprovar ou reprovar a arte                           | —            | fora da série (17/12/2026) |
| FOR-07 | Assinar o documento do pedido                        | 4:00         | roteirizado  |
| FOR-08 | Produção e relatório de inspeção                     | 5:00         | roteirizado (17/12/2026) |
| FOR-09 | Amostras, container, carregamento e invoice          | 5:00         | roteirizado (17/12/2026) |
| FOR-10 | Conta corrente e pagamentos                          | 3:30         | roteirizado  |

Ordem de gravação recomendada: FOR-02 (antes da cotação), FOR-03, FOR-04, FOR-07, FOR-08, FOR-09, FOR-10 e, por último, FOR-01 (o painel só fica bonito com várias pendências). Guarde um ponto de salvamento antes de cada episódio (guia, seção 7.2).

---

## FOR-01 · Seu painel: as pendências por etapa

> **Promessa:** ao final do vídeo você sabe ler a tela inicial, entender as onze etapas, abrir uma pendência e acompanhar os avisos.

| Ficha                 |                                                                                                                         |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Série e papel         | Fornecedor                                                                                                              |
| Conta de gravação     | `supplier.a@china.com` (Li Wei), tela em **zh**; versão en com `supplier.b@china.com` (Chen Yu)                          |
| Duração-alvo          | 4:00                                                                                                                    |
| Ponto da jornada      | Visão geral: etapas 1, 3, 5, 6 e 7 do mapa (guia, seção 6.1)                                                              |
| Telas e rotas         | `/app` (Pendências), `/app/notifications`, `/app/tasks?type=supplier.booking`                                            |
| Dados antes de gravar | A conta com 3 a 5 pendências em etapas diferentes (uma atrasada, se possível). Ponto de salvamento `antes-FOR-01` com os pedidos já na Preparação ou na Arte |
| Depois deste vídeo    | O fornecedor sabe onde começa cada tarefa (FOR-02 em diante)                                                              |
| Antes · Próximo       | — · FOR-02                                                                                                              |
| Idiomas               | pt (base), en, zh                                                                                                       |

### Roteiro

**Cena 1 · 0:00–0:10 · Gancho · `/app`**

- 🎬 Imagem: a tela **Minhas pendências** de Li Wei com a etapa 1 em âmbar e uma linha na tabela. O cursor repousa no cartão âmbar.
- 🎙 Narração: "Tudo o que a Wellmix espera de você fica num só lugar. Em dez segundos você sabe o que fazer hoje."
- 🔤 Na tela: `[TÍTULO]` "FOR-01 · Seu painel: as pendências por etapa"; `[ZOOM 150 %]` na faixa das onze etapas.
- ✂️ Edição: vinheta de 6,5 s antes; música baixa para −28 dB ao começar a voz.

**Cena 2 · 0:10–0:28 · Onde estou na jornada · `/app`**

- 🎬 Imagem: a mesma tela; o mapa da jornada aparece sobre ela.
- 🎙 Narração: "Onze etapas chegam até você, do Book à Invoice. Na Invoice o seu serviço termina: depois dela, nada mais depende de você."
- 🔤 Na tela: `[MAPA etapas 1, 3, 5, 6, 7]` com as etapas do fornecedor acesas; `[SETA]` "Depois da Invoice: só acompanhar em Pedidos".
- ✂️ Edição: o mapa sai em 8 s. A frase vem do próprio sistema, na nota abaixo da faixa ("Na Invoice o seu serviço termina. Depois dela (BL, embarque, desembaraço, transporte e entrega ao cliente) nada depende de você. Para acompanhar, abra Pedidos.").

**Cena 3 · 0:28–1:05 · As onze etapas · `/app`**

- 🎬 Imagem: o cursor percorre a faixa da esquerda para a direita, em ordem: "Analisar o Book", "Responder a solicitação", "Carregar a amostragem", "Die Cut", "Assinar o pedido", "Confirmar sinal", "Inspeção", "Amostra", "Transportadora", "Carregamento", "Invoice". Em seguida aponta a legenda de cores e o chip "Todas as etapas · N".
- 🎙 Narração: "A faixa mostra as onze etapas, na ordem. Vermelho: atrasado. Amarelo: a fazer, no prazo. Verde: nada a fazer. O número ao lado diz quantas pendências a etapa tem."
- 🔤 Na tela: `[PASSO 1/5] Leia a faixa das etapas`; `[SETA]` em cada cor da legenda ("Atrasado", "A fazer, no prazo", "Concluído ou nada a fazer"); `[SETA]` "Número = pendências da etapa".
- ✂️ Edição: `[ZOOM 150 %]` na faixa; pausa de 1 s na legenda.

**Cena 4 · 1:05–1:35 · Filtrar por etapa · `/app/tasks?type=supplier.booking`**

- 🎬 Imagem: clicar na etapa **Analisar o Book**. A lista filtra e aparece, abaixo da faixa, o texto de ajuda da etapa ("Confira preço, pedido mínimo, prazo e fotos do produto e envie a resposta."). Clicar de novo na etapa (ou em "Todas as etapas") limpa o filtro.
- 🎙 Narração: "Toque numa etapa para ver só as pendências dela. Abaixo aparece uma explicação curta do que fazer. Toque de novo para voltar à lista completa."
- 🔤 Na tela: `[PASSO 2/5] Toque numa etapa`; `[BOTÃO] "Analisar o Book"` (em zh: "审核 Book"); `[DICA]` "Passe o mouse sobre a etapa: a explicação também aparece como dica."
- ✂️ Edição: `[ZOOM 150 %]` no texto de ajuda.

**Cena 5 · 1:35–2:25 · A tabela e "Com você desde" · `/app`**

- 🎬 Imagem: a tabela com as colunas Pendência, Detalhe, Etapa, **Com você desde**, Prazo e o botão **Abrir**. O cursor para na coluna "Com você desde" (data, "hoje" ou "há N dias" e, abaixo, "produto no sistema desde …") e depois na coluna Prazo ("vence em N dias", "vence hoje" ou "atrasada há N dias").
- 🎙 Narração: "Cada linha é uma tarefa. Com você desde diz quando ela chegou à sua mão, e abaixo, desde quando o produto está no sistema. Em Prazo, veja se vence hoje, em quantos dias, ou se já está atrasada."
- 🔤 Na tela: `[PASSO 3/5] Confira "Com você desde" e o prazo`; `[SETA]` "Quando chegou até você" na coluna; `[SETA]` "Prazo" com o selo "Atrasado" quando houver; `[QUEM VÊ]` "Só você vê as suas pendências".
- ✂️ Edição: `[ZOOM 150 %]` na coluna "Com você desde"; segurar 2 s.

**Cena 6 · 2:25–2:50 · Filtros de prazo · `/app`**

- 🎬 Imagem: os chips **Prazo**: "Todas", "Atrasadas", "Vencem hoje", "Até 7 dias", "Mais adiante", "Sem prazo", cada um com a contagem; só aparecem os que têm pendência. Clicar em "Atrasadas".
- 🎙 Narração: "Em Prazo, filtre pelo vencimento. A lista já vem com as mais urgentes primeiro."
- 🔤 Na tela: `[BOTÃO] "Atrasadas"`; `[DICA]` "Limpar filtros leva de volta à lista inteira."
- ✂️ Edição: corte seco para a lista filtrada.

**Cena 7 · 2:50–3:10 · Abrir uma pendência · `/app` → `/app/supplier-requests/[id]`**

- 🎬 Imagem: clicar em **Abrir** na linha "Solicitação nº N: Glass jar 1.5L with bamboo lid" (em zh: "询单 N 号：…"), da etapa **Responder a solicitação**. A solicitação abre. Voltar. Mostrar o ícone de balão ao lado do botão (abre a conversa com a Wellmix).
- 🎙 Narração: "Clique em Abrir para ir direto ao lugar de resolver. O balão ao lado abre a conversa com a Wellmix sobre aquele assunto."
- 🔤 Na tela: `[PASSO 4/5] Clique em Abrir`; `[BOTÃO] "Abrir"`; `[SETA]` "Conversa com a Wellmix".
- ✂️ Edição: `[CORTE]` na abertura da solicitação.

**Cena 8 · 3:10–3:45 · Notificações e sino · `/app/notifications`**

- 🎬 Imagem: o sino do cabeçalho com o número de avisos. Abrir **Notificações**: blocos "Precisa de você", "Atenção" e "Novidades". Numa linha "Sua vez", clicar em **Resolver** (em zh: "去处理"): o aviso leva ao lugar certo e some da lista.
- 🎙 Narração: "O sino conta os avisos novos. Em Notificações, o bloco Precisa de você traz o que está na sua vez. Clique em Resolver: o sistema leva você ao lugar e marca o aviso como lido."
- 🔤 Na tela: `[PASSO 5/5] Abra o sino`; `[BOTÃO] "Resolver"`; `[SETA]` "Agora é com você / com a Wellmix"; `[ATENÇÃO]` "Aviso lido sai da lista; Mostrar as lidas traz de volta."
- ✂️ Edição: `[ZOOM 150 %]` na coluna "Com quem".

**Cena 9 · 3:45–4:00 · Resumo e próximo vídeo**

- 🎬 Imagem: fundo vermelho com a lista; no fim, miniatura do FOR-02.
- 🎙 Narração: "Resumindo: leia a faixa, filtre por etapa, abra a pendência e acompanhe o sino. No próximo vídeo, responda à primeira solicitação da Wellmix."
- 🔤 Na tela: `[RESUMO]` "1 Leia a faixa das etapas · 2 Filtre por etapa · 3 Veja 'Com você desde' e o prazo · 4 Abra a pendência · 5 Acompanhe o sino"; chamada "Próximo: FOR-02 · Responder à solicitação do Booking".
- ✂️ Edição: fade para a vinheta de encerramento (3 s).

### Erros comuns

- **Aviso:** nenhuma tarefa. A tela mostra "Nenhuma pendência agora. Quando algo chegar para você, aparece aqui, na etapa certa." → **Correção:** nada a fazer; as onze etapas continuam visíveis em verde.
- **Aviso:** filtro sem resultado. "Nenhuma pendência com esse filtro." → **Correção:** clique em "Limpar filtros".
- **Erro:** procurar a solicitação da Wellmix só no sino. Ela também vira pendência, na etapa **Responder a solicitação** (além do aviso no **sino** e em **Notificações**) → **Correção:** toque na etapa 2 (FOR-02).
- **Aviso:** abrir um endereço que não é seu. O sistema mostra "Página não encontrada" ("Este endereço não existe ou não está disponível para a sua conta…") → **Correção:** volte ao início.

### Passo a passo em texto

1. Entre no portal. O início é **Pendências** ("Minhas pendências").
2. Leia a faixa **Etapas que chegam até você**: Analisar o Book, Responder a solicitação, Carregar a amostragem, Die Cut, Assinar o pedido, Confirmar sinal, Inspeção, Amostra, Transportadora, Carregamento e Invoice. Vermelho é atrasado, amarelo é a fazer no prazo, verde é nada a fazer. O número é a quantidade de pendências.
3. Clique numa etapa para filtrar a lista. Clique de novo (ou em **Todas as etapas**) para voltar.
4. Na tabela, veja **Pendência**, **Detalhe**, **Etapa**, **Com você desde** (quando chegou à sua mão e desde quando o produto está no sistema) e **Prazo**.
5. Use os chips de **Prazo** (Atrasadas, Vencem hoje, Até 7 dias, Mais adiante, Sem prazo) para priorizar.
6. Clique em **Abrir** para ir ao lugar de resolver. O balão ao lado abre a conversa com a Wellmix.
7. Abra o sino (**Notificações**) e clique em **Resolver** nos avisos da sua vez.
8. Na **Invoice** o seu serviço termina: depois dela nada depende de você; acompanhe em **Pedidos**.

### Legendas na tela em EN e ZH

| Marca                       | EN                                              | ZH                                |
| --------------------------- | ----------------------------------------------- | --------------------------------- |
| Título da tela              | My tasks                                        | 我的待办                          |
| Faixa (título)              | Steps that reach you                            | 需要您处理的环节                  |
| Chip "todas"                | All steps                                       | 全部环节                          |
| Etapa 1                     | Review the Book                                 | 审核 Book                         |
| Etapa 2                     | Answer the request                              | 答复询问                          |
| Etapa 3                     | Upload the sampling                             | 上传样品资料                      |
| Etapa 4                     | Die Cut                                         | 刀模 (Die Cut)                    |
| Etapa 5                     | Sign the order                                  | 签署订单                          |
| Etapa 6                     | Confirm down payment                            | 确认定金                          |
| Etapa 7                     | Inspection                                      | 验货                              |
| Etapa 8                     | Sample                                          | 样品                              |
| Etapa 9                     | Carrier                                         | 拖车公司                          |
| Etapa 10                    | Loading                                         | 装柜                              |
| Etapa 11                    | Invoice                                         | 发票                              |
| Nota abaixo da faixa        | Your service ends at the Invoice. After it (BL, shipment, customs, transport and delivery to the customer) nothing depends on you. To follow up, open Orders. | 您的服务到发票为止。发票之后（提单、装运、清关、运输、交付客户）不再需要您处理。如需跟进，请打开“订单”。 |
| Legenda vermelho            | Overdue                                         | 已逾期                            |
| Legenda âmbar               | To do, on time                                  | 待办，未逾期                      |
| Legenda verde               | Done or nothing to do                           | 已完成或无待办                    |
| Colunas                     | Task · Detail · Step · With you since · Due     | 待办 · 详情 · 环节 · 到您手上的日期 · 截止 |
| Botão da linha              | Open                                            | 打开                              |
| Chips de prazo              | All · Overdue · Due today · Within 7 days · Later · No due date | 全部 · 已逾期 · 今天到期 · 7 天内 · 更晚 · 无期限 |
| Limpar                      | Clear filters                                   | 清除筛选                          |
| Sino (página)               | Notifications                                   | 通知                              |
| Blocos                      | Needs you · Attention · Updates                 | 需要您处理 · 注意 · 动态          |
| Tipo "sua vez"              | Your turn                                       | 轮到您                            |
| "Com quem"                  | It's with you now                               | 现在由您处理                      |
| Botão do aviso              | Resolve                                         | 去处理                            |
| Mostrar lidas               | Show read ({n})                                 | 显示已读（{n}）                   |
| PASSO 1/5                   | Read the strip of steps                         | 看环节条                          |
| PASSO 2/5                   | Tap a step                                      | 点击一个环节                      |
| PASSO 3/5                   | Check "With you since" and the due date         | 查看"到您手上的日期"和截止日期    |
| PASSO 4/5                   | Click Open                                      | 点击"打开"                        |
| PASSO 5/5                   | Open the bell                                   | 打开铃铛                          |
| RESUMO                      | Read the strip · Filter by step · Check dates · Open the task · Watch the bell | 看环节条 · 按环节筛选 · 看日期 · 打开待办 · 关注铃铛 |

### Narração completa em EN

| Cena (tempo)   | Texto |
| -------------- | ----- |
| 1 (0:00–0:10)  | Everything Wellmix is waiting for from you is in one place. In ten seconds, you know what to do today. |
| 2 (0:10–0:28)  | Eleven steps reach you, from the Book to the Invoice. Your service ends at the Invoice: after it, nothing else depends on you. |
| 3 (0:28–1:05)  | The strip shows the eleven steps, in order. Red means overdue. Amber means to do, on time. Green means nothing to do. The number beside a step is how many tasks it has. |
| 4 (1:05–1:35)  | Tap a step to see only its tasks. A short explanation of what to do appears below. Tap again to go back to the full list. |
| 5 (1:35–2:25)  | Each row is a task. "With you since" says when it reached you, and below it, since when the product has been in the system. Under "Due", see if it is due today, in how many days, or already overdue. |
| 6 (2:25–2:50)  | Under "Due", filter by deadline. The list already shows the most urgent first. |
| 7 (2:50–3:10)  | Click Open to go straight to where you solve it. The bubble beside it opens the conversation with Wellmix about that subject. |
| 8 (3:10–3:45)  | The bell counts new notices. In Notifications, the block "Needs you" lists what is your turn. Click Resolve: the system takes you there and marks the notice as read. |
| 9 (3:45–4:00)  | To sum up: read the strip, filter by step, open the task and watch the bell. Next, answer Wellmix's first request. |

### Narração completa em ZH

| Cena (tempo)   | Texto |
| -------------- | ----- |
| 1 (0:00–0:10)  | Wellmix 等您处理的事项，都在这一个页面。十秒钟，您就知道今天要做什么。 |
| 2 (0:10–0:28)  | 从 Book 到发票，共有十一个环节需要您处理。您的服务到发票为止，发票之后就不再需要您处理了。 |
| 3 (0:28–1:05)  | 这条环节带按顺序显示十一个环节。红色表示已逾期，黄色表示待办、未逾期，绿色表示无待办。环节旁边的数字，是这个环节的待办数量。 |
| 4 (1:05–1:35)  | 点击一个环节，只看这个环节的待办。下方会显示简短的操作说明。再点一次，回到完整列表。 |
| 5 (1:35–2:25)  | 每一行是一项待办。"到您手上的日期"告诉您它什么时候到了您手上，下面还有产品录入系统的日期。在"截止"一栏，可以看到今天到期、几天后到期，或者已经逾期。 |
| 6 (2:25–2:50)  | 在"期限"里，按到期时间筛选。列表已经把最紧急的排在最前面。 |
| 7 (2:50–3:10)  | 点击"打开"，直接到处理的地方。旁边的对话图标，可以就这件事和 Wellmix 沟通。 |
| 8 (3:10–3:45)  | 铃铛显示新通知的数量。在"通知"页面，"需要您处理"列出轮到您的事项。点击"去处理"，系统带您过去，并把通知标为已读。 |
| 9 (3:45–4:00)  | 小结：看环节条，按环节筛选，打开待办，关注铃铛。下一个视频，回复 Wellmix 的第一个询单。 |

### Notas de gravação

- A faixa das etapas é uma fileira de **quadrados pequenos** ligados por setas (não são cartões grandes). A explicação de cada etapa aparece em dica (passar o mouse) e, abaixo da faixa, ao filtrar. Use `[ZOOM 150 %]`.
- Para o vermelho aparecer, é preciso uma pendência com prazo vencido. O prazo da cotação vem da data de validade; sem pendência atrasada, mostre o vermelho só na legenda.
- Com as onze etapas, confira em **zh** se a faixa cabe em uma linha em 1440 px; quando não cabe, ela rola para o lado (grave o trecho final rolando a faixa).
- Os chips de prazo só aparecem para os prazos que têm pendência (na captura de teste, só "全部" e "更晚").
- O balão ao lado de **Abrir** abre a conversa daquela solicitação ou pedido.
- Não cite datas nem prazos na narração; mostre só.
- A coluna "Com você desde" mostra a data em que a tarefa chegou; "produto no sistema desde …" vem da linha do Booking.

### Pontos a confirmar

- ⚠ Pendências geradas por um **pagamento a confirmar** ("Confirmar recebimento: pedido #n") e pela **validação da invoice** saem com o título em português mesmo para quem usa zh/en (`tasks.ts` não define `text` nessas pendências). Conferir na gravação; se aparecer, gravar a tela como está e avisar o dono.
- ⚠ A pendência de recebimento não pertence a nenhuma das 11 etapas: aparece na lista e no filtro "Tipo", não na faixa.
- A faixa teve 7 etapas até 16/11/2026, 13 até 17/12/2026 e agora tem 11 (saíram Ficha de compra e Aprovar a arte). Os links antigos `?type=supplier.sheet` e `?type=supplier.art` abrem a lista inteira.
- ⚠ Se o mapa da jornada deve acender as etapas 3 (cotação), 5, 6 e 7 ou todas as nove: usei 1, 3, 5, 6 e 7 por causa do que o fornecedor faz.

---

## FOR-02 · Responder à solicitação do Booking

> **Promessa:** ao final do vídeo você sabe dizer à Wellmix se faz o item, com preço por peça, moeda, pedido mínimo e prazo, e sabe até quando pode mudar a resposta.

| Ficha                 |                                                                                                                                  |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Série e papel         | Fornecedor                                                                                                                       |
| Conta de gravação     | `supplier.a@china.com`, tela em **zh** (en: `supplier.b@china.com` com uma solicitação aberta para ele)                           |
| Duração-alvo          | 3:30                                                                                                                             |
| Ponto da jornada      | Etapa 1 de 9: Produto e Booking (solicitação ao fornecedor)                                                                       |
| Telas e rotas         | `/app/notifications`, `/app/supplier-requests`, `/app/supplier-requests/[id]`                                                     |
| Dados antes de gravar | A Wellmix subiu a planilha de booking do Shenzhen Supplier A com a jarra (UTL-001), fechou o booking e, na **Seleção de itens**, abriu a solicitação com "O que a Wellmix precisa no produto" (ex.: tampa de bambu) e quantidade 1.200. Ponto `antes-FOR-02` |
| Depois deste vídeo    | A solicitação fica **Respondida**. A Wellmix aprova (o fornecedor é avisado) ou recusa; aprovada, a Wellmix cadastra o produto e cria o pedido, e o Die Cut chega em Pendências (FOR-04). A Pre-order de compra (FOR-03) é o caminho da recompra |
| Antes · Próximo       | FOR-01 · FOR-03                                                                                                                  |
| Idiomas               | pt (base), en, zh                                                                                                                |

### Roteiro

**Cena 1 · 0:00–0:10 · Gancho · `/app/notifications`**

- 🎬 Imagem: o sino com o número 1. A tela **Notificações**, bloco "Precisa de você": "Wellmix 新询单第 1 号" (em en: "New Wellmix request no. 1"), tipo "Sua vez", "Agora é com você".
- 🎙 Narração: "A Wellmix quer saber se você faz esta jarra. Em três minutos você responde, com preço, pedido mínimo e prazo."
- 🔤 Na tela: `[TÍTULO]` "FOR-02 · Responder à solicitação do Booking"; `[SETA]` "Chegou pelo sino".
- ✂️ Edição: vinheta antes; título em 2 s.

**Cena 2 · 0:10–0:25 · Onde estou na jornada**

- 🎬 Imagem: a mesma tela; o mapa aparece sobre ela.
- 🎙 Narração: "Este é o primeiro contato com a Wellmix: ela escolheu um item do seu booking e pergunta se você faz."
- 🔤 Na tela: `[MAPA etapa 1]` "Produto e Booking" acesa; `[QUEM VÊ]` "Só o seu cadastro vê esta solicitação".
- ✂️ Edição: o mapa sai em 8 s.

**Cena 3 · 0:25–0:45 · Resolver o aviso · `/app/notifications` → `/app/supplier-requests/[id]`**

- 🎬 Imagem: clicar em **Resolver** ("去处理") na linha do aviso. A página **Solicitação ao fornecedor nº 1** abre, com a situação **Aberta**.
- 🎙 Narração: "Clique em Resolver. O sistema abre a solicitação e marca o aviso como lido. Ela também fica em Solicitações ao fornecedor, no menu Pedidos."
- 🔤 Na tela: `[PASSO 1/6] Clique em Resolver`; `[BOTÃO] "Resolver"`; `[DICA]` "Menu Pedidos → Solicitações ao fornecedor lista todas."
- ✂️ Edição: `[CORTE]` na abertura da página.

**Cena 4 · 0:45–1:25 · O que a Wellmix pede · `/app/supplier-requests/[id]`**

- 🎬 Imagem: o cartão **O que a Wellmix pede**: item e código, **Quantidade** (1.200 peças), **Preço do booking** (1,25 USD FOB), MOQ, **O que a Wellmix precisa no produto** (o texto livre), medidas, peso, CBM, material, embalagem. O cursor percorre cada bloco.
- 🎙 Narração: "À esquerda, o que a Wellmix pede: o item da sua planilha, a quantidade e, em destaque, o que ela precisa no produto, como a tampa de bambu. Confira o preço do booking e as medidas."
- 🔤 Na tela: `[PASSO 2/6] Leia o pedido`; `[SETA]` "O que a Wellmix precisa no produto"; `[SETA]` "Preço do seu booking"; `[QUEM VÊ]` "O fornecedor não vê outros itens nem outros fornecedores".
- ✂️ Edição: `[ZOOM 150 %]` no texto de necessidades; 2 s parado.

**Cena 5 · 1:25–2:10 · Responder "Sim, faço" · `/app/supplier-requests/[id]`**

- 🎬 Imagem: no cartão **Resposta do fornecedor**, em **Faz o que foi pedido?** escolher "Sim, faço"; digitar **Preço por peça** 1,40; **Moeda** USD; **Pedido mínimo (peças)** 1000; **Prazo de produção (dias)** 35; em **Observação**, uma frase. Clicar em **Enviar resposta**.
- 🎙 Narração: "Em Faz o que foi pedido, escolha Sim, faço. Digite o preço por peça, a moeda, o pedido mínimo e o prazo de produção. Use Observação para avisar de algo, como a tampa. Clique em Enviar resposta."
- 🔤 Na tela: `[PASSO 3/6] Escolha "Sim, faço" e preencha`; `[BOTÃO] "Enviar resposta"`; `[SETA]` "Obrigatório se faz: preço por peça"; `[DICA]` "Pedido mínimo, prazo e observação são opcionais, mas ajudam a decidir."
- ✂️ Edição: digitação em tempo real; mostrar 2 s o formulário preenchido.

**Cena 6 · 2:10–2:35 · Erro: faltou o preço · `/app/supplier-requests/[id]`**

- 🎬 Imagem: repetir com "Sim, faço" sem preço e clicar em **Enviar resposta**: a faixa vermelha aparece no alto.
- 🎙 Narração: "Se disser que faz e esquecer o preço, o sistema avisa: informe o preço por peça. Preencha e envie de novo."
- 🔤 Na tela: `[ERRO COMUM]` "Informe o preço por peça para dizer que faz."; correção em verde.
- ✂️ Edição: gravar este erro **antes** da resposta certa e cortar a ordem na montagem.

**Cena 7 · 2:35–3:05 · Resultado e mudança de ideia · `/app/supplier-requests/[id]`**

- 🎬 Imagem: o aviso verde "Resposta registrada."; a situação vira **Respondida**; o cartão mostra "Faz: 1,4 USD", o pedido mínimo, o prazo, a observação e "Respondido em …". Abaixo, a frase "Você pode mudar a resposta até a Wellmix decidir." e o formulário preenchido de novo. Mostrar também, em tela dividida, a opção "Não faço" (sem preço).
- 🎙 Narração: "Pronto: a situação virou Respondida. Se mudar de ideia, edite e envie de novo, até a Wellmix decidir. Se não fizer o item, escolha Não faço: não precisa de preço."
- 🔤 Na tela: `[PASSO 4/6] Confira a resposta`; `[ZOOM 150 %]` em "Você pode mudar a resposta até a Wellmix decidir."; `[ATENÇÃO]` "Depois da decisão da Wellmix a resposta não muda mais."
- ✂️ Edição: tela dividida para a opção "Não faço".

**Cena 8 · 3:05–3:20 · E agora? · `/app/notifications`**

- 🎬 Imagem: abrir o sino depois de a Wellmix aprovar. O aviso "Solicitação nº 1 aprovada" (tipo "Concluído") aparece em "Novidades". Abrir a solicitação: a situação é **Aprovada** e não há mais formulário.
- 🎙 Narração: "A Wellmix decide: aprova, recusa ou cancela, e você é avisado no sino. Aprovada, os próximos passos chegam pelo portal."
- 🔤 Na tela: `[PASSO 5/6] Acompanhe pelo sino`; `[DEPOIS]` "A Wellmix aprova, cadastra o produto e cria o pedido. O Die Cut chega em Pendências (FOR-04)."
- ✂️ Edição: cartão `[DEPOIS]` em 4 s.

**Cena 9 · 3:20–3:30 · Resumo e próximo vídeo**

- 🎬 Imagem: fundo vermelho com a lista; no fim, miniatura do FOR-03.
- 🎙 Narração: "Resumindo: abra o aviso, confira o pedido, diga se faz e informe preço, pedido mínimo e prazo. Próximo: a Pre-order de compra, quando a Wellmix compra de novo."
- 🔤 Na tela: `[RESUMO]` "1 Abra o aviso · 2 Leia o pedido · 3 Sim, faço ou Não faço · 4 Preço, pedido mínimo, prazo · 5 Mude até a Wellmix decidir"; "Próximo: FOR-03".
- ✂️ Edição: fade para a vinheta de encerramento.

### Erros comuns

- **Erro:** "Sim, faço" sem preço. Mensagem: "Informe o preço por peça para dizer que faz." → **Correção:** digite o preço por peça.
- **Erro:** responder depois da decisão. Mensagem: "A Wellmix já decidiu esta solicitação: a resposta não muda mais." → **Correção:** fale com a Wellmix pelas Mensagens.
- **Erro:** valor ilegível ou zero. Mensagem: "Algum valor não dá para ler. Use números maiores que zero." → **Correção:** use números positivos; pedido mínimo e prazo são inteiros.
- **Erro:** abrir uma solicitação de outro cadastro. Mensagem: "Página não encontrada" (404) → **Correção:** só as do seu cadastro aparecem na lista.

### Passo a passo em texto

1. Abra o sino e clique em **Resolver** no aviso "Nova solicitação da Wellmix nº N", ou vá a **Pedidos → Solicitações ao fornecedor** e abra a linha.
2. Leia **O que a Wellmix pede**: item, **Quantidade**, **Preço do booking**, MOQ, **O que a Wellmix precisa no produto**, medidas e embalagem.
3. Em **Faz o que foi pedido?**, escolha **Sim, faço** ou **Não faço**.
4. Se faz, digite **Preço por peça** (obrigatório) e escolha a **Moeda**. Se quiser, informe **Pedido mínimo (peças)**, **Prazo de produção (dias)** e **Observação**.
5. Clique em **Enviar resposta**. A situação vira **Respondida**.
6. Pode mudar a resposta e enviar de novo até a Wellmix decidir (**Aprovada**, **Recusada** ou **Cancelada**).
7. Acompanhe a decisão no sino.

### Legendas na tela em EN e ZH

| Marca                    | EN                                         | ZH                          |
| ------------------------ | ------------------------------------------ | --------------------------- |
| Menu                     | Orders → Supplier requests                 | 订单 → 供应商询单           |
| Título do aviso          | New Wellmix request no. {n}                | Wellmix 新询单第 {n} 号     |
| Botão do aviso           | Resolve                                    | 去处理                      |
| Título da página         | Supplier request no. {n}                   | 供应商询单第 {n} 号         |
| Situações                | Open · Answered · Approved · Declined · Cancelled | 待回复 · 已回复 · 已批准 · 已拒绝 · 已取消 |
| Cartão do pedido         | What Wellmix asks                          | Wellmix 的要求              |
| Campos                   | Quantity · Booking price                   | 数量 · Booking 价格         |
| Texto livre              | What Wellmix needs in the product          | Wellmix 对产品的要求        |
| Cartão da resposta       | Supplier's answer                          | 供应商回复                  |
| Pergunta                 | Can you do what was asked?                 | 能否按要求生产？            |
| Opções                   | Yes, I can · No, I can't                   | 可以 · 不可以               |
| Campos                   | Price per piece · Currency · Minimum order (pieces) · Production lead time (days) · Note | 单价 · 币种 · 最小起订量（件） · 生产周期（天） · 备注 |
| Botão                    | Send answer                                | 发送回复                    |
| Aviso de sucesso         | Answer recorded.                           | 回复已记录。                |
| Frase de mudança         | You can change the answer until Wellmix decides. | 在 Wellmix 决定之前，您可以修改回复。 |
| Erro (sem preço)         | Enter the price per piece to say you can do it. | 如能生产，请填写单价。  |
| Erro (decidida)          | Wellmix has already decided this request: the answer no longer changes. | Wellmix 已对该询单作出决定：回复不能再修改。 |
| Resposta na lista        | Can do: {price} · Cannot do                | 可以生产：{price} · 无法生产 |
| Aviso de decisão         | Request no. {n} approved                   | 询单第 {n} 号已批准         |
| PASSO 1/6                | Click Resolve                              | 点击"去处理"                |
| PASSO 2/6                | Read the request                           | 阅读询单                    |
| PASSO 3/6                | Choose "Yes, I can" and fill in            | 选择"可以"并填写            |
| PASSO 4/6                | Check your answer                          | 核对您的回复                |
| PASSO 5/6                | Follow the decision in the bell            | 在铃铛中跟进结果            |

### Narração completa em EN

| Cena (tempo)   | Texto |
| -------------- | ----- |
| 1 (0:00–0:10)  | Wellmix wants to know if you make this glass jar. In three minutes you answer, with price, minimum order and lead time. |
| 2 (0:10–0:25)  | This is the first contact with Wellmix: it picked an item from your booking and asks whether you make it. |
| 3 (0:25–0:45)  | Click Resolve. The system opens the request and marks the notice as read. It also stays in Supplier requests, under the Orders menu. |
| 4 (0:45–1:25)  | On the left, what Wellmix asks: the item from your spreadsheet, the quantity and, highlighted, what Wellmix needs in the product, like the bamboo lid. Check the booking price and the measurements. |
| 5 (1:25–2:10)  | Under "Can you do what was asked", choose Yes, I can. Type the price per piece, the currency, the minimum order and the production lead time. Use Note to warn about anything. Click Send answer. |
| 6 (2:10–2:35)  | If you say you can do it but forget the price, the system warns you: enter the price per piece. Fill it in and send again. |
| 7 (2:35–3:05)  | Done: the status is now Answered. If you change your mind, edit and send again, until Wellmix decides. If you do not make the item, choose No, I can't: no price needed. |
| 8 (3:05–3:20)  | Wellmix decides: approves, declines or cancels, and you are notified in the bell. Once approved, the next steps come through the portal. |
| 9 (3:20–3:30)  | In short: open the notice, check the request, say if you can do it, and give price, minimum order and lead time. Next: the purchase Pre-order, when Wellmix buys again. |

### Narração completa em ZH

| Cena (tempo)   | Texto |
| -------------- | ----- |
| 1 (0:00–0:10)  | Wellmix 想知道您能不能生产这款玻璃罐。三分钟内，您就能回复价格、起订量和交期。 |
| 2 (0:10–0:25)  | 这是和 Wellmix 的第一次联系：它从您的 Booking 里选了一个条目，问您能不能生产。 |
| 3 (0:25–0:45)  | 点击"去处理"。系统会打开询单，并把通知标为已读。它也会保留在"订单"菜单的"供应商询单"里。 |
| 4 (0:45–1:25)  | 左边是 Wellmix 的要求：您表格里的条目、数量，以及重点的"Wellmix 对产品的要求"，比如竹盖。请核对 Booking 价格和尺寸。 |
| 5 (1:25–2:10)  | 在"能否按要求生产"里选择"可以"。填写单价、币种、最小起订量和生产周期。有需要说明的，写在备注里。然后点击"发送回复"。 |
| 6 (2:10–2:35)  | 如果选了能生产，却忘了填单价，系统会提示：请填写单价。补上以后再发送一次。 |
| 7 (2:35–3:05)  | 好了，状态变成"已回复"。如果改变主意，修改后再发一次，直到 Wellmix 作出决定。如果不能生产，选"不可以"，不用填单价。 |
| 8 (3:05–3:20)  | Wellmix 会批准、拒绝或取消，您在铃铛里会收到通知。批准后，后续步骤会通过门户通知您。 |
| 9 (3:20–3:30)  | 小结：打开通知，核对要求，说明能不能生产，并填写单价、起订量和交期。下一个视频：Wellmix 再次采购时的采购 Pre-order。 |

### Notas de gravação

- Prepare o ponto `antes-FOR-02` com a solicitação **Aberta** e o aviso não lido. O texto "O que a Wellmix precisa no produto" deve estar preenchido (senão a tela mostra "Nada além do item como está.").
- A solicitação **não** gera pendência: não procure na faixa de etapas (cena 1 mostra o sino de propósito).
- O **Preço do booking** e o **MOQ** que o fornecedor vê são os da planilha dele mesmo (cópia do item); não aparece preço de venda.
- Quando a solicitação é do fornecedor B (en), repita a preparação com a planilha dele; a conta A não vê a de B.
- Preço digitado "1,40" aparece depois como "1,4 USD" (sem zero à direita).
- Grave a cena 6 (erro) antes da 5.

### Pontos a confirmar

- ⚠ O aviso original "Sua vez" **continua não lido** depois de o fornecedor responder (só some ao clicar em "Resolver"). A cena 3 usa o botão de propósito; confirmar com o dono se deve sumir ao responder.
- ⚠ Depois da aprovação, a Wellmix cadastra o produto (Cadastrar produto) e cria o pedido; o Die Cut chega ao fornecedor com o pedido (FOR-04). O tempo entre a aprovação e o pedido não é fixo. A Pre-order de compra (FOR-03) é outro caminho, o da recompra.
- ⚠ Sem login, a solicitação não chega ao fornecedor: a Wellmix registra a resposta por ele. Este vídeo supõe fornecedor com login.

---

## FOR-03 · Responder à Pre-order de compra (cotação)

> **Promessa:** ao final do vídeo você sabe responder à Pre-order de compra da Wellmix dentro do prazo: moeda e preço, termos comerciais, ficha técnica e envio, e sabe o que fazer quando vier uma contraproposta.

| Ficha                 |                                                                                                                                                                                                                 |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Série e papel         | Fornecedor                                                                                                                                                                                                      |
| Conta de gravação     | `supplier.a@china.com` (Li Wei), tela em **zh**; versão en com `supplier.b@china.com` (Chen Yu)                                                                                                                  |
| Duração-alvo          | 4:30                                                                                                                                                                                                            |
| Ponto da jornada      | Etapa 3 de 9: Cotação (caminho da recompra: encomenda ou reposição de produto do catálogo; o produto novo vem do Book, FOR-02) |
| Telas e rotas         | `/app` (Pendências), `/app/tasks?type=supplier.request` (etapa "Responder a solicitação"), `/app/notifications`, `/app/supplier-requests` (menu "Pre-orders"), `/app/purchase-quotes/[id]` (lista dos produtos), `/app/purchase-quotes/[id]?item=prod-jarra` (tela do produto) |
| Dados antes de gravar | (1) `admin@wellmix.com`: no cadastro do Shenzhen Supplier A (`/app/suppliers/fornecedor-a?tab=info`), em "Grupo de produto (família)", marcar UTILIDADES DOMESTICAS (20000000) e "Gravar as famílias" (o mesmo no Guangzhou Supplier B para a versão en). Em Configurações → Preços e fiscal, o câmbio manual de reserva (USD, RMB e EUR), para a conversão da cena 5 ter câmbio mesmo sem a cotação do dia; em Encomendas e vendas, "Prazo da Pre-order de compra (horas)" no padrão, 24. (2) `operador@wellmix.com` (Planner e Comprador): Reposição → "+ Adicionar" → Jarra de vidro 1,5 L (UTL-001), 1.200 peças, "Caixa inner exigida pelo cliente" = Sim, 2 "Peças por inner" → Enviar. (3) Ainda como operador: Estratégia de compra → card da reposição → "Cotar com outros fornecedores", só Shenzhen Supplier A marcado (e B, para gravar en na mesma Pre-order) → "Confirmar o envio". A Pre-order de compra nasce com o convite, o prazo de 24 h e o aviso no sino. Outro caminho: uma encomenda da jarra feita pelo cliente vira Pre-order sozinha (Configurações: "Encomenda vira Pre-order sozinha", `autoQuoteOrders`, padrão Sim) e convida o fornecedor da última compra e os parceiros da família. Pontos de salvamento: `antes-FOR-03` (convite aberto, sem resposta, aviso não lido) e `FOR-03-enviada` (resposta enviada, para a cena 10) |
| Depois deste vídeo    | A resposta fica **Respondida** e o Comprador é avisado ("nova resposta"). A Wellmix compara, pode devolver com contraproposta ou pedir amostra; o Comprador escolhe a vencedora e a Diretoria de compras aprova. A vencedora recebe "Sua Pre-order nº N foi a escolhida" e o item vira Solicitação em Pre-orders, já com o preço e as condições dela. Depois vêm o Die Cut (FOR-04) e a assinatura do pedido (FOR-07) |
| Antes · Próximo       | FOR-02 · FOR-04                                                                                                                                                                                                 |
| Idiomas               | pt (base), en, zh                                                                                                                                                                                               |

### Roteiro

**Cena 1 · 0:00–0:10 · Gancho · `/app`**

- 🎬 Imagem: a tela **Minhas pendências** de Li Wei com a etapa "Responder a solicitação" em âmbar e o número 1. Na tabela, a linha "Pre-order de compra nº 1" (zh: "第 1 号采购 Pre-order"), detalhe "Jarra de vidro 1,5 L · 1.200 un". O cursor repousa na linha.
- 🎙 Narração: "A Wellmix quer comprar mais jarras e pede o seu preço. Você tem um prazo em horas: veja como responder sem perder nada."
- 🔤 Na tela: `[TÍTULO]` "FOR-03 · Responder à Pre-order de compra"; `[ZOOM 150 %]` na etapa acesa.
- ✂️ Edição: vinheta de 6,8 s antes; música a −28 dB ao começar a voz.

**Cena 2 · 0:10–0:22 · Onde estou na jornada · `/app`**

- 🎬 Imagem: a mesma tela; o mapa da jornada aparece sobre ela.
- 🎙 Narração: "Na cotação, a Wellmix pede preço a um ou mais fornecedores. Cada um responde no próprio prazo, sem ver os outros nem o cliente."
- 🔤 Na tela: `[MAPA etapa 3]` "Cotação" acesa; `[QUEM VÊ]` "Você vê só a sua resposta: nunca os outros convidados, as respostas deles nem o cliente."
- ✂️ Edição: o mapa sai em 8 s.

**Cena 3 · 0:22–0:42 · Abrir a pendência · `/app/tasks?type=supplier.request` → `/app/purchase-quotes/[id]`**

- 🎬 Imagem: o sino com o aviso "Wellmix: Pre-order de compra nº 1" ("A Wellmix pede o seu preço e a condição de envio. Você tem 24 h para responder."). Voltar às Pendências, tocar na etapa **Responder a solicitação**: a lista filtra e aparece a ajuda da etapa ("…Na Pre-order de compra, responda preço, moeda, ficha técnica e condições até o prazo."). A coluna "Com você desde" mostra a data do convite. Clicar em **Abrir**. Em corte rápido, o menu **Meus books → Pre-orders** com a mesma linha, Tipo "Pre-order de compra", na aba "Em negociação".
- 🎙 Narração: "O aviso chega no sino e a tarefa acende a etapa Responder a solicitação. Toque na etapa e clique em Abrir. Ela também fica no menu Pre-orders, com o tipo Pre-order de compra."
- 🔤 Na tela: `[PASSO 1/8] Abra a pendência`; `[BOTÃO] "Responder a solicitação"`; `[BOTÃO] "Abrir"`; `[SETA]` "Com você desde = o dia do convite"; `[DICA]` "Menu Meus books → Pre-orders: convites de book, solicitações e Pre-orders de compra numa tabela só."
- ✂️ Edição: `[ZOOM 150 %]` no texto de ajuda; `[CORTE]` para o menu Pre-orders (3 s) e de volta.

**Cena 4 · 0:42–1:02 · O prazo e a lista dos produtos · `/app/purchase-quotes/[id]`**

- 🎬 Imagem: o título **Pre-order de compra nº 1** e o subtítulo "Responda em até 24 h: incoterm, moeda e preço por item, prazo de produção, porto e pedido mínimo." No cartão **Produtos da Pre-order**, a linha da jarra com Situação "Esperando resposta", Status "Aguardando você", Prazo resposta "Faltam 23 h 50 min" e, embaixo, "Vence em … (Brasília) · … (China)"; as colunas de venda ("Valor s/ IPI", "Valor com IPI", "Valor IPI com frete") com "—"; "Sua resposta": "Falta preencher". Clicar no nome do produto.
- 🎙 Narração: "Cada produto tem uma linha, com o prazo: quanto falta e a hora exata em Brasília e na China. Falta preencher mostra o que ainda espera por você. Clique no produto para abrir a tela dele."
- 🔤 Na tela: `[PASSO 2/8] Confira o prazo e abra o produto`; `[SETA]` "Hora de Brasília e da China"; `[BOTÃO] "Abrir o produto"`; `[QUEM VÊ]` "Os preços de venda da Wellmix não aparecem para você: ficam '—'."; `[DICA]` "Perto do fim do prazo, o sino lembra uma vez: 'Lembrete: Pre-order de compra nº 1 vence em breve'."
- ✂️ Edição: `[ZOOM 150 %]` em "Faltam … · Vence em …"; 2 s parado.

**Cena 5 · 1:02–1:32 · Moeda e preço · `/app/purchase-quotes/[id]?item=prod-jarra`**

- 🎬 Imagem: a tela do produto ("Produto 1 de 1"). À esquerda, a jarra, "Quantidade: 1.200 un" e "Programação de entrega"; à direita, fixa, a **Conversa · Jarra de vidro 1,5 L**. No alto do formulário, o aviso **Atualização da ficha do produto**. Em **Moeda**, "Yuan (RMB)" já escolhido; em **Preço unitário**, digitar 9-8-0: o campo mostra "¥ 9.80" (o Yuan usa ponto decimal) e, embaixo, "Digite só os números: 4000 vira 40.00." Numa tomada à parte: trocar para "Dólar (USD)": o preço é convertido, aparece "Convertido de ¥ 9.80 · câmbio de …" e o botão **Manter os valores digitados**; voltar para "Yuan (RMB)" e redigitar 980.
- 🎙 Narração: "Na tela do produto, a conversa com a Wellmix fica à direita. Primeiro a moeda: o Yuan já vem escolhido. Depois o preço por peça: digite só os números, as casas decimais entram sozinhas. Novecentos e oitenta vira nove e oitenta. Trocou a moeda? O preço é convertido pelo câmbio do dia. Era só a moeda errada? Clique em Manter os valores digitados."
- 🔤 Na tela: `[PASSO 3/8] Moeda primeiro, depois o preço`; `[SETA]` "Moeda: RMB, USD, EUR ou BRL"; `[SETA]` "980 → 9.80"; `[BOTÃO] "Manter os valores digitados"`; `[DICA]` "A moeda é uma só para todos os produtos da Pre-order."
- ✂️ Edição: digitação em tempo real, `[ZOOM 150 %]` no campo do preço; a troca de moeda em tela dividida.

**Cena 6 · 1:32–2:02 · Termos comerciais · `?item=prod-jarra`**

- 🎬 Imagem: o bloco **Termos comerciais**: **Incoterm** em "FOB"; **Prazo de produção** 35 (com "dias" dentro do campo); **Pedido mínimo** 600 (com "pçs"); **Porto de embarque** "Shenzhen" e "+ Adicionar porto" com "Guangzhou". Em seguida, trocar o Incoterm para "EXW": abre **Valor do Incoterm (EXW)** com a dica "Quanto custa levar a mercadoria da fábrica até o porto, na moeda da Pre-order."; voltar para "FOB".
- 🎙 Narração: "Em Termos comerciais, escolha o Incoterm, a regra de entrega: FOB entrega no porto; EXW, na fábrica. No EXW, informe também quanto custa levar até o porto. Depois, o prazo de produção e o pedido mínimo deste produto, e um ou mais portos de embarque."
- 🔤 Na tela: `[PASSO 4/8] Termos comerciais`; `[SETA]` "Prazo e pedido mínimo: deste produto"; `[BOTÃO] "Adicionar porto"`; `[ATENÇÃO]` "No EXW, o Valor do Incoterm é obrigatório."
- ✂️ Edição: `[ZOOM 150 %]` no campo do EXW quando ele aparece.

**Cena 7 · 2:02–2:47 · Ficha técnica · `?item=prod-jarra`**

- 🎬 Imagem: o bloco **Ficha técnica** com a dica "Preencha com o produto e a embalagem que vocês vão fornecer." Linha 1: **Código na fábrica** "SZA-JAR15" (ao lado, a caixa "Sem código") e **Peças por caixa master** 6. Linha travada, em azul: **Peças por inner** 2 pçs, selo "Exigência do cliente" e "Não dá para mudar aqui. Se não puder atender, explique na observação." Linha 2: **Peso líquido por peça (kg)** 0,62; **Peso bruto da caixa master (kg)** 4,2 (embaixo, "Peso bruto por peça: 0,7 kg"); a caixa **Sem peso** (marcar e desmarcar: o campo trava, mostra "Peso bruto não informado" e o número volta); **CBM por caixa (m³)** em branco. Linha 3: **Comprimento (cm)** 50, **Largura (cm)** 30, **Altura (cm)** 30 e "Pelas medidas: 0,045 m³." Linha 4: **Material**: buscar "玻璃" e escolher "Vidro"; buscar "竹" e escolher "Bambu" (as duas etiquetas no campo). Embaixo: "Pela sua caixa: 200 caixas master · 9 m³."
- 🎙 Narração: "Na ficha técnica, informe o código na fábrica, ou marque Sem código, e as peças por caixa master. Se o cliente exigiu caixa inner, ela vem travada: se não atender, explique na observação. Depois, o peso líquido por peça e o peso bruto da caixa. Não sabe o bruto? Marque Sem peso. Ponha as três medidas da caixa, ou só o CBM, o volume dela. O material sai da lista: busque e escolha um ou mais. Embaixo, o portal conta as caixas pela sua caixa."
- 🔤 Na tela: `[PASSO 5/8] Preencha a ficha técnica`; `[SETA]` "Exigência do cliente: travada"; `[SETA]` "Sem peso: só quando não souber o bruto"; `[SETA]` "Medidas ou CBM"; `[SETA]` "Pela sua caixa: caixas e m³ da programação"; `[DICA]` "A ficha é pedida uma vez por produto. Nas próximas Pre-orders da jarra, só o preço e os termos."
- ✂️ Edição: acelerar 2× a digitação dos números (nunca cortar); `[ZOOM 150 %]` na linha travada do inner e no "Pela sua caixa".

**Cena 8 · 2:47–3:07 · Foto na balança e quem já vendeu · `?item=prod-jarra`**

- 🎬 Imagem: **Observação** com uma frase curta ("Tampa de bambu natural, sem verniz."). Abaixo, **Foto na balança (opcional)**, "Uma peça na balança, com o peso à vista." → **Enviar foto** → a miniatura da foto aparece ao lado e o botão vira **Trocar a foto**. Em tela dividida, a ficha de um fornecedor que já vendeu o produto: os campos vêm preenchidos, o campo mudado fica amarelo com "Cadastro: …" e o selo "Corrigido", e no fim a caixa **Confirmo os dados deste produto** ("Marque mesmo sem mudar nada: é a sua confirmação.").
- 🎙 Narração: "A foto na balança é opcional: uma peça com o peso à vista. Se você já vendeu este produto à Wellmix, a ficha vem preenchida: confira, corrija o que mudou e marque Confirmo os dados deste produto."
- 🔤 Na tela: `[PASSO 6/8] Foto na balança e confirmação`; `[BOTÃO] "Enviar foto"`; `[BOTÃO] "Confirmo os dados deste produto"`; `[QUEM VÊ]` "A foto só abre para a Wellmix e para você."
- ✂️ Edição: tela dividida para o caso "já vendeu" (ver Notas de gravação).

**Cena 9 · 3:07–3:42 · Rascunho, envio e o erro comum · `?item=prod-jarra` → `/app/purchase-quotes/[id]?answered=1`**

- 🎬 Imagem: ao lado dos botões, "Rascunho salvo às 10:42". Recarregar a página: aparece "Recuperamos o que você tinha digitado (salvo automaticamente). Confira e envie quando estiver pronto." e tudo volta. Apagar o porto e clicar em **Enviar a Pre-order**: o quadro "Para enviar, falta preencher:" fica vermelho com "Porto de embarque", o campo fica vermelho e a tela rola até ele. Preencher e clicar de novo: volta a lista dos produtos com o aviso verde "Pre-order enviada. Você pode corrigir até … (Brasília) · … (China), enquanto a Wellmix não escolher a vencedora.", Situação "Respondida", Status "Aguardando Wellmix" e "Preenchido". Por fim, apontar o botão **Não vou cotar**.
- 🎙 Narração: "Tudo o que você digita é salvo sozinho: se a página recarregar, volta como estava. Clique em Enviar a Pre-order. Faltou algo? O quadro vermelho diz o quê. Enviada, você ainda corrige até o prazo, enquanto a Wellmix não escolhe. Não vai cotar? Clique em Não vou cotar."
- 🔤 Na tela: `[PASSO 7/8] Envie a Pre-order`; `[BOTÃO] "Enviar a Pre-order"`; `[ERRO COMUM]` "Para enviar, falta preencher: Porto de embarque"; `[BOTÃO] "Não vou cotar"`; `[ATENÇÃO]` "Passado o prazo, ou escolhida a vencedora, a resposta não muda mais."
- ✂️ Edição: gravar o erro **antes** do envio certo; `[ZOOM 150 %]` no aviso verde com as duas horas.

**Cena 10 · 3:42–4:12 · Depois: contraproposta, amostra e vencedora · `/app/purchase-quotes/[id]` (ponto `FOR-03-enviada`)**

- 🎬 Imagem: o sino com "Pre-order nº 1: a Wellmix devolveu com contraproposta". Na Pre-order, o cartão **Negociação com a Wellmix** com "Contraproposta da Wellmix para Jarra de vidro 1,5 L", as etiquetas (Incoterm, moeda e preço, MOQ, dias), o comentário e "Corrija a sua resposta abaixo e envie de novo até … (Brasília) · … (China)." Abrir o produto (a contraproposta aparece também no alto da tela dele), mudar o preço e **Enviar a Pre-order** de novo. Em corte, na tela do produto, abaixo do formulário, o cartão **Fotos do produto e amostragem** (só quando a Wellmix marca a amostragem; sem a marca, ele se chama "Fotos do produto" e traz só as fotos de referência): "Sua amostra", **Adicionar foto ou vídeo** e **Enviar para a validação**. No fim, o aviso "Sua Pre-order nº 1 foi a escolhida".
- 🎙 Narração: "Depois do envio, a Wellmix compara as respostas. Se ela devolver uma contraproposta, você é avisado: corrija a resposta e envie de novo no prazo novo. Se pedir amostra, envie fotos e vídeos em Sua amostra. Escolhida, você recebe o aviso no sino, e o item segue em Pre-orders como Solicitação."
- 🔤 Na tela: `[PASSO 8/8] Acompanhe a negociação`; `[SETA]` "Contraproposta: prazo novo para corrigir"; `[BOTÃO] "Enviar para a validação"`; `[ATENÇÃO]` "Com a amostragem pedida, só vence quem tem a amostra aprovada (ou já vendeu o produto à Wellmix)."; `[DEPOIS]` "O Comprador escolhe a vencedora e a Diretoria de compras aprova. A escolhida recebe o aviso e a Pre-order vira Solicitação, com o seu preço e as suas condições."
- ✂️ Edição: três cortes secos (contraproposta, amostra, aviso de vencedora); cartão `[DEPOIS]` em 4 s.

**Cena 11 · 4:12–4:30 · Resumo e próximo vídeo**

- 🎬 Imagem: fundo vermelho com a lista; no fim, a miniatura do FOR-04.
- 🎙 Narração: "Resumindo: abra a pendência, escolha a moeda e o preço, preencha os termos e a ficha técnica, e envie antes do prazo. Próximo vídeo: o Die Cut."
- 🔤 Na tela: `[RESUMO]` "1 Abra a pendência · 2 Moeda, depois o preço · 3 Termos comerciais · 4 Ficha técnica · 5 Envie antes do prazo"; chamada "Próximo: FOR-04".
- ✂️ Edição: fade para a vinheta de encerramento (3 s).

### Erros comuns

- **Erro:** enviar com algo faltando. A tela não envia: o quadro "Para enviar, falta preencher:" fica vermelho com a lista por produto ("Jarra de vidro 1,5 L: Preço, Prazo de produção, Pedido mínimo, Medidas ou CBM da caixa master…") e "Porto de embarque"; os campos ficam vermelhos e a tela rola até o primeiro → **Correção:** preencha o que a lista mostra e clique de novo em "Enviar a Pre-order".
- **Erro:** EXW sem o valor. A lista mostra "Valor do Incoterm (EXW)" → **Correção:** informe quanto custa levar da fábrica ao porto, ou volte para FOB.
- **Erro:** quem já vendeu o produto e não marcou a confirmação. A lista mostra "Confirmação dos dados" (no servidor: "Marque "Confirmo os dados deste produto" em cada produto.") → **Correção:** marque "Confirmo os dados deste produto", mesmo sem mudar nada.
- **Erro:** o material não está na lista. A busca mostra "Nenhum material encontrado." e "Não achou o material? Fale com a Wellmix pela conversa da Pre-order." → **Correção:** escreva na conversa do produto; o material não é digitado livre.
- **Erro:** responder depois do prazo. A tela trava e mostra "A resposta que você enviou" com "O prazo para responder acabou em … (Brasília) · … (China). A Pre-order não aceita mais mudanças." (ou "Você não respondeu esta Pre-order.") → **Correção:** fale com a Wellmix pelas Mensagens.
- **Aviso (não trava o envio):** "As medidas dão … m³ e o CBM informado é … m³. Confira um dos dois." ou "O peso bruto da caixa é menor que o peso das peças dentro dela (… kg)." → **Correção:** confira a medida ou o peso antes de enviar.

### Passo a passo em texto

1. Abra o sino e clique em **Resolver** no aviso "Wellmix: Pre-order de compra nº N", ou, em **Pendências**, toque na etapa **Responder a solicitação** e clique em **Abrir**. A mesma Pre-order fica em **Meus books → Pre-orders** (Tipo "Pre-order de compra").
2. Em **Produtos da Pre-order**, confira o prazo na linha de cada produto ("Faltam … h … min" e "Vence em … (Brasília) · … (China)"; o mesmo aparece no alto da tela do produto) e clique em cada produto com "Falta preencher".
3. Escolha a **Moeda** (Yuan (RMB) vem escolhido; Dólar, Euro e Real também valem) e digite o **Preço unitário** só com números: 980 vira 9.80. Se trocar a moeda, o preço é convertido pelo câmbio do dia; "Manter os valores digitados" desfaz a conversão.
4. Em **Termos comerciais**, escolha o **Incoterm** (FOB ou EXW; no EXW, o **Valor do Incoterm (EXW)**), o **Prazo de produção** e o **Pedido mínimo** deste produto e um ou mais **Porto de embarque** ("Adicionar porto").
5. Na **Ficha técnica**: **Código na fábrica** (ou "Sem código"), **Peças por caixa master**, os pesos (ou "Sem peso" no bruto), as três medidas da caixa master ou o **CBM por caixa (m³)** e o **Material** escolhido na lista. Se aparecer "Exigência do cliente" no inner, ele não muda: se não atender, explique na **Observação**. Quem já vendeu o produto confere, corrige e marca **Confirmo os dados deste produto**.
6. Se quiser, envie a **Foto na balança (opcional)** em **Enviar foto**.
7. Clique em **Enviar a Pre-order**. Se faltar algo, a lista "Para enviar, falta preencher:" diz o quê. Tudo o que você digita é salvo sozinho, também se a página recarregar.
8. Até o prazo, e enquanto a Wellmix não escolher a vencedora, corrija e envie de novo. Para não participar, clique em **Não vou cotar**.
9. Se vier contraproposta, corrija a resposta no prazo novo e envie de novo. Se a Wellmix pedir amostra, envie fotos e vídeos em **Sua amostra** e clique em **Enviar para a validação**.

### Legendas na tela em EN e ZH

| Marca                      | EN                                                       | ZH                                         |
| -------------------------- | -------------------------------------------------------- | ------------------------------------------ |
| Etapa                      | Answer the request                                       | 答复询问                                    |
| Ajuda da etapa (trecho)    | In a purchase Pre-order, send price, currency, technical sheet and terms before the deadline. | 采购 Pre-order 请在截止前回复价格、币种、技术资料和条件。 |
| Pendência                  | Purchase Pre-order no. {n}                               | 第 {n} 号采购 Pre-order                     |
| Aviso do sino (assunto)    | Wellmix: purchase Pre-order no. {n}                      | Wellmix：第 {n} 号采购 Pre-order            |
| Aviso do sino (texto)      | Wellmix asks for your price and shipping terms. You have {hours} h to answer. | Wellmix 请您提供价格和发货条件。您有 {hours} 小时回复。 |
| Lembrete                   | Reminder: purchase Pre-order no. {n} is due soon         | 提醒：第 {n} 号采购 Pre-order 即将截止       |
| Botão da linha             | Open                                                     | 打开                                        |
| Menu                       | My books → Pre-orders                                    | 我的 Book → Pre-order                       |
| Tipo na lista              | Purchase Pre-order                                       | 采购 Pre-order                              |
| Abas da lista              | In negotiation · Closed                                  | 协商中 · 已结束                              |
| Título da tela             | Purchase Pre-order no. {n}                               | 第 {n} 号采购 Pre-order                     |
| Subtítulo                  | Answer within {hours} h: incoterm, currency and price per item, production lead time, port and minimum order. | 请在 {hours} 小时内回复：贸易术语、币种和每个商品的价格、生产周期、港口和最小起订量。 |
| Situação                   | Waiting for an answer · Answered · Declined · No answer in time | 等待回复 · 已回复 · 已拒绝 · 期限内未回复 |
| Status                     | Waiting for you · Waiting for Wellmix                    | 等待您 · 等待 Wellmix                        |
| Prazo                      | {h} h {m} min left · Due {br} (Brasília) · {cn} (China)  | 剩余 {h} 小时 {m} 分 · 截止 {br}（巴西利亚）· {cn}（中国） |
| Cartão                     | Pre-order products                                       | Pre-order 产品                              |
| Dica do cartão             | Open each product to enter the price and the technical sheet. Then send the Pre-order below. | 打开每个产品填写价格和技术资料，然后在下方发送报价。 |
| Colunas de venda           | Price w/o IPI · Price with IPI · Price with IPI and freight | 不含 IPI 价 · 含 IPI 价 · 含 IPI 及运费价 |
| Sua resposta               | Filled in · To fill in                                   | 已填写 · 待填写                              |
| Abrir o produto            | Open the product                                         | 打开产品                                    |
| Conversa                   | Conversation · {product}                                 | 对话 · {product}                            |
| Aviso da ficha             | Product sheet update                                     | 产品资料更新                                |
| Moeda                      | Currency                                                 | 币种                                        |
| Opções de moeda            | Yuan (RMB) · Dollar (USD) · Euro (EUR) · Real (BRL)      | 人民币 (RMB) · 美元 (USD) · 欧元 (EUR) · 雷亚尔 (BRL) |
| Preço                      | Unit price                                               | 单价                                        |
| Dica do preço              | Type only the digits: 4000 becomes 40.00.                | 只需输入数字：4000 即为 40.00。              |
| Conversão                  | Converted from {amount} · rate of {day}                  | 由 {amount} 换算 · {day} 汇率               |
| Botão da conversão         | Keep the typed values                                    | 保留输入的数值                               |
| Bloco                      | Commercial terms                                         | 商务条款                                    |
| Campos                     | Incoterm · Production lead time · Minimum order · Port of loading | 贸易术语 · 生产周期 · 最小起订量 · 装运港 |
| Unidades                   | days · pcs                                               | 天 · 件                                     |
| Botão do porto             | Add a port                                               | 添加港口                                    |
| EXW                        | Incoterm value (EXW)                                     | 贸易术语金额 (EXW)                           |
| Dica do EXW                | Cost to take the goods from the factory to the port, in the Pre-order currency. | 将货物从工厂运到港口的费用，按报价币种。 |
| Bloco                      | Technical sheet                                          | 技术资料                                    |
| Dica da ficha              | Fill in with the product and packaging you will supply.  | 请按贵司将要供应的产品和包装填写。            |
| Campos (linha 1)           | Factory code · No code · Pieces per master carton        | 工厂编码 · 无货号 · 每外箱件数               |
| Inner                      | Pieces per inner box · Customer requirement              | 每内盒件数 · 客户要求                         |
| Dica do inner              | It cannot be changed here. If you cannot meet it, explain in the note. | 此处不能修改。如无法满足，请在备注中说明。 |
| Campos (linha 2)           | Net weight per piece (kg) · Gross weight per master carton (kg) · No weight · CBM per carton (m³) | 单件净重 (kg) · 外箱毛重 (kg) · 无重量 · 每箱体积 (m³) |
| Peso por peça              | Gross weight per piece: {kg} kg                          | 单件毛重：{kg} kg                            |
| Sem peso marcado           | Gross weight not provided                                | 未提供毛重                                  |
| Campos (linha 3)           | Length (cm) · Width (cm) · Height (cm)                   | 长 (cm) · 宽 (cm) · 高 (cm)                  |
| CBM pelas medidas          | From the dimensions: {cbm} m³.                           | 按尺寸计算：{cbm} m³。                       |
| Material                   | Material · Search registered materials                   | 材质 · 搜索已登记的材料                       |
| Material ausente           | Can't find the material? Talk to Wellmix in the Pre-order chat. | 找不到材料？请通过 Pre-order 对话联系 Wellmix。 |
| Caixas                     | By your carton: {boxes} master cartons · {cbm} m³.       | 按贵司外箱：{boxes} 个外箱 · {cbm} m³。       |
| Quem já vendeu             | Our records: {value} · Corrected                         | 我们的登记：{value} · 已更正                  |
| Confirmação                | I confirm the data of this product                       | 我确认此产品的资料                           |
| Dica da confirmação        | Tick it even if nothing changed: it is your confirmation. | 即使没有修改也请勾选：这是您的确认。          |
| Observação                 | Notes                                                    | 备注                                        |
| Foto                       | Photo on the scale (optional) · Send photo · Replace the photo | 称重照片（选填） · 上传照片 · 更换照片     |
| Dica da foto               | One piece on the scale, with the weight visible.         | 一件产品放在秤上，重量清晰可见。              |
| Rascunho                   | Everything you type is saved automatically. · Draft saved at {time} | 您输入的内容会自动保存。 · 草稿已于 {time} 保存 |
| Rascunho recuperado        | We restored what you had typed (saved automatically). Check it and send when ready. | 已恢复您之前输入的内容（自动保存）。请检查后再提交。 |
| Botões de envio            | Send the Pre-order · I will not quote                    | 提交报价 · 我不报价                          |
| Falta preencher            | To send, please fill in:                                 | 提交前还需填写：                              |
| Sucesso                    | Quote sent. You can correct it until {br} (Brasília) · {cn} (China), while Wellmix has not chosen the winner. | 报价已发送。在 {br}（巴西利亚）· {cn}（中国）之前，且 Wellmix 尚未选定中标方时，您可以修改。 |
| Recusa                     | You declined this Pre-order. If you change your mind, you can answer until {br} (Brasília) · {cn} (China), while Wellmix has not chosen the winner. | 您已拒绝此 Pre-order。如改变主意，可在 {br}（巴西利亚）· {cn}（中国）之前、且 Wellmix 尚未选定中标方时回复。 |
| Trava do prazo             | The deadline to answer ended on {br} (Brasília) · {cn} (China). The quote no longer accepts changes. | 回复期限已于 {br}（巴西利亚）· {cn}（中国）结束。此 Pre-order 不再接受修改。 |
| Aviso da contraproposta    | Pre-order no. {n}: Wellmix sent a counterproposal        | Pre-order {n} 号：Wellmix 已还价              |
| Cartão da negociação       | Negotiation with Wellmix                                 | 与 Wellmix 的谈判                            |
| Contraproposta             | Wellmix counterproposal for {product}                    | Wellmix 对 {product} 的还价                  |
| Dica da contraproposta     | Update your answer below and send it again by {br} (Brasília) · {cn} (China). | 请在下方修改您的回复并于 {br}（巴西利亚）· {cn}（中国）前重新发送。 |
| Amostragem                 | Product photos and sampling · Your sample · Add photo or video · Submit for validation | 产品照片与样品 · 您的样品 · 添加照片或视频 · 提交验证 |
| Vencedora                  | Your Pre-order no. {n} was chosen                        | 您的第 {n} 号报价已中标                       |
| Vencedora (texto)          | Wellmix opened the request with the price and terms you quoted. | Wellmix 已按您的报价和条件发起申请。 |
| Fotos sem amostragem       | Product photos                                           | 产品照片                                    |
| PASSO 1/8                  | Open the task                                            | 打开待办                                    |
| PASSO 2/8                  | Check the deadline and open the product                  | 查看期限并打开产品                           |
| PASSO 3/8                  | Currency first, then the price                           | 先选币种，再填价格                           |
| PASSO 4/8                  | Commercial terms                                         | 商务条款                                    |
| PASSO 5/8                  | Fill in the technical sheet                              | 填写技术资料                                 |
| PASSO 6/8                  | Photo on the scale and confirmation                      | 称重照片和确认                               |
| PASSO 7/8                  | Send the Pre-order                                       | 提交报价                                    |
| PASSO 8/8                  | Follow the negotiation                                   | 跟进谈判                                    |
| RESUMO                     | Open the task · Currency, then price · Commercial terms · Technical sheet · Send before the deadline | 打开待办 · 先币种后价格 · 商务条款 · 技术资料 · 截止前提交 |

### Narração completa em EN

| Cena (tempo)    | Texto |
| --------------- | ----- |
| 1 (0:00–0:10)   | Wellmix wants more glass jars and asks for your price. The deadline is in hours: here is how to answer it right. |
| 2 (0:10–0:22)   | In the quotation, Wellmix asks one or more suppliers for a price. Each answers within its own deadline, without seeing the others or the customer. |
| 3 (0:22–0:42)   | The notice arrives in the bell, and the task lights up the step Answer the request. Tap the step and click Open. It also stays in the Pre-orders menu, with the type Purchase Pre-order. |
| 4 (0:42–1:02)   | Each product has a row, with the deadline: how much time is left and the exact time in Brasília and in China. To fill in shows what is still waiting for you. Click the product to open its page. |
| 5 (1:02–1:32)   | On the product page, the conversation with Wellmix is on the right. First the currency: Yuan is already selected. Then the unit price: type only the digits, the decimals come by themselves. Nine eight zero becomes nine point eight zero. Changed the currency? The price is converted at the day's rate. Was only the currency wrong? Click Keep the typed values. |
| 6 (1:32–2:02)   | Under Commercial terms, choose the Incoterm, the delivery rule: FOB delivers at the port, EXW at the factory. With EXW, also enter what it costs to take the goods to the port. Then the production lead time and the minimum order for this product, and one or more ports of loading. |
| 7 (2:02–2:47)   | In the technical sheet, enter the factory code, or tick No code, and the pieces per master carton. If the customer requires an inner box, it comes locked: if you cannot meet it, explain in the notes. Then the net weight per piece and the gross weight of the carton. Don't know the gross weight? Tick No weight. Enter the three carton dimensions, or just the CBM, its volume. The material comes from the list: search and pick one or more. Below, the portal counts the cartons by your carton. |
| 8 (2:47–3:07)   | The photo on the scale is optional: one piece with the weight visible. If you have already sold this product to Wellmix, the sheet comes filled in: check it, correct what changed, and tick I confirm the data of this product. |
| 9 (3:07–3:42)   | Everything you type is saved automatically: if the page reloads, it comes back as it was. Click Send the Pre-order. Something missing? The red box tells you what. Once sent, you can still correct it until the deadline, while Wellmix has not chosen. Not quoting? Click I will not quote. |
| 10 (3:42–4:12)  | After you send, Wellmix compares the answers. If it sends back a counterproposal, you are notified: correct your answer and send it again within the new deadline. If it asks for a sample, send photos and videos under Your sample. Once chosen, you get the notice in the bell, and the item stays in Pre-orders as a Request. |
| 11 (4:12–4:30)  | To sum up: open the task, choose the currency and the price, fill in the terms and the technical sheet, and send before the deadline. Next video: the Die Cut. |

### Narração completa em ZH

| Cena (tempo)    | Texto |
| --------------- | ----- |
| 1 (0:00–0:10)   | Wellmix 想再采购一批玻璃罐，请您报价。回复有小时期限，看看怎样一次答好。 |
| 2 (0:10–0:22)   | 在报价环节，Wellmix 会向一家或多家供应商询价。每家在自己的期限内回复，看不到其他供应商，也看不到客户。 |
| 3 (0:22–0:42)   | 通知会出现在铃铛里，待办会点亮"答复询问"环节。点击这个环节，再点"打开"。它也保留在 Pre-order 菜单里，类型是"采购 Pre-order"。 |
| 4 (0:42–1:02)   | 每个产品一行，显示期限：还剩多少时间，以及巴西利亚和中国的准确时间。"待填写"表示还在等您。点击产品，打开它的页面。 |
| 5 (1:02–1:32)   | 在产品页面，右边是和 Wellmix 的对话。先选币种，默认是人民币。再填单价：只输入数字，小数点会自动加上，输入 980 就是 9.80。更换币种时，价格会按当天汇率换算。只是币种选错了？点击"保留输入的数值"。 |
| 6 (1:32–2:02)   | 在"商务条款"里选择贸易术语：FOB 在港口交货，EXW 在工厂交货。选 EXW 时，还要填写从工厂运到港口的费用。然后填写这个产品的生产周期和最小起订量，以及一个或多个装运港。 |
| 7 (2:02–2:47)   | 在"技术资料"里，填写工厂编码，没有就勾选"无货号"，再填每外箱件数。如果客户要求内盒，这一项已锁定；无法满足请在备注中说明。接着填单件净重和外箱毛重，不知道毛重就勾选"无重量"。填写外箱的长宽高，或者只填体积 CBM。材质从列表中搜索选择，可以选多个。下方会按您的外箱算出箱数和体积。 |
| 8 (2:47–3:07)   | 称重照片是选填的：一件产品放在秤上，重量清晰可见。如果您以前向 Wellmix 供应过这个产品，资料会预先填好：请核对、更正，并勾选"我确认此产品的资料"。 |
| 9 (3:07–3:42)   | 您输入的内容会自动保存，页面刷新后也会恢复。点击"提交报价"。缺了什么，红框会告诉您。提交后，在期限内、Wellmix 选定之前，仍可修改。不打算报价？点击"我不报价"。 |
| 10 (3:42–4:12)  | 提交后，Wellmix 会比较各家的回复。如果收到还价，系统会通知您：请在新的期限内修改回复并重新提交。如果需要样品，请在"您的样品"里上传照片和视频。中标后，铃铛会通知您，这一项会作为询单留在 Pre-order 里。 |
| 11 (4:12–4:30)  | 小结：打开待办，选好币种和价格，填写商务条款和技术资料，在期限前提交。下一个视频：刀模。 |

### Notas de gravação

- O FOR-03 é o **caminho da recompra**: a Pre-order de compra nasce de uma encomenda ou de uma reposição de produto do catálogo (e do book enviado pelo próprio parceiro). O item novo que o fornecedor recebe pelo Book (FOR-02) vai direto para a Pre-order, sem a Pre-order de compra. Os dois caminhos chegam ao mesmo pedido e ao Die Cut (FOR-04).
- Grave a partir do ponto `antes-FOR-03`: Pre-order de compra nº 1 aberta, convite de Li Wei sem resposta e o aviso no sino ainda não lido. Para a cena 10, use o ponto `FOR-03-enviada` e, como `operador@wellmix.com`, na tela do produto da Pre-order (`/app/supplier-requests/<id>?view=item&product=prod-jarra`), "Devolver com contraproposta" para o Shenzhen Supplier A (comentário obrigatório; por exemplo, RMB 9,20 e o mesmo MOQ) e marque "Necessita amostragem" no alto do quadro.
- A versão en pode usar a **mesma** Pre-order: convide A e B no passo (3) da preparação. Cada um vê só a própria resposta (A não vê B, e vice-versa).
- Valores da história (sempre os mesmos): RMB 9,80 por peça (digitar 980; o campo mostra "¥ 9.80"), FOB, 35 dias, pedido mínimo 600, portos Shenzhen e Guangzhou, código SZA-JAR15, 6 peças por caixa master, inner 2 (exigência do cliente), 0,62 kg líquido por peça, 4,2 kg brutos na caixa (0,7 kg por peça), caixa 50 × 30 × 30 cm (0,045 m³), materiais Vidro e Bambu. Com 1.200 peças: 200 caixas master e 9 m³.
- O Yuan e o Dólar usam ponto decimal no campo (¥ 9.80, US$ 1.39); o Real e o Euro, vírgula. O portal usa a cotação do dia (PTAX) e, sem ela, o câmbio manual de reserva das Configurações: com o do teste E2E (USD 5,5 e RMB 0,78), 9.80 RMB vira US$ 1.39 na troca da cena 5. Sem câmbio nenhum, o portal mostra "Sem câmbio para converter: o valor ficou igual.": grave de novo depois de ajustar as Configurações.
- O nome da jarra na Pre-order é o do cadastro da Wellmix ("Jarra de vidro 1,5 L", UTL-001), não o da planilha do Book; em memória ele não é traduzido na tela zh/en. Diga "a jarra" na narração.
- Em memória, o **Porto de embarque** é um campo de texto com "+ Adicionar porto" (até 4). Em produção, com os portos da China na carga do Sankhya, ele vira uma lista com busca ("Buscar porto…", e "Não achou o porto? Fale com a Wellmix pela conversa do produto."). Grave a versão que estiver no ar e ajuste a narração ("ponha um ou mais portos" vale para as duas).
- O material aparece com o nome do catálogo: em memória, em português ("Vidro", "Bambu"); a busca aceita também o nome em chinês e em inglês (玻璃, 竹, Glass, Bamboo). Em produção, a lista é a das composições do Sankhya ("código - DESCRIÇÃO").
- O quadro "No cadastro da Wellmix" (à esquerda) só aparece quando o cadastro tem caixa, pesos ou material; a jarra da demonstração não tem, então ele não aparece.
- O aviso "Atualização da ficha do produto" e a ficha técnica só aparecem na primeira Pre-order do par produto × fornecedor. Depois do envio, as próximas mostram "Ficha técnica confirmada em …" e pedem só preço e termos. Para regravar a cena 7, volte ao ponto `antes-FOR-03`.
- A caixa "Confirmo os dados deste produto" (cena 8) só aparece para quem já tem pedido de compra do produto (ou o vínculo do Sankhya com a última compra) e ainda não tem a ficha do par. Em memória esse caso é difícil de montar: grave a tela dividida quando houver um fornecedor nessa situação ou deixe só o selo e a narração (ver Pontos a confirmar).
- A lista "Para enviar, falta preencher:" já aparece em cinza antes do clique; ao clicar em "Enviar a Pre-order", ela fica vermelha e a tela rola até o primeiro campo vermelho.
- "Rascunho salvo às …" usa a hora do computador. Espere aparecer antes de recarregar a página na cena 9.
- O botão "Não vou cotar" **recusa** a Pre-order. Não clique nele na tomada principal: aponte só. Se gravar a recusa, use outra Pre-order ou volte ao ponto de salvamento (dá para mudar de ideia e responder até o prazo).
- Não cite datas nem horas na narração: mostre na tela.

### Pontos a confirmar

- ⚠ **Nome da tela.** Desde 16/12/2026 (docs/QUOTATION.md, seção 10), a tela diz "Pre-order de compra" (en "Purchase Pre-order", zh "采购 Pre-order"), e não "Cotação de compra". O título do episódio usa o nome da tela e guarda "cotação" entre parênteses, como a etapa 3 do mapa. Confirmar com o dono se o título fica assim e se a etapa 3 do `[MAPA]` continua "Cotação".
- ⚠ Textos em zh que ainda dizem 报价 no lugar de "Pre-order": o botão "Enviar a Pre-order" é "提交报价", o título do envio é "发送报价" e o aviso de vencedora é "您的第 {n} 号报价已中标". Na versão en, "Quote sent…", "This quote no longer accepts answers." e "The quote no longer accepts changes." também ficaram com "quote". As legendas copiam o dicionário como está; avisar o dono se quiser uniformizar.
- ⚠ O texto da pendência e do aviso não diz "cotação": "Pre-order de compra nº N". A narração diz "cotação" só para a etapa da jornada; confirmar se o dono prefere "Pre-order" também na fala.
- ⚠ Quem **não** é escolhido não recebe aviso: a Pre-order só passa para a aba "Encerradas" das Pre-orders dele (`decideWinner` avisa só a vencedora). Confirmar com o dono se é assim mesmo; o vídeo não promete aviso a quem perde.
- ⚠ O aviso da contraproposta ("Pre-order nº N: a Wellmix devolveu com contraproposta") é gravado com "com quem está" = Wellmix (`actor: "wellmix"` em `proposeQuoteCounter`, `src/lib/services/quote-negotiation.ts`). Em Notificações ele deve sair com "Agora é com a Wellmix" e o botão de abrir, não "Resolver", embora a vez seja do fornecedor. Conferir na gravação e avisar o dono; a cena 10 mostra só o assunto do aviso.
- ⚠ O caso "já vendeu" (ficha preenchida, "Cadastro: …", "Corrigido" e "Confirmo os dados deste produto") foi escrito pelo código e pelos dicionários (`quote-answer-form.tsx`, `supplier-sheet.ts`); não foi visto numa gravação de teste.
- ⚠ A conversão de moeda depende do câmbio do dia (`/api/fx`) ou do câmbio manual das Configurações; o texto exato do aviso varia: "Convertido de {amount} · câmbio de {day}" ou "Convertido de {amount} · câmbio manual das Configurações".
- ⚠ A ajuda "Marque se você não sabe informar o peso bruto." aparece só ao passar o mouse sobre "Sem peso" (dica do campo); o vídeo não a mostra como texto fixo.
- ⚠ "Caixa inner exigida pelo cliente" na reposição (preparação, passo 2): o campo existe na Nova solicitação (Encomendas, TS e Venda; docs/PURCHASE_DEMAND.md, "Inner do cliente…"); conferir na primeira gravação se ele aparece na tela Venda aberta pela Reposição. Sem ele, grave a linha travada do inner numa Pre-order nascida de uma encomenda com inner.

---

## FOR-04 · Die Cut: faca da caixa, foto em alta, pedido mínimo e prazo

> **Promessa:** ao final do vídeo você sabe enviar a faca da caixa (die cut) e a foto em alta da jarra na tela Embalagem, conferir o pedido mínimo e o prazo de produção e corrigir o que já enviou.

| Ficha                 |                                                                                                                                |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Série e papel         | Fornecedor                                                                                                                     |
| Conta de gravação     | `supplier.a@china.com` (Li Wei), tela em **zh**; versão en com `supplier.b@china.com` (Chen Yu)                                 |
| Duração-alvo          | 3:45                                                                                                                           |
| Ponto da jornada      | Etapa 5 de 9: Preparação (faca, foto em alta, pedido mínimo e prazo; antes da arte e da assinatura)                              |
| Telas e rotas         | `/app` (etapa "Die Cut" da faixa), `/app/tasks?type=supplier.dieline`, `/app/flow/order/art-material/[pedido]?item=[item do pedido]` (o produto), `/app/flow/order/art-material/[pedido]` (o pedido no passo), `/app/flow/order/art-material` (menu Pedido → Embalagem), `/api/orders/[pedido]/purchase-order` e `/api/orders/[pedido]/purchase-order/xlsx` (contrato). O endereço antigo `/app/orders/[pedido]/die-cut` só leva à tela do passo |
| Dados antes de gravar | Pedido de compra da jarra criado pela Wellmix na Pre-order ("Criar pedido", docs/INQUIRY_ORDER.md), com o Shenzhen Supplier A, depois da resposta dele (pedido mínimo 1.000 peças, prazo 35 dias; FOR-02, ou FOR-03 na recompra) e do Cadastrar produto. Pedido aberto, ainda sem contrato (a assinatura vem depois da arte, FOR-07). Marco Embalagem em andamento; faca e foto em alta por enviar; pedido mínimo e prazo já **Concluído** pelo portal (Configurações → Pedido e produção → "Fornecedor reconfirma MOQ e prazo no pedido" = Não, o padrão). Arquivos: `faca-jarra.pdf` (menos de 4 MB), `jarra-alta.jpg`, `faca-foto-2.jpg` e `contrato.docx` (para o erro). Ponto `antes-FOR-04` |
| Depois deste vídeo    | Com a faca na mão, quem faz a arte (a agência do pedido ou o designer da Wellmix) recebe "Pedido #N: faca (die cut) recebida" e começa a arte. Com os quatro itens feitos, a Wellmix recebe "Die Cut completo: produto"; a mudança do pedido mínimo ou do prazo avisa a Wellmix com o valor de antes. A pendência sai da faixa. O Marketing da Wellmix aprova a arte; depois vem o contrato (FOR-07) |
| Antes · Próximo       | FOR-03 · FOR-07                                                                                                                |
| Idiomas               | pt (base), en, zh                                                                                                              |

### Roteiro

**Cena 1 · 0:00–0:10 · Gancho · `/app`**

- 🎬 Imagem: Minhas pendências de Li Wei. Na faixa, a etapa **Die Cut** em âmbar; na tabela, a linha "Die Cut: Glass jar 1.5L with bamboo lid", detalhe "Pedido #N · die-cut, foto em alta, pedido mínimo e prazo de entrega". O cursor repousa na etapa.
- 🎙 Narração: "A Wellmix criou o pedido da jarra. A agência só começa a arte quando a faca da caixa chega. E quem manda é você."
- 🔤 Na tela: `[TÍTULO]` "FOR-04 · Die Cut: faca, foto em alta, pedido mínimo e prazo"; `[MAPA etapa 5]`.
- ✂️ Edição: vinheta antes; o mapa sai em 8 s; música a −28 dB ao começar a voz.

**Cena 2 · 0:10–0:30 · Abrir a pendência · `/app` → `/app/flow/order/art-material/[pedido]?item=[item]`**

- 🎬 Imagem: clicar na etapa **Die Cut** (a lista filtra e aparece a ajuda "Envie o die-cut e a foto em alta e confirme o pedido mínimo e o prazo de entrega."). Clicar em **Abrir** na linha. Abre a tela **Embalagem** (subtítulo "Die cut e foto em alta do fornecedor, com pedido mínimo e prazo."), já no produto: "Produto 1: Glass jar 1.5L with bamboo lid". No menu à esquerda, **Pedido → Embalagem** fica aceso.
- 🎙 Narração: "Estamos na Preparação. Na faixa, toque em Die Cut e clique em Abrir. A tela que abre se chama Embalagem, já no produto: é aqui que você envia tudo."
- 🔤 Na tela: `[PASSO 1/6] Abra a pendência Die Cut`; `[BOTÃO] "Die Cut"`; `[BOTÃO] "Abrir"`; `[SETA]` "Etapa Die Cut = tela Embalagem"; `[DICA]` "Também pelo menu: Pedido → Embalagem, e o pedido na lista."
- ✂️ Edição: `[ZOOM 150 %]` no título da tela; `[CORTE]` na abertura.

**Cena 3 · 0:30–0:50 · A tela do produto · `?item=`**

- 🎬 Imagem: no alto, o cartão "Produto 1: Glass jar 1.5L with bamboo lid" com o link "← Todos os produtos do pedido #N" e, à direita, "Baixar o contrato" (PDF, Excel). No meio, o quadro **Este produto no passo** ("Só o produto da linha que você abriu."), com uma caixa por ação: o nome da ação e "Quem faz: Fornecedor". Na coluna da direita, **Histórico do produto no passo** e **Conversa com a Wellmix**, com o botão "Conversar com a Wellmix sobre este produto".
- 🎙 Narração: "No meio, as ações deste produto, cada uma com quem faz. À direita, o histórico do passo e a conversa com a Wellmix sobre este produto."
- 🔤 Na tela: `[SETA]` "Quem faz: Fornecedor"; `[SETA]` "Histórico do produto no passo"; `[QUEM VÊ]` "Você não vê o cliente nem o preço de venda; a conversa é só com a Wellmix."
- ✂️ Edição: passar o cursor devagar do meio para a direita; 1 s em cada quadro.

**Cena 4 · 0:50–1:20 · 1. Enviar o die cut · `?item=`**

- 🎬 Imagem: na ação "Faca (die cut) · Glass jar 1.5L with bamboo lid", os botões **Tirar ou escolher foto** e **Escolher arquivo**. Clicar em **Escolher arquivo** e escolher `faca-jarra.pdf`. O botão mostra "Enviando… N%". A página volta com a faixa verde "Salvo."; a ação sai das abertas e aparece na tabela **Já feito** (Ação, Informado, Quem fez, Em), com o link "faca-jarra.pdf (v1)", o seu nome e a data. No histórico, "Enviou: Faca (die cut)".
- 🎙 Narração: "Primeiro, o die cut, a faca da caixa. Escolha o arquivo, em PDF ou arte, ou tire uma foto. Ele sobe sozinho, sem botão de enviar. A tela diz Salvo, e a faca passa para Já feito. Quem faz a arte é avisado na hora."
- 🔤 Na tela: `[PASSO 2/6] Envie o die cut`; `[BOTÃO] "Escolher arquivo"`; `[BOTÃO] "Tirar ou escolher foto"`; `[SETA]` "Salvo."; `[QUEM VÊ]` "A faca e a foto em alta ficam com a Wellmix e com quem faz a arte; o cliente não abre."
- ✂️ Edição: mostrar a porcentagem do envio; 2 s na linha nova do "Já feito".

**Cena 5 · 1:20–1:40 · 2. Foto em alta · `?item=`**

- 🎬 Imagem: na ação "Foto em alta resolução · …", clicar em **Tirar ou escolher foto** e escolher `jarra-alta.jpg`. "Salvo." de novo; a foto aparece em miniatura no **Já feito**.
- 🎙 Narração: "Depois, a foto em alta do produto. Toque em Tirar ou escolher foto. A foto não segura a arte, mas sem ela o passo não fecha."
- 🔤 Na tela: `[PASSO 3/6] Envie a foto em alta`; `[BOTÃO] "Tirar ou escolher foto"`; `[SETA]` "A arte espera só a faca; a foto em alta fecha o passo."
- ✂️ Edição: `[ZOOM 150 %]` na miniatura; tocar nela abre a galeria (1 s).

**Cena 6 · 1:40–2:15 · 3 e 4. Pedido mínimo e prazo · `?item=`**

- 🎬 Imagem: no **Já feito**, as linhas "MOQ confirmado (peças) · …" com "1000" e "Prazo de produção confirmado (dias) · …" com "35". No histórico, "Concluído pelo portal", com o selo "Portal". Clicar no lápis (**Editar**) da linha do pedido mínimo: abre a caixa "Editar: MOQ confirmado (peças) · …", com a dica "O que você enviar agora substitui o que foi informado; o anterior fica no histórico do passo.", o campo com 1000 e o botão **Enviar**. Fechar sem mudar (**Fechar**). Inserção opcional (outra tomada, reconferência ligada): as duas ações abertas, com os campos já preenchidos (1000 e 35) e o botão **Enviar**.
- 🎙 Narração: "O pedido mínimo e o prazo de produção você já respondeu na Pre-order. Por isso, o portal fecha os dois sozinho, com o combinado. Mudou alguma coisa? Toque no lápis, corrija e envie. A Wellmix é avisada, com o valor de antes. Se a Wellmix pedir reconferência, os dois campos aparecem abertos, já preenchidos: confira e clique em Enviar."
- 🔤 Na tela: `[PASSO 4/6] Confira o pedido mínimo e o prazo`; `[SETA]` "Concluído pelo portal: veio da sua resposta na Pre-order"; `[BOTÃO] "Editar"`; `[BOTÃO] "Enviar"`; `[ATENÇÃO]` "Mudar o pedido mínimo ou o prazo avisa a Wellmix, com o valor de antes."
- ✂️ Edição: `[ZOOM 200 %]` no lápis (ícone pequeno); a inserção da reconferência entra com `[CORTE]` e o selo "Só com a reconferência da Wellmix".

**Cena 7 · 2:15–2:40 · Corrigir pelo "Já feito" · `?item=`**

- 🎬 Imagem: a coluna **Ações** do **Já feito**. Na linha da faca, três ícones: **+** (**Acrescentar foto**), lápis (**Editar**) e lixeira (**Limpar**). Clicar em **+** e escolher `faca-foto-2.jpg`: a miniatura passa a mostrar duas fotos e o histórico ganha "Acrescentou foto". Apontar a lixeira e abrir a confirmação ("Limpar "…"? A ação volta para as abertas do passo e o que foi informado sai, arquivos e fotos incluídos."); cancelar. Nas linhas do pedido mínimo e do prazo, só o lápis.
- 🎙 Narração: "Errou um arquivo? No Já feito, o lápis troca e cria uma versão nova. O mais acrescenta outras fotos. A lixeira limpa a linha, que volta para as ações abertas. Tudo fica no histórico."
- 🔤 Na tela: `[PASSO 5/6] Corrija pelo Já feito`; `[BOTÃO] "Acrescentar foto"`; `[BOTÃO] "Editar"`; `[BOTÃO] "Limpar"`; `[ATENÇÃO]` "Depois que a arte foi feita com a sua faca, a lixeira some: troque pelo lápis."; `[SETA]` "Histórico: Enviou, Alterou, Acrescentou foto".
- ✂️ Edição: `[ZOOM 200 %]` nos três ícones; não confirmar a limpeza na gravação.

**Cena 8 · 2:40–3:05 · O pedido inteiro · `/app/flow/order/art-material/[pedido]`**

- 🎬 Imagem: clicar em "← Todos os produtos do pedido #N". O cartão "Pedido #N em Embalagem" com **Baixar o contrato** (**PDF**, **Excel**) no canto. Abaixo, **Como este passo anda**, com a barra "Completude do passo" e os cartões "1. Die cut", "2. Foto em alta", "3. Pedido mínimo", "4. Prazo de produção" ("Faz: Fornecedor", "1 de 1 produtos"). Depois, a tabela **Produtos do pedido neste passo**: Foto, Nº, Produto, Com quem está, Agora, Prazo, uma coluna por item ("Concluído" e o que foi enviado embaixo) e Situação. Marcar a linha: o botão **Preencher** fica ativo no alto das colunas.
- 🎙 Narração: "Em Todos os produtos do pedido, veja a completude do passo e a tabela dos produtos. Com vários produtos, marque as linhas e use Preencher no alto da coluna: um envio vale para todos os marcados. No alto, baixe o contrato em PDF ou Excel."
- 🔤 Na tela: `[PASSO 6/6] Veja o pedido inteiro`; `[SETA]` "Completude do passo"; `[BOTÃO] "Preencher"`; `[BOTÃO] "Baixar o contrato"`; `[QUEM VÊ]` "O contrato tem o preço de compra: só a Wellmix e você o baixam."; `[DICA]` "Aqui só se baixa. Assinar é no passo Contrato (FOR-07)."
- ✂️ Edição: `[ZOOM 150 %]` na barra de completude; não abrir o PDF nesta cena.

**Cena 9 · 3:05–3:25 · Erros comuns · `?item=`**

- 🎬 Imagem: em outra tomada (antes do envio da faca), clicar em **Escolher arquivo** e escolher `contrato.docx`. A tela volta com a faixa vermelha no alto: "Formato de arquivo não aceito: envie PDF, imagem, planilha, ZIP ou arte (AI, PSD, EPS, CDR, TIFF)." Em tela dividida, um arquivo grande demais e a mensagem embaixo do botão: "Arquivo grande demais (máx. 50 MB). Reduza ou envie em PDF compactado."
- 🎙 Narração: "Dois avisos comuns. Arquivo do Word não entra: mande PDF, imagem, ZIP ou arte. E o limite é cinquenta megas: comprima ou mande em PDF compactado."
- 🔤 Na tela: `[ERRO COMUM]` "Formato de arquivo não aceito: envie PDF, imagem, planilha, ZIP ou arte (AI, PSD, EPS, CDR, TIFF)."; `[ERRO COMUM]` "Arquivo grande demais (máx. 50 MB). Reduza ou envie em PDF compactado."
- ✂️ Edição: tela dividida com as duas mensagens; 2 s em cada.

**Cena 10 · 3:25–3:45 · Depois e resumo**

- 🎬 Imagem: de volta a `/app`: a etapa **Die Cut** fica verde e a linha some. Fundo vermelho com o resumo; no fim, miniatura do FOR-07.
- 🎙 Narração: "Com os quatro itens feitos, a Wellmix recebe o aviso e a pendência some. A agência faz a arte sobre a sua faca, e o Marketing da Wellmix aprova. Próximo: assinar o pedido."
- 🔤 Na tela: `[DEPOIS]` "Quem faz a arte recebe 'faca (die cut) recebida' e começa. Com os quatro itens, a Wellmix recebe 'Die Cut completo'. O Marketing da Wellmix aprova a arte; você não aprova."; `[RESUMO]` "1 Abra a etapa Die Cut · 2 Envie a faca · 3 Envie a foto em alta · 4 Confira pedido mínimo e prazo · 5 Corrija pelo Já feito"; chamada "Próximo: FOR-07 · Assinar o documento do pedido".
- ✂️ Edição: fade para a vinheta de encerramento (3 s).

### Erros comuns

- **Erro:** arquivo de um tipo que o portal não guarda (Word, por exemplo). "Formato de arquivo não aceito: envie PDF, imagem, planilha, ZIP ou arte (AI, PSD, EPS, CDR, TIFF)." → **Correção:** salve a faca em PDF (ou AI, CDR, EPS) ou mande tudo num ZIP.
- **Erro:** arquivo grande. "Arquivo grande demais (máx. 50 MB). Reduza ou envie em PDF compactado." No ambiente de demonstração, acima de 4 MB: "Neste ambiente o envio é limitado a 4 MB. Reduza ou envie em PDF compactado." → **Correção:** comprima ou mande o PDF compactado.
- **Erro:** a conexão caiu no envio. "O envio falhou. Verifique a conexão e tente de novo." (arquivo) ou "Não foi possível enviar a foto. Tente de novo" (foto) → **Correção:** escolha o arquivo de novo.
- **Erro:** no **Preencher** (em massa), prazo fora do intervalo. "Prazo inválido: informe um número inteiro de dias, de 1 a 720." Pedido mínimo: "Pedido mínimo inválido: informe um número inteiro de peças, maior que zero." → **Correção:** digite um número inteiro dentro do limite.
- **Aviso:** link antigo ou de outro produto. "O produto do link não tem itens neste passo. Abaixo, tudo do pedido no passo." → **Correção:** abra o produto pela tabela **Produtos do pedido neste passo**.
- **Aviso:** a lixeira não aparece. Ela some no pedido mínimo e no prazo que o portal fechou com a Pre-order e na faca depois que a arte foi feita com ela → **Correção:** use o lápis (**Editar**) para trocar o valor ou o arquivo.

### Passo a passo em texto

1. Em Pendências, toque na etapa **Die Cut** e clique em **Abrir** na linha "Die Cut: produto" (ou, no menu, **Pedido → Embalagem** e o pedido). A tela **Embalagem** abre no produto.
2. Na ação da faca, clique em **Escolher arquivo** (PDF, AI, CDR, EPS, ZIP…) ou em **Tirar ou escolher foto**. O arquivo sobe sozinho; a tela diz "Salvo." e a faca vai para **Já feito**.
3. Na ação da foto em alta, clique em **Tirar ou escolher foto** e escolha a foto do produto.
4. Confira no **Já feito** o pedido mínimo e o prazo de produção, que o portal fechou com a sua resposta na Pre-order. Mudou? Clique no lápis (**Editar**), corrija e clique em **Enviar**. Se aparecerem abertos (reconferência pedida pela Wellmix), confira o número já preenchido e clique em **Enviar**.
5. Para trocar um arquivo, use o lápis (**Editar**); para mais fotos, o **+** (**Acrescentar foto**); para desfazer, a lixeira (**Limpar**).
6. Em **← Todos os produtos do pedido #N**, veja **Como este passo anda** e a tabela **Produtos do pedido neste passo**. Com vários produtos, marque as linhas e use **Preencher** no alto da coluna.
7. Para conferir o pedido, use **Baixar o contrato** (**PDF** ou **Excel**). Assinar é no passo Contrato (FOR-07).

### Legendas na tela em EN e ZH

| Marca                        | EN                                              | ZH                                  |
| ---------------------------- | ----------------------------------------------- | ----------------------------------- |
| Etapa da faixa               | Die Cut                                         | 刀模 (Die Cut)                      |
| Ajuda da etapa               | Send the die-cut and the high-resolution photo and confirm the minimum order and the lead time. | 上传刀模和高清照片，并确认起订量和交期。 |
| Pendência                    | Die Cut: {product}                              | 刀模 (Die Cut)：{product}           |
| Detalhe da pendência         | Order #{n} · die-cut, high-resolution photo, minimum order and lead time | 订单 #{n} · 刀模、高清照片、起订量和交期 |
| Botão da linha               | Open                                            | 打开                                |
| Título da tela (menu)        | Packaging                                       | 包装                                |
| Subtítulo da tela            | Supplier die cut and high-res photo, with minimum order and lead time. | 供应商刀模图和高清照片，以及起订量和交期。 |
| Título do produto            | Product {n}: {name}                             | 产品 {n}：{name}                    |
| Voltar ao pedido             | ← All products of order #{n}                    | ← 订单 #{n} 的全部产品              |
| Quadro                       | This product in the step                        | 该产品在本环节的事项                |
| Dica do quadro               | Only the product from the row you opened.       | 仅显示您打开的那一行的产品。        |
| Quem faz                     | Done by: Supplier                               | 负责方：供应商                      |
| Botões de envio              | Take or choose photo · Choose file              | 拍照或选择照片 · 选择文件           |
| Botão do número              | Send                                            | 提交                                |
| Sucesso                      | Saved.                                          | 已保存。                            |
| Tabela                       | Already done                                    | 已完成                              |
| Colunas                      | Action · Informed · Done by · On · Actions      | 操作 · 已填写 · 完成人 · 时间 · 操作 |
| Ícones da linha              | Add photo · Edit · Clear                        | 添加照片 · 编辑 · 清除              |
| Caixa de edição              | Edit: {action}                                  | 编辑：{action}                      |
| Dica da edição (número)      | What you send now replaces what was informed; the previous value stays in the step history. | 现在提交的内容将替换已填写的内容；原内容保留在本步骤的历史中。 |
| Dica da edição (arquivo)     | The new file becomes the next version and the main one; the previous one stays in the step history. | 新文件成为下一个版本并作为主文件；原文件保留在本步骤的历史中。 |
| Confirmação de limpar        | Clear "{action}"? The action goes back to the open ones in the step and what was informed is removed, files and photos included. | 清除“{action}”？该操作将回到本步骤的待办中，已填写的内容（包括文件和照片）将被删除。 |
| Linha limpa                  | Row cleared: the action is open again in the step. | 已清除：该操作已回到本步骤的待办中。 |
| Histórico                    | Product history in the step                     | 本步骤中该产品的历史                |
| Eventos do histórico         | Sent · Changed · Completed by the portal · Added photo | 已提交 · 已修改 · 由门户完成 · 添加了照片 |
| Lado "portal"                | Portal                                          | 门户                                |
| Conversa                     | Chat with Wellmix · Chat with Wellmix about this product | 与 Wellmix 对话 · 就此产品与Wellmix对话 |
| Pedido no passo              | Order #{n} in Packaging                         | 订单 #{n} · 包装                    |
| Contrato                     | Download the contract · PDF · Excel             | 下载合同 · PDF · Excel              |
| Como este passo anda         | How this step moves · Step completion · Done by: {who} · {done} of {total} products | 本步骤的流程 · 步骤完成度 · 负责：{who} · {done} / {total} 个产品 |
| Tabela dos produtos          | Products of the order in this step              | 本步骤中的订单产品                  |
| Colunas da tabela            | Photo · No. · Product · With whom · Now · Due · Die cut · HD photo · Minimum order · Production lead time · Status | 照片 · 序号 · 产品 · 当前负责方 · 当前 · 期限 · 刀模图 · 高清照片 · 最小起订量 · 生产周期 · 状态 |
| Situações                    | Done · To do · Waiting for you                  | 已完成 · 待处理 · 等待您处理        |
| Coluna "Agora"               | Send the die cut · Send the HD photo            | 发送刀模图 · 发送高清照片           |
| Preenchimento em massa       | Fill · Check all products · Apply to {n} product(s) · Filled in {n} product(s). | 填写 · 勾选全部产品 · 应用到 {n} 个产品 · 已为 {n} 个产品填写。 |
| Erro de formato              | File format not accepted: send a PDF, image, spreadsheet, ZIP or artwork (AI, PSD, EPS, CDR, TIFF). | 不支持的文件格式：请发送 PDF、图片、表格、ZIP 或设计稿（AI、PSD、EPS、CDR、TIFF）。 |
| Erro de tamanho              | File too large (max. 50 MB). Reduce it or send a compressed PDF. | 文件过大（最大 50 MB）。请压缩或发送压缩后的 PDF。 |
| Erro de tamanho (demonstração) | Uploads in this environment are limited to 4 MB. Reduce the file or send a compressed PDF. | 当前环境上传限制为 4 MB。请压缩文件或发送压缩后的 PDF。 |
| Erro do prazo (Preencher)    | Invalid lead time: enter a whole number of days, from 1 to 720. | 交期无效：请输入 1 到 720 之间的整数天数。 |
| Erro do pedido mínimo (Preencher) | Invalid minimum order: enter a whole number of pieces, above zero. | 起订量无效：请输入大于零的整数件数。 |
| Link sem itens               | The product in the link has no items in this step. Below is everything for the order in this step. | 链接中的产品在本环节没有事项。下面是该订单在本环节的全部事项。 |
| PASSO 1/6                    | Open the Die Cut task                           | 打开刀模待办                        |
| PASSO 2/6                    | Send the die cut                                | 上传刀模                            |
| PASSO 3/6                    | Send the high-res photo                         | 上传高清照片                        |
| PASSO 4/6                    | Check minimum order and lead time               | 核对起订量和生产周期                |
| PASSO 5/6                    | Fix it in Already done                          | 在“已完成”中修改                    |
| PASSO 6/6                    | See the whole order                             | 查看整个订单                        |
| RESUMO                       | Open the Die Cut step · Send the die cut · Send the high-res photo · Check minimum order and lead time · Fix it in Already done | 打开刀模环节 · 上传刀模 · 上传高清照片 · 核对起订量和生产周期 · 在“已完成”中修改 |

Os nomes das ações dentro do quadro ("Faca (die cut)", "Foto em alta resolução", "MOQ confirmado (peças)", "Prazo de produção confirmado (dias)") não têm tradução no dicionário: ver **Pontos a confirmar**.

### Narração completa em EN

| Cena (tempo)    | Texto |
| --------------- | ----- |
| 1 (0:00–0:10)   | Wellmix created the order for the jar. The agency starts the artwork only when the box die cut arrives, and you send it. |
| 2 (0:10–0:30)   | We are in Preparation. On the strip, tap Die Cut and click Open. The screen that opens is called Packaging, already on the product: this is where you send everything. |
| 3 (0:30–0:50)   | In the middle, this product's actions, each with who does it. On the right, the step history and the chat with Wellmix about this product. |
| 4 (0:50–1:20)   | First, the die cut, the box template. Choose the file, as PDF or artwork, or take a photo. It uploads by itself, with no send button. The screen says Saved, and the die cut moves to Already done. Whoever makes the artwork is told right away. |
| 5 (1:20–1:40)   | Then, the high-resolution photo of the product. Tap Take or choose photo. The photo does not hold the artwork, but without it the step does not close. |
| 6 (1:40–2:15)   | You already gave the minimum order and the production lead time in the Pre-order. So the portal closes both by itself, with what was agreed. Something changed? Tap the pencil, correct it and send. Wellmix is told, with the previous value. If Wellmix asks for a recheck, the two fields come open and prefilled: check them and click Send. |
| 7 (2:15–2:40)   | Wrong file? In Already done, the pencil replaces it and creates a new version. The plus adds more photos. The bin clears the row, which goes back to the open actions. Everything stays in the history. |
| 8 (2:40–3:05)   | In All products of the order, see the step completion and the products table. With several products, check the rows and use Fill at the top of the column: one upload counts for all checked ones. At the top, download the contract as PDF or Excel. |
| 9 (3:05–3:25)   | Two common warnings. A Word file is not accepted: send PDF, image, ZIP or artwork. And the limit is fifty megabytes: compress it or send a compressed PDF. |
| 10 (3:25–3:45)  | With all four items done, Wellmix gets the notice and the task disappears. The agency makes the artwork on your die cut, and Wellmix Marketing approves it. Next: signing the order. |

### Narração completa em ZH

| Cena (tempo)    | Texto |
| --------------- | ----- |
| 1 (0:00–0:10)   | Wellmix 已为这款玻璃罐生成订单。设计公司要等包装盒刀模到了才开始做设计稿，刀模由您上传。 |
| 2 (0:10–0:30)   | 我们现在处于准备阶段。在环节条上点击“刀模 (Die Cut)”，再点“打开”。打开的页面叫“包装”，直接定位到产品：所有资料都在这里上传。 |
| 3 (0:30–0:50)   | 中间是这个产品的各项操作，每一项都写明负责方。右边是本步骤的历史，以及就此产品与 Wellmix 的对话。 |
| 4 (0:50–1:20)   | 第一项是刀模，也就是包装盒的模版。选择文件，可以是 PDF 或设计稿，也可以拍照。文件会自动上传，不用再点提交。页面显示“已保存。”，刀模移到“已完成”里。负责设计稿的一方马上会收到通知。 |
| 5 (1:20–1:40)   | 然后是产品的高清照片。点击“拍照或选择照片”。照片不会耽误设计稿，但没有它，这个步骤就无法完成。 |
| 6 (1:40–2:15)   | 起订量和生产周期，您已经在 Pre-order 里答复过了，所以门户会按约定自动完成这两项。有变化吗？点铅笔图标，修改后点“提交”，Wellmix 会收到通知，并看到原来的数值。如果 Wellmix 要求重新确认，这两栏会打开并预先填好，核对后点“提交”即可。 |
| 7 (2:15–2:40)   | 文件传错了？在“已完成”里，铅笔图标可以替换文件，生成新版本；加号可以添加更多照片；垃圾桶会清除这一行，让它回到待办操作。所有记录都保留在历史中。 |
| 8 (2:40–3:05)   | 点“订单的全部产品”，可以看到本步骤的完成度和产品表。产品多时，勾选几行，再点列顶部的“填写”，一次上传就适用于全部勾选的产品。页面上方还可以下载 PDF 或 Excel 合同。 |
| 9 (3:05–3:25)   | 两个常见提示：Word 文件不被接受，请发送 PDF、图片、ZIP 或设计稿文件。文件上限是 50 MB，请压缩，或者发送压缩后的 PDF。 |
| 10 (3:25–3:45)  | 四项都完成后，Wellmix 会收到通知，待办也会消失。设计公司根据您的刀模制作设计稿，由 Wellmix 市场部审批。下一个视频：签署订单。 |

### Notas de gravação

- A faixa chama a etapa de **Die Cut**, e a tela que a pendência abre se chama **Embalagem** (zh "包装", en "Packaging"). Mostre os dois nomes na cena 2, para quem assiste ligar um ao outro.
- A pendência abre o produto (`?item=`). Com um produto só no pedido, a tela do pedido (sem `?item=`) também mostra as ações embaixo da tabela; com vários, só a tabela e "Escolha um produto na tabela para resolver os itens dele.". Grave as cenas 3 a 7 pelo produto e a cena 8 pelo pedido.
- Os botões de envio sobem o arquivo ao escolher (não há "Enviar" para foto e arquivo). Espere a faixa "Salvo." antes de mover o cursor.
- Os ícones **+**, lápis e lixeira do "Já feito" têm 28 px: use `[ZOOM 200 %]`. Não confirme a limpeza na gravação (o histórico registra "Limpou").
- O histórico mostra data e hora **de Brasília**, não da China. Não comente o horário.
- Pedido mínimo e prazo: grave com a reconferência desligada (padrão). Para a inserção opcional da cena 6, o administrador liga "Fornecedor reconfirma MOQ e prazo no pedido" (Configurações → Pedido e produção) **antes** de criar um segundo pedido; ligar depois não reabre o que o portal já fechou.
- Confira antes de gravar que os dois itens já estão "Concluído" na tabela do pedido; se ainda estiverem abertos, a conferência do portal não rodou (ver Pontos a confirmar).
- Arquivos de exemplo próprios, sem marca de terceiros. No ambiente de demonstração (modo memória) o envio passa de 4 MB só com o armazenamento ligado: use arquivos pequenos e, para a cena 9, grave a mensagem de 50 MB onde houver armazenamento ou use a de 4 MB e troque a legenda.
- **Baixar o contrato** aparece no pedido de compra. Com programação de compra (pedido pai e entregas), aparecem os documentos das entregas ("Entrega 1:", "Amostras:"), nunca o do pai.
- A foto da linha da tabela é a "Foto Marketing" da Seleção ou, sem ela, a foto do item do book; o fornecedor não abre as fotos internas do cadastro.
- O botão "Conversar com a Wellmix sobre este produto" abre a conversa presa ao produto; a mensagem já começa com o nome do passo ("Embalagem: "; zh "包装: ").
- A família do produto pode acrescentar itens ao checklist do passo; se aparecer uma ação a mais para o fornecedor, grave como está e avise.
- Para a versão en, repita a preparação com o Guangzhou Supplier B (Pre-order, pedido e arquivos de B); nada do pedido de A aparece para ele.

### Pontos a confirmar

- ⚠ **Nomes das ações sem tradução** (confirmado numa captura da tela em zh do teste do caminho principal, 17/12/2026). "Faca (die cut)", "Foto em alta resolução", "MOQ confirmado (peças)" e "Prazo de produção confirmado (dias)" (com " · produto") são o rótulo gravado em português no pedido (`laneRequirements` em `src/lib/purchase-lanes.ts`); `requirementLabel` procura `req.die_cut__<item>`, que não existe no dicionário. Na tela zh e en eles aparecem em português, a não ser que a tradução automática esteja ligada (só no modo api, `autoTranslateScreens`). Aparecem no quadro, no "Já feito" e no histórico. Sugestão antes de gravar: traduzir pela chave-base (`req.die_cut` etc.). As legendas EN/ZH dessas linhas não puderam ser copiadas do dicionário.
- ⚠ **Foto em alta reduzida no aparelho.** A foto em alta só tem "Tirar ou escolher foto", que passa pela redução do `PhotoInput` (lado maior até 1600 px, JPEG perto de 1,2 MB; na faca, 2400 px). O "Preencher" faz o mesmo. O roteiro não promete "foto original". Confirmar com o dono se a foto em alta deveria subir sem redução.
- ⚠ **Pedido mínimo e prazo sem validação no envio de um produto.** O campo da tela do passo e o "Editar" (`RequirementForm`, `type="number" step="any"`) aceitam qualquer número; o servidor só confere que é número (`submitRequirement`). As mensagens "Pedido mínimo inválido…" e "Prazo inválido…" só saem no "Preencher". O antigo quadro validava (inteiro maior que zero; 1 a 720 dias). Confirmar se a regra deve voltar no envio de um produto.
- ⚠ **Quando o portal fecha o pedido mínimo e o prazo.** A conferência (`refreshPurchaseGates`) roda na criação do pedido, nos eventos do pedido e no job diário, e só com o marco liberado e a Pre-order ligada ao pedido com os números. No pedido recém-criado os dois podem aparecer abertos até a próxima conferência. "Quem fez" fica "—" quando roda sem login; com o evento de outra pessoa, mostra o nome dela (e o histórico o lado dela), embora o texto seja "Concluído pelo portal".
- ⚠ **Número de origem diferente.** O campo aberto vem preenchido com a resposta do fornecedor (`negotiatedTerms`: `supplierMoq`/`supplierLeadTimeDays`); o fechamento automático usa o combinado com a negociação final (`agreedConditions`). Se a negociação mudou o número, os dois podem divergir, e o aviso "mudou" à Wellmix compara com o primeiro.
- ⚠ **Textos que ainda falam em "confirmar".** O detalhe da pendência ("… pedido mínimo e prazo de entrega") e a ajuda da etapa ("… e confirme o pedido mínimo e o prazo de entrega.") citam os quatro itens mesmo quando o portal já fechou dois. A pendência some só com os quatro feitos.
- ⚠ **DXF.** A lista de tipos aceita `application/octet-stream`, que é como um DXF costuma chegar; se o sistema marcar o arquivo como `image/vnd.dxf`, ele é recusado. Conferir com um DXF real.
- ⚠ **Aviso a quem faz a arte "na hora".** "Pedido #N: faca (die cut) recebida" sai quando a arte do produto está liberada (o marco Arte começa com o pedido). Conferir no sino da agência na primeira gravação.
- ⚠ **Contrato antes da arte.** O PDF e o Excel baixados no passo Embalagem são o documento do pedido antes da arte e do selo. Confirmar com o dono como devem sair nessa fase e se o fornecedor deve baixá-los já aqui.
- ⚠ **"Pre-order" ou "Consulta".** Os documentos dizem "Consulta"; a tela do fornecedor diz "Pre-orders" (`nav.customerRequests`; zh "Pre-order"). A narração usa "Pre-order", como a tela.
- ⚠ **"Marco atual".** O cabeçalho do pedido mostra o primeiro marco em andamento, que pode não ser Embalagem (ex.: "Pedido novo"). Não narrar.

---

## FOR-05 · Ficha de compra (fora da série desde 17/12/2026)

Não gravar. A "Ficha de compra" não é passo do fornecedor no mapa do processo e saiu da faixa "Etapas que chegam até você" (dono, 17/12/2026; docs/historico/EVOLUTION_PLAN.md, "Pendências do fornecedor: sem Ficha de compra e Aprovar a arte"). Era o item do checklist antigo da Preparação (a planilha COMPRAS do pedido clássico). No pedido de compra, a caixa, as medidas e as fotos vêm da resposta da cotação (FOR-03), do Cadastrar produto (feito pela Wellmix) e do Relatório de inspeção, no passo Inspeção. O roteiro antigo fica no histórico do repositório.

---

## FOR-06 · Aprovar ou reprovar a arte (fora da série desde 17/12/2026)

Não gravar. O fornecedor não aprova a arte: quem aprova é o Marketing da Wellmix (mapa, P5 e P5?, revisão do dono de 04/12/2026), e a aprovação pelo fornecedor saiu do sistema em 05/12/2026 (docs/ARTWORK.md, "Um processo só"). Ele envia o die-cut e a foto em alta (FOR-04) e recebe a arte aprovada para produzir. A etapa "Aprovar a arte" saiu da faixa em 17/12/2026. O roteiro antigo fica no histórico do repositório.

---

## FOR-07 · Assinar o documento do pedido

> **Promessa:** ao final do vídeo você sabe conferir o documento do pedido e assiná-lo de duas formas: no portal ou com o PDF assinado.

| Ficha                 |                                                                                                                  |
| --------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Série e papel         | Fornecedor                                                                                                       |
| Conta de gravação     | `supplier.a@china.com`, tela em **zh** (en: `supplier.b@china.com`)                                               |
| Duração-alvo          | 4:00                                                                                                             |
| Ponto da jornada      | Etapa 5 de 9: Preparação (assinatura do pedido)                                                                   |
| Telas e rotas         | `/app` (etapa "Assinar o pedido"), `/app/orders/[id]/purchase-order`, `/api/orders/[id]/purchase-order` (PDF)      |
| Dados antes de gravar | Arte enviada, selo aplicado, documento **enviado para assinatura** e **assinado pela Wellmix**. Ponto `antes-FOR-07` |
| Depois deste vídeo    | Assinado pelos dois, o pedido está autorizado e vai ao Sankhya (com integração, o número volta sozinho; sem ela, a Wellmix gera e informa). A Wellmix é avisada |
| Antes · Próximo       | FOR-04 · FOR-08                                                                                                  |
| Idiomas               | pt (base), en, zh                                                                                                |

### Roteiro

**Cena 1 · 0:00–0:10 · Gancho · `/app`**
- 🎬 Imagem: a etapa "Assinar o pedido" em âmbar; linha com o atalho direto ao documento.
- 🎙 Narração: "A Wellmix já assinou. Agora é a sua vez de assinar o documento do pedido: produto, quantidade, preço e prazo."
- 🔤 Na tela: `[TÍTULO]` "FOR-07 · Assinar o documento do pedido"; `[MAPA etapa 5]`.
- ✂️ Edição: vinheta antes.

**Cena 2 · 0:10–0:40 · A ordem das assinaturas · `/purchase-order`**
- 🎬 Imagem: a página **Documento do pedido #1**. Antes do envio, a faixa "Em preparação: vai para assinatura depois da arte e do selo" e o texto "Primeiro a agência conclui a arte e aplica o selo; depois a Wellmix assina e você assina em seguida." Depois do envio e da assinatura da Wellmix, o quadro **Sua vez de assinar**.
- 🎙 Narração: "A ordem é fixa: arte, selo, Wellmix e depois você. Antes da vez da Wellmix, a página avisa que ainda não dá para assinar. Quando chegar a sua, aparece o quadro Sua vez de assinar."
- 🔤 Na tela: `[PASSO 1/5] Espere a sua vez`; `[SETA]` "Quadro: Sua vez de assinar"; `[QUEM VÊ]` "Só a Wellmix e o fornecedor do pedido abrem este documento".
- ✂️ Edição: `[ZOOM 150 %]` na faixa de situação.

**Cena 3 · 0:40–1:25 · Conferir o documento · `/purchase-order`**
- 🎬 Imagem: o cursor percorre **Comprador**, **Fornecedor**, a tabela (Produto, Quantidade, Preço por unidade, Total), **Pedido mínimo (MOQ)**, **Prazo de produção**, **Condição de pagamento** (30 % no pedido e 70 % 90 dias depois da entrega) e, se houver, **Embalagem**. No rodapé, **Versão do documento**.
- 🎙 Narração: "Confira cada ponto: produto, quantidade, preço por unidade, pedido mínimo, prazo e condição de pagamento. A versão do documento fica registrada na sua assinatura."
- 🔤 Na tela: `[PASSO 2/5] Confira o documento`; `[SETA]` "Preço por unidade e total"; `[SETA]` "Condição de pagamento"; `[ATENÇÃO]` "Se algo estiver errado, fale com a Wellmix antes de assinar."
- ✂️ Edição: `[ZOOM 150 %]` na tabela; 3 s.

**Cena 4 · 1:25–2:25 · Opção 1: assinar no portal · `#assinar`**
- 🎬 Imagem: no quadro, **Opção 1: assinar aqui no portal**: **Seu nome completo** (já vem preenchido), marcar "Li o documento acima e concordo…" e clicar em **Assinar o documento**. Aparece "Assinatura registrada."
- 🎙 Narração: "Opção um: assinar aqui no portal. Confira seu nome, marque que leu e concorda e clique em Assinar o documento. O sistema grava seu nome, seu login, a data e a versão. É um aceite no portal, não um certificado digital."
- 🔤 Na tela: `[PASSO 3/5] Assine no portal`; `[BOTÃO] "Assinar o documento"`; `[ATENÇÃO]` "É um aceite no portal, não um certificado digital."
- ✂️ Edição: `[ZOOM 150 %]` na caixa de aceite.

**Cena 5 · 2:25–3:25 · Opção 2: enviar o PDF assinado · `#assinar`**
- 🎬 Imagem: ao lado, **Opção 2: enviar o documento assinado**: clicar em **Baixar o documento em PDF**, mostrar o PDF (folha do pedido com os quadros de assinatura), "assinar e carimbar" no papel, voltar e clicar em **Enviar o documento assinado (PDF ou foto)**. Ao escolher o arquivo, a assinatura é registrada e o arquivo fica no pedido.
- 🎙 Narração: "Opção dois: baixe o PDF, assine e carimbe no quadro e envie de volta, em PDF ou foto. Ao escolher o arquivo, a assinatura já fica registrada. Arquivo errado? A Wellmix pode devolver para você assinar de novo."
- 🔤 Na tela: `[PASSO 4/5] Ou envie o PDF assinado`; `[BOTÃO] "Baixar o documento em PDF"`; `[BOTÃO] "Enviar o documento assinado (PDF ou foto)"`; `[QUEM VÊ]` "O arquivo assinado tem o preço de compra: só a Wellmix e você o abrem."
- ✂️ Edição: mostrar o PDF 3 s; `[CORTE]` no envio.

**Cena 6 · 3:25–4:00 · Depois e resumo**
- 🎬 Imagem: a seção **Assinaturas** com os dois lados "…, em …" e o selo "Assinado pelos dois: pedido autorizado, falta gerar no Sankhya". Fundo vermelho com o resumo; miniatura do FOR-08.
- 🎙 Narração: "Assinado pelos dois, o pedido está autorizado e a produção pode começar. A Wellmix é avisada. Próximo vídeo: produção e inspeção."
- 🔤 Na tela: `[DEPOIS]` "A Wellmix é avisada; o pedido vai ao Sankhya e o início da produção passa a contar."; `[RESUMO]` "1 Espere a sua vez · 2 Confira · 3 Assine no portal · 4 Ou envie o PDF assinado"; "Próximo: FOR-08".
- ✂️ Edição: fade para a vinheta de encerramento.

### Erros comuns

- **Erro:** assinar antes da Wellmix. "A Wellmix assina primeiro. Aguarde a assinatura dela."
- **Erro:** documento ainda não enviado. "O documento ainda não foi enviado para assinatura (falta a arte, o selo ou o envio)."
- **Erro:** nome curto. "Digite o nome completo (pelo menos 3 letras)."
- **Erro:** sem aceite. "Marque que leu e concorda para assinar."
- **Erro:** arquivo inválido. "O arquivo assinado precisa ser PDF ou foto (JPG, PNG ou WebP)." / "O arquivo assinado não chegou. Envie de novo."
- **Erro:** o pedido mudou enquanto lia. "O pedido mudou enquanto você lia. Confira o documento de novo e assine."
- **Aviso:** já assinou. "Este documento já foi assinado por este lado."

### Passo a passo em texto

1. Em Pendências, na etapa **Assinar o pedido**, clique em **Abrir** (ou abra **Ver o documento do pedido** no pedido).
2. Confira produto, quantidade, preço, MOQ, prazo e condição de pagamento.
3. No quadro **Sua vez de assinar**, escolha: **Opção 1** (assinar no portal): confira o nome, marque "Li o documento…" e clique em **Assinar o documento**.
4. Ou **Opção 2**: clique em **Baixar o documento em PDF**, assine e carimbe, e clique em **Enviar o documento assinado (PDF ou foto)**.
5. Veja "Assinatura registrada." e a seção **Assinaturas**.

### Legendas na tela em EN e ZH

| Marca               | EN                                              | ZH                              |
| ------------------- | ----------------------------------------------- | ------------------------------- |
| Etapa               | Sign the order                                  | 签署订单                        |
| Título da página    | Order document #{n}                             | 订单文件 #{n}                   |
| Situação            | In preparation: goes for signature after the artwork and the seal | 准备中：设计稿和认证标志完成后发送签署 |
| Quadro              | Your turn to sign                               | 轮到您签署                      |
| Opção 1             | Option 1: sign here in the portal               | 方式一：在平台上直接签署        |
| Opção 2             | Option 2: send the signed document              | 方式二：上传已签署的文件        |
| Campos              | Your full name · Order document · Total · Production lead time · Payment terms | 您的全名 · 订单文件 · 合计 · 生产交期 · 付款条件 |
| Aceite              | I have read the document above and agree with product, quantity, price, lead time and payment terms. | 我已阅读上述文件，并同意产品、数量、价格、交期和付款条件。 |
| Botão 1             | Sign the document                               | 签署文件                        |
| Botão PDF           | Download the document as PDF                    | 下载 PDF 文件                   |
| Botão arquivo       | Send the signed document (PDF or photo)         | 上传已签署的文件（PDF 或照片）  |
| Sucesso             | Signature registered.                           | 签署已登记。                    |
| Nota                | It is an acceptance in the portal, not a digital certificate. | 这是系统内的确认，不是数字证书。 |
| Esperar Wellmix     | Wellmix has not signed yet. You sign after them. | Wellmix 尚未签署。请在其之后签署。 |
| Estado final        | Signed by both: order authorized, still to be created in Sankhya | 双方已签署：订单已授权，尚待在 Sankhya 生成 |
| PASSO 1/5 a 4/5     | Wait for your turn · Check the document · Sign in the portal · Or send the signed PDF | 等待轮到您 · 核对文件 · 在平台签署 · 或上传已签署的 PDF |

### Narração completa em EN

| Cena (tempo)   | Texto |
| -------------- | ----- |
| 1 (0:00–0:10)  | Wellmix has already signed. Now it is your turn to sign the order document: product, quantity, price and lead time. |
| 2 (0:10–0:40)  | The order is fixed: artwork, seal, Wellmix, then you. Before Wellmix's turn, the page says you cannot sign yet. When yours comes, the box Your turn to sign appears. |
| 3 (0:40–1:25)  | Check each point: product, quantity, unit price, minimum order, lead time and payment terms. The document version is recorded with your signature. |
| 4 (1:25–2:25)  | Option one: sign here in the portal. Check your name, tick that you read and agree, and click Sign the document. The system records your name, login, date and version. It is an acceptance in the portal, not a digital certificate. |
| 5 (2:25–3:25)  | Option two: download the PDF, sign and stamp it in the box, and send it back as PDF or photo. When you choose the file, the signature is recorded. Wrong file? Wellmix can return it for you to sign again. |
| 6 (3:25–4:00)  | Signed by both, the order is authorized and production can start. Wellmix is notified. Next video: production and inspection. |

### Narração completa em ZH

| Cena (tempo)   | Texto |
| -------------- | ----- |
| 1 (0:00–0:10)  | Wellmix 已经签署。现在轮到您签署订单文件：产品、数量、价格和交期。 |
| 2 (0:10–0:40)  | 顺序是固定的：设计稿、认证标志、Wellmix，然后是您。在 Wellmix 之前，页面会提示您还不能签署。轮到您时，会出现"轮到您签署"。 |
| 3 (0:40–1:25)  | 逐项核对：产品、数量、单价、起订量、交期和付款条件。文件版本会随您的签署一起记录。 |
| 4 (1:25–2:25)  | 方式一：在平台上直接签署。核对姓名，勾选已阅读并同意，点击"签署文件"。系统会记录您的姓名、登录账号、日期和版本。这是系统内的确认，不是数字证书。 |
| 5 (2:25–3:25)  | 方式二：下载 PDF，在方框内签字盖章，再以 PDF 或照片上传。选择文件后，签署即被记录。文件有误？Wellmix 可以退回，让您重新签署。 |
| 6 (3:25–4:00)  | 双方签署后，订单即获授权，可以开始生产。Wellmix 会收到通知。下一个视频：生产与验货。 |

### Notas de gravação

- A página mostra três situações em sequência: "Em preparação" (antes do envio), "A Wellmix ainda não assinou. Você assina depois dela." e "Sua vez de assinar". Grave as três ou escolha a segunda e a terceira.
- O quadro "Sua vez" só aparece para o fornecedor **depois** da assinatura da Wellmix.
- O PDF baixado é a folha do pedido no modelo da Wellmix (rótulos em inglês e português).
- No alto da página, "Suas pendências neste pedido" lista outras pendências do pedido.

### Pontos a confirmar

- ⚠ O PDF omite caracteres fora do alfabeto latino (docs/ORDER_SIGNATURE.md, seção 7): nomes em chinês podem sair em branco. Conferir um PDF real com o nome do fornecedor.
- ⚠ O botão do portal chama-se "Assinar o documento", mas a ajuda diz "toque em Assinar" (`orderSign.option.portal.hint`).
- ⚠ Preencher o MOQ: no teste, "Pedido mínimo (MOQ)" saiu "—" porque o pedido mínimo ainda não tinha sido confirmado no Die Cut; mostrar o episódio com o MOQ preenchido (FOR-04 antes).
- ⚠ Fluxo do papel sem aceite no portal (assinatura por fora) é só do administrador; o vídeo não o ensina.

---

## FOR-08 · Produção e relatório de inspeção

> **Promessa:** ao final do vídeo você sabe manter os dados e o ETD da produção, preencher o relatório de inspeção de cada produto, enviar o vídeo e a declaração de conformidade e corrigir uma linha devolvida pela Wellmix.

| Ficha                 |                                                                                                                                                                                                                       |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Série e papel         | Fornecedor                                                                                                                                                                                                            |
| Conta de gravação     | `supplier.a@china.com` (Li Wei), tela em **zh**; versão en com `supplier.b@china.com` (Chen Yu)                                                                                                                         |
| Duração-alvo          | 5:00                                                                                                                                                                                                                  |
| Ponto da jornada      | Etapa 6 de 9: Inspeção                                                                                                                                                                                                 |
| Telas e rotas         | `/app` (etapa "Inspeção" da faixa), `/app/flow/production/pre-production` e `/[id]`, `/app/flow/production/production` e `/[id]`, `/app/flow/production/inspection/[id]` (quadro "Como anda a inspeção deste pedido" e tabela `InspectionSheetCard`), `/app/orders/[id]/inspection-sheet` (a mesma tabela em tela cheia) |
| Dados antes de gravar | Pedido de compra da jarra assinado pelos dois (FOR-07), com o sinal confirmado e a produção **sem ETD** (aparece em Produção → Pré-produção). Ponto `antes-FOR-08`. Depois da cena 2, a Wellmix aprova a pré-produção e a Inspeção abre. Para a cena 9, a linha da jarra enviada e **devolvida pela Wellmix com o motivo** e, para a parte (b), um produto reprovado na qualidade (ponto sugerido `FOR-08-devolvido`) |
| Depois deste vídeo    | O envio do relatório avisa a Wellmix; a devolução e a reprovação avisam o fornecedor. Com todos os produtos validados (e, no pedido de compra, o vídeo e a declaração), o passo Inspeção conclui, o cadastro do produto recebe o que o fornecedor informou e o pedido segue para a Amostra (etapa 8 da faixa); o gerente de produto da Wellmix é informado do marco |
| Antes · Próximo       | FOR-07 · FOR-09                                                                                                                                                                                                        |
| Idiomas               | pt (base), en, zh                                                                                                                                                                                                      |

### Roteiro

**Cena 1 · 0:00–0:10 · Gancho · `/app`**

- 🎬 Imagem: a tela **Minhas pendências** de Li Wei com a etapa **Inspeção** (a 7ª da faixa) em âmbar e, na tabela, as linhas "Vídeo da produção" e "Preencher o relatório de inspeção · pedido #N". O cursor repousa na etapa.
- 🎙 Narração: "Produção andando e inspeção chegando. Mantenha o ETD em dia e mostre à Wellmix, produto por produto, como a jarra saiu."
- 🔤 Na tela: `[TÍTULO]` "FOR-08 · Produção e relatório de inspeção"; `[MAPA etapa 6]`; `[ZOOM 150 %]` na etapa "Inspeção".
- ✂️ Edição: vinheta antes. Grave este trecho com a Inspeção já aberta (depois da cena 2 e da aprovação da pré-produção) e monte-o no início.

**Cena 2 · 0:10–0:45 · Pré-produção: dados e ETD · `/app/flow/production/pre-production` → `/[id]`**

- 🎬 Imagem: no menu, **Produção → Pré-produção**, aba "Pendências": a linha "Pré-produção do pedido #N", com "Sinal pago: dados da produção (fábrica ou trade) e ETD". Clicar em **Resolver**. Abre o pedido no passo, com o bloco "Informar os dados da produção e o ETD" e "Quem faz: Fornecedor", e a linha "Automático: dia do contrato assinado mais N dia(s) (prazo do fornecedor).". Escolher **Fornecedor é** → "Fábrica"; mostrar **Início da produção** desabilitado; preencher **ETD (saída prevista)**; conferir **Fábrica** (dica "Veio do cadastro do fornecedor. Se ele for trade, troque pela fábrica.") e **Endereço da fábrica**; clicar em **Salvar produção**. Aparece "Produção salva." e, em "Já feito", a tabela "Dados da produção".
- 🎙 Narração: "Pago o sinal, o pedido aparece em Produção, Pré-produção. Clique em Resolver. Diga se você é fábrica ou trade, informe o ETD, a saída prevista, e confira a fábrica e o endereço, onde a inspeção acontece. Se for trade, sem o endereço da fábrica a Wellmix não agenda a inspeção. O início da produção é automático: você não digita. Clique em Salvar produção."
- 🔤 Na tela: `[PASSO 1/7] Informe os dados e o ETD`; `[BOTÃO] "Resolver"`; `[BOTÃO] "Salvar produção"`; `[DICA]` "Trade: onde o produto é feito (onde inspecionar)"; `[QUEM VÊ]` "Só você e a Wellmix veem a produção deste pedido; o cliente não abre o passo."
- ✂️ Edição: `[ZOOM 150 %]` no ETD e na linha "Automático…"; corte seco para "Produção salva.".

**Cena 3 · 0:45–1:10 · Produção: o ETD mudou · `/app/flow/production/production` → `/[id]`**

- 🎬 Imagem: **Produção → Produção**, aba "Todos no passo": a linha do pedido com "Próximo acompanhamento em DD/MM". Abrir o pedido. O bloco agora se chama "Atualizar os dados da produção ou o ETD" e tem o campo **Motivo da mudança do ETD (obrigatório ao mudar)**. Trocar a data do ETD, escrever o motivo e clicar em **Salvar produção**. Abaixo do ETD aparece "Primeiro ETD: … (N dias de diferença)"; em "Já feito", abrir "Mudanças do ETD (1)" (De, Para, Quem fez, Em, Motivo) e mostrar "Próximo follow: 5 dias, em …".
- 🎙 Narração: "Durante a produção, acompanhe em Produção, Produção. A Wellmix faz os follows de cinco, quinze e vinte e cinco dias. Se o ETD mudar, atualize e escreva o motivo: sem ele, não grava. A Wellmix é avisada e o histórico guarda cada mudança."
- 🔤 Na tela: `[PASSO 2/7] Mudou o ETD? Escreva o motivo`; `[ATENÇÃO]` "Mudar o ETD exige motivo."; `[SETA]` "Follows de 5, 15 e 25 dias: registrados pela Wellmix"; `[SETA]` "Mudanças do ETD: o histórico".
- ✂️ Edição: `[ZOOM 150 %]` no campo do motivo; segurar 2 s no histórico.

**Cena 4 · 1:10–1:30 · O passo Inspeção · `/app` → `/app/flow/production/inspection/[id]`**

- 🎬 Imagem: em Pendências, clicar em **Abrir** na linha "Preencher o relatório de inspeção · pedido #N" (ou, no menu, **Produção → Inspeção** → **Resolver**). Abre a tela **Inspeção**, subtítulo "Relatório por produto (fotos e dados), vídeo da produção, declaração de conformidade e validação da Wellmix.". No cabeçalho, "Marco atual: 8. Inspeção". O quadro **Como anda a inspeção deste pedido**: "1. Relatório por produto: fotos e dados de cada produto" (0 de 1 · Fornecedor), "2. Vídeo da produção e declaração de conformidade", "3. Validação de cada produto (aprova o SKU)" (0 de 1 · Wellmix). Rolar até o fim: o cartão **Produção** com "Inspeção agendada" e a data.
- 🎙 Narração: "Quando a inspeção abre, a pendência leva ao passo Inspeção. O quadro mostra a ordem: seu relatório por produto, o vídeo e a declaração, e por fim a validação da Wellmix. Embaixo, a data da inspeção agendada pela Wellmix."
- 🔤 Na tela: `[BOTÃO] "Abrir"`; `[SETA]` "Como anda a inspeção deste pedido"; `[SETA]` "Inspeção agendada"; `[QUEM VÊ]` "O cliente do pedido não aparece para você: só a Wellmix o vê."
- ✂️ Edição: `[ZOOM 150 %]` no quadro; corte seco.

**Cena 5 · 1:30–2:15 · As fotos de cada grupo · `/app/flow/production/inspection/[id]#inspection-sheet`**

- 🎬 Imagem: o quadro **Relatório de inspeção**, com "0 de 1 produtos validados · 0 aguardando a Wellmix" e a legenda acima da tabela. A linha da jarra: Foto, Produto, Situação "A preencher". Rolar para as colunas de foto: "Item dentro da embalagem" (Frente, Verso, Laterais), "Item fora da embalagem" (Item fora da embalagem; Sortimento: cada variação (opcional)), "Item na balança" (Sem a embalagem, na balança; Com a embalagem, na balança), "Caixa master na balança, com as marcações" (Caixa master na balança; Marcações da caixa (shipping marks)) e "Item sem fundo (transparente), PNG ou PSD" (Arquivo sem fundo). Cada grupo vazio em amarelo, com "(falta)". Clicar no **+** de "Frente" e escolher a foto: a miniatura aparece e o "(falta)" some. Repetir nos outros grupos; no último, **Enviar PNG ou PSD**.
- 🎙 Narração: "Cada linha é um produto do pedido. As fotos ficam em cinco colunas, divididas em grupos: a jarra na embalagem, de frente, verso e laterais; fora da embalagem; na balança, sem e com a embalagem; a caixa master na balança e as marcações; e o arquivo sem fundo, em PNG ou PSD. Toque no mais do grupo: a foto grava na hora. Até oito fotos por grupo. O sortimento só é exigido quando o produto tem mais de uma cor. Grupo em amarelo ainda falta."
- 🔤 Na tela: `[PASSO 3/7] Envie as fotos de cada grupo`; `[BOTÃO] "+"` (Adicionar foto); `[BOTÃO] "Enviar PNG ou PSD"`; `[SETA]` "(falta): grupo obrigatório ainda vazio"; `[DICA]` "Foto errada? O × da miniatura tira a foto do relatório."
- ✂️ Edição: `[ZOOM 150 %]` no grupo "Frente"; os envios seguintes acelerados 2×.

**Cena 6 · 2:15–2:55 · Os dados: só o que falta, e o medido · `#inspection-sheet`**

- 🎬 Imagem: rolar para as colunas de dado. Células de fundo branco com o dado do portal (por exemplo "Código Wellmix", "Peças do pedido", "Moeda (USD/RMB)", "Preço"); campos amarelos com "Informe" no que falta (por exemplo "Comprimento da embalagem (cm)", "EAN-13 (código de barras)", "Comprimento da caixa master (cm)", "Peso bruto da caixa master (kg)"); "Peças na caixa inner" com "opcional"; "Caixas do pedido" e "CBM total" em cinza (calculados). Abaixo de um dado do portal, o campo pequeno "medido" (dica "Medido, se diferente"): digitar o valor medido. Clicar em **Salvar**: aparece "Dados gravados.".
- 🎙 Narração: "Agora os dados. Fundo branco é o que o portal já tem: você não digita. Campo amarelo é o que falta: medidas da embalagem e das caixas, EAN, pesos. Caixas do pedido e CBM total são calculados. Mediu diferente do portal? Escreva no campo medido, abaixo do dado. A Wellmix vê o seu medido em vermelho. Clique em Salvar para guardar o rascunho."
- 🔤 Na tela: `[PASSO 4/7] Informe só o que falta`; `[SETA]` "Fundo branco: o portal já tem"; `[SETA]` "Amarelo: ainda falta"; `[SETA]` "medido: só quando for diferente"; `[BOTÃO] "Salvar"`; `[ATENÇÃO]` "Peso bruto sempre maior que o líquido (peça e caixa master)."; `[QUEM VÊ]` "Moeda e preço: só você e quem na Wellmix vê o preço de compra. O cliente nunca abre o relatório."
- ✂️ Edição: `[ZOOM 150 %]` no campo "medido"; digitação em tempo real.

**Cena 7 · 2:55–3:20 · Salvar e enviar para validação · `#inspection-sheet`**

- 🎬 Imagem: clicar em **Salvar e enviar para validação** (ao lado, a dica "São enviadas as linhas completas (todas as fotos obrigatórias e todos os dados). Depois de enviada, a linha só muda se a Wellmix devolver."). Aparece "Enviado para a Wellmix validar."; a Situação vira "Enviado: aguardando a Wellmix"; os campos e o "+" saem da linha; "Enviado por" e "Enviado em" se preenchem; no quadro do passo, o item 1 mostra "1 de 1".
- 🎙 Narração: "Com tudo preenchido, clique em Salvar e enviar para validação. Só vão as linhas completas; as incompletas ficam no rascunho. Enviada, a linha trava: só muda se a Wellmix devolver. A Wellmix é avisada na hora."
- 🔤 Na tela: `[PASSO 5/7] Salve e envie para validação`; `[BOTÃO] "Salvar e enviar para validação"`; `[ATENÇÃO]` "Enviada, a linha só muda se a Wellmix devolver."; `[DEPOIS]` "A Wellmix recebe: Relatório de inspeção do pedido #N: validar."
- ✂️ Edição: corte seco na mudança da Situação.

**Cena 8 · 3:20–3:50 · Vídeo da produção e declaração de conformidade · `/app/flow/production/inspection/[id]`**

- 🎬 Imagem: subir até **Como anda a inspeção deste pedido**, item "2. Vídeo da produção e declaração de conformidade": o bloco **Vídeo da produção** ("Quem faz: Fornecedor"), com "Tirar ou escolher foto" e "Escolher arquivo", e abaixo "Mais 1 ação(ões) aparecem quando as anteriores estiverem feitas.". Clicar em **Escolher arquivo**, escolher o vídeo ("Enviando… N%"); o vídeo passa para "Já feito". Aparece o bloco **Produto conforme o pedido (declaração do fornecedor)**: clicar em **Confirmar**.
- 🎙 Narração: "No pedido de compra, faltam mais duas coisas. Envie o vídeo da produção em Escolher arquivo. Depois, com o relatório enviado e o vídeo, aparece a declaração: Produto conforme o pedido. Clique em Confirmar. Sem a declaração, a Wellmix não consegue validar."
- 🔤 Na tela: `[PASSO 6/7] Vídeo e declaração`; `[BOTÃO] "Escolher arquivo"`; `[BOTÃO] "Confirmar"`; `[ATENÇÃO]` "Confirme só com o produto pronto e conforme o pedido."
- ✂️ Edição: envio do vídeo acelerado 2×; `[ZOOM 150 %]` no bloco da declaração.

**Cena 9 · 3:50–4:30 · Devolvido ou reprovado: corrigir e reenviar · `/app/notifications` → `#inspection-sheet`**

- 🎬 Imagem: (a) o sino com "Relatório de inspeção do pedido #N: corrigir" ("A Wellmix devolveu uma linha do relatório de inspeção: …"); em Pendências, "Corrigir o relatório de inspeção · pedido #N" → **Abrir**. A linha com "Devolvido: corrigir" e, em Observação, "Devolvido pela Wellmix: …" em vermelho. Tirar a foto ruim (× → "Tirar esta foto do relatório?"), pôr outra pelo **+** e clicar em **Salvar e enviar para validação**. (b) Num produto reprovado na qualidade: "Produto reprovado (tentativa 1)" e o campo amarelo "O que foi corrigido no produto". Enviar sem escrever mostra o erro; escrever e enviar de novo.
- 🎙 Narração: "Se a Wellmix devolver, você é avisado. A linha volta para Devolvido: corrigir, com o motivo na Observação. Troque a foto ou o dado e envie de novo. Devolver não conta tentativa. Já um produto reprovado na qualidade conta: o ETD ganha um dia, o vídeo e a declaração voltam a pendentes, e você escreve o que foi corrigido antes de reenviar. Tentativas esgotadas, a Wellmix pode cancelar o pedido."
- 🔤 Na tela: `[PASSO 7/7] Devolvido? Corrija e reenvie`; `[BOTÃO] "Salvar e enviar para validação"`; `[ERRO COMUM]` "Produto reprovado: escreva o que foi corrigido para reenviar a linha. O que foi digitado ficou gravado."; `[ATENÇÃO]` "Reprovação de qualidade conta tentativa; devolução, não."
- ✂️ Edição: tela dividida (a) e (b); `[ZOOM 150 %]` na Observação.

**Cena 10 · 4:30–5:00 · Depois e resumo**

- 🎬 Imagem: a linha "Validado" e o aviso "Relatório validado: todos os produtos conferidos pela Wellmix."; no quadro do passo, "1 de 1" verde nos itens 1 e 3; em Pendências, a etapa "Inspeção" verde. Fundo vermelho com o resumo; miniatura do FOR-09.
- 🎙 Narração: "Com todos os produtos validados, a inspeção conclui e o pedido segue para a amostra. O que você informou vai para o cadastro: no próximo pedido da jarra, não digita de novo. Resumindo: ETD em dia, fotos e dados, vídeo e declaração, correções. Próximo: amostras, container, carregamento e invoice."
- 🔤 Na tela: `[DEPOIS]` "Tudo validado (com o vídeo e a declaração): a Inspeção conclui, o cadastro do produto recebe o que você informou e o pedido segue para a Amostra."; `[RESUMO]` "1 Dados e ETD em dia · 2 Fotos de cada grupo · 3 Só o que falta, e o medido · 4 Vídeo e declaração · 5 Devolvido: corrija e reenvie"; "Próximo: FOR-09 · Amostras, container, carregamento e invoice".
- ✂️ Edição: fade para a vinheta de encerramento.

### Erros comuns

- **Erro:** enviar com foto obrigatória ou dado faltando. "Nenhuma linha está completa: faltam fotos obrigatórias ou dados (marcados em amarelo). O que foi digitado ficou gravado." → **Correção:** complete o que está em amarelo e clique de novo em "Salvar e enviar para validação".
- **Erro:** peso bruto igual ou menor que o líquido. "O peso bruto precisa ser maior que o peso líquido (peça e caixa master). O que foi digitado ficou gravado." → **Correção:** o bruto é com a embalagem; o líquido, sem.
- **Erro:** número zero, texto num campo de número ou EAN incompleto. "Valor inválido: use números maiores que zero; EAN-13 com 13 dígitos e DUN-14 com 14." → **Correção:** só números maiores que zero; EAN com 13 dígitos.
- **Erro:** grupo cheio. "Este grupo já tem o máximo de 8 fotos. Tire uma para enviar outra." → **Correção:** tire uma foto pelo × e envie a nova.
- **Erro:** mexer numa linha já enviada. "Esta linha já foi enviada. Ela só muda se a Wellmix devolver." → **Correção:** peça a devolução pela "Conversa com a Wellmix", à direita da tela do passo.
- **Erro:** reenviar um produto reprovado sem dizer o que corrigiu. "Produto reprovado: escreva o que foi corrigido para reenviar a linha. O que foi digitado ficou gravado." → **Correção:** preencha "O que foi corrigido no produto" e envie de novo.
- **Erro:** mudar o ETD sem motivo. "Informe o motivo da mudança do ETD." → **Correção:** escreva o motivo no campo "Motivo da mudança do ETD (obrigatório ao mudar)" (⚠ ver Pontos a confirmar sobre o texto na tela do passo).
- **Aviso:** fornecedor trade sem o endereço da fábrica: a Wellmix não consegue agendar a inspeção (ela recebe "Fornecedor trade: informe o endereço da fábrica antes de agendar.") → **Correção:** preencha "Endereço da fábrica" na Pré-produção.

### Passo a passo em texto

1. Com o sinal pago, abra **Produção → Pré-produção**, aba **Pendências**, e clique em **Resolver** na linha "Pré-produção do pedido #N".
2. No bloco **Informar os dados da produção e o ETD**, escolha **Fornecedor é** (Fábrica ou Trade (revenda)), informe o **ETD (saída prevista)** e confira **Fábrica** e **Endereço da fábrica** (trade: a fábrica onde o produto é feito, onde se inspeciona). O **Início da produção** é automático. Clique em **Salvar produção**.
3. Se o ETD mudar, em **Produção → Produção**, troque a data, escreva o **Motivo da mudança do ETD** e clique em **Salvar produção**. A Wellmix é avisada e o histórico fica em **Mudanças do ETD**. Os follows de 5, 15 e 25 dias são registrados pela Wellmix.
4. Com a inspeção aberta, clique em **Abrir** na pendência **Preencher o relatório de inspeção · pedido #N** (ou **Produção → Inspeção** → **Resolver**).
5. Na tabela **Relatório de inspeção**, em cada produto, envie as fotos de cada grupo pelo **+** (o arquivo sem fundo, em PNG ou PSD, por **Enviar PNG ou PSD**). Grupo com "(falta)" é obrigatório; o **Sortimento** só quando o item do pedido tem mais de uma cor ou o sortimento informado. Até 8 fotos por grupo; cada foto grava na hora.
6. Preencha os campos amarelos (**Informe**): o que o portal ainda não tem. Onde o portal já tem o dado e você mediu diferente, escreva no campo **medido**, abaixo dele. Peso bruto sempre maior que o líquido. Clique em **Salvar** para guardar.
7. Clique em **Salvar e enviar para validação**. Só as linhas completas vão; enviada, a linha só muda se a Wellmix devolver.
8. No pedido de compra, em **Como anda a inspeção deste pedido**, envie o **Vídeo da produção** (**Escolher arquivo**) e, depois, clique em **Confirmar** em **Produto conforme o pedido (declaração do fornecedor)**.
9. Linha **Devolvido: corrigir**: leia o motivo na **Observação**, corrija fotos ou dados e envie de novo. Produto reprovado na qualidade: envie de novo o vídeo e a declaração, escreva **O que foi corrigido no produto** e reenvie a linha.
10. Com todos os produtos em **Validado**, a Inspeção conclui e o pedido segue para a **Amostra**.

### Legendas na tela em EN e ZH

| Marca                          | EN                                                                                                   | ZH                                                         |
| ------------------------------ | ---------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| Etapa da faixa (7)             | Inspection                                                                                           | 验货                                                       |
| Ajuda da etapa                 | Send photos, weight and video of the finished product, declare conformity and fix what was rejected. | 上传成品的照片、重量和视频，声明符合性，并整改被退回的项目。 |
| Menu (bloco · passos)          | Production · Pre-production · Production · Inspection                                                 | 生产 · 产前 · 生产 · 验货                                  |
| Abas do passo                  | Pending · All in this step                                                                           | 待处理 · 本环节全部                                        |
| Caso da pré-produção           | Pre-production for order #{n} · Down payment cleared: production data (factory or trade) and ETD     | 订单 #{n} 产前 · 定金已付：生产信息（工厂或贸易）和 ETD    |
| Botão da linha (passo)         | Resolve                                                                                              | 处理                                                       |
| Bloco (1ª vez · depois)        | Enter the production data and the ETD · Update the production data or the ETD                         | 填写生产信息和 ETD · 更新生产信息或 ETD                    |
| Quem faz                       | Done by: Supplier                                                                                    | 负责方：供应商                                             |
| Início automático              | Automatic: the day the contract was signed plus {days} day(s) (supplier lead time).                   | 自动：合同签署日加 {days} 天（供应商期限）。               |
| Campos                         | Supplier is · Production start · ETD (estimated departure) · Factory · Factory address                | 供应商类型 · 开始生产 · 预计离港日（ETD） · 工厂 · 工厂地址 |
| Opções                         | Factory · Trading company                                                                            | 工厂 · 贸易公司                                            |
| Dica da fábrica                | Trading: where the product is made (where to inspect)                                                | 贸易公司：产品的生产工厂（验货地点）                       |
| Fábrica do cadastro            | From the supplier's record. If the supplier is a trading company, replace with the factory.          | 来自供应商档案。如供应商为贸易公司，请改为实际工厂。       |
| Motivo                         | Reason for the ETD change (required when changing)                                                   | ETD 变更原因（变更时必填）                                 |
| Botão                          | Save production                                                                                      | 保存生产信息                                               |
| Aviso                          | Production saved.                                                                                    | 生产信息已保存。                                           |
| Já feito                       | Already done · Production data · First ETD · ETD changes                                             | 已完成 · 生产信息 · 首次 ETD · ETD 变更记录                |
| Diferença do ETD               | First ETD: {original} ({days} days apart)                                                            | 首次 ETD：{original}（相差 {days} 天）                     |
| Follow                         | Next follow-up on {date} · Next follow-up: {day} days, on {date}. · On track · Delayed                | 下次跟进：{date} · 下次跟进：第 {day} 天，{date}。 · 按期 · 延误 |
| Nota do cartão                 | Keep the start and ETD up to date; Wellmix is notified when the ETD changes.                          | 请及时更新开始生产日期和 ETD；ETD 变更会通知 Wellmix。     |
| Pendências do relatório        | Fill in the inspection report · order #{n} · Fix the inspection report · order #{n}                    | 填写验货报告 · 订单 #{n} · 修改验货报告 · 订单 #{n}        |
| Botão da pendência             | Open                                                                                                 | 打开                                                       |
| Subtítulo do passo             | Report by product (photos and data), production video, conformity statement and Wellmix validation.  | 按产品的报告（照片和数据）、生产视频、符合性声明及 Wellmix 审核。 |
| Cabeçalho                      | Current milestone                                                                                    | 当前里程碑                                                 |
| Quadro do passo                | How the inspection of this order is going                                                            | 本订单验货进度                                             |
| Itens do quadro                | Report by product: photos and data of each product · Production video and conformity statement · Validation of each product (approves the SKU) | 按产品的报告：每个产品的照片和数据 · 生产视频和符合性声明 · 逐个产品审核（批准 SKU） |
| Quem (quadro)                  | Supplier · Wellmix                                                                                   | 供应商 · Wellmix                                           |
| Agenda                         | Inspection scheduled · Inspection note                                                               | 已安排验货 · 验货备注                                      |
| Tabela                         | Inspection report · Open full screen                                                                 | 验货报告 · 全屏打开                                        |
| Andamento                      | {approved} of {total} products validated · {submitted} waiting for Wellmix                            | 已审核 {approved}/{total} 个产品 · {submitted} 个等待 Wellmix |
| Colunas fixas                  | Photo · Product · Status · Note · Sent by · Sent on                                                    | 照片 · 产品 · 状态 · 备注 · 提交人 · 提交时间              |
| Situação da linha              | To fill in · Sent: waiting for Wellmix · Validated · Returned: fix it                                 | 待填写 · 已提交：等待 Wellmix · 已审核 · 已退回：请修改    |
| Colunas de foto                | The item inside the package · The item outside the package · The item on the scale · Master box on the scale, showing shipping marks · Item without background (transparent), PNG or PSD | 带包装的产品 · 不带包装的产品 · 产品称重 · 外箱称重，显示唛头 · 透明背景产品图，PNG 或 PSD |
| Grupos de foto                 | Front · Back · Sides · Item out of the package · Assortment: each variation · Without the package, on the scale · With the package, on the scale · Master box on the scale · Shipping marks · File without background | 正面 · 背面 · 侧面 · 拆包产品 · 混装：每个款式 · 不含包装称重 · 含包装称重 · 外箱称重 · 唛头 · 透明背景文件 |
| Botões de foto                 | + (Add photo) · Upload PNG or PSD · Remove the photo                                                  | + （添加照片） · 上传 PNG 或 PSD · 移除照片                |
| Confirmação                    | Remove this photo from the report?                                                                   | 从报告中移除这张照片？                                     |
| Marcas                         | missing · optional · Fill in                                                                         | 缺少 · 可选 · 请填写                                       |
| Legenda da tabela              | White background: the portal already has the data. Open field: the supplier fills it in. In yellow: still missing. Order cartons and total CBM are calculated. Below the portal data, the supplier fills in the measured value when it is different (in red for Wellmix). | 白色背景：系统已有数据。可输入栏：由供应商填写。黄色：尚缺。订单箱数和总 CBM 自动计算。系统已有的数据下方，供应商可填写不同的实测值（Wellmix 处显示为红色）。 |
| Dados (exemplos)               | Wellmix Code · Order pieces · Currency (USD/RMB) · Price · Packing length (cm) · EAN-13 (bar code) · Pieces in the inner box · Master carton length (cm) · G.W. master carton (kg) · Order cartons · Total CBM | Wellmix 编码 · 订单件数 · 币种 (USD/RMB) · 单价 · 包装长度 (cm) · EAN-13（条形码） · 每内盒件数 · 外箱长度 (cm) · 外箱毛重 (kg) · 订单箱数 · 总 CBM |
| Medido                         | Measured, if different · measured · Measured: {value}                                                 | 实测值（如不同） · 实测 · 实测：{value}                    |
| Botões                         | Save · Save and send for validation                                                                  | 保存 · 保存并提交审核                                      |
| Dica do envio                  | Complete rows are sent (all required photos and all data). Once sent, a row only changes if Wellmix returns it. | 仅提交填写完整的行（所有必需照片和数据）。提交后，只有 Wellmix 退回时才能修改。 |
| Avisos                         | Data saved. · Sent for Wellmix to validate.                                                          | 数据已保存。 · 已提交给 Wellmix 审核。                     |
| Itens do passo 2               | Production video · Product as ordered (supplier statement)                                           | 生产视频 · 产品符合订单（供应商声明）                      |
| Botões do passo 2              | Take or choose photo · Choose file · Confirm                                                         | 拍照或选择照片 · 选择文件 · 确认                           |
| Mais ações                     | {n} more action(s) appear once the previous ones are done.                                           | 前面的操作完成后，还会出现 {n} 项操作。                    |
| Aviso de devolução (sino)      | Inspection report of order #{n}: fix · Wellmix returned a row of the inspection report: {note}        | 订单 #{n} 验货报告：请修改 · Wellmix 退回了验货报告中的一行：{note} |
| Aviso de reprovação (sino)     | Order #{n}: {item} rejected at inspection · Reason: {note}. Fix it and tell us on the order what was done. | 订单 #{n}：{item} 验货不通过 · 原因：{note}。请整改并在订单中说明处理情况。 |
| Observação da linha            | Returned by Wellmix: {note} · Product rejected (attempt {n}) · What was fixed in the product          | Wellmix 已退回：{note} · 产品不合格（第 {n} 次） · 产品整改内容 |
| Concluído                      | Report validated: all products checked by Wellmix.                                                   | 报告已审核：所有产品均已由 Wellmix 核对。                  |
| Conversa                       | Chat with Wellmix · Chat with Wellmix about this order                                               | 与 Wellmix 对话 · 就此订单与Wellmix对话                    |
| Erro incompleto                | No row is complete: required photos or data are missing (in yellow). What you typed was saved.        | 没有填写完整的行：缺少必需的照片或数据（黄色标记）。已输入的内容已保存。 |
| Erro pesos                     | The gross weight must be greater than the net weight (piece and master carton). What you typed was saved. | 毛重必须大于净重（单件和外箱）。已输入的内容已保存。       |
| Erro valor                     | Invalid value: use numbers greater than zero; EAN-13 with 13 digits and DUN-14 with 14.               | 数值无效：请输入大于零的数字；EAN-13 为 13 位，DUN-14 为 14 位。 |
| Erro grupo cheio               | This group already has the maximum of 8 photos. Remove one to send another.                          | 该组最多 8 张照片，请先移除一张。                          |
| Erro linha enviada             | This row was already sent. It only changes if Wellmix returns it.                                    | 该行已提交，只有 Wellmix 退回后才能修改。                  |
| Erro correção                  | Rejected product: write what was fixed to send the row again. What you typed was saved.               | 产品不合格：请填写整改内容后再重新提交。已输入的内容已保存。 |
| Erro ETD                       | Enter the reason for the ETD change.                                                                 | 请填写 ETD 变更原因。                                      |
| PASSO 1/7                      | Enter the data and the ETD                                                                           | 填写生产信息和 ETD                                         |
| PASSO 2/7                      | ETD changed? Write the reason                                                                        | ETD 变了？写明原因                                         |
| PASSO 3/7                      | Send the photos of each group                                                                        | 上传每组照片                                               |
| PASSO 4/7                      | Fill in only what is missing                                                                         | 只填缺少的数据                                             |
| PASSO 5/7                      | Save and send for validation                                                                         | 保存并提交审核                                             |
| PASSO 6/7                      | Video and statement                                                                                  | 视频和声明                                                 |
| PASSO 7/7                      | Returned? Fix and send again                                                                         | 被退回？修改后重新提交                                     |
| RESUMO                         | Data and ETD up to date · Photos of each group · Only what is missing, and the measured · Video and statement · Returned: fix and send again | 生产信息和 ETD 及时更新 · 每组照片 · 只填缺少的，以及实测值 · 视频和声明 · 被退回：修改后重新提交 |

### Narração completa em EN

| Cena (tempo)   | Texto |
| -------------- | ----- |
| 1 (0:00–0:10)  | Production is running and inspection is coming. Keep the ETD up to date and show Wellmix, product by product, how the jar turned out. |
| 2 (0:10–0:45)  | Once the down payment clears, the order shows up in Production, Pre-production. Click Resolve. Say whether you are a factory or a trading company, enter the ETD, the estimated departure, and check the factory and its address, where the inspection takes place. If you are a trading company, without the factory address Wellmix cannot schedule the inspection. The production start is automatic: you don't type it. Click Save production. |
| 3 (0:45–1:10)  | During production, follow it in Production, Production. Wellmix does the five, fifteen and twenty-five-day follow-ups. If the ETD changes, update it and write the reason: without it, nothing is saved. Wellmix is notified and the history keeps every change. |
| 4 (1:10–1:30)  | When the inspection opens, the task takes you to the Inspection step. The box shows the order: your report by product, the video and the statement, and finally Wellmix's validation. Below, the inspection date scheduled by Wellmix. |
| 5 (1:30–2:15)  | Each row is a product of the order. The photos sit in five columns, split into groups: the jar inside the package, front, back and sides; out of the package; on the scale, without and with the package; the master box on the scale and the shipping marks; and the file without background, PNG or PSD. Tap the plus in a group: the photo is saved at once. Up to eight photos per group. Assortment is only required when the product has more than one color. A yellow group is still missing. |
| 6 (2:15–2:55)  | Now the data. A white background is what the portal already has: you don't type it. A yellow field is what is missing: packing and carton measurements, EAN, weights. Order cartons and total CBM are calculated. Measured something different from the portal? Write it in the measured field, below the data. Wellmix sees your measured value in red. Click Save to keep the draft. |
| 7 (2:55–3:20)  | With everything filled in, click Save and send for validation. Only complete rows go; incomplete ones stay as a draft. Once sent, a row is locked: it only changes if Wellmix returns it. Wellmix is notified right away. |
| 8 (3:20–3:50)  | On a purchase order, two more things are needed. Send the production video with Choose file. Then, with the report sent and the video in, the statement appears: Product as ordered. Click Confirm. Without the statement, Wellmix cannot validate. |
| 9 (3:50–4:30)  | If Wellmix returns a row, you are notified. The row goes back to Returned: fix it, with the reason in the Note. Change the photo or the data and send it again. A return does not count as an attempt. A product rejected for quality does: the ETD gets one more day, the video and the statement go back to pending, and you write what was fixed before sending again. With no attempts left, Wellmix may cancel the order. |
| 10 (4:30–5:00) | With every product validated, the inspection is complete and the order moves on to the sample. What you filled in goes to the product record: on the next order of the jar, you don't type it again. To sum up: ETD up to date, photos and data, video and statement, fixes. Next: samples, container, loading and invoice. |

### Narração completa em ZH

| Cena (tempo)   | Texto |
| -------------- | ----- |
| 1 (0:00–0:10)  | 生产在进行，验货快到了。请及时更新 ETD，并逐个产品向 Wellmix 展示玻璃罐的成品。 |
| 2 (0:10–0:45)  | 定金到账后，订单会出现在"生产"下的"产前"。点击"处理"。选择您是工厂还是贸易公司，填写预计离港日 ETD，并核对工厂和工厂地址，也就是验货的地点。如果是贸易公司，没有工厂地址，Wellmix 就无法安排验货。开始生产日期是自动的，不用填写。点击"保存生产信息"。 |
| 3 (0:45–1:10)  | 生产期间，在"生产"下的"生产"里跟进。Wellmix 会在第五、十五和二十五天跟进。ETD 有变化时，请更新并写明原因，没有原因无法保存。Wellmix 会收到通知，每次变更都留有记录。 |
| 4 (1:10–1:30)  | 验货开始后，待办会带您进入"验货"环节。这个方框列出顺序：您的按产品报告，生产视频和声明，最后由 Wellmix 审核。下方显示 Wellmix 安排的验货日期。 |
| 5 (1:30–2:15)  | 每一行是订单里的一个产品。照片分成五栏，每栏再分组：带包装的玻璃罐，正面、背面和侧面；不带包装；称重，不含包装和含包装；外箱称重和唛头；还有透明背景文件，PNG 或 PSD。点击组里的加号，照片立即保存。每组最多八张。只有多种颜色时才需要混装照片。黄色的组表示还缺。 |
| 6 (2:15–2:55)  | 接下来是数据。白色背景是系统已有的数据，您不用填写。黄色栏是还缺的：包装和箱子尺寸、EAN、重量。订单箱数和总 CBM 自动计算。实测和系统不一样？请在数据下方的"实测"栏填写。Wellmix 会看到红色的实测值。点击"保存"，先存为草稿。 |
| 7 (2:55–3:20)  | 全部填完后，点击"保存并提交审核"。只提交填写完整的行，不完整的留在草稿里。提交后该行锁定，只有 Wellmix 退回才能修改。Wellmix 会立即收到通知。 |
| 8 (3:20–3:50)  | 采购订单还需要两项。点击"选择文件"上传生产视频。报告提交、视频上传后，会出现声明："产品符合订单（供应商声明）"。点击"确认"。没有这份声明，Wellmix 无法审核。 |
| 9 (3:50–4:30)  | 如果 Wellmix 退回某一行，您会收到通知。该行变为"已退回：请修改"，原因写在"备注"里。换掉照片或改好数据，再次提交。退回不计入次数。但产品质量不合格要计次：ETD 顺延一天，视频和声明变回待办，您要先写明整改内容再重新提交。次数用完，Wellmix 可能取消订单。 |
| 10 (4:30–5:00) | 所有产品审核通过后，验货完成，订单进入样品环节。您填写的数据会写入产品档案，下次订购这款玻璃罐就不用再填。小结：及时更新 ETD，上传照片和数据，提交视频和声明，处理整改。下一个视频：样品、集装箱、装柜和发票。 |

### Notas de gravação

- Ordem de gravação: a cena 2 primeiro, no ponto `antes-FOR-08` (sinal pago, sem ETD). Depois, fora da câmera, um login da Wellmix com a função de Planner aprova a pré-produção (item "Pré-produção (dados e ETD) aprovada pelo Planner", no passo Pré-produção; ele só aparece depois do ETD do fornecedor) e a Inspeção abre. Grave então a cena 1 (gancho), a cena 3 e as cenas 4 a 8. Para a cena 9, a Wellmix devolve a linha (parte a) e reprova um produto na qualidade (parte b), sempre fora da câmera.
- A tabela é larga (quase 40 colunas): Foto e Produto ficam fixas à esquerda; role para o lado devagar. "Abrir em tela cheia" mostra a mesma tabela em `/app/orders/[id]/inspection-sheet` (as ações voltam para essa página, não para o passo).
- Prepare antes as fotos reais da jarra, uma para cada grupo (frente, verso e laterais na embalagem; fora da embalagem; na balança sem e com a embalagem; caixa master na balança; marcações da caixa) e um PNG sem fundo. As fotos são reduzidas no aparelho; o PNG ou PSD sobe como veio. A foto tirada pelo × sai do relatório, mas o arquivo fica no pedido.
- A jarra tem uma cor só: o grupo "Sortimento: cada variação" aparece como "(opcional)". O sortimento é exigido quando o item do pedido tem mais de uma cor ou a variação informa o sortimento.
- Sem caixa inner, deixe "Peças na caixa inner" em branco: as medidas da inner só são exigidas com peças na inner.
- O DUN-14 (master e inner) vem do Sankhya e é só consulta: o fornecedor não digita nem contesta. Track Number, Código Wellmix, Moeda, Preço e Peças do pedido também não se contestam; Caixas do pedido e CBM total são contas.
- A coluna "Validação" e os botões "Validar", "Devolver" e "Reprovar o produto (qualidade)" são só da Wellmix: não aparecem na conta do fornecedor.
- A conversa fica à direita da tela do passo ("Conversa com a Wellmix", botão "Conversar com a Wellmix sobre este pedido").
- Vídeo: use um arquivo curto. Num ambiente com limite aparece "Neste ambiente o envio é limitado a 4 MB…"; o limite geral é o de "Arquivo grande demais (máx. 50 MB)…".
- Por segurança, suba as fotos antes de digitar os dados, ou clique em "Salvar" antes de subir uma foto (ver Pontos a confirmar).
- Não cite na narração o número de tentativas nem os prazos: são das Configurações (`purchaseInspectionMaxAttempts`, padrão 3, com o cancelamento a confirmar na 4ª reprovação; `purchaseInspectionMediaSlaDays`, 7; `purchaseInspectionReviewSlaDays`, 2). O "+1 dia" no ETD a cada reprovação é fixo no código.
- Não use um pedido que o Sankhya já pôs adiante da inspeção: ele mostra "A inspeção deste pedido foi concluída pelo Sankhya…" e a tabela fica só para consulta.

### Pontos a confirmar

- ⚠ Na tela do passo, o erro da mudança do ETD sem motivo é lido só com os prefixos `orders.error` e `dieCut.error` (`src/app/app/flow/[block]/[step]/[order]/page.tsx`); o código `etd_reason_required` está em `production.error`, então a tela deve mostrar "Não foi possível concluir. Verifique os dados. (etd_reason_required)" em vez de "Informe o motivo da mudança do ETD.". Conferir; se acontecer, não mostrar esse erro no vídeo e avisar o dono.
- ⚠ O texto do início automático diz "dia do contrato assinado mais N dia(s)", mas no pedido de compra a contagem parte do sinal pago, quando ele fecha depois da assinatura (`productionStartFor`). A narração diz só que o início é automático.
- ⚠ A pré-produção a preencher aparece no menu (balão de Produção → Pré-produção e aba "Pendências" do passo; `flowPreProductionCasesFor` entra só em `flowCasesFor`), não na lista "Minhas pendências"; a decisão 1 de 08/12/2026 em docs/FLOW_MENU.md fala em "nas Pendências". Conferir onde o fornecedor a vê.
- ⚠ A Inspeção só abre depois da aprovação da pré-produção pelo Planner (`approval_pre_production`); a pendência do relatório só nasce com o marco Inspeção em andamento (`inspectionSheetTasks`). Confirmar que `operador@wellmix.com` (comprador e planner) consegue aprovar.
- ⚠ A ajuda da etapa na faixa (`supplierTasks.help.inspection`) ainda diz "Envie fotos, peso e vídeo do produto pronto, declare a conformidade e corrija o que for reprovado.", do formato antigo; ela serve, mas o dono pode querer citar o relatório por produto.
- ⚠ O aviso da reprovação de qualidade ("Pedido #N: … reprovado na inspeção") leva a `/app/orders/[id]#production` (a página do pedido, não o passo); de lá, o link "Relatório de inspeção" do cartão Produção leva à tabela. Conferir o caminho na gravação.
- ⚠ Ao validar, o fornecedor não recebe aviso (só na devolução e na reprovação): ele vê "Validado" na linha. Confirmar se o dono quer assim.
- ⚠ O botão dos grupos de foto mostra só o "+"; "Adicionar foto: <grupo>" é o rótulo acessível e pode não aparecer como dica ao passar o mouse. Conferir e, se preciso, usar a `[SETA]` com o nome.
- ⚠ Não verificado se o que foi digitado e ainda não salvo continua na tela depois de subir uma foto (cada foto é um formulário próprio, que grava e volta para a mesma tela).
- ⚠ Os textos entre aspas foram copiados dos dicionários (pt, en, zh) e as regras, do código (`src/lib/inspection-sheet.ts`, `src/lib/services/inspection-sheet.ts`, `src/components/inspection-sheet-card.tsx`, `src/components/production-card.tsx`, `src/lib/services/production.ts`). A tela do passo em zh foi conferida numa captura do teste do caminho principal (17/12/2026): o quadro do andamento, a tabela do relatório com "全屏打开" e o cartão Produção embaixo. As colunas de foto e de dado da tabela (com rolagem para o lado) não foram vistas em detalhe: conferir na primeira gravação.

---

## FOR-09 · Amostras, container, carregamento e invoice

> **Promessa:** ao final do vídeo você sabe cuidar das quatro últimas etapas do seu serviço: enviar as amostras e validar a devolução, informar a transportadora e o container vazio, registrar o carregamento com o check list e o packing list e enviar a invoice que o sistema confere com o packing list.

| Ficha                 |                                                                                                                                                                                                                                       |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Série e papel         | Fornecedor                                                                                                                                                                                                                            |
| Conta de gravação     | `supplier.a@china.com` (Li Wei), tela em **zh**; versão en com `supplier.b@china.com` (Chen Yu)                                                                                                                                        |
| Duração-alvo          | 5:00                                                                                                                                                                                                                                  |
| Ponto da jornada      | Etapa 7 de 9: Embarque e mar (as amostras correm em paralelo, logo depois da Inspeção)                                                                                                                                                 |
| Telas e rotas         | `/app` e `/app/tasks?type=supplier.sample` (também `supplier.carrier`, `supplier.loading`, `supplier.invoice`); `/app/orders/[id]#samples-flow` (aba **Operação**, cartão **Amostras**); `/app/orders/[id]#container-origin` (cartão **Container na origem**); `/app/orders/[id]/shipping-docs` (`#load`, `#packing_list`, `#invoice`). Mesmo trabalho pelo menu Produção: `/app/flow/production/{sample,logistics,loading,cargo-docs,shipment}/[id]` |
| Dados antes de gravar | Pedido de compra da jarra (Shenzhen Supplier A) com o contrato assinado pelos dois, o sinal resolvido e a **Inspeção aprovada** (marco Amostras alcançado); **pedido de amostras gerado** pela Wellmix (docs/SAMPLE_ORDER.md); **Booking** (a reserva no navio) enviado pelo agente de carga e validado pela Wellmix; **Incoterm do pedido = EXW** (cartão da Wellmix) para a cena 5; caixa master e pesos por peça no cadastro da jarra. Ponto de salvamento `antes-FOR-09` (e os pontos intermediários das Notas de gravação) |
| Depois deste vídeo    | Invoice "Conferido": a companhia marítima (sem ela, a Wellmix) é avisada e faz o BL, conferido com a invoice. O embarque só é confirmado com o container lacrado no porto e o BL conferido. Desembaraço, transporte e entrega seguem sem ação do fornecedor |
| Antes · Próximo       | FOR-08 · FOR-10                                                                                                                                                                                                                       |
| Idiomas               | pt (base), en, zh                                                                                                                                                                                                                     |

### Roteiro

**Cena 1 · 0:00–0:10 · Gancho · `/app`**
- 🎬 Imagem: **Minhas pendências** de Li Wei. Na faixa **Etapas que chegam até você**, as quatro últimas etapas acesas em âmbar: "Amostra", "Transportadora", "Carregamento" e "Invoice". O cursor desliza sobre elas, da esquerda para a direita.
- 🎙 Narração: "O produto passou na inspeção. Agora faltam quatro etapas para o seu serviço terminar: amostra, transportadora, carregamento e invoice."
- 🔤 Na tela: `[TÍTULO]` "FOR-09 · Amostras, container, carregamento e invoice"; `[ZOOM 150 %]` nas quatro etapas.
- ✂️ Edição: vinheta antes; música a −28 dB ao começar a voz.

**Cena 2 · 0:10–0:30 · Onde estou na jornada · `/app`**
- 🎬 Imagem: a mesma tela; o mapa da jornada aparece sobre ela. Depois, o cursor para na nota abaixo da faixa ("Na Invoice o seu serviço termina…").
- 🎙 Narração: "Estamos na etapa sete, embarque. As amostras andam em paralelo, logo depois da inspeção. O container só começa depois da reserva no navio, feita pelo agente de carga. Tudo o que é seu vira pendência na etapa certa."
- 🔤 Na tela: `[MAPA etapa 7]`; `[SETA]` "Amostras: em paralelo, logo depois da inspeção"; `[SETA]` "Antes do container: a reserva no navio (agente de carga)".
- ✂️ Edição: o mapa sai em 8 s; `[ZOOM 150 %]` na nota abaixo da faixa nos 4 s finais.

**Cena 3 · 0:30–1:15 · Amostra: retirada e envios · `/app/tasks?type=supplier.sample` → `/app/orders/[id]#samples-flow`**
- 🎬 Imagem: tocar na etapa **Amostra**; abaixo da faixa aparece a ajuda ("Retire as amostras do pedido, envie ao show room no Brasil e à agência de marketing na China e confirme quando a amostra da China voltar."). Na linha "Retirada das amostras: pedido #N", clicar em **Abrir**. O pedido abre na aba **Operação**, no cartão **Amostras**: o texto do cartão e a tabela Produto · Show room (Brasil) · Agência (China) · Total, com a jarra. Na linha "Retirada das amostras (data)", escolher a data e clicar em **Enviar**; aparece "Enviado.". Na linha "Envio ao show room no Brasil (rastreio e comprovante)", digitar o rastreio no campo "Rastreio / AWB", escolher o comprovante e clicar em **Enviar**. Repetir em "Envio à agência de marketing na China (rastreio e comprovante)" (campo "Rastreio / transportadora").
- 🎙 Narração: "Toque em Amostra e abra a pendência. O cartão Amostras mostra, por produto, quantas peças vão ao show room no Brasil e quantas à agência de marketing na China. Primeiro, informe a data da retirada e clique em Enviar. Depois, registre os dois envios: o número de rastreio e o comprovante, um para o Brasil, outro para a China."
- 🔤 Na tela: `[PASSO 1/8] Abra a etapa Amostra`; `[BOTÃO] "Abrir"`; `[SETA]` "Peças para o Brasil e para a China"; `[PASSO 2/8] Registre a retirada e os envios`; `[BOTÃO] "Enviar"`; `[QUEM VÊ]` "O cliente final nunca vê as amostras do pedido."
- ✂️ Edição: `[ZOOM 150 %]` na tabela da divisão (2 s); a digitação do rastreio pode acelerar 2×; `[CORTE]` entre os dois envios.

**Cena 4 · 1:15–1:45 · Amostra: validar a devolução · `/app/orders/[id]#samples-flow`**
- 🎬 Imagem: (depois do ponto `antes-FOR-09-devolucao`) na faixa, a linha "Validar Devolução da amostra à trading: pedido #N"; **Abrir**. No cartão Amostras, as linhas já feitas por outros ("Amostras recebidas pela agência (data)", "Amostras recebidas no show room (conferidas)") e a linha "Amostra devolvida à trading para seguir com o pedido", com "Quem faz: Agência de marketing (China)" e "Quem valida: Fornecedor". O cursor passa pelo campo "Motivo (obrigatório para recusar)" sem digitar e clica em **Validar**; aparece "Validado.".
- 🎙 Narração: "A agência na China fotografa a amostra e a devolve a você, para seguir no container. Quando ela chegar, confira e clique em Validar. Se não chegou, escreva o motivo e clique em Recusar. Atenção: sem essa devolução validada, o portal não aceita o carregamento."
- 🔤 Na tela: `[PASSO 3/8] Valide a devolução da amostra`; `[BOTÃO] "Validar"`; `[BOTÃO] "Recusar"`; `[ATENÇÃO]` "Sem a devolução validada, o container não pode ser carregado."; `[QUEM VÊ]` "As fotos reais e a aprovação do marketing são da Wellmix e da agência: você não vê."
- ✂️ Edição: `[ZOOM 150 %]` nas colunas "Quem faz" e "Quem valida".

**Cena 5 · 1:45–2:30 · Transportadora (EXW) e container vazio · `/app/tasks?type=supplier.carrier` → `/app/orders/[id]#container-origin`**
- 🎬 Imagem: tocar na etapa **Transportadora**; **Abrir** na linha "Transportadora na origem (EXW): pedido #N". O cartão **Container na origem** abre. Em "Transportadora contratada na origem (EXW)", digitar o nome no campo "Nome da transportadora" e **Enviar**. Em "Previsão do container no depósito da fábrica (EXW)", a data e **Enviar**. Em "Custos do transporte na origem (POP): valor, moeda e comprovante", escolher a moeda, digitar o valor, escolher o comprovante e **Enviar**: a situação vira "Enviado, aguardando validação". `[CORTE]` (ponto `antes-FOR-09-container`, custos validados pela Wellmix): em "Container vazio no depósito da fábrica (data)", a data e **Enviar**; em "Fotos e vídeos do container vazio", escolher o vídeo e **Enviar**.
- 🎙 Narração: "Agora, Transportadora. Na compra EXW, são três passos antes do container: o nome da transportadora contratada, a data prevista do container na fábrica e os custos de origem, com moeda, valor e comprovante. A Wellmix valida os custos. Na compra FOB, esses passos nem aparecem. Depois, informe a data do container vazio na fábrica e envie a foto ou o vídeo dele."
- 🔤 Na tela: `[PASSO 4/8] EXW: transportadora e custos de origem`; `[SETA]` "Só na compra EXW"; `[QUEM VÊ]` "Custos de origem: só você e a Wellmix."; `[PASSO 5/8] Informe o container vazio`; `[DICA]` "Um arquivo por envio: foto, vídeo ou PDF, até 50 MB."
- ✂️ Edição: `[ZOOM 150 %]` na moeda e no valor; a espera da validação da Wellmix fica fora, num `[CORTE]`.

**Cena 6 · 2:30–3:30 · Carregamento, check list e packing list · `/app/orders/[id]#container-origin` → `/app/orders/[id]/shipping-docs#load`**
- 🎬 Imagem: tocar na etapa **Carregamento**; **Abrir** na linha "Carregamento do container: pedido #N". No cartão Container na origem, em "Carregamento: fotos, vídeos e check de carga", escolher o vídeo, digitar o texto no campo "Check de carga (caixas, avarias, observações)" e **Enviar**: "Enviado, aguardando validação" (quem valida: Wellmix). Na mesma aba, clicar em **Documentos do embarque**. A página "Documentos do embarque · pedido #N" abre. No quadro "1. Check list de carga", a tabela Item · Caixas do pedido · Caixas carregadas · Faltam · Subiram agora; digitar as caixas da jarra em "Subiram agora" e clicar em **Registrar as caixas**: "Caixas registradas." e "Faltam" diminui; repetir até "Carga completa: todas as caixas do pedido estão no container.". O quadro "2. Packing list (fornecedor)" abre com as caixas já preenchidas; conferir "Peças", "Peso líquido (kg)" e "Peso bruto (kg)" e clicar em **Enviar o packing list**: "Packing list enviado." e o selo "Conferido".
- 🎙 Narração: "Na hora de carregar, envie a foto ou o vídeo do carregamento e escreva o check de carga: caixas, avarias, observações. A Wellmix confere. Em seguida, abra os Documentos do embarque. No check list de carga, digite quantas caixas de cada item subiram no container e clique em Registrar as caixas. Repita até a coluna Faltam zerar. Com a carga completa, abre o packing list: as caixas já vêm do check list. Confira as peças e os pesos e clique em Enviar o packing list."
- 🔤 Na tela: `[PASSO 6/8] Carregamento, check list e packing list`; `[ERRO COMUM]` "O container só é carregado depois que a amostra da China volta à trading (cartão Amostras)." (3 s, sobre a linha do carregamento); `[BOTÃO] "Documentos do embarque"`; `[BOTÃO] "Registrar as caixas"`; `[SETA]` "Faltam = caixas que ainda não subiram"; `[BOTÃO] "Enviar o packing list"`; `[QUEM VÊ]` "Documentos do embarque: só a Wellmix, você e a companhia marítima do pedido."; `[DEPOIS]` "O sino avisa: Pedido #N: faça a invoice."
- ✂️ Edição: `[ZOOM 150 %]` na coluna "Faltam"; `[CORTE]` entre as rodadas do check list.

**Cena 7 · 3:30–3:55 · Lacre e container no porto · `/app/orders/[id]#container-origin`**
- 🎬 Imagem: (ponto `antes-FOR-09-lacre`, carregamento validado pela Wellmix) a linha "Carregamento: fotos, vídeos e check de carga" em "Validado". Em "Lacre: foto e número do container", digitar o número no campo "Nº do container", escolher a foto do lacre e **Enviar**. Em "Container lacrado no porto (data)", a data e **Enviar**. A contagem do cartão ("{done} de {total} concluídos") fecha.
- 🎙 Narração: "Com o carregamento validado pela Wellmix, registre o lacre: o número do container e a foto. Quando o container lacrado chegar ao porto, informe a data. O carregamento termina aqui."
- 🔤 Na tela: `[PASSO 7/8] Lacre e container no porto`; `[BOTÃO] "Enviar"`; `[SETA]` "N de N concluídos".
- ✂️ Edição: `[ZOOM 150 %]` no número do container.

**Cena 8 · 3:55–4:40 · Invoice · `/app/tasks?type=supplier.invoice` → `/app/orders/[id]/shipping-docs#invoice`**
- 🎬 Imagem: tocar na etapa **Invoice**; **Abrir** na linha "Invoice: pedido #N". O quadro "3. Invoice (trading)" vem com Caixas, Peças, Peso líquido (kg), Peso bruto (kg) do packing list e o "Preço por peça (moeda)". Preencher "Nº da invoice", escolher a invoice assinada em "Arquivo do documento" e clicar em **Enviar a invoice**. Primeira tomada com uma peça a menos na jarra, de propósito: o selo vira "Não bateu: refazer" e aparece "Diferenças encontradas" com a linha "…: peças esperado …, informado …". Corrigir o número e clicar de novo em **Enviar a invoice**: "Invoice enviada." e o selo "Conferido".
- 🎙 Narração: "Última etapa: a invoice. Ela já vem com as caixas, as peças e os pesos do packing list, e o preço por peça. Informe o número da invoice, anexe a invoice assinada e clique em Enviar a invoice. O sistema confere linha a linha com o packing list. Bateu: Conferido. Não bateu: aparece Não bateu, refazer, com cada diferença. Corrija e envie de novo."
- 🔤 Na tela: `[PASSO 8/8] Envie a invoice`; `[BOTÃO] "Enviar a invoice"`; `[ERRO COMUM]` "Não bateu: refazer" + "Diferenças encontradas"; `[SETA]` "Confere caixas, peças, peso líquido e peso bruto"; `[DEPOIS]` "Conferido: a companhia marítima é avisada para fazer o BL."
- ✂️ Edição: `[ZOOM 150 %]` no quadro "Diferenças encontradas" (2 s); `[CORTE]` na correção.

**Cena 9 · 4:40–5:00 · Depois, resumo e próximo vídeo**
- 🎬 Imagem: volta a `/app`: a nota abaixo da faixa ("Na Invoice o seu serviço termina. Depois dela (BL, embarque, desembaraço, transporte e entrega ao cliente) nada depende de você. Para acompanhar, abra Pedidos."). Fundo vermelho com o resumo; miniatura do FOR-10.
- 🎙 Narração: "Na invoice o seu serviço termina. O BL é da companhia marítima, e o desembaraço, da Wellmix e dos parceiros dela. Para acompanhar, abra Pedidos. Próximo vídeo: sua conta corrente e os pagamentos."
- 🔤 Na tela: `[DEPOIS]` "Companhia marítima: BL conferido com a invoice. Embarque confirmado com o container no porto e o BL conferido. Desembaraço, transporte e entrega: sem ação sua."; `[QUEM VÊ]` "Numerário, DI, CE Mercante e o resto do desembaraço você nunca vê."; `[RESUMO]` "1 Amostras: retire, envie e valide a devolução · 2 Transportadora: EXW e container vazio · 3 Carregamento: fotos, check list, packing list, lacre e porto · 4 Invoice: igual ao packing list"; "Próximo: FOR-10 · Conta corrente e pagamentos".
- ✂️ Edição: fade para a vinheta de encerramento (3 s).

### Erros comuns

- **Erro:** registrar o carregamento antes da amostra voltar. "O container só é carregado depois que a amostra da China volta à trading (cartão Amostras)." → **Correção:** espere a agência registrar a devolução e clique em **Validar** na linha "Amostra devolvida à trading para seguir com o pedido". Só vale no pedido com pedido de amostras.
- **Erro:** caixas a mais no check list. "Mais caixas do que faltam para o item: confira o número." → **Correção:** digite no máximo o número da coluna **Faltam**. Sem nenhum número: "Informe as caixas de ao menos um item."
- **Erro:** packing list sem peças ou pesos. "Informe peças, peso líquido e peso bruto de todos os itens." → **Correção:** preencha as três colunas em todas as linhas.
- **Erro:** invoice diferente do packing list. Selo "Não bateu: refazer", quadro "Diferenças encontradas" ("{item}: {field} esperado {expected}, informado {found}") e o aviso "Pedido #{n}: a invoice não bate com o packing list" ("{count} diferença(s) entre a invoice e o packing list. Refaça a invoice.") → **Correção:** corrija a linha e clique de novo em **Enviar a invoice**.
- **Erro:** invoice sem número ou sem arquivo. "Informe o número do documento." / "Envie o arquivo do documento." → **Correção:** preencha "Nº da invoice" e escolha o arquivo em "Arquivo do documento".
- **Erro:** passo fora de ordem. "Conclua antes o passo anterior." → **Correção:** veja na coluna **Espera** o que falta antes.
- **Erro:** recusar a devolução sem motivo. "Escreva o motivo para recusar." → **Correção:** escreva em "Motivo (obrigatório para recusar)".
- **Aviso:** custos de origem ou carregamento recusados pela Wellmix. A linha fica "Recusado", com o motivo, e chega o aviso "Pedido #{n}: {step} recusado" ("Motivo: {reason}. Corrija e envie de novo.") → **Correção:** corrija e clique em **Enviar de novo**.
- **Erro:** arquivo errado. "Formato de arquivo não aceito: envie PDF, imagem ou planilha." / "O arquivo passa do tamanho máximo (50 MB)." → **Correção:** envie foto ou PDF (vídeo só no container vazio e no carregamento), até 50 MB.

### Passo a passo em texto

1. Em Pendências, toque na etapa **Amostra** e abra "Retirada das amostras: pedido #N". O pedido abre na aba **Operação**, cartão **Amostras**, com as peças de cada produto para o Brasil e para a China.
2. Em "Retirada das amostras (data)", escolha a data e clique em **Enviar**.
3. Em "Envio ao show room no Brasil (rastreio e comprovante)", escreva o rastreio, escolha o comprovante e clique em **Enviar**. Faça o mesmo em "Envio à agência de marketing na China (rastreio e comprovante)".
4. Quando a amostra da China voltar, na linha "Amostra devolvida à trading para seguir com o pedido", clique em **Validar** (ou escreva o motivo e clique em **Recusar**).
5. Etapa **Transportadora**, só na compra EXW: envie "Transportadora contratada na origem (EXW)" (o nome), "Previsão do container no depósito da fábrica (EXW)" (a data) e "Custos do transporte na origem (POP): valor, moeda e comprovante". A Wellmix valida os custos. Na compra FOB estes três passos não aparecem.
6. Informe "Container vazio no depósito da fábrica (data)" e envie "Fotos e vídeos do container vazio".
7. Etapa **Carregamento**: envie "Carregamento: fotos, vídeos e check de carga" (o arquivo e o texto do check). A Wellmix valida.
8. Clique em **Documentos do embarque**. Em "1. Check list de carga", preencha **Subiram agora** e clique em **Registrar as caixas**, até **Faltam** zerar.
9. Em "2. Packing list (fornecedor)", confira peças e pesos e clique em **Enviar o packing list**.
10. Com o carregamento validado, envie "Lacre: foto e número do container" e, no porto, "Container lacrado no porto (data)".
11. Etapa **Invoice**: em "3. Invoice (trading)", confira as linhas, preencha **Nº da invoice**, escolha a invoice assinada em **Arquivo do documento** e clique em **Enviar a invoice**.
12. "Não bateu: refazer": leia **Diferenças encontradas**, corrija e envie de novo. "Conferido": o seu serviço terminou; acompanhe o resto em **Pedidos**.

### Legendas na tela em EN e ZH

| Marca                       | EN                                              | ZH                                |
| --------------------------- | ----------------------------------------------- | --------------------------------- |
| Etapas da faixa             | Sample · Carrier · Loading · Invoice            | 样品 · 拖车公司 · 装柜 · 发票       |
| Ajuda "Amostra"             | Pick up the order samples, send them to the showroom in Brazil and to the marketing agency in China, and confirm when the sample from China comes back. | 提取订单样品，寄往巴西展厅和中国的营销代理，并在中国的样品退回时确认。 |
| Ajuda "Transportadora"      | On EXW purchases, hire the carrier and record the origin costs; then report the empty container at the factory, with photos and videos. | EXW 采购：委托拖车公司并登记起运地费用；然后报告空柜到达工厂，并上传照片和视频。 |
| Ajuda "Carregamento"        | Record the loading with photos and videos, tick the load checklist, send the packing list and the seal with the container number, and report the container at the port. | 用照片和视频记录装柜，勾选装柜清单，提交装箱单以及铅封和集装箱号，并报告集装箱到港。 |
| Ajuda "Invoice"             | Make the invoice with the same cartons, pieces and weights as the packing list (or check the one Wellmix sent) and send the signed invoice. Your service ends here. | 按装箱单的箱数、件数和重量制作发票（或核对 Wellmix 发送的发票），并上传已签署的发票。您的服务到此结束。 |
| Nota abaixo da faixa        | Your service ends at the Invoice. After it (BL, shipment, customs, transport and delivery to the customer) nothing depends on you. To follow up, open Orders. | 您的服务到发票为止。发票之后（提单、装运、清关、运输、交付客户）不再需要您处理。如需跟进，请打开“订单”。 |
| Botão da linha              | Open                                            | 打开                              |
| Aba do pedido               | Operations                                      | 运营                              |
| Cartão                      | Samples                                         | 样品                              |
| Texto do cartão Amostras    | With the SKU approved, the trading company picks up the samples, sends 4 × 3 × Nm of each product to the showroom in Brazil and 1 × 3 × Nm to the marketing agency in China. The agency shoots the real photos and videos and returns the sample to the trading company, which ships it with the order. | SKU 通过后，贸易商取样，每个产品寄 4 × 3 × Nm 到巴西展厅，1 × 3 × Nm 到中国营销代理。代理拍摄实物照片和视频后，把样品退回贸易商，随订单一起出运。 |
| Colunas da divisão          | Product · Showroom (Brazil) · Agency (China) · Total | 产品 · 展厅（巴西） · 代理（中国） · 合计 |
| Passos das amostras         | Samples picked up (date) · Sent to the showroom in Brazil (tracking and proof) · Sent to the marketing agency in China (tracking and proof) · Samples received by the agency (date) · Samples received at the showroom (checked) · Sample returned to the trading company to ship with the order | 取样（日期） · 寄往巴西展厅（单号和凭证） · 寄往中国营销代理（单号和凭证） · 代理已收到样品（日期） · 展厅已收到样品（已核对） · 样品已退回贸易商，随订单出运 |
| Campos do rastreio          | Tracking / AWB · Tracking / courier             | 单号 / AWB · 单号 / 快递公司        |
| Quadro do Brasil            | Showroom receipt (Brazil)                       | 展厅收货（巴西）                  |
| Colunas da tabela do cartão | Step · Status · Rejection reason · Who does it · Who validates · Waiting for · Informed · Amount · File · Sent by · Sent on · Validated by · Action | 步骤 · 状态 · 退回原因 · 负责方 · 验证方 · 等待 · 已填写 · 金额 · 文件 · 提交人 · 提交时间 · 验证人 · 操作 |
| Quem faz / valida           | Marketing agency (China) · Supplier · Wellmix   | 营销代理（中国） · 供应商 · Wellmix |
| Botões dos passos           | Send · Send again · Validate · Reject           | 提交 · 重新提交 · 审核通过 · 退回   |
| Campo do motivo             | Reason (required to reject)                     | 原因（退回时必填）                |
| Situações dos passos        | Pending · Sent, awaiting validation · Validated · Rejected · Done | 待处理 · 已提交，待审核 · 已审核 · 已退回 · 已完成 |
| Avisos do cartão            | Sent. · Validated. · Rejected: {reason}         | 已提交。 · 已审核。 · 退回：{reason} |
| Cartão                      | Container at origin                             | 起运地集装箱                      |
| Passos EXW                  | Carrier hired at origin (EXW) · Expected container at the factory depot (EXW) · Origin transport costs (POP): amount, currency and proof | 起运地已委托拖车公司（EXW） · 集装箱预计到达工厂堆场（EXW） · 起运地运输费用（POP）：金额、币种和凭证 |
| Campos EXW                  | Carrier name · Currency · Amount (R$)           | 拖车公司名称 · 币种 · 金额（雷亚尔） |
| Passos do container         | Empty container at the factory yard (date) · Photos and videos of the empty container · Loading: photos, videos and load check · Seal: photo and container number · Sealed container at the port (date) | 空柜到达工厂堆场（日期） · 空柜照片和视频 · 装柜：照片、视频和装货检查 · 铅封：照片和柜号 · 已封柜到港（日期） |
| Campos do container         | Load check (cartons, damage, notes) · Container no. | 装货检查（箱数、破损、备注） · 柜号 |
| Progresso do cartão         | {done} of {total} done                          | 已完成 {done}/{total}             |
| Botão no pedido             | Shipping documents                              | 出运单据                          |
| Título da página            | Shipping documents · order #{n}                 | 出运单据 · 订单 #{n}              |
| Quadros                     | 1. Load checklist · 2. Packing list (supplier) · 3. Invoice (trading) · 4. BL (shipping line) | 1. 装柜清单 · 2. 装箱单（供应商） · 3. 发票（贸易商） · 4. 提单（船公司） |
| Colunas do check list       | Item · Ordered cartons · Loaded cartons · Left · Loaded now | 项目 · 订单箱数 · 已装箱数 · 剩余 · 本次装柜 |
| Botão do check list         | Record the cartons                              | 登记箱数                          |
| Carga completa              | Load complete: all the order's cartons are in the container. | 装柜完成：订单所有箱子都已装柜。   |
| Colunas dos documentos      | Cartons · Pieces · Net weight (kg) · Gross weight (kg) · Price per piece | 箱数 · 件数 · 净重（kg） · 毛重（kg） · 单价 |
| Campos da invoice           | Invoice no. · Document file · File (optional)   | 发票号 · 单据文件 · 文件（可选）    |
| Botões dos documentos       | Send the packing list · Send the invoice        | 提交装箱单 · 提交发票              |
| Situações dos documentos    | Waiting · In progress · Checked · Did not match: redo | 等待中 · 进行中 · 已核对 · 不一致：请重做 |
| Sucesso                     | Cartons recorded. · Packing list sent. · Invoice sent. | 箱数已登记。 · 装箱单已提交。 · 发票已提交。 |
| Diferenças                  | Differences found · {item}: {field} expected {expected}, entered {found} | 发现的差异 · {item}：{field} 应为 {expected}，填写为 {found} |
| Erro (amostra)              | The container is only loaded after the China sample is back with the trading company (Samples card). | 中国样品退回贸易商后才能装柜（样品卡片）。 |
| Erro (check list)           | More cartons than are left for the item: check the number. | 箱数超过该项目剩余数量：请核对。   |
| Erro (packing list)         | Enter pieces, net and gross weight of every item. | 请填写所有项目的件数、净重和毛重。 |
| Aviso (invoice)             | Order #{n}: the invoice does not match the packing list | 订单 #{n}：发票与装箱单不一致      |
| Aviso (fazer a invoice)     | Order #{n}: make the invoice                    | 订单 #{n}：请制作发票              |
| Menu (DICA)                 | Production → Sample · Logistics · Loading · Cargo documents · Shipment | 生产 → 样品 · 物流 · 装柜 · 货运单据 · 装船 |
| PASSO 1/8 a 4/8             | Open the Sample step · Record the pickup and the shipments · Validate the sample's return · EXW: carrier and origin costs | 打开"样品"环节 · 登记取样和寄送 · 确认样品退回 · EXW：拖车公司和起运地费用 |
| PASSO 5/8 a 8/8             | Report the empty container · Loading, checklist and packing list · Seal and container at the port · Send the invoice | 报告空柜 · 装柜、装柜清单和装箱单 · 铅封和集装箱到港 · 提交发票 |
| QUEM VÊ                     | Origin costs: only you and Wellmix. · Shipping documents: only Wellmix, you and the order's shipping line. · You never see the customs funds (numerário), the import declaration (DI), CE Mercante or the rest of customs. | 起运地费用：仅您和 Wellmix 可见。 · 出运单据：仅 Wellmix、您和该订单的船公司可见。 · 清关备用金、进口报关单（DI）、CE Mercante 等清关资料，您都看不到。 |
| RESUMO                      | Samples: pick up, send, validate the return · Carrier: EXW and empty container · Loading: photos, checklist, packing list, seal and port · Invoice: same as the packing list | 样品：取样、寄送、确认退回 · 拖车公司：EXW 和空柜 · 装柜：照片、装柜清单、装箱单、铅封和到港 · 发票：与装箱单一致 |

### Narração completa em EN

| Cena (tempo)   | Texto |
| -------------- | ----- |
| 1 (0:00–0:10)  | The product passed inspection. Now four steps are left before your service ends: sample, carrier, loading and invoice. |
| 2 (0:10–0:30)  | We are at step seven, shipment. The samples run in parallel, right after inspection. The container only starts after the ship reservation, made by the freight forwarder. Everything that is yours becomes a task in the right step. |
| 3 (0:30–1:15)  | Tap Sample and open the task. The Samples card shows, per product, how many pieces go to the showroom in Brazil and how many to the marketing agency in China. First, enter the pickup date and click Send. Then record both shipments: the tracking number and the proof, one for Brazil, one for China. |
| 4 (1:15–1:45)  | The agency in China photographs the sample and returns it to you, to travel in the container. When it arrives, check it and click Validate. If it hasn't arrived, write the reason and click Reject. Note: without this validated return, the portal does not accept the loading. |
| 5 (1:45–2:30)  | Now, Carrier. On EXW purchases there are three steps before the container: the name of the carrier you hired, the expected date of the container at the factory, and the origin costs, with currency, amount and proof. Wellmix validates the costs. On FOB purchases these steps don't appear. Then enter the date of the empty container at the factory and send its photo or video. |
| 6 (2:30–3:30)  | When loading, send the photo or video of the loading and write the load check: cartons, damage, notes. Wellmix checks it. Next, open the Shipping documents. In the load checklist, type how many cartons of each item went into the container and click Record the cartons. Repeat until the Left column reaches zero. With the load complete, the packing list opens: the cartons already come from the checklist. Check the pieces and weights and click Send the packing list. |
| 7 (3:30–3:55)  | With the loading validated by Wellmix, record the seal: the container number and the photo. When the sealed container reaches the port, enter the date. Loading ends here. |
| 8 (3:55–4:40)  | Last step: the invoice. It already comes with the cartons, pieces and weights from the packing list, and the price per piece. Enter the invoice number, attach the signed invoice and click Send the invoice. The system checks it line by line against the packing list. Match: Checked. No match: you see Did not match: redo, with each difference. Fix it and send again. |
| 9 (4:40–5:00)  | Your service ends at the invoice. The BL belongs to the shipping line, and customs to Wellmix and its partners. To follow up, open Orders. Next video: your account statement and payments. |

### Narração completa em ZH

| Cena (tempo)   | Texto |
| -------------- | ----- |
| 1 (0:00–0:10)  | 产品已通过验货。您的服务结束前，还有四个环节：样品、拖车公司、装柜和发票。 |
| 2 (0:10–0:30)  | 现在是第七个阶段：装运。样品在验货后同步进行。集装箱要等货代完成订舱后才开始。凡是需要您做的，都会出现在相应的环节里。 |
| 3 (0:30–1:15)  | 点击"样品"，打开待办。"样品"卡片按产品列出寄往巴西展厅和中国营销代理的件数。先填写取样日期，点击"提交"。然后登记两次寄送：单号和凭证，一份寄巴西，一份寄中国。 |
| 4 (1:15–1:45)  | 中国的营销代理拍完样品后，会把样品退回给您，随柜出运。收到后请核对，点击"审核通过"。没收到，就写明原因，点击"退回"。注意：样品退回经您确认前，系统不接受装柜。 |
| 5 (1:45–2:30)  | 接下来是"拖车公司"。EXW 采购在集装箱到厂前有三步：填写委托的拖车公司名称、集装箱预计到厂日期，以及起运地费用的币种、金额和凭证。费用由 Wellmix 审核。FOB 采购不会出现这三步。然后填写空柜到厂日期，并上传空柜的照片或视频。 |
| 6 (2:30–3:30)  | 装柜时，上传装柜的照片或视频，并填写装货检查：箱数、破损、备注。Wellmix 会核对。接着打开"出运单据"。在装柜清单里，填写每个项目装进集装箱的箱数，点击"登记箱数"。重复操作，直到"剩余"为零。装柜完成后，装箱单开放：箱数直接来自装柜清单。核对件数和重量，点击"提交装箱单"。 |
| 7 (3:30–3:55)  | 装柜经 Wellmix 审核通过后，登记铅封：柜号和照片。已封柜到港后，填写日期。装柜环节到此完成。 |
| 8 (3:55–4:40)  | 最后一个环节：发票。发票已带入装箱单的箱数、件数和重量，以及单价。填写发票号，附上已签署的发票，点击"提交发票"。系统会与装箱单逐行核对。一致，显示"已核对"；不一致，显示"不一致：请重做"，并列出每处差异。修改后重新提交。 |
| 9 (4:40–5:00)  | 您的服务到发票为止。提单由船公司负责，清关由 Wellmix 和合作方负责。如需跟进，请打开"订单"。下一个视频：往来账和付款。 |

### Notas de gravação

- **Onde se trabalha.** O "Abrir" de cada pendência leva ao lugar certo: as amostras e o container ficam no pedido (`/app/orders/[id]`), aba **Operação**, nos cartões **Amostras** e **Container na origem**; check list, packing list e invoice ficam na página **Documentos do embarque** (`/app/orders/[id]/shipping-docs`), que também abre pelo botão de mesmo nome na aba Operação.
- **A tabela dos cartões é larga** (uma informação por coluna, até a coluna **Ação**). Grave com o zoom do navegador em 125 % e role a tabela até a coluna Ação antes de cada envio. Se ficar ruim, grave as cenas 3 a 7 pela tela do passo (menu **Produção** → **Amostra**, **Logística**, **Carregamento** e **Embarque**, aba "Todos no passo", **Ver**): as mesmas ações em blocos, cada uma com "Quem faz: … · quem valida: …", e o que já foi feito em "Já feito". Os nomes do menu não são os da faixa: Transportadora = Logística, Invoice = Documentos de carga, e o container no porto fica em Embarque.
- **Outras pessoas agem entre as cenas.** Grave por pontos de salvamento (guia, seção 7.2) e troque de perfil do Chrome fora da câmera:
  - `antes-FOR-09`: amostras e Booking prontos (cenas 1 a 3 e começo da 5);
  - `antes-FOR-09-devolucao`: a Wellmix registrou o recebimento no show room; a agência (ou a Wellmix, sem agência designada) registrou "Amostras recebidas pela agência (data)", enviou as fotos e vídeos reais, o marketing aprovou e a agência registrou a devolução (cena 4);
  - `antes-FOR-09-container`: custos de origem validados pela Wellmix (fim da cena 5);
  - `antes-FOR-09-lacre`: carregamento validado pela Wellmix (cena 7).
- **EXW.** Os três passos da cena 5 só aparecem com o "Incoterm do pedido" em EXW (cartão da Wellmix na aba Operação, que o fornecedor não vê). Na compra FOB, a cena 5 começa direto no container vazio.
- **Caixa master no cadastro.** Sem ela, o check list mostra "(sem caixa master no cadastro)" e aceita qualquer número de caixas; para a coluna "Faltam" zerar bonito, cadastre a caixa master e os pesos por peça da jarra antes.
- **Invoice que não bate.** Na primeira tomada da cena 8, digite de propósito uma peça a menos na jarra; depois corrija. O aviso de diferença também chega ao sino. Atenção ao gravar: mesmo quando não bate, o aviso verde do alto diz "Invoice enviada."; o que vale é o selo do quadro ("Não bateu: refazer" ou "Conferido"). Aponte o selo com a `[SETA]`.
- **Arquivos.** Prepare: foto ou vídeo do container vazio e do carregamento (MP4, MOV ou WebM, até 50 MB), foto do lacre, comprovantes de envio em PDF e uma invoice em PDF assinada e carimbada. Números de rastreio, nome da transportadora e número do container fictícios, sem marca real (guia, seção 7.3).
- **O que não mostrar.** O fornecedor vê, na mesma aba, o cartão **Embarque e desembaraço** só com "Booking" (a reserva no navio) e "BL (original)", só leitura; não é preciso abri-lo. O rastreio diário do container é interno da Wellmix e não aparece para ele.
- **Pedido antigo (fora do pedido de compra).** Nele não há amostras, container na origem nem Documentos do embarque: a etapa Invoice mostra "Invoice e packing list" (o comex envia, o fornecedor valida) e "Invoice e packing assinados" (o fornecedor envia, o comex valida), no cartão Embarque e desembaraço. Este episódio não ensina esse caminho.
- Não cite datas nem valores na narração; mostre só. Moeda sempre antes do valor na tela.

### Pontos a confirmar

- ⚠ As pendências dos passos das amostras e do container saem **em português** mesmo em zh e en ("Retirada das amostras: pedido #N", "Validar Devolução da amostra à trading: pedido #N", "Transportadora na origem (EXW): pedido #N", "Carregamento do container: pedido #N", "Lacre e número do container: pedido #N" etc.; `IMPORT_STEP_LABEL` em `src/lib/services/tasks.ts`, sem `text`). As do check list, do packing list e da invoice são traduzidas. Conferir na gravação em zh; se aparecer em português, gravar como está e avisar o dono.
- ⚠ No menu **Produção → Amostra**, o "Resolver" da pendência abre o **Pedido de amostras** (`/app/orders/[id]/samples`, `caseHref` em `src/lib/flow.ts`), que não tem os passos da retirada e dos envios. O vídeo usa o "Abrir" das Pendências. Confirmar com o dono se é o esperado.
- ⚠ No custo de origem, o campo do valor diz "Valor (R$)" (`importFlow.amount`) mesmo com a moeda USD ou RMB escolhida ao lado.
- ⚠ A ajuda da Invoice diz "(ou confira a enviada pela Wellmix)". No pedido de compra o fornecedor não valida uma invoice da Wellmix: a Wellmix pode preencher no lugar dele (`canDo` em `src/lib/services/shipping-docs.ts`) e o sistema confere do mesmo jeito. A conferência pelo fornecedor só existe no pedido antigo ("Invoice e packing list"). O episódio não mostra esse caso.
- ⚠ A conferência da invoice compara caixas, peças, peso líquido e peso bruto (`compareLines`); o **preço por peça não é conferido**. A narração não promete conferência de preço.
- ⚠ A invoice que não bate volta com o aviso verde "Invoice enviada." (`shippingDocs.done.invoice`) ao lado do selo vermelho "Não bateu: refazer". Pode confundir o fornecedor; avisar o dono.
- ⚠ Cada passo do cartão aceita **um arquivo por envio** (foto, vídeo ou PDF; também ZIP), até 50 MB; o vídeo só em "Fotos e vídeos do container vazio" e em "Carregamento…". Para várias fotos, confirmar com o dono a orientação (um ZIP, um PDF ou um vídeo).
- ⚠ Ordem real do carregamento: o check list de carga abre logo depois das fotos do container vazio, antes de o carregamento ser validado; o passo "Carregamento: fotos, vídeos e check de carga" é que espera a amostra voltar. O vídeo segue a ordem da ajuda da etapa; conferir na gravação.
- ⚠ O mapa da jornada acende só a etapa 7; as amostras aparecem como "em paralelo" numa seta, não como etapa.
- ⚠ Rótulos e regras vêm do código e dos dicionários. O cartão Amostras (com as colunas "Quem faz" e "Quem valida"), o Container na origem e os Documentos do embarque em zh foram conferidos em capturas do teste do caminho principal (17/12/2026); o resto, conferir na primeira gravação.
- ⚠ Duração: 5:00, no limite, com as esperas de outros papéis fora da câmera. Se passar de 6:00 na edição, dividir em **FOR-09a · Amostras e container vazio** (cenas 1 a 5, cerca de 2:45) e **FOR-09b · Carregamento e invoice** (cenas 6 a 9 com um gancho novo, cerca de 2:45).

---

## FOR-10 · Conta corrente e pagamentos

> **Promessa:** ao final do vídeo você sabe ler a previsão de pagamentos da Wellmix, entender cada situação e confirmar o recebimento quando o dinheiro chegar.

| Ficha                 |                                                                                                                       |
| --------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Série e papel         | Fornecedor                                                                                                            |
| Conta de gravação     | `supplier.a@china.com`, tela em **zh** (en: `supplier.b@china.com`)                                                    |
| Duração-alvo          | 3:30                                                                                                                  |
| Ponto da jornada      | Pagamento ao fornecedor: **fora** do fluxo do pedido, paralelo às etapas 4 a 9 (guia, seção 6.1)                        |
| Telas e rotas         | `/app/account`, `/app/notifications`                                                                                  |
| Dados antes de gravar | O Shenzhen Supplier A com condição "30 % no pedido + 70 % 90 dias após a entrega" e a parcela 1 já **paga** pela Wellmix. Ponto `antes-FOR-10` |
| Depois deste vídeo    | Confirmado, o pagamento fica "Recebido pelo fornecedor" e a parcela sai da previsão                                    |
| Antes · Próximo       | FOR-09 · FOR-01 (revisão)                                                                                             |
| Idiomas               | pt (base), en, zh                                                                                                     |

### Roteiro

**Cena 1 · 0:00–0:10 · Gancho · `/app/account`**
- 🎬 Imagem: o aviso "Pedido #1: pagamento enviado, confirme o recebimento" e a **Conta corrente** com os três totais.
- 🎙 Narração: "A Wellmix pagou. Veja quanto, quando vêm as próximas parcelas e confirme que o dinheiro chegou."
- 🔤 Na tela: `[TÍTULO]` "FOR-10 · Conta corrente e pagamentos"; selo `[MAPA]` "paralelo".
- ✂️ Edição: vinheta antes.

**Cena 2 · 0:10–0:35 · Onde fica e o que não segura · menu → `/app/account`**
- 🎬 Imagem: menu **Pedidos → Conta corrente**. Cabeçalho com o nome do fornecedor.
- 🎙 Narração: "No menu Pedidos, abra Conta corrente. O pagamento não segura o andamento do pedido: a produção segue enquanto a Wellmix paga pela condição combinada."
- 🔤 Na tela: `[PASSO 1/5] Abra Conta corrente`; `[QUEM VÊ]` "Só os seus pedidos e pagamentos".
- ✂️ Edição: mapa pequeno com selo "paralelo".

**Cena 3 · 0:35–1:10 · Os totais · `/app/account`**
- 🎬 Imagem: os três números **Total** (valor FOB dos pedidos), **Recebido** e **Saldo**.
- 🎙 Narração: "No alto, o total dos seus pedidos, o quanto você já recebeu e o saldo. Pedido cancelado não entra na conta."
- 🔤 Na tela: `[PASSO 2/5] Leia os totais`; `[SETA]` em cada número.
- ✂️ Edição: `[ZOOM 150 %]` nos três números.

**Cena 4 · 1:10–2:10 · Previsão de pagamentos · `/app/account`**
- 🎬 Imagem: o cartão **Previsão de pagamentos**: "Condição combinada: 30 % no pedido + 70 % 90 dias após a entrega" e, abaixo, a observação da Wellmix para você. A tabela: **Pedido**, **Parcela** (1/2, 30 %), **Vencimento**, **Valor**, **Situação** ("Vence em breve", "Aguardando o marco", "Programada", "Vencida", "Solicitado ao banco/financeiro", "Pago · falta o fornecedor confirmar").
- 🎙 Narração: "A Previsão de pagamentos mostra a condição combinada e cada parcela: vencimento, valor e situação. Aguardando o marco quer dizer que ainda falta o evento, como a entrega. A observação da Wellmix aparece logo abaixo da condição."
- 🔤 Na tela: `[PASSO 3/5] Leia a previsão`; `[SETA]` "Condição combinada"; `[SETA]` "Observação da Wellmix"; `[ATENÇÃO]` "Pedidos antigos seguem a condição combinada em cada um."
- ✂️ Edição: `[ZOOM 150 %]` na coluna Situação.

**Cena 5 · 2:10–3:05 · Confirmar o recebimento · `/app/account`**
- 🎬 Imagem: mais abaixo, a tabela dos pedidos e pagamentos: a linha do pedido (Data, Valor, Câmbio, Situação) e, indentada, a linha do pagamento com "− US$ …", **Comprovante**, **Trilha** ("visualizado", "confirmado") e o botão **Confirmar recebimento**. Quando o dinheiro entrar na conta, clicar nele: a situação vira "Recebido" e o histórico registra "Recebimento confirmado".
- 🎙 Narração: "Quando o dinheiro entrar no seu banco, clique em Confirmar recebimento, na linha do pagamento. A trilha guarda quando você viu e quando confirmou. Só confirme depois de receber."
- 🔤 Na tela: `[PASSO 4/5] Confirme quando o dinheiro chegar`; `[BOTÃO] "Confirmar recebimento"`; `[ATENÇÃO]` "Confirmar é um ato seu; ver a lista não confirma."
- ✂️ Edição: `[ZOOM 150 %]` na coluna Trilha; `[CORTE]` na confirmação.

**Cena 6 · 3:05–3:30 · Depois e resumo**
- 🎬 Imagem: "Resumo por pedido" (Contratado, Pago, A confirmar, Saldo) e "Histórico". Fundo vermelho com o resumo.
- 🎙 Narração: "Confirmado, o pagamento fica como Recebido. O resumo por pedido mostra contratado, pago, a confirmar e o saldo. Pronto: você conhece o caminho inteiro do fornecedor."
- 🔤 Na tela: `[DEPOIS]` "A Wellmix vê 'Recebido pelo fornecedor'; a parcela sai da previsão."; `[RESUMO]` "1 Conta corrente · 2 Totais · 3 Previsão por parcela · 4 Confirmar recebimento"; chamada "Rever: FOR-01 · Seu painel".
- ✂️ Edição: fade para a vinheta de encerramento.

### Erros comuns

- **Aviso:** nenhuma condição. "A condição de pagamento ainda não foi configurada pela Wellmix." → **Correção:** fale com a Wellmix pelas Mensagens.
- **Aviso:** sem parcelas abertas. "Nenhuma parcela em aberto."
- **Erro:** esperar a confirmação sem clicar. Pago, mas "falta o fornecedor confirmar": a parcela fica pendente até você clicar em Confirmar recebimento.
- **Erro:** confirmar antes de receber. Não há desfazer; só a Wellmix ajusta.

### Passo a passo em texto

1. No menu **Pedidos**, abra **Conta corrente**.
2. Leia **Total**, **Recebido** e **Saldo**.
3. Em **Previsão de pagamentos**, veja a **Condição combinada** (e a observação da Wellmix) e, por parcela, **Vencimento**, **Valor** e **Situação**.
4. Quando o dinheiro entrar, clique em **Confirmar recebimento** na linha do pagamento. A pendência "Confirmar recebimento" e o aviso "pagamento enviado" saem.
5. Use **Resumo por pedido** e **Histórico** para conferir o que foi pago e confirmado.

### Legendas na tela em EN e ZH

| Marca                 | EN                                               | ZH                                  |
| --------------------- | ------------------------------------------------ | ----------------------------------- |
| Menu / título         | Account statement                                | 往来账                              |
| Totais                | Total · Received · Balance                       | 合计 · 已收 · 余额                  |
| Cartão                | Payment forecast                                 | 付款预计                            |
| Condição              | Agreed terms: {terms}                            | 约定条件：{terms}                   |
| Colunas               | Order · Installment · Due · Amount · Status      | 订单 · 分期 · 到期日 · 金额 · 状态  |
| Situações             | Due soon · Waiting for milestone · Scheduled · Overdue · Requested from bank/finance · Paid · awaiting supplier confirmation · Received by supplier | 即将到期 · 等待节点 · 已排期 · 已逾期 · 已向银行/财务申请 · 已付款 · 待供应商确认 · 供应商已收款 |
| Colunas (pagamentos)  | Order · Date · Amount · Exchange rate · Status · Proof · Trail | 订单 · 日期 · 金额 · 汇率 · 状态 · 凭证 · 跟踪记录 |
| Trilha                | viewed on · confirmed                            | 查看时间 · 已确认                   |
| Botão                 | Confirm receipt                                  | 确认收款                            |
| Resumo                | Summary per order · Contracted · Paid · To confirm · Balance | 按订单汇总 · 合同金额 · 已付 · 待确认 · 余额 |
| Histórico             | History · Receipt confirmed                      | 历史记录 · 已确认收款               |
| Aviso (sino)          | Order #{n}: payment sent, please confirm receipt | 订单 #{n}：款项已汇出，请确认收款   |
| Vazio                 | No open installments.                            | 没有未结分期。                      |
| Sem condição          | Wellmix has not set the payment terms yet.       | Wellmix 尚未设置付款条件。          |
| PASSO 1/5 a 4/5       | Open Account statement · Read the totals · Read the forecast · Confirm when the money arrives | 打开往来账 · 看合计 · 看付款预计 · 款项到账后确认 |

### Narração completa em EN

| Cena (tempo)   | Texto |
| -------------- | ----- |
| 1 (0:00–0:10)  | Wellmix has paid. See how much, when the next installments come, and confirm the money arrived. |
| 2 (0:10–0:35)  | Under the Orders menu, open Account statement. Payment does not hold up the order: production goes on while Wellmix pays under the agreed terms. |
| 3 (0:35–1:10)  | At the top, the total of your orders, how much you already received, and the balance. A cancelled order does not count. |
| 4 (1:10–2:10)  | The Payment forecast shows the agreed terms and each installment: due date, amount and status. Waiting for milestone means the event is still missing, like delivery. Wellmix's note appears right below the terms. |
| 5 (2:10–3:05)  | When the money arrives in your bank, click Confirm receipt, on the payment line. The trail keeps when you saw it and when you confirmed. Only confirm after you receive it. |
| 6 (3:05–3:30)  | Once confirmed, the payment is Received. The summary per order shows contracted, paid, to confirm and the balance. Done: you now know the supplier's whole path. |

### Narração completa em ZH

| Cena (tempo)   | Texto |
| -------------- | ----- |
| 1 (0:00–0:10)  | Wellmix 已经付款。看看付了多少、下一期什么时候付，并确认款项到账。 |
| 2 (0:10–0:35)  | 在"订单"菜单里打开"往来账"。付款不影响订单进度：Wellmix 按约定条件付款，生产照常进行。 |
| 3 (0:35–1:10)  | 顶部是您的订单合计、已收金额和余额。已取消的订单不计入。 |
| 4 (1:10–2:10)  | "付款预计"显示约定条件和每一期：到期日、金额和状态。"等待节点"表示还缺某个节点，比如交付。Wellmix 的备注就在条件下面。 |
| 5 (2:10–3:05)  | 款项到您的银行账户后，在这笔付款的那一行点击"确认收款"。跟踪记录会保存您查看和确认的时间。收到后再确认。 |
| 6 (3:05–3:30)  | 确认后，付款变为"已收到"。按订单汇总显示合同金额、已付、待确认和余额。完成了：您已经了解供应商的全部流程。 |

### Notas de gravação

- Para a cena 5, a Wellmix tem de registrar o pagamento da parcela 1 (no pedido: "Copiar dados para o banco" ou "Marcar como pago"); só então a linha do pagamento e o botão aparecem.
- A **Previsão de pagamentos** só lista parcelas ainda não recebidas; recebida sai da lista.
- A lista de pagamentos fica **abaixo** da previsão e traz o botão; o texto da previsão diz "na lista acima" (veja Pontos a confirmar).
- Abrir a Conta corrente registra "visualizado" de cada pagamento; só o botão confirma.
- O fornecedor vê o câmbio da linha do pagamento; não vê o cliente nem a venda.
- Esconda a seção "Certificações do fornecedor" no enquadramento (tema de outro episódio).

### Pontos a confirmar

- ⚠ A frase da previsão diz "Quando o dinheiro chegar, confirme o recebimento **na lista acima**" (`account.forecast.hint`), mas a lista com o botão **Confirmar recebimento** está **abaixo** da previsão (verificado na tela). O roteiro diz "mais abaixo". Possível texto a corrigir.
- ⚠ A condição em zh traz "30% 订单日期当天 + 70% 交付客户后 90 天": confirmar se "订单日期当天" é a tradução certa de "na data do pedido" (marco "pedido gerado").
- ⚠ O tipo de pendência "Confirmar recebimento" sai em português para zh/en (título e detalhe hardcoded em `tasks.ts`).
- ⚠ O dado de "Observação da condição de pagamento" só aparece se a Wellmix preencheu em Cadastros → fornecedor; sem ela a linha some.
