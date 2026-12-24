# Produção (Fase C)

## A regra que vale hoje

No pedido de compra, o início da produção sai sozinho do pagamento do sinal; o Supplier só dá ciência. A inspeção é o relatório por produto (docs/INSPECTION_SHEET.md) e as amostras são pedidos próprios (docs/SAMPLE_ORDER.md); o vídeo e a conformidade por pedido deste documento valem só para os pedidos antigos.

Em caso de conflito, vale a decisão mais nova; entre os itens abaixo, a de cima.

- **Pré-produção automática** (dono, 18/12/2026): no pedido de compra (nunca o Master control nem a amostra emergencial), o início da produção é o dia do pagamento do sinal + 1, o ETD é o início + o prazo de produção da Embalagem e o prazo da inspeção é o início + 7 dias (padrão; muda em Configurações → "Prazo de cada atividade") (`src/lib/pre-production.ts`, `applyProductionStart`); a Wellmix não age (a aprovação do Planner saiu, `isRetiredPreProductionApproval`) e o Supplier dá ciência na linha da tabela (`acknowledgeProductionStart`, `production_tracks.startAckAt`), sem mudar o início; nas amostras normais, a primeira inspeção aprovada de uma Entrega encerra a Pré-produção mesmo sem a ciência (dono, 23/12/2026; docs/SAMPLE_FLOW.md); nas tabelas dos passos, Situação pelo marco gravado e itens e valor de compra do próprio pedido (`purchaseOrderCells`).
- **O que falta de uma inspeção parcial fica aqui** (dono, 23/12/2026; docs/FREIGHT_BOOKING.md, seção 7): o pedido volta para a Pré-produção com as peças que faltam, até o Supplier abrir a nova inspeção (`production_tracks.restAwaitingAt`, `restInPreProduction`); a tabela mostra "Aguardando nova inspeção" ao lado da ciência, que não muda.
- **Nas Pendências do Supplier** (dono, 23/12/2026): a ciência do início da produção e a abertura da nova inspeção contam na tela Pendências dele, na etapa Inspeção, além do balão do passo (`preproduction_plan`, `preProductionTasks` em `src/lib/services/tasks.ts`); a Wellmix não tem pendência aqui.
- **A inspeção concluída vai à Produção e à Solicitação de Container ao mesmo tempo** (dono, 23/12/2026): o marco Produção abre com a inspeção aprovada, junto com o Booking, e fecha quando a mercadoria é carregada no container (passo "Container carregado"; sem esse passo no pedido, com o Carregamento concluído). O prazo dele é o ETD. A tela do passo abre em "Todos no passo". No pedido inspecionado em partes, cada inspeção tem a Produção dela; os dados, o ETD e o acompanhamento de 5, 15 e 25 dias (padrão; os dias de cada um mudam em Configurações → "Prazo de cada atividade", dono, 24/12/2026) são do pedido.
- **A amostra não passa pela Produção** (dono, 24/12/2026): a normal e a emergencial vão do passo Amostra, validadas, direto à Solicitação de Container (docs/SAMPLE_FLOW.md). Sem o passo, também não têm os acompanhamentos de 5, 15 e 25 dias.
- **O ETD do pedido só muda com aprovação** (dono, 23/12/2026; `src/lib/services/etd-change.ts`, seção "Mudança do ETD"): o Supplier ou a Wellmix pede, com o motivo, com o pedido (ou uma inspeção dele) no **passo Produção**, o que vem depois da Inspeção e da Amostra; a **Diretoria de compras** aprova ou recusa. O adiantamento aceito pelo Supplier para completar um container vale na hora, sem a Diretoria. O aprovado vale para o **pedido inteiro**, com todas as inspeções. As parcelas do Supplier vencem pelo ETD do pedido. A reprovação de um produto não soma mais 1 dia ao ETD.
- **Prazo de entrega, ETD e ETA** (dono, 22/12/2026; `src/lib/delivery-dates.ts`, seção de mesmo nome): o **Prazo de entrega** é a data prometida (a da programação ou, sem ela, a Pre-order + 120 dias) e não muda; o **ETA** nasce igual a ele e, com o sinal pago, passa a ETD + trânsito (45) + 3 dias; o ETD antes do sinal é o previsto (Prazo de entrega − 48 dias).

