# Programação de compra (rodadas de pedido)

## A regra que vale hoje

- **Datas diferentes num pedido** (dono, 23/12/2026): no pedido que nasce da Pre-order de compra, produtos com programações diferentes entram juntos, uma Entrega por data (`mergeDates` em `buildPurchaseRounds`). Nas outras origens, os produtos do pedido têm a mesma programação.
- **Calendário da programação** (dono, 04/12/2026): em Pedido → Pedidos, o seletor Lista | Calendário abre `/app/orders/calendar` com cada entrega nas datas dela (Prazo de entrega, embarque, chegada ao porto e chegada na Wellmix; filtro `?k=`, mês `?m=`), a Wellmix vê todos e o fornecedor só os dele (`src/lib/purchase-calendar.ts`). `docs/INTERACOES.md`: roteiros das interações entre usuários (I2, Analista Wellmix ↔ Supplier/Trading, com o teste `tests/e2e/interaction-i2.spec.ts`, sem administrador).
- **Quando cada entrega começa** (dono, 22/12/2026; `roundStartAt` em `src/lib/purchase-rounds.ts`, `roundStarts` no serviço): Prazo de entrega − trânsito (45) − margem do ETA (3) − prazo de produção − folga para contrato e sinal (10). O prazo de produção é o maior confirmado na Embalagem do Master control para os produtos da entrega. Continua valendo a Preparação do pai pronta: entrega cujo dia já passou começa assim que ela fica pronta. Até aqui a entrega só saía da espera no próprio dia do Prazo de entrega, já atrasada. Os dias ficam em Configurações → Pedido e produção → Prazo de entrega e ETA, e mudar um deles vale para as entregas ainda em espera. O quadro da programação no Master control mostra o dia de cada uma. Pedido de homologação (`portalOnly`) fica fora da rodada diária.

<!-- fim da regra -->

> **Nome na tela (dono, 14/11/2026):** cada rodada aparece como **programação** (plural **programações**) em todos os textos em português da programação de compra: Seleção de itens, solicitação ao fornecedor, pedido pai e filhos e avisos. Neste documento e no código, "rodada" continua sendo o nome técnico.

Decisão do dono (12/11/2026). Ao gravar a escolha do grupo na Seleção de itens (`/app/booking/selection?tab=selection`), a Wellmix pode oferecer ao fornecedor uma **programação de compra para os próximos meses**: em vez de uma quantidade só, diz em quantas rodadas compra, quantas peças em cada uma e o intervalo de dias entre elas.

Decisões do dono (12/11/2026):

- **Pai = total; um filho por rodada.** O pedido de compra gerado vira o **pedido pai**: guarda o total, a negociação e a Preparação. Cada rodada nasce como **pedido filho** no dia combinado. **Desde 01/12/2026** (docs/INQUIRY_ORDER.md, seção 9), os filhos nascem todos na confirmação do pedido, em espera, e começam no dia de cada um (desde 22/12/2026, antes do Prazo de entrega: "A regra que vale hoje") com a Preparação do pai concluída.
- **O filho copia as artes e o certificado, mas assina o próprio contrato.**
- **A data da 1ª rodada é escolhida na Seleção**; as outras são 1ª data + intervalo × (n − 1).

O mecanismo é o mesmo da solicitação do cliente (`RequestScheduleFields` e `parseRequestSchedule`, `src/lib/workflow/request-schedule.ts`). **Sem teto de datas** (dono, 14/11/2026; até então 12 aqui e 6 na solicitação do cliente): o limite é ter ao menos uma caixa master por data. Só um teto técnico protege o servidor de um envio absurdo, `MAX_SCHEDULE_ROUNDS` = 120 (dez anos de programações mensais), o mesmo nas duas telas, no servidor e na gravação (`MAX_PURCHASE_ROUNDS` e `MAX_REQUEST_SCHEDULE` são o mesmo número).

## 1. Na Seleção (escolha do grupo)

