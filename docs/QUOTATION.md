# Cotação: três telas do mesmo passo viraram uma

## A regra que vale hoje

Na tela, o passo se chama **Pre-order**, no bloco **Backlog**, e a cotação de compra, **Pre-order de compra** (seção 10). O convite de book concorrente saiu em 21/12/2026. Abaixo, "Cotação" e "Consulta" são os nomes que este passo já teve.

Em caso de conflito, vale a decisão mais nova; entre os itens abaixo, a de cima.

- **Preço campeão** (dono, 23/12/2026; docs/PURCHASE_DEMAND.md, "Preço campeão e contraproposta automática"): com duas ofertas ou mais, a contraproposta sai sozinha. A contraproposta à mão da seção 5 vale só enquanto essa rodada não abriu. A escolha da vencedora com aprovação da Diretoria saiu.
- **Backlog e Consulta** (seção 9; dono, 27/11/2026): o bloco e o grupo do menu "Cotação" viraram **Backlog** e o item de `/app/supplier-requests`, **Consulta**; o fornecedor ganhou **Consultas** (convites de book, solicitações e cotações de compra numa tabela só, sem as colunas internas nem "Fornecedor", com Nº, Tipo e Produto fixos e a coluna **Completude**, `src/lib/inquiry-completion.ts`, também na lista da Wellmix, que tem Nº, Fornecedor e Origem fixos e sem "Tipo de venda"; `_components/supplier-inquiries.tsx`, `src/components/pinned-columns.ts`), sem o `/app/orders` no menu dele e com a Conta corrente fora dos grupos, oculta até as Configurações ligarem (`partnerAccountInMenu`); na tela do item do fornecedor, moeda antes do preço, sem o quadro "Variação e embalagem", arte no alto, programação na seção 3, a resposta detalhada num modal pelo Histórico e o quadro Responder fixo à direita, acima da Conversa. "Necessita amostragem" (docs/SUPPLIER_SAMPLING.md, seção de mesmo nome): só com a marca da Wellmix o fornecedor vê a amostragem e algo espera a amostra (`supplier_requests.samplingNeed`, `purchase_quotes.samplingNeed`, padrão desmarcado; as antigas seguem só se a amostra já andou).
- Cotação unificada (dono, 22/11/2026): "Cotação de compra", "Negociação" e "Convites de book" são o mesmo passo. Seção do menu "Cotação" (antes "Produto novo") com Overview, Entrada (Book, Reposição e Encomendas, `NavLink.children`), Seleção de itens, Estratégia de compra e Cotação; `/app/supplier-requests` lista todas as cotações (solicitações, cotações de compra e a aba dos convites) e `/app/supplier-requests/[id]` abre os dois tipos; no produto (`?view=item`), o quadro comparativo com a conversa e o histórico de cada fornecedor num modal (`_components/quotation-board.tsx`) e a contraproposta em massa à direita; negociação dentro da cotação de compra em `purchase_quote_responses.negotiation` (`src/lib/quote-negotiation.ts`). Fluxo e telas do fornecedor não mudaram. Amostragem desde a cotação (22/11/2026, docs/SUPPLIER_SAMPLING.md, seção de mesmo nome): começa junto com a cotação do item, todos os que responderam enviam, o fornecedor conhecido do produto pula (`soldBeforeProducts`), só vence quem tem a amostra aprovada (`quote_winner_sampling`) e o fornecedor vê as fotos do cadastro do produto na cotação; `purchase_quote_responses.sampling`, `src/lib/quote-sampling.ts`.

<!-- fim da regra -->

> **21/12/2026 (D6a de docs/LIMPEZA_GO_LIVE.md):** o convite de book concorrente saiu (docs/historico/BOOKING_INVITES.md). A Pre-order da Wellmix ficou com as abas **Em andamento** e **Encerradas** (a aba **Convites de book** saiu; `?tab=invites` abre Em andamento) e as Consultas do fornecedor com as solicitações e as cotações de compra. `/app/supplier-requests/invites` e `/<id>` levam para `/app/supplier-requests`. O que fala dos convites abaixo é o histórico.

