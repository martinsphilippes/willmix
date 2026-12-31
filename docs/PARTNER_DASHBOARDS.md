# Dashboards do parceiro: Atividades do time e Financeiro com a Wellmix

## A regra que vale hoje

Pedido do dono (30/12/2026): dois dashboards para todos os fornecedores da Wellmix, dentro do Dashboard no menu, no conceito do dashidata (uma leitura em três fases, clique que filtra a tela toda).

| Tela                                                                  | Responde                                                       | Quem abre                                                                                                                   |
| --------------------------------------------------------------------- | -------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Atividades do time (`/app/partner-dashboards/activity`)               | O time está entregando, e no prazo?                            | O parceiro (só a empresa dele); a Wellmix com a tela `partnerActivity` (administrador, diretorias, planejamento), de todos  |
| Financeiro com a Wellmix (`/app/partner-dashboards/finance`)          | Quanto a Wellmix deve, o que já pagou e o que vem pela frente? | O parceiro (só a empresa dele); a Wellmix com a tela `partnerFinance` (administrador ou quem ganhou o Financeiro), de todos |
| Tabela de preços dos serviços (`/app/partner-dashboards/prices`)      | Quanto vale cada serviço                                       | Só a Wellmix com `partnerFinance`                                                                                           |
| Quadro "Situação no financeiro do Sankhya" no passo Sinal e no pedido | O que deste pedido está pago, a pagar e previsto               | A Wellmix com o Financeiro e o Supplier do pedido                                                                           |

**Chave para os parceiros** (dono, 30/12/2026): Configurações → Acesso e manutenção → "Financeiro com a Wellmix para os parceiros" (`partnerFinanceOpen`). Nasce **desligada**: só a Wellmix vê o Financeiro, até os vencidos do Sankhya serem conferidos. Desligada, a tela sai do menu e do endereço de todos os parceiros, com a planilha e o quadro do pedido, seja o que for que Acessos externos diga. Atividades do time não muda.

Parceiro aqui é: Fornecedor (Supplier, Trading, Factory, GP), agências, despachante, transportadora, comex, agente de carga e OCP. Cliente e jurídico não têm estas telas. O parceiro nunca escolhe a empresa pelo endereço: a tela usa a do login (na Visão por perfil, as do perfil).

**Ver em dólar ou em RMB** (dono, 30/12/2026): no Financeiro, a chave Moeda mostra os números em R$, US$ ou RMB, com a cotação do dia à vista (`factsIn`, `VIEW_CURRENCIES`, `src/lib/partner-finance.ts`; parâmetro `c`). É só a leitura: o saldo do Sankhya é em reais, dividido pela cotação de hoje, e não pela do dia de cada título. Sem cotação, a moeda não fica disponível. A planilha segue em reais e na moeda do título.

## Como se lê (as duas telas)

1. **Diagnóstico**: um número grande por métrica, com a comparação e a evolução por mês. Clicar num número faz a tela toda ser lida por ele.
2. **Onde**: um quadro por dimensão. Clicar numa barra filtra tudo; com Shift, soma à escolha. Os filtros aparecem em cima e saem um a um ou todos.
3. **Ação**: a lista por trás do número, com os mesmos filtros (no Financeiro, também em planilha).

O estado fica no endereço (`p` período, `m` métrica, um parâmetro por dimensão), então o link leva à mesma leitura. Os gráficos são feitos em `src/components/dash/`, sem biblioteca; toda coluna tem "Ver em números".

## Atividades do time

- **Concluída**: item do pedido concluído por login do parceiro, resposta de Pre-order e passo de importação dele. Conta quem concluiu.
- **Em aberto**: o que está com a vez do parceiro hoje. É da empresa toda: não tem pessoa.
- **No prazo**: das concluídas que tinham prazo. **Tempo médio**: da vez chegar até concluir. Sem dado, a tela mostra "—", não zero.
- A conta sai de um resumo pronto (`kpi_snapshots`, chave `partner-activity`), refeito quando passa de 10 minutos. As telas nunca leem pedido por pedido.