- No alto do cartão, "Comprar em rodadas nos próximos meses?" → **+ Programação de compra**. A "Quantidade (peças)" saiu do alto do cartão e fica na linha do gerador, logo abaixo (ver "Os dois campos de quantidade").
- Escolhe-se o intervalo (30, 45, 60 dias ou outro), a data da 1ª rodada e as peças de cada rodada (o total é dividido igualmente ao ligar; cada rodada pode ser editada; "+ Rodada" acrescenta).
- **Gerar programação pela quantidade** (regra do dono, 12/11/2026; substitui o gerador "pela cubagem" do mesmo dia, que pedia os containers por rodada e montava uma rodada por container). Tudo sai da **quantidade de produto**, como na ficha de compra (`generateLots` e `suggestContainerFill`):
  - **Campos numa linha só** (pedido do dono, 13/11/2026): com o cartão "Gravar a escolha do grupo" na largura toda da área de conteúdo, Total de caixas, Quantidade (peças), Programações, Container, Containers por rodada, Containers no total e o botão "Gerar programação" ficam lado a lado (os números dividem o espaço). A grade segue a largura do bloco (`@container`): com menos largura (tablet deitado com o menu aberto, janela de 1280) os seis campos seguem numa linha e o botão desce para a linha de baixo; em bloco estreito (tablet em pé, celular) os campos vão para 3 ou 2 colunas, sempre com "Quantidade (peças)" ao lado de "Total de caixas".
  - **Os dois campos de quantidade** (pedido do dono, 13/11/2026): "Quantidade (peças)", que ficava no alto do cartão, fica na mesma linha de "Total de caixas", imediatamente à direita, com a mesma largura, altura e estilo e os rótulos alinhados (as duas colunas têm a mesma definição). A dica dela ("Em branco: a quantidade da planilha do item escolhido"; com a programação, "a quantidade é a soma das rodadas") vem logo abaixo da linha dos campos.
    - **São o mesmo número em duas unidades**, nos dois sentidos, pelas peças por caixa master do item escolhido (`quantityFields`, em `src/lib/purchase-rounds.ts`): digitar as caixas calcula as peças (10 caixas de 48 = 480 peças); digitar as peças calcula as caixas, inteiras e para cima (500 peças = 11 caixas; as peças ficam como digitadas). Trocar o item escolhido na tabela refaz a conta com a caixa dele.
    - **Peças em branco** continuam valendo a quantidade da planilha ao gravar, e é ela que as caixas mostram (3.000 peças = 63 caixas). Apagar as caixas deixa as peças em branco e o campo fica vazio enquanto se digita.
    - **Item sem peças por caixa master**: não há conversão; o que se digita num campo não mexe no outro, e o gerador avisa como antes.
    - **Sem programação** (fechada), "Quantidade (peças)" continua na tela, editável, e é a quantidade que "Gravar escolha" grava (o campo vai no formulário como `quantity`). Enter nela grava, como antes de o campo mudar de lugar.
    - **Com a programação** (aberta), a quantidade gravada continua sendo a soma das rodadas (o campo não vai no formulário). Os dois campos passam a ser o total do gerador: o digitado vale ao apertar "Gerar programação" (ou Enter em qualquer um dos dois) e, quando as rodadas mudam, os dois voltam a mostrar a soma delas. Total digitado em peças que não fecha caixas inteiras é arredondado para cima (até 15/11/2026 o Cálculo dizia quanto, "Arredondado para caixas master inteiras: +28 peças"; desde então o "Resultado da programação" mostra só o total já arredondado, em caixas e peças).
    - **O mesmo valor nos dois modos**: fechar a programação ("Sem programação") mantém o número que estava nos campos; abrir divide esse número nas rodadas.
  - Digita-se o **total de caixas master** (campo "Total de caixas"; decisão do dono em 13/11/2026: o campo recebia peças) e o **número de rodadas** (1 a 12; na tela o campo se chama **"Programações"**, pedido do dono em 13/11/2026). A conta multiplica as caixas pelas **peças por caixa master** do item escolhido (`piecesFromCartons`) e segue em peças: a "Quantidade (peças)" e os cartões das rodadas continuam em peças, e o "Resultado da programação" mostra as duas (Caixas 300 e Peças 14.400 em "Total programado"). O campo acompanha a tela: mostra as peças de agora em caixas inteiras, para cima (`cartonsFromPieces`). Sem as peças por caixa master no item não há conversão: o gerador avisa e manda usar "+ Programação de compra", com as peças de cada rodada digitadas; só sem o CBM da caixa, as caixas são divididas igualmente e não há conta de containers. Escolhe-se também o container (tipos de `settings.containerTypes`, padrão 40HC). "Gerar programação" usa a caixa do item marcado como escolhido (CBM informado; sem ele, pelas medidas da caixa) e divide as caixas **igualmente** entre as rodadas, sempre em **caixas master inteiras** (o resto vai para as primeiras). Menos caixas que rodadas: ficam as rodadas que dá, com aviso.
  - **Os containers são consequência**: caixas da rodada ÷ caixas inteiras que cabem no container. "Containers por rodada" continua na tela, **só informativo** (não se digita): mostra **quantos containers cada rodada precisa** (um número quando são iguais; "1 a 2" quando diferem) e acompanha a tela, inclusive a prévia antes de gerar. Ao lado dele, **"Containers no total"** (pedido do dono, 12/11/2026), também só informativo: a soma dos containers de todas as rodadas (até 15/11/2026 também a última linha do Cálculo; o "Resultado da programação" mostra, no lugar, a ocupação equivalente).
  - **O resultado fica sempre à vista** (pedido do dono em 12/11/2026, depois de a conta sumir da tela). Desde 15/11/2026 (pedido do dono, com a imagem aprovada) é o **"Resultado da programação"**, no lugar do texto corrido do "Cálculo": o título e **uma faixa horizontal** (fundo cinza-claro, divisória entre os grupos), com só os resultados finais, sem fórmulas nem parágrafos. Em cada grupo os campos ficam lado a lado, o rótulo pequeno em cima e o valor embaixo, e quebram a linha quando não cabem (desde 16/11/2026, item "Largura"). O mesmo componente nas duas telas (Seleção de itens e Nova solicitação). Aparece com as rodadas da tela e, antes de gerar, com a prévia do total e das programações digitados.
    1. **Caixa master e capacidade**: Peças por caixa; Caixa inner (a quantidade, "—" sem ela; decisão do dono em 15/11/2026: produto sem caixa inner no Sankhya mostra o traço, não se esconde o campo); CBM por caixa; o peso líquido com a base do dado no rótulo ("Peso líquido por caixa master", "por peça" ou "total"), na unidade gravada, "—" sem ele; logo depois, o **peso bruto** do mesmo jeito ("Peso bruto por peça", no mesmo formato em kg; pedido do dono em 16/11/2026), "—" sem ele: o dado cadastrado, nunca estimado pelo líquido; "Capacidade 40HC" ("565 caixas · 27.120 peças": caixas inteiras que cabem no container escolhido e as peças delas).
    2. **Por programação**: Caixas, Peças, Volume e "Ocupação 40HC" de uma programação (o mesmo percentual do cartão dela; "150 a 151" quando as programações diferem).
    3. **Total programado**: Programações, Caixas, Peças, Volume e **"Ocupação equivalente"** ("53% de 1 × 40HC"), que substitui os containers previstos no total: as caixas de todas as programações ÷ as caixas que cabem num container do tipo escolhido, com a precisão toda e arredondada só para mostrar; passa de 100% quando o total passa de um container ("129% de 1 × 20GP"). Os containers inteiros continuam no campo "Containers no total".
    - O tipo do container (20GP, 40GP, 40HC) muda os rótulos e os valores na hora. Sem programação na tela, "Por programação" e "Total programado" ficam com "—".
    - **De onde vêm a caixa inner e os pesos**: na Seleção, do item do Book (QTY/INNER e N.W./PC, peso líquido por peça em kg, os dois obrigatórios para fechar o Book; G.W./PC, o peso bruto por peça, "—" quando a planilha não trouxe); na Nova solicitação, da variação, senão do cadastro do produto (caixa inner e pesos líquido e bruto, por peça em kg: `innerBoxQty`, `netWeightKg`, `grossWeightKg`), senão da ficha mestre (`innerQty`, `netWeightPcKg`, `grossWeightPcKg`). O bruto segue a mesma fonte e a mesma ordem do líquido. Hoje as duas fontes gravam os pesos por peça; o rótulo "por caixa master" ou "total" aparece quando o dado vier nessa base.
    - **Largura: tudo à vista, sem rolagem para o lado** (pedido do dono em 16/11/2026, junto com o peso bruto: "todos visíveis, sem cortes, sobreposições ou rolagem horizontal dentro do quadro"). Os grupos ficam lado a lado enquanto cabem; o que não cabe desce para a linha de baixo, e cada linha se estica até a borda, com a divisória entre os grupos (vertical na mesma linha, horizontal entre as linhas). Dentro de cada grupo os campos também quebram a linha. O peso líquido e o bruto quebram juntos, sempre lado a lado. Um texto só quebra dentro do próprio campo se o campo sozinho não couber na largura.
      - **iPad deitado, Nova solicitação** (a coluna divide a largura com o histórico do cliente): "Caixa master e capacidade" em duas linhas (Peças por caixa, Caixa inner e CBM por caixa; depois os dois pesos e a Capacidade), e embaixo "Por programação" e "Total programado", uma linha cada.
      - **Seleção no iPad deitado**: a caixa master numa linha só, e embaixo "Por programação" e "Total programado" lado a lado.
      - **Celular**: os grupos um embaixo do outro, cada um em duas ou três linhas.
      - **Antes**: de 15 a 16/11/2026 valeu a opção A (os três grupos numa linha, a faixa rolando para o lado no card estreito, com sombra na borda). A quebra em linhas (opção B, recusada em 15/11) passou a valer a pedido do dono em 16/11/2026.
  - **De qual item é a caixa**: só a do item marcado em "Escolher" na tabela (pedido do dono, 13/11/2026; até então, sem item marcado, a conta usava o primeiro item do grupo com peças por caixa master e CBM e dizia qual). O rádio marcado é lido também ao abrir e ao voltar para a página (o navegador pode devolvê-lo marcado, ou nenhum, sem avisar).
    - **Sem item marcado, nada é calculado nem gerado**: o gerador mostra "Selecione um item na tabela para gerar a programação de compra"; "Gerar programação" e "+ Programação de compra" ficam desligados (Enter nos campos também não gera; "+ Rodada" e "×" também param); "Containers por rodada", "Containers no total" e o Resultado da programação ficam em branco, mesmo com "Total de caixas" e "Programações" preenchidos. Os campos digitados ficam: ao marcar o item, a conta sai com a caixa dele.
    - **Trocar ou desmarcar o item** desfaz o que era do item anterior: o arredondamento anotado, os avisos e a **programação ainda não gravada** (as rodadas saem da tela; "Programações" e a quantidade em peças ficam, e a quantidade volta a ir sozinha no formulário). Com o novo item, a conta é refeita com a caixa dele (`scheduleOnItemChange`, em `src/lib/purchase-rounds.ts`).
    - **A programação gravada não se perde**: ela é do item da escolha gravada. Ao marcar outro item ela sai da tela (no banco continua igual) e, ao marcar de novo o item gravado, volta como foi gravada (mudanças não gravadas feitas nela se perdem). Se o usuário a desligar ("Sem programação") com o item gravado marcado, ela não volta mais na tela; só "Gravar escolha" muda o que está gravado.
    - **Na gravação**, o servidor só aceita a escolha com o item marcado e se ele for um dos itens do grupo comparado (`saveSelectionGroup`; sem isso, "Marque o item escolhido…"), com ou sem programação.
  - **Em cada rodada**, abaixo das peças: caixas, m³ e containers; a situação com a **quantidade de containers** ("1 container: 73% ocupado", "2 containers: o último com 10%", "1 container cheio"); e os **dois botões, sempre**, que mexem só naquela rodada: **+ Aumentar** (acrescenta as peças que faltam para o próximo container cheio) e **− Diminuir** (tira as peças que passam do container cheio de baixo). Sem container cheio abaixo, o "− Diminuir" aparece desligado com o motivo ("menos de 1 container" ou "mínimo de 1 container"): a rodada nunca zera. Valem também com o container já fechado (1 → 2, 2 → 1). O total e o "Containers por rodada" acompanham.
  - **Margem de 5%** (`CONTAINER_FULL_MARGIN_PCT`): o container conta como **cheio com 95% ou mais** de ocupação ("1 container cheio (96%, margem de 5%)"). Nunca acima da capacidade: 2% além de um container é um segundo container com 2%. A ocupação é medida em caixas (o container com todas as caixas inteiras que cabem está 100%).
  - **Mexer numa rodada muda as peças** (complemento do dono, 12/11/2026): Aumentar, Diminuir ou digitar trocam as peças daquela rodada e, em consequência, a quantidade (a soma das rodadas), o "Total de peças" do gerador e o "Containers por rodada". Os dois campos do gerador acompanham a tela mesmo que algo tenha sido digitado neles antes; o digitado só vale até a próxima mudança nas rodadas ou até "Gerar programação".
  - Os cartões das rodadas quebram de linha (não rolam para o lado), para os botões de cada rodada ficarem sempre à vista.
  - "+ Rodada" e o "×" redividem o total em caixas master inteiras (antes, em peças). O resumo "N rodada(s) · caixas · m³ · containers" é o das rodadas da tela, não o da última geração. Caixa maior que o container: aviso para escolher outro. Item sem peças por caixa ou CBM: o total é dividido igualmente pelas rodadas, sem a conta dos containers.
  - A conta é `planPurchaseRounds`, `roundLoad` e `containersPerRound` (`src/lib/purchase-rounds.ts`); tudo continua editável e o servidor valida como antes. Só cubagem: o peso máximo do container não entra na conta.