<!-- fim da regra -->

Cartão **Produção** no pedido, fora das etapas, para a Wellmix e para o fornecedor do pedido (cliente não vê).

## Dados da produção

- **Fornecedor é**: Fábrica ou Trade (revenda). Com Trade, informar a **fábrica** e o **endereço** (onde se inspeciona). Sem o endereço, a inspeção não pode ser agendada.
- **Início da produção** e **ETD** (saída prevista). Wellmix ou fornecedor preenchem.
- **Mudança de ETD**:
  - o primeiro ETD entra direto; mudar depois é um pedido à Diretoria de compras, com o motivo (seção "Mudança do ETD");
  - o portal guarda o histórico (de → para, quem, quando, motivo) e o primeiro ETD, e mostra a diferença em dias;
  - mudou pelo fornecedor: alerta ao analista do pedido, planner e comprador;
  - mudou pela Wellmix: aviso ao fornecedor.

**Fornecedor nos passos** (dono, 08/12/2026; docs/FLOW_MENU.md, "Decisões do dono sobre os passos parados"): o fornecedor do pedido tem Produção → Pré-produção e Produção → Produção no menu, só com os pedidos dele, e informa ali o início e o primeiro ETD, pelo mesmo formulário do cartão, e pede a mudança do ETD no cartão "ETD do pedido".

## Follow 5/15/25 dias

Contados do início da produção. Quando vence, vira pendência da Wellmix ("Follow de N dias"). Antes disso, a linha do pedido em Produção → Produção ("Todos no passo") mostra "Próximo acompanhamento em DD/MM", só como informação (dono, 08/12/2026). Ao registrar, escolhe-se **No prazo** ou **Atrasado**; atrasado exige observação e avisa o analista e o planner.

## Inspeção

- **Agendada** pela Wellmix (data e observação). O fornecedor é avisado.
- **Por SKU**, um resultado por item do pedido, em rodadas:
  - Aprovado; ou Reprovado, que exige motivo;
  - reprovado volta ao fornecedor (aviso e pendência "Corrigir SKU reprovado"), que informa o que corrigiu;
  - a correção volta para a Wellmix (pendência "Inspecionar de novo"), que faz a próxima rodada;
  - sem a correção do fornecedor não há nova rodada; aprovado encerra o item;
  - com todos aprovados, o cartão mostra "Todos aprovados".

Isso não bloqueia as etapas atuais do pedido (a etapa Inspeção continua com fotos e pesagem). Tudo vai para a auditoria (`production.*`).

## Esquema

Tabelas `production_tracks` (uma por pedido) e `sku_inspections` (uma linha por item e rodada). Antes do push do esquema, o cartão aparece vazio e salvar responde "esquema desatualizado".

## Sequência da inspeção do pedido de compra (mapa R3, R4?, R10, R11; dono, 13/11/2026)

Nos pedidos de compra novos (`orders.flow = "supplier_request"`), a etapa Inspeção segue o mapa do processo e **segura o embarque até a aprovação da Wellmix**:

1. **Fornecedor** (ou a trading, que entra como fornecedor): fotos sem e com embalagem, foto na balança, peso medido e o **vídeo da produção** (`production_video`, aceita vídeo). Prazo: `purchaseInspectionMediaSlaDays` (7) do início da etapa, que começa com a produção liberada (sinal pago ou conta corrente).
2. **Declaração de conformidade** do fornecedor (`supplier_conformity`, "Produto conforme o pedido"), depois das fotos, do peso e do vídeo. Mesmo prazo.
3. **Wellmix** inspeciona cada SKU no cartão Produção (aprovado ou reprovado com motivo), só depois da declaração (`conformity_required`). O item **"Inspeção aprovada pela Wellmix (todos os SKUs)"** (`sku_approved`) é conferido pelo sistema e só fecha com todos aprovados; a etapa (e o embarque) espera por ele. Prazo: `purchaseInspectionReviewSlaDays` (2) da declaração.
4. **Reprovado** (até `purchaseInspectionMaxAttempts`, 3 tentativas): o ETD não muda (até 23/12/2026 ganhava 1 dia), as fotos, o peso, o vídeo e a declaração voltam a pendentes para o fornecedor e ele diz o que corrigiu; a Wellmix inspeciona de novo.
5. **Passou do limite** (a 4ª reprovação): a Wellmix é avisada e o pedido mostra **"Tentativas de aprovação esgotadas"**, com a confirmação de cancelamento: motivo "qualidade reprovada", a **mensagem para o fornecedor** (obrigatória; vai no aviso de cancelamento a todos os parceiros) e o atalho para escolher outro fornecedor na Seleção de itens. Não há nova rodada (`attempts_exhausted`). Quem confirma é quem tem a permissão "Cancelar pedido".

