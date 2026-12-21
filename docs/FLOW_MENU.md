# Menu por blocos do mapa e contadores de trabalho

Pedido do dono (14/11/2026): o menu lateral segue os blocos do mapa do processo (repositório `attilasm/wellmix-presentation`, aba Mapa) para o analista ver onde tem trabalho esperando por ele. Cada passo do menu tem uma bolinha com quantas pendências esperam ação ali, vermelha quando alguma já passou do prazo.

## Estrutura

> **21/12/2026 (docs/LIMPEZA_GO_LIVE.md, D6a, D6c e D7b):** o convite de book concorrente saiu (sem a aba Convites na Pre-order nem as linhas de convite nas Consultas do fornecedor; o book na Linha do tempo não tem mais o passo "Convites de book"); o "Pedido à agência" saiu do passo Arte (o briefing fica só na Seleção, o recado vai pela conversa); a ficha de compra do pedido saiu (não nasce na Preparação, sem a tela `/app/orders/<id>/purchase-sheet`, que leva ao pedido, nem a pendência "Fazer a programação de compra"). O que fala deles abaixo é o histórico.
>
> **27/11/2026 (docs/QUOTATION.md, seção 9):** o bloco "Cotação" passou a se chamar **Backlog** e o item da cotação, **Consulta**; no menu do fornecedor, **Consultas** juntou as solicitações, os convites e as cotações de compra, o `/app/orders` saiu (o passo Pedidos fica no bloco Pedido) e a Conta corrente ficou abaixo das Pendências, oculta até as Configurações ligarem.
>
> **22/11/2026 (docs/QUOTATION.md):** o bloco "Produto novo" passou a se chamar **Cotação**, com Overview, **Entrada** (Book, Reposição e Encomendas, que abre e fecha), Seleção de itens, Estratégia de compra e **Cotação**, que juntou Convites de book, Cotação de compra e Negociações num item só. A tabela abaixo descreve o bloco como era até então.

| Bloco (mapa)        | Itens                                                                                                                                                                                                                  |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Produto novo (Book) | Overview, Books, Seleção de itens, Convites de book, Encomendas (B14), Estratégia de compra (B10?), Reposição (B10), Cotação de compra (B13), Negociações (solicitações ao fornecedor, com a amostragem)               |
| Pedido              | Overview, Pedidos, Contrato, Certificação, Embalagem (antes Material de arte, 17/12/2026), Artwork pronto, Financeiro (o passo do sinal, 18/12/2026); a Revisão saiu do menu em 18/12/2026 (dono; `MENU_HIDDEN`, a tela `/app/reviews` segue pelo endereço, pelas Pendências e pelos atalhos)                                                                                                               |
| Produção            | Overview (`/app/production`), Pré-produção, Inspeção, Amostra, Produção, Booking (marítima), Logística, Carregamento, Documentos de carga, Embarque                                                                    |
| Entrega             | Overview, LPCO, Presença de carga, Canal cinza ou vermelho, Logística, Nota fiscal, Entrega, Retorno, Armazenagem; Containers, Fretes e Tarifário seguem no fim                                                        |
| Vendas              | Estoque, Amostras, Ofertas, Venda, Carteira e atendimento (`/app/portfolio`, 18/11/2026), Painel comercial (`/app/portfolio/panel`) e Plano de ação Trade (`/app/portfolio/plan`, 19/11/2026; docs/TRADE_COMERCIAL.md) |
| Financeiro          | Financeiro, Contas a pagar, Fluxo de caixa (saiu de Painéis), Acordos e comissões, Multas                                                                                                                              |
| Painéis             | Painel do dono, Painéis por área, Painel de SLA (só leitura, sem contador)                                                                                                                                             |
| Cadastros           | Clientes, Produtos, Materiais, Famílias (Categoria; no lugar de Linhas desde 03/12/2026, docs/PARTNER_FAMILIES.md, "Regras pela Família"), Grupos de produto, Cód. da Linha e Layouts de embalagem                     |

Fixos embaixo: Configurações, **Integração Sankhya** (só o administrador; item próprio desde 02/12/2026, docs/SETTINGS.md), **Equipe Acessos e Parceiros** e Auditoria. Em Cadastros entrou também **Formas de pagamento** (só o administrador, 02/12/2026). Parceiros saiu de Cadastros (dono, 15/11/2026) e virou uma seção de Equipe Acessos e Parceiros; veja "Equipe Acessos e Parceiros" abaixo.

Mensagens e Notificações saíram do menu de todos os papéis; ficam no cabeçalho, com o contador de não lidas. O Superplan saiu de Painéis e virou atalho em Configurações; em 24/11/2026 a tela saiu de vez (decisão do dono), e os preços vêm da API de preço do Sankhya (docs/BOOKING.md, "Previsão de preço do item"). Fora ela, nenhuma tela ou rota foi removida.

## Equipe Acessos e Parceiros

Pedido do dono (15/11/2026): a área de Parceiros (antes Cadastros → Parceiros) entrou na área de Equipe, que passou a se chamar **Equipe Acessos e Parceiros** no menu e no título.

- **Equipe Externa** (dono, 17/11/2026; docs/EQUIPE_ACESSOS.md): a seção Parceiros passou a se chamar Equipe Externa, no mesmo endereço (`/app/parties`), com a lista nova (Nome | Tipo | Situação | Login de Acesso | País | E-mail, filtro em cada coluna, busca em toda a tabela e o painel de logins de cada parceiro).
- **Duas telas** (dono, 17/11/2026; docs/EQUIPE_ACESSOS.md, seção 7): **Equipe Interna** (`/app/team`) e **Equipe Externa** (`/app/parties`), no padrão de abas da área (`src/components/team-area-nav.tsx`). Dentro da Equipe Interna, as seções de sempre (`src/app/app/team/_components/team-header.tsx`): Equipe; **Cargos, áreas e funções** (Cargos, Áreas e Funções e acessos); **Famílias e divisões** (antes Linhas e divisões; a divisão é da família desde 03/12/2026) (`/app/team?tab=team|positions|areas|functions|lines`). Antes, as seções ficavam todas na barra da área: Equipe, Áreas e Cargos (16/11/2026; docs/ACCESS.md, "Áreas e cargos da equipe"), Funções e acessos, Linha de produto e divisão e **Parceiros** (`/app/parties`).
- **Abas da Equipe Externa** (desde 17/11/2026): Cadastros e **Tipos e acessos** (com Tipos de parceiro e Perfis de login e telas dentro; docs/EQUIPE_ACESSOS.md, seção 5). Antes, **Abas de Parceiros**: dentro da seção Parceiros, as três de sempre: Cadastros (`/app/parties`), Tipos de parceiro (`/app/parties/types`) e Acessos externos (`/app/parties/access`). As telas, os filtros, as ações e os dados não mudaram.
- **Endereços**: não mudaram. Os links antigos (`/app/parties` com os filtros `?type=…&q=…`, `/types`, `/access` com os painéis, `/app/parties/<id>`, `/app/parties/new`, `/app/customers` e `/app/suppliers`) continuam abrindo a mesma tela, sem redirecionamento.
- **Sem clientes** (dono, 15/11/2026): a lista de Parceiros não mostra clientes, nem em "Todos os tipos", e o filtro não tem mais a opção Clientes (veja "Cadastros → Clientes" abaixo).
- **Permissões**: as mesmas.
  - Equipe, Funções e acessos e Linha de produto e divisão: quem abre Equipe (o administrador).
  - Parceiros (Cadastros e Tipos de parceiro): quem abre Parceiros (administrador, Comprador, Catálogo, diretorias e quem recebeu a tela).
  - Acessos externos: só o administrador.
  - Cada login vê no menu e na área só as seções que já abria. As páginas e as ações conferem de novo.
- **Menu**: um item só no rodapé, "Equipe Acessos e Parceiros".
  - Para quem abre Equipe, ele leva à Equipe; para quem só abre Parceiros, direto a Parceiros.
  - Acende nas telas de Equipe e de Parceiros (`NavLink.match`), e o "Voltar" sem tela anterior continua levando a Parceiros.
  - Quem não abre nenhuma das duas não vê o item.

## Cadastros → Clientes

Pedido do dono (15/11/2026): os clientes saíram de Equipe Acessos e Parceiros → Parceiros → Cadastros e ganharam a página própria em Cadastros.

- **Página**: `/app/customers`, a tela Clientes que já existia (só clientes; antes fora do menu, com o link no subtítulo de Parceiros). Tem a busca (nome, CNPJ, telefone, e-mail, cidade), o filtro Ativos/Inativos/Todos, a operação em lote e a exportação, a conta de cada cliente (só para quem vê valores) e os atalhos de cada linha (nova solicitação, ficha, editar o cadastro, conversa).
- **Vindo de Parceiros**: o Login de acesso de cada cliente (os logins ativos, com o link para o quadro de acesso do cadastro, `/app/parties/<id>#access`), embaixo do nome para a tabela seguir cabendo em 1366 px, e o botão Importar CSV.
- **Ficha e cadastro**: a ficha (`/app/customers/<id>`) tem a conta e os logins; o cadastro tem a edição, o RCA e o quadro de acesso. Desde 17/11/2026 o cadastro é `/app/customers/<id>/edit` e o novo cliente `/app/customers/new` (docs/EQUIPE_ACESSOS.md, seção 6); os endereços de antes (`/app/parties/<id>` e `/app/parties/new?type=customer`) levam para lá.
- **Cadastro em abas e logins só no Editar** (dono, 06/12/2026; docs/EQUIPE_ACESSOS.md, seção 6.1): o cadastro (`/app/customers/<id>/edit`, o mesmo do parceiro) tem as abas Cadastro, Acesso, Modalidade, Sourcing e as do tipo, com um Salvar fixo no pé que grava todas; os logins (gerar, desativar, reativar e alterar o e-mail) ficam só na aba Acesso do cadastro. A ficha (`/app/customers/<id>?tab=info`) mostra os logins só para consulta, com "Gerenciar logins no Editar".
- **Parceiros**: sem clientes na lista, nem em "Todos os tipos". O filtro não tem mais Clientes e o subtítulo não leva mais à lista de clientes. Fornecedores e os demais tipos seguem lá, com as três abas.
- **Endereço antigo**: `/app/parties?type=customer` leva a `/app/customers`.
  - Leva junto a busca (`q`) e a ordem por nome (`sort=name` ou `-name`), a única coluna que existe nas duas listas.
  - O tipo e a página não vão, porque não existem lá.
- **Permissões**: as de antes. Clientes aparece em Cadastros e abre para quem abre Parceiros: administrador, Comprador, Catálogo, diretorias e quem recebeu a tela. Os valores continuam só para quem vê valores.
- **Dados**: nada mudou. Os mesmos cadastros (`parties` do tipo cliente), IDs, RCA, logins, solicitações e pedidos. O seletor de cliente (`/api/parties/search`) e a Nova solicitação seguem iguais.
- **Menu**: Clientes acende na lista e na ficha do cliente; o item Equipe Acessos e Parceiros deixou de acender em `/app/customers`. No cadastro do cliente (`/app/parties/<id>`, o mesmo de todos os parceiros), o menu acende Equipe Acessos e Parceiros.
- **Uma informação por coluna** (dono, 06/12/2026; regra 1 de "Tabelas dos passos"): a lista (a mesma de Fornecedores, `src/app/app/_party-accounts/list.tsx`) passou de Cliente | Telefone | Pedidos para Nome | CNPJ/CPF | Cidade | Modalidade | Situação | Logins (só Clientes) | Telefone | E-mail | Pedidos | Pedidos em aberto | Solicitações em aberto, com "—" no vazio; os valores ficam como estavam. A caixa e o Nome ficam fixos na rolagem (`pinnedColumns`), a ordem é sempre no servidor e há um filtro por coluna, como em Parceiros (Nome, CNPJ, Cidade e E-mail "contém", Modalidade e Situação = as pílulas; `?name=&taxId=&city=&email=&mode=`), por cima da busca `q`; os cartões somam só o que ficou. Na ficha, a tabela de vendas separa Entrega | Etapa atual. Em Condições de pagamento, Parcelas | Total % | Juros a.m. A exportação CSV leva os mesmos filtros (`src/app/app/_party-accounts/filters.ts`).

## Telas

- **Overview do bloco** (`/app/flow/<bloco>`; o da Produção é `/app/production`): à esquerda, a linha do tempo vertical dos passos na ordem do mapa, com quantas esperam ação, quantas atrasaram e há quantos dias (média e a mais antiga); à direita, a tabela com os casos do passo escolhido (`?step=…`) e o atalho para resolver.
- **Tela do passo** (`/app/flow/<bloco>/<passo>`): os casos do passo, com o prazo, há quantos dias chegaram, filtros de prazo (`?due=overdue|today|week`) e o botão Resolver, que leva à tela focada do pedido quando ela existe (Die Cut, documento do pedido, documentos de embarque, amostras, fotos reais) ou ao ponto do pedido onde se faz. Desde 14/11/2026 a tela é só a lista na Certificação e na Arte (todos os logins) e em todos os passos para a Wellmix; os cartões abaixo ("Resolver aqui", itens de etapa e produção) ficam para os parceiros nos outros passos deles (ver "Arte no mesmo padrão e as outras telas só com a lista para a Wellmix").
- **Resolver aqui** (na tela do passo): para cada pedido com caso aberto no passo (até 15), o mesmo cartão de passos do detalhe do pedido, só com os passos deste ponto do mapa: Certificação (memorial, selo e arte com o selo), Booking, Logística (container na fábrica e vazio), Carregamento (carregado e lacrado), Documentos de carga (draft BL, invoice e packing, BL), Embarque (container no porto e rastreio), Amostra (retirada, envios, devolução), Presença de carga (presença, numerário, DI, CE Mercante, CI), Canal e Nota fiscal (DANFE). Mesmas regras e Server Actions do pedido; a ação volta para a tela do passo (`returnTo`, só `/app/flow/<bloco>/<passo>`). O detalhe do pedido continua com tudo.
- **Itens de etapa e produção na tela do passo** (segunda parte, 14/11/2026): os itens de etapa do pedido que caem no passo, pedido a pedido, com o mesmo formulário do detalhe do pedido (`RequirementForm`): arte, validação (com a arte enviada para abrir) e arte final com o selo em Arte; o certificado em Certificação; medidas, ficha e assinatura nos passos deles. Só aparecem os itens que o login pode fazer agora (mesma regra do pedido, com a do responsável por login nas quatro tarefas da Preparação). Em Produção → Produção, o cartão de produção com dados, ETD e follow 5/15/25; em Produção → Inspeção, a agenda e a inspeção por SKU com a correção do fornecedor; em Pedido → Arte, as não conformidades da arte (correção da agência e revisão da Wellmix). As Server Actions de requisito, produção, arte e embarque aceitam `returnTo` (só `/app/flow/<bloco>/<passo>`, `flowReturnTo` em `src/app/app/actions/helpers.ts`) e voltam para a tela do passo.
- **Terceira parte** (14/11/2026):
  - **Itens com tela e ação próprias** não ganham o formulário comum na tela do passo (o envio comum recusa): o documento do pedido e as assinaturas (documento do pedido), o pedido de amostras e a ficha de compra. No lugar, o botão para a tela deles (`ownScreenOf` em `src/components/flow-step-forms.tsx`). O pedido mínimo e o prazo têm o campo na própria tela do passo desde que o quadro Die Cut saiu (dono, 17/12/2026; seção "O quadro Die Cut saiu").
  - **Recebimento no CD** em Entrega: Armazenagem (descarga, lacre, fotos, checklist e contagem por SKU) e Retorno (RIC, devolução do container e fechamento), com o cartão de recebimento do pedido dividido em duas partes (`sections`). Os casos saem dos recebimentos abertos de pedidos já entregues no CD (ou com a descarga começada): falta descarga ou contagem, Armazenagem; senão, Retorno. Contam no menu, mas não são pendências: a tela Pendências e a bolinha dela não mudam (`flowReceivingCasesFor` em `src/lib/services/flow.ts`, só para a Wellmix com a tela Containers).
