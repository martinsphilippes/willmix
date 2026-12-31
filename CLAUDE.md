@AGENTS.md

# Wellmix

Portal Operacional de Importações: do book do fornecedor na China à entrega no Brasil. Next.js 16 na Vercel; Supabase em produção (projeto `rokbtrvkzllowyqzcauq`); modo memória para desenvolver e testar. O Sankhya é o ERP.

Antes de codificar, leia `docs/SCOPE.md` (o processo e os papéis), `docs/ARQUITETURA.md` (as convenções) e o documento do assunto, no mapa abaixo. Cada documento abre com "A regra que vale hoje".

## Regras fixas

1. **O preço de compra** (o original, negociado com o fornecedor) NUNCA aparece para o cliente (dono, 23/11/2026). Sempre por `canSeeOrderPurchasePrice`/`canSeePurchasePrice` (docs/ORDER_TABLES.md, seção 4).
2. **Escrita** só por Server Action em `src/app/app/actions.ts` ou `src/app/app/actions/*.ts` (helpers em `actions/helpers.ts`), com zod e checagem de papel. **Leitura** só no servidor.
3. **Textos** em `src/i18n/modules/*.ts`, pt/en/zh com as mesmas chaves. O que não deve ser traduzido na tela leva `data-no-translate` (docs/TRANSLATION.md).
4. **Esquema** em `src/lib/db/schema.ts`; `npm run supabase:sql` gera o SQL que sai dele. Coluna nova é sempre opcional e a publicação no Supabase só acrescenta (docs/SUPABASE.md).
5. **Um caminho só, dados preservados**: a seção de mesmo nome, abaixo.
6. **Visão por perfil**: quem compara o parceiro ou o login dono usa `ownsParty`, `partyFilter`, `ownsUser`, `userFilter`, `ownsRequester` ou `requesterScope`, nunca `=== user.partyId` (docs/PROFILE_VIEW.md).
7. **Supplier dono do processo**: do lado do fornecedor age o Supplier do book; a Factory, só com autorização (docs/SUPPLIER_PRIMACY.md).
8. **Tela nova** entra numa área de `ROLLOUT_AREAS` (docs/GO_LIVE.md), em `STEP_SCREENS` se for de passo (docs/STEP_TOUCHES.md) e em `MAP_MENU` se for item do menu (docs/PROJECT_MANAGEMENT.md). Campo novo das Configurações vai na aba do assunto (docs/SETTINGS.md). Todo endereço no código leva a uma tela que existe.
9. **Listas**: solicitação ou pedido com vários produtos é uma linha só, com o mesmo `groupId` (docs/ORDER_LEVEL_LISTS.md, seção 0), nas colunas padrão (docs/ORDER_TABLES.md).
10. **Ação parada** aparece com quem está com a vez e entra nas Pendências de quem pode fazê-la (docs/TURNS.md).
11. **KPIs e indicadores** leem tabelas agregadas, nunca tabelas por pedido ou produto (docs/RESUMOS.md).
12. **Integração sem credencial** ganha modo manual ou mock; nunca dado falso apresentado como real. Prefira a solução simples que funciona hoje.

### Padrões de tela

Todos em `docs/ARQUITETURA.md`, um por seção, com a peça a usar. O teste ao lado reprova quem fugir.