- Com a programação ligada, **a quantidade é a soma das rodadas**: é ela que a escolha grava (até 13/11/2026 o campo ficava só para leitura; agora ele e "Total de caixas" são o total do gerador, ver "Os dois campos de quantidade"). "Sem programação (pedido único)" desliga.
- Fica em `selection_groups.schedule`. O bloco resolvido mostra "N rodadas a cada X dias" ao lado da quantidade. "Rever a escolha" reabre com a programação.

## Cores: vencedor e variações (dono, 14/11/2026)

> **26/11/2026 (docs/SUPPLIER_REQUESTS.md, "Embalagens e variações"):** o card Variações virou a matriz variação × embalagem. Cada cor (e cada variação digitada) de cada embalagem é um SKU e, ao gravar no book da Wellmix, uma **cotação separada**; a escolha nova grava `selection_groups.packing` (sem `colorPlan`) e a cotação de cada SKU não leva plano de cores. A composição por data e as caixas digitadas por cor (abaixo) continuam iguais, agora por combinação. As escolhas e cotações gravadas antes ficam como estão.

### Escolha do vencedor

- A coluna "Escolher" da tabela do grupo virou um **botão pequeno "Escolher"** em cada linha (o rádio `chosen` continua no formulário, escondido dentro do botão). O clique marca aquele item exato do Book como vencedor: a linha fica em destaque (fundo e faixa da marca, botão "✓ Escolhido") e as outras se recolhem (CSS, `globals.css`).
- Logo abaixo da tabela, a barra "✓ Escolhido: <item> · N outros itens recolhidos" tem **"Rever opções"**, que mostra a comparação de novo para trocar a escolha; escolher outro item recolhe de novo.
- O clique só marca. **Gravar escolha** continua sendo quem grava, e o servidor continua exigindo o vencedor marcado (também para a programação).

