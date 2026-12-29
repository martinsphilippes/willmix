# Limpeza do go-live (21/12/2026)

No dia em que o portal entra em uso massivo, o dono pediu um levantamento
completo do que é padrão no portal (telas, layouts, tabelas) e de tudo o que
ficou para trás: o que mudou e ficou sem uso, em dobro (com ou sem
conflito) ou com risco de levar alguém a um fluxo ou a uma tela que já
deveria estar morta. O pedido era uma limpeza segura.

Este documento é o resumo, com as decisões que esperam o dono. Os cinco
levantamentos detalhados, com a evidência linha a linha, estão em
`docs/limpeza-go-live/`:

- `routes.md`: telas e rotas;
- `ui.md`: padrões de tela;
- `legacy.md`: caminhos antigos no código;
- `docs.md`: documentação e regras;
- `data.md`: banco, dados de teste, tabelas sem uso, Configurações,
  agendamentos e armazenamento (só leitura no Supabase, com o SQL).

## 0. Respostas do dono (21/12/2026; valem por cima das recomendações abaixo)

Pela página de decisões. Onde a primeira mensagem do dono, interrompida, dizia outra coisa, vale o formulário, a resposta mais nova (D1b, D5 e D12a).

**Decisões**

| Item | Resposta                                                         | Como fica                                                                                                                                             |
| ---- | ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| D0   | Aprovar                                                          | A regra "um caminho só, dados preservados" no lugar da "evolução aditiva" (CLAUDE.md, seção de mesmo nome).                                           |
| D1   | Parar a passagem                                                 | Feito no #1168: o pedido de importação não passa mais para outra TOP.                                                                                 |
| D1b  | Cancelar lá sozinho, como hoje                                   | Nada muda: cancelar no portal cancela o 1100 no Sankhya.                                                                                              |
| D2   | Tirar do portal                                                  | A tela "Histórico em espera" sai; o endereço leva às Configurações.                                                                                   |
| D3   | Tirar as três limpezas; a cópia de teste só para o administrador | Saem "Limpar dados de teste", "Limpar os cadastros do Sankhya" e "Apagar os testes do portal".                                                        |
| D4   | Manter por enquanto                                              | O pedido de homologação 10000023 a 10000038 fica.                                                                                                     |
| D5   | Encerrar                                                         | As estratégias antigas "fornecedor da última compra" são encerradas e as encomendas voltam a virar cotação.                                           |
| D6a  | Acabou                                                           | A tela do convite de book concorrente sai; os convites abertos (todos de teste) são apagados com cópia.                                               |
| D6b  | Só quem travou faz a arte                                        | O Designer da Wellmix atua como uma agência: trava o pedido no bolsão como elas, faz a arte e recebe a mesma pendência.                               |
| D6c  | Sai                                                              | O "Pedido à agência" sai do passo; recado é pelo chat.                                                                                                |
| D7a  | Saem                                                             | Saem a importação genérica (`/app/import`) e a ficha de fornecedor (`/app/suppliers`); ficam a importação de produtos e a ficha de Parceiros.         |
| D7b  | Deixa de nascer                                                  | A ficha de compra não nasce mais nos pedidos novos e sai dos pedidos antigos, com cópia.                                                              |
| D8   | Ficam todas ocultas                                              | Sourcing, Marketing, Pós-venda e Histórico ficam fora do menu; voltam quando o Mapa chegar nessas etapas.                                             |
| D10  | Saem da tela                                                     | As chaves sem efeito saem das Configurações e do código.                                                                                              |
| D11  | Sem e-mail por enquanto                                          | Param as cópias simuladas; entra a configuração do provedor, os modelos das mensagens e uma chave geral, que nasce desligada.                         |
| D12a | Tudo, com cópia                                                  | Limpeza do banco com cópia onde houver dado (tabelas e colunas sem uso, cópias antigas, a cópia bruta das views de compra, o histórico do agendador). |
| D12b | Voltam com o de-para                                             | Os pedidos antigos do Sankhya voltam ao portal quando o técnico terminar o mapeamento da situação.                                                    |
| D13a | Somem                                                            | Os links para áreas fechadas somem dentro das telas, como no menu.                                                                                    |
| D13b | Some                                                             | A cotação de compra some da lista das Pre-orders enquanto a área estiver fechada.                                                                     |
| D14  | Sai da tela                                                      | O preço máximo de compra sai até a volta da V2; o Superplan sai por completo do código.                                                               |
| D15  | Esperar o de-para                                                | Previsto até 25/12/2026.                                                                                                                              |
| D16a | Manter                                                           | O login de teste fica no fornecedor (ele sabe que é teste).                                                                                           |
| D16b | Ligar a trava                                                    | RLS nas três tabelas de cópia.                                                                                                                        |
| D17  | A equipe preenche na tela                                        | E procurar no Sankhya se a família do parceiro já existe lá.                                                                                          |

**Padrões aprovados para o portal inteiro.** Valem em todas as telas, as do Backlog também: elas foram a primeira referência e deixaram de ser (dono, 24/12/2026). O padrão é o geral, o desta tabela e de docs/ARQUITETURA.md.

| Item | Padrão                                                 | Observação do dono                                                                                                                                      |
| ---- | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P1   | Abas por estágio num desenho só (o da Pre-order)       |                                                                                                                                                         |
| P2   | Paginação igual em toda tabela                         |                                                                                                                                                         |
| P3   | Toda lista com busca ao digitar, ordenação e paginação | Uma busca só por tela (há telas com duas, como a Seleção e a Equipe).                                                                                   |
| P4   | Um "Voltar" só, o do portal                            | Nenhum outro, nem num bloco no meio da tela.                                                                                                            |
| P5   | Erro que leva ao campo e mantém o digitado             |                                                                                                                                                         |
| P6   | Barra de Salvar fixa no pé, uma só                     |                                                                                                                                                         |
| P7   | Conversa num modelo só                                 | Em toda tabela com produtos ou itens, o ícone do chat em cada linha, que abre a conversa só daquele produto ou item (como na tela do produto no passo). |
| P8   | Foto: tocar abre a galeria, em todo lugar              | No celular e no tablet, a opção de abrir a câmera.                                                                                                      |
| P9   | Envio de arquivo sempre direto                         |                                                                                                                                                         |
| P10  | Cabeçalho padrão em toda tela                          |                                                                                                                                                         |
| P11  | Modal e painel lateral num modelo só                   |                                                                                                                                                         |
| P12  | Datas iguais (mesmo seletor; horário de Brasília)      |                                                                                                                                                         |
| P13  | Tabelas com as peças padrão                            |                                                                                                                                                         |
| P14  | Um nome só para cada coisa                             |                                                                                                                                                         |

