# Artes do pedido e tabela de preços (Fase F)

**Quando a arte libera (dono, 17/12/2026 e 02/01/2027):** com o die cut, a foto em alta e o prazo de todos os produtos do pedido **e** o certificado de todos os que precisam dele (docs/CERTIFICATION.md, "O certificado vem antes do Artwork"). O aviso "arte liberada" sai uma vez por produto, quando chega o último item que faltava (`notifyArtReady`, `src/lib/services/purchase-order.ts`). O "Como este passo anda" mostra o certificado antes da arte.

**A validação é do time da agência (dono, 30/12/2026):** a Wellmix não aprova a arte nem a foto da agência. Quem valida é o master dela ou quem ele autorizar (docs/AGENCY_POOL.md, "O time da agência valida"). O preço por Situação e Tipo da embalagem está em docs/AGENCY_RATES.md.

**A regra que vale (dono, 21/12/2026, D6b):** só quem travou o pedido no bolsão das agências faz a arte: a agência que travou ou o Designer da Wellmix (quem tem a função Designer), que trava como uma agência e recebe as mesmas pendências. Sem trava, ninguém recebe a arte. A Wellmix não escolhe mais o designer do pedido no cartão Artes, e a chave "Arte feita pela agência" saiu. Detalhe em docs/AGENCY_POOL.md, "Designer da Wellmix no bolsão"; o que está abaixo sobre escolher o designer ou a Wellmix fazer a arte sem trava ficou como histórico.

## Os dados da ordem de serviço (dono, 31/12/2026)

Em "Informações e fotos do produto" (o Artwork do pedido e a atualização de foto), a agência vê o que a planilha ORDEM DE SERVIÇO MARKETING trazia. Serviço em `src/lib/services/service-order.ts`, tela em `src/components/product-work-material.tsx`. O cadastro é lido do Sankhya na hora, guardado por 12 horas (`settings`, `sankhya.serviceOrder.<CODPROD>`), e completado pelo portal; com o Sankhya fora do ar, vale a última cópia.

| Na ordem de serviço                                            | De onde vem                                                                                |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Cód. Wellmix, descrição, EAN 13, EAN 13 inner                  | cadastro do produto                                                                        |
| Embalagem e Serviço(s)                                         | Tipo (`AD_CODTIPOEMB`) e Situação da embalagem (`AD_SITUACAOEMB`)                          |
| Total do serviço                                               | a tabela da agência em Preços das agências, pela mesma combinação; só ela e a Wellmix veem |
| Lote                                                           | o lote do fornecedor, do Sankhya (docs/SANKHYA.md, "Lote do fornecedor")                   |
| Composição, cores, Pantone, marca, características, sortimento | cadastro do produto no Sankhya                                                             |
| Peças por embalagem e por display                              | `AD_QTDEPECASEMB` e `AD_QTDEEMBDISP`                                                       |
| Altura, largura e espessura                                    | da embalagem (`ALTURA`, `LARGURA`, `ESPESSURA`) e da peça (`AD_EMB*`)                      |
| Alimentação, pilhas e baterias, som, luz, movimento            | cadastro do produto no Sankhya                                                             |
| Certificado, registro, validade, Anatel                        | `AD_CERTIFICADO*`; sem eles, a certificação do produto no portal                           |
| País de origem                                                 | `CODPAIS`                                                                                  |
| Importado por                                                  | texto em Configurações, grupo do importador (`importedByText`)                             |
| Track ID e Nr. Único                                           | o pedido                                                                                   |
| Links do Die Cut, da foto HD e da arte                         | os próprios arquivos, na mesma tela                                                        |

Não há campo no Sankhya nem no portal para Obs Marketing, Ocorrência Marketing, Controle MKT e Link Rotulagem: esperam a resposta do dono. O nome do fornecedor e o preço de compra nunca aparecem.

## Material completo, briefing e agência (dono, 17/12/2026; vale por cima)