### Variações (card abaixo do vencedor)

- Com o vencedor marcado, o card recolhível **"Variações"** traz uma linha por cor do item no Book (`booking_items.colorAssortment`, separadas por "/", ",", ";", "|", "+" ou quebra de linha; `colorsOf`, em `src/lib/color-split.ts`), uma abaixo da outra: "Produto · Cor", com as peças da cor ao lado.
- Todas começam **incluídas**; cada uma pode ser retirada ou reincluída. Vale só para o pedido em preparação: as cores do Book não mudam.
- **Produto sem variações** (nenhuma ou uma cor no Book): não há card; segue o fluxo de uma linha só, sem regra nova.

### Composição por cor (prévia e gravação)

- O total de peças do produto é dividido entre as cores incluídas da forma mais igual possível, sempre em **caixas master inteiras** do item escolhido; o saldo vai para as primeiras cores, na ordem do Book. Com a programação, as peças de cada cor são espalhadas pelas datas na proporção de cada data: cada data soma exatamente as peças dela e cada cor soma o seu total (`splitByColor`).
- Exemplo do dono: 2.880 peças, 3 cores e 2 datas → 480 de cada cor por data, 1.440 por data e 2.880 no pedido. Divisão desigual: 61 caixas de 48 em 2 datas (31 + 30) e 3 cores → 1ª data 11, 10 e 10 caixas; 2ª data 10 de cada.
- A prévia **"Composição por cor"** fica no bloco da quantidade (logo abaixo das programações, ou abaixo do gerador no pedido único): por data, uma linha por cor com peças e caixas e o subtotal da data; no fim, o total de cada cor e o total do pedido. Ela é refeita quando mudam o total, as cores ou as datas.
- **Caixas por cor livres** (dono, 14/11/2026, revendo a divisão igual): no card "Variações", cada cor tem o campo **"Caixas"** ao lado das peças. Mudar as caixas de uma cor muda só ela; as outras ficam como estão e o **total do pedido passa a ser a soma das cores** ("Total de caixas" e "Quantidade (peças)" acompanham). Com a programação, o novo total é espalhado pelas datas na proporção de cada uma (caixas inteiras, `spreadCartons`) e as caixas de cada cor são espalhadas pelas datas do mesmo jeito; a composição por data mostra o resultado. Tirar uma cor tira as caixas dela do total; pôr de volta devolve as que ela tinha. "Dividir igualmente" volta à divisão igual com o mesmo total. As caixas digitadas valem enquanto somam as peças da tela: mexer depois no total ou nas datas volta à divisão igual. Vão no formulário (`colorCartons.<item>`, só quando valem); o servidor confere a soma (`selection_colors_total`) e grava o plano com `custom: true`, que "Rever a escolha" traz de volta. No pedido sem programação, mudar a quantidade ao gerar o pedido continua refazendo a divisão igual entre as cores (decisão do dono, 14/11/2026).
- **Não fecha caixas inteiras** (ex.: 1.500 peças com caixa de 48): a prévia diz o ajuste ("Ajuste para 1.488 ou 1.536 peças"), "Gravar escolha" não envia e o servidor também recusa (`selection_colors_cartons`). Nada é mudado sozinho. Todas as cores retiradas: `selection_colors_none`. Uma cor só incluída fica com tudo (sem regra de caixa); sem peças por caixa master, a divisão é em peças.
- Gravado em `selection_groups.colorPlan` (`ColorPlan`: `colors` do Book, `included` e `rows` com o total e as peças por data, na ordem de `schedule.items`). "Rever a escolha" reabre com as cores e a composição gravadas. O bloco resolvido mostra "Por cor: BEGE 1.488, MARROM 1.440".

### Continuidade até o fechamento

- **Solicitação ao fornecedor**: recebe o mesmo plano (`supplier_requests.colorPlan`, só se as linhas somam a quantidade). A tela do produto mostra a composição por data com cada cor na própria linha e as cores fora da compra; a tabela das solicitações, uma linha por cor sob a quantidade.
- **Pedido de compra (pai)**: continua **um item por produto** (a Preparação, as artes e o contrato são por produto e não se duplicam), com as peças de cada cor em `order_items.colors`. Cada rodada de `orders.purchaseRounds` leva as peças de cada cor daquela data (`items[].colors`). No quadro "Gerar pedido de compra", cada cor aparece na própria linha. Pedido sem programação com a quantidade mudada ali: a mesma divisão é refeita entre as mesmas cores; se não fecha caixas inteiras, o pedido é recusado (`purchase_order_colors_cartons`).
- **Pedidos filhos**: copiam as peças de cada cor da rodada gravada no pai (nada é recalculado nem duplicado).
- **Telas e documento**: itens do pedido, cartão de programação do pai e o documento do pedido de compra (o que as partes assinam) mostram cada cor na própria linha, ligada ao mesmo produto. O documento só ganha o campo `colors` quando há cores, então o conteúdo (e o hash) dos pedidos já assinados não muda.
- Pedidos e escolhas gravados antes desta mudança ficam como estão (sem cores).

