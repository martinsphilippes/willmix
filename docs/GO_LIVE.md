# Go-live gradual (dono, 02/12/2026)

## A regra que vale hoje

- Go-live gradual (dono, 02/12/2026): o portal entra em uso por fases; com a fase ligada (Configurações → Fases do go-live, `/app/settings/phase`, `settings.rollout`), quem não é administrador só vê as áreas liberadas, no menu, no endereço, nas Pendências, nos avisos e nos lembretes (`src/lib/rollout.ts`, `isPathReleased`; lente presa ao login em `getCurrentUser`, endereço pelo `x-wm-path` do proxy). Fase 1: Books, Consulta (com a criação do pedido), Cadastrar produto e NCM. Tela nova entra numa área de `ROLLOUT_AREAS` (senão nasce oculta; o teste confere). Limpeza dos testes de 02/12/2026 e a cópia em `backup_golive_20261202`.

<!-- fim da regra -->

O portal entra em uso por partes, para a Wellmix controlar o que acontece em
cada etapa. A primeira fase vai **do book até a criação do pedido**: o GP
sobe e trabalha os books, o fornecedor (Supplier de cada book) responde no
portal, o responsável coloca o NCM dos produtos novos quando preciso, o
Cadastro cadastra o produto e o analista cria o pedido na Consulta, que vai
ao Sankhya. O que passa disso fica oculto e é aberto depois, área por área.

## 1. O que a fase faz

Com a fase ligada, quem **não é administrador** (equipe, fornecedores,
parceiros e clientes) só vê as áreas liberadas. O administrador vê tudo,
sempre: é ele quem configura e acompanha.

É uma lente por endereço, por cima das permissões de sempre (funções, perfis
de parceiro, exceções do login). Nada do que está gravado muda: liberar uma
área devolve as telas como estavam, e desligar a fase devolve o portal
inteiro na hora.

A mesma regra vale em sete lugares:

| Onde                           | O que acontece com a área fechada                                                             |
| ------------------------------ | --------------------------------------------------------------------------------------------- |
| Menu lateral e rodapé          | O link não aparece; grupo vazio some                                                          |
| Endereço direto                | A página volta ao início com o aviso "Esta tela ainda não foi liberada nesta fase do go-live" |
| Pendências                     | A pendência que leva à área não aparece (nem conta na bolinha)                                |
| Avisos (sino)                  | O aviso novo não é criado; o antigo fica guardado e fora da lista                             |
| Lembretes de prazo dos pedidos | Não saem enquanto a área **Pedido** estiver fechada, nem para o administrador                 |
| Links dentro das telas         | O link para a área fechada some e fica o texto, como no menu (dono, 21/12/2026, D13a)         |
| Cotação de compra (Pre-orders) | As linhas da cotação de compra somem das Pre-orders da Wellmix e do fornecedor (D13b)         |

Sempre abertas: Pendências, Mensagens, Notificações, Treinamento e Trocar
senha. Com a área Pedido liberada, o lembrete de prazo é um aviso por
pessoa por dia, só para quem responde pelo pedido (docs/REMINDERS.md). O
início dos parceiros são as Pendências; o da equipe é o Control
Tower, que é uma área própria (fechada, a equipe começa pelas Pendências).

Tela que não está em nenhuma área fica fechada: tela nova nasce oculta até
ser posta numa área (o teste confere as pastas de `src/app/app`).

## 2. Áreas

Configurações → **Fases do go-live** (`/app/settings/phase`, só o
administrador): a caixa "Ligar o go-live gradual" e uma caixa por área.

| Área                                   | Telas                                                                                        |
| -------------------------------------- | -------------------------------------------------------------------------------------------- |
| **Books** (fase 1)                     | Books e Seleção de itens; para o fornecedor, Meus books e Importar book                      |
| **Pre-order** (fase 1; antes Consulta) | Pre-orders (negociação, amostragem, convites de book) e a criação do pedido                  |
| **Cadastrar produto** (fase 1)         | O cadastro do produto do book, enviado ao Sankhya                                            |
| **NCM dos itens** (fase 1)             | A classificação fiscal dos itens novos do book                                               |
| Control Tower                          | O início da equipe                                                                           |
| Overview do Backlog                    | A linha do tempo do bloco                                                                    |
| Encomendas e Reposição                 | Encomendas, Reposição e a Nova solicitação (TS e Venda)                                      |
| Estratégia e cotação de compra         | Estratégia de compra, cotações de compra e fichas técnicas                                   |
| Pedido                                 | Pedidos e os passos do bloco Pedido; liga também os lembretes de prazo                       |
| Produção                               | Da pré-produção ao embarque                                                                  |
| Entrega                                | Da LPCO à armazenagem, Containers e Fretes                                                   |
| Vendas                                 | Estoque, ofertas, ordens de venda, carteira, vitrine, pós-venda e marketing                  |
| Financeiro                             | Financeiro, Contas a pagar, comissões, multas e conta corrente                               |
| Painéis                                | Painéis por área e Painel de SLA                                                             |
| Cadastros                              | Produtos, Clientes, Condições de pagamento, Famílias (Categoria), Materiais, tabelas Sankhya |
| Gestão                                 | Equipe, Parceiros, Configurações e Auditoria para quem não é administrador                   |

Salvar muda o menu das sessões abertas sozinho, em até um minuto (o carimbo
do acesso leva a fase). Cada gravação vai para a Auditoria
(`settings.rollout`).

## 3. O pedido criado na fase 1