A arte de cada produto espera o die cut **e** a foto em alta do fornecedor (antes, só o die cut); com o material na mão, a vez é da Wellmix escrever o briefing; a arte e a arte final aparecem sempre com a agência no "Com quem está", também no pedido sem agência, que ganha o atalho para designá-la em Parceiros do pedido. Detalhes em docs/FLOW_MENU.md, "Arte: material completo, briefing e agência". Testes: `tests/unit/art-lanes.test.ts`, `tests/unit/step-products.test.ts` e `tests/unit/packaging.test.ts`.

## Um processo só (dono, 05/12/2026; vale por cima de tudo abaixo)

Pergunta do dono ao ver o pedido snk-t113068 ainda com a "Arte da embalagem" do pedido inteiro e a "Aprovação da arte pelo fornecedor": "como pode fazer um processo novo, tela nova e ainda existir um processo antigo?! A empresa é uma só!". E: "a agência só pode começar a fazer a arte depois de ter o die cut".

- **Todo pedido tem a arte por produto**, o pedido de compra, o clássico e o vindo do Sankhya. Para cada produto do pedido: o fornecedor manda o **die cut** e a **foto em alta** (passo Material de arte), quem faz a arte (a agência do pedido; sem ela, o designer da Wellmix) envia a **arte** e a Wellmix **valida** (aprova ou devolve com o comentário). O pedido clássico nasce assim (`artLaneRequirements` em `src/lib/purchase-lanes.ts`, usada por `src/lib/workflow/templates.ts`); sem produtos, fica a arte do pedido inteiro, já sem a aprovação do fornecedor.
- **A arte espera só o die cut do produto** (`prerequisitesOf("art__<item>") = ["die_cut__<item>"]`; desde 17/12/2026, o die cut e a foto em alta, seção acima). A foto em alta continua pedida ao fornecedor, mas não segura a arte. O marco Arte não espera mais o marco Material de arte inteiro (`src/lib/milestones.ts`); o aviso "faca (die cut) recebida" sai para quem faz a arte quando o die cut do produto chega.
- **Saíram**: a arte do pedido inteiro (`art`), a aprovação da arte pelo fornecedor (`art_approval`) e a aprovação do material de arte pelo Comprador (`approval_art_material`). O pedido de compra novo não nasce com a do Comprador. Lista em `RETIRED_ART_KEYS`.
- **Pedidos já abertos** (os 15 do Sankhya parados na Arte em 05/12/2026): o pedido com a arte do pedido inteiro por fazer ganha a arte por produto, e os três itens antigos pendentes deixam de ser obrigatórios, com a nota "Substituído pela arte por produto", e saem das telas (`isRetiredInspectionItem`); o concluído fica como histórico, nada é apagado (`adoptArtLanes`/`adoptAllArtLanes` em `src/lib/services/art-lanes.ts`). Corre ao abrir Pedido → Arte ou Material de arte (a lista e o pedido) e todo dia no job `/api/jobs/reminders` (passo `artLanes`).
- **Documento do pedido**: o "Enviar para assinatura" pede a arte de todos os produtos enviada (`signSendBlockers`); trocar a agência no pedido passa a arte ainda não enviada de cada produto para quem faz agora (`reassignOrderArt`).

Testes: `tests/unit/art-lanes.test.ts` e `tests/unit/packaging.test.ts`.

## Tela do passo Arte: pedido com a coluna da direita e o produto em tela própria (dono, 05/12/2026)

Pedido do dono ao ver `/app/flow/order/art/snk-t113068`: "por que no bloco do Briefing da arte temos que ver novamente os produtos que já estão acima? Mesma coisa no bloco de Artes"; "essas ações de gravar briefing e vincular o designer deveriam ficar numa coluna à direita da tela, como é de costume"; e o produto clicado "deveria ser uma tela do produto em questão, essa sim, com o chat, as fotos enviadas e receber a aprovação".

