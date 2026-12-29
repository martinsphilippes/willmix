# Produto novo por foto

## A regra que vale hoje

- Na TS (`/app/new-request/ts`), cada produto entra de uma de duas formas (dono, 22/12/2026): **Buscar no catálogo**, como sempre, ou **Por foto (produto novo)**. A Venda e a Reposição seguem só com o catálogo.
- **Uma busca por foto só** (dono, 22/12/2026): o login do cliente tem as mesmas duas formas em `/app/requests/new`. Como ele não escolhe país nem família, a busca dele é em todo o catálogo e só mostra fotos da vitrine. A busca antiga por foto ou link saiu do portal, e a caixa "Produto ainda não está no catálogo" saiu da tela do cliente (o servidor recusa; ela segue só na tela geral da Wellmix e no "Adicionar produto"): o que não está no catálogo, o cliente pede por foto.
- **Por foto:** a pessoa carrega a foto e o portal indica os **3 produtos mais parecidos** do país e da família do pedido. Escolher um volta à primeira forma, com ele no campo. Se nenhum servir, a pessoa escreve o nome do produto desejado.
- **O que o produto novo tem:** foto, nome e quantidade em **peças**. Sem caixa, medidas, CBM nem previsão de preço. Entra na programação de entregas e nas empresas do grupo econômico como os outros.
- **O book:** ao salvar a TS, os produtos novos dela abrem **um book** (um item por produto), que fica com a **Wellmix**. O book abre no envio, mesmo antes de o cliente confirmar; o quadro do book diz quando a confirmação ainda falta.
- **A Wellmix conclui:** família e demais dados. Escolher a família não convida ninguém. **"Enviar aos Suppliers"** abre a disputa, a mesma do book do GP (docs/GP_BOOK.md): prazo, aceite com preço e o menor preço vira o Supplier. Dali em diante é um book comum da Wellmix.
- **A edição da TS** (dono, 22/12/2026): livre enquanto o book está com a Wellmix; **travada na disputa**; com o **Supplier escolhido**, a TS volta a ser editável para a **definição final**, até o book fechar. Vale também para a TS que o cliente já confirmou: ele confirma de novo a versão final. Não reabre se algum produto dela já está em compra ou em pedido. Nessa hora não entra outro produto novo por foto, porque ele não passou pela disputa.
- **Quem vê o quê:** o Supplier vê "Book da Wellmix", nunca o cliente. O cliente vê a foto e o nome do produto que pediu, nunca o preço de compra.

<!-- fim da regra -->

## 1. Busca dos parecidos

`findSimilarProducts` (`src/lib/services/wanted-product.ts`), pela ação `searchWantedProductAction`:

1. a mesma foto, pela impressão digital (`imageHash`), sem IA;
2. a IA lê a foto e os nomes do catálogo e escolhe até 24 candidatos;
3. a IA compara a foto com as fotos deles e põe os 3 mais parecidos em ordem.

Com a IA desligada, em modo de exemplo ou sem resposta, só o passo 1 roda e a tela avisa. Fica no país e na família do pedido porque um produto de fora deles seria recusado no envio. No pedido do cliente, com o catálogo inteiro, a IA escolhe antes até 3 famílias.

A busca antiga (`product-lookup.ts`, a leitura de links e a chave `lookupPaused`) saiu em 22/12/2026, sem nenhuma busca gravada em produção. A tabela `product_lookups` ficou no banco, fora do código.

A foto fica guardada mesmo se a pessoa desistir. O servidor só aceita como foto de produto novo uma imagem solta, de nenhum pedido, produto, conversa ou negociação (`assertWantedPhoto`), porque ela vai aos Suppliers.

## 2. Dados

| Campo                           | O que guarda                                                        |
| ------------------------------- | ------------------------------------------------------------------- |
| `requests.wantedPhotoId`        | A foto; é a marca do produto novo                                   |
| `booking_lots.demandKey`        | A solicitação do book: o `groupId` ou, com um produto só, o id dela |
| `booking_lots.demandSentAt`     | Quando a Wellmix enviou aos Suppliers (vazio: ainda com ela)        |
| `booking_items.demandRequestId` | A solicitação do item; a Pre-order leva em `demandIds`              |

## 3. Regras do book

- `syncDemandBook` (`src/lib/services/demand-book.ts`) deixa o book igual à TS enquanto ele está com a Wellmix: roda na criação, na edição e na exclusão. O item é reconhecido pela foto, e o que a Wellmix já completou fica. Sem nenhum produto novo, o book é cancelado.
- `demandBookEditing` diz o que a TS permite: `open` (com a Wellmix), `locked` (na disputa ou book fechado) ou `final` (Supplier escolhido e book em rascunho, `demandBookFinal`). `canEditSentRequest` e `replaceSentRequest` obedecem. Na definição final o book acompanha as quantidades e os produtos que saíram.
- Supplier escolhido (pela disputa ou direto no book): quem abriu a TS é avisado e nasce a pendência `demand_final`, para quem abre a TS, até ela ser reenviada ou o book fechar.
- Excluir a TS não cancela o book: o quadro avisa e a Wellmix decide.
- TS que ficou sem book (falha no envio) ganha o dela na passada de hora em hora (`openMissingDemandBooks`). Book cancelado pela Wellmix não reabre.
- A Wellmix pode indicar o Supplier direto no campo do book, sem disputa.
- Os produtos novos ficam fora da Estratégia de compra e do NCM por solicitação: a compra segue pelo book. Os do catálogo da mesma TS seguem o caminho de sempre.
- No pedido, a solicitação do cliente ganha o produto cadastrado (`giveProductToDemands`) e se liga ao pedido.
- Pendências: `demand_book`, para quem abre a tela Book ("Concluir o book nº N e enviar aos Suppliers"; "nenhum Supplier aceitou").
