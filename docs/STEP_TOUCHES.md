# 1º acesso e 1º download do passo (dono, 17/12/2026)

Pedido do dono: "Precisamos fazer uma varredura em todo o portal para registrarmos dois tipos de interação que os usuários fazem nas atividades dos passos, quaisquer que sejam: 1. baixar pela primeira vez qualquer artefato do passo; 2. acessar pela primeira vez qualquer tela onde seja possível executar uma atividade do passo. Qualquer dessas ações feitas deve sempre entrar como evento registrado no histórico do passo e figurar como 2 colunas (uma para cada) da tabela vinculada ao passo, informando quando acessou pela primeira vez e quando baixou pela primeira vez. Varra o portal inteiro para ter isso como padrão do portal, inclusive nas próximas implementações."

Decisões do dono no mesmo dia:

- **De quem é a data das colunas: "Quem é de fora".** Para a Wellmix, a 1ª vez de quem é de fora (fornecedor, agência, despachante, cliente…), com o nome na dica da data. Para quem é de fora, a 1ª vez da empresa dele. O histórico do passo registra a 1ª vez de cada login, dos dois lados.
- **Backlog: "Aplicar já no Backlog".** Book, Seleção, Encomendas, Reposição, Estratégia, Consulta e Cadastrar produto entraram nesta mesma entrega.

Leitura (a confirmar com o dono): no passo em que ninguém de fora age (Seleção, Estratégia, Reposição, Cadastrar produto, Revisão, Estoque, Carteira, Plano de ação Trade), a coluna da Wellmix mostra a 1ª vez de qualquer login, porque a de quem é de fora ficaria sempre vazia (`stepHasExternalParties` em `src/lib/step-touch.ts`).

## O que conta

- **1º acesso:** a 1ª vez que um login abre uma tela onde se faz uma atividade do passo, para aquela linha da tabela do passo (o pedido, o book, a encomenda, a consulta…). Uma vez por login e por tela: a tela do pedido no passo, a do produto no passo (`?item=`), a do contrato, a do pedido de amostras etc. contam cada uma, e a coluna mostra a mais antiga.
- **1º download:** a 1ª vez que um login abre ou baixa um arquivo do passo pelo clique (o link do arquivo, o "Baixar o contrato" em PDF e Excel, as artes em zip, o memorial em planilha). Não contam a foto mostrada na tela, a miniatura, o vídeo que toca (o navegador busca sozinho; `isDownloadRequest`) nem o arquivo que o próprio login enviou. Uma vez por login e por arquivo.
- **Visão por perfil** do administrador não grava nada (só consulta).

## Como funciona

- Tabela `step_touches` (`src/lib/db/schema.ts`): uma linha por 1ª vez, com o passo (`stepId`), o assunto da linha da tabela (`subject`, `subjectId`), o produto ou item (`itemId`), o login, a empresa, o lado (`wellmix`), a tela ou o arquivo (`target`) e o nome do arquivo (`label`). O id sai da chave (`stepTouchId`), então a mesma 1ª vez nunca se repete.
- **Acesso:** o layout do portal tem o `StepTouchBeacon` (`src/components/step-touch-beacon.tsx`), que a cada tela aberta (também na navegação dentro do portal) avisa `/api/step-touch` quando o endereço é de uma tela de passo (`STEP_SCREENS` em `src/lib/step-touch.ts`). O servidor confere o assunto e quem vê (`resolveStepContext`, a mesma regra das telas: o pedido pelo `canViewOrder`, o book pelo parceiro dele, a encomenda pelo `canViewRequest`…) e grava depois de responder.
- **Mesas** (`STEP_DESKS`): telas em que a atividade de muitas linhas se faz na própria tabela (Estratégia de compra, Mesa do NCM, Revisão). A página grava a 1ª vez de quem vê em cada linha que mostra (`recordStepDeskAccess`, duas idas ao banco).
- **Download:** todo arquivo passa por `/api/files/<id>` e todo artefato gerado pela rota dele (contrato PDF e Excel, artes do pedido, memorial). A rota grava no passo da tela de onde veio o clique (o endereço de origem, cabeçalho Referer) e, sem ela, no passo do próprio arquivo (o item do pedido, a encomenda ou a consulta do documento; `stepContextOfDocument`). Por isso os links para arquivos do portal não levam mais `rel="noreferrer"` (levam `rel="noopener"`): sem o endereço de origem, o download não saberia de que passo veio.
- **Colunas:** `StepTouchHeads`/`StepTouchTds` (`src/components/step-touch-cells.tsx`; nas tabelas que rodam no navegador, `stepTouchPlain` + `StepTouchPlainValue`), pela regra de quem vê (`stepTouchCells`, `firstTouches`). Data e hora de Brasília; quem foi, na dica; "—" sem nada.
- **Histórico do passo:** no pedido no passo, os eventos "Acessou pela 1ª vez" e "Baixou pela 1ª vez" entram no `StepHistoryCard` no meio dos outros, pela data (no produto aberto, só os dele). Nas telas que não tinham histórico, o `StepTouchHistoryCard` (`src/components/step-touch-history.tsx`). A Wellmix vê todos; quem é de fora vê os da empresa dele e os da Wellmix (nunca os de outro parceiro).