**Padrões novos do dono**

- P15: os botões de ação de toda tabela (abrir o item do passo, abrir o chat) ficam fixos à direita, como na tabela da Inspeção, para não rolar até o fim das colunas.
- P16: em toda tabela, o primeiro campo com o nome ou o código do item é o link para o item no passo, não para a tela do produto ou do pedido.
- P17: onde a tabela tem produto ou pedido, o código do produto em cinza abaixo do nome, como na tabela "Produtos do pedido neste passo" do passo Amostra.

Cada padrão aprovado ganha um teste que reprova a tela nova fora dele. A execução vai em ondas, cada uma num PR (seção 8).

**Mudou em 24/12/2026** (dono, antes de ligar a Carga de teste: "para só usar o modo que criamos agora de testes"; vale sobre D3 e D4):

- **D4: o pedido de homologação #10000023 a #10000038 foi apagado**, com a contagem confirmada pelo dono: 22 pedidos (com as 6 divisões de inspeção do #10000024), 18 produtos "[TESTE]", 22 solicitações, 18 Pre-orders, 331 itens, 3.854 requisitos, 139 marcos, 22 resumos, 79 documentos, 72 registros de inspeção, produção, embarque e importação, as 7 Solicitações de Booking, 36 ligações de foto, 87 registros de 1º acesso e 1.216 avisos. Cópia no esquema `backup_homologacao_20261224` do Supabase, fora do alcance do portal; Auditoria `order.test_cleanup`. As fotos dos produtos verdadeiros ficaram, e os arquivos dos 79 documentos seguem no armazenamento.
- **D3: a cópia de teste do Cadastrar produto saiu** (botão, ação e serviço). Teste é só pela Carga de teste (docs/CARGA_TESTE.md).

## 0.1 O que já foi feito com as respostas (21/12/2026)

**Código (ondas B e D):**

- D2: saíram a tela "Histórico em espera" e o quadro dela nas Pendências; a carga do Sankhya não marca mais os pedidos em espera.
- D3: saíram as três limpezas; a cópia de teste ficou só para o administrador.
- D6a: saiu o convite de book concorrente (telas, aba Convites, pendência, textos).
- D6b: o Designer da Wellmix trava no bolsão como uma agência, e só quem travou recebe e faz a arte. Saíram junto a chave "Arte feita pela agência" e a escolha manual do designer no cartão de Artes.
- D6c: saiu o "Pedido à agência".
- D7a: saíram a importação genérica e a tela Fornecedores (a Avaliação de fornecedores ficou, com o botão em Parceiros).
- D7b: a ficha de compra não nasce mais nos pedidos.
- D10: saíram as chaves sem efeito das Configurações.
- D11: pararam as cópias simuladas de e-mail e WhatsApp; entraram o quadro "E-mail dos avisos" (provedor SMTP, senha cifrada, modelos por tipo de aviso, e-mail de teste) e a chave geral, desligada.
- D13a e D13b: os links para áreas fechadas viram texto, e a cotação de compra some das Pre-orders com a área dela fechada.
- D14: o Superplan saiu do código. Saíram o preço máximo de compra da negociação e o "preço de venda desejado" da compra para estoque, que era a mesma conta.
- Também saíram:
  - o "Enviar para cotação", que estava sempre desligado;
  - a aprovação da Pré-produção pelo Planner;
  - a ação "Aprovar o material de arte (Comprador)";
  - a cópia do Appwrite para o Supabase.

**Banco (onda C), com cópia no esquema `backup` (`cleanup_20261221_*`):**

- 511 itens "Ficha de compra", todos nos pedidos ocultos da carga do Sankhya;
- 19 fichas de compra presas a pedidos que não existem mais (**engano, corrigido em 23/12/2026**: eram fichas mestre de produtos vivos, que guardam o id do produto em `orderId`; as 19 voltaram da cópia, com registro na Auditoria, `product.sheet_restore`: 18 do pedido 10000007 e a do produto ESPELHO). Ficha com `orderId` igual a `productId` é a ficha mestre: nunca é órfã;
- as 3 formas de pagamento antigas;
- 4 linhas sem uso das Configurações.
- As 11 tabelas de cópia saíram do esquema que a API expõe e ganharam a trava de leitura (D16b).
- O histórico do agendador guarda 7 dias (limpeza diária `wellmix-cron-history-purge`).
- D5 e D6a não tinham dado: nenhuma estratégia antiga aberta e nenhum convite gravado.

**Padrões (onda E), 21/12/2026:**

- P15 a P17 nas 46 tabelas que tinham o ícone de abrir ou de chat numa célula comum: os ícones numa última coluna presa à direita, o primeiro campo com o nome ou o número levando ao mesmo lugar do ícone de abrir e o código Wellmix (`sku`) em cinza embaixo do nome do produto, onde a tela já tinha o produto. Peças em `src/components/table-parts.tsx`, regra em docs/ARQUITETURA.md ("Tabelas: ações à direita…") e o teste `tests/unit/table-parts-rule.test.ts`.
- O código em cinza (P17) nas tabelas cujas linhas não traziam o produto ficou para 24/12/2026 (abaixo). Onde a tabela já tem a coluna Código, o código da coluna virou o link do item e não se repete embaixo do nome. Em Produtos e nos produtos da ficha do parceiro, a coluna SKU saiu e o código fica só embaixo do nome (dono, 22/12/2026).
- No pedido do cliente (ficha do cliente), o "#nº" segue abrindo a folha do pedido dentro da ficha, porque é a única entrada dela.
- P3 (uma busca só por tela): Equipe, Parceiros e Clientes perderam os filtros de texto das colunas (a busca geral acha por todos, e os endereços antigos `?name=`, `?email=`… viram a busca); na Seleção de itens, Auditoria, Carteira, Plano de ação Trade, Tabela de preço, Avaliação de fornecedores, ficha do parceiro (Produtos), Estoque e Encomendas, a busca da tela ficou e a da tabela saiu. O observador dos testes de ponta a ponta (`tests/e2e/fixtures.ts`) aponta a tela com mais de uma busca à vista.

- P4 (um Voltar só por tela): saíram os links e botões próprios de voltar de cerca de 70 telas (cabeçalho, alto da página e blocos no meio, também o "Voltar às solicitações" que lembrava a lista; o Voltar do portal faz o mesmo). Os botões que fazem algo deixaram de se chamar "Voltar": "Devolver à seleção", "Devolver à estratégia de compra", "Restaurar o padrão", "Sair desta visão", "Fechar e ajustar", "Usar de novo a data automática…". Ficaram os links para a lista de produtos do mesmo pedido ou Pre-order ("Todos os produtos do pedido", "Ver todos os produtos da Pre-order"), que o Voltar do portal não alcança (mesma tela, outro produto). Os links com o nome da tela mãe sem "Voltar" ("Acordos" no acordo de comissão, "Produtos" na importação, "Contagens" na contagem de estoque e "Ver as fichas técnicas dos fornecedores" na ficha) saíram também (dono, 22/12/2026). Regra em docs/ARQUITETURA.md ("Um Voltar só por tela") e o teste `tests/unit/back-link-rule.test.ts`.

