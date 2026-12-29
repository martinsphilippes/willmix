# Book do GP

## A regra que vale hoje

- Book do GP (dono, 18/12/2026): o parceiro do tipo GP sobe o book com a arte, sem preço, Supplier nem loja (`booking_lots.gpPartyId`, vínculo permanente; `booking_items.artDocumentId`); no envio, os Suppliers da família do book são convidados na tela de Books a dar o aceite com o preço de cada item (`booking_gp_offers`, `/app/booking/gp/<book>`); fechado o prazo (`bookingInviteSlaDays`; job `/api/jobs/gp-books` e a abertura das telas, `sweepGpBooks`), o menor preço vira o Supplier do book (`pickGpWinner`) e o book segue o caminho normal; o GP valida a amostra e o relatório de inspeção dos itens do book dele; o GP só vê "Fornecedor" e o Supplier só vê "GP" (nenhuma leitura de quem é de fora traz o nome do outro lado; conversa em `booking_gp_offers.chat`); na página do book da Wellmix, o quadro "Book do GP" (`src/lib/gp-book.ts`, `src/lib/services/gp-book.ts`). Indicação do GP (dono, 19/12/2026, seção 6; vale por cima do "sem Supplier"): o GP pode indicar, sem obrigação, o Supplier e a fábrica dele na tela de preenchimento (`booking_lots.gpIndication`); no envio viram cadastro (`gpSupplierId`, `gpFactoryId`, `resolveGpIndication`), o Supplier novo ganha o login na hora (`ensureSupplierLogin` com `force`; o cadastro que já existe não muda), é convidado junto com os da família e só tem a preferência no empate do menor preço (`pickGpWinner`, `gpWonByPreference`).
- A mesma disputa atende o book de produtos novos de uma TS (dono, 22/12/2026; docs/WANTED_PRODUCTS.md): sem GP (`booking_lots.demandKey`), só depois de a Wellmix concluir o book e enviar, com "Wellmix" no lugar de "GP" nos textos e sem conversa.

<!-- fim da regra -->

Pedido do dono, 18/12/2026, para fechar a história H02 "Book de ponta a ponta" do quadro (itens "Lançamento de book do GP com arte" e "Completar o passo B11: Book por GP").

## 1. O que o dono pediu

1. O login de um Fornecedor do tipo **GP** tem a visão dele do portal, com as etapas em que responde e as pendências, como qualquer perfil.
2. O GP assume o que a Wellmix faria com o Supplier. Em todo o processo há um Supplier, com quem ele não fala pelo nome: na interação ele vê "Fornecedor", sem nenhum dado que o identifique; o Supplier só vê "GP".
3. O GP sobe um book com a arte, a especificação e a foto (book normal, sem preço e sem nada obrigatório nesta etapa), sem indicar Supplier nem loja. O vínculo com o GP é permanente.
4. Do lado da Wellmix, o book tem três vínculos: **GP**, **Supplier** e **Fábrica** (esta, opcional).
5. Com o book carregado pelo GP, abre-se uma consulta a todos os Suppliers ligados à mesma linha de produtos.
6. Os Suppliers são convidados, ainda na tela de book, a verificar e dar o **aceite**: declaram que fazem e dizem o preço de cada item.
7. O portal espera o prazo (SLA) e, fechado, escolhe o Supplier de **menor preço**.
8. Dali em diante o book segue o caminho normal, marcado com o GP, que ganha as atividades de **validar a amostragem** (quando houver) e a **inspeção**.

## 2. Como ficou

### O GP sobe o book

- Em **Meus books → Books → Importar book**, o login do GP vê só a planilha e a **Linha de produtos (família)**. Não há loja, Supplier (a indicação opcional da seção 6 vem depois, na tela de preenchimento), FOB/EXW nem moeda, e o Tipo de item não é pedido. A família é opcional: em branco, a Wellmix escolhe na capa do book.
- O book nasce "em preenchimento" com `booking_lots.gpPartyId` = o cadastro do GP e **sem** `partnerId` (o Supplier). Antes, o book lançado por um GP gravava o GP como responsável.
- Na tela de preenchimento, o quadro **Arte dos itens**: um arquivo (imagem ou PDF) por item (`booking_items.artDocumentId`). As fotos vêm da planilha, como em todo book.
- "Enviar para Wellmix Conferir" dá o número, põe o book em rascunho e **convida os Suppliers** na hora.

### Convite e aceite dos Suppliers

- Convidados: os cadastros **ativos** de Supplier/Trading (`BOOK_SUPPLIER_TYPES`) ligados à família do book em "Grupo de produto (família)" (`party_families`), o mesmo vínculo da Estratégia de compra. Um convite por Supplier (`booking_gp_offers`).
- Book enviado sem família: os convites saem quando a Wellmix grava a família na capa (`setBookingLotFamily`).
- Prazo: o "Prazo do convite do book do GP" das Configurações (`bookingInviteSlaDays`, 1 dia de fábrica; o convite para book concorrente, que usava o mesmo prazo, saiu em 21/12/2026, D6a).
- O Supplier vê, em **Books**, o quadro **"Books de GP para responder"** e a pendência "Dar o aceite no book do GP nº N". A tela `/app/booking/gp/<book>` mostra os itens (foto, arte, especificação, quantidade), sem preço, e o formulário do aceite: Incoterm, moeda, **preço unitário de cada item** e a declaração "posso fabricar". O aceite só vale com todos os itens com preço; ele pode corrigir até o fim do prazo, ou recusar ("Não vou fazer").