- **Pedido** (`/app/flow/order/art/<pedido>`): à esquerda, o quadro do pedido, "Como este passo anda" e a tabela dos produtos; à direita (`data-flow-order-side="order"`, fixa ao rolar), o **Briefing da arte** só com o pedido à agência (`ArtBriefCard` com `part="order"`) e o **designer do pedido** com o "Baixar todas as artes" (`ArtworkCard` com `part="designer"`). Nenhum dos dois repete os produtos.
- **Produto** (`?item=<item do pedido>`, também na Certificação e nos outros passos por produto): a tela só dele, com o título do produto e o "← Todos os produtos do pedido"; no meio, o material do fornecedor (die cut e foto em alta grandes), os itens do produto com o envio e a aprovação, o briefing daquele produto (medidas, cores, EAN, selo e os prompts da família) e as correções da arte dele (`part="item"`); à direita (`data-flow-order-side="product"`), a **conversa do produto** com as últimas mensagens e o "Conversar sobre este produto" (`ChatPreviewCard`, `orderItemChatPreview`). A tabela dos produtos e a barra do passo não aparecem na tela do produto.

Código: `src/components/flow-order-step.tsx`, `src/components/chat-preview-card.tsx`, `src/components/art-brief-card.tsx`, `src/components/artwork-card.tsx`; o caminho principal (`tests/e2e/happy-path.spec.ts`) confere as duas colunas.

### Segunda rodada da tela do produto (dono, 05/12/2026; vale por cima)

Ao ver `/app/flow/order/art/snk-t113068?item=…`, o dono pediu cinco ajustes:

- **Coluna da direita do produto**: a conversa e o **Briefing da arte** (o mesmo pedido à agência, editável pela Wellmix, e os prompts da família), **sem a tabela de produtos** (`ArtBriefCard` com `part="product"`). As medidas, cores, EAN, material e selo do produto ficam numa linha de dados no quadro do material (`data-step-product-facts`).
- **Reprovar × não conformidade** (leitura do pedido do dono): **Reprovar** é a validação da Wellmix que devolve a arte à agência **antes** de aprovar; a **não conformidade** é o problema achado **depois** da arte aprovada (na amostra, na impressão ou na produção), que volta ao designer para corrigir. Na tela do produto, o quadro virou **"Histórico de não conformidades da arte"**, logo abaixo de "Este produto no passo", e só aparece com a arte aprovada ou com alguma já registrada; o "+ Registrar não conformidade" só com a arte aprovada, já preso ao produto (sem escolher o SKU). Antes disso, o aviso diz que quem devolve a arte é o Reprovar.
- **Reprovar pede o motivo**: em todo item de aprovação do pedido, "Reprovar…" abre o campo do motivo, obrigatório com pelo menos 10 caracteres (no navegador e no servidor, `decideRequirementAction`, erro `reject_note_short`, `src/lib/workflow/reject-note.ts`). Depois de aprovar ou reprovar, a tela diz o que aconteceu (`?decided=approved|rejected`; reprovado: o motivo foi a quem enviou, que precisa enviar de novo).
- **Conversa só com a agência**: no passo Arte, a Wellmix conversa só com a agência do pedido; o fornecedor não entra (`stepChatRoles("order/art")` = agência). Na tela do produto, "Conversar com a agência sobre este produto" abre a conversa presa a ele (`ChatTargetDetail.lock`): sem os botões dos outros produtos do pedido e sem trocar de empresa; a prévia mostra só as mensagens com a agência. Sem agência no pedido, o aviso pede para designá-la. No pedido, a conversa do passo segue com todos os produtos, também só com a agência.
- **O designer pode ser da agência ou da Wellmix** (dono, 05/12/2026): é escolhido entre quem tem a função Designer na Wellmix e os logins da agência do pedido, como já era. Com o designer da Wellmix, a tela do produto diz quem é; a conversa do portal segue com a agência (quem é de fora), e sem agência no pedido o aviso aponta o designer da Wellmix no lugar de pedir a agência.
- **Designer sem rolagem lateral**: o designer do pedido virou um formulário empilhado (lista na largura da coluna e o botão embaixo), sem a tabela que alargava a coluna.

## Quem aprova a arte (dono, 04/12/2026; vale por cima)

O fornecedor manda o Die Cut e a foto em alta; a agência faz a arte; o **Marketing da Wellmix** aprova ou comenta para a agência aprimorar até aprovar. O **fornecedor não aprova a arte** (recebe a arte aprovada para produzir) e a agência não fala direto com o fornecedor: tudo passa pela Wellmix. O Marketing é a função Designer, que em produção é a única com a ação "Validar a arte" (Equipe → Funções e acessos); o padrão do código ainda dá a ação a quem abre Pedidos, usado só no modo memória e nos testes. Mapa P5 e P5? revistos no mesmo dia.