O analista cria o pedido na Consulta (`/app/supplier-requests/<id>/order`),
e o pedido vai ao Sankhya como sempre. No portal, com a área Pedido fechada,
ele não gera pendência, aviso nem lembrete para o fornecedor e para a
equipe: fica guardado, e o administrador o vê em Pedidos. Quando a área
Pedido for liberada, as pendências do pedido aparecem para quem deve agir.

O "Histórico do Sankhya em espera" (Configurações → Ferramentas de
implantação) saiu do portal em 21/12/2026 (decisão D2 do dono,
docs/LIMPEZA_GO_LIVE.md); `/app/settings/go-live` leva às Configurações.

## 4. Onde fica no código

- `src/lib/rollout.ts` (puro): as áreas e os endereços de cada uma
  (`ROLLOUT_AREAS`), as sempre abertas (`ROLLOUT_ALWAYS`), a fase 1
  (`ROLLOUT_PHASE_ONE`) e a regra `isPathReleased`.
- `src/lib/services/rollout.ts`: lê e grava `settings.rollout`
  (`loadRollout`, `saveRollout`, `areaReleased`).
- `src/lib/auth/session.ts`: `getCurrentUser` prende a lente da fase ao login
  que não é administrador (`attachRollout`), com o endereço pedido, que o
  `src/proxy.ts` repassa no cabeçalho `x-wm-path`.
- Menu: `src/lib/nav.ts` (`pick`, `teamAreaLink`, `phaseStartPath`).
  Página: `requireScreen` (`src/lib/auth/guard.ts`) e o início
  (`src/app/app/page.tsx`). Pendências: `tasksForFunctions`
  (`src/lib/task-owner.ts`). Avisos: `notify`
  (`src/lib/services/notifications.ts`) e `linkInPhase`
  (`src/lib/auth/phase.ts`) no sino e na lista. Lembretes: `runReminders`
  (docs/REMINDERS.md).
- Links entre telas (dono, 21/12/2026, D13a e D13b de
  docs/LIMPEZA_GO_LIVE.md), em `src/lib/auth/phase.ts`, sempre no servidor:
  `canOpenLink(user, tela, endereço?)` é o `canOpen` dos links (a tela que o
  login abre e a área liberada; o `canOpen` e o `requireScreen` continuam
  para o resto); `phaseHref(user, link)` devolve o link ou nulo;
  `<PhaseLink>` (`src/components/phase-link.tsx`) mostra o texto com a área
  fechada; as ligações entre book, consulta, produto e pedido
  (`entityLinkAccess`) já seguem a fase; a tela do cliente recebe a bandeira
  pronta (ex.: `canOpenOrders`, `showProducts`). A cotação de compra:
  `purchaseQuotesInPhase` esconde as linhas dela na lista das Pre-orders e
  nas Consultas do fornecedor, e o endereço dela na Consulta não abre. A
  mesa de trabalho (`/app/tasks/desk`) esconde, como as Pendências, o que
  leva a uma área fechada. O teste `tests/unit/phase-links.test.ts` reprova
  o `href` novo para outra área nas telas da fase 1 sem a condição da fase.
- Tela: `src/app/app/settings/phase/page.tsx`, ação `saveRolloutAction`
  (`src/app/app/actions/rollout.ts`), textos em `src/i18n/modules/rollout.ts`.
- Testes: `tests/unit/rollout.test.ts` e `tests/unit/phase-links.test.ts`.

As Server Actions não mudam: quem tem a permissão continua podendo executar
(o analista cria o pedido porque tem a tela Pedidos e a ação "Gerar pedido de
compra", mesmo com a área Pedido fechada no menu).

## 5. Limpeza de 02/12/2026

Antes do go-live, a pedido do dono, saiu o que foi criado nos testes: 7
books (206 itens), 6 consultas, 5 cotações de compra com respostas e
decisões, 2 pedidos e 7 encomendas de teste, conversas, rascunhos, 327
documentos desses registros, o histórico deles e os 34.332 avisos antigos
(quase todos "Atrasado" de pedidos do histórico). Saíram também 11 logins de
teste. A numeração de books, consultas e cotações recomeça do 1; a dos
pedidos do portal, de 10000001. A das encomendas continua (16 em diante),
porque há encomendas vindas do Sankhya com número.

Ficaram os cadastros e os pedidos vindos do Sankhya, os outros logins e as
configurações. Uma cópia do que saiu está no banco, no esquema
`backup_golive_20261202` (fora do alcance do portal). Os arquivos dos
documentos apagados continuam no armazenamento.

## 6. Abrir a próxima fase

1. Configurações → Fases do go-live: marcar a área e salvar.
2. Pedido: antes de marcar, lembrar que os pedidos que vieram da carga do
   Sankhya (`snk-…`) estão ocultos e a carga dos pedidos está pausada desde
   15/12/2026, até o de-para da situação nova (docs/SANKHYA_INTEGRACAO.md,
   9.8): na área Pedido aparecem só os pedidos criados no portal. E os
   lembretes de prazo voltam no dia seguinte: um aviso por pessoa por dia,
   para o analista dono do pedido e quem tem a função do item (sem dono, o
   administrador). Os pedidos da carga do Sankhya não geram lembrete
   enquanto estão ocultos; quando a carga voltar, decidir se geram
   (docs/REMINDERS.md, seção 4).
3. Para um perfil ver uma tela que ele não tinha, o caminho é o de sempre
   (Funções e acessos, Acessos externos): a fase só esconde, nunca concede.
