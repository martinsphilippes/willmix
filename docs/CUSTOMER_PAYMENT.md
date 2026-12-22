# Forma de pagamento do cliente e boletos

Pedido do dono (15/11/2026). Na área de pagamento do pedido, a Wellmix escolhe a **forma de pagamento** do cliente. A forma diz quanto o cliente paga e em que momento do pedido. Em cada momento, o financeiro gera o boleto no Sankhya, e o portal traz o boleto para o cliente e o vendedor verem, pagarem ou cobrarem.

Decisões do dono (15/11/2026):

- A forma 1 da lista ("10% no pedido; 80% no embarque") era a mesma da forma 2. Ficam duas formas de partida:
  - "10% no pedido; 90% no embarque"
  - "20% no pedido; 0% no embarque; 80% na Presença de Carga"
- O boleto nasce no Sankhya. O financeiro gera o boleto lá; o portal avisa quando é a hora e lê os títulos.
- O pedido ganha o campo **Vendedor**, um login da Wellmix escolhido junto com a forma.

## 1. Formas de pagamento (Configurações)

> Desde 03/12/2026 (seção 9) a fonte é uma só: as condições de pagamento do Sankhya, em Cadastros → Condições de pagamento. Esta seção fica como histórico; as regras das parcelas, da alçada e dos juros valem iguais, agora por condição.

Desde 03/12/2026 a tela é **Cadastros → Condições de pagamento** (`/app/payment-conditions`, seção 9; o endereço antigo `/app/settings/payment-plans` leva para lá) e só o administrador acessa. Até 02/12/2026 abria por um botão no cabeçalho das Configurações; o endereço é o mesmo (docs/SETTINGS.md). A tabela é `payment_plans`.

- **Parcelas**: de 1 a 12. Cada parcela tem:
  - um percentual da venda ao cliente;
  - o evento do pedido em que vence: no pedido, no embarque, na Presença de Carga ou na entrega;
  - os dias depois do evento.
- **Soma**: as parcelas precisam somar 100%. Uma parcela de 0% só marca o evento, sem cobrança (como o "0% no embarque").
- **Alçada**: a opção "Solicitar aprovação por alçada" exige escolher quem aprova, um login ativo da Wellmix.
- **Juros**: a forma pode ter juros compostos ao mês, de 0 a 20%. Eles valem só nas **parcelas depois da entrega**, ou seja, evento "Na entrega" com dias. A conta é valor × (1 + juros)^(dias ÷ 30), com o mês de 30 dias e o centavo arredondado para cima a partir de meio.
- **Situação e ordem**: a forma pode ficar inativa (some da escolha no pedido) e tem uma posição na lista.
- **Formas de partida**: quando a tabela está vazia, as duas formas de partida são gravadas na primeira leitura.

## 2. No pedido (seção "Pagamento do cliente")

A seção fica em `/app/orders/<id>#customer-payment`, logo abaixo de "Venda ao cliente". Desde 27/11/2026 (dono), as duas ficam na lateral direita do pedido, sem fixar na rolagem; desde 28/11/2026 (dono), começam abertas e recolhem com um clique. Quem vê é o mesmo (`customerPaymentVisible`, o teste do `customerPaymentView`).

- **Escolher**: quem tem a ação "Gravar a venda ao cliente" (`sale.record`) escolhe três coisas:
  - a forma de pagamento;
  - o vendedor;
  - o **NUNOTA do pedido de venda no Sankhya**, cujos títulos a receber são os boletos deste pedido.
- **Vinda da solicitação** (dono, 16/11/2026): a forma escolhida na Nova solicitação (docs/ORDER_TERMS.md seção 11.10) já vem marcada na escolha enquanto o pedido não tem forma.
- **Cópia da forma**: o pedido guarda uma cópia da forma (`orders.customerPaymentPlan`). Mudar a forma em Configurações depois não muda o pedido.
- **Alçada**: forma com alçada fica "Em aprovação" (`orders.paymentPlanStatus = pending`) e avisa quem responde. Quem responde, ou o administrador, aprova ou recusa, com observação opcional, e quem escolheu e o vendedor recebem o aviso. Forma sem alçada vale na hora.
- **Troca**: a forma pode ser trocada enquanto não há boleto registrado. Depois do primeiro boleto, só o vendedor e o NUNOTA mudam.
- **Parcelas na tela**: para cada parcela aparecem o percentual, o evento (com os dias), a data do evento, o valor (venda × %, mais os juros depois da entrega), o vencimento e o boleto.
  - **Datas dos eventos**:
    - "No pedido" é o dia em que a forma passou a valer, nunca antes da criação do pedido.
    - "No embarque" é a data de embarque informada, ou a conclusão da etapa de embarque.
    - "Na Presença de Carga" é a validação do passo `cargo_presence`, ou o envio dele.
    - "Na entrega" é o início da etapa "Entregue".
  - **Situações**:
    - **Sem cobrança**: parcela de 0%.
    - **Aguardando o evento**.
    - **Gerar o boleto no Sankhya**: o evento aconteceu e não há boleto.
    - **Boleto em aberto**.
    - **Boleto vencido**: vencimento passado sem baixa.
    - **Pago**.