Onde está: regras em `src/lib/color-split.ts`; card e barra em `src/components/selection-variations.tsx`; prévia em `src/components/selection-quantity.tsx`; linhas por cor em `src/components/color-lines.tsx`; textos em `src/i18n/modules/color-variants.ts`; testes em `tests/unit/color-split.test.ts`, `tests/unit/color-plan-flow.test.ts` e `tests/e2e/selection-colors.spec.ts`.

## 2. Na solicitação ao fornecedor (o que o responsável pelo booking vê)

A solicitação aberta do grupo leva a programação (`supplier_requests.schedule`). O responsável pelo booking passa a ver **rodadas, peças por rodada e total**, em vez de só a quantidade:

- **Tabela da solicitação**: colunas "Programações" e "Peças por programação" (em português; até 13/11/2026 chamavam-se "Rodadas" e "Peças por rodada", troca pedida pelo dono) antes da quantidade (total). Pedido único: 1 rodada com a quantidade toda. Passar o mouse mostra o intervalo e as datas.
- **Tela do produto**: "3 rodadas de 1.000 peças · total 3.000 peças" sob a quantidade e o quadro **Programação de compra** com a data e as peças de cada rodada.
- **Lista de solicitações**: a mesma linha de resumo sob as peças.

## 3. Pedido de compra: o pai

- No quadro "Gerar pedido de compra", o produto com programação mostra o total e as rodadas; a quantidade não se ajusta ali.
- Produtos com programação só entram juntos no mesmo pedido quando as rodadas têm **as mesmas datas** (1ª data, intervalo e número de rodadas); com e sem programação também não se misturam (`purchase_order_schedule_mixed`).
- O pedido nasce como de sempre (itens com o **total**) e grava `orders.purchaseRounds`: cada rodada com a data, as peças de cada produto e, depois, o pedido filho.
- **Preparação no pai**: as três raias (fornecedor, agência de arte, certificadora) acontecem uma vez, no pai. Concluída a Preparação, o pai **não vai a contrato nem produção** (`completeStage`, `isRoundsParent`): fica parado ali até a última rodada nascer, quando **encerra** (CLOSED).
- No pedido pai, o cartão **Programação de compra (pedido pai)** lista as rodadas: data, peças (por produto quando há mais de um) e o pedido filho, ou "Nasce em dd/mm".

## 4. Pedidos filhos

- **Quando nascem**: no dia da rodada, pelo job diário (`/api/jobs/reminders`, `spawnDueRounds`); quando a Preparação do pai conclui (as rodadas já vencidas nascem na hora); ou pelo botão **Gerar as rodadas do dia** no pai (só a Wellmix).
- **Rodada vencida com a Preparação do pai aberta**: espera (o cartão diz "nasce quando a preparação deste pedido concluir").
- **O que herdam**: itens com as peças da rodada e o preço negociado, moeda, fornecedor, comprador, condição de pagamento, incoterm e os parceiros do pai (agência, certificadora, transitário etc.). Os itens da Preparação feitos no pai entram **feitos** no filho, com os mesmos arquivos (faca, foto, arte, validação, certificado, arte final, MOQ e prazo confirmados), então o filho começa no **contrato**.
- **Contrato**: cada rodada tem o seu documento e as duas assinaturas. MOQ, prazo e a fábrica vêm das solicitações do pai (`parentOrderId`).
- O filho mostra "Rodada N de M do pedido pai" com o link. Avisos: Wellmix e fornecedor, com o link do filho.
- **Sem duplicar**: antes de criar, os filhos existentes do pai (`parentOrderId` + `roundIndex`) valem mais que a marca no pai.
- **Pai cancelado** não gera mais rodadas.

## 5. Calendário da programação (dono, 04/12/2026)

Quadro do projeto, H03 (item "Programação de compra em calendário"). Em
Pedido → Pedidos (para a Wellmix, o passo Pedidos do menu, `/app/flow/order/orders`;
para os outros, `/app/orders`), o seletor **Lista | Calendário** à direita do título abre
`/app/orders/calendar`: o mês (domingo a sábado, com "‹ ›" e "Hoje") e cada
entrega no dia dela, numa etiqueta "#pedido · entrega/total" que abre o
pedido (o filho da entrega, se já nasceu). Embaixo, a lista das datas do mês
com o fornecedor, as peças e os containers. Só leitura: nada grava e nada
muda no que vai ao Sankhya.

- **Datas (decisão do dono: as três):** o Prazo de entrega,
  o embarque, a chegada ao porto e a chegada na Wellmix, por `deliveryDates`
  (docs/PRODUCTION.md, "Prazo de entrega, ETD e ETA"; dono, 22/12/2026). O filtro "Datas" (`?k=delivery|etd|eta|wellmix`) mostra só
  uma; o mês vai em `?m=AAAA-MM`.
- **Pedido sem programação:** as datas do pedido de importação (uma
  entrega). **Pedido vindo do Sankhya:** a chegada na Wellmix
  (`sankhyaRefs.ETA_FINAL`, a ETA da 1104), marcado "Sankhya". O pedido
  filho não repete a entrega do pai. Cancelado fica de fora.
- **Situação (cor):** prevista (o filho ainda não nasceu), aguardando o dia
  (filho em espera, `held`), em andamento, atrasada (o dia da entrega ou da
  data passou com o pedido aberto) e concluída.