## Onde está

| Passo | Tabela do passo (as duas colunas) | Telas de atividade (1º acesso) | Histórico |
| --- | --- | --- | --- |
| Pedido, Produção, Entrega e Vendas (todos os passos `/app/flow/<bloco>/<passo>`) | Pendências (`StepOrdersTable`), "Todos no passo" (`FlowAll`), produtos do pedido no passo (`StepProductsTable`, por produto) e a tabela dos casos do Overview (`FlowCases`) | o pedido no passo (`/app/flow/<bloco>/<passo>/<pedido>`, com `?item=`), contrato, pedido de amostras, ficha de compra, relatório de inspeção, documentos do embarque, invoice, fotos reais, lote com divergência | `StepHistoryCard` |
| Book | lista dos books (Wellmix e parceiro) | `/app/booking/lots/<id>`; Mesa do NCM (mesa) | cartão no book (Wellmix e parceiro) |
| Seleção | itens (abas Itens e Seleção) e Recusados, por item do book | aba Seleção com os itens da composição (`?tab=selection&ids=`), convite do item | cartão na aba Seleção |
| Encomendas e Reposição | lista das encomendas (também Vendas TS) e da reposição, por solicitação | a solicitação, o produto dela e o NCM | cartão na solicitação e no produto |
| Estratégia | as três abas (fila, em andamento, enviadas) | a própria tela (mesa) e o resultado do envio | cartão no resultado do envio |
| Consulta | consultas, cotações de compra e convites (Wellmix e fornecedor), produtos da consulta | a consulta (grupo e produto), a cotação, a criação do pedido, o convite, a resposta do fornecedor | na linha do tempo do produto da consulta e cartões no grupo, na cotação e no convite |
| Cadastrar produto | as duas tabelas (consulta e produto) | o Cadastrar produto do item | cartão no item |
| Revisão | cada cartão da fila (as duas datas) | a fila (mesa) | — (o cartão mostra as datas) |
| Estoque | lista das contagens | a contagem | cartão na contagem |
| Carteira e Plano de ação Trade | a carteira e o plano | o atendimento do cliente e a ação | cartão no cliente e na ação |

Ficaram de fora, com o motivo em `NOT_STEP_SCREENS` e `NOT_STEP_DOWNLOADS`: cadastros, painéis, configurações, a página do pedido (só acompanha), as telas que criam a linha (Nova solicitação, Importar book), as listas de exportação de todas as linhas e, por ora, Containers, Frete, Pós-venda e Ordens de venda (o trabalho do pedido nesses passos fica no pedido no passo). O modelo do book (`/modelos/…`) é baixado antes de o book existir: não há linha a que ligar.

## Regra para as próximas telas

O teste `tests/unit/step-touch-rule.test.ts` reprova:

- página nova em `src/app/app` que não esteja em `STEP_SCREENS` (tela de atividade de um passo), em `STEP_DESKS` (mesa, que chama `recordStepDeskAccess`) nem em `NOT_STEP_SCREENS` com o motivo;
- rota nova que devolve arquivo (`Content-Disposition`) sem `recordStepDownloadLater`/`recordStepDownload` nem entrada em `NOT_STEP_DOWNLOADS` com o motivo;
- link para arquivo do portal (`/api/…`) com `rel="noreferrer"`;
- tela sem o rótulo `stepTouch.screen.<chave>` (pt, en e zh).

Tabela nova de um passo ganha as duas colunas (`StepTouchHeads`/`StepTouchTds` com `stepTouchCells` do assunto dela) e a tela de atividade nova mostra o histórico (o do passo, ou o `StepTouchHistoryCard`).

Testes: `tests/unit/step-touch.test.ts` (endereço → passo, o que é download, a regra das colunas) e `tests/unit/step-touch-rule.test.ts` (a regra do portal).