Pedido do dono (22/11/2026). No portal interno (visão Wellmix), "Cotação de compra", "Negociação" e "Convites de book" eram três itens do menu, um depois do outro, mas são o mesmo marco: depois da Estratégia de compra, a Wellmix cota com os fornecedores escolhidos, e é dentro da cotação que negocia com eles até decidir de qual fornecedor o pedido nasce. Terminada a cotação, não há mais o que negociar.

**O fluxo não mudou.** As entidades, as regras, as permissões, as pendências e os avisos são os de antes. O que mudou foi onde a Wellmix vê e faz cada coisa. Nenhuma tela, rota, campo ou dado foi removido: os endereços antigos continuam abrindo.

## 1. Menu

A seção "Produto novo" passou a se chamar **Cotação** (a chave do grupo continua `nav.group.newProduct`; o bloco do fluxo continua `new-product`, para não mexer em endereços nem em indicadores gravados).

| Item                       | Abre                                                                                   |
| -------------------------- | -------------------------------------------------------------------------------------- |
| Overview                   | `/app/flow/new-product`                                                                |
| **Entrada** (abre e fecha) | Book (`/app/booking`), Reposição (`/app/replenishment`) e Encomendas (`/app/requests`) |
| Seleção de itens           | `/app/booking/selection`                                                               |
| Estratégia de compra       | `/app/purchase-strategy`                                                               |
| **Cotação**                | `/app/supplier-requests`                                                               |
| **Cadastrar produto**      | `/app/product-registration` (dono, 26/11/2026; docs/PRODUCT_REGISTRATION.md)           |

- "Entrada" não tem tela própria: o nome abre e fecha os três subitens (`NavLink.children`, `NavSubGroup` em `src/components/app-nav.tsx`). Abre sozinho quando a tela atual é de um dos três. Cada subitem mantém o seu contador; fechado, "Entrada" mostra a soma.
- "Cotação" acende também em `/app/purchase-quotes` e em `/app/supplier-requests/invites` (`NavLink.match`).
- No fluxo (`src/lib/flow.ts`), os passos `quotes` (convites) e `purchase-quotes` saíram: as pendências deles (`booking_invite` e as `purchase_quote_*`) contam no passo `negotiations`, que agora se chama Cotação. O Overview da seção mostra Books, Seleção de itens, Encomendas, Reposição, Estratégia de compra e Cotação.
- O menu do fornecedor e dos outros parceiros não mudou.

## 2. A lista: `/app/supplier-requests`

Para a Wellmix, o título é **Cotação** e a tabela mostra todas as cotações:

- as **solicitações ao fornecedor** (uma linha por solicitação, como antes);
- as **cotações de compra** ainda com os fornecedores (aberta, com a contraproposta ou sem resposta): número, quantos fornecedores, produtos, peças, quantos responderam, o prazo e de quem é a vez. A cotação de compra **aprovada** não aparece em dobro: ela segue na linha da solicitação que nasceu dela. A cancelada vai para Encerradas.

A coluna **Origem** diz de onde a cotação veio. São três origens, e todas passam pela Estratégia de compra e pela Cotação: **Book**, **Encomenda** ou **Reposição** (dono, 22/11/2026). Sem book, vale a demanda de onde a cotação nasceu (`requests.origin`: `replenishment` é Reposição; as outras, Encomenda); cotação que junta as duas mostra as duas.

Abas: **Em andamento** e **Encerradas** (a aba **Convites de book** saiu em 21/12/2026, D6a). A solicitação aprovada com a amostra ainda não aprovada fica em **Em andamento** até a amostra ser aprovada (dono, 24/11/2026; docs/SUPPLIER_REQUESTS.md, "Abas").

Para o fornecedor, a lista é a de sempre (só as solicitações dele, com os textos de antes).

## 3. A cotação: `/app/supplier-requests/[id]`

O mesmo endereço abre os dois tipos (a página procura a solicitação e, não achando, a cotação de compra, só para a Wellmix):