- **Quarta parte** (14/11/2026):
  - **Pré-produção** ganha casos: pedido em andamento com o sinal ao fornecedor pago (item `down_payment` concluído) e a produção sem ETD. A tela mostra a parte "dados e ETD" do cartão de produção; salvar o ETD tira o caso. Contam no menu, fora das Pendências (`flowPreProductionCasesFor`, Wellmix com a tela Produção).
  - **Produção → Logística** traz o frete marítimo do pedido (pedir às companhias e as respostas), para os pedidos com caso no passo. O pedido de frete aceita `returnTo` e volta para a tela do passo.
- **Quinta parte** (14/11/2026): o **relatório da inspeção** (medidas × comprado, fotos, decisão da revisão, divergências) saiu do detalhe do pedido para um componente próprio (`src/components/inspection-result-card.tsx`) e aparece também em Produção → Inspeção, ao lado da agenda e da decisão por SKU, para todo pedido com caso no passo (inclusive o item "inspeção aprovada pela Wellmix" da etapa). O caminho principal aprova o SKU nessa tela.
- Passos que já tinham tela (Books, Seleção, Convites de book, Encomendas, Negociações, Pedidos, Revisão, Estoque) abrem a tela de sempre, com o contador.
- Todos os passos do menu têm fonte de pendência (LPCO, Amostras e Ofertas desde 14/11/2026).

## Abas da tela do passo (14/11/2026)