- **Quem vê**:
  - Na Wellmix: quem vê valores e margem, quem grava a venda, o financeiro, o vendedor e quem aprova.
  - O cliente do pedido vê a forma **aprovada**, as parcelas e os boletos.
  - Fornecedores e outros parceiros não veem a seção.
- **Pedido filho**: a rodada da programação de compra não tem forma própria, porque o pagamento é do pedido pai.

## 3. Boletos

- **O momento**: o job de lembretes (`/api/jobs/reminders`, `notifyChargesToIssue`) confere os pedidos com forma aprovada. Quando o evento de uma parcela aconteceu e ela ainda não tem boleto, ele avisa o financeiro e o vendedor, **uma vez por parcela** (`orders.chargeNotices`). O aviso diz "gerar o boleto da parcela N", com o valor, o vencimento e o NUNOTA da venda.
- **Buscar boletos no Sankhya** (financeiro): o portal lê os títulos a receber do pedido de venda com `SELECT * FROM TGFFIN WHERE NUNOTA = <NUNOTA> AND RECDESP = 1 ORDER BY DTVENC, DESDOBRAMENTO`, só leitura, pelo DbExplorer.
  - Os títulos vão para as parcelas que têm valor, na ordem.
  - De cada título o portal lê: NUFIN, vencimento (DTVENC), valor (VLRDESDOB), nosso número (NOSSONUM), linha digitável (LINHADIGITAVEL, CODIGOBARRA ou CODBARRA, o que existir) e a baixa (DHBAIXA = pago).
  - Buscar de novo atualiza os títulos e mantém o PDF registrado à mão quando o título é o mesmo.
- **Busca diária** (dono, 15/11/2026): o job de lembretes (`syncAllSankhyaCharges`) faz a mesma busca todo dia para cada pedido com forma aprovada e o NUNOTA da venda, antes do aviso de "gerar o boleto" e da trava. O boleto pago no Sankhya destrava o pedido no mesmo dia. Pula o pedido com todas as parcelas pagas; sem o Sankhya configurado, não faz nada; o erro de um pedido não impede os outros.
- **Registrar à mão** (financeiro), para cada parcela: vencimento, valor, linha digitável, nosso número, o PDF do boleto (visível ao cliente) e "Pago".
- **Cobrar o cliente**: o vendedor, o financeiro ou quem grava a venda envia ao login do cliente que pediu um aviso com o vencimento e a linha digitável. A seção mostra a data da última cobrança.
- **Cliente**: vê a linha digitável, o nosso número, o valor, o PDF e se está pago.

## 3b. Parcela em aberto trava o pedido (dono, 15/11/2026)

- **Trava**: uma parcela com valor, vencida (o vencimento chegou) e sem pagamento pausa o pedido (`orders.pausedAt`, motivo `payment_open`). É a mesma pausa do canal cinza ou vermelho (docs/DELIVERY.md): nada anda no pedido enquanto ele está pausado. A parcela "no pedido" vence no dia em que a forma passa a valer, então trava na hora até o pagamento.
- **Quando é conferido**: ao escolher ou aprovar a forma, ao buscar os boletos no Sankhya (no botão ou na busca diária), ao registrar o boleto à mão e todo dia no job de lembretes (que pega os eventos do pedido, como o embarque).
- **Avisos**: o administrador, o financeiro e o vendedor recebem "Pedido #n travado: parcela em aberto".
- **Destravar**:
  - **O pagamento entra** (baixa do título no Sankhya ou "Pago" no registro à mão): a trava sai sozinha.
  - **Antes do pagamento, só o administrador** destrava, pelo botão de retomar do aviso de pausa no pedido. As parcelas que travavam ficam **liberadas** (`customerPaymentPlan.releases`, com quem e quando) e não travam de novo; a seção mostra "Liberada pelo administrador em …".
- Pedido já pausado por outro motivo (canal) fica como está; pedido cancelado, rodada da programação e pedido do histórico em espera não travam.

## 4. O que ainda não existe