- **Dia cheio (dono, 04/12/2026):** a célula mostra só as 5 primeiras datas
  (`DAY_LIMIT`), para não deformar o calendário; o "+N mais" abre o modal do
  dia com todas, com o fornecedor, as peças, os containers e a situação.
- **Containers:** caixas master inteiras × m³ por caixa do cadastro, no
  maior container das Configurações, para cima; falta a caixa ou o m³ de um
  produto, "—".
- **Quem vê (decisão do dono):** a Wellmix vê todos; o fornecedor (e quem é
  de fora) só os pedidos que já vê em Pedidos (`canViewOrder`), sem o nome
  do fornecedor nem preço.
- Código: `src/lib/purchase-calendar.ts` (eventos, mês, containers; teste em
  `tests/unit/purchase-calendar.test.ts`), `src/app/app/orders/calendar/page.tsx`
  e `src/components/orders-view-toggle.tsx`.

- **Certificação (04/12/2026, card H05)**: o calendário também mostra os compromissos da agenda da certificação (tipo "Certificação", `?k=cert`, marca ◆; ensaio, auditoria, inspeção, coleta), para a Wellmix e a certificadora ou o despachante do pedido; o cancelado fica de fora e o clique abre a agenda no passo Certificação (docs/CERTIFICATION.md, "Agenda da certificação").

## Banco (só colunas opcionais)

- `selection_groups.schedule` e `supplier_requests.schedule` (JSON: `intervalDays`, `firstDate`, `items[index, quantity, expectedAt]`).
- `requests.schedule` (o mesmo JSON). Na Nova solicitação (15/11/2026), `items[].manual` marca a data fixada à mão; `expectedAt` é sempre a data que vale.
- `orders.purchaseRounds` (JSON grande), `orders.parentOrderId` (índice `by_parent`), `orders.roundIndex`.
- Cores (14/11/2026): `selection_groups.colorPlan`, `supplier_requests.colorPlan` e `order_items.colors` (JSON); `purchaseRounds[].items[].colors`.

## Onde está

| Parte                                  | Arquivo                                                                                                                          |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Regras puras (resumo, rodadas, chaves) | `src/lib/purchase-rounds.ts`                                                                                                     |
| Pedidos filhos (job, botão)            | `src/lib/services/purchase-rounds.ts`                                                                                            |
| Pai (gerar pedido)                     | `src/lib/services/purchase-order.ts`; parada após a Preparação em `src/lib/workflow/engine.ts`                                   |
| Telas                                  | `src/components/selection-quantity.tsx`, `src/components/purchase-rounds.tsx`, `src/app/app/orders/[id]/_components/rounds.tsx`  |
| Ação do botão                          | `src/app/app/actions/purchase-rounds.ts`                                                                                         |
| Textos                                 | `src/i18n/modules/purchase-rounds.ts`                                                                                            |
| Testes                                 | `tests/unit/purchase-rounds.test.ts`, `tests/unit/purchase-rounds-plan.test.ts` (gerador), `tests/e2e/booking-selection.spec.ts` |

## Um gerador só no portal (dono, 14/11/2026)

- **O mesmo bloco nas duas telas**: Seleção de itens e Nova solicitação usam o mesmo componente (`SelectionQuantity` com `RequestScheduleFields`) e os mesmos textos (`purchaseScheduleLabels` e `generateLabels`, em `src/components/generate-labels.ts`). Cada tela dá o contexto (o item marcado na tabela ou o produto do campo acima; o prefixo dos campos) e grava no formato de sempre (`schedule.*` na escolha do grupo; `p<n>.schedule.*` e `p<n>.quantity` na solicitação).
- **O bloco tem sempre o quadro, o título "Programação de compra" e a explicação**, com o gerador "Gerar programação pela quantidade" logo abaixo, ligado ou desligado. Desligado, a quantidade do gerador é o pedido único e "Comprar em programações nos próximos meses? + Programação de compra" liga.
- **A conta é uma só** (`src/lib/purchase-rounds.ts` e `src/lib/workflow/request-schedule.ts`): caixas ↔ peças (`quantityFields`, `piecesFromCartons`, `cartonsFromPieces`), a distribuição em caixas master inteiras com o resto nas primeiras (`splitEvenly`, usada também pelo "Gerar programação" dos lotes da ficha de compra, `generateLots`), as datas (`addDaysIso`: 1ª data + intervalo × (n − 1)), os containers (`roundLoad`, `containersPerRound`) e os ajustes por programação (+ Aumentar e − Diminuir, cheio com 95% ou mais).
- **Caixas que faltam**: com menos caixas que datas, nada é gerado (antes ficavam menos datas, sem perguntar). O gerador diz "Faltam N caixa(s) master para dar pelo menos 1 caixa a cada uma das M datas: o total tem K caixa(s)" (`roundsShortage`) com as saídas "Aumentar o total para M caixas" e "Reduzir para K datas". No "+ Programação" sem caixa para mais uma data, o mesmo aviso com "Aumentar o total…" e "Manter N datas".
- **"+ Programação"**: cada clique acrescenta um cartão com a próxima data (o intervalo escolhido) e divide o total de novo entre as datas, em caixas inteiras. As datas seguem como antes: a 1ª e o intervalo são editáveis.
- **Peças do gerador travadas** (dono, 14/11/2026): com as peças por caixa master do item, "Quantidade (peças)" do gerador fica travada (cinza) e só **"Total de caixas"** se digita. As peças são caixas × peças por caixa, nas duas telas. Na Seleção, peças em branco continuam valendo a quantidade da planilha. Na Nova solicitação, o pedido único se digita em caixas ("Total de caixas", obrigatório). O pedido mínimo vira caixas inteiras ("Pedido mínimo: 2.000 un (42 caixas)": 42 × 48 = 2.016 peças); abaixo dele, o aviso no campo das caixas e, ao sair dele, a quantidade sobe para o mínimo em caixas inteiras. Sem as peças por caixa master no produto, as peças seguem editáveis.
- **Cada programação em caixas** (dono, 14/11/2026, depois da publicação do bloco): com as peças por caixa master do item (do produto), o cartão de cada programação traz o campo **"Caixas"**, o único editável. As **peças ficam travadas** (caixas × peças por caixa; o campo `schedule.qty.N` continua indo no formulário, e o servidor grava as peças como sempre). A conta fica escrita no cartão ("150 caixas × 48 peças por caixa = 7.200 peças") e o total diz as caixas ("Total: 14.400 un · 300 caixas de 48 peças"). Peças gravadas antes que não fecham caixas inteiras aparecem com o aviso para digitar as caixas. Sem as peças por caixa master no produto, as peças continuam editáveis. Em produção (14/11/2026), 15.009 dos 16.843 produtos têm peças por caixa master; só 2 têm CBM ou as medidas da caixa, então a conta de containers ainda não aparece para quase nenhum.
- **Containers previstos x ocupação**: o cartão de cada programação diz o volume ("Volume: 18,03 m³"; as caixas ficam no campo "Caixas") e, separados, os containers previstos para a operação e o percentual ocupado ("1 container previsto · 26% ocupado"; "2 containers previstos · o último 10% ocupado"; "1 container previsto · cheio (96% ocupado, margem de 5%)"). No Resultado da programação (desde 15/11/2026, no lugar das linhas do Cálculo): "Ocupação 40HC" 26% em "Por programação" e "Ocupação equivalente" 53% de 1 × 40HC em "Total programado"; os containers inteiros ficam em "Containers por programação" (1) e "Containers no total" (2).
- **Dados que faltam no produto**: o gerador diz qual falta (peças por caixa master, CBM da caixa ou os dois).
- **Ficha de compra (lotes)**: o "Gerar programação" dos lotes usa a mesma distribuição, mas a tela continua a dela (lotes contados a partir do início da produção, até 6 lotes, `MAX_LOTS`). Levar o bloco e tirar o teto de 6 lotes ali é decisão pendente do dono.
- Testes: `tests/e2e/schedule-both-screens.spec.ts` (a mesma entrada nas duas telas dá o mesmo cálculo; 13 datas gravadas na Seleção, de volta ao rever e na solicitação ao fornecedor), `tests/unit/request-schedule-generator.test.ts` (o exemplo do dono: 300 caixas de 48 em 2 datas = 14.400 peças, 150 caixas e 7.200 por data, 1 container previsto e 4% ocupado com 0,0195 m³; 7 e 12 datas no servidor) e `tests/unit/purchase-rounds.test.ts` (13 programações viram o pai e 13 filhos, um por data).