- **Solicitação ao fornecedor**: a tabela dos produtos, como estava. Para a Wellmix o título é "Cotação nº N".
- **Cotação de compra**: o quadro de sempre (produtos, quadro comparativo de todas as respostas, ficha técnica, preço campeão, a decisão do Comprador e o que fazer sem resposta), no componente `purchase-quotes/_components/quote-board.tsx`, que também serve `/app/purchase-quotes/[id]`. Na tabela de produtos, o ícone "Abrir o produto na cotação" leva ao item. As ações feitas daqui voltam para cá (campo `home`).

## 4. O produto da cotação: `?view=item`

Para a Wellmix, no lugar do card "O que está sendo negociado":

- **Produto da cotação**: o resumo e a ficha do produto. O link "Ver a ficha completa no Book" só aparece quando a cotação veio de um book.
- **Quadro comparativo** (`_components/quotation-board.tsx`): uma linha por fornecedor, com situação, preço, incoterm, mínimo, prazo e condições, e a última compra do produto como referência. Em cada linha:
  - o ícone de **conversa** abre, num modal, o chat com aquele fornecedor sobre aquele produto;
  - o ícone de **propostas e contrapropostas** abre, num modal, a sequência do que ele propôs e do que a Wellmix devolveu;
  - a **caixa de marcar** escolhe quem recebe a contraproposta.
- **Devolver com contraproposta**: à direita, abaixo do Book (a lateral fica fixa na rolagem). Os mesmos campos de antes e o comentário obrigatório. "Enviar aos marcados" manda para as linhas marcadas; "Enviar a todos" manda para todos os que podem receber.
- A Decisão da Wellmix, as Alternativas, as ligadas, a Amostragem e o Produto continuam na tela, com as mesmas regras.

De onde vêm as linhas do quadro:

| Tela                                            | Linhas                                                                                                                                    |
| ----------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Solicitação que veio de um book                 | Ela e as solicitações ligadas (o item e as alternativas, com os outros fornecedores). Todas aceitam conversa, histórico e contraproposta. |
| Solicitação que nasceu de uma cotação de compra | Ela (a vencedora) e, só para comparar, o que os outros convidados responderam.                                                            |
| Cotação de compra (`&product=<produto>`)        | Uma linha por fornecedor convidado, com a resposta dele para o produto.                                                                   |

Para o fornecedor, a tela do produto é a de sempre.

## 5. Negociação dentro da cotação de compra

Para o quadro valer também antes da escolha da vencedora, a resposta de cada fornecedor (`purchase_quote_responses`) ganhou a coluna `negotiation` (lista de passos; aditiva, nula nas antigas):

| Passo      | Quem       | O que guarda                                                                                       |
| ---------- | ---------- | -------------------------------------------------------------------------------------------------- |
| `answer`   | Fornecedor | Cada envio da resposta: preço de cada produto, moeda, incoterm, mínimo, prazo, porto e observação. |
| `decline`  | Fornecedor | A recusa.                                                                                          |
| `proposal` | Wellmix    | A contraproposta de um produto: preço, moeda, mínimo, prazo, incoterm e o comentário.              |
| `message`  | Os dois    | A mensagem da conversa do par (com o produto, quando há).                                          |

Regras (`src/lib/quote-negotiation.ts` e `src/lib/services/quote-negotiation.ts`):

- **Contraproposta**: só a Wellmix com a ação "Escolher a vencedora" (`purchaseQuote.choose`), com a cotação aberta e sem a rodada do preço campeão, e só para quem **já respondeu**. Comentário obrigatório e ao menos um valor. Sem "Ver preço de compra", o preço não vai. Se um dos marcados não pode receber, nada é enviado a ninguém.
- **Prazo**: quem recebe ganha um prazo novo (as horas da cotação, a contar do envio) para corrigir a resposta. Quem já respondeu continua "respondido", então a escolha da vencedora não fica travada por causa da contraproposta.
- **Fornecedor**: recebe o aviso e a pendência, vê a contraproposta no alto da cotação dele (`/app/purchase-quotes/[id]`, card "Negociação com a Wellmix"), corrige a resposta no formulário de sempre e reenvia. Ele continua vendo só a própria linha: nunca os outros convidados nem as respostas deles.
- **Conversa**: a Wellmix escreve para uma resposta; o fornecedor, só na dele. Vale enquanto a cotação está aberta.
- **Histórico**: resposta de antes desta mudança aparece uma vez, com os valores de hoje.