- **O portal não gera o boleto nem grava título no Sankhya.** Por ora (dono, 15/11/2026) o financeiro gera o boleto no Sankhya e o portal o recebe: pela busca dos títulos ou pelo registro à mão (PDF e linha digitável). A integração para gerar fica para depois. Para o portal gerar sozinho, falta a documentação do serviço (da Amplio ou do banco).
- **O NUNOTA da venda é informado no pedido.** O pedido do portal ainda não tem ligação automática com o pedido de venda do Sankhya.
- **As colunas de TGFFIN** foram escolhidas pelos nomes usuais do Sankhya. Se a linha digitável vier vazia, a coluna dela na base da Wellmix tem outro nome; basta acrescentá-lo em `titleFromRow`.

## 5. Código e testes

- **Conta**: `src/lib/customer-payment.ts` (`planProblem`, `withInterest`, `customerSchedule`, `chargesFromTitles`).
- **Serviço**: `src/lib/services/customer-payment.ts` (`listPaymentConditions`, `listCustomerConditions`, `isCustomerCondition`, `savePaymentConditionTerms`; até 02/12/2026 `listPaymentPlans` e `savePaymentPlan`; `chooseOrderPaymentPlan`, `decideOrderPaymentPlan`, `customerPaymentView`, `syncSankhyaCharges`, `saveManualCharge`, `chargeCustomer`, `notifyChargesToIssue`).
- **Ações**: `src/app/app/actions/customer-payment.ts`.
- **Telas**: `src/app/app/orders/[id]/_components/customer-payment.tsx`, `src/app/app/payment-conditions/page.tsx` e `src/app/app/payment-conditions/[id]/page.tsx` (o antigo `src/app/app/settings/payment-plans/page.tsx` só redireciona).
- **Textos**: `src/i18n/modules/customer-payment.ts`.
- **Banco** (aditivo):
  - tabela `payment_plans` (mantida, não é mais semeada nem lida para escolher);
  - em `payment_conditions` (03/12/2026): `installments`, `requiresApproval`, `approverUserId`, `monthlyInterestPercent` e `customerUse`;
  - em `orders`: `customerPaymentPlan`, `paymentPlanStatus` (com índice), `customerCharges`, `chargeNotices` e `sellerUserId`.
- **Testes**: `tests/unit/customer-payment.test.ts` e `tests/e2e/customer-payment.spec.ts`.

## 9. Uma fonte só: as condições de pagamento do Sankhya (dono, 03/12/2026)

Decisão do dono: a forma de pagamento do cliente é uma **condição de pagamento do Sankhya** (TGFTPV, CODTIPVENDA; tabela `payment_conditions`, trazida pela carga diária). As duas formas que só existiam no portal saem.

### 9.1 A tela

- Item próprio em **Cadastros → Condições de pagamento** (`/app/payment-conditions`, `PAYMENT_CONDITIONS_PATH`), logo depois de Clientes, só para o administrador. Substitui **Formas de pagamento**: o endereço antigo `/app/settings/payment-plans` leva para lá, e a aba "Condições de pagamento" da Integração Sankhya saiu (`?tab=payment` também leva para lá).
- A lista é a tabela padrão (busca, ordem e páginas do `<Table>`): código, descrição, ativa, "Venda TS", parcelas, alçada e observação. O código e a descrição são do Sankhya e não se alteram no portal; não há "Nova" (a condição nasce no Sankhya e chega pela carga).
- Cada condição abre a parte do portal (`/app/payment-conditions/<id>`), o mesmo editor das antigas formas: parcelas pelos marcos do pedido (% + evento + dias, somando 100%), alçada com quem aprova, juros ao mês depois da entrega, observação e a marca **Venda TS** (`customerUse`; até 22/12/2026, "Usada para cliente"; só o nome mudou, e ela continua valendo para TS, Venda e a escolha no pedido).
- **Lápis na linha** (dono, 22/12/2026: "um botão mais rápido para alterar os campos dessa tabela"): abre numa caixa os mesmos campos da página da condição (`ConditionForm`, um formulário só) e grava sem sair da lista; o filtro, a ordem e a página da tabela ficam. O erro aparece na caixa, com o digitado.
- **Toggles na lista** (dono, 22/12/2026): "Ativa" e "Venda TS" mudam na própria célula e gravam no clique (`togglePaymentCondition`, na Auditoria). Recusado, o motivo aparece embaixo do toggle.
- **Venda TS sem parcelas** (dono, 22/12/2026): chave em Configurações → Encomendas e vendas (`paymentTermsOptional`), que nasce ligada. Ligada, a condição sem parcelas pode ser marcada e é oferecida, sem a previsão e sem os boletos por parcela. Desligada, exige as parcelas somando 100%, e a marcada sem parcelas deixa de ser oferecida (a lista avisa). Parcelas preenchidas somam 100% sempre.
- **"Ativa" mudada no portal vale sobre a do Sankhya**: a escolha fica em `activeOverride`, e a carga não a desfaz. Quando o Sankhya passa a dizer o mesmo, a escolha sai e a condição volta a seguir o Sankhya. "Ativa" vale para o portal inteiro, também no "Tipo de negociação" do pedido de importação.
- A carga do Sankhya só mexe na descrição e na situação (com a exceção acima); a parte do portal fica.