| Padrão                                                                 | Peça                                                                  | Teste (`tests/unit`)   |
| ---------------------------------------------------------------------- | --------------------------------------------------------------------- | ---------------------- |
| Tabela com as peças padrão                                             | `Table` (`dense` nas pequenas), `Th`, `FilterTh`, `Td`                | `table-cells-rule`     |
| Ações presas à direita, nome que leva ao item, código em cinza embaixo | `ActionsTd`/`ActionsTh`, `ItemName`                                   | `table-parts-rule`     |
| Conversa do produto na linha dele                                      | `ChatOpenButton` com `orderItemId`                                    |                        |
| Tela de um item: histórico e conversa à direita                        | `ItemLayout`, `orderItemSide`, `partyChatCard`                        | `item-side-rule`       |
| Uma busca só por tela                                                  | `searchable={false}` na tabela                                        | observador do E2E      |
| Paginação igual, 15, 25 ou 50                                          | `Pager`, `ServerPager`, `currentPageSize`                             | `pager-rule`           |
| Abas num desenho só                                                    | `LinkTabs` (endereço), `TabBar` (formulário)                          | `link-tabs-rule`       |
| Cabeçalho da tela                                                      | `PageHeader`                                                          | `page-header-rule`     |
| Um Voltar só, o do portal                                              | `BackButton` do layout                                                | `back-link-rule`       |
| Caixa e painel lateral                                                 | `QuickDialog`, `LinkDialog`, `DialogBox`; `SidePanel`                 | `overlay-rule`         |
| Salvar fixo no pé do formulário comprido                               | `SaveBar`                                                             | `save-bar-rule`        |
| Erro que leva ao campo e mantém o digitado                             | `ActionError`; `field`/`fieldNumber` na ação                          | `error-alert-rule`     |
| Envio de arquivo direto                                                | `Input type="file"`, `PhotoInput`, `FileAutoInput`; `files`/`oneFile` | `upload-field-rule`    |
| Foto com galeria, prévia e câmera                                      | nada a fazer na tela; `CameraButton`                                  |                        |
| Datas iguais, no horário de Brasília                                   | `src/lib/dates.ts`, `dateField`, `PeriodField`                        | `dates-rule`           |
| Lista com mais de 5 opções tem busca                                   | `<Select search>`                                                     | `select-search-rule`   |
| Incoterm, moeda e valor, nessa ordem ("FOB USD 1,25")                  | `formatMoney`                                                         | `money-order-rule`     |
| Obrigatório vazio em amarelo; vermelho só para erro                    | `required`; `field-missing`, `field-missing-frame`                    | `required-yellow-rule` |
| Lista de nível 1: completude, com quem está e prazo da linha           | `CompletionTd`, `TurnTd`, `SlaTd` (docs/ORDER_TABLES.md)              | `situation-cells-rule` |
| Setas entre os campos                                                  | nada a fazer na tela                                                  | `arrow-nav-rule`       |
| Idioma pelo país da empresa                                            | `src/lib/locale-policy.ts`                                            |                        |
| Um nome só para cada coisa                                             | o glossário abaixo                                                    | `one-name-rule`        |

## Nomes na tela e no código

O glossário completo, com os nomes que saíram, está em `docs/ARQUITETURA.md`, "Um nome só para cada coisa". Os documentos mais antigos ainda usam os nomes da direita.

| Na tela                               | No código                                     | Já se chamou                                             |
| ------------------------------------- | --------------------------------------------- | -------------------------------------------------------- |
| Book                                  | `booking_lots`, `/app/booking`                | Booking                                                  |
| Pre-order                             | `supplier_requests`, `/app/supplier-requests` | Consulta, Solicitação ao fornecedor, Negociação, Cotação |
| Pre-order de compra                   | `purchase_quotes`                             | Cotação de compra                                        |
| Trade Sales                           | `requests`, `/app/requests`                   | Encomendas (o cliente segue com esse nome)               |
| Embalagem; Artwork pronto             | passos `art-material` e `art`                 | Material de arte, Die Cut; Arte                          |
| Família (agrega a Categoria do grupo) | `families`; `product_families`                | Grupo de produto (família)                               |
| Grupo; Linha de produto               | `product_lines`; `AD_CODLINHA`                | Linhas                                                   |
| Condições de pagamento                | `payment_conditions`                          | Formas de pagamento                                      |
| Master control, Entrega N, Amostra N  | `src/lib/order-kind.ts`                       | Pedido pai e filhos                                      |
| Dashboard (o início da equipe)        | `/app`, `control-tower.ts`                    | Control Tower                                            |
| Layout da Embalagem                   | item `art__<produto>` do passo `art`          | Arte, Artwork (o arquivo)                                |
| Solicitação de Container              | `freight_bookings`; `booking-selection`       | Solicitação de Booking; Seleção de Booking               |

## Mapa dos documentos

**O processo e a base**

