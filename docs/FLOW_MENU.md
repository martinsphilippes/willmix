# Menu por blocos do mapa e contadores de trabalho

Pedido do dono (14/11/2026): o menu lateral segue os blocos do mapa do processo (repositório `attilasm/wellmix-presentation`, aba Mapa) para o analista ver onde tem trabalho esperando por ele. Cada passo do menu tem uma bolinha com quantas pendências esperam ação ali, vermelha quando alguma já passou do prazo.

## Estrutura

> **27/11/2026 (docs/QUOTATION.md, seção 9):** o bloco "Cotação" passou a se chamar **Backlog** e o item da cotação, **Consulta**; no menu do fornecedor, **Consultas** juntou as solicitações, os convites e as cotações de compra, o `/app/orders` saiu (o passo Pedidos fica no bloco Pedido) e a Conta corrente ficou abaixo das Pendências, oculta até as Configurações ligarem.
>
> **22/11/2026 (docs/QUOTATION.md):** o bloco "Produto novo" passou a se chamar **Cotação**, com Overview, **Entrada** (Book, Reposição e Encomendas, que abre e fecha), Seleção de itens, Estratégia de compra e **Cotação**, que juntou Convites de book, Cotação de compra e Negociações num item só. A tabela abaixo descreve o bloco como era até então.

| Bloco (mapa)        | Itens                                                                                                                                                                                                                  |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Produto novo (Book) | Overview, Books, Seleção de itens, Convites de book, Encomendas (B14), Estratégia de compra (B10?), Reposição (B10), Cotação de compra (B13), Negociações (solicitações ao fornecedor, com a amostragem)               |
| Pedido              | Overview, Pedidos, Certificação, Material de arte, Arte, Revisão, Contrato                                                                                                                                             |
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
  - **Itens com tela e ação próprias** não ganham o formulário comum na tela do passo (o envio comum recusa): o documento do pedido e as assinaturas (documento do pedido), o pedido de amostras, o pedido mínimo e o prazo (quadro Die Cut) e a ficha de compra. No lugar, o botão para a tela deles (`ownScreenOf` em `src/components/flow-step-forms.tsx`).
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
- **Histórico do Sankhya em espera** (14/11/2026, decisão do dono): os pedidos da carga do histórico (`held`) aparecem na situação real, nos passos em que têm atividade, como os outros, com o selo "Histórico" na tabela; o indicador "Do histórico (sem avisos)" e o "N do histórico" em cada bloco e passo dizem quantos são. Sem avisos; as pendências deles ficam à parte na tela Pendências (docs/SANKHYA.md).

## Parceiros nos passos (14/11/2026)

Os parceiros (fornecedor, agência, certificadora, despachante, comex, agente de carga, companhia marítima, transportador e agência de marketing) ganham no menu os passos deles no mapa, por bloco, com o contador do que espera ação deles (`PARTNER_FLOW_STEPS` em `src/lib/flow.ts`, tirado de quem faz, valida e vê cada passo do embarque e da certificação e do responsável de cada etapa do pedido). O grupo com as telas do papel (bookings, pedidos, fretes, conta corrente, multas) continua embaixo. O cliente e o jurídico não mudam.

| Parceiro             | Passos                                                                                                                           |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Fornecedor           | Pedidos (ficha e medidas), Material de arte, Contrato, Inspeção, Amostra, Logística, Carregamento, Documentos de carga, Embarque |
| Agência              | Certificação (arte com o selo), Arte                                                                                             |
| Certificadora        | Certificação                                                                                                                     |
| Despachante          | Documentos de carga, Presença de carga                                                                                           |
| Comex                | Certificação, Logística, Carregamento, Documentos de carga, Embarque, Presença de carga, Canal, Nota fiscal                      |
| Agente de carga      | Booking, Logística, Carregamento, Documentos de carga, Embarque, Presença de carga, Canal, Nota fiscal                           |
| Companhia marítima   | Embarque                                                                                                                         |
| Transportador        | Logística, Entrega                                                                                                               |
| Agência de marketing | Amostra                                                                                                                          |

- A tela do passo do parceiro tem as duas abas: Pendências (o que espera ação dele) e Todos no passo (os pedidos dele no passo, só com o que é dele: itens de etapa do papel ou que ele pode fazer e os passos que ele vê; sem a coluna do fornecedor; `flowPartnerAllFor`).
- O pedido no passo abre para o parceiro só nos passos dele e só nos pedidos dele (`canViewOrder`): os itens do papel, os passos que ele vê, o cartão de produção só para o fornecedor do pedido, sem o fornecedor e o cliente no cabeçalho. Recebimento, relatório da inspeção, frete e a criação do pedido seguem só da Wellmix. Passo que não é do parceiro não abre (404).
- Sem Overview para os parceiros. O detalhe do pedido (`/app/orders/[id]`) continua como estava para eles.
- **Meus books no alto** (dono, 21/11/2026, com o print do menu do fornecedor): para quem tem o grupo **Meus books** (o fornecedor e os parceiros que lançam book; no fornecedor: Convites de book, Solicitações ao fornecedor, Cotações de compra, Pedidos e Conta corrente), ele fica logo abaixo das Pendências, acima de Pedido e Produção. Os outros parceiros continuam com o grupo "Pedidos" no fim (`navFor` em `src/lib/nav.ts`).