Nas solicitações ao fornecedor, a contraproposta, a conversa e o histórico são os que já existiam (`supplier_requests.negotiation`); o quadro só os reúne.

## 6. O que ficou igual

- Os endereços `/app/purchase-quotes`, `/app/purchase-quotes/[id]` e `/app/supplier-requests/invites` continuam abrindo. Os avisos e as pendências antigas continuam levando a eles.
- A cotação de compra aprovada continua virando a solicitação ao fornecedor da vencedora, e é nela que seguem a decisão, a amostragem, o produto e o pedido de compra.
- Permissões: tela `quotes` para tudo; decidir a Pre-order de compra, decidir a solicitação e ver preço de compra como antes.

## 7. Conferência: o que a etapa Negociação fazia e onde ficou

Pedido do dono (22/11/2026): trocar o nome para Cotação não pode perder processo. Cada coisa que a Wellmix fazia na tela da Negociação, e onde está agora:

| O que a Negociação fazia                                                      | Onde ficou                                                                                                    |
| ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Lista com as abas "Em negociação" e "Encerradas"                              | A mesma lista, com as abas "Em andamento" e "Encerradas" (e mais as cotações de compra e a aba dos convites). |
| "Gerar pedido" e o quadro "Gerar pedido de compra" na aba Encerradas          | Igual, na aba Encerradas.                                                                                     |
| Tabela dos produtos da solicitação (ações rápidas, SLA, amostragem por linha) | Igual (`/app/supplier-requests/[id]`).                                                                        |
| Resumo do produto, condições negociadas e a previsão de preço refeita         | Card "Produto da cotação".                                                                                    |
| Ficha do produto                                                              | Card "Produto da cotação" (o link do Book só com book).                                                       |
| Resposta do fornecedor (oferta de hoje)                                       | Linha dele no Quadro comparativo.                                                                             |
| Rodadas anteriores (respostas e contrapropostas)                              | Ícone de propostas e contrapropostas da linha (modal) e o Histórico à direita.                                |
| Devolver com contraproposta, com a estimativa da previsão de preço            | Bloco à direita, agora também para vários fornecedores de uma vez.                                            |
| Aviso de contraproposta esperando o fornecedor e a trava do "Aprovar"         | Selo "Contraproposta enviada" na linha; a trava do "Aprovar" continua na Decisão.                             |
| Conversa com o fornecedor, com anexo (foto, PDF, Excel)                       | Ícone de conversa da linha (modal), com o mesmo anexo.                                                        |
| Decisão da Wellmix (aprovar, recusar, cancelar, com a observação)             | Igual, abaixo do quadro.                                                                                      |
| Alternativas e "Abrir solicitação para esta"                                  | Igual, abaixo da Decisão.                                                                                     |
| Solicitações ligadas ("continuar negociando" ou recusar)                      | Igual; as ligadas também aparecem como linhas do quadro.                                                      |
| Amostragem (fotos e vídeos, validar)                                          | Igual depois da aprovação; desde 22/11/2026 também pode começar na cotação (docs/SUPPLIER_SAMPLING.md).       |
| Produto (criar, associar, liberar na vitrine, código do Sankhya)              | Desde 26/11/2026, na tela Cadastrar produto (docs/PRODUCT_REGISTRATION.md); na cotação, o atalho.             |
| Aviso do pedido de compra (gerar ou abrir o pedido)                           | Igual.                                                                                                        |
| Book, seleção e a previsão de preço do item escolhido                         | Card Book, à direita (só quando há book).                                                                     |
| Histórico de interações                                                       | Igual, à direita.                                                                                             |
| Linha do tempo entre os blocos (Cotação, Pedido, Produção, Entrega)           | Igual.                                                                                                        |
| Aviso de fornecedor sem login e "gerar o login"                               | Igual.                                                                                                        |
| SLA (prazo, atraso e os avisos de atraso)                                     | Igual.                                                                                                        |
| Pendências e contador do menu                                                 | As mesmas pendências, contando no item Cotação.                                                               |