| Assunto                                                      | Documento                                                    |
| ------------------------------------------------------------ | ------------------------------------------------------------ |
| O processo, os papéis                                        | `docs/SCOPE.md`                                              |
| Regras de avanço, avisos, pagamento ao fornecedor, Dashboard | `docs/WORKFLOW.md`                                           |
| Marcos do pedido e o que cada um espera                      | `docs/MILESTONES.md`                                         |
| Menu, passos, Overview, Embalagem e Arte                     | `docs/FLOW_MENU.md`                                          |
| De quem é a vez; lembretes; mesas por papel                  | `docs/TURNS.md`, `docs/REMINDERS.md`, `docs/DESKS.md`        |
| 1º acesso e 1º download do passo                             | `docs/STEP_TOUCHES.md`                                       |
| Convenções de código e de tela                               | `docs/ARQUITETURA.md`                                        |
| Banco, esquema; ambiente e testes                            | `docs/SUPABASE.md`, `docs/AMBIENTE.md`                       |
| Configurações; decisões vigentes                             | `docs/SETTINGS.md`, `docs/OPEN_DECISIONS.md`                 |
| Go-live por fases; a limpeza de 21/12/2026                   | `docs/GO_LIVE.md`, `docs/LIMPEZA_GO_LIVE.md`                 |
| Indicadores prontos; painéis; Painel de SLA                  | `docs/RESUMOS.md`, `docs/DASHBOARDS.md`, `docs/SLA_PANEL.md` |
| Mapa do processo do dono (gerado, não editar)                | `docs/MAPA_PROCESSO.md`                                      |

**Do Book ao pedido**

| Assunto                                                         | Documento                                                                         |
| --------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Books: importação, itens, fotos, travas, NCM, previsão de preço | `docs/BOOKING.md`                                                                 |
| Book do GP                                                      | `docs/GP_BOOK.md`                                                                 |
| Supplier dono do processo e autorização da Factory              | `docs/SUPPLIER_PRIMACY.md`                                                        |
| Seleção de itens e Pre-order; as telas da Pre-order             | `docs/SUPPLIER_REQUESTS.md`, `docs/QUOTATION.md`                                  |
| Produto novo por foto na TS e o book dele                       | `docs/WANTED_PRODUCTS.md`                                                         |
| Amostragem antes do pedido                                      | `docs/SUPPLIER_SAMPLING.md`                                                       |
| Reposição, Trade Sales, Estratégia de compra                    | `docs/PURCHASE_DEMAND.md`                                                         |
| Cadastrar produto; produto novo; variações                      | `docs/PRODUCT_REGISTRATION.md`, `docs/NEW_PRODUCT.md`, `docs/PRODUCT_VARIANTS.md` |
| Fotos e vídeos do produto, de todas as etapas                   | `docs/PRODUCT_MEDIA.md`                                                           |
| Criar pedido e o envio ao Sankhya                               | `docs/INQUIRY_ORDER.md`                                                           |
| Pedido de compra; programação e calendário                      | `docs/PURCHASE_ORDER.md`, `docs/PURCHASE_SCHEDULE.md`                             |
| Contrato, folha do pedido, imagens do produto                   | `docs/ORDER_SIGNATURE.md`                                                         |

**Do pedido à entrega**

| Assunto                                            | Documento                                                                  |
| -------------------------------------------------- | -------------------------------------------------------------------------- |
| Bolsão das agências; artes; preços das agências    | `docs/AGENCY_POOL.md`, `docs/ARTWORK.md`, `docs/AGENCY_RATES.md`           |
| Certificação e memorial                            | `docs/CERTIFICATION.md`                                                    |
| Pré-produção e produção                            | `docs/PRODUCTION.md`                                                       |
| Inspeção por produto e dados para o booking        | `docs/INSPECTION_SHEET.md`                                                 |
| Pedidos de amostras; passo Amostra                 | `docs/SAMPLE_ORDER.md`, `docs/SAMPLE_FLOW.md`                              |
| Solicitação de Container e inspeção parcial        | `docs/FREIGHT_BOOKING.md`                                                  |
| Container na origem; documentos de carga; embarque | `docs/ORIGIN_CONTAINER.md`, `docs/SHIPPING_DOCS.md`, `docs/IMPORT_FLOW.md` |
| Entrega; recebimento; estoque                      | `docs/DELIVERY.md`, `docs/RECEIVING.md`, `docs/INVENTORY.md`               |