## Nova solicitação: a programação é do pedido (dono, 15/11/2026)

As datas da programação de compra não são do produto: são as datas em que **todos os produtos do pedido** acontecem. Na Nova solicitação:

- **Bloco "Programação de compra do pedido"** (acima dos produtos, logo abaixo de Cliente e Solicitante desde 15/11/2026; `OrderPlan` em `src/components/request-items.tsx`): "Programações" (1 = pedido único), intervalo (30, 45, 60 dias ou outro) e 1ª data, com a lista das datas. Vale para todas as linhas de produto.
- **Bloco "Programação de compra" de cada produto**: o mesmo componente de antes (`SelectionQuantity` com `RequestScheduleFields`, prop `fixed`/`fixedPlan`), mas sem ligar, desligar, acrescentar ("+ Programação") nem tirar ("×") datas e sem intervalo e 1ª data próprios. "Programações" do gerador fica travado no número do pedido; "Gerar programação" reparte o total de caixas do produto nessas datas (caixas inteiras, containers e "+ Aumentar" / "− Diminuir" como antes). Cada data aceita a quantidade do produto; a quantidade da linha é a soma. No pedido único, o bloco do produto é só a quantidade (sem "Programações" nem "Gerar programação"). No aviso de caixas que faltam, só a saída "Aumentar o total" (reduzir as datas mudaria o pedido).
- **Trocar o número de programações do pedido** reparte de novo a quantidade de cada produto nas datas novas (em caixas inteiras quando o produto tem caixa master).
- **Servidor**: todas as linhas com a mesma programação (número, 1ª data, intervalo e, desde 15/11/2026, a data de cada programação) ou nenhuma; senão, erro `schedule_mismatch` (`assertSameSchedule` em `src/app/app/actions/request-items.ts`). O formato gravado não muda (`requests.schedule` em cada solicitação do lote).
- Um produto pode ficar **sem quantidade numa data** (0 ou em branco; dono, 15/11/2026): `parseRequestSchedule(..., { allowZero: true })` na Nova solicitação. O total do produto continua maior que zero. Na Seleção e na solicitação ao fornecedor, cada data segue com quantidade maior que zero.

## Nova solicitação: ordem, 120 dias e datas editáveis (dono, 15/11/2026)