- P2 (paginação igual): um rodapé só em toda tabela, com a escolha de 15, 25 ou 50 linhas valendo para todas (antes, as listas grandes eram fixas em 50 ou 100, e Pedidos, Produtos, Mesa do NCM, Auditoria e a ficha do parceiro tinham rodapé próprio). A Auditoria passou a ordenar a lista inteira, e não só a página. Regra em docs/ARQUITETURA.md ("Paginação igual em toda tabela").
- P7 (conversa de cada produto): o ícone do chat em toda linha de produto do pedido, e a conversa aberta por ele fica só naquele produto. Regra em docs/ARQUITETURA.md ("Conversa de cada produto na linha").
- P1 (abas num desenho só): a peça `LinkTabs`, com o desenho da lista de Pre-orders, no lugar das pílulas e das barras feitas à mão. Regra em docs/ARQUITETURA.md ("Abas num desenho só").
- P5 (erro que leva ao campo e mantém o digitado): o envio recusado devolve o que foi digitado em qualquer formulário, também o escolhido nas buscas, e o aviso diz qual campo e leva até ele, abrindo o bloco, a aba ou a caixa. Mais de 90 avisos eram um texto vermelho comum. Regra em docs/ARQUITETURA.md ("Erro que leva ao campo e mantém o digitado").
- P6 (barra de Salvar): uma peça só (`SaveBar`) nas telas que já tinham a barra e nas que tinham o botão solto no fim: Nova solicitação, criação do pedido da consulta, novo parceiro e novo cliente, acordo de comissão, textos do kit de marketing, ficha da pessoa, Funções e Tipos e acessos. Regra em docs/ARQUITETURA.md ("Barra de Salvar fixa no pé").
- P8 (foto): tocar em qualquer foto abre a galeria com as da mesma linha ou bloco, no portal inteiro, e no celular e no tablet todo campo de foto tem "Tirar foto", inclusive nas conversas. O zoom duplo das buscas saiu. Regra em docs/ARQUITETURA.md ("Foto igual em todo lugar").
- P9 (envio direto): os 28 campos de arquivo que falhavam acima de cerca de 4 MB passaram para o campo único, que sobe o arquivo grande direto, com o andamento à vista. Regra em docs/ARQUITETURA.md ("Envio de arquivo sempre direto").
- P10 (cabeçalho): Equipe, Parceiros, a ficha do Cadastrar produto e os Passos no menu passaram para o cabeçalho padrão. Saíram o "Como funciona" (desligado desde 10/11/2026), as 38 ligações dele nas telas e os textos. Regra em docs/ARQUITETURA.md ("Cabeçalho padrão em toda tela").
- P11 (caixas e painéis): todas as caixas e painéis passaram para as duas peças padrão; "Novo usuário" e a conversa do produto viraram painel à direita. Regra em docs/ARQUITETURA.md ("Modal e painel lateral num modelo só").
- P12 (datas): cerca de 80 arquivos formatavam a data cada um do seu jeito e agora usam um lugar só, no horário de Brasília; o "hoje" dos prazos é o de Brasília (o do servidor virava às 21h). Comissões, Auditoria e Solicitações de booking ganharam o filtro de período num campo só. Regra em docs/ARQUITETURA.md ("Datas iguais, no horário de Brasília").
- P13 (tabelas): 45 arquivos desenhavam a tabela à mão, cada um com a sua letra, altura e cor de título, e agora usam as peças padrão, com uma versão baixa para as tabelas dentro de quadros e janelas. Regra em docs/ARQUITETURA.md ("Tabelas com as peças padrão").
- P14 (nomes): a mesma coisa aparecia com até quatro nomes (Consulta, Solicitação ao fornecedor, Negociação e Cotação para a Pre-order, por exemplo). Cerca de 270 textos trocados nas três línguas e nos avisos, com o glossário em docs/ARQUITETURA.md, "Um nome só para cada coisa". Saíram também cerca de 1.110 textos por língua que nenhuma tela usava. O que já está gravado no banco (avisos e Auditoria antigos) não mudou.
- Documentos (22/12/2026): o `CLAUDE.md` caiu de 115 KB para 21 KB (regras fixas, padrões de tela, nomes e o mapa dos documentos). O resumo de cada assunto foi para o alto do documento dele, em "A regra que vale hoje". `SCOPE.md` e `README.md` foram reescritos com o processo de hoje; `WORKFLOW.md`, `OPEN_DECISIONS.md`, `AMBIENTE.md` e `SUPABASE.md` ficaram só com o que vale. O resto foi para `docs/historico/` (RFQ, Appwrite, passagem do projeto, diário das ondas), com o aviso no alto e o índice antigo inteiro. A base do Guia Wellmix foi refeita com esses documentos, sem o histórico. O teste `docs-map-rule` confere o tamanho, os links e se todo documento está no mapa.

**Os quatro pontos que faltavam (dono, 24/12/2026: "Siga com os 4 pontos"):**

- **A volta para o Appwrite** (onda B, que tinha ficado para trás): saiu. Sem `DATA_MODE`, a produção usa o Supabase; antes, voltava sozinha para o banco parado. Saíram o código do Appwrite, as três bibliotecas, 10 scripts, `appwrite.config.json` e as Actions "Publicar esquema Appwrite" e "Criar login de administrador" (docs/SUPABASE.md).
- **As listas repetidas dos passos:** o passo com tela própria não abre mais a segunda lista em `/app/flow/<bloco>/<passo>`; o endereço leva à tela dele, e a pendência do passo também (docs/FLOW_MENU.md). Teste `tests/unit/flow-step-own-screen.test.ts`.
- **Os pedidos ocultos do Sankhya** (`snk-…`) não abrem mais pelo endereço, nem os arquivos deles. Nada foi apagado (docs/SANKHYA_INTEGRACAO.md, 9.8).
- **O código em cinza (P17)** nas oito telas que faltavam (Financeiro, Contas a pagar, Histórico, Controle de mensagens, Torre de controle, mesas das Pendências, contas do cliente e Consultas do fornecedor) e nas tabelas depois do pedido que a varredura achou: produtos do passo, Embarque da inspeção, produção, artes, memorial, amostras, documentos de carga, recebimento, lote e Solicitação de booking. O teste `table-parts-rule` reprova tabela nova sem ele. As telas da cotação de compra entraram em seguida, com o sim do dono no mesmo dia.