### 9.2 Na Nova solicitação e no pedido

- A Nova solicitação oferece as condições **ativas no Sankhya**, com o nome "código · descrição" (`isCustomerCondition`, `anyCustomerMarked`, `listCustomerConditions`, `offeredToCustomer`). A cópia em `orderTerms.paymentPlan` leva o id da condição (`planId`) e o CODTIPVENDA (`conditionCode`).
  - **Com alguma marcada "Venda TS"**: só as marcadas e ativas, com as parcelas certas ou, com "Venda TS sem parcelas" ligada, sem parcelas.
  - **Sem nenhuma marcada** (resposta do dono, 03/12/2026): todas as ativas, também as sem parcelas (essas sem a previsão das parcelas). O dono vai pedir ao técnico para a view deixar só as condições que podem ser usadas; a tela mostra o aviso (informação) de que todas as ativas estão sendo oferecidas.
  - A situação (ativa ou não) vem do Sankhya: a carga lê a versão mais nova de cada condição na TGFTPV com todas as colunas (`DHALTER` mais novo, coluna `ATIVO`); se a consulta falhar (sem a coluna), volta à consulta antiga, só com o código e a descrição, e a condição fica ativa.
- Sem nenhuma condição ativa, a solicitação segue sem a forma, e o administrador vê o aviso com o link para a tela (`data-no-customer-conditions`).
- O CODTIPVENDA da condição do cliente vai na **ordem de venda**, não no pedido de compra (confirmado pelo dono, 03/12/2026).
- No pedido, a escolha da forma oferece as mesmas condições; a cópia em `orders.customerPaymentPlan` leva também `conditionCode`. Trocar só o vendedor ou o NUNOTA mantém a forma gravada, mesmo que ela seja uma forma antiga do portal ou uma condição desmarcada depois.
- A ordem de venda aberta da oferta de um pedido nasce com a condição escolhida (`sales_orders.paymentConditionId`), e o CODTIPVENDA dela vai na nota de venda. O `orders.paymentConditionId` do pedido de compra continua sendo a condição da compra (vem do Sankhya) e não muda.
- Os pedidos e as solicitações antigos guardam a cópia da forma do portal e seguem iguais (parcelas, alçada e boletos). A tabela `payment_plans` fica no banco, sem uso.

### 9.2.1 A lista é a de importação (técnico do Sankhya e dono, 03/12/2026; vale por cima)

- O técnico indicou a view **`VW_AD_CONDPAGTO_IMPORT_WELL`**: as 41 condições de importação ativas, com o `COD_TIPO_NEGOCIACAO`, que vai no CODTIPVENDA do pedido. A `VW_AD_TIPONEGOCIACAO_WELL` é a lista de venda do Sankhya e o portal não a usa.
- Decisão do dono: as 41 valem para o portal inteiro, no "Tipo de negociação" do pedido de importação e também na forma de pagamento do cliente.
- A carga das condições lê a view numa consulta só (`runImportConditionsLoad`, `upsertImportConditions`, `IMPORT_PAYMENT_VIEW`):
  - as condições da view ficam ativas, com o nome dela;
  - as outras condições do Sankhya ficam **inativas**, sem ser apagadas: as parcelas, a alçada e os juros delas ficam guardados;
  - a condição criada no portal não muda;
  - view vazia não muda nada.
- Se a view falhar, a carga volta à TGFTPV, como antes.
- A regra do "Venda TS" não mudou. Enquanto nenhuma estiver marcada, o cliente vê as ativas, que agora são as 41.

### 9.3 Demonstração e testes

- No modo memória, a demonstração (`seedDemo`) traz duas condições marcadas para cliente, com as parcelas das antigas formas de partida (códigos 9001 e 9002, origem "portal").
- Testes: `tests/unit/customer-payment.test.ts`, `tests/unit/order-terms.test.ts`, `tests/unit/nav.test.ts`, `tests/unit/rollout.test.ts` e `tests/e2e/customer-payment.spec.ts`.