Nenhuma ação saiu. O que mudou de lugar foi a resposta do fornecedor (da faixa para a linha do quadro), a conversa (para o modal) e a contraproposta (para a direita). Para o fornecedor, nada mudou. O E2E do caminho principal (book → seleção → solicitação → negociação → amostragem → produto → pedido de compra) passa com a tela nova.

## 8. Em aberto (para o dono decidir)

1. **Número**: a solicitação ao fornecedor e a cotação de compra têm numerações separadas, então pode haver duas "nº 3" na lista (a coluna Origem e o título da tela as diferenciam). Unificar a numeração mexe em dados gravados.
2. **Nome para o fornecedor**: ele continua vendo "Solicitações ao fornecedor" e "Cotações de compra" no menu dele.
3. **Uma cotação só do começo ao fim**: hoje a cotação de compra aprovada cria a solicitação da vencedora (dois registros para a mesma cotação). Juntar os dois num registro só é mudança de fluxo e de dados.

## 9. Backlog, Consulta e Consultas do fornecedor (dono, 27/11/2026)

Pedido do dono, oito pontos, para as telas ficarem no padrão.

**Nomes.** O bloco do fluxo e o grupo do menu "Cotação" passaram a se chamar **Backlog** (`flow.block.new-product`, `nav.group.newProduct`). O item que abre `/app/supplier-requests` e o passo do fluxo passaram a se chamar **Consulta** (`nav.quotation`, `flow.step.new-product.negotiations`); a tela da Wellmix é "Consulta" e o detalhe, "Consulta nº N". As chaves, os blocos e os endereços não mudaram. Os textos do passo também passaram a dizer **consulta** no lugar de "cotação" (correção do dono, 27/11/2026): títulos, descrições, cabeçalhos de tabela, abas, avisos, pendências e ações da consulta, da cotação de compra (agora "Consulta de compra"), da Estratégia ("Enviar para consulta"), de Encomendas, do Cadastrar produto, da ficha técnica e do cartão do fabricante, em pt, en ("inquiry") e zh（询盘）. Ficaram como estavam os outros sentidos da palavra: a cotação do câmbio, a de frete, a "cotação V2" de preço do Sankhya, as TOPs de cotação do Sankhya e os textos da RFQ antiga.

**Consultas do fornecedor** (`/app/supplier-requests`, `_components/supplier-inquiries.tsx`). Como na Wellmix, o mesmo passo numa tela só:

- uma tabela com as **solicitações** sobre os itens dos books dele e as **cotações de compra** (antes em `/app/purchase-quotes`), abas "Em negociação" e "Encerradas" (os convites de book saíram em 21/12/2026, D6a);
- as colunas dele (correção do dono, 27/11/2026: sem Tipo de venda, Prazo e Forma de pagamento, Faturamento, VIP, Grupo econômico, Cliente nº, Cliente e Fornecedor, que não fazem sentido para ele): **Nº, Tipo e Produto** primeiro, fixos na rolagem horizontal (o produto, ou o primeiro e "+N"), depois Status, Situação, Prazo resposta, **Completude**, Itens, Entregas, Total CBM, Valor total (o da resposta dele) e Data;
- a cotação de compra continua sendo respondida em `/app/purchase-quotes/<id>`; `/app/supplier-requests/<cotação>` leva para lá. `/app/purchase-quotes` segue abrindo e acende "Consultas".

**Buscador** nas duas listas, sempre à vista (em qualquer coluna, palavras em qualquer ordem e sem acento; `alwaysSearch` em `Table`).

**Tabela da Wellmix** (correção do dono, 27/11/2026): as colunas padrão ficam (fazem sentido quando a consulta vem de Encomendas ou Reposição), mas **Nº, Fornecedor e Origem** vêm primeiro e ficam fixas na rolagem; **Tipo de venda** saiu da tabela. Colunas fixas: `src/components/pinned-columns.ts` (larguras certas e a posição somada; a partir de 768px).