**Respostas do dono em 24/12/2026:**

- **O Backlog deixa de ser a referência.** O padrão é o geral, e o que muda nele vale também no Backlog, sem pedir o sim tela a tela.
- **D17, as famílias dos Suppliers:** preenchidas pela equipe em 23/12/2026 (23 vínculos em 16 Suppliers, `party_families`).
- **Cadastros de teste "Despachante" e "Gp"** (de 12/11/2026, sem login e sem pedido): removidos, com a cópia em `backup.backup_parties_teste_20261224` e o registro na Auditoria (`party.delete`). O "Gp" era o beneficiário do acordo de comissão nº 1 ("3%"), um rascunho que nunca gerou lançamento; o acordo ficou, sem o nome do beneficiário.
- **PRs antigos em rascunho** (535, 566, 922 e 1149): ficam abertos.

**Ficou para depois, com o motivo:**

- **A cópia bruta das views de compra (2 GB):** a carga dos pedidos recarrega ela quando o de-para sair (D12b, previsto até 25/12), então esvazio nessa hora.
- **As tabelas vazias e as colunas sem uso:** saem do `schema.ts` junto com o código que ainda as cita, numa entrega de limpeza.
- **Os 21.130 itens dos pedidos do Sankhya ainda marcados "em espera":** precisam de uma passada única quando a carga voltar, com a cópia.
- **D17:** a view de fornecedores do Sankhya não traz família. Só 29 dos 5.326 fornecedores ativos têm produtos ligados no Sankhya, que dariam 175 pares fornecedor × família. Fica a pergunta ao técnico (um campo de família no cadastro do parceiro) e, até lá, a equipe preenche na tela.

## 1. O que já saiu nesta entrega

O usuário não percebe nenhuma destas mudanças, a não ser os dois links que
voltaram a funcionar, a tela de histórico, que agora fica travada, e a
amostra de teste, que não vai mais ao agente de carga.

1. **Código que nenhuma tela chama mais.** Saíram cerca de 100 ações,
   funções e componentes e 4 arquivos, perto de 2.800 linhas. Nenhuma tela,
   rota, campo ou dado muda. A lista saiu do knip (procura de código sem
   uso), e cada remoção foi conferida pela checagem de tipos e pelos testes.
   Exemplos:
   - as ações antigas de telas que hoje usam o formulário que guarda o
     digitado: Equipe, Funções e acessos, condição do fornecedor e regras da
     família;
   - o "a tela está certa" do Fabricante do book, que saiu da tela em
     24/11/2026;
   - a decisão e a proposta antigas da solicitação ao fornecedor;
   - a escolha da estratégia com o pedido direto, que saiu em 01/12/2026;
   - a folha do pedido no contrato, que saiu em 18/12/2026;
   - a abstração de cobrança "manual", que nunca foi usada.
2. **Dois links quebrados.**
   - No Overview do Backlog e no passo Books, o "Abrir" do book em rascunho
     e do book do parceiro em preparação dava "não encontrado". Agora abre o
     book.
   - No passo Amostra da Produção, todo caso ia para a página do pedido de
     amostras antigo, que dá "não encontrado" nos pedidos novos. Agora abre
     o pedido na tela do passo.
   - Teste novo `app-links-rule`: todo endereço do portal escrito no código
     precisa levar a uma tela que existe.
3. **Tela "Histórico em espera"** (Configurações → Go-live do histórico do
   Sankhya). A tela soltava tudo o que estava marcado "em espera". A mesma
   marca guarda as entregas que esperam o dia delas e o original da
   inspeção parcial. Além disso, com os pedidos do Sankhya ocultos desde
   15/12, a tela só achava os pedidos do portal: apertar o botão, ou só
   abrir a tela se a liberação tivesse começado antes, tiraria da espera as
   Entregas 2 a 5 de todos os pedidos antes do dia. Agora ela mexe só nos
   pedidos que vieram do Sankhya e fica travada enquanto eles estão
   ocultos.
4. **Rota de dados de demonstração** (`/api/admin/seed`). Com a chave dos
   jobs, ela criava no banco de produção empresas falsas e o login de
   demonstração do administrador. Agora recusa no Supabase e vale só nos
   testes.
5. **Amostras emergenciais de teste e o agente de carga.** Os pedidos de
   homologação 10000034 a 10000038 são amostras emergenciais no Booking,
   com o agente NEXT SHIPPING, que tem login real. Quando alguém da Wellmix
   abrisse a tela Solicitação de Booking, o portal criaria sozinho uma
   solicitação aérea para cada um, já como enviada, e avisaria o agente.
   A criação automática pulava os pedidos só do portal (os de teste) até 23/12/2026, quando o dono pediu o mesmo fluxo do real;
   a Wellmix monta a solicitação deles à mão, se quiser. Ninguém tinha
   aberto a tela ainda: não havia nenhuma solicitação gravada.
6. **docs/GO_LIVE.md** atualizado para hoje:
   - Condições de pagamento e Famílias no lugar de Formas de pagamento e
     Linhas;
   - a área Pre-order (antes Consulta);
   - os pedidos da carga do Sankhya ocultos e a carga pausada, um aviso
     para quando a área Pedido for aberta.

**Ficou de fora de propósito.** O PR #1167 (inspeção parcial, aberto) mexe
em `schema.ts`, `inspection-split.ts` e `order-shipping.ts`. As sobras
desses três arquivos ficaram para depois dele.

## 2. Os padrões do portal (o que vale hoje)

O padrão de tabela, das listas com busca, da moeda e das setas está bem
aplicado. As diferenças estão em abas, paginação, conversas, fotos, no
"Voltar" e nos links para áreas fechadas na fase 1 (seção 3 de `ui.md`).