**Cliente e vendas**

| Assunto                                                           | Documento                                                                                          |
| ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Nova solicitação e condições; TS e Venda                          | `docs/ORDER_TERMS.md`, `docs/REQUEST_SCREENS.md`                                                   |
| Ficha da solicitação; listas; tabelas padrão                      | `docs/REQUEST_SHEET.md`, `docs/ORDER_LEVEL_LISTS.md`, `docs/ORDER_TABLES.md`                       |
| "Use a linha de visão de produto nesta tela" (pedido do dono)     | `docs/LINHA_DE_VISAO.md`                                                                           |
| Clientes; grupos econômicos; RCA; histórico de compras            | `docs/CUSTOMERS.md`, `docs/ECONOMIC_GROUPS.md`, `docs/CUSTOMER_RCA.md`, `docs/PURCHASE_HISTORY.md` |
| Pagamento do cliente; venda por pedido; ordem de venda; comissões | `docs/CUSTOMER_PAYMENT.md`, `docs/ORDER_SALE.md`, `docs/SALES_ORDERS.md`, `docs/COMMISSIONS.md`    |
| Carteira, atendimento, trade e painel comercial                   | `docs/TRADE_COMERCIAL.md`                                                                          |

**Pessoas e acessos**

| Assunto                                                       | Documento                                                                     |
| ------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Telas por papel e função; equipe interna e externa            | `docs/ACCESS.md`, `docs/EQUIPE_ACESSOS.md`                                    |
| Parceiros: acessos, tipos; Famílias e o mapeamento            | `docs/PARTNER_ACCESS.md`, `docs/PARTNER_TYPES.md`, `docs/PARTNER_FAMILIES.md` |
| Dashboards do parceiro: atividades e financeiro com a Wellmix | `docs/PARTNER_DASHBOARDS.md`                                                  |
| Visão por perfil do administrador; carga de teste             | `docs/PROFILE_VIEW.md`, `docs/CARGA_TESTE.md`                                 |
| Conversas; tradução automática                                | `docs/CHAT_IDENTITY.md`, `docs/TRANSLATION.md`                                |
| Modo Sugestão; avaliar as sugestões da equipe                 | `docs/SUGESTOES.md`                                                           |
| Treinamento; Guia Wellmix; Gestão do projeto                  | `docs/TRAINING.md`, `docs/GUIDE.md`, `docs/PROJECT_MANAGEMENT.md`             |
| Roteiros entre usuários; aplicativo instalável; vídeos        | `docs/INTERACOES.md`, `docs/PWA.md`, `docs/videos/README.md`                  |

**Sankhya e integrações**

| Assunto                                                      | Documento                                             |
| ------------------------------------------------------------ | ----------------------------------------------------- |
| Credenciais, cargas, rodada diária, quem manda em cada campo | `docs/SANKHYA.md`                                     |
| Mapa da integração; pedidos (carga pausada)                  | `docs/SANKHYA_INTEGRACAO.md`                          |
| Análises dos pedidos e do `TRACK_ID`                         | `docs/SANKHYA_PEDIDOS.md`, `docs/SANKHYA_TRACK_ID.md` |
| Regras de Processos; outros adaptadores                      | `docs/PROCESSES.md`, `docs/INTEGRATIONS.md`           |

O que não vale mais está em `docs/historico/`, inclusive o índice completo que este arquivo tinha até 22/12/2026 (`docs/historico/INDICE_CLAUDE.md`).

**Para manter assim** (dono, 21/12/2026): decisão nova reescreve "A regra que vale hoje" do documento do assunto. Este arquivo só muda quando nasce uma regra fixa, um padrão de tela, um nome ou um documento novo. O teste `tests/unit/docs-map-rule.test.ts` confere o tamanho, os documentos citados e os que ficaram fora do mapa.

## Um caminho só, dados preservados (dono, 21/12/2026; D0 de docs/LIMPEZA_GO_LIVE.md)