- **Ordem do formulário**: Cliente e Solicitante → bloco "Programação de compra do pedido" inteiro (com a lista das datas) → título "Produtos", a explicação e o "Produto 1". As datas continuam do pedido; cada produto reparte as quantidades dele nelas.
- **1ª data a partir do lançamento + 120 dias corridos**, o 120º dia incluso (lançamento em 15/11/2026 → 1ª data permitida 15/03/2027). A data permitida aparece junto ao campo ("Primeira data permitida: 15/03/2027 (lançamento em 15/11/2026 + 120 dias)."), o calendário não deixa escolher os dias antes (`min`) e a 1ª data já começa nela. Antes da permitida, o texto fica vermelho e o envio para no campo.
- **Lançamento** = o dia (em Brasília) em que a solicitação foi gravada (`createdAt`); na nova, hoje (`launchDateOf`). Reaberta para acrescentar produtos (`?addTo=`), vale o lançamento gravado dela, não o dia de hoje.
- **Servidor** (`assertScheduleWindow` em `src/lib/workflow/request-schedule.ts`, chamado em `createRequestAction`): recusa a 1ª programação antes do lançamento + 120 dias (`schedule_too_soon`, a mensagem diz a data permitida) e datas fora de ordem (`schedule_out_of_order`), também com a data digitada ou trocada na lista.
- **Cada data editável sozinha**: o intervalo gera as datas iniciais. Tocar numa data da lista "Datas das programações" abre o calendário e troca só aquela programação, que fica **fixada** (marca "fixada", em azul, e ↺ para voltar à automática). As outras não mudam. Mudar o intervalo ou a 1ª data recalcula só as automáticas (`planDates`). Datas fora de ordem (igual ou antes da anterior, `outOfOrderDates`) ficam em vermelho, com o aviso "Ajuste antes de enviar" dizendo qual programação, e o envio fica parado até corrigir.
- **Gravação**: a data que vale de cada programação vai em `requests.schedule.items[].expectedAt`; a fixada leva `manual: true`. O formulário manda `p<n>.schedule.manual.N` e `p<n>.schedule.date.N` só das fixadas; as automáticas o servidor calcula (data mandada sem a marca não vale). Na solicitação aberta, a tabela mostra a data gravada e "(ajustada à mão)" na fixada; reaberta para acrescentar produtos, o bloco volta com as mesmas datas, o mesmo intervalo e as fixadas.
- **Produtos e pedidos filhos**: os produtos do pedido repartem as quantidades nessas datas (as do bloco de cada produto são as do pedido, inclusive as fixadas) e precisam das mesmas datas (`assertSameSchedule`, `sameDates`). O pedido pai e os filhos usam a data gravada de cada programação (`roundDate` em `src/lib/purchase-rounds.ts`).
- **Onde vale**: na Nova solicitação. A Seleção de itens e a solicitação ao fornecedor seguem como estavam.
- **Banco**: nada novo (o `manual` é opcional, dentro do JSON `requests.schedule`). Solicitações gravadas antes seguem iguais: sem a marca, a data de cada programação é a de sempre.
- Testes: `tests/unit/request-order-plan-dates.test.ts` (15/11/2026 → 15/03/2027, 119º dia recusado e 120º aceito no servidor, edição isolada, troca do intervalo com a fixada, fora de ordem, gravação e pedidos filhos) e `tests/e2e/request-order-plan-dates.spec.ts` (ordem do formulário, 119º dia recusado na tela e no servidor, 120º aceito, Programação 2 trocada sozinha, intervalo de 30 dias com a data fixada, fora de ordem, envio e reabertura com as datas gravadas).

## Nova solicitação: o mesmo card (dono, 14/11/2026)

> **Substituído em 15/11/2026** quanto às datas: ver a seção acima (a programação é do pedido).

> **Atualizado no mesmo dia** (pedido do dono): o card virou o **bloco "Programação de compra" completo** da Seleção (título, explicação, gerador, datas e cartões, ver "Um gerador só no portal") e a **linha "Quantidade" e "Unidade" saiu da tela**: os dois continuam no formulário (`p<n>.quantity` e `p<n>.unit`, ocultos; a unidade é "un"). O pedido único se digita em "Quantidade (peças)" do bloco, obrigatória, com o pedido mínimo do produto ("Pedido mínimo: 2.000 un"; abaixo dele, o aviso e o envio bloqueado; ao sair do campo, sobe ao mínimo). Com a programação, a quantidade é a soma das programações. Sem o teto de 6 datas. A explicação do bloco diz que a programação de cada produto vai com a solicitação para a Wellmix: a solicitação do cliente não vira pedido pai e filhos sozinha (esse caminho é Seleção → solicitação ao fornecedor → pedido de compra). Na solicitação aberta, a tabela se chama "Programação de compra" ("N programações a cada X dias", coluna "Data"). Os itens abaixo descrevem a primeira versão.

- Na Nova solicitação (`/app/requests/new`), o card antigo "Programação de entregas" de cada produto deu lugar ao card **"Gerar programação pela quantidade"** da Seleção de itens: o mesmo componente (`SelectionQuantity`) e a mesma conta (`planPurchaseRounds`, `roundLoad`, margem de 95%, "+ Aumentar" e "− Diminuir" por programação). Os textos do gerador saem de `generateLabels` (`src/components/generate-labels.ts`), usado pelas duas telas.
- **De qual produto**: o escolhido no campo "Produto" da própria linha (com a variação, quando houver); a caixa master (peças por caixa e CBM) vem do cadastro (variação, produto ou caixa medida) e, sem ela, da ficha mestre (`requestProductFills`). Sem produto escolhido, o card diz "Escolha o produto no campo acima" e não gera. Produto sem peças por caixa master (ou unidade que não é em peças) ou sem o CBM da caixa: o card diz qual dado falta. Linha "fora do catálogo": programação sem caixa master, dividida em partes iguais, como antes.
- **Quantidade**: a do produto no formulário. "Total de caixas" e "Quantidade (peças)" do card e o campo "Quantidade" da linha são o mesmo número; com a programação, a quantidade é a soma das programações.
- **Cada produto, a sua programação** (campos `p<n>.schedule.*`; sem o teto de 6 desde a atualização). As datas usam o intervalo e a 1ª data de sempre; "Sem programação (pedido único)" continua.
- **Produto trocado depois de gerar**: a programação sai da tela, o card avisa para gerar de novo, e o servidor recusa a programação gerada para outro produto (`p<n>.schedule.for`, erro `schedule_product_changed`).
- Testes: `tests/e2e/request-schedule-generator.spec.ts` (gerar pelo produto, sobra, ajuste manual, troca do produto, dois produtos, envio e reabertura) e `tests/unit/request-schedule-generator.test.ts`.

## Visão geral do Master control (dono, 18/12/2026)

No pedido pai (`/app/orders/<id>`), acima da Programação de compra, o quadro
"Visão geral do Master control", para a Wellmix e o fornecedor do pedido:
números (produtos, programações, amostras, peças e valor), a tabela por
produto com as peças de cada programação, o total das entregas, as amostras,
a moeda, o preço e o valor (preço e valor só com `canSeeOrderPurchasePrice`,
nunca o cliente) e a lista de todos os pedidos filhos (entregas e amostras)
com o número, a data, o marco atual, "Em espera", as peças e o valor
(`src/app/app/orders/[id]/_components/master-overview.tsx`). Em Pedido →
Pedidos ("Todos no passo"), o ícone do Master control abre sempre esse pedido.