## LPCO, Amostras e Ofertas (14/11/2026)

- **Entrega → LPCO** (mapa E5, E5?): passo novo do embarque, `lpco` (`IMPORT_STEPS`): o comex registra o pedido da licença (número e arquivo) e a Wellmix marca deferida ou indeferida. Só no pedido com produto cujo NCM começa por um dos prefixos de Configurações → "NCMs que exigem LPCO" (`lpcoNcmPrefixes`; vazio, em nenhum pedido). A regra é `lpcoApplies` / `lpcoOrderIds` em `src/lib/services/import-flow.ts`; `stepApplies` recebe o resultado (sem ele, o LPCO não aparece). Não segura a presença de carga (passo sem dependente). Também no menu do comex. O resumo do pedido subiu para a versão 11 (o LPCO entra na contribuição do Overview).
- **Vendas → Amostras** (E23): a amostra que chegou ao Brasil (recebida e conferida no show room, passo `samples_brazil_received`; antes de 14/11/2026 contava o envio, `samples_brazil`) e ainda não foi oferecida. A tela tem o registro de a quem foi oferecida e a lista das ofertas registradas.
- **Vendas → Ofertas** (V2): o produto com a venda ativada (foto real aprovada pelo marketing, R5, `real_media` aprovada) e ainda não oferecido, com o mesmo registro.
- As ofertas ficam na tabela nova `sales_offers` (tipo amostra ou produto, pedido, produto, a quem, observação, quem e quando); `recordSalesOfferAction` (só a Wellmix, com a tela Produtos). Os casos contam no menu, fora das Pendências (`flowSalesCasesFor`). Limpar dados de teste apaga as ofertas.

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

| Item do menu | Quem | O que conta | Antes → agora |
| --- | --- | --- | --- |
| Pendências (`/app`, `/app/tasks`) | todos | o total das Pendências | igual |
| Backlog → Entrada → Book | Wellmix | Supplier de book sem login (administrador), sourcing; **book em rascunho a fechar**: o do login (quem importou) e, para quem supervisiona os books, o que o parceiro enviou sem dono | só os dois primeiros → com o rascunho |
| Backlog → Entrada → Reposição / Encomendas | Wellmix | reposição e encomenda a enviar para cotação; venda sem login do cliente (administrador) | igual |
| Backlog → Seleção de itens | Wellmix | itens não trabalhados dos books travados para o login | igual |
| Backlog → Estratégia de compra | Comprador, Diretoria de compras | escolher, aprovar, enviar | igual |
| Backlog → Consulta | Wellmix | decidir a resposta do fornecedor (`supplierRequest.decide`), validar a amostragem (`sampling.validate`), escolher/aprovar a cotação de compra; **criar o pedido da consulta** (todos os itens decididos e os aprovados cadastrados, `inquiryOrderSummary(...).canOrder`, quem gera o pedido de compra) | sem o "Criar pedido" → com ele |
| Backlog → Cadastrar produto | quem abre a tela | produto aprovado a cadastrar | igual |
| Pedido, Produção, Entrega, Vendas, Financeiro, Cadastros → Produtos | Wellmix | os passos, como antes | igual |
| Containers, Fretes, Tarifário, Contas a pagar, Materiais, Configurações e os outros sem passo | Wellmix | o caso sem passo à vista que se resolve na tela | sem balão → pelo lugar |
| Meus books → Books | Supplier/Trading, Factory, Fornecedor com a tela | **books que a empresa lançou e ainda preenche** (falta enviar para a Wellmix) | sem balão → com |
| Meus books → Consultas | Supplier/Trading, Factory, Fornecedor | convites de book, solicitações com a vez dele (responder, contraproposta, amostragem) e cotações de compra a responder (passo Cotação) | sem balão → com |
| Conta corrente | fornecedor (com a chave ligada) | pagamento da Wellmix a confirmar | sem balão → com |
| Pedido, Produção, Entrega (passos do parceiro) | fornecedor, agência, OCP, despachante, comex, agente de carga, marítima, transportadora, agência de marketing | os passos, como antes | igual |
| Pedidos (`/app/orders`) | parceiros sem o passo Pedidos, cliente | o caso de pedido que não está num passo do menu dele (ex.: avaliar a compra, confirmar o recebimento) | sem balão → com |
| Fretes | companhia marítima | frete a informar | sem balão → com |
| NCM dos itens | despachante | NCM a classificar | sem balão → com |
| Encomendas | cliente | confirmar o pedido (venda aguardando o cliente) | sem balão → com |
| Painéis, Explorar, Multas, Tarifário do parceiro | — | nada espera ação ali | sem balão |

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
3. **Produto:** `?item=` abre só os itens daquele produto, com o cabeçalho "Produto n: nome" e a conversa do item do pedido (`ChatOpenButton`). Em Material de arte, a tela Die Cut (`/app/orders/<id>/die-cut`) tem a mesma tabela no alto e `?item=` mostra só o quadro daquele produto.