Pedidos abertos antes desta entrega não ganham os itens novos. Prazos e o limite de tentativas ficam em Configurações → SLA.

**Relatório de inspeção por produto** (dono, 29/11/2026; docs/INSPECTION_SHEET.md): antes da declaração de conformidade, o fornecedor envia as fotos e os dados de cada produto na tabela da planilha FOR-CI-0001 (`inspection_sheet_sent`); a Wellmix valida linha a linha (`inspection_sheet_approved`), e o passo só conclui com ele validado.

**O relatório é o passo** (dono, 30/11/2026; docs/INSPECTION_SHEET.md, seção 6): as fotos, o peso e as medidas por pedido saíram do passo, a aprovação e a reprovação de cada SKU passaram para a tabela do relatório (validar, devolver ou reprovar o produto) e o cartão Produção ficou só com a data da inspeção. As regras de tentativas e cancelamento desta seção continuam valendo para a reprovação do produto.

## Mudança do ETD (dono, 23/12/2026)

O dono: "esse ETD não muda a menos que seja solicitado no momento em que a inspeção está em Produção e aprovado pelo Diretor de Compras. E esse ETD ali alinhado vira o ETD do pedido inteiro, não só da inspeção individualizada".

| Quem                 | O que faz                                                                                           |
| :------------------- | :-------------------------------------------------------------------------------------------------- |
| Supplier ou Wellmix  | pede o novo ETD, com o motivo, no cartão **ETD do pedido** (passo Produção e tela do pedido)        |
| Diretoria de compras | aprova ou recusa (recusar pede o motivo): pendência `etd_change`, ação `approve.purchasingDirector` |

- **Quando se pode pedir**: com o marco Produção em andamento no pedido ou em alguma inspeção dele. "Em Produção", no pedido do dono, é o passo Produção, depois da Amostra. Antes da inspeção e depois do container carregado, o ETD fica travado (`etd_locked`). Um pedido de mudança por vez.
- **O que muda na aprovação**: o ETD do pedido e o de todas as inspeções dele, inclusive as que já estão no Booking; o histórico guarda quem pediu, quem aprovou e o motivo. O ETA acompanha.
- **Adiantar a produção para completar um container** (docs/FREIGHT_BOOKING.md): o Sim do Supplier marca a inspeção e muda o ETD do pedido inteiro na hora, sem a Diretoria de compras (`advanceEtd`). Uma mudança que esperava a Diretoria nesse momento perde o efeito.
- **Parcelas do Supplier** (`supplierEvents`, `src/lib/supplier-terms.ts`): com o ETD marcado, a parcela que conta do embarque vence pelo ETD do pedido, e a que conta da entrega, pelo ETA (ETD + trânsito + margem). O valor é o do pedido inteiro. Pedido sem ETD (os antigos) segue pelos acontecimentos.
- **Gravado** em `production_tracks.etdRequest` e `etdRequestStatus`.

## Prazo de entrega, ETD e ETA (dono, 22/12/2026)

