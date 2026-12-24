# Painel de SLA

Cada analista da Wellmix vê o que está devendo, pelo prazo, nas solicitações e pedidos que caíram para ele, e o que está atrasado com parceiros para ele cobrar. Quem tem equipe vê também o painel de todos abaixo dele; o administrador vê todos.

## A regra que vale hoje

- **Toda atividade e pendência tem prazo, configurável no portal** (dono, 24/12/2026: "Todas as atividades e pendências tem que ter prazo configurável no portal"). Nada aparece como "Sem prazo" por falta de configuração. O campo novo é **Configurações → "Prazo de cada atividade"**, no fim das abas Book e Pre-order, Trade Sales e vendas, Pedido e produção e Entrega e containers.
- **De onde sai o prazo**, por tipo de pendência (`DUE_RULES`, `src/lib/activity-due.ts`; tipo novo sem regra não compila):
  1. o campo próprio que já existia (convite do book, resposta da Pre-order, amostragem, bolsão das agências, resposta do agente de carga, vencimento da fatura, atendimento da carteira, cadastro do produto, artes e assinatura do contrato);
  2. os itens do pedido seguem **Prazo por marco**;
  3. as demais, "Prazo de cada atividade": dias corridos desde que a atividade começou (a resposta de mensagem conta dias úteis). Zero é no mesmo dia; vazio volta ao padrão, mostrado no campo;
  4. parcela ao Supplier e atividade de trade têm a data escolhida no próprio registro.
- **O mesmo prazo em todo lugar**: Pendências, casos do menu, listas de nível 1, mesas, Control Tower e este painel. Quem completa o prazo das pendências é `withActivityDue` (`src/lib/services/activity-due.ts`); as listas usam `activityDueAt` com `activityDays()`.
- A atividade cujo marco ainda não começou mostra o prazo do marco em andamento, que é o que a segura.
- Mudar o prazo vale na hora para o que já está aberto e não envia avisos. Os três acompanhamentos da produção também mudam aqui (`refreshFollowups` refaz a data guardada no resumo dos pedidos).
- Teste: `tests/unit/activity-due.test.ts` (nenhuma pendência sem prazo; nenhuma tela com `dueAt={null}`).

Padrões escolhidos na entrega (o dono ajusta nas Configurações):

| Aba                  | Atividade (padrão, em dias)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Book e Pre-order     | Preencher o book pedido ao parceiro (5); Fechar o book em rascunho (2); Trabalhar os itens do book fechado (5); Books de produtos novos (2); TS para a definição final (2); Login do Supplier a criar (1); Classificar NCM (2); Validar amostragem (2); Aprovar produto novo (1); Revisar ficha técnica do fornecedor (2); Criar pedido da Pre-order (2); Sourcing sob demanda (5)                                                                                                                                                                                                                     |
| Trade Sales e vendas | Enviar a reposição em rascunho (2); Confirmar pedido (3); Login do cliente a definir (1); Estratégia de compra (2); Aprovação da estratégia de compra (1); Pedido de compra da estratégia (1); Envio da estratégia com pendência (1); Pre-order de compra a decidir (1); Pre-order de compra sem resposta (1); Caixa inner da Pre-order a definir (1); Oferecer a amostra ao cliente (7); Oferecer o produto com a venda ativada (7); Agendar a entrega da ordem de venda (3); Cobrar confirmação de atendimento (3); Pós-venda (7); Responder mensagem (1 útil); Liberar o produto para a vitrine (5) |
| Pedido e produção    | Iniciar o trabalho do bolsão das agências (2); Aprovar a foto comercial (2); Corrigir arte (2); Confirmar recebimento (3); Inspeção, contada do início da produção (7); 1º follow, contado do início da produção (5); 2º follow, contado do início da produção (15); 3º follow, contado do início da produção (25); Corrigir SKU reprovado (3); Inspecionar de novo (3); Mudança do ETD (1); Montar a Solicitação de Booking (2); Cotação de frete (2); Fotos reais (5); Itens para revisão (2); Corrigir o erro do Sankhya (1)                                                                        |
| Entrega e containers | Conferir a amostra no show room (2); Conferência da qualidade no CD (2); Lote com divergência (3); Fechar a contagem de estoque (3)                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |

<!-- fim da regra -->

## 1. Problema

Até aqui, todos os logins da Wellmix viam a mesma lista de Pendências. Nada era de ninguém: não dava para saber quem está devendo o quê, cobrar pelo prazo ou acompanhar a equipe por cargo.

## 2. Objetivo

- Toda pendência da Wellmix tem um dono, escolhido sozinho pelo sistema (ninguém escolhe à mão).
- Cada pessoa vê o que deve: atrasado, vence hoje, próximos 7 dias, depois.
- O chefe vê o próprio painel e o de todos abaixo dele. O administrador vê todos e o que está sem responsável.
- Indicador de cumprimento do SLA: etapas concluídas no prazo nos últimos 30 dias.

## 3. Decisões do dono

- **Dono da pendência:** automático, por divisão (segmento). Cada linha de produto pertence a uma divisão: **Wellmix** (Limpeza, Organização, Cutelaria, Cerâmica, Vidros, Mesa posta, Decoração, Eletro, Presentes) ou **WellKids** (Brinquedos, Primeira idade, Funs: infláveis, casa e lazer). Cada analista pertence a uma divisão. A solicitação nova cai no analista da divisão da linha do produto com menos pendências abertas; o pedido herda. (Versão anterior, por carteira de clientes escolhida à mão, foi trocada a pedido do dono; a coluna `parties.ownerUserId` fica sem uso.)
- **Hierarquia:** cada login tem um cargo (Analista, Coordenador, Supervisor, Gerente, Diretor) e a quem responde. A visibilidade segue a árvore, não o cargo. (Desde 16/11/2026 esse campo se chama **Nível** na tela; "Cargo" passou a ser o cargo da pessoa, como Analista Financeiro Jr: docs/ACCESS.md, "Áreas e cargos da equipe".)
- **Conteúdo:** pendências da Wellmix e, à parte, atrasos de parceiros nos clientes da carteira.

## 4. Modelo de dados (aditivo)

| Tabela          | Coluna          | Observação                                                                   |
| --------------- | --------------- | ---------------------------------------------------------------------------- |
| `users`         | `jobLevel`      | enum `analyst`, `coordinator`, `supervisor`, `manager`, `director`; opcional |
| `users`         | `managerUserId` | a quem responde; opcional; índice `by_manager`                               |
| `users`         | `division`      | `wellmix` ou `wellkids`: divisão que o analista atende; opcional             |
| `product_lines` | `division`      | divisão da linha; opcional                                                   |
| `requests`      | `ownerUserId`   | analista responsável (automático); opcional; índice `by_owner`               |
| `orders`        | `ownerUserId`   | herdado da solicitação; opcional; índice `by_owner`                          |
| `parties`       | `ownerUserId`   | da versão por carteira; sem uso                                              |

`Task` (src/lib/services/tasks.ts) ganhou `customerId` e `ownerUserId` (em memória, não são colunas; o dono vem da solicitação ou do pedido). Ele vale nas pendências de etapa, embalagem, solicitação (RFQ, escolher fornecedor, confirmar sinal), pós-venda, revisão, sourcing sob demanda e pagamento ao fornecedor.

## 5. Regras

1. Dono da pendência = `ownerUserId` da solicitação (ou do pedido), se for um login ativo da Wellmix. Senão, "Sem responsável" (produto fora do catálogo, linha sem divisão, divisão sem analista ou dado de antes da regra).
   1a. Escolha automática (`pickOwner`): produto → linha → divisão → analistas ativos da divisão → o com menos pendências abertas (solicitações antes do pedido + pedidos em andamento); empate pela ordem do nome. Feita ao criar a solicitação (inclusive lote e "Adicionar produto"); o pedido copia ao nascer.
   1b. "Distribuir agora" (admin) aplica a mesma regra a tudo que está aberto e sem responsável.