O "Todos no passo" segue na tabela padrão de pedidos de sempre (`FlowAll`).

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

1. **Fornecedor**: manda o die cut e a foto em alta (Material de arte). Sem aprovação: a arte do produto começa assim que o die cut dele chega; a foto em alta não segura (dono, 05/12/2026).
2. **Wellmix**: escreve o briefing para a agência. Não é obrigatório e não trava ninguém (dono, 05/12/2026).
3. **Agência**: faz e envia a arte.
4. **Wellmix (Marketing)**: aprova ou devolve com o comentário; devolvida, a vez volta à agência.
5. **Agência**: envia a arte final com o selo, depois do certificado (só produto com certificação).

Na tela:

- **Lista do passo:** a coluna **Próxima ação** diz, por pedido, o que cada produto espera e de quem, com a contagem ("Aguardando você · Aprovar ou devolver a arte (2)", "Aguardando agência · Fazer e enviar a arte (1)", "Aguardando fornecedor · Espera: Enviar o die cut (1)"); na Arte, sem o briefing, "Escrever o briefing para a agência" vem primeiro. O **Status** é o da primeira linha: "Aguardando você" só quando a vez é de quem vê (antes dizia "Aguardando você" em toda linha).
- **Pedido:** o quadro **Como este passo anda** (`StepFlowBar`, `src/components/step-flow-bar.tsx`) com as partes na ordem, quem faz cada uma e quantos produtos já passaram dela; na tabela dos produtos, a coluna **Agora** (`productNow`, `summarizeNow` em `src/lib/step-products.ts`: o primeiro item aberto do produto e, se ele ainda espera um item anterior, de quem é esse item).
- **Produto na Arte:** o die cut e a foto em alta do fornecedor em tamanho grande ao lado dos itens da arte.

Vale para todo pedido, também o clássico e o do Sankhya (um processo só, dono, 05/12/2026; docs/ARTWORK.md, "Um processo só"): a arte do pedido inteiro, a aprovação do fornecedor e a aprovação do material de arte pelo Comprador saíram.

## Página do pedido (dono, 06/12/2026)

Propostas aprovadas pelo dono ("Aprovo as duas propostas, pode seguir"): a página do pedido (`/app/orders/<id>`) só acompanha; as ações ficam nas telas dos passos.

- **Marcos só de acompanhamento.** Para a Wellmix, o fornecedor e os parceiros, a linha do tempo dos marcos virou uma tabela (`OrderMilestoneTable`, `src/components/order-milestone-table.tsx`): Nº | Marco | Situação | Andamento | Prazo | Com quem está | o link para a tela do passo. "Com quem está" e o prazo só aparecem no marco em andamento. O link vai ao passo dos itens abertos (senão ao passo do marco); o parceiro só vê o link dos passos dele. Cadastro e fiscal (NCM validado, ficha completa, aprovação do GP) não têm tela por pedido: aparecem na tela do passo Pedido novo, do mesmo marco, com o atalho para onde se resolvem (`gateHrefOf`, `src/lib/requirement-gate.ts`). Nenhum formulário de item na página do pedido para esses logins.
- **Sinal:** o marco não tem tela de passo (o Financeiro é só contador); a aprovação do sinal pela Diretoria fica no quadro "Aprovação do sinal", na aba Financeiro, logo abaixo do pagamento ao fornecedor, e o link do marco leva até lá.
- **Cliente:** continua com a linha do tempo e age na própria página do pedido (confirmar o recebimento e o que mais for dele), como antes.
- **Abas no lugar de "Ver o restante do pedido":** Resumo, Produtos, Marcos, Documentos, Operação (certificação, produção, embarque e desembaraço), Financeiro, Containers, Multas e Histórico (`TabBar`, aba lembrada por pedido; o endereço com `#âncora` abre a aba onde a âncora está). Abre em Marcos para o cliente com algo a fazer, senão em Resumo.
- **Na tela do passo:** o tarifário de frete (comparativo da Wellmix e o envio da tabela da companhia marítima) saiu do pedido para os passos Booking e Embarque; os itens que o sistema confere trazem o atalho para a tela onde se resolvem (`data-requirement-gate`); as datas têm os mesmos limites do pedido (a chegada nunca antes do embarque, `dateBoundsFor`).
- **Correção:** para o fornecedor, a parte "Produção e inspeção" mostrava "Não começou" com a produção já feita; agora segue a situação dos marcos (`productionPartState`).