| Data             | Até o sinal ser pago                                                  | Depois                                                      |
| :--------------- | :-------------------------------------------------------------------- | :---------------------------------------------------------- |
| Prazo de entrega | a data da programação da Pre-order; sem ela, o dia da Pre-order + 120 | a mesma                                                     |
| ETD              | previsto: Prazo de entrega − trânsito − margem                        | sinal + 1 dia + prazo de produção (Pré-produção automática) |
| ETA              | o Prazo de entrega                                                    | ETD + trânsito + margem; acompanha o ETD                    |

- **Configurações → Pedido e produção:** Prazo de entrega sem programação (120), trânsito (45), margem do ETA (3) e folga para contrato e sinal no início de cada entrega (10; docs/PURCHASE_SCHEDULE.md).
- **O booking** usa o Prazo de entrega na folga, nunca o ETA (docs/FREIGHT_BOOKING.md).
- **Ao Sankhya**, na criação do pedido, vão o ETD previsto e o ETA igual ao Prazo de entrega; a chegada na Wellmix segue 10 dias depois do ETA. A mudança depois do sinal fica no portal. A amostra emergencial parte do ETD dela.
- **Gravado:** o Prazo em `orders.importTerms.deliveries[].dueAt`. O ETA depois do sinal não é gravado: sai do ETD (`orderDates`). Pedido criado antes desta regra não tem `dueAt`: vale a data da programação e, com uma entrega só, a criação + 120. O que já foi ao Sankhya não muda.
- **Onde aparece:** Pré-produção, calendário, Solicitação de Container e criação do pedido. A coluna da programação na Pre-order, que era "ETD", é "Prazo de entrega".
- "Prazo de entrega" em dias (o do fornecedor, na Embalagem) passou a **prazo de produção** na tela.

## Pré-produção automática (dono, 18/12/2026)

Vale para o pedido de compra que vai para a fábrica (entregas e amostras;
nunca o Master control nem a amostra emergencial, `autoPreProduction` em
`src/lib/pre-production.ts`). Ninguém digita nada nesta etapa.

| Dado               | Regra                                                                                                   |
| :----------------- | :------------------------------------------------------------------------------------------------------ |
| Início da produção | dia do pagamento do sinal + 1                                                                           |
| ETD                | início + prazo de produção declarado pelo fornecedor na Embalagem (o maior entre os produtos do pedido) |
| Prazo da inspeção  | início + 7 dias (padrão das Configurações)                                                              |
| Fábrica            | a Factory do book quando o pedido está em nome do Supplier; senão, o próprio fornecedor                 |

- **Quando grava:** no pagamento do sinal (`applyProductionStart`, em
  `src/lib/services/order-signature.ts`); o pedido com o sinal pago antes
  desta regra ganha os dados ao abrir a tela do passo
  (`ensurePendingAutoPlans`). O ETD já informado não é trocado; sem prazo de
  produção declarado, o ETD fica em branco.
- **Wellmix:** não tem ação. A tela do passo abre em "Todos no passo", com
  as colunas Pagamento do sinal, Início da produção, Ciência do fornecedor,
  ETD e Prazo da inspeção. A aprovação do Planner
  (`approval_pre_production`) saiu e não nasce mais nos pedidos novos
  (21/12/2026, fora do modelo do passo Inspeção); nos antigos, a pendente
  não segura nada e some das telas (`isRetiredPreProductionApproval`), e a
  feita fica como histórico.
- **Supplier:** dá ciência de que a produção começou, com um botão na
  própria linha da tabela (`acknowledgeProductionStart`,
  `production_tracks.startAckAt`). A ciência não muda o início da produção,
  mesmo atrasada; a Wellmix vê as duas datas.
- **Marco:** a Pré-produção conclui com a ciência (subtarefa
  `production_ack`); só então a Inspeção começa; a Produção começa depois dela.
- **Tela do pedido no passo:** só consulta (`PreProductionSummary`), sem o
  formulário dos dados da produção.

Nas tabelas dos passos (Pendências e "Todos no passo"), no pedido de compra:
a Situação é o marco atual gravado do pedido, os Itens são os produtos do
próprio pedido e o Valor total é o valor de compra dele, só para quem pode
ver o preço de compra (`purchaseOrderCells`). Nas Pendências, o Master
control abre e fecha os filhos, como no "Todos no passo".