**Completude** (`src/lib/inquiry-completion.ts`): o percentual do que a linha já resolveu, em etapas, também na lista da Wellmix. Solicitação: por produto, a resposta do fornecedor, a decisão da Wellmix e, com "Necessita amostragem", a amostra aprovada. Cotação de compra (fornecedor): o preço de cada produto e, com a marca, a amostra (o conhecido do produto não conta). Cotação de compra (Wellmix): cada convidado respondido ou que recusou e a escolha da vencedora. Recusada e cancelada contam como resolvidas.

**Menu do fornecedor** (`src/lib/nav.ts`):

- saiu o `/app/orders` (era um segundo "Pedidos", fora do bloco Pedido, que já tem o passo Pedidos); a tela segue abrindo pelo endereço;
- a **Conta corrente** saiu de "Meus books" e fica fora dos grupos, logo abaixo das Pendências, **oculta por padrão**. Liga em Configurações → "Conta corrente no menu do fornecedor" (`partnerAccountInMenu`).

**Tela do item do fornecedor** (`?view=item`):

1. Resumo: **Moeda à esquerda do Preço** (também nos campos de oferta: resposta, contraproposta e resposta a ela), a foto e a **arte** da variação no alto e a variação numa linha ("Preto fosco · Emb. 3 pç").
2. Ficha do produto.
3. **Programação**: as entregas (na variação × embalagem, em embalagens, peças e caixas) ou "Entrega única".

O quadro "Variação e embalagem" saiu da tela do fornecedor (informação repetida); a Wellmix continua com ele. À direita, fixos: o **Histórico de interações** (o ícone da resposta mais recente abre a resposta detalhada num modal: oferta, contraproposta e rodadas), o quadro **Responder** (a resposta ou, com contraproposta esperando, a resposta a ela) e a **Conversa**.

**Necessita amostragem**: docs/SUPPLIER_SAMPLING.md, seção de mesmo nome.

O item 2 de "Em aberto" (nome para o fornecedor) ficou resolvido: ele vê "Consultas".

**Uma informação por coluna (dono, 06/12/2026; docs/FLOW_MENU.md, "Tabelas dos passos").** Na lista da Consulta (Wellmix), o Status padrão diz só com quem está (e quem age); a ação foi para **Próxima ação**, o link do pedido de compra para **Pedido de compra** e o selo da finalização para **No prazo**, ao lado de **Finalizada em**. Na tabela dos produtos da consulta, **Com quem está** e **Próxima ação** (com a contraproposta pendente) separadas, e **Amostragem** e **Prazo** (SLA) saíram da **Situação** fixa. No quadro comparativo, **Situação**, **Resposta** (não faz, contraproposta pendente), **Prazo** da resposta, **Item**, **Porto** e **Observação** em colunas próprias. O código morto da lista para o fornecedor (que vê as Consultas dele) saiu.

## 10. Consulta vira Pre-order (dono, 16/12/2026)

"Consulta" não refletia o que a tela é. Em português, o nome da tela e da coisa passou a ser **Pre-order** (plural Pre-orders, feminino, como a Pre-order 1100 do Sankhya, que é onde o pedido de importação nasce): o menu (Backlog → Pre-order), o título, as abas, as colunas ("Nº da Pre-order"), as Pendências, os avisos e as Configurações ("Book e Pre-order"). Só os textos mudaram: chaves, endereços (`/app/supplier-requests`), código e dados ficam iguais.

Ficaram como estavam: "consulta" no sentido de só ler ("só consulta", "só para consulta", "guardadas para consulta"), "preço sob consulta", as consultas ao Sankhya e à Receita e a observação que vai ao Sankhya ("consulta nº N").

Respostas do dono (16/12/2026, vale por cima): a "consulta de compra" virou **Pre-order de compra** e o "Enviar para consulta" das Encomendas, **Enviar para Pre-order** (também "sem Pre-order" e "Enviado para Pre-order"); em inglês, "Inquiry" virou **Pre-order** (também "Purchase Pre-order"); em chinês, 询盘, 询价单 e o 询价 da tela viraram **Pre-order**, menos o 运费询价 do frete, o verbo "向供应商询价" e a cadeia de TOPs do Sankhya (询价 → 预订单); o quadro Pre-order da Reposição fica como está.