### Fechamento do prazo e escolha

- De hora em hora (`/api/jobs/gp-books`, minuto 23) e a cada abertura das telas do book do GP, a passada `sweepGpBooks` fecha os books com o prazo vencido.
- Vence o aceite de **menor soma dos preços unitários**, convertida para USD pelo câmbio do portal do dia do aceite; no empate, o Supplier indicado pelo GP (seção 6) e, sem ele no empate, quem respondeu primeiro (`pickGpWinner`, `src/lib/gp-book.ts`).
- O vencedor vira o **Supplier do book** (`partnerId`), os preços, a moeda e o Incoterm dele entram nos itens, e são avisados o vencedor, os outros que aceitaram, o GP (sem o nome do Supplier) e quem abre o Book na Wellmix.
- Sem nenhum aceite: o book fica "Prazo fechado sem aceite", a Wellmix é avisada e usa **"Convidar de novo"** (prazo novo para quem não aceitou) ou indica o Supplier no campo do book.
- Dali em diante é um book comum: a Wellmix confere, fecha e leva à Seleção; a consulta vai direto ao Supplier escolhido (o book do GP não passa pela Estratégia de compra, porque o Supplier já foi escolhido).

### O que cada um vê

| Quem                   | Vê                                                                                                                                                                                                                                                                      |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **GP**                 | Os books dele; em `/app/booking/gp/<book>`: a situação, quantos foram convidados, responderam e aceitaram (sem nomes e **sem preços**), os itens, as amostras para validar, a inspeção dos pedidos e a conversa. Nunca o nome do Supplier, da fábrica ou do fabricante. |
| **Supplier convidado** | Os itens, o convite dele e a conversa com o "GP". Nunca o nome do GP nem o nome do arquivo que ele subiu. O escolhido passa a ver o book em Books, como qualquer book dele.                                                                                             |
| **Wellmix**            | Na página do book, o quadro **"Book do GP"**: o GP, a situação, o prazo, a arte de cada item, a tabela dos Suppliers convidados (situação, Incoterm, moeda, soma, soma em USD), as conversas (com os nomes) e o "Convidar de novo".                                     |

### Conversa GP ↔ Fornecedor

Na tela do book do GP, uma conversa por Supplier convidado (`booking_gp_offers.chat`). O GP vê "Fornecedor 1", "Fornecedor 2"… e, depois da escolha, só "Fornecedor (escolhido)"; o Supplier vê "GP". Nenhuma leitura de quem é de fora traz nome, e-mail ou login do outro lado; o aviso da mensagem também não. A Wellmix lê tudo no quadro do book.

### Amostragem e inspeção

- **Amostragem**: o GP valida (aprova, ou reprova com o motivo) a amostra das consultas dos itens do book dele, na tela do book do GP (`reviewSampling` aceita o GP do book; a Wellmix continua podendo validar). Pendência "Validar a amostra". Ele abre só os arquivos da amostragem, não os da negociação.
- **Inspeção**: o GP abre o Relatório de inspeção dos pedidos nascidos do book (`/app/orders/<id>/inspection-sheet`) e valida, devolve ou reprova as linhas, como a Wellmix (`inspectionSheetView().gp`); não preenche nem vê preço. Pendência "Validar o relatório de inspeção".
- O GP é achado pelo book: consulta → `bookingLotId` → `gpPartyId`; pedido → as consultas com `orderId` = o pedido pai → o book.

## 3. Leituras feitas (o dono confirma ou corrige)

1. **Menor preço** = menor soma dos preços unitários do book inteiro (não item a item, nem ponderado pela quantidade): o book inteiro vai para um Supplier só.
2. **Prazo** = o do convite de book das Configurações (1 dia). Não foi criado um prazo próprio.
3. O portal espera o prazo inteiro mesmo que todos já tenham respondido.
4. O GP **não vê os preços** dos Suppliers.
5. A Wellmix **continua podendo** validar a amostra e a inspeção dos books do GP; as pendências dela não mudaram.
6. O Supplier convidado precisa de login para responder; o quadro da Wellmix mostra "(sem login)" ao lado de quem não tem.

## 4. O que ficou de fora

- O GP não abre a Consulta nem o pedido (essas telas mostram o Supplier pelo nome): a amostra, a inspeção e a conversa ficam na tela do book dele.
- O menu do GP é o do Fornecedor (Books, Consultas, Pedido, Produção); as listas de Consultas e Pedidos vêm vazias para ele.
- A arte do GP não é copiada sozinha para a arte da variação na Seleção.

## 5. Onde está