## Briefing da arte (dono, 04/12/2026, card H05)

"Tudo que fizer sentido para facilitar o trabalho do artista, além do chat." No passo Arte (`/app/flow/order/art/<pedido>`), o quadro **Briefing da arte** (`#art-brief`), só leitura, junta o que o artista usa:

- **Briefing escrito na Seleção de itens** (`selection_groups.artBrief`, docs/FLOW_MENU.md, "Briefing da arte na Seleção"), um por escolha do pedido.
- O **"Pedido da Wellmix à agência"** (texto livre do passo, `orders.artBrief`) **saiu em 21/12/2026** (D6c de docs/LIMPEZA_GO_LIVE.md; dono: "sai; o briefing fica só na Seleção; para recados deve-se usar o chat"): saíram o campo, a ação `saveArtBriefAction`, o aviso à agência e os textos. A coluna fica no banco, sem leitura.
- **Por produto do pedido**: a faca (die cut) e a foto em alta que o fornecedor mandou (miniaturas que abrem o arquivo), código, EAN e material, medidas da peça e da caixa master com as peças por caixa, cor e Pantone, se a arte leva o selo da certificação (o item tem o certificado na raia).
- **Prompts e regras da família** (descrição para imagem, marketing e as regras), recolhidos.

Abre para a Wellmix e para quem faz a arte do pedido (`canFixArt`); o fornecedor e outras agências não abrem. Dúvidas vão pela conversa da tela do passo (docs/CHAT_IDENTITY.md, "Conversa nas telas de trabalho dos passos"). Sem nada a mostrar (sem briefing da Seleção, produtos ou prompts), o quadro não aparece. Código: `src/lib/services/art-brief.ts`, `src/components/art-brief-card.tsx`; teste `tests/unit/art-brief.test.ts`.

## Cartão "Artes" no pedido

Visível para a Wellmix, para o designer do pedido e para a agência do pedido.

- **Quem faz a arte** (D6b, 21/12/2026): quem travou o pedido no bolsão, a agência ou o Designer da Wellmix; o cartão só mostra com quem está (no bolsão, "No bolsão das agências" com o link). Antes, a Wellmix escolhia aqui alguém com a função Designer ou um login da agência.
- **Não conformidade por SKU**:
  - a Wellmix aponta, em cada item do pedido, o que está errado na arte (com arquivo, se quiser);
  - quem faz a arte recebe o aviso e a pendência "Corrigir a arte" e envia a correção (texto e a arte nova, que fica visível para quem trabalha no pedido, inclusive o fornecedor que imprime). Quem faz a arte: quem travou o pedido no bolsão (a agência ou o Designer da Wellmix; no bolsão, ninguém; D6b);
  - quem apontou recebe a pendência "Conferir a correção da arte" (sem a ação "Validar a arte", quem valida a arte do pedido) e aceita ou reabre com o motivo; aceitar e reabrir exigem a ação "Validar a arte" (Equipe → Funções e acessos; o administrador sempre);
  - as pendências abrem direto na linha da não conformidade (`#artwork-issue-<id>`);
  - tudo vai para a auditoria (`artwork.*`).
- **Quem faz a arte** (visão da Wellmix): o cartão mostra com quem ficam as correções e a aplicação do selo; com o pedido no bolsão, o aviso leva ao bolsão das agências.
- **Baixar todas as artes**:
  - um zip com a versão mais nova de cada arte, faca, etiqueta, arquivo de gráfica e foto de embalagem do pedido e do briefing de embalagem, mais o selo de certificação do pedido (docs/CERTIFICATION.md), quando já foi enviado;
  - só entra o que o usuário pode abrir;
  - o zip é gerado em fluxo, sem carregar tudo na memória.

## Tabela de preços

Em Marketing → **Tabela de preços** (só a Wellmix): cada produto ativo com:

- o último preço praticado (valor ao cliente ÷ quantidade da última solicitação com fornecedor escolhido);
- o pedido mínimo, o FOB unitário e a data.

Baixa em CSV (separador ";"), com proteção contra fórmula no Excel.