Substitui a "evolução aditiva" (não remover telas, rotas, campos ou dados), que deixava o caminho antigo no código ao lado do novo.

1. **Dados de produção**: nunca apagar nem reescrever em massa sem a cópia antes (`backup_<assunto>_<data>`, fora do alcance do portal), o sim do dono para aquela operação (com a contagem) e o registro na Auditoria e no documento do assunto. Dados de teste saem pelo mesmo rito.
2. **Tela ou rota substituída** por decisão do dono: a nova entra e a antiga sai na mesma entrega (página, ações, textos, menu, contadores, Pendências, avisos e testes). O endereço antigo só leva para a nova. Tela sem entrada ganha entrada ou sai; esconder do menu só vale para tela que ainda vai ser exercitada (ex.: Sourcing, Marketing, Pós-venda, Histórico, que voltam quando o Mapa chegar nelas).
3. **Código do caminho aposentado**: sai na mesma entrega. Fica só a leitura de registros antigos que ainda precisam dela, isolada e com a data de saída; os pendentes antigos são migrados uma vez, com o sim do dono.
4. **Colunas e tabelas**: saem do código e ficam no banco; apagar coluna ou tabela só numa entrega de limpeza, com cópia e o sim do dono. A publicação do esquema segue só aditiva.
5. **Documentos**: a regra que vale fica no alto do documento do assunto e o histórico vai para o fim; decisão nova reescreve a regra, sem acumular "vale por cima".
6. **Parar e pedir o sim** só para apagar dados, colunas ou tabelas, ou para tirar algo que o dono não mandou tirar. Tirar o antigo que o dono mandou substituir não precisa parar: o PR lista o que saiu.

## Entrega sem perguntar (autorização do dono)

Ao terminar uma tarefa, sem pedir confirmação. Desde 24/11/2026 o dono quer **primeiro a publicação, depois a verificação**, para a postagem sair mais rápido:

1. Abrir o PR para `wellmix` e mesclar logo, sem esperar o CI nem o E2E.
2. Se o PR mexeu em `src/lib/db/schema.ts`, publicar o esquema no **Supabase** junto com a mescla, para o código novo não ir ao ar sem as colunas.
   - O Supabase é o banco de produção desde 11/11/2026, projeto `rokbtrvkzllowyqzcauq`.
   - A migração é só aditiva, com o que falta do `supabase/schema.sql` (`scripts/supabase-missing.ts`, docs/SUPABASE.md "Publicar o esquema"), aplicada pela ferramenta do Supabase.
   - Depois, conferir as colunas por tabela. Se falhar, avisar o dono com o erro.
3. A Vercel publica sozinha depois da mescla. Não esperar nem confirmar a publicação com o dono (pedido dele, 24/11/2026): seguir direto para a verificação.
4. A verificação, logo depois da mescla:
   - se a publicação na Vercel ficou pronta;
   - `npm run lint && npm run typecheck && npm test`;
   - o E2E (`npm run test:e2e`);
   - o CI (`verify`) do PR;
   - os erros em produção (Vercel).
5. O que falhar na verificação se corrige em seguida, num PR novo, pelo mesmo caminho. Se o problema for grave em produção, voltar a publicação anterior pela Vercel e avisar o dono.

Exceções (parar e avisar o dono em vez de mesclar):

- Conflito com a base ou outro PR aberto mexendo na mesma tela ou regra.
- Decisão de negócio tomada sem confirmação do dono.
- Mudança que apaga ou reescreve dados de produção, ou tira tela, rota ou campo que o dono não mandou tirar (seção "Um caminho só, dados preservados").

## Mensagem final (pedido do dono, 13/11/2026)

Toda vez que for parar de responder (a resposta que encerra o turno), termine com uma mensagem final em duas partes, para a próxima decisão ficar fácil:

- **Do meu lado (Claude):** o que ainda falta fazer, o que está rodando ou esperando (CI, merge, publicação) e o que ficou de fora.
- **Do seu lado (dono):** o que você precisa decidir, conferir ou fazer, com o link ou o caminho na tela.

Se nada falta de um dos lados, diga isso ("Do meu lado: nada pendente").