| Parte              | Arquivo                                                                                                                |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| Regras puras       | `src/lib/gp-book.ts`                                                                                                   |
| Serviço            | `src/lib/services/gp-book.ts`                                                                                          |
| Lançamento e envio | `src/lib/services/booking-partner.ts` (`launchPartnerBooking`, `sendPartnerBooking`, `gpMasked`)                       |
| Ações              | `src/app/app/actions/gp-book.ts`                                                                                       |
| Telas              | `src/app/app/booking/_components/gp-book.tsx`, `src/app/app/booking/gp/[id]/page.tsx`                                  |
| Pendências         | `gpBookTasks` em `src/lib/services/tasks.ts`                                                                           |
| Job                | `src/app/api/jobs/gp-books/route.ts` (cron em `vercel.json`)                                                           |
| Arquivos           | `gpBookSeesFile`, chamado por `canAccessDocument`                                                                      |
| Esquema            | `booking_lots.gpPartyId`, `gpOfferDueAt`, `gpOfferClosedAt`; `booking_items.artDocumentId`; tabela `booking_gp_offers` |
| Textos             | `src/i18n/modules/gp-book.ts`                                                                                          |
| Teste              | `tests/unit/gp-book.test.ts`                                                                                           |

## 6. Indicação do GP: Supplier e fábrica opcionais

Pedido do dono, 19/12/2026 (vale por cima do "sem indicar Supplier" das seções 1 e 2): o GP **pode** indicar um Supplier ou uma fábrica, sem obrigação. O Supplier indicado tem a **preferência só no empate** do menor preço; fora do empate, vence o menor preço. E o GP consegue **cadastrar** o Supplier, que ganha o acesso próprio ao portal.

### Como ficou

- Na tela de preenchimento do book (antes de "Enviar para Wellmix Conferir"), o quadro **"Meu Supplier e minha fábrica (opcional)"**: nome, e-mail, pessoa de contato e país do Supplier; nome e país da fábrica. Tudo em branco = sem indicação. Só o GP dono e só antes do envio (`setGpIndication`, `booking_lots.gpIndication`).
- O GP **digita**; ele não consulta o cadastro de fornecedores da Wellmix e o portal não diz se o Supplier já existia.
- Nada nasce antes do envio. No **envio** (`resolveGpIndication`):
  - Supplier que já existe (pelo login com aquele e-mail, pelo e-mail do cadastro ou pelo nome): é só ligado ao book. O cadastro **não muda** com o que o GP digitou, e o login dele, se faltar, segue a chave "Criar o login do Supplier sozinho" das Configurações, pelo e-mail do próprio cadastro (nunca pelo e-mail digitado pelo GP).
  - Supplier novo: nasce o cadastro (Trading, ativo, país China se em branco) com o e-mail digitado, e o **login dele é criado na hora**, com o e-mail de definir a senha, mesmo com a chave das Configurações desligada (`ensureSupplierLogin` com `force`).
  - Fábrica: a que já existe pelo nome é ligada; a nova nasce Factory, **sem login** (a Factory só age com autorização da Wellmix, docs/SUPPLIER_PRIMACY.md).
  - Ficam em `booking_lots.gpSupplierId` e `gpFactoryId`. Quem abre o Book na Wellmix é avisado (quem foi indicado, se o cadastro é novo, se o login foi criado).
- O e-mail que já é login de quem não pode ser Supplier de book (a equipe, um cliente, o próprio GP) é recusado na gravação e no envio.
- **Convite**: o Supplier indicado é convidado junto com os da família, mesmo sem estar ligado a ela. Sem família no book, ninguém é convidado até a Wellmix escolher (ele também espera, para não concorrer sozinho).
- **Escolha** (`pickGpWinner` com o indicado): menor soma em USD; se o indicado **empata no menor preço** com outro(s), vence ele, mesmo tendo respondido depois; se o preço dele é maior, perde. O histórico do book diz quando a escolha foi pela preferência (`gpWonByPreference`).
- **Quem vê**: o GP vê, no book dele, só o que ele mesmo digitou e a regra; continua sem saber quem venceu. Na Wellmix, o quadro "Book do GP" mostra o Supplier e a fábrica indicados (com o link do cadastro) e a marca "Indicado pelo GP" na tabela dos convidados.

### Leituras feitas (o dono confirma ou corrige)

1. **Empate** = a mesma soma em USD (4 casas) do menor preço. Não há margem ("quase igual" não é empate).
2. A **fábrica** indicada é só registro: não concorre, não recebe login e não vira sozinha a Fábrica do book (a Wellmix a põe no campo do book se quiser). A preferência é só do Supplier.
3. O Supplier indicado **não entra sozinho na família** do book no cadastro dele; é convidado só naquele book.
4. A indicação **não muda depois do envio**.
5. O cadastro novo **não vai ao Sankhya** por esta tela (como o Supplier cadastrado pelo book da Wellmix).

### Onde está

`GP_INDICATION_MAX`, `pickGpWinner`, `gpWonByPreference` (`src/lib/gp-book.ts`); `setGpIndication`, `gpIndicationOf`, `assertGpIndicationSendable`, `resolveGpIndication` (`src/lib/services/gp-book.ts`); `setGpIndicationAction`; `GpIndicationCard` (`_components/gp-book.tsx`); o envio em `sendPartnerBooking`.