| Assunto                    | O padrão                                                                                          | Garantido por teste                                           |
| -------------------------- | ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| Largura e margens          | O `main` do layout com 16/24/32 px nas laterais, sem largura máxima (#1151 a #1153)               | não                                                           |
| Cabeçalho da tela          | `PageHeader`                                                                                      | não                                                           |
| Voltar                     | O "Voltar" global; `ListReturnLink` para voltar à lista como estava                               | não                                                           |
| Tabela                     | `Table`/`Th`/`Td` com `TableTools` (ordena, busca ao digitar, 15/25/50 por página)                | não                                                           |
| Tabela grande              | No servidor: `SortTh`, `ServerPager` e `LiveSearch`; colunas fixas por `pinnedColumns`            | não                                                           |
| Texto longo na célula      | `CellText`/`ClampText`, numa linha só                                                             | não                                                           |
| Colunas de pedido          | `ORDER_COLUMNS`/`ORDER_ITEM_COLUMNS` (docs/ORDER_TABLES.md)                                       | não                                                           |
| Abrir a linha              | O ícone `OpenLink`                                                                                | não                                                           |
| 1º acesso e 1º download    | `StepTouchHeads`/`StepTouchTds` (docs/STEP_TOUCHES.md)                                            | `step-touch-rule`, só as telas e os downloads, não as colunas |
| Moeda antes do valor       | `formatMoney` ("RMB 23,68"; "FOB USD 1,25")                                                       | `money-order-rule` e o E2E                                    |
| Setas entre campos         | `ArrowNav`                                                                                        | `arrow-nav-rule` e o E2E                                      |
| Lista de seleção           | `<Select search>` com mais de 5 opções; `SearchPicker` para buscar no servidor; `SuggestInput`    | `select-search-rule`                                          |
| Abas dentro da página      | `TabBar`                                                                                          | não                                                           |
| Abas por estágio (`?tab=`) | Não há componente. A referência é a aba da Pre-order (sublinhado)                                 | não                                                           |
| Formulário com erro        | `ActionForm` + `…StateAction`, que guarda o digitado; `ActionError`, que leva ao campo            | não                                                           |
| Modal e painel             | `QuickDialog` e `SidePanel`                                                                       | não                                                           |
| Conversa                   | `ChatDrawer` + `ChatIdentity`, com quem envia e quem recebe e a tradução própria                  | não                                                           |
| Fotos e arquivos           | `PhotoHoverPreview`, `PhotoGallery`, `PhotoInput`; `FileAutoInput`, que sobe direto acima de 4 MB | não                                                           |
| Textos e áreas             | pt/en/zh com as mesmas chaves; toda tela nova numa área do go-live                                | `i18n-unique-keys`, `rollout`                                 |
| Links                      | Todo endereço do código leva a uma tela que existe                                                | `app-links-rule` (novo)                                       |

**Onde ainda foge do padrão** (detalhe em `ui.md`):

- **Abas por estágio:** 4 desenhos diferentes em cerca de 20 telas.
  - O sublinhado, o da Pre-order, é a referência.
  - A pílula cheia aparece em Comissões e na Integração Sankhya.
  - A pílula clara aparece no Cadastrar produto.
  - O `TabLink` aparece em 3 telas.
- **Paginação própria em 5 telas:** Produtos, Pedidos do parceiro, ficha do
  parceiro, Mesa do NCM e o seletor de produtos.
- **5 jeitos de conversar:**
  - o padrão;
  - a negociação da Pre-order;
  - o quadro comparativo;
  - o Cadastrar produto com o GP;
  - o Book do GP e o chat do produto.

  Só o padrão diz quem envia e quem recebe e traduz.

- **Duas voltas em cerca de 40 telas:** o "Voltar" global e mais um "Voltar
  para…" próprio.
- **Erro sem levar ao campo em 30 telas:** o erro aparece num aviso sem o
  `ActionError`.
- **Foto com ampliação dupla:** duas ampliações na mesma foto, no Cadastrar
  produto, na Mesa do NCM e nas opções da busca. Falta conferir na tela.
- **24 envios de arquivo crus:** sem a subida direta, um arquivo grande pode
  falhar, também na fase 1: anexo da negociação, arte da variação e arte do
  GP.
- **Links para áreas fechadas na fase 1:** dentro das telas da fase 1 há
  links para áreas fechadas, e o clique cai em "ainda não liberada".
  - A linha da cotação de compra nas Pre-orders leva a
    `/app/purchase-quotes`, fechada na fase 1.
  - Também o Cadastrar produto → Produtos, a Pre-order → Produtos e
    Pedidos, a Seleção → Estratégia e Pedidos, e o GP → Parceiros e
    Inspeção.

As telas do Backlog (Book, Seleção, Encomendas, Reposição, Estratégia,
Pre-order, Cadastrar produto) eram a referência do padrão até 24/12/2026.
Agora seguem o padrão geral, como as outras.

## 3. Telas: o inventário

São 159 telas e 68 rotas de código (detalhe em `routes.md`).

| Situação                                     | Telas |
| -------------------------------------------- | ----- |
| Ativa (no menu, em uso)                      | 129   |
| Só pelo endereço (fora do menu de propósito) | 15    |
| Só redireciona para a tela nova              | 5     |
| Substituída, mas ainda desenha a tela antiga | 4     |
| Em dobro com outra tela                      | 4     |
| Morta (nada leva até ela)                    | 2     |

Telas que não estão ativas, com a recomendação:

- **Morta.**
  - `/app/booking/invite/<item>`: o convite de book concorrente. É o único
    lugar que cria convite, e nada leva até ele desde 26/11. Perguntar
    (D6).
  - `/app/settings/supabase`: a cópia do Appwrite para o Supabase, feita
    em 11/11. O próprio servidor recusa. Tirar.
- **Substituída.**
  - `/app/purchase-quotes` (a lista): virou a Pre-order. A tela de uma
    cotação continua, porque é onde o fornecedor responde. Levar o endereço
    para a Pre-order.
  - `/app/supplier-requests/invites` (a lista): virou a aba Convites da
    Pre-order. Levar o endereço para a aba.
  - `/app/orders/<id>/samples`: o pedido de amostras antigo. Manter
    enquanto houver pedido de antes de 17/12 com ele.
  - `/app/settings/go-live`: o histórico do Sankhya em espera. Travado
    nesta entrega. Perguntar se sai (D2).
- **Em dobro.**
  - `/app/import` × `/app/products/import`: a importação genérica, que
    ainda importa Linhas e Parceiros, ao lado da de produtos.
  - `/app/suppliers` × `/app/parties`: duas fichas do mesmo fornecedor.

  Perguntar (D7).

- **Só pelo endereço.**
  - Sourcing (5 telas), Marketing (4), Pós-venda e Histórico: fora do menu
    desde 12/11. Pós-venda e Histórico não têm nenhum link. Perguntar
    (D8).
  - `/app/reviews`, `/app/lots` e `/app/supplier-sheets`: chegam pelas
    Pendências. Manter.
- **Endereços duplicados.** A rota do passo desenha uma segunda lista para
  12 passos que têm tela própria, como `/app/flow/new-product/books`. Nada
  leva até eles. Levar cada um para a tela própria. **Feito em 24/12/2026.**

**Telas que se sobrepõem no processo** (pergunta D7):

- criar produto em 4 telas;
- o NCM em 3 telas;
- a ficha de compra, que ainda nasce nos pedidos novos, × o Relatório de
  inspeção;
- o frete por companhia marítima × a Solicitação de Booking;
- o Estoque com inventário e reservas.

## 4. Caminhos antigos no código

Detalhe em `legacy.md`, com o caso concreto e a evidência de cada um.

### Risco alto

1. **A assinatura do contrato mexe no pedido 1100 no Sankhya (D1).**
   - A regra padrão de Processos "Assinado pelos dois" manda o Sankhya
     faturar o pedido para a TOP 1101.
   - A proteção do pedido de importação só existe na inclusão de nota.
   - Com a execução no Sankhya ligada, assinar o contrato de uma entrega
     (que já está no Sankhya como 1100) pede ao Sankhya para passá-la para 1101. É o contrário da decisão de 15/12.
   - No cancelamento, o portal cancela o 1100 lá.
   - Hoje só acontece se o administrador assinar, porque a área Pedido está
     fechada.
   - **Corrigido** com a resposta do dono (D1): a passagem para outra TOP
     não roda mais no pedido de importação. O cancelamento segue como está.
2. **Tela do histórico em espera:** corrigida nesta entrega (seção 1).
3. **Ferramentas de teste no ar (D3).**
   - As três limpezas com a palavra APAGAR: vendas, cadastros do Sankhya e
     testes do portal.
   - A "Criar a cópia de teste" do Cadastrar produto, cujo pedido falso gera
     pendência real para o fornecedor.
   - A rota de demonstração, já fechada nesta entrega.
4. **O pedido falso de homologação, 10000023 a 10000038** (criado em 18/12/2026 para testar os passos depois da Pré-produção): continua aberto e gera pendência real para o fornecedor dele
   (D4).
5. **Sem a variável `DATA_MODE`, o portal volta sozinho para o Appwrite
   parado.** A confirmar na Vercel. Tirar essa volta é a onda 2. **Feito em
   24/12/2026.**

### Risco médio

- **Estratégias antigas:** as de "comprar do fornecedor da última compra"
  geram "Aprovar estratégia" e "Gerar pedido de compra" sem nenhuma ação
  possível (D5).
- **Itens antigos da inspeção voltam:** o vídeo da produção e a declaração
  de conformidade voltam a ser exigidos na reprovação de um produto, nos
  pedidos antigos.
- **Arte no bolsão das agências:** sem agência no pedido, a tarefa vai para
  os designers da Wellmix, enquanto "Com quem está" diz Agência (D6).
- **Reposição do Sankhya congelada desde 15/12:** as Pre-orders reprovadas
  lá continuam abertas aqui. A TOP 1100 tem agora dois sentidos (D15).
- **Pedidos ocultos ainda abrem:** os cerca de 6 mil pedidos `snk-` estão
  ocultos nas listas, mas abrem pelo endereço com todas as ações, e as
  contagens os incluem.
- **E-mail e WhatsApp simulados:** nada sai, e cada aviso grava três linhas
  (D11).
- **Chaves das Configurações que não fazem nada:** "Gate de compliance",
  "Gate do RADAR", `reviewOnZeroPrice`, `inspectionExtendedChecks` e
  `sankhyaMode` (D10).
- **Briefing da arte em dois lugares:** o da Seleção e o "Pedido à agência"
  no passo (D6).
- **Preço máximo de compra:** ainda sai da conta antiga do Superplan, a
  "inversa" (D14).
- **O tipo antigo "Supplier" (`supplier_partner`)** é tratado diferente em
  alguns lugares. Nenhum cadastro tem esse tipo no banco: só código, para a
  onda 2.
- **Encomendas antigas** na RFQ ou no sinal aparecem como "Encomenda nova".
  Nenhuma encomenda está nessas situações no banco: só código, para a onda 2.
- **Duas fontes da verdade:** a situação antiga do pedido (`orders.status`)
  ainda filtra jobs, ao lado dos marcos.

### Baixo, só código (onda 2, sem perguntar se a política nova for aprovada)

- **Itens que nascem e são escondidos em seguida:** a aprovação da
  Pré-produção pelo Planner, que saiu em 18/12, e a ação "Aprovar o
  material de arte (Comprador)", que não faz nada.
- **Ramos de funções desligadas:** o "Enviar para cotação", sempre falso
  desde 22/11, e a agência pela família, desligada por constante.
- **63 funções que só os testes usam,** do pedido direto, do quadro Die Cut,
  da carga antiga por TOP e de outros.
- **Cerca de 1.150 textos de tradução sem nenhuma tela,** 168 deles do
  briefing de embalagem antigo.

### O que fica (para ler registros antigos)

- o pedido clássico, que hoje só os pedidos `snk-` usam;
- a arte antiga;
- o pedido de amostras dentro do contrato, nos pedidos de antes de 17/12;
- as conversas antigas por empresa, só para leitura;
- os redirecionamentos das telas que saíram;
- a conferência pela chave `WMX-` dos documentos enviados entre 01/12 e
  17/12.

## 5. Dados (conferido no banco, só leitura)

Detalhe e SQL em `data.md`. As 119 tabelas do `schema.ts` existem no banco;
nenhum produto, parceiro ou login duplicado; 98 logins no portal e no Auth,
casados pelo e-mail; os 10 crons da Vercel e os 2 do pg_cron apontam para
rotas que existem.

**Dados de teste que o usuário real vê:**

- **O pedido de homologação 10000023 a 10000038**, com 18 produtos
  "[TESTE]", ativos e só do portal. As áreas Pedido, Produção e Financeiro
  já estão liberadas, e ele tem pendências vivas:
  - 127 da Wellmix;
  - 87 do fornecedor NINGBO HOME-IN, que tem login real;
  - 12 da companhia marítima e 12 do cliente (a própria Wellmix).

  Os 18 produtos podem aparecer na busca de produtos e na vitrine. A
  decisão é a D4.

- **O login "Hi Test"** está no fornecedor real NINGBO HOME-IN e entrou
  hoje. O que ele faz conta como o Supplier (D16).
- **Os logins de demonstração** (`admin@wellmix.com` e os outros) não
  existem em produção.
- **A confirmar com o dono:**
  - a encomenda nº 19 (FC DISTRIBUIDORA), aguardando o cliente desde
    07/12: se for teste, o cliente recebe os lembretes;
  - o acordo de comissão nº 1, "3%", rascunho de 12/11;
  - os parceiros genéricos "Despachante" e "Gp", sem código.

**Uma falta que não é limpeza: as famílias dos parceiros estavam vazias**
(`party_families`, 0 linhas). O Book do GP convida os Suppliers da família
do book por ela, e a cotação e a Estratégia também. Com ela vazia, ninguém
é convidado (D17). **Preenchidas em 23/12/2026.**

**Segurança: três cópias sem a trava de leitura** (RLS). A ferramenta do
Supabase marca como erro as tabelas de cópia `backup_carriers_20261207`
(12 transportadoras, com dados bancários), `backup_partners_20261203` e
`backup_sankhya_settings_20261203`: a chave pública do banco consegue
lê-las. O portal só usa essa chave no servidor, e ela não vai ao navegador,
mas a trava deve ser ligada (D16).

**Sem uso, confirmado:**

- **`payment_plans`**: 3 linhas (as formas de pagamento antigas), que nada
  lê. Apagar com cópia.
- **Só tirar do código:** `supplier_lines` (0 linhas), `stages` (0 linhas),
  `purchase_schedules` e `manufacturer_cards` (0 linhas, nada cria).
- **Colunas vazias e sem uso:** `products.masterGrossWeightKg` e
  `masterNetWeightKg` (o Relatório de inspeção deveria copiá-las; a
  confirmar se ligar ou tirar), `orders.sankhyaImportProcesses`,
  `booking_lots.sourceKind` e os `importerId`.
- **Configurações gravadas que nada lê:** `sankhyaMode`, `reviewOnZeroPrice`
  e duas cópias antigas. As chaves "Gate de compliance" e "Gate do RADAR"
  estão ligadas, mas sem efeito (D10).
- **Sourcing:** visitas, itens e medições estão vazios (D8).

**Cópias e volume** (D12):

- 11 tabelas `backup_*` no `public` e os esquemas `backup_golive_20261202`,
  `backup_testcopy_20261217` e `backup`.
- O banco tem 2,95 GB. A cópia bruta das views de compra
  (`sankhya_stage_rows`, 2,0 GB) está parada desde 15/12 e pode ser
  recarregada do Sankhya.
- O histórico do pg_cron tem 144 MB, sem limpeza desde 11/11.
- No armazenamento, 364 arquivos (382 MB) não têm documento.

**Os avisos simulados** são 2.973 e-mails e 2.973 WhatsApp "mock", dois
terços da tabela de avisos (D11).

**A tela "Histórico em espera"** nunca começou a liberação (a chave dela não
existe no banco), e nenhum pedido `snk-` está em espera.

Apagar qualquer dado de produção só com a cópia antes e o sim do dono para
aquela operação.

## 6. A regra de "não apagar nada" e a documentação

A regra está em `CLAUDE.md` ("evolução aditiva … não remover telas, rotas,
campos ou dados", e a exceção que manda parar diante de "mudança que apaga
ou altera dados, telas, rotas ou campos"). Também está em
`docs/historico/EVOLUTION_PLAN.md` ("Nada foi removido… Tudo aqui é aditivo") e se
repete em outros 7 documentos.

O problema é que ela põe no mesmo saco dados, telas, código e colunas.
Remover ficou caro, e o caminho mais fácil virou esconder:

- filtros de "aposentado";
- duas regras para a mesma coisa;
- telas sem entrada;
- textos de funções que saíram.

Ao mesmo tempo, dados de produção foram apagados às vezes com cópia e às
vezes sem. A regra travou a limpeza do código e não protegeu os dados de
forma uniforme.

O próprio dono já tinha reclamado disso, por exemplo em docs/ARTWORK.md:
"como pode fazer um processo novo, tela nova e ainda existir um processo
antigo?! A empresa é uma só!".

**Proposta para o dono (D0), "Um caminho só, dados preservados":**

1. **Dados de produção:** nunca apagar nem reescrever em massa sem três
   coisas:
   - a cópia antes (`backup_<assunto>_<data>`);
   - o sim do dono para aquela operação, com a contagem;
   - o registro na Auditoria e no documento do assunto.

   Dados de teste saem pelo mesmo rito.

2. **Tela ou rota substituída por decisão do dono:**
   - a nova entra e a antiga sai na mesma entrega: página, ações, textos,
     menu, contadores, Pendências, avisos e testes;
   - o endereço antigo só leva para a nova;
   - tela sem entrada não existe: ganha entrada ou sai;
   - esconder do menu só vale para a tela ainda não lançada.
3. **Código do caminho aposentado:**
   - sai na mesma entrega;
   - fica só a leitura de registros antigos, isolada e com prazo;
   - os pendentes antigos são migrados uma vez, com o sim do dono.
4. **Colunas e tabelas:**
   - saem do código e ficam no banco;
   - apagar uma coluna ou tabela só numa entrega de limpeza, com cópia e o
     sim do dono;
   - a publicação do esquema segue só aditiva.
5. **Documentos:**
   - a regra que vale fica no alto, e o histórico vai para o fim;
   - a decisão nova reescreve a regra, sem acumular "vale por cima";
   - o `CLAUDE.md` fica com as regras fixas e o índice, sem o histórico.
6. **Quando parar e pedir o sim:** só para apagar dados, colunas ou tabelas,
   ou para tirar algo que o dono não mandou tirar. Tirar o antigo que o dono
   mandou substituir não precisa parar: o PR lista o que saiu.

**Conflitos nos documentos** (detalhe em `docs.md`):

- são 79 linhas com "vale por cima", 12 delas no `CLAUDE.md`, e 20
  conflitos que levariam a construir a coisa errada;
- os mais perigosos:
  - a ordem do pedido de compra (contrato antes ou depois da arte);
  - a TOP 1101 × 1100, e a amostra na 1003 × 1100: o `CLAUDE.md` se
    contradiz;
  - a agência designada × o bolsão;
  - a carga dos pedidos ativa × pausada;
  - o pedido direto da Estratégia;
  - a inspeção (seções 1 a 9 × a seção 10);
  - a amostragem que trava × não trava;
- os documentos de leitura obrigatória (`SCOPE.md`, `WORKFLOW.md`,
  `OPEN_DECISIONS.md`, `AMBIENTE.md`, `README.md`) ainda falam de RFQ e de
  Appwrite.

A reescrita dos documentos é a onda 4, depois da D0.

## 7. Decisões para o dono

As perguntas estão em termos de negócio, com a recomendação.

- **D0. A regra nova** (seção 6). **Recomendação:** aprovar. Ela libera as
  ondas 2 a 4 sem perguntar item a item.
- **D1. Contrato assinado e o Sankhya.** Quando o fornecedor assina o
  contrato da Entrega 2, que já está no Sankhya como pedido 1100, o portal
  deve pedir ao Sankhya para passá-la para 1101? E, no cancelamento, o
  portal cancela o 1100 lá sozinho ou só avisa?
  - **Recomendação:** não mexer no 1100 na assinatura e, no cancelamento,
    só avisar.
  - **O que deixa de acontecer:** a passagem automática 1100 → 1101 e o
    cancelamento automático lá.
  - **Resposta do dono (21/12/2026): parar a passagem.** Feito no PR #1168:
    no pedido de importação (pai, entregas e amostras) e no pedido só do
    portal, nenhuma regra de Processos passa o pedido para outra TOP no
    Sankhya. O cancelamento segue como está até a resposta dessa parte.
- **D2. A tela "Histórico em espera".** Já está travada. Pode sair do
  portal?
  - **Recomendação:** sim. Os pedidos do Sankhya estão ocultos e a carga
    está pausada.
- **D3. As ferramentas de teste**, agora que o uso é real: as três limpezas
  com APAGAR e a "cópia de teste" saem? Os logins de demonstração, se
  existirem, são desativados?
  - **Recomendação:** sim para tudo. A cópia de teste pode ficar só para o
    administrador, se ainda houver homologação.
- **D4. O pedido de homologação 10000023 a 10000038** sai antes de o
  fornecedor entrar?
  - **Recomendação:** sim, com a cópia antes.
  - **Resposta do dono (21/12/2026): manter por enquanto.** O pedido segue
    com as pendências do fornecedor real; as amostras emergenciais dele não
    vão ao agente de carga sozinhas (seção 1, item 5).
- **D5. As estratégias antigas** de "comprar do fornecedor da última
  compra": encerrar, com as encomendas voltando para virar cotação?
  - **Recomendação:** sim.
- **D6. Convite de book concorrente, arte e agência.** Três perguntas:
  - O convite de book concorrente acabou? Se acabou, a tela sai e os
    convites abertos ficam só para responder.
  - Com o pedido ainda no bolsão, o Designer da Wellmix faz a arte?
  - O "Pedido à agência" do passo fica, agora que o briefing está na
    Seleção?
- **D7. Telas em dobro.**
  - Saem a importação genérica (`/app/import`) e a ficha de fornecedor
    `/app/suppliers`, ficando a de produtos e a de Parceiros?
  - A ficha de compra deixa de nascer nos pedidos novos, agora que o
    Relatório de inspeção a substitui?
- **D8. Sourcing, Marketing, Pós-venda e Histórico:** voltam ao processo ou
  saem?
  - **Recomendação:** Pós-venda e Histórico saem, porque não têm nenhum
    link. Sourcing e Marketing, o dono diz.
- **D9. Mudanças sugeridas nas telas do Backlog** (seção 3 de `ui.md`):
  - a tabela de itens do book do fornecedor sem busca nem paginação;
  - no Cadastrar produto, as abas em pílula, o título sem a barra e a barra
    de salvar própria;
  - as duas voltas no Book e na Seleção;
  - o erro sem levar ao campo;
  - as conversas sem o cabeçalho de quem envia e quem recebe.

  Uma por uma, com o exemplo, antes de mexer. **Desde 24/12/2026 não precisa
  mais:** o Backlog segue o padrão geral.

- **D10. Chaves das Configurações que não fazem nada** ("Gate de
  compliance", "Gate do RADAR" e outras três): saem da tela?
  - **Recomendação:** sim.
- **D11. E-mail:** há provedor de e-mail para hoje? Hoje os avisos saem só
  pelo sino.
  - **Recomendação:** enquanto não houver, parar de gravar as cópias
    simuladas.
- **D12. O banco**, com cópia antes:
  - apagar as etapas antigas (fase 5f) e as tabelas vazias;
  - desligar de vez o Appwrite;
  - decidir se os cerca de 6 mil pedidos antigos do Sankhya voltam ao
    portal ou saem.
- **D13. Fase 1, links e cotação.**
  - Os links para áreas fechadas, dentro das telas da fase 1, devem sumir
    como já somem do menu?
  - A linha da cotação de compra nas Pre-orders some durante a fase 1, ou
    a tela de cotação abre para o fornecedor?
- **D14. Preço máximo de compra:** segue pela conta antiga do Superplan, ou
  existe a volta da cotação V2 com o técnico?
- **D15. A Reposição do Sankhya,** parada desde 15/12, espera o de-para da
  situação nova? Quando ele sai?
- **D16. Logins e cópias.**
  - O login "Hi Test" sai do fornecedor real NINGBO HOME-IN?
  - Posso ligar a trava de leitura (RLS) nas três tabelas de cópia ou
    mudá-las para o esquema `backup`? Não apaga nada.
  - **Recomendação:** sim para os dois.
- **D17. As famílias dos parceiros.** Quem preenche o "Grupo de produto
  (família)" dos Suppliers? Sem ele, o Book do GP e a cotação por família
  não convidam ninguém.
  - **Recomendação:** eu monto a lista dos Suppliers ativos com a família
    sugerida pelos produtos que cada um já vendeu, para você conferir.

## 8. As próximas ondas (com as respostas de 21/12/2026)

Cada onda é um PR, mesclado e conferido como manda o CLAUDE.md.

1. **A. Regra e decisões no papel:** o `CLAUDE.md` com a regra "um caminho só, dados preservados" e esta seção 0.
2. **B. Telas e caminhos que saem (código):**
   - D2, a tela do histórico em espera;
   - D3, as três limpezas;
   - D6a, o convite de book concorrente;
   - D6c, o "Pedido à agência";
   - D7a, a importação genérica e a ficha de fornecedor;
   - D7b, a ficha de compra nos pedidos novos;
   - D10, as chaves sem efeito;
   - D13a e D13b, os links e a cotação de compra das áreas fechadas;
   - D14, o preço máximo de compra e o Superplan;
   - o que nasce e é escondido em seguida, as funções que só os testes usam e os textos sem tela;
   - a volta para o Appwrite e a tela da cópia do Supabase.
3. **C. Banco, sempre com cópia antes:**
   - D5, as estratégias antigas encerradas;
   - D6a, os convites de teste;
   - D7b, as fichas de compra dos pedidos antigos;
   - D12a, as tabelas e cópias antigas, a cópia bruta das views de compra e o histórico do agendador;
   - D16b, a trava de leitura nas três cópias.
4. **D. Funções que mudam:**
   - D6b, o Designer da Wellmix como agência no bolsão;
   - D11, a configuração do e-mail com os modelos e a chave desligada;
   - D17, a família dos parceiros pelo Sankhya, se existir lá.
5. **E em diante. Os padrões P1 a P17:** um componente padrão para cada um, aplicado no portal inteiro, com o teste de regra. A ordem: P15 a P17 e P3 (tabelas), P4 e P10 (cabeçalho e Voltar), P7 (chat por linha), P1, P2 e P13, P5, P6, P8, P9, P11, P12 e P14.
6. **Documentos:**
   - a regra que vale no alto de cada documento;
   - os documentos obrigatórios reescritos;
   - o `CLAUDE.md` enxuto.