- **Pendências** (padrão): o que espera ação do login no passo, como acima.
- **Todos no passo** (`?tab=all`, só a Wellmix): todos os pedidos que estão no passo agora, de qualquer responsável, com o fornecedor, a etapa do pedido, o que está aberto no passo e há quantos dias; o link abre o detalhe do pedido. **Pedido novo com o que falta no Cadastro** (dono, 24/11/2026, opção 1, depois do pedido #10000002, que sumia do bloco Pedido): o pedido no marco Pedido novo aparece também em Pedido > Pedidos quando o que falta é a ficha mestre ou a aprovação do cadastro (Cadastros → Produtos); a linha diz "Cadastros → Produtos: …" e o "Ver" abre o pedido. A pendência e o contador do menu continuam só em Cadastros → Produtos, sem contar duas vezes (`milestoneHomeStep` em `src/lib/milestones.ts`, `orderFlowEntries` em `src/lib/services/flow-contribution.ts`, `SUMMARY_VERSION` 21). **Linha fina** (dono, 24/11/2026, "tá horrível essa linha gigante"): o que está aberto fica numa linha só, com o passo de origem uma vez ("Cadastros → Produtos: NCM validado, Ficha mestre completa, …"), os itens sem o nome do produto e o repetido como "×2"; o "ver mais" mostra o resumo inteiro e os produtos, e o "ver menos" recolhe (`openSummary` em `src/lib/flow-open-summary.ts`, com o `ClampText` de uma linha). O fornecedor, a forma de pagamento, o grupo econômico e o cliente também ficam numa linha, com o "ver mais" no que não cabe (`OrderTermsTds` com `compact`, só nesta tabela). Fonte (`flowAllFor` em `src/lib/services/flow.ts`, leitura sob demanda, fora do menu):
  - itens não concluídos dos marcos em andamento (ou travados), no passo do item (fase 5g: pelo passo gravado no item e pela linha do marco, `openMilestoneItems`; antes, as etapas em andamento);
  - passos do embarque, da origem, da certificação e das amostras prontos e não concluídos (`openImportStepKeys` em `src/lib/services/import-flow.ts`): embarque, origem e amostras só com o contrato concluído e, sem conta corrente com o fornecedor, o sinal pago (dono, 15/11/2026; `shipmentStepsOpen`, docs/MILESTONES.md; antes, a situação "Inspeção" em diante); certificação só com ela começada; amostras só com elas pedidas;
  - recebimentos abertos (Armazenagem e Retorno) e a pré-produção, os mesmos casos do menu;
  - produção em andamento: pedido com ETD, da pré-produção até o booking começar (fase 5e: pelos marcos; antes, a etapa de inspeção).
- O Overview do bloco mostra, em cada passo da linha do tempo, quantos pedidos estão nele ("N no passo"), além das pendências. Passos com tela de antes (Books, Pedidos, Revisão, Estoque) listam na própria tela.

## Encomendas e Reposição (15/11/2026)

Compra por demanda (docs/PURCHASE_DEMAND.md): dois passos novos no bloco Produto novo, antes de Negociações.

- **Encomendas** (`new-product/demands`, tela `/app/requests`, a de solicitações, que saiu de MENU_HIDDEN): a encomenda do cliente (B14) pelas quatro portas, com etiqueta e filtro de tipo (encomenda ou reposição) e a porta de entrada (vitrine, cliente, vendedor, operador). **A lista só mostra o que ainda é encomenda** (dono, 16/11/2026): o que já virou pedido sai da lista, dos contadores e do filtro "Viraram pedido" e segue de Pedido em diante (`/app/orders`); as canceladas e excluídas ficam em "Ver canceladas e excluídas". A exportação CSV segue a mesma regra e o mesmo filtro de tipo. A tela lê do banco só as encomendas em andamento (`src/lib/services/request-list-data.ts`), não o histórico inteiro. Botão **+ Adicionar** → TS - Trading Sales (docs/REQUEST_SCREENS.md). Contador: a pendência `new_request` ("Encomenda nova"). O cliente vê a mesma tela, só com as dele, como "Encomendas" no menu "Meus pedidos".
  - **Tabela da Wellmix** (dono, 16/11/2026):
    - **Ordem das colunas**: Foto → Pedido → Produtos → Quantidade → Cliente → Situação → Próximo passo → Prazo de resposta, Analista e Data.
    - **Cada linha mostra o pedido inteiro**, calculado por pedido em `requestComposition` (`src/lib/request-composition.ts`). Com pedido, valem os itens do pedido (`order_items`, cada pedido uma vez). Sem pedido, vale o produto da solicitação. No lote, entra a soma das solicitações.
    - **Foto**: uma miniatura por produto diferente, com a primeira foto real do cadastro; produto sem foto mostra a inicial. Cabem até 4 no quadrado, com "+N" na última quando há mais. Com um produto só, aparecem a foto dele e a galeria dele, sem o número de fotos no canto. O clique abre a galeria com a foto de cada produto (até 12).
    - **Produtos**: o início do nome de cada um. Todos aparecem; depois de 6, "+N produtos" abre o resto.
    - **Quantidade**: a soma das peças. un, pcs, pç e peças somam juntas; outra unidade fica à parte.
    - **Desempenho**: itens, produtos e fotos são lidos só para as linhas da página (50 na lista grande), com `listColumns`. A lista inteira tem ~16 mil pedidos e ~185 mil itens.
    - **Ordenação**:
      - **Lista grande** (mais de 200 linhas, ordem no servidor): ordenar por Produtos e Quantidade continua pela solicitação.
      - **Lista filtrada** (até 200 linhas): a ordem segue o que a tela mostra, com o total do pedido.
    - **Cliente**: a visão dele continua como era.
- **Reposição** (`new-product/replenishment`, tela `/app/replenishment`): a fila do Planner, com o botão "+ Adicionar" (abre a tela Venda como compra para estoque com a origem reposição; ação `replenishment.open`; docs/REQUEST_SCREENS.md seção 7) e a recompra do pós-venda. A fila mostra só as reposições que ainda esperam a compra; a que virou pedido sai dela (dono, 16/11/2026). Contador: a pendência `replenishment_request`.
- "Cotações" (os convites de book) passou a se chamar **Convites de book**: a tela, a rota e o atalho continuam; a cotação de preço é a Cotação de compra (B13, PR 4).
- O link "Solicitações" que ficava no bloco Vendas (fora do menu) saiu: as encomendas estão no Produto novo.
- **Estratégia de compra** (`new-product/strategy`, tela `/app/purchase-strategy`, 15/11/2026): a fila do Comprador com reposições e encomendas, a aprovação da Diretoria de compras e o pedido de compra direto. Contadores: `purchase_strategy`, `purchase_strategy_approve` e `purchase_strategy_order`.
  - **Por produto** (dono, 18/11/2026; docs/PURCHASE_DEMAND.md, "Estratégia de Compra por produto"): logo depois de Encomendas no menu, com a tela própria `purchaseStrategy` na Gestão de telas (nasce aberta para quem abre as cotações). A encomenda entra pelo "Enviar para cotação" de Encomendas; cada produto escolhe cotar com a última compra, cotar com outros parceiros ou o pedido direto; resumo, confirmação e o resultado por destinatário (`/app/purchase-strategy/sends/[id]`) com "Tentar de novo". Contador a mais: `purchase_strategy_send` (envio com parceiro sem receber).
- **Cotação de compra** (`new-product/purchase-quotes`, tela `/app/purchase-quotes`, 15/11/2026): as cotações abertas pelo sistema, o quadro comparativo, a escolha, a aprovação e o que fazer sem resposta. Contadores: `purchase_quote_choose`, `purchase_quote_empty` e `purchase_quote_approve`; o fornecedor tem "Cotações de compra" no menu dele e a pendência `purchase_quote_answer`.

## "Todos no passo" paginado (15/11/2026)

- Com o histórico do Sankhya são milhares de pedidos em alguns passos (4.974 em Pedidos), e a tela do passo estourava a memória lendo etapas e itens de todos. Agora a contagem da aba vem da contribuição de cada pedido (`order_summaries.kpi.f`) e a aba "Todos no passo" lê só os 50 pedidos da página (`?tab=all&page=N`, `flowStepEntities`): os em andamento primeiro, depois o histórico em espera, cada grupo pelo número.
- Sem os resumos em uso, ou num passo fora de Pedido, Produção e Entrega, a lista vem das tabelas sem o histórico em espera (que não tem pendência).
- **Busca em todo o passo** (dono, 17/11/2026): a aba tem a busca dela (`?tab=all&q=…`, ao digitar), pelo nº do pedido, fornecedor, cliente e produto, em todos os pedidos do passo antes de dividir em páginas (`flowStepEntities` com `q`; o texto de cada pedido vem de `order_summaries.facts`, só as chaves `supplier`, `customer` e `product`, e, sem os resumos, do número e do cadastro). A tabela da Wellmix ficou sem a busca e as páginas de 15 dela, que só olhavam os 50 da página; o parceiro, que vê a lista inteira dele, segue com a tabela de sempre. A aba mostra "N de M pedido(s) do passo" e as páginas guardam a busca.

## O pedido na tela do passo (14/11/2026)

A visão é do passo e das necessidades operacionais dele, não do pedido inteiro (a visão do pedido, com entidades e linha do tempo, é outra frente). Abrir um pedido de dentro de um passo leva a `/app/flow/<bloco>/<passo>/<pedido>` (só a Wellmix; os parceiros seguem no detalhe do pedido):

- os itens de etapa do passo para esse pedido, de qualquer etapa, feitos e abertos (quem enviou, quando, o arquivo ou o valor; o formulário onde ainda dá para agir; o atalho para a tela própria do contrato, das amostras, do Die Cut e da ficha);
- os passos do embarque, da origem, da certificação e das amostras do passo (cartão de passos, com os feitos);
- o cartão do passo: produção (Pré-produção, Produção, Inspeção, com o relatório na Inspeção), recebimento (Armazenagem, Retorno), artes (Arte), frete marítimo (Logística).
- **Pedidos** (o passo em que o pedido é criado) tem tela própria em `/app/flow/order/orders` (o menu "Pedidos" leva a ela; a lista `/app/orders` continua, com link na tela). O pedido nesse passo mostra só a criação: resumo, itens, programação de compra (pai e filhos) e os itens da criação (confirmação, número do ERP, ficha).
- "Todos no passo" e o "Resolver" das pendências abrem o pedido na tela do passo; as telas focadas que já existem (Die Cut, documento do pedido, documentos do embarque, amostras, fotos reais) seguem diretas. As ações voltam para o pedido no passo (`flowReturnTo` aceita `/app/flow/<bloco>/<passo>/<pedido>`).
- O detalhe do pedido (`/app/orders/[id]`) não mudou nesta frente.

## Criar pedido (14/11/2026)

- A encomenda do cliente entra por `/app/requests/new`. Com a lista `/app/requests` fora do menu (MENU_HIDDEN), o botão **+ Criar pedido** fica no cabeçalho do Overview do bloco Pedido (`/app/flow/order`), e da lista `/app/orders`. Até 18/11/2026 ficava também no passo Pedidos (`/app/flow/order/orders`); o dono pediu para tirar de lá.
- Aparece para quem cria: a Wellmix e o cliente, com a tela de solicitações liberada (`canCreateOrder`). Fornecedor e parceiros da operação não veem.
- O cliente tem também o link "Criar pedido" no grupo "Meus pedidos" do menu.

## Pedido → Certificação: só a lista, uma linha por produto (14/11/2026)

Pedido do dono (com a foto da tela no login admin): os cartões dos pedidos embaixo da tabela repetiam os itens que já estavam na lista.

- A tela do passo (`/app/flow/order/certification`) é só a lista: as abas Pendências e Todos no passo, os filtros de prazo e os contadores continuam; os cartões por pedido embaixo (itens de etapa e passos da certificação) saíram desta tela (`isListOnlyStep` em `src/lib/flow.ts`). Os outros passos seguem com os cartões.
- Uma linha por produto: o certificado é de cada produto, então a pendência de etapa que junta vários produtos do pedido vira uma linha para cada um, só com o item daquele produto (`splitByProduct` e `casesInStep`). O contador do menu, os filtros, a aba Pendências e o Overview contam as mesmas linhas (`countByStep`). A aba Todos no passo segue com uma linha por pedido.
- O "Resolver" da linha abre o pedido no passo já no produto: `/app/flow/order/certification/<pedido>?item=<item do pedido>` (`productOfCase`, `orderInStepHref`). Ali aparece só o item daquele produto, com o envio da foto ou do arquivo para quem pode enviar (a mesma regra de antes: etapa aberta, `canSubmitRequirement` e o responsável por login) e o link "Ver tudo do pedido neste passo". O envio volta ao mesmo produto (`flowReturnTo` aceita `?item=` só depois do pedido, com o mesmo formato de identificador). Produto que não é do pedido mostra o aviso e tudo do passo; pedido de outra empresa não abre.
- As linhas do pedido inteiro (memorial, laudo, registro, selo, arte com o selo) abrem o pedido no passo, no quadro do passo (a mesma âncora do link da pendência).
- No celular, a tabela dos casos rola de lado e a coluna do "Resolver" fica fixa à direita, sempre à vista (em todos os passos e no Overview; `FlowCases`).

## Arte no mesmo padrão e as outras telas só com a lista para a Wellmix (14/11/2026)

Pedido do dono: em Pedido → Arte, a mesma simplificação da Certificação; depois, "em outras telas também, semelhantemente, no acesso dos ADMs e gestores". Padrão escolhido pelo dono para o "Resolver": o pedido no passo, já no produto (o mesmo da Certificação).

- **Arte**, para todos os logins, igual à Certificação: só a lista, uma linha por produto (arte, validação e arte final do produto; `PER_PRODUCT_STEPS` e `LIST_ONLY_STEPS` em `src/lib/flow.ts`) e o "Resolver" em `/app/flow/order/art/<pedido>?item=<item do pedido>`, com os botões da tarefa (foto e arquivo; aprovar e reprovar na validação) para quem pode agir. O menu, as abas, os filtros e o Overview contam as linhas (confirmado pelo dono). A não conformidade da arte abre o pedido no passo, com o cartão Artes.
- **Wellmix nos outros passos** (administradores e operadores; `listOnlyFor`): toda tela de passo é só a lista, sem os cartões por pedido embaixo (itens de etapa, produção, inspeção, frete, recebimento e os passos do embarque e da certificação). O "Resolver" abre o pedido no passo (ou a tela focada, quando existe: Die Cut, documento do pedido, documentos do embarque, amostras, fotos reais), onde ficam os mesmos cartões e formulários; as ações voltam para o pedido no passo. Nesses passos, uma linha por pendência, como antes. Exceção: Vendas → Amostras e Ofertas seguem com o registro de a quem foi oferecido e o histórico embaixo da lista, porque esse registro só existe ali (não repete a lista).
- **Parceiros** nos outros passos deles (fornecedor na Inspeção, nos Documentos de carga etc.): os cartões continuam na tela do passo, como antes.
- **No pedido no passo, só o que dá para fazer agora**: a tarefa que espera outra diz o que falta, como no detalhe do pedido, sem os botões (a validação espera a arte; a arte final, a validação e o certificado; a aprovação da arte do pedido antigo, a arte; `stepWaiting` em `src/lib/requirement-waiting.ts`, a mesma regra do detalhe). Antes, os botões apareciam e o servidor recusava.
- `FlowArtworkWork` (as não conformidades da arte na tela do passo) saiu: a Arte é só a lista para todos, e o cartão Artes segue no pedido no passo e no detalhe do pedido.

## Overview pelos pedidos e visão do pedido entre os blocos (14/11/2026)

Pedido do dono: o Overview de Pedido, Produção e Entrega (só a Wellmix) passa a mostrar os pedidos do bloco, e não só as pendências.

- **KPIs no topo** (`data-flow-kpis`): pedidos no bloco, atrasados no bloco, completude média do bloco, completude geral média e as pendências (com o pedido há mais tempo no bloco).
- **Linha do tempo geral** (`data-flow-general`): os três blocos (Pedido → Produção → Entrega) com quantos pedidos estão em cada um, a completude média do bloco e os atrasados; o bloco aberto em cor, os outros em cinza; cada um leva ao Overview dele.
- **Passos à esquerda**: o número grande é quantos pedidos estão no passo; as pendências, os atrasos e os dias ficam embaixo, em letra menor. "Todos os passos" no topo mostra o bloco inteiro (padrão).
- **Tabela dos pedidos** (`FlowEntities`, `src/components/flow-entities.tsx`): pedido, fornecedor, passos (na visão do bloco inteiro), etapa, há quantos dias está no bloco, atraso, % do bloco e % geral; os atrasados primeiro, até 500 linhas. Com um passo escolhido, as pendências dele aparecem embaixo, como antes.
- **Visão do pedido** (`OrderProgressCard`, `src/components/order-progress-card.tsx`, no topo do detalhe do pedido para a Wellmix; o Overview abre com `?from=<bloco>#order-progress`): a viagem inteira do pedido, com a completude geral; o bloco de onde veio em cor, com os marcos dele (situação, %, prazo, conclusão e atraso; atributo `data-order-progress-milestone`, e `data-order-progress-stage` com a mesma chave) e o relatório de atraso (atraso agora e marcos concluídos depois do prazo); os outros blocos em cinza com o percentual. Sem `from`, o foco é o bloco atual do pedido. Desde 27/11/2026 (dono), os marcos e o relatório de cada bloco ficam recolhidos: um clique no bloco mostra os dele logo abaixo (`data-order-progress-detail`), outro clique recolhe (`src/components/order-progress-blocks.tsx`); o clique não muda mais o foco nem o endereço.
- **Regra** (`src/lib/flow-progress.ts`, pura; fase 5g: pelos 16 marcos, não mais pelas etapas): cada marco cai no bloco dele (Pedido: Pedido novo a Sinal; Produção: Pré-produção a Embarque; Entrega: Desembaraço a Entrega e recebimento). Marco concluído vale 100%, em andamento ou travado o andamento das subtarefas dele (até 99%), aguardando 0%; o marco que não se aplica ao pedido não entra. O bloco é a média dos marcos dele; o geral, a média de todos. Atraso pelo prazo gravado (`order_milestones.dueAt`): marco aberto com o prazo vencido (dias desde o prazo) e marco concluído depois do prazo.
- **Leitura** (indicadores prontos, 14/11/2026): os números do topo, da linha do tempo geral e de cada passo vêm de uma linha só (`kpi_snapshots`, chave "flow"); a lista do bloco sai da contribuição de cada pedido guardada no resumo (`order_summaries.kpi.f`). Sem os resumos em uso, tudo é somado das tabelas pela mesma regra. Ver docs/RESUMOS.md, "Indicadores prontos do Overview dos blocos".
- **Produto novo** (segunda parte, 14/11/2026, pedido do dono): as entidades são os **books** e as **solicitações ao fornecedor** (`newProductEntities` em `src/lib/services/flow.ts`).
  - Book em preenchimento ou rascunho: passo Books; fechado ou em andamento: Seleção de itens; com convite de book concorrente aberto: também Convites de book (o atraso é o do convite vencido). Completude pela situação: em preenchimento 10%, rascunho 25%, fechado 50%, em andamento 75%, concluído 100%.
  - Solicitação aberta ou respondida, ou aprovada com a amostra ainda não aprovada e sem pedido: Negociações. Completude: aberta 25%, respondida 50%, aprovada 70%, amostra enviada 85%, amostra aprovada 100%. Atraso: o SLA da negociação (Configurações) vencido, em dias (o que passou já conta 1). A solicitação com vários produtos (mesmo `batchId`) é uma linha só, com a média.
  - % geral: sem pedido, a mesma do bloco; com pedidos que nasceram das solicitações, o Produto novo vale como um bloco ao lado dos três do pedido (`overallOf`).
  - A tela do book (`/app/booking/lots/[id]`) e a da solicitação (`/app/supplier-requests/[id]`) ganham, para a Wellmix, o cartão **Linha do tempo** (`EntityTimelineCard`, `src/lib/services/entity-timeline.ts`): os passos do Produto novo em cor, com a situação e o atraso, e Pedido, Produção e Entrega em cinza com o percentual dos pedidos dela.
  - A linha do tempo geral do Overview passa a ter os quatro blocos.
- Os logins de fora da Wellmix seguem com o Overview das pendências.
- **Marco atual na tabela do Overview** (fase 4d, 15/11/2026; docs/MILESTONES.md): nos blocos Pedido, Produção e Entrega, a coluna "Marco atual" mostra "N. Marco" (pelo resumo, `facts.m`, ou pela situação) no lugar do nome da etapa; o Produto novo continua com a situação do book ou da solicitação.
- **Histórico do Sankhya em espera** (14/11/2026, decisão do dono): os pedidos da carga do histórico (`held`) aparecem na situação real, nos passos em que têm atividade, como os outros, com o selo "Histórico" na tabela; o indicador "Do histórico (sem avisos)" e o "N do histórico" em cada bloco e passo dizem quantos são. Sem avisos; o quadro à parte das Pendências saiu em 21/12/2026 (docs/SANKHYA.md).

## Ações paradas por perfil na Linha do tempo geral (dono, 10/12/2026)

Pedido do dono: "no Backlog precisamos saber quantas ações estão paradas em cada perfil (ex.: Despachante, GP, Supplier)".

- No Overview (`/app/flow/new-product` e os outros blocos), o quadro do **Backlog** da Linha do tempo geral ganhou a lista "Ações paradas por perfil" (`data-flow-profiles`): cada perfil com pendências no bloco, quantas, quantas atrasadas e há quantos dias está parada a mais antiga, das com mais atrasadas às com menos.
- Perfil = os mesmos da Visão por perfil (docs/PROFILE_VIEW.md): as funções da equipe (Gerente de produto, Comprador, Cadastro…) e os perfis de fora (Fornecedor/Supplier, Trading, Factory, GP, Despachante…). A conta de cada perfil é a das Pendências de quem tem o perfil: o login "lente" (`buildViewUser`) com os casos do menu dos passos do bloco (`flowCasesFor`, `casesInStep`). Uma pendência que duas funções podem fazer conta nas duas.
- "Só o administrador": o que nenhuma função da equipe recebe (ex.: criar o login do Supplier).
- No Backlog conta também o NCM a classificar do book (Mesa do NCM, `/app/ncm-items`) e da encomenda (`/app/requests/<id>/ncm`), que o menu põe em Cadastros (`profileBlocksOf`).
- Indicador pronto (docs/RESUMOS.md): `kpi_snapshots`, chave `flow-profiles`, vale 10 minutos; vencido, a tela mostra o último ("Contado às…") e a conta é refeita depois da resposta (`src/lib/services/flow-profiles.ts`, tela `src/components/flow-profile-list.tsx`).

Ajustes do dono (11/12/2026; valem por cima):

- A lista aparece nos quatro quadros: Backlog, Pedido, Produção e Entrega.
- **Cada ação conta num perfil só da equipe.** Primeiro o dono pelo processo (`processOwner`): book em rascunho com o Gerente de produto (também o importado pelo administrador); da Seleção de itens em diante (Estratégia, Consulta, Criar pedido) com o Comprador, quando ele recebe a ação; Cadastrar produto sempre com Compras (Comprador); reposição com o Planner (mapa B10); encomenda do cliente com Vendas (mapa B14). Senão, a função mais baixa que recebe a ação (`FUNCTION_PRECEDENCE`: Designer, Qualidade, Comex interno, Cadastro, Comprador, Gerente de produto, Planner, Vendas, Financeiro, funções criadas no painel, Diretoria de compras, Diretoria executiva); a diretoria só fica com o que só ela faz (as aprovações). "Só o administrador" fica com o que nenhuma função recebe.
- A pendência de etapa que junta itens conta um por item (`splitItems`): cada item tem o seu responsável.
- O NCM do book conta **por item**, não pelo grupo de parecidos da pendência (`caseWeight`).
- Os perfis de fora contam as Pendências deles (o mesmo item pode estar com a Wellmix e com o parceiro quando cada um tem a sua parte).

## Parceiros nos passos (14/11/2026)

Os parceiros (fornecedor, agência, certificadora, despachante, comex, agente de carga, companhia marítima, transportador e agência de marketing) ganham no menu os passos deles no mapa, por bloco, com o contador do que espera ação deles (`PARTNER_FLOW_STEPS` em `src/lib/flow.ts`, tirado de quem faz, valida e vê cada passo do embarque e da certificação e do responsável de cada etapa do pedido). O grupo com as telas do papel (bookings, pedidos, fretes, conta corrente, multas) continua embaixo. O cliente e o jurídico não mudam.

| Parceiro             | Passos                                                                                                                                                                       |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fornecedor           | Pedidos (ficha e medidas), Material de arte, Contrato, Pré-produção e Produção (desde 08/12/2026), Inspeção, Amostra, Logística, Carregamento, Documentos de carga, Embarque |
| Agência              | Certificação (arte com o selo), Arte                                                                                                                                         |
| Certificadora        | Certificação                                                                                                                                                                 |
| Despachante          | Documentos de carga, Presença de carga                                                                                                                                       |
| Comex                | Certificação, Logística, Carregamento, Documentos de carga, Embarque, Presença de carga, Canal, Nota fiscal                                                                  |
| Agente de carga      | Booking, Logística, Carregamento, Documentos de carga, Embarque, Presença de carga, Canal, Nota fiscal                                                                       |
| Companhia marítima   | Embarque                                                                                                                                                                     |
| Transportador        | Logística, Entrega                                                                                                                                                           |
| Agência de marketing | Amostra                                                                                                                                                                      |

- A tela do passo do parceiro tem as duas abas: Pendências (o que espera ação dele) e Todos no passo (os pedidos dele no passo, só com o que é dele: itens de etapa do papel ou que ele pode fazer e os passos que ele vê; sem a coluna do fornecedor; `flowPartnerAllFor`).
- O pedido no passo abre para o parceiro só nos passos dele e só nos pedidos dele (`canViewOrder`): os itens do papel, os passos que ele vê, o cartão de produção só para o fornecedor do pedido, sem o fornecedor e o cliente no cabeçalho. Recebimento, relatório da inspeção, frete e a criação do pedido seguem só da Wellmix. Passo que não é do parceiro não abre (404).
- Sem Overview para os parceiros. O detalhe do pedido (`/app/orders/[id]`) continua como estava para eles.
- **Meus books no alto** (dono, 21/11/2026, com o print do menu do fornecedor): para quem tem o grupo **Meus books** (o fornecedor e os parceiros que lançam book; no fornecedor: Convites de book, Solicitações ao fornecedor, Cotações de compra, Pedidos e Conta corrente), ele fica logo abaixo das Pendências, acima de Pedido e Produção. Os outros parceiros continuam com o grupo "Pedidos" no fim (`navFor` em `src/lib/nav.ts`).

## LPCO, Amostras e Ofertas (14/11/2026)

- **Entrega → LPCO** (mapa E5, E5?): passo novo do embarque, `lpco` (`IMPORT_STEPS`): o comex registra o pedido da licença (número e arquivo) e a Wellmix marca deferida ou indeferida. Só no pedido com produto cujo NCM começa por um dos prefixos de Configurações → "NCMs que exigem LPCO" (`lpcoNcmPrefixes`; vazio, em nenhum pedido). A regra é `lpcoApplies` / `lpcoOrderIds` em `src/lib/services/import-flow.ts`; `stepApplies` recebe o resultado (sem ele, o LPCO não aparece). Não segura a presença de carga (passo sem dependente). Também no menu do comex. O resumo do pedido subiu para a versão 11 (o LPCO entra na contribuição do Overview).
- **Vendas → Amostras** (E23): a amostra que chegou ao Brasil (recebida e conferida no show room, passo `samples_brazil_received`; antes de 14/11/2026 contava o envio, `samples_brazil`) e ainda não foi oferecida. A tela tem a lista das ofertas registradas; o registro de a quem foi oferecida fica só no pedido no passo (desde 08/12/2026, decisão 5 da seção "Decisões do dono sobre os passos parados").
- **Vendas → Ofertas** (V2): o produto com a venda ativada (foto real aprovada pelo marketing, R5, `real_media` aprovada) e ainda não oferecido, com o mesmo registro.
- As ofertas ficam na tabela nova `sales_offers` (tipo amostra ou produto, pedido, produto, a quem, observação, quem e quando); `recordSalesOfferAction` (só a Wellmix, com a tela Produtos). Os casos contam no menu, fora das Pendências (`flowSalesCasesFor`). Limpar dados de teste apagava as ofertas (a limpeza saiu em 21/12/2026, decisão D3 do dono, docs/LIMPEZA_GO_LIVE.md).

## De onde vem o contador

- As mesmas pendências da tela Pendências (`pendingTasksFor` + `tasksForFunctions`: o operador vê só as das funções dele), lidas uma vez por página (`flowTasksFor`, cache do React). Só leitura; nada novo no banco. A bolinha de Pendências é o total.
- Cada pendência cai no passo de onde vem (`flowStepsOf` em `src/lib/flow.ts`): pelo item da etapa (arte, certificado, die cut, assinatura, inspeção…), pelo passo do embarque e da importação (`stepKey`) ou pelo tipo. A pendência de etapa que junta itens de passos diferentes conta uma vez em cada um. Mensagem a responder não entra (fica no cabeçalho).
- Grupo fechado mostra a soma dos itens; com o menu recolhido, um ponto. Vermelho quando alguma atrasou.

## Balões do menu: o que espera cada login (dono, 07/12/2026)

Pedido do dono: "na tela do supplier, quando ele tem atividades em aberto não estão aparecendo os balões no menu do sidebar indicando quantos itens ele tem para resolver (ex.: em Consultas). Em Consultas também não aparecem as pendências do lado da Wellmix. Vale a pena varrer o sistema todo."

Regra: todo item do menu que leva a uma tela onde o login tem algo a fazer mostra o balão com quantos itens esperam por ele, pela regra das Pendências (de quem é a vez, docs/TURNS.md). O balão sai de duas fontes (layout, `src/app/app/layout.tsx`):

1. **Item com passo do fluxo** (`step` em `src/lib/nav.ts`): os casos do passo (`countByStep`), como antes.
2. **Item sem passo** (as telas próprias dos parceiros e do cliente): o caso que não caiu em nenhum passo à vista no menu do login conta no item que acende na tela onde ele se resolve (o atalho do caso, `isActiveLink`), o primeiro na ordem do menu (`looseCounts`, `src/lib/nav-badges.ts`). Nenhum caso fica sem balão por falta de passo no menu, e nenhum conta duas vezes. Mensagens e Notificações seguem com as não lidas; "/app" (Pendências) segue com o total.

Casos novos do menu, fora das Pendências (como o recebimento no CD; `src/lib/services/flow.ts`): `partner_book_preparing` e `book_draft` (`flowBookCasesFor`) e `inquiry_order` (`flowInquiryOrderCasesFor`). Leem as tabelas uma vez por página (cache do React), com os filtros da Visão por perfil (`partyFilter`, `ownsParty`, `ownsUser`). Área fora da fase do go-live: o item não aparece, então não há balão.

| Item do menu                                                                                  | Quem                                                                                                          | O que conta                                                                                                                                                                                                                                                                                            | Antes → agora                         |
| --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------- |
| Pendências (`/app`, `/app/tasks`)                                                             | todos                                                                                                         | o total das Pendências                                                                                                                                                                                                                                                                                 | igual                                 |
| Backlog → Entrada → Book                                                                      | Wellmix                                                                                                       | Supplier de book sem login (administrador), sourcing; **book em rascunho a fechar**: o do login (quem importou) e, para quem supervisiona os books, o que o parceiro enviou sem dono                                                                                                                   | só os dois primeiros → com o rascunho |
| Backlog → Entrada → Reposição / Encomendas                                                    | Wellmix                                                                                                       | reposição e encomenda a enviar para cotação; venda sem login do cliente (administrador)                                                                                                                                                                                                                | igual                                 |
| Backlog → Seleção de itens                                                                    | Wellmix                                                                                                       | itens não trabalhados dos books travados para o login                                                                                                                                                                                                                                                  | igual                                 |
| Backlog → Estratégia de compra                                                                | Comprador, Diretoria de compras                                                                               | escolher, aprovar, enviar                                                                                                                                                                                                                                                                              | igual                                 |
| Backlog → Consulta                                                                            | Wellmix                                                                                                       | decidir a resposta do fornecedor (`supplierRequest.decide`), validar a amostragem (`sampling.validate`), escolher/aprovar a cotação de compra; **criar o pedido da consulta** (todos os itens decididos e os aprovados cadastrados, `inquiryOrderSummary(...).canOrder`, quem gera o pedido de compra) | sem o "Criar pedido" → com ele        |
| Backlog → Cadastrar produto                                                                   | quem abre a tela                                                                                              | produto aprovado a cadastrar                                                                                                                                                                                                                                                                           | igual                                 |
| Pedido, Produção, Entrega, Vendas, Financeiro, Cadastros → Produtos                           | Wellmix                                                                                                       | os passos, como antes                                                                                                                                                                                                                                                                                  | igual                                 |
| Containers, Fretes, Tarifário, Contas a pagar, Materiais, Configurações e os outros sem passo | Wellmix                                                                                                       | o caso sem passo à vista que se resolve na tela                                                                                                                                                                                                                                                        | sem balão → pelo lugar                |
| Meus books → Books                                                                            | Supplier/Trading, Factory, Fornecedor com a tela                                                              | **books que a empresa lançou e ainda preenche** (falta enviar para a Wellmix)                                                                                                                                                                                                                          | sem balão → com                       |
| Meus books → Consultas                                                                        | Supplier/Trading, Factory, Fornecedor                                                                         | convites de book, solicitações com a vez dele (responder, contraproposta, amostragem) e cotações de compra a responder (passo Cotação)                                                                                                                                                                 | sem balão → com                       |
| Conta corrente                                                                                | fornecedor (com a chave ligada)                                                                               | pagamento da Wellmix a confirmar                                                                                                                                                                                                                                                                       | sem balão → com                       |
| Pedido, Produção, Entrega (passos do parceiro)                                                | fornecedor, agência, OCP, despachante, comex, agente de carga, marítima, transportadora, agência de marketing | os passos, como antes                                                                                                                                                                                                                                                                                  | igual                                 |
| Pedidos (`/app/orders`)                                                                       | parceiros sem o passo Pedidos, cliente                                                                        | o caso de pedido que não está num passo do menu dele (ex.: avaliar a compra, confirmar o recebimento)                                                                                                                                                                                                  | sem balão → com                       |
| Fretes                                                                                        | companhia marítima                                                                                            | frete a informar                                                                                                                                                                                                                                                                                       | sem balão → com                       |
| NCM dos itens                                                                                 | despachante                                                                                                   | NCM a classificar                                                                                                                                                                                                                                                                                      | sem balão → com                       |
| Encomendas                                                                                    | cliente                                                                                                       | confirmar o pedido (venda aguardando o cliente)                                                                                                                                                                                                                                                        | sem balão → com                       |
| Painéis, Explorar, Multas, Tarifário do parceiro                                              | —                                                                                                             | nada espera ação ali                                                                                                                                                                                                                                                                                   | sem balão                             |

Testes: `tests/unit/menu-badges.test.ts` (passos, `looseCounts` por papel e os casos novos lidos do banco) e `tests/e2e/menu-badges.spec.ts` (a Wellmix manda a consulta e o Supplier vê o balão em Consultas; ele responde e a Wellmix vê o balão em Consulta).

## Próximas etapas (divisão das telas que juntam muitas atividades)

O detalhe do pedido (`/app/orders/[id]`) concentra quase todas as ações. Esta entrega já tira dele os passos do embarque, da importação, da certificação e das amostras (seção "Resolver aqui") e leva os demais casos à tela focada quando ela existe (Die Cut, documento do pedido, documentos de embarque, fotos reais). A segunda parte trouxe as raias de arte e as linhas de requisito (arte, validação, arte final, certificado), a inspeção dos SKUs, o follow da produção e as não conformidades da arte. A divisão segue por blocos, uma entrega por vez, sem remover o detalhe do pedido: as ações de cada passo passam a aparecer também na tela do passo (Arte, Certificação, Inspeção, Documentos de carga, Presença de carga…), reaproveitando os mesmos componentes e Server Actions.

Código: `src/lib/flow.ts` (blocos, passos e classificação), `src/lib/services/flow.ts`, `src/components/flow-overview.tsx`, `src/components/flow-cases.tsx`, `src/components/flow-order-step.tsx` (o pedido no passo), `src/components/step-actions.tsx` (peças do padrão), `src/components/step-chat-cards.tsx` (conversa do passo), `src/components/flow-step-forms.tsx` (tela própria dos itens e Vendas), `laneInputKeys` em `src/lib/purchase-lanes.ts` (arquivos que a validação e a arte final usam, no pedido e no passo), `src/app/app/flow/`, textos em `src/i18n/modules/flow.ts`. Testes: `tests/unit/flow-menu.test.ts`, `tests/unit/flow-certification.test.ts` (linhas por produto na Certificação e na Arte, `listOnlyFor`), `tests/unit/nav.test.ts`, `tests/e2e/production-screen.spec.ts` e o caminho principal (`tests/e2e/happy-path.spec.ts`: a Wellmix valida a arte reenviada pelo "Resolver" da Arte, no pedido no passo já no produto, e abre a pré-produção, a inspeção (com a aprovação do SKU) e a armazenagem pelo "Resolver" das telas só com a lista).

## Subtítulo dos passos sem os códigos do mapa (dono, 18/11/2026)

O subtítulo de cada tela de passo (`flow.help.*`, em pt, en e zh) não mostra mais os códigos do mapa de processo (como "(B13)" ou "(R3, R4?, R10)"): o subtítulo aparece também para o fornecedor e os parceiros. Os códigos seguem em `docs/MAPA_PROCESSO.md` e nos comentários do código. `tests/unit/flow-menu.test.ts` confere que nenhum subtítulo volta a ter código.

## Pedido, depois produto (dono, 05/12/2026)

Pedido do dono: "não estamos respeitando os padrões de visão no nível de pedido e depois produto para resolver produto a produto. Veja como as coisas são feitas em consultas". Nos passos **Material de arte**, **Arte** e **Certificação** (os que têm itens por produto, `<item>__<item do pedido>`; `STEP_PRODUCT_LANES` em `src/lib/step-products.ts`):

1. **Lista do passo, aba Pendências:** uma linha por pedido (`StepOrdersTable`, `src/components/step-orders-table.tsx`), na tabela padrão de pedidos como a Consulta: Nº e Fornecedor fixos à esquerda, as colunas padrão (docs/ORDER_TABLES.md; o fornecedor já está fixo) e, no fim, as do passo: **Produtos** (com algo para quem vê / do pedido no passo), o andamento de cada item do passo (feitos/total, ex.: Die cut 1/3), **O que falta** para quem vê e **Há**. O parceiro vê Nº, Situação, Prazo e as colunas do passo. Pendência sem pedido fica embaixo, na lista de sempre. A aba e o menu continuam contando as pendências (uma por produto).
2. **Pedido no passo:** a tabela **Produtos do pedido neste passo** (`StepProductsTable`): Foto, Nº e Produto fixos, com quem está, prazo, cada item do passo numa coluna (Concluído, A fazer, Pendente, Aguarda, Devolvido) e a situação; a lista dos itens embaixo fica só com os do pedido inteiro quando há mais de um produto.
3. **Produto:** `?item=` abre só os itens daquele produto, com o cabeçalho "Produto n: nome" e a conversa do item do pedido (`ChatOpenButton`). (Histórico até 17/12/2026, quando o quadro saiu; seção "O quadro Die Cut saiu".) Em Material de arte, a tela Die Cut (`/app/orders/<id>/die-cut`) tem a mesma tabela no alto e `?item=` mostra só o quadro daquele produto. Lista e produto separados (dono, 17/12/2026): sem `?item=`, com mais de um produto, a tela Die Cut mostra só a tabela (sem os quadros embaixo); o Nº, o nome e o ícone da última coluna abrem o produto (`?item=`), que mostra só o quadro dele (die-cut, foto em alta, pedido mínimo e prazo), sem a tabela, com "← Voltar aos produtos do pedido". Com um produto só, o quadro dele direto. A pendência do Die Cut do fornecedor (uma por produto) leva os itens dela e conta em **Material de arte** no menu e na aba Pendências do passo (dono, 17/12/2026; sem os itens, caía em Pedidos, pelo passo da etapa do pedido); os atalhos do Die Cut (a pendência, o "Abrir o quadro Die Cut" do pedido mínimo e do prazo, e a volta do envio, das fotos e da confirmação, também no erro) abrem o produto (`dieCutHref` com `?item=`).

O "Todos no passo" segue na tabela padrão de pedidos de sempre (`FlowAll`).

### Passo Embalagem (dono, 17/12/2026)

Pedido do dono na tela `/app/flow/order/art-material/<pedido>`:

1. **Nome.** O passo e o marco "Material de arte" passaram a se chamar **Embalagem** (en "Packaging", zh "包装"): no menu, nas Pendências, na Linha do tempo, nos marcos do pedido e nas telas, pelas chaves `flow.step.order.art-material` e `milestone.art-material`; a aprovação do Comprador virou "Embalagem aprovada pelo Comprador" (`req.approval_art_material`, que vale também para os itens já gravados) e a ação de Funções e acessos, "Aprovar a embalagem (Comprador)". O endereço (`art-material`), as chaves dos itens e dos marcos e o quadro Die Cut não mudaram. Nenhum texto gravado no banco tinha o nome antigo (conferido em 17/12/2026).
2. **Histórico do passo** na coluna da direita, acima da conversa: é o da seção "Editar e limpar o que já foi feito; histórico do passo", que entrou no mesmo dia para todos os passos (no pedido, os eventos de todos os produtos, com o nome do produto no rótulo do item; no produto aberto, só os dele). O preenchimento em massa aparece nele produto a produto (um "Enviou" por produto).
3. **Preenchimento em massa** na tabela "Produtos do pedido neste passo" (o quadro Die Cut, onde também havia, saiu do portal no mesmo dia; `src/lib/step-bulk-fill.ts`, `src/lib/services/step-bulk-fill.ts`, `bulkFillStepAction`, `src/components/step-bulk-fill.tsx`): uma caixa de marcar em cada linha (e "Marcar todos" no cabeçalho) e, no alto de cada coluna que quem vê tem a fazer (Die cut, Foto em alta, Pedido mínimo, Prazo de produção), o botão **Preencher**, que abre a caixa com o número ou a foto (a faca também em arquivo, PDF ou AI). O valor vale para os produtos marcados, cada um pelo envio do item de sempre (`submitRequirement`: quem pode, a raia, o marco liberado, os avisos); desde o mesmo dia (item 8) também os já preenchidos ganham o valor novo. O arquivo sobe uma vez e cada produto ganha o seu documento com o mesmo arquivo (`shareDocumentFile`); excluir de um produto só tira o arquivo do armazenamento quando nenhum outro usa (`fileKeyTaken` no `clearRequirementDocument` e no `removeDieCutPhoto`). A tela volta com o resultado (preenchidos, os que ficaram de fora e falhas, `?bulk=` e `?bulkError=`).
4. **Como este passo anda** com a completude: no alto, o % do passo inteiro (itens feitos de todos os produtos sobre o total, só os do passo) e, em cada cartão, o % daquela parte; os cartões dividem a largura toda do bloco (`StepFlowBar`). Vale para Embalagem, Arte e Certificação, que usam o mesmo bloco.
5. **Foto da linha para o fornecedor.** As fotos do cadastro do produto que veio do book são internas e o fornecedor não as abre (regra de sempre, que continua), então a foto da linha aparecia quebrada. Na tabela dos produtos do passo (`stepProductRows`, também na Arte e na Certificação) a linha do fornecedor usa a foto do item do book da solicitação dele, a mesma da Consulta, que ele abre (`supplierSeesRequestPhoto`); sem ela, só uma foto do cadastro marcada como pública e, sem nenhuma, o espaço vazio. O cartão do fabricante e a imagem do prompt nunca vão para a linha de quem é de fora (`PARTNER_HIDDEN_PHOTO_KINDS`). As outras tabelas com a foto do produto para o fornecedor (relatório de inspeção, produção, página do pedido) seguem como estavam.
6. **Baixar o contrato** (dono, 17/12/2026, no mesmo dia): no bloco do alto ("Pedido #… em Embalagem"), abaixo de "Voltar a Embalagem", o contrato gerado do pedido em **PDF** e em **Excel**, os mesmos do passo Contrato (`/api/orders/<id>/purchase-order` e `/xlsx`), para quem abre a tela e o documento do pedido: a Wellmix e o fornecedor do pedido (o Excel passou a aceitar o fornecedor do pedido; docs/ORDER_SIGNATURE.md, 2f). Aqui só se baixa: a assinatura e o envio do contrato assinado ficam no passo Contrato. Só no pedido de compra (`CONTRACT_DOWNLOAD_STEPS` em `flow-order-step.tsx`).
7. **Foto Marketing na linha** (dono, 17/12/2026, segunda rodada): a foto da linha da tabela dos produtos do passo é a "Foto Marketing", a arte de cada variação que subiu na Seleção de itens (`supplier_requests.variant.artDocumentId`, a mesma da coluna "Foto Marketing" da Consulta), para a Wellmix e o fornecedor do pedido, que a abrem (`canOpenRequestFile`). Sem ela, a regra do item 5. A mesma foto vai no PDF e no Excel do contrato (docs/ORDER_SIGNATURE.md, 2e).
8. **O que foi preenchido embaixo do "Concluído"** e **o massivo nas concluídas** (mesma rodada): cada célula concluída mostra o que foi preenchido, a foto em miniatura (a galeria do portal, as fotos do item com a principal primeiro), o link do arquivo que não é foto (a faca em PDF) ou o texto (o número do pedido mínimo e do prazo); `stepProductRows` com `cellValueOf` (o mesmo padrão do "Já feito"). O "Preencher" também pega as células concluídas que quem vê pode refazer (a regra do "Editar" do "Já feito", `mayRedo`), e o valor novo (ou o arquivo novo, como a versão principal) fica no lugar; fica de fora só o marcado que não é de quem envia ou que não está liberado.

Testes: `tests/unit/packaging-step.test.ts` e `tests/unit/packaging-contract.test.ts`.

### Tabelas dos passos: pedido, ações e conversa (dono, 05/12/2026)

Pedido do dono: "varredura completa no portal para deixarmos de ter tabelas mal estruturadas" (Certificação, Inspeção, Embarque, Presença de carga, Logística, Nota fiscal), com a Consulta como inspiração. Vale para **todo passo** do menu:

1. **Uma informação por coluna.** Nada de nome, situação, quem enviou e data na mesma célula: cada dado tem a sua coluna, com "—" quando não há.
2. **Nível 1, lista do passo:** uma linha por pedido em todo passo (`StepOrdersTable`), não só nos passos por produto. Nos passos sem itens por produto, as colunas do passo são **Para você** (quantos itens do pedido esperam quem vê) e **Próxima ação** (o primeiro deles). Pendência sem pedido segue na lista de sempre, com **O que espera** e **Detalhe** em colunas separadas (`FlowCases`). Na aba "Todos no passo" (`FlowAll`), o aberto virou três colunas: **Abertos no passo**, **Próximo item aberto** e **Produtos**.
3. **Nível 2, pedido no passo** (correção do dono, 05/12/2026: "se a ação é no nível do pedido e não dos produtos, não temos nível 2; o nível 3 vira o nível 2, o de todas as ações do pedido naquele passo"): sem tabela de itens e sem o `?req=`/`?imp=`. A página é o quadro **Ações deste passo**, guiado:
   - só aparece a ação que já pode ser feita, na ordem do Mapa (`src/lib/step-sequence.ts`: `STEP_SEQUENCE` com os pré-requisitos, por exemplo BL → Embarque, nº do processo → documentos e custo previsto, documentos → liberação → custo real, entrega → recebimento confirmado; `sequenceOrder`, `pendingBefore`); o que espera outra ação fica num aviso "mais N ações aparecem depois que as anteriores forem feitas";
   - cada ação aberta mostra o que é, **Quem faz** (o papel do item; nos passos de importação, quem faz e quem valida), se é opcional, o motivo da recusa e o formulário certo dela (enviar, informar, validar ou recusar) ou "Aguardando <quem>"; quando a Wellmix registra pelo papel de outra empresa, a linha diz "você registra no lugar dela";
   - o que já foi feito vai para a tabela **Já feito** (Ação, Informado, Quem fez, Em), uma informação por coluna;
   - na coluna da direita, a conversa do passo (ver a regra 6).
     Vale para os itens de etapa (`FlowOrderStep`, `guidedActions`), para os passos do embarque, da origem e da certificação (`ImportFlowCard` com `guided`) e para os cartões da Produção, do Recebimento, do Frete e da agenda da certificação. Nos passos por produto (Material de arte, Arte, Certificação por produto), o nível 2 é a tabela dos produtos e o nível 3 o produto sozinho (`?item=`).
4. **Foto na primeira coluna** em toda tabela de produtos: na tabela dos produtos do passo, no relatório de inspeção, nos SKUs da Produção, na conferência do Recebimento, nos itens do container e no Estoque.
5. **Todos os lados iguais** (dono, 05/12/2026): a lista do passo é só a lista para todos, da Wellmix e de fora (`listOnlyFor` sempre verdadeiro); os cartões por pedido embaixo da lista saíram (`FlowRequirementWork`, `FlowProductionWork`, `FlowReceivingWork`, `FlowFreightWork`, `FlowStepWork`). O parceiro abre o pedido pela linha e trabalha no pedido no passo, como a Wellmix.
6. **A conversa é das partes do passo e do assunto da tela** (dono, 05/12/2026: "os chats direcionados aos interessados no passo… se o passo é sobre o pedido, o chat também deve ser sobre o pedido, neste passo, e não deve poder selecionar um produto"):
   - as partes de cada passo vêm do Mapa (`STEP_PARTIES` em `src/components/order-step-chat.tsx`, quem faz, aprova ou é consultado): Embarque = marítima e fornecedor; Reserva = marítima e agente de carga; Documentos da carga = fornecedor, marítima, agente e despachante; LPCO, Presença de carga e Canal = despachante e comex; Logística e Entrega = transportadora (e cliente na entrega); Certificação = OCP e agência; Arte = só a agência; os passos de produção = fornecedor;
   - para a Wellmix, uma conversa por parte na coluna da direita (`stepChatCards`, `src/components/step-chat-cards.tsx`), presa àquela empresa e ao assunto da tela (`lock`): no passo do pedido, o pedido (sem a lista dos produtos para escolher); no produto aberto, aquele produto. A mensagem já começa com o nome do passo ("Embarque: ");
   - parte que o pedido ainda não tem: o aviso "Este pedido ainda não tem <parte> vinculada" e, para a Wellmix, o campo para vincular ali mesmo (`assignPartnerAction`, que volta para a tela do passo); sem nenhum parceiro daquele tipo cadastrado, o aviso para cadastrar em Parceiros;
   - quem é de fora conversa só com a Wellmix, sobre o pedido ou o produto da tela.

O detalhe do pedido (`/app/orders/<id>`) usa o `ImportFlowCard` sem o guiado: a tabela do pedido inteiro com as colunas separadas e a ação numa coluna própria.

### O quadro Die Cut saiu (dono, 17/12/2026)

Pedido do dono, na tela do produto em Embalagem com os itens ainda por fazer: "O 'Prazo de produção confirmado (dias)' não tem campo para preencher, apenas um botão que leva para outra tela (/app/orders/<id>/die-cut) que deve ser removida definitivamente do portal". E: "à medida que sobe uma foto ou preenche algo, passa a figurar imediatamente na tabela 'Já feito'".

- **O pedido mínimo e o prazo** têm o campo de número na própria tela do passo (`ownScreenOf` não os leva mais a outra tela), já preenchido com o combinado na consulta (`negotiatedTerms`, como fazia o quadro): quem envia confere e envia. Editar também abre o campo ali (o valor de antes fica no histórico do passo). O aviso à Wellmix sai do envio de cada item (`afterDieCutItem`): quando o produto fica completo (com o de antes, se saiu diferente do negociado) e, como no quadro, quando o pedido mínimo ou o prazo mudam depois de completo.
- **A tela `/app/orders/<id>/die-cut` saiu do portal**, com o formulário do quadro (`DieCutTerms`, `actions/die-cut-step.ts`). O "+" das fotos a mais por item (pedido do dono de 14/11/2026) passou para a linha da faca e da foto em alta no "Já feito" (`addStepPhotosAction`, `data-step-done-add`); as fotos já acrescentadas seguem no item e aparecem na miniatura. Tirar uma foto só, das várias do item, ficou sem botão (Limpar tira todas; Editar troca a principal). O endereço antigo só leva à tela do pedido no passo (no mesmo produto, `?item=`), para os avisos e e-mails já enviados não darem erro. Os atalhos (`dieCutHref`: a pendência "Die Cut" do fornecedor, o botão da página do pedido, agora "Abrir a Embalagem", os avisos) abrem a tela do passo.
- **O que se envia vai na hora para o "Já feito"**: cada envio (foto, arquivo ou número) volta para a mesma tela, e o item sai das ações abertas e aparece na tabela "Já feito" (com a miniatura); a recusa aparece no alto da tela (`data-flow-order-error`), não some mais em silêncio.

### Editar e limpar o que já foi feito; histórico do passo (dono, 17/12/2026)

Pedido do dono, na tela do produto em Material de arte (vale para todo pedido no passo, dos dois lados):

1. **Foto em miniatura no "Já feito".** Na coluna Informado, a imagem enviada aparece como a miniatura dos produtos do portal (`PhotoGallery`): tocar abre a galeria com todas as fotos do item, a principal primeiro (as do "+" do Die Cut também). Arquivo que não é imagem (o PDF da faca) segue com o link do nome e da versão, com a miniatura das fotos do item ao lado (`data-step-done-file`).
2. **Coluna Ações** (`StepDoneTable`, campo `actions`; `src/components/step-done-actions.tsx`), só para quem ainda pode refazer a ação, pelas mesmas regras do envio (quem pode enviar, a raia, o marco liberado: o item obrigatório já feito só se refaz enquanto os marcos que dependem do dele não começaram):
   - **Editar** (lápis): abre o formulário da própria ação numa caixa, com o que foi informado; o valor novo substitui o atual e o arquivo novo vira a versão seguinte. O item com tela própria (o contrato, as amostras, o memorial, a ficha de compra) leva até ela; o MOQ e o prazo se editam ali mesmo. A confirmação não se edita (só se limpa). A decisão de aprovação, só a Wellmix refaz.
   - **Limpar** (lixeira, com confirmação): a ação volta para as abertas do passo, sem o valor, a observação e os arquivos dela (a foto principal e as do "+"); as aprovações que conferiam o item (a validação da arte, a aprovação do Material de arte pelo Comprador) voltam a pendentes, como no reenvio (`clearRequirement` em `src/lib/workflow/engine.ts`, `clearRequirementAction`; regras em `src/lib/requirement-clear.ts`). Não aparece: nos itens de tela própria e nos que o portal conclui sozinho (`isClearableKey`); no MOQ e no prazo que o portal fecha com o combinado na consulta (sem a reconferência das Configurações: limpos, voltariam fechados; `clearableNow`); quando um item que dependia dele já foi feito (o die cut com a arte já enviada: desfazer a arte antes; `clearImpact`, recusa `clear_dependent_done`). A tela diz "Linha limpa" (`?cleared=1`) e a recusa de qualquer ação da tela aparece no alto (`data-flow-order-error`).
3. **Histórico do passo** na coluna da direita, acima das conversas (`StepHistoryCard`, `src/lib/services/step-history.ts`, leitura em `src/lib/step-history.ts`): os eventos das ações do passo que quem vê enxerga (no produto aberto, só as dele), do mais novo ao mais antigo, no desenho da linha do tempo da Consulta: data e hora (Brasília), o lado (Wellmix, a empresa de fora ou o Portal), quem fez e o que aconteceu (Enviou, Alterou com o valor de antes riscado, Reenviou, Aprovou, Devolveu, Limpou com os arquivos que saíram, Reabriu, Concluído pelo portal, Acrescentou ou Tirou foto pelo "+" do Die Cut, que passou a ficar registrado: `requirement.photo_add`/`photo_remove`). Vem da auditoria (`audit_log`, entidade `requirement`); o resumo da ficha de compra (com o preço) não aparece. Desde o mesmo dia, também a 1ª vez de cada login na tela do passo e em cada arquivo baixado ("Acessou pela 1ª vez", "Baixou pela 1ª vez"), e as colunas "1º acesso" e "1º download" nas tabelas do passo (docs/STEP_TOUCHES.md).

### Pendências: uma informação por coluna (dono, 07/12/2026)

A rodada de Pendências aplica a regra 1 de "Tabelas dos passos" às três tabelas da tela, sem mudar o que entra na lista, a ordem, os filtros nem os links:

- **Pendências** (`/app/tasks`, `TaskItems` em `src/components/task-list.tsx`, também no início do cliente em Encomendas): **Pendência** (fixa na rolagem, `pinnedColumns`) · **Pedido** (nº, abre o pedido; "—" sem pedido) · **Situação** (Atrasada, Vence hoje, No prazo ou Sem prazo; antes o selo ficava ao lado do título) · **Detalhe** · **Tipo** (ou **Etapa** para o fornecedor e a agência) · para o fornecedor, **Com você desde** · **Há** · **Produto no sistema desde** (antes as três numa célula) · **Prazo** · **Faltam** ("vence em 3 dias", "atrasada há 2 dias"; antes abaixo da data) · os ícones de abrir e da conversa. Marcadores novos: `data-task-order`, `data-task-situation`, `data-task-left`.
- **Histórico do Sankhya em espera** (`HeldTasks`): **O que espera** · **Detalhe** (os itens, antes abaixo do título) · **Prazo**.
- **Mesa de trabalho** (`/app/tasks/desk`): **Tipo** · **Item** · **Observação** (antes juntos na célula do item) · Pedido · Fornecedor · Situação · **Prazo** só com a data (o "Atrasado" fica na Situação).

### Regras de consistência de cada tela (dono, 05/12/2026)

"As instruções do padrão têm que conter estas de consistência do que está sendo feito em cada tela, conforme a situação e realidade dela." Antes de dar uma tela de passo por pronta, conferir:

1. **O nível certo.** A ação é do pedido (BL, embarque, número do processo, NF)? Então não há tela de item nem de produto: a tela do pedido no passo é a das ações. A ação é de cada produto (die cut, arte, certificado, inspeção)? Então pedido → tabela dos produtos → produto.
2. **A conversa no mesmo nível da tela.** Tela do pedido: conversa sobre o pedido, sem escolher produto. Tela do produto: conversa sobre aquele produto, sem trocar de produto. Sempre com as partes daquele passo pelo Mapa, nunca uma empresa que não participa dele (ex.: o fornecedor não entra na Arte).
3. **Quem faz é quem o Mapa diz.** O papel de cada ação segue o R (faz) e o A (aprova) do Mapa. Quando a Wellmix lança no lugar de outra empresa (a empresa ainda não tem login ou não foi vinculada), a tela diz "você registra no lugar dela", mas o papel continua o da empresa. A aprovação do Mapa (A) é uma ação própria, depois da ação que ela aprova.
4. **A ordem e a dependência do Mapa.** Só aparece a ação cujo pré-requisito foi feito (`STEP_SEQUENCE`); as outras ficam no "mais N ações aparecem depois". Exceção: o encerramento que depende de outra tela fica à vista e travado, dizendo o que falta lá (ex.: Encerrar o recebimento com "Falta na Armazenagem").
5. **O formulário certo.** Cada ação mostra só o campo que ela pede (data, arquivo, texto, confirmar, aprovar ou devolver com o motivo), nunca um campo genérico "O que fazer".
6. **O que já foi feito sai do caminho.** Vai para a tabela "Já feito" (Ação, Informado, Quem fez, Em) ou para o histórico da tela, uma informação por coluna.
7. **Cada lado vê só o que é dele** (tabela do plano abaixo): quem é de fora vê os pedidos e as ações dele, sem as ações internas e sem os valores internos; o cliente nunca vê o preço de compra.
8. **Peças comuns.** Toda tela de passo usa `StepActions`, `StepActionBlock` e `StepDoneTable` (`src/components/step-actions.tsx`), para ser igual em todo passo.

**Embarque dos pedidos (dono, 05/12/2026: "a marítima registra, com o analista aprovando"):** a data, a chegada, o navio, o BL e o "Embarque confirmado" são da marítima (papel `shipping_line`), mesmo sem marítima vinculada (a Wellmix registra no lugar dela); depois do BL, **Aprovar o BL** (opcional) e, depois do embarque, **Aprovar o embarque** (obrigatório), do analista (`bl_approval`, `shipped_approval`, tipo aprovação; devolver volta o item para a marítima). Vale para o modelo (`src/lib/workflow/templates.ts`) e foi aplicado nos pedidos abertos em produção (os itens ainda não feitos passaram para a marítima e ganharam as duas aprovações). Vincular a marítima não muda as aprovações, e desvinculá-la não devolve o embarque para a Operação.

#### Plano da reestruturação, por lado (dono, 05/12/2026)

Cada rodada confere as telas do passo com o login de cada lado, pela Visão por perfil (docs/PROFILE_VIEW.md), antes de dar a tela por pronta:

| Lado               | Quem                                                                                              | O que precisa ver no passo                                                                                                                                                  |
| ------------------ | ------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Interno            | Analista / Operação, Comprador, GP, Marketing, Cadastro, Financeiro, Fiscal, Comex, administrador | as ações dele primeiro ("Para você"), as que ele registra no lugar de outra empresa marcadas, o que espera de fora com o nome de quem, uma conversa com cada parte do passo |
| Externo, origem    | Supplier/Trading, Factory (só com autorização), OCP/certificadora, agência                        | só os pedidos e produtos dele, só a ação dele com o formulário, sem preço de compra de outro e sem as ações internas; a conversa com a Wellmix                              |
| Externo, logística | marítima / agente de carga, despachante, transportadora                                           | o pedido no passo com as ações dele na ordem do Mapa (BL antes do embarque, documentos antes da liberação), o que já informou e a conversa com a Wellmix                    |
| Externo, cliente   | cliente                                                                                           | só o que ele decide ou acompanha (confirmação, entrega, recebimento), sem custos nem preço de compra                                                                        |

Rodadas: (1) passos de pedido: lista, ações guiadas, conversa (feito); (2) os cartões no formato antigo: Produção, Recebimento, Frete, agenda da certificação, histórico antigo da inspeção, as Amostras e Ofertas de Vendas e as tabelas de Containers, Estoque, Contas a pagar, Carteira e Financeiro (feito, 05/12/2026); (3) conferência de cada passo com cada lado da tabela acima, pela Visão, e o ajuste do que um lado vê a mais ou a menos (feito, 06/12/2026, abaixo).

**Rodada 3, o que a conferência achou e mudou (06/12/2026).** Dez pedidos de teste, um em cada etapa, abertos em todos os passos com cada perfil da Visão (as funções da equipe e os perfis de fora). Cada lado abre só os passos e os pedidos dele, sem preço de compra; a conversa de quem é de fora é só com a Wellmix. Ajustes:

- **Quem é de fora vê a aprovação da Wellmix do que é dele.** A marítima, depois de confirmar o embarque, vê "Aprovar o embarque · Aguardando Operador Wellmix" (antes o pedido parecia parado sem motivo); vale para toda aprovação (`approvalSourceOf`: BL, embarque, arte da agência).
- **Produto aberto no quadro guiado.** O nível 3 (`?item=`, Material de arte, Arte, Certificação) usava a lista antiga, sem "Quem faz"; agora é o mesmo quadro "Ações deste passo" do pedido, na ordem das raias (a validação e a arte final aparecem depois da arte).
- **Passo Pedidos** (criação): a conversa com o fornecedor na coluna da direita e a foto na primeira coluna da tabela dos itens.
- **"Quem faz" com o nome do papel** nos passos da importação e da certificação ("Comex (assessoria)", "Agente de carga", "OCP (certificação)", "Financeiro"), como nos itens de etapa; antes "comex", "financeiro" em minúsculas.
- **Documentos de carga:** o comex (gera a invoice e o packing list) entrou nas conversas do passo.
- **Cliente e fornecedor no pedido** (`requirementVisibleTo`, `src/lib/order-view.ts`): os custos da importação (custos previstos e realizados do despachante) saem para os dois; o cliente também não vê as ações internas da Wellmix nem as do fornecedor (ficha de compra, conferências). O andamento que o cliente acompanha (embarque, chegada, desembaraço, entrega) continua.
- **Visão do comex e dos outros parceiros da importação:** a regra "o parceiro é do pedido" passou pelo helper da Visão (`ownsParty` em `actsAs`); antes a Visão mostrava "Aguardando Comex" para o próprio comex.
- **Cliente vê só a situação das ações de outras empresas** (dono, 06/12/2026: "Não deve continuar vendo. Vê apenas a situação"): no pedido, as ações do despachante, do comex, da marítima e das outras empresas aparecem para o cliente só com o nome e a situação (feito, aberto), sem o arquivo, o valor informado nem quem enviou; o arquivo também fica bloqueado pelo endereço (`canAccessDocument`). As ações do próprio cliente (confirmar o recebimento) seguem completas.
- **O que a ação de quem é de fora espera.** O fornecedor no Contrato via só "Mais 1 ação aparece…"; agora vê o anterior que segura a dele ("Documento do pedido assinado pela Wellmix · Aguardando Operador Wellmix"). Vale para todo parceiro e todo passo (`pendingBefore`).
- **Contrato:** a agência (manda o documento do pedido para assinatura quando faz a arte) entrou na conversa do passo.
- **Pré-produção:** a aprovação do Planner só aparece depois dos dados da produção e do ETD do fornecedor; antes vinha acima do cartão que ela aprova.

### Quem espera o quê de quem (dono, 05/12/2026)

Pergunta do dono: "Em arte, quando entro pelo lado da Wellmix, qual a ideia de interação? Primeiro deveria acontecer o quê? Quem está esperando o quê de quem?". A ordem de cada produto na Arte:

1. **Fornecedor**: manda o die cut e a foto em alta (Material de arte). Sem aprovação: a arte do produto começa assim que o die cut dele chega; a foto em alta não segura (dono, 05/12/2026; **desde 17/12/2026 a arte espera os dois**, seção "Arte: material completo, briefing e agência").
2. **Wellmix**: escreve o briefing para a agência. Não é obrigatório e não trava ninguém (dono, 05/12/2026; desde 17/12/2026 é a vez da Wellmix na tela, depois do material e antes da arte).
3. **Agência**: faz e envia a arte.
4. **Wellmix (Marketing)**: aprova ou devolve com o comentário; devolvida, a vez volta à agência.
5. **Agência**: envia a arte final com o selo, depois do certificado (só produto com certificação).

Na tela:

- **Lista do passo:** a coluna **Próxima ação** diz, por pedido, o que cada produto espera e de quem, com a contagem ("Aguardando você · Aprovar ou devolver a arte (2)", "Aguardando agência · Fazer e enviar a arte (1)", "Aguardando fornecedor · Espera: Enviar o die cut (1)"); na Arte, sem o briefing, "Escrever o briefing para a agência" vem primeiro. O **Status** é o da primeira linha: "Aguardando você" só quando a vez é de quem vê (antes dizia "Aguardando você" em toda linha).
- **Pedido:** o quadro **Como este passo anda** (`StepFlowBar`, `src/components/step-flow-bar.tsx`) com as partes na ordem, quem faz cada uma e quantos produtos já passaram dela; na tabela dos produtos, a coluna **Agora** (`productNow`, `summarizeNow` em `src/lib/step-products.ts`: o primeiro item aberto do produto e, se ele ainda espera um item anterior, de quem é esse item).
- **Produto na Arte:** o die cut e a foto em alta do fornecedor em tamanho grande ao lado dos itens da arte.

Vale para todo pedido, também o clássico e o do Sankhya (um processo só, dono, 05/12/2026; docs/ARTWORK.md, "Um processo só"): a arte do pedido inteiro, a aprovação do fornecedor e a aprovação do material de arte pelo Comprador saíram.

### Arte: material completo, briefing e agência (dono, 17/12/2026; vale por cima)

Ao ver `/app/flow/order/art` (pedido #10000007, cópia de teste: die cut dos 18 produtos e foto em alta de um só), o dono apontou: "nem todos os itens estão com die cut e foto em alta carregados pelo fornecedor para mudar 'com quem está'"; "mesmo os que tem, aparece que agora é para fazer a arte, mas isso é o papel de uma agência e não da Wellmix"; e "no progresso desta etapa antes da Arte tem um briefing a ser feito pela Wellmix, mas pela tela não parece que estamos neste passo". A ordem de cada produto passa a ser:

1. **Fornecedor**: die cut **e** foto em alta. A arte espera os dois (`prerequisitesOf("art__<item>") = ["die_cut__<item>", "hd_photo__<item>"]`); antes (05/12/2026) só o die cut segurava. O aviso "die cut e foto em alta recebidos" sai para quem faz a arte com o último dos dois.
2. **Wellmix**: o briefing para a agência. Com o material do produto na mão e o briefing por escrever, o produto espera o briefing ("Agora": "Escrever o briefing para a agência", a vez da Wellmix; `productNow` com `briefWritten`). A arte já enviada não volta para o briefing. O envio da arte não é bloqueado pelo briefing (leitura: o briefing é a vez da Wellmix na tela; a trava do envio fica para o dono decidir).
3. **Agência**: a arte, e depois a arte final com o selo. No "Com quem está", a arte e a arte final de cada produto são sempre da agência (`laneTurnRole` em `src/lib/purchase-lanes.ts`), também no pedido ainda sem agência (gravadas com a etiqueta da Wellmix); quem pode enviar não mudou (`laneRoute`). Sem agência no pedido, a lista e a barra do passo mostram "Sem agência no pedido: designe em Parceiros do pedido" (`orderPartnersHref`). A regra vale também para o "Com quem está" do marco nas outras telas (`responsibleOfItems`) e na aba "Todos no passo".
4. **Wellmix (Marketing)**: aprova ou devolve.

Na tela: a lista do passo põe primeiro o que os produtos mais atrasados esperam, e o **Status** do pedido é o dessa linha (`summarizeNow` pela parte, `ProductNow.stage`; antes, a vez de quem vê vinha primeiro); a linha solta "Escrever o briefing" saiu (o briefing entra pelos produtos que chegaram nele). No pedido, o "Como este passo anda" marca com **Agora** a primeira parte ainda por fazer (`data-step-flow-current`) e o cartão da Arte diz "Faz: Agência".

### Pedido mínimo, conversa do produto e 1º envio do fornecedor (dono, 17/12/2026; vale por cima)

Pedido do dono, para o passo Embalagem (`/app/flow/order/art-material/<pedido>`):

1. **Sem o pedido mínimo.** "Isto já é obrigatoriamente preenchido na etapa de Book": o item `moq_confirmed` não nasce mais nos pedidos novos (nem pelo checklist da família, `laneRequirements` em `src/lib/purchase-lanes.ts`), sai da aprovação "Embalagem aprovada pelo Comprador" (`MILESTONE_APPROVALS.artMaterial.requires`), da coluna da tabela (`STEP_PRODUCT_LANES`) e do preenchimento em massa (`STEP_BULK_FILL`). No pedido antigo, o item aberto não aparece na tela e o portal o fecha sozinho (`refreshPurchaseGates`, também ao abrir o pedido no passo), com o combinado na consulta ou, sem ele, "Pedido mínimo informado no Book" (`moqVerdict`), com a reconferência das Configurações ligada ou não (ela segue só para o prazo). Nada foi apagado.
2. **Conversa do produto entre a Agência e o Supplier.** Em cada linha da tabela de produtos, ao lado de "Abrir o produto", o ícone de mensagem abre a conversa daquele produto (`ProductChatButton`, `src/components/product-chat.tsx`; serviço `src/lib/services/product-chat.ts`; tabela `product_chat_messages`, uma linha por mensagem). A Agência e o Supplier do pedido escrevem e cada um é avisado do outro (aviso só no sino, com o link do passo dele e `?chat=<item do pedido>`, que abre a conversa); a Wellmix lê tudo e escreve quando precisa (os dois lados são avisados) e não é avisada. A Agência não tem a tela da Embalagem: o mesmo ícone, com a mesma conversa, está na tabela do passo Artwork (`order/art`). Vale por cima da regra de 04/12/2026 de que a agência só fala com a Wellmix, só nesta conversa do produto; o chat do pedido segue como era. Anexos (dono, 17/12/2026, mesmo dia): o 📎 da conversa manda arquivos e fotos, uma mensagem por arquivo (o texto digitado vai com o primeiro; acima de ~3,5 MB sobe direto ao armazenamento), gravados como documento do pedido (`product_chat_messages.attachmentDocumentId`, `productChatSendFileAction`); a imagem aparece na mensagem e o arquivo abre só para a Wellmix, o Supplier e a Agência do pedido (`canAccessDocument` por `productChatDocumentOrder`). Ainda sem a tradução própria do chat (o texto passa pela tradução automática da tela).
3. **1º envio do fornecedor.** Coluna "1º envio do fornecedor" na tabela da Embalagem: a data mais antiga em que um login do fornecedor do pedido enviou ou preencheu algo da linha, pela auditoria (`requirement.submit`; refazer depois não muda a data; sem registro, a data gravada no item enviado por ele), `firstSupplierFills` em `src/lib/services/step-products.ts`.
4. **Arte só com a Embalagem 100%** (dono, 17/12/2026, mesmo dia; vale por cima da seção "Arte: material completo, briefing e agência" e do item "die cut e foto em alta do produto"): "o pedido só é liberado para a agência trabalhar na Arte final depois que todos os produtos do pedido ficam com as 3 informações concluídas". A arte de cada produto (`art__<item>`) espera o die cut, a foto em alta e o prazo de **todos** os produtos do pedido (`blockedBy` em `src/lib/purchase-lanes.ts`, os do próprio produto primeiro no "Espera:"); isso vale para a vez na tabela, as Pendências, as mesas e o envio (`lane_prerequisite`). O aviso "arte liberada" sai para cada produto quando o último dos três itens do pedido chega, uma vez só por produto, também quando o marco Arte libera junto (`notifyArtUnlockedOnce`, marca `requirement.art_unlocked` na auditoria).

### Briefing da arte na Seleção (dono, 17/12/2026; vale por cima)

Pedido do dono: "Hoje, na etapa de Embalagem, depois do fornecedor subir o die cut, foto em alta, etc. a wellmix deve carregar o briefing para ajudar a Agencia no desenvolvimento da Arte final. Vamos mover esse passo do briefing desta etapa e colocar na tela de Seleção de Itens > Seleção, logo abaixo do bloco 'Variações'". Vale por cima do item 2 da seção anterior e do item 2 da lista "Material de arte, arte e arte final":

- **Na Seleção** (`/app/booking/selection?tab=selection`): o quadro "Briefing da arte para a agência" logo abaixo do card "Variações" (`data-selection-art-brief`), gravado na escolha com o "Gravar escolha" (`selection_groups.artBrief`, texto até 8000 caracteres) e no rascunho automático da seleção (`restoreFromDraft`). Sem o campo no formulário, a escolha fica com o que tinha.
- **No passo Embalagem**: o briefing não é mais uma parte do passo. O produto com o die cut e a foto em alta vai direto para a agência (`productNow` sem `briefWritten`), e o "Como este passo anda" não tem mais a parte "Briefing" (`StepFlowBar` só a mostra quando quem chama passa `briefWritten`). A lista do passo e o "Agora" do produto também não esperam o briefing.
- **O que a agência lê**: o quadro do briefing do pedido (`ArtBriefCard`) mostra no alto "Briefing escrito na Seleção de itens", um por escolha das solicitações do pedido (pelo `variant.selectionGroupId` da solicitação ou pelo `supplierRequestId` da escolha antiga), com o produto quando se sabe (`artBriefView().selection`, `src/lib/services/art-brief.ts`). O pedido da Wellmix à agência no próprio pedido (`orders.artBrief`) saiu em 21/12/2026 (D6c): o recado vai pela conversa.
- Escolhas gravadas antes de 17/12/2026 não têm briefing; os pedidos delas mostram só o quadro do pedido.

## Página do pedido (dono, 06/12/2026)

Propostas aprovadas pelo dono ("Aprovo as duas propostas, pode seguir"): a página do pedido (`/app/orders/<id>`) só acompanha; as ações ficam nas telas dos passos.

- **Marcos só de acompanhamento.** Para a Wellmix, o fornecedor e os parceiros, a linha do tempo dos marcos virou uma tabela (`OrderMilestoneTable`, `src/components/order-milestone-table.tsx`): Nº | Marco | Situação | Andamento | Prazo | Com quem está | o link para a tela do passo. "Com quem está" e o prazo só aparecem no marco em andamento. O link vai ao passo dos itens abertos (senão ao passo do marco); o parceiro só vê o link dos passos dele. Cadastro e fiscal (NCM validado, ficha completa, aprovação do GP) não têm tela por pedido: aparecem na tela do passo Pedido novo, do mesmo marco, com o atalho para onde se resolvem (`gateHrefOf`, `src/lib/requirement-gate.ts`). Nenhum formulário de item na página do pedido para esses logins.
- **Sinal:** desde 18/12/2026 (dono), o marco tem o passo **Financeiro** (o pagamento do sinal; primeiro chamado Sinal, renomeado pelo dono no mesmo dia) no bloco Pedido, logo depois do Artwork pronto (`order/down-payment`), para a Wellmix e o Supplier: é o passo do marco no bloco (`milestoneHomeStep`), lista os pedidos com o Sinal em andamento e conta os itens do sinal (`down_payment`, `approval_down_payment`), que seguem gravados no Financeiro e contam também no contador dele (`SIGNAL_ITEM_KEYS` em `src/lib/flow.ts`). No pedido aberto no passo (`/app/flow/order/down-payment/<pedido>`, `src/components/down-payment-step.tsx`), o quadro "Pagamento ao fornecedor" da aba Financeiro do pedido (a Wellmix com o Financeiro paga por transferência, pede ao financeiro ou registra o pago com o comprovante) e "Pagamentos e comprovantes" (cada pagamento ao fornecedor com o comprovante e o "Confirmar recebimento" do Supplier, que também tem o atalho para a Conta corrente); as ações voltam para o passo (`returnTo`, `flowReturnTo`). A Wellmix sem o Financeiro vê o aviso e a aprovação. Antes, o marco não tinha tela de passo (o Financeiro é só contador); a aprovação do sinal pela Diretoria fica no quadro "Aprovação do sinal", na aba Financeiro, logo abaixo do pagamento ao fornecedor, e o link do marco leva até lá.
- **Cliente:** continua com a linha do tempo e age na própria página do pedido (confirmar o recebimento e o que mais for dele), como antes.
- **Abas no lugar de "Ver o restante do pedido":** Resumo, Produtos, Marcos, Documentos, Operação (certificação, produção, embarque e desembaraço), Financeiro, Containers, Multas e Histórico (`TabBar`, aba lembrada por pedido; o endereço com `#âncora` abre a aba onde a âncora está). Abre em Marcos para o cliente com algo a fazer, senão em Resumo.
- **Na tela do passo:** o tarifário de frete (comparativo da Wellmix e o envio da tabela da companhia marítima) saiu do pedido para os passos Booking e Embarque; os itens que o sistema confere trazem o atalho para a tela onde se resolvem (`data-requirement-gate`); as datas têm os mesmos limites do pedido (a chegada nunca antes do embarque, `dateBoundsFor`).
- **Correção:** para o fornecedor, a parte "Produção e inspeção" mostrava "Não começou" com a produção já feita; agora segue a situação dos marcos (`productionPartState`).

## Decisões do dono sobre os passos parados (08/12/2026)

A conferência dos passos parados (PR 920, `tests/e2e/parked-steps.spec.ts`) deixou um pedido de teste em Produção → Produção, Logística, Amostra, Vendas → Amostras, Ofertas e Venda e Entrega → Retorno, com as perguntas ao dono. As respostas (08/12/2026):

1. **Produção para o fornecedor** (mapa R1, forn:R). O fornecedor (Supplier/Trading/Fornecedor do pedido, `orders.supplierId`; docs/SUPPLIER_PRIMACY.md) ganhou **Produção → Pré-produção** e **Produção → Produção** no menu (`PARTNER_FLOW_STEPS.supplier`; a regra do teste "nenhum passo só da Wellmix" vale para os outros parceiros e deixa estes dois só para o fornecedor). Ele vê só os pedidos dele (`ownsParty`/`partyFilter` da Visão por perfil): nas Pendências, a pré-produção a preencher (`flowPreProductionCasesFor`, também para ele) e, em "Todos no passo", a pré-produção e a produção em andamento pela mesma regra da Wellmix (`productionFlowEntries` em `src/lib/services/flow-contribution.ts`, usada por `orderFlowEntries` e por `flowPartnerAllFor`). No pedido no passo, o mesmo formulário do cartão Produção do pedido (`ProductionCard`, `saveProductionPlanAction`): início da produção e ETD, com o motivo na mudança do ETD (histórico). A Wellmix continua vendo tudo e registra no lugar dele ("você registra no lugar dela"). O cliente não abre o passo (404). A Factory só aparece quando é o fornecedor do pedido: a autorização da Factory (book, item, produto) não dá acesso ao pedido de compra.
2. **Venda** (mapa V7/V8). A ordem de venda em rascunho ligada ao pedido de compra (`sales_orders.purchaseOrderId`) fica em **Vendas → Venda** até a entrega ser agendada com o cliente (confirmada com o dia, na agenda de entregas; docs/SALES_ORDERS.md, V8): caso `sales_sale` do menu (`flowSalesCasesFor`, fora das Pendências), uma linha por pedido de compra; a ordem sem pedido de compra fica em "Sem pedido" e abre a ordem de venda. No pedido no passo (`SalesSaleWork`), a ação **Agendar a entrega com o cliente**: o preço que faltar em cada produto (moeda antes do valor), o dia e a janela; grava e confirma a ordem pelas regras de sempre (`scheduleSalesOrderAction` → `scheduleSalesOrderDelivery`, que usa `updateSalesOrder` e `confirmSalesOrder`: reserva, Sankhya, aviso ao planner); a agendada vai para o "Já feito". Sem conversa no passo (`STEP_PARTIES["sales/sale"] = []`): o cliente da ordem de venda não é parte do pedido de compra (o cliente dele é a Wellmix). O "Avalie a compra" do pós-venda continua nas Pendências do cliente.
3. Transportadora e companhia marítima: sem mudança.
4. **"Todos no passo"**:
   - a. **Entrega → Retorno** (e Armazenagem, a mesma regra do recebimento): o pedido encerrado segue no passo enquanto o recebimento no CD (descarga, RIC, devolução do container) está aberto, pelos mesmos candidatos das Pendências (`flowReceivingCasesFor`: recebimento aberto ou o marco Entrega gravado). Regra em `orderFlowEntries` (encerrado, nem cancelado nem do histórico em espera: `flowClosedCounts`) e nos encerrados lidos à parte (`closedReceivingOrderIds`, `src/lib/services/flow-closed.ts`); o resumo do pedido (`kpi.f`) passou ao formato 23 (`SUMMARY_VERSION`; docs/RESUMOS.md) e o Overview conta o mesmo pedido. A completude dos pedidos de um book (`readOrderFlows(ids)`) segue só com os em andamento.
   - b. **Vendas → Amostras, Ofertas e Venda**: o pedido conta enquanto tem algo aberto no passo (amostra conferida e não oferecida, produto com a venda ativada e não oferecido, ordem de venda a agendar), também encerrado, e a linha diz quantos produtos esperam (coluna Produtos e "3 amostras a oferecer", texto da segunda rodada abaixo; `salesPendingByOrder`). Ofertas ganhou o pedido no passo com o registro de cada produto (`SalesOfferWork`); a lista do passo continua com uma linha por produto.
5. **Vendas → Amostras**: o "oferecer a amostra" saiu de baixo da lista; a ação fica só no pedido no passo (`SalesSampleWork`, com quantos produtos a amostra traz). A lista mostra o que espera (a linha leva ao pedido no passo) e o histórico das ofertas, com a decisão do cliente.
6. **Acompanhamento da produção**: desde o início da produção, a linha do pedido em Produção → Produção ("Todos no passo", Wellmix e fornecedor) mostra **"Próximo acompanhamento em DD/MM"** (`nextFollowupOf`; follow de 5, 15 e 25 dias), só como informação: não é pendência nem acende o menu antes do dia (`dueProductionCandidates`, como antes).

Textos em `src/i18n/modules/flow.ts` (pt, en e zh). Testes: `tests/unit/parked-steps-decisions.test.ts`, `tests/unit/flow-menu.test.ts`, `tests/unit/nav.test.ts` e `tests/e2e/parked-steps.spec.ts` (cada decisão por lado: Wellmix, fornecedor pelo login e pela Visão, cliente com 404).

### Segunda rodada (dono, 08/12/2026)

- A. **Agendar a entrega** (Vendas → Venda) segue como está: o preço que falta se preenche ali e a ordem é confirmada. O preço que já está na ordem de venda aparece só para conferir, sem campo (moeda antes do valor), e o servidor não o troca no agendamento (`salePriceSet`, `scheduleSalesOrderDelivery`; docs/SALES_ORDERS.md).
- B. **Selo "Encerrado"**: o pedido encerrado que segue num passo (Retorno e Armazenagem pelo recebimento no CD aberto, e Vendas pelo que está aberto) leva o selo "Encerrado" na linha de "Todos no passo" (`FlowAll`, `data-flow-all-closed`) e no cabeçalho do pedido no passo (`FlowOrderInStep`, `data-flow-order-closed`), com a dica de por que ele segue ali. Só exibição: nada muda na contagem nem no Overview.
- C. **Oferta ligada ao pedido**: a oferta do produto gravada no pedido no passo Vendas → Ofertas (`SalesOfferWork`) leva o pedido junto (`sales_offers.orderId`, coluna que já existia para a amostra; a ação confere que o produto é do pedido); a da amostra já levava. No pedido no passo, o "Já feito" mostra a quem cada produto deste pedido foi oferecido. O "faltam N" de cada pedido em "Todos no passo" conta pela oferta do pedido; a oferta antiga, sem pedido (e a da lista do passo), vale para o produto em todos os pedidos, como antes (`offerCountsFor`/`productOfferedInOrder` em `src/lib/sales-pending.ts`, usados por `salesPendingByOrder`). As Pendências de Ofertas seguem por produto (qualquer oferta do produto tira a pendência). O histórico da lista mostra o produto e, quando há, o pedido ("Copo · #123").
- D. **Textos com singular e plural** (sem "produto(s)"): Amostras "1 amostra a oferecer" / "3 amostras a oferecer"; Ofertas "1 produto sem oferta" / "2 produtos sem oferta"; Venda "1 ordem de venda a agendar" / "2 ordens de venda a agendar" (a Venda conta as ordens de venda, `SalesPending.count`); chaves `flow.all.sales.<passo>` e `.one` (`salesPendingKey`/`salesPendingText`). O resumo da aba Pendências de Vendas (`StepOrdersTable`, `data-step-orders-count`) passou a dizer "1 pedido · 3 amostras a oferecer" pela mesma regra (`salesSummaryText`): antes dizia "1 pedido(s) · 0 produto(s)", porque a pendência da amostra não traz itens por produto.

Sem mudança no esquema nem no resumo dos pedidos (`SUMMARY_VERSION` igual: Vendas não entra no `kpi.f`). Testes: `tests/unit/parked-steps-decisions.test.ts`, `tests/unit/sales-offer-order.test.ts` e `tests/e2e/parked-steps.spec.ts` (o caminho principal grava a oferta do produto no pedido no passo).

### Terceira rodada (dono, 09/12/2026; vale por cima da C)

- **Pendência da oferta por produto**: o produto oferecido em qualquer pedido (ou na oferta antiga, sem pedido) não espera oferta em nenhum. O "faltam N" de cada pedido em "Todos no passo" (`salesPendingByOrder`) e o pedido no passo (`SalesOfferWork`) seguem a mesma regra das Pendências; no "Já feito" do pedido, a oferta feita em outro pedido aparece com "no pedido #N" (`data-flow-sales-offer-link="other"`). A oferta continua ligada ao pedido em que foi gravada (`sales_offers.orderId`), para saber de onde sai a venda. Exemplo: a Jarra Fauno nos pedidos 1 e 7; oferecida à Loja X pelo pedido 1, sai das Pendências e dos dois pedidos, e o pedido 7 mostra "Jarra Fauno · Loja X · no pedido #1".
- **"Pedido" na oferta pela lista**: em Vendas → Ofertas, o registro de cada produto tem o campo Pedido com "Qualquer pedido" e os pedidos que têm o produto com a venda ativada (foto real aprovada), já escolhido quando é um só (`FlowSalesWork`, `data-flow-sales-order`). "Qualquer pedido" grava a oferta sem pedido, como antes.
- **Selo "Encerrado" em Vendas**: confirmado como está (a lista de "Todos no passo" de Amostras, Ofertas e Venda já leva o selo, item B).

Sem mudança no esquema. Testes: `tests/unit/sales-offer-order.test.ts` e `tests/e2e/parked-steps.spec.ts`.

## Toda pendência de pedido na linha do pedido (dono, 09/12/2026)

Em produção, Pedido → Certificação mostrava 511 pendências "Vincular a certificadora (OCP): pedido #…" na lista antiga "Pendências sem pedido" e "Todos no passo (0)". Duas causas, corrigidas para todos os passos:

- **Pendência sem o pedido ligado.** As da certificação (`cert_step`, `cert_validate` e o memorial por produto) e as de confirmar recebimento, pagar fornecedor, conferência de qualidade, divergência do lote, fatura a vencer, relatório de inspeção, documentos de embarque e programação de compra traziam o número do pedido no texto, mas não o pedido (`orderId`). Agora todas trazem, e a tabela do passo (`StepOrdersTable`) põe cada uma na linha do pedido. "Pendências sem pedido" fica só para o que não é de um pedido (convite de book, solicitação, NCM, amostragem, login do parceiro).
- **"Todos no passo" da Certificação.** O pedido só entrava com um passo da certificação já gravado; o primeiro (o selo, que pede vincular a certificadora) ainda não tem nada gravado. Agora o pedido entra pela mesma regra das Pendências (`openCertKeys` em `src/lib/services/import-flow.ts`, `OrderFlowInput.certNeeded`), também no Overview (`SUMMARY_VERSION` 24).


### Balões da Entrada e do Book (dono, 11/12/2026)

- **Reposição e Encomendas** contam as solicitações (o lote, não cada produto) Solicitadas e ainda sem estratégia de compra, para quem abre as telas (`entryWaitingCounts`, `src/lib/services/entry-counts.ts`, no layout). Antes, para quem escolhe a estratégia (o administrador também), elas só contavam em Estratégia de compra, por produto, e a Entrada ficava sem número.
- **Book:** os books em rascunho contam para o dono do book e, todos, para quem supervisiona os books (o administrador também; `flowBookCasesFor`). Antes, só para o dono (os 136 rascunhos da carga eram do login que importou).

## Compras e Trade Sales no menu (dono, 16/12/2026)

- No Backlog, o subgrupo "Entrada" passou a se chamar **Compras** (Purchasing, 采购), com Book e Reposição.
- Encomendas saiu de lá e desceu para o grupo **Vendas**, no alto, com o nome **Trade Sales** (`nav.tradeSales`, `TRADE_SALES_HREF` em `src/lib/nav.ts`). A tela, o endereço (`/app/requests`), o contador do passo e quem vê não mudaram; o título da página na Wellmix também é "Trade Sales" (dono, 16/12/2026); o cliente segue vendo "Encomendas".

## Vendas TS (dono, 16/12/2026)

- Em **Compras**, logo abaixo da Reposição, o item **Vendas TS** (`/app/sales-ts`, `nav.salesTs`; TS Sales, TS 销售), para quem abre o Trade Sales (mesma tela de acesso, `requests`; área de liberação `demands`).
- É a mesma lista do Trade Sales separada pela etapa (`src/lib/request-stage.ts`, `inRequestsStage`):
  - **Trade Sales** (`/app/requests`): os rascunhos e o pedido que espera o cliente confirmar (`AWAITING_CUSTOMER`), com o "+ Adicionar".
  - **Vendas TS**: o pedido que o cliente confirmou (e a encomenda aberta pelo próprio cliente), sem rascunhos e sem o "+ Adicionar". O CSV segue a tela (`?stage=confirmed`).
- Ao confirmar, o pedido sai do Trade Sales e aparece em Vendas TS; a cotação continua nascendo sozinha na confirmação, como antes (escolha do dono).
- A tela **Venda** do grupo Vendas (ordens de venda de estoque com a entrega a agendar) ficou como estava (escolha do dono).
- O lote (`?group=`) e as canceladas e excluídas mostram tudo, nas duas telas. O cliente segue vendo tudo junto em **Encomendas**.
- Cards de Vendas TS pela etapa da compra (dono, 16/12/2026), no lugar de Abertas e Rascunhos: **Total**, **Em cotação** (Estratégia de compra e cotação com os fornecedores), **Na Pre-order** (negociação, amostragem e criar o pedido), **Pedido criado** e **Atrasadas** (`SALES_TS_SITUATIONS`, `entryPurchaseStage` em `src/lib/services/request-list-cards.ts`; a solicitação de vários produtos conta na etapa do produto mais atrás). Para o "Pedido criado", Vendas TS mostra também a encomenda que virou um pedido ainda em andamento; pedido cancelado ou encerrado sai da tela (`salesTsRequests`).

## Venda do Estoque (dono, 16/12/2026)

- O item "Venda" do grupo Vendas (`/app/flow/sales/sale`, as ordens de venda de estoque com a entrega a agendar) passou a se chamar **Venda do Estoque** (Stock Sale, 库存销售; `flow.step.sales.sale`) e fica logo abaixo do Trade Sales; a tela, o endereço e o contador não mudaram.

## Carteira, Painel comercial e Plano de ação Trade em Painéis (dono, 16/12/2026)

- Carteira e atendimento (`/app/portfolio`), Painel comercial (`/app/portfolio/panel`) e Plano de ação Trade (`/app/portfolio/plan`) saíram do grupo Vendas e ficam no fim de **Painéis** (`PANEL_SALES_STEPS` em `src/lib/nav.ts`), com o contador de sempre. Telas, endereços, acessos e passos do fluxo (`sales/…`) não mudaram.

## Pedidos do fornecedor em Pedido → Pedidos (dono, 17/12/2026)

A tela Pedido → Pedidos (`/app/flow/order/orders`) do fornecedor ficava vazia: a aba "Todos no passo" do parceiro só trazia o pedido com algo aberto dele naquele passo, e o pedido em Preparação não tem. Agora:

- No passo Pedidos, o parceiro vê todos os pedidos em andamento que ele enxerga (`canViewOrder`, sem os filhos em espera), com o que está aberto dele quando há (`flowPartnerAllFor`), e a tela abre em "Todos no passo" também para ele, com as Pendências a um clique e o seletor Lista | Calendário.
- Uma tela só de pedidos (dono, 17/12/2026, mesmo dia: "levar os filtros e tirar"; refeita no padrão no mesmo dia): a aba **Todos os pedidos** de Pedido → Pedidos (`?tab=list`, `AllOrders` em `src/components/all-orders.tsx`) é a mesma tabela de "Todos no passo" (a tabela padrão de pedidos para a Wellmix, a lista curta para o fornecedor), com todos os pedidos de compra (em andamento, concluídos e cancelados), os **pedidos filhos (entregas) embaixo do pedido pai** (`orders.parentOrderId`, na ordem de `roundIndex`, com "Em espera" no filho que espera), **só pedidos** (as reposições e encomendas que ainda não viraram pedido ficam nas telas delas), os filtros no endereço (busca por nº, fornecedor, cliente ou produto; marco; com quem está; situação) e 50 pedidos pai por página; o pedido abre na página dele. As abas ficam Pendências | Todos no passo | Todos os pedidos, para a Wellmix e o fornecedor.
- **Compra sem venda** (dono, 17/12/2026): o pedido de compra grava como cliente a própria Wellmix (a empresa que emite o pedido no Sankhya, `purchaseOrderCustomer`), cujo cadastro no Sankhya tem o grupo econômico da holding (FHERER PARTICIPACOES). Nas tabelas padrão (`loadOrderCells`), esse "cliente" e o Estoque Wellmix não mostram cliente, grupo, VIP nem valor de venda, e o Tipo de venda é Estoque.
- `/app/orders` leva quem tem o passo Pedidos (a Wellmix e o fornecedor; `usesFlowOrders`, `FLOW_ORDERS_HREF` em `src/lib/flow.ts`) para essa aba, com os filtros que ela tem (marco, com quem está, situação; nº, produto, cliente e fornecedor viram a busca; ex.: o marco da torre, `?ph=milestone:<marco>`); o link "Lista de todos os pedidos" saiu da aba Pendências, e a "Lista" do calendário volta ao passo. Para quem não tem o passo (o cliente e os outros parceiros), `/app/orders` segue com a mesma lista.

## Pedidos: pai e filhos, e a página do pedido (dono, 17/12/2026)

Em todos os perfis:

- **Todos no passo** (`/app/flow/order/orders?tab=all`): uma linha por pedido
  pai e, embaixo dele, só as entregas (filhos) que estão no passo agora; as em
  espera (data futura) e as que já passaram não entram. As entregas abrem e
  fecham pelo botão do pai ("N entrega(s) no passo"), como as programações na
  Consulta (`ChildrenToggle`, `src/components/children-toggle.tsx`; CSS
  `tr[data-child-row]` em `globals.css`). O pai que não está no passo é lido
  só para a linha dele.
- **Todos os pedidos** (`?tab=list`): o mesmo, com todos os filhos (também os
  em espera e o pedido de amostras), abertos de saída quando a busca achou um
  deles.
- O "Ver o pedido" virou o ícone padrão de abrir (`OpenLink`).

Na página do pedido (`/app/orders/<id>`):

- **Origem do pedido**: a linhagem numa linha só, um elo por passo (Book →
  Seleção → Consulta → Pedido pai → entregas), sem os produtos e sem repetir o
  mesmo destino (a Consulta é uma só, ainda que tenha muitos itens). No filho,
  a linhagem é a do pai, com o filho marcado. Aparece para a Wellmix e o
  fornecedor; o fornecedor não abre o book nem a Seleção (ficam em texto) e
  abre a Consulta e as entregas.
- **Programação de compra (pedido pai)**: na aba Resumo, abaixo do Resumo do
  pedido, uma linha por programação (data, peças, pedido filho e "em espera"),
  sem os produtos e as cores, que estão na aba Produtos; a coluna Produtos só
  aparece quando as programações não levam os mesmos produtos.
- **Venda ao cliente** e **Pagamento do cliente** só no pedido que vem de uma
  venda: solicitação de cliente (Venda, TS, proposta, carrinho ou demanda do
  cliente; origem `manual`, `proposal`, `cart`, `sourcing_demand`) para um
  cliente que não é o "Estoque Wellmix" (`orderFromSale`,
  `src/lib/services/order-origin.ts`; regra confirmada pelo dono em
  17/12/2026). O pedido criado pela Consulta tem uma solicitação interna
  (origem `supplier_request`, cliente = a própria Wellmix): a venda que o
  originou está nas encomendas do pedido e dos itens da Consulta
  (`orders.demandIds`, `supplier_requests.demandIds`). O pedido do book pela
  Consulta sem encomenda, a reposição e a compra para estoque não têm; o
  filho segue o pai.
- **Coluna Ligação do book** (`/app/booking/lots/<id>`; dono, 17/12/2026): a
  mesma linhagem numa linha, por item: Seleção → Consulta nº N → Pedido #N,
  sem os produtos e sem repetir o mesmo destino (`ItemLineage`,
  `src/components/entity-links.tsx`). Na ficha do produto, o quadro do ciclo
  ("Book e solicitações ao fornecedor") usa a mesma linha, começando pelo
  Book (dono, 17/12/2026).
- **Pausa pela parcela do cliente** (dono, 17/12/2026): o motivo ("parcela
  do cliente vencida") só para a Wellmix e o cliente; o fornecedor e os
  outros de fora veem o aviso genérico de pedido pausado.

## Contrato antes da Embalagem (dono, 17/12/2026; vale por cima)

Pedido do dono: "temos que mudar a ordem do fluxo trazendo a parte do contrato para antes da Embalagem".

**Ordem no pedido de compra** (`flow = supplier_request`; o pedido clássico e a carga do Sankhya seguem a ordem antiga, `LEGACY_MILESTONE_ORDER`):

1. Pedido novo e, logo com o pedido feito, o **Contrato**: o PDF e o Excel de qualquer pedido filho (também os em espera; `contractDocumentReady` só recusa o pai) e o contrato assinado e carimbado das duas partes.
2. Assinado, correm juntos o **sinal** (Financeiro) e a **Embalagem** (die cut, foto em alta e prazo; o pedido mínimo saiu da Embalagem no PR 1100).
3. Com a Embalagem pronta, o **Artwork pronto** (o passo e o marco "Arte", chave `art`): a agência sobe o artwork de cada produto, **sem revisão nem validação da Wellmix** (o pedido novo não nasce com `art_review__<item>`; o antigo segue com a dele).
4. O item **"Artwork baixado pelo Supplier"** (`art_downloaded__<item>`, automático): o sistema conclui quando o fornecedor do pedido baixa o artwork (a arte com o selo, quando existe; senão a arte) por `/api/files` (`src/lib/services/art-download.ts`). O fornecedor ganhou o passo Artwork pronto no menu e passou a abrir esses arquivos (`supplierSeesArtwork` em `canAccessDocument`).
5. **Pré-produção** com o sinal pago, o artwork baixado, o cadastro (Pedido novo) e a certificação (que antes seguravam o contrato).

Regra: `CONTRACT_FIRST_DEPS` e `depsOf` em `src/lib/milestones.ts` (os marcos andam na ordem nova de `MILESTONE_KEYS`: 1 Pedido novo, 2 Contrato, 3 Certificação, 4 Embalagem, 5 Sinal, 6 Artwork pronto, 7 Pré-produção…). A Embalagem continua aberta (fotos a mais) com o Artwork pronto em andamento.

**Master control** (pai da programação): o contrato e o sinal são de cada filho; no pai, o contrato vira uma subtarefa só, feita quando uma entrega tem o contrato assinado pelo fornecedor (`roundsContractOf` em `src/lib/services/order-milestones.ts`, também no resumo do pedido). Pai sem nenhuma entrega nascida não espera contrato. A assinatura da entrega ressincroniza o pai.

**Pedido em andamento**: a ordem vale para todos os pedidos de compra. O marco que já andava e volta a esperar (ex.: Embalagem iniciada sem o contrato) perde a linha gravada (sem prazo nem lembrete) e nasce de novo, com prazo novo, quando voltar a andar (`planMilestoneRows`, `removed`).

**Contrato na tabela** (Pedido → Pedidos e Contrato, aba "Todos no passo"): coluna Contrato com PDF, Excel, a situação das duas assinaturas e o envio do arquivo assinado e carimbado na própria linha (`uploadSignedContractAction`, `src/components/flow-contract-cell.tsx`): a Wellmix com "Assinar o contrato", depois o fornecedor; o administrador sobe o do fornecedor recebido por fora. Só a Wellmix e o fornecedor do pedido veem.

## Pedidos → "Todos no passo": visão gerencial (dono, 17/12/2026)

Em `/app/flow/order/orders?tab=all`: sem a coluna do marco ("Situação"/"Marco atual"); no lugar das colunas do passo (que ficavam vazias em Pedidos), **Completude do marco atual** (% e feitas/total, o nome do marco na dica), **Marcos concluídos**, **Frentes em andamento** (marcos em paralelo), **Próximo prazo** (em vermelho quando atrasado) e **Criado há**, mais a coluna Contrato. O Master control abre e fecha **todos** os pedidos filhos (entregas e amostras, também os "Em espera"); o mesmo em Contrato (`src/components/flow-all.tsx`).

### Respostas do dono (18/12/2026; vale por cima)

- A ordem nova vale também para os pedidos em andamento: os marcos gravados dos pedidos de compra abertos são refeitos uma vez na regra nova, em sombra, pela rodada de hora em hora (`resyncMilestonesOnRuleChange`, marcador `milestones.rulesVersion`).
- Não existe Master control sem entrega: o pedido de origem book sempre tem os pedidos de amostra como filhos.
- Não existe mais validação da arte pela Wellmix, nem nos pedidos antigos nem no clássico: a pendente não segura nada nem aparece (`isRetiredArtReview`); a feita fica como histórico.
- O passo Contrato mostra o contrato das entregas e amostras em espera: nas Pendências (`contract_sign`, `flowContractCasesFor`: a Wellmix com "Assinar o contrato"; depois, o fornecedor do pedido) e em "Todos no passo", pelo Master control com os filhos (`heldContractChildren`).
- A Embalagem não tem mais os botões do contrato (resolvido antes, no Contrato).

## Master control nos passos da Produção (dono, 18/12/2026)

O Master control anda só pelos marcos dele (pedido novo, certificação,
embalagem, artwork) e pelo contrato de uma entrega; do sinal em diante, quem
está em cada passo são os filhos (entregas e amostras).

- **Todos no passo:** o pai não entra por conta própria nos passos do sinal
  em diante (`parentOwnStep`, `orderFlowEntries` em
  `src/lib/services/flow-contribution.ts`); ele é só a linha que agrupa os
  filhos que estão no passo, como em Pedidos.
- **Pendências:** a tabela do passo (`StepOrdersTable`) também agrupa: a
  linha do Master control e, embaixo, as entregas e depois as amostras, cada
  uma com o tipo ("Entrega 1", "Amostra 2").
- **Pré-produção:** a pendência "dados da produção e ETD" nunca é do Master
  control nem da amostra emergencial, que do sinal vai para Amostras e
  Booking (`preProductionApplies`).

## Pedido no passo só com o marco (dono, 18/12/2026)

Com o contrato concluído e o sinal resolvido, os passos do embarque, da origem e do desembaraço que não têm passo anterior (Booking, Canal e, na Presença de carga, numerário, DI, CE Mercante e CI) abriam na hora. O pedido ainda na Pré-produção aparecia em "Todos no passo" e no Overview de Booking, Presença de carga e Canal, sem data.

Decisão do dono: o pedido só aparece no passo quando chega ao marco dele.

- Booking e Logística de origem: com o marco Booking começado (a produção concluída).
- Carregamento e Documentos de carga: com o marco Carregamento.
- Embarque: com o marco Embarque.
- LPCO, Presença de carga e Canal: com o marco Desembaraço (depois do embarque).
- Nota fiscal: com o marco Nota fiscal e transporte.
- O passo que alguém já começou (linha gravada em `import_steps`) continua na lista, mesmo antes do marco: o trabalho adiantado não some.
- Certificação e Amostra não mudam (a certificação começa com o pedido; a amostra já esperava o marco Amostras).

Vale para a Wellmix ("Todos no passo" e Overview, `orderFlowEntries`) e para o parceiro (`flowPartnerAllFor`), pela mesma função (`importStepReached`, em `src/lib/services/flow-contribution.ts`). As Pendências e os balões do menu não mudaram. O resumo dos pedidos subiu para o formato 25 (docs/RESUMOS.md). Teste: `tests/unit/flow-step-milestone.test.ts`.

## Vendas vira Comercial (dono, 19/12/2026)

- O grupo do menu acima do Trade Sales passou a se chamar **Comercial** (Commercial, 商务; `nav.group.sales`), com os mesmos itens na mesma ordem: Trade Sales, Venda do Estoque, Estoque, Amostras e Ofertas.
- O mesmo nome vale onde o portal mostra esse bloco do processo (`flow.block.sales`: Control Tower, marcos do pedido, linha do tempo, "Voltar para Comercial" nos passos), na área do go-live (Configurações → Fases do go-live, `rollout.area.sales`) e nos textos que apontam o caminho no menu ("Comercial → Amostras").
- Não mudaram: as chaves, os endereços (`/app/flow/sales/…`), os acessos, os contadores, a função **Vendas** da equipe e os textos que falam das pessoas de Vendas ("Vendas foi avisada", "Quem faz: Comercial / Vendas"). Teste: `tests/unit/nav.test.ts` ("Comercial no lugar de Vendas").