2. Quem vê quem (`visibleTeamIds`): o administrador vê todos os logins da Wellmix e "Sem responsável". Os demais veem o próprio painel e o de toda a equipe abaixo (subordinados e os deles). Escolher pelo endereço (`?u=`) alguém fora disso cai no padrão.
3. O padrão é "Todos" para quem tem equipe (ou é admin) e o próprio painel para quem não tem.
4. Atrasos de parceiros (não contam como atraso do operador, mas aparecem para ele cobrar):
   - etapa do pedido vencida com pendência de parceiro (fornecedor, agência, despachante, marítimo, transportador, cliente);
   - RFQ aberta sem resposta depois do prazo da solicitação;
   - embalagem da agência vencida.
5. SLA cumprido: etapas concluídas nos últimos 30 dias, com prazo, concluídas até o dia do prazo (dia em Brasília), por dono da carteira.
   5a. Mensagens (Controladoria de mensagens, `/app/messages/control`): quem escreve por último passa a bola ao outro lado. Assunto com a bola na Wellmix vira pendência "Responder {empresa}" (`message_reply`) com prazo de 1 dia útil (padrão de "Prazo de cada atividade") contado da última mensagem (sexta 15h → segunda 15h); o dono é o último login da Wellmix que escreveu no assunto (ninguém ainda → "Sem responsável"). A controladoria mostra, por assunto, com quem está a bola, há quanto tempo o outro lado espera, o prazo, a última mensagem e o analista; indicadores (com a Wellmix, atrasadas, com a empresa, respondidas no prazo e tempo médio nos últimos 30 dias), filtros por empresa e produto, visão por produto e CSV. Operador vê os assuntos em que escreveu e os sem analista; administrador vê todos (e pode pedir "só os meus"). Quem é de fora não abre a controladoria.
6. Só o administrador muda cargo, chefe, divisão do analista e divisão da linha. São recusados: chefe de si mesmo e ciclo (o chefe escolhido está abaixo da pessoa). Tudo vai para o histórico (`team.member`, `team.line_division`, `team.distribute`).

## 6. Telas

- **Início → Painel de SLA** (`/app/sla`, toda a Wellmix):
  - Tabela da equipe (quem tem equipe): pessoa (recuada pela árvore), cargo, divisão, atrasadas, vencem hoje, próximos 7 dias, parceiros atrasados e % no prazo.
  - Cartões de totais menores, que funcionam como filtros (`?show=overdue|today|week|later|partner|onTime`): tocar num deles abre, embaixo, na mesma tela, a tabela em linhas daquele grupo (pendência, detalhe, cliente, responsável quando a visão é de todos, aguardando quem, prazo e Abrir). Sem escolha, a tabela mostra todas as pendências da pessoa. O cartão "Etapas no prazo (30 dias)" abre a tabela das etapas por trás do indicador (pedido, etapa, cliente, prazo, concluída em, no prazo ou fora do prazo).
  - Marcos (fase 4c, docs/MILESTONES.md): as linhas mostram o marco do pedido no lugar da etapa, e o cartão "Por marco" traz os mesmos números da visão escolhida agrupados pelos 16 marcos. Os prazos continuam os das etapas.
- **Gestão → Equipe e divisões** (`/app/team`, só admin): cargo, divisão e "responde a" de cada login (a lista do chefe já esconde ele mesmo e quem está abaixo), a divisão de cada linha de produto e o botão "Distribuir agora".

## 7. Segurança

- Só leitura no painel; leitura no servidor.
- Quem não é da Wellmix não abre (`slaBoardFor` recusa).
- Escrita só por Server Action com zod e papel de admin, conferido de novo no serviço.

## 8. Publicação

O esquema (colunas e índices novos) se publica como em docs/SUPABASE.md. Até lá, ninguém tem cargo, chefe ou divisão: o administrador vê tudo em "Sem responsável" e salvar em Equipe e divisões mostra "esquema desatualizado". Depois: definir a divisão de cada linha e de cada analista e tocar em "Distribuir agora" para o que já está em aberto.

## 9. Melhorias futuras

- Aviso diário por e-mail/sino para cada operador com o que vence hoje e o que atrasou; resumo semanal para o chefe.
- Dono por função (compras × logística) quando a equipe crescer.
- Histórico do % no prazo por mês e por pessoa (gráfico).
- Reatribuir à mão uma solicitação específica (exceção), com histórico.
- Escolher a linha (e a divisão) na solicitação de produto fora do catálogo, para ela também cair sozinha.
