# Lembretes de prazo dos pedidos (dono, 02/12/2026)

## A regra que vale hoje

- Lembretes de prazo dos pedidos (dono, 02/12/2026): um aviso por pessoa por dia com a lista dos pedidos dela (`reminders.digest` em `settings`), na Wellmix só para o analista dono (`orders.ownerUserId`) e quem tem a função do item pela regra das Pendências (`wellmixReminderRecipients`, `src/lib/reminder-recipients.ts`; sem dono, o administrador), o job `/api/jobs/reminders` com cada passo isolado e `failed` no JSON (`src/lib/services/reminders-job.ts`, `src/lib/job-steps.ts`) e os pedidos vindos do Sankhya (seção 4; dono, 02/12/2026): os da carga (id `snk-…`, `fromSankhyaLoad`) não geram lembrete, a não ser que as Configurações liguem ("Lembrete dos pedidos que vêm do Sankhya", `sankhyaOrderReminders`, padrão Não).

<!-- fim da regra -->

O job diário (`/api/jobs/reminders`, 11:00 UTC) procura os marcos dos pedidos
abertos que venceram, ou que vencem nos próximos dias
(`reminderDaysBeforeDue`, Configurações), com item obrigatório pendente, e
avisa quem está com a vez.

## 1. O problema

Até 01/12/2026 saía **um aviso por marco** para o **papel inteiro**. Com a
Wellmix como responsável do item, o destino era "administradores e
operadores": os 61 logins da equipe. Com cerca de 500 pedidos abertos vindos
do Sankhya, o job de 01/12/2026 criou 13.568 avisos "Atrasado: pedido #…,
Inspeção" em cinco minutos (31 mil em quatro dias), também para fornecedores.

Desde 02/12/2026 o lembrete só roda com a área **Pedido** liberada no go-live
gradual (docs/GO_LIVE.md). As regras abaixo valem a partir do dia em que a
área for liberada.

## 2. Quem recebe

A vez é o papel do primeiro item obrigatório aberto do marco, na ordem em que
os itens nasceram (docs/TURNS.md). Só esse papel recebe, com os itens dele.

| A vez é de                            | Quem recebe                                                                            |
| ------------------------------------- | -------------------------------------------------------------------------------------- |
| Fornecedor e parceiros                | Os logins ativos da empresa do pedido (pedido sem a empresa do papel: ninguém de fora) |
| Arte e certificado com dono por login | Só o designer ou a certificadora que recebe a tarefa, como nas Pendências              |
| Cliente                               | O login solicitante                                                                    |
| **Wellmix**                           | Quem responde pelo pedido (abaixo)                                                     |

**Wellmix: só quem responde pelo pedido.** A regra é a das Pendências por
função (docs/ACCESS.md), sem outra escrita para o lembrete:

1. **Quem tem a função do item**: o operador que veria o item nas Pendências
   dele (`tasksForFunctions`, `src/lib/task-owner.ts`). Compras para os itens
   do pedido, a tela Frete para o embarque e a entrega, "Fazer a arte",
   "Validar a arte" e assim por diante. A tarefa com dono por login (arte,
   validação, certificado e arte final do pedido de compra) vai só para o
   login dela.
2. **O analista dono do pedido** (`orders.ownerUserId`), tenha ou não a
   função do item: ele responde pelo pedido.
3. **O administrador**, quando falta um dos dois: pedido sem analista dono,
   ou item que nenhum operador faz (sinal ao fornecedor, certificado sem
   despachante).

Login suspenso ou fora da equipe não recebe. Operador sem relação com o
pedido (não é o dono e as funções dele não fazem o item) não recebe.

Peças: `wellmixReminderRecipients` (`src/lib/reminder-recipients.ts`, regra
pura) e `runReminders` (`src/lib/services/reminders.ts`), que prende a cada
operador o acesso das funções como está em Funções e acessos antes de
perguntar à porta das Pendências.

## 3. Um aviso por pessoa por dia

Cada pessoa recebe **um aviso por dia**, com a lista dos pedidos dela, em vez
de um por marco:

- **Um pedido só**: o aviso de sempre ("Atrasado: pedido #N, marco" ou "Vence
  em breve…", com os itens que faltam), que abre o pedido.
- **Vários**: o resumo "Pedidos atrasados com você: N" (ou "vencendo em
  breve", ou os dois), com uma linha por pedido e marco ("#N · marco · venceu
  em dd/mm/aaaa"), os atrasados primeiro e o mais antigo no alto. Até 20
  linhas; o resto vira "… e mais N" (a lista inteira está nas Pendências). O
  aviso abre as Pendências já no filtro "Atrasadas".
- O texto sai no idioma do login (pt, en e zh). No sino, um por pessoa; por
  e-mail, também um por pessoa, só com a chave "Enviar avisos por e-mail"
  ligada (nasce desligada; dono, 21/12/2026, D11; docs/SETTINGS.md, seção 6),
  no modelo do tipo do aviso. As cópias simuladas de e-mail e WhatsApp
  pararam na mesma data.

Quem já recebeu o aviso de hoje não recebe outro, mesmo que o job rode de
novo ou que outro marco vença depois: o marco que ficou de fora entra no
aviso de amanhã. A lista de quem recebeu hoje fica em `settings`, chave
`reminders.digest` (dia de Brasília e os logins). O marco guarda o último
lembrete que chegou a alguém (`order_milestones.reminderSentAt`); o marco
sem ninguém para receber (fornecedor sem login) não é marcado.

Enquanto o prazo continuar vencido, o pedido volta no aviso de cada dia.

## 4. Pedido que veio do Sankhya: sem lembrete, com opção nas Configurações

**Decisão do dono (02/12/2026): por ora, os pedidos vindos do Sankhya não
geram lembrete**, com uma opção nas Configurações para ligar.

- **Qual pedido:** o que a carga do Sankhya criou (id `snk-…`,
  `fromSankhyaLoad`, `src/lib/sankhya-origin.ts`). O pedido que nasce no
  portal continua gerando lembrete, também depois de ir ao Sankhya.
- **A opção:** Configurações → "Lembrete dos pedidos que vêm do Sankhya"
  (`sankhyaOrderReminders`, padrão **Não**). Com **Sim**, esses pedidos
  entram no lembrete diário como qualquer outro, pelas regras das seções 2 e
  3 (um aviso por pessoa por dia).
- O marco do pedido que ficou de fora não é marcado
  (`reminderSentAt` continua como estava): ligada a opção, ele entra no aviso
  do dia seguinte.
- O pedido marcado em espera (`orders.held`, docs/SANKHYA.md, "Histórico em
  espera") continua fora do lembrete, com a opção ligada ou não.

O que pesou na decisão (levantamento em produção, 02/12/2026), para quando a
opção for ligada:

- 513 pedidos abertos, **todos** vindos do Sankhya (com `TRACK_ID`), nenhum
  marcado em espera (a marca saiu dos pedidos na carga de 23/11/2026) e
  **nenhum com analista dono**.
- 19.494 itens desses pedidos ainda têm a marca de espera (`requirements.held`),
  11.066 deles pendentes. A marca no item não tira o pedido do lembrete.
- 312 pedidos entrariam no lembrete no primeiro dia (marco vencido ou a até
  3 dias, com item obrigatório pendente): 204 na Inspeção (o relatório de
  inspeção por produto, de 30/11/2026, à espera do fornecedor), 92 no
  Embarque, 15 na Arte e 1 na Nota e transporte. Os 108 que não são da
  Inspeção são itens com a marca de espera.
- Dos 14 fornecedores dos 204 pedidos na Inspeção, só 2 têm login ativo (98
  pedidos); os outros 106 pedidos não têm quem receba.

Com a regra nova, liberar a área Pedido como está daria, por dia, um aviso
para cada um dos 3 administradores (sem analista dono, todos os pedidos da
vez da Wellmix vão para eles), um para cada operador com a função dos itens
(hoje 11: os 9 que geram pedido de compra, entre Compradores, Planner e
Diretoria, e os 2 do Comex interno, pela tela Frete) e um para cada um dos 2
logins de fornecedor: cerca de 16 avisos por dia, no lugar dos 13.568.

## 5. O job e os passos isolados

O job faz mais do que os lembretes: são 15 passos em fila
(`REMINDER_JOB_STEPS`, `src/lib/services/reminders-job.ts`). Antes, os quatro
primeiros (papel das tarefas de arte e certificado, lembretes, parcelas a
fornecedores e recebimento a confirmar) não tinham proteção: um erro neles
derrubava a sincronização com o Sankhya, os pedidos filhos e os boletos, que
vinham depois.

Agora cada passo roda isolado (`runJobSteps`, `src/lib/job-steps.ts`). O JSON
da resposta traz:

- os números dos lembretes no alto: `checked` (marcos abertos olhados),
  `sent` (avisos enviados, um por pessoa), `milestones` e `orders` (o que
  entrou em algum aviso) e `errors` (avisos que falharam ao enviar, quando
  houve);
- o resultado de cada passo pelo nome (nulo no que falhou);
- `ok` (falso com algum passo falhado), `failed` (lista de `{ step, error }`)
  e `ms` (quanto cada passo levou).

A resposta é 200 também com passo falhado: o job rodou. O erro de cada passo
fica no JSON e no log (`[reminders] <passo>`). Dentro dos lembretes, o aviso
de uma pessoa que falha não derruba o das outras.

## 6. Testes

`tests/unit/reminders.test.ts`: o operador sem relação com o pedido não
recebe; sem dono, o administrador; com dono, só ele e quem tem a função; o
login suspenso; um resumo por pessoa com a lista; nada no mesmo dia e de novo
no dia seguinte; o fornecedor com um aviso só; o pedido em espera; o passo do
job que falha não derruba os outros; a regra pura (item só do administrador,
embarque da logística, tarefa com dono por login).