## Financeiro com a Wellmix

Vem da view do Sankhya **`VW_AD_FINANCEIRO_FORNECEDOR_WELL`**: uma linha por título (`NUFIN`).

| Na tela         | Na view                                                                                       |
| --------------- | --------------------------------------------------------------------------------------------- |
| Conta corrente  | soma de `SALDO_COM_FORNECEDOR_BRL` (positivo: a Wellmix deve)                                 |
| A pagar         | `SALDO_ABERTO_BRL` com `PROVISAO = 'N'`, os vencidos inclusive                                |
| Vencido         | a parte do A pagar com o vencimento antes de hoje                                             |
| Previsto        | `SALDO_ABERTO_BRL` com `PROVISAO = 'S'` (pedido em andamento)                                 |
| Pago no período | `VALOR_BAIXADO_BRL`, pela data da baixa (sem ela, a do vencimento)                            |
| O que ele deve  | título com o saldo negativo: entra na conta corrente e na lista, nunca no A pagar nem no Pago |

- **Ligação**: `COD_FORNECEDOR` é o `sankhyaCode` da empresa; o pedido casa por `NUNOTA` (a dele e as notas que nasceram dela) ou `TRACK_ID`, só com os títulos do fornecedor do pedido.
- **Carga**: `/api/jobs/supplier-titles`, de hora em hora no minuto 33; a primeira que der certo no dia vale, as outras saem na hora. Lê em páginas de 1.000 pelo `NUFIN`, só o que está em aberto ou venceu nos últimos 26 meses, e guarda onde parou. No fim, tira da cópia o que o Sankhya não traz mais (nunca quando a leitura trouxe menos da metade) e refaz os resumos.
- **Tabelas**: `supplier_titles` (cópia só de leitura), `supplier_title_summaries` (um resumo por fornecedor e o de todos), `supplier_title_loads` (andamento, último erro e colunas que faltaram).
- **"Atualizar agora"** (Wellmix) relê só o fornecedor aberto.
- O nome das colunas de data e de documento não veio na especificação: a leitura as reconhece pelos nomes de sempre do Sankhya. O que faltar aparece num aviso na tela, só para a Wellmix.

## Tabela de preços dos serviços

Muitos parceiros ainda não têm o financeiro amarrado no portal. Cada serviço feito vale o preço da tabela, que varia por: tipo de parceiro, parceiro, serviço (passo), Família, Grupo e Supplier do pedido, com validade.

- Campo vazio vale para todos. Quando mais de uma linha serve, vence a mais específica, nesta ordem de força: parceiro, serviço, Supplier do pedido, Grupo, Família.
- **Por pedido**: uma vez por pedido e serviço, feita quando nada dele está em aberto. **Por atividade**: cada uma.
- **Realizado** é o que o time concluiu; **previsto**, o que está com ele, no mês do prazo (sem prazo ou vencido, no mês de hoje).
- É **estimativa**: aparece num quadro à parte, por moeda, e não soma com os títulos. Nada é gravado nem vai ao Sankhya.
- A linha que sai da tabela fica guardada, inativa, com registro na Auditoria.

## Onde está no código

- Contas puras: `src/lib/partner-finance.ts`, `src/lib/partner-activity.ts`; papéis: `src/lib/partner-roles.ts`.
- Sankhya: `src/lib/integrations/sankhya-titles.ts`; carga e leitura: `src/lib/services/supplier-titles.ts`.
- Atividades: `src/lib/services/partner-activity.ts`; preços: `partner-service-prices.ts` e `partner-services.ts`.
- Perfis de parceiro gravados antes destas telas também as recebem, até o administrador gravar o perfil de novo (`LATE_SCREENS`, `src/lib/partner-access.ts`).
- Testes: `partner-finance`, `partner-activity`, `supplier-titles` (unit) e `partner-dashboards.spec.ts` (E2E).
