# Supplier dono do processo e autorização da Factory

## A regra que vale hoje

- Supplier dono do processo e autorização da Factory (dono, 04/12/2026): quem age do lado do fornecedor é o Supplier do book (`partnerId`); o book só fecha e a consulta só sai com ele e com o login dele (`requireBookSupplier`; sem login, trava e pendência `supplier_login` do administrador; a chave `autoSupplierLogin` das Configurações cria o login sozinho pelo e-mail do cadastro); a consulta nunca vai para a fábrica por falta dele (`bookingRecipientId` = só o `partnerId`); a Factory só age (recebe consulta, responde, negocia, amostra, convite de cotação) com autorização da Wellmix no book, no item ou no produto (`factory_authorizations`, `src/lib/supplier-primacy.ts`, quadro "Autorização da Factory" no book, na consulta e no produto).

<!-- fim da regra -->

Decisões do dono, 04/12/2026. O pedido veio da página de um book em que o aviso "fornecedor sem acesso" apontava para a Factory recém-cadastrada, e não para o Supplier.

## 1. O que o dono pediu

1. Mesmo que a Factory tenha acesso ao portal, ela só faz alguma coisa, em qualquer etapa, se a Wellmix autorizar isso explicitamente para aquele book ou produto.
2. Quem interage em todo o processo, do lado do fornecedor, é o **Supplier**. Ele é o dono do processo e tem a primazia nas interações e respostas.
3. Todo Supplier de um book adicionado, ou de um produto consultado ou cotado, tem de ter acesso ao portal.

## 2. Respostas do dono (04/12/2026)

| Pergunta                                   | Resposta                                                                                                                                                                                                                                |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Supplier sem login: o que o portal faz?    | **Só trava.** O book não fecha e a consulta não sai, e o administrador recebe uma pendência. Uma chave nas Configurações, "Criar o login do Supplier sozinho" (`autoSupplierLogin`, padrão Não), faz o portal criar o login nessa hora. |
| Como a Wellmix autoriza a Factory?         | Por uma **chave no book e no produto**. Podem autorizar o administrador, o analista que travou o book e quem supervisiona os books.                                                                                                     |
| Convite automático de cotação para Factory | **A Factory sai de tudo.** Só recebe convite se já tiver sido autorizada, no book, no item ou no produto. Marcar a Factory na Estratégia não conta como autorização.                                                                    |
| Book com Factory e sem Supplier            | **Não fecha.** O Supplier passa a ser obrigatório, como a Família. A consulta nunca vai para a Factory por falta de Supplier.                                                                                                           |

## 3. Como ficou no portal

### Supplier do book

- O Supplier é o Fornecedor do book (`booking_lots.partnerId`). A fábrica (`booking_lots.supplierId`) continua sendo a fábrica que produz (contrato, Fabricante), mas nunca recebe a consulta por falta do Supplier: `bookingRecipientId` devolve só o `partnerId`.
- Para **fechar o book** (`closeBookingLot`) e para **abrir a consulta** (`openSupplierRequest`) é preciso ter Supplier com login ativo (`requireBookSupplier`). Os erros são:
  - `book_supplier_required`: o book não tem Supplier;
  - `book_factory_unauthorized`: o responsável é uma Factory sem autorização;
  - `book_supplier_no_login`: o Supplier não tem login;
  - `book_supplier_no_email`: a chave está ligada, mas o cadastro não tem e-mail.
- A página do book mostra o aviso "sem acesso" para o Supplier (antes, mostrava para a Factory). Também avisa quando o book não tem Supplier ou quando o responsável é uma Factory sem autorização.
- Pendência do administrador, **"Criar o login do Supplier {nome}"** (`supplier_login`): aparece uma por Supplier ativo dos books em andamento (fora os cancelados e os que o parceiro ainda preenche), com os números dos books. O link leva ao acesso no cadastro dele.

### Login criado sozinho (chave `autoSupplierLogin`)

Com a chave ligada, o portal cria o login quando:

- o Supplier é ligado ao book (`setBookingLotPartner`, também pelo "Cadastrar o Supplier");
- o book fecha ou a consulta é aberta;
- sai a cotação de compra (envio da Estratégia, encomenda que vira cotação sozinha e "Tentar de novo"), para os destinatários que não são Factory.

Como é o login criado:

- usa o e-mail do cadastro;
- tem o papel do tipo do cadastro;
- recebe uma senha aleatória que ninguém vê, e a troca da senha é exigida no 1º acesso;
- o Supabase envia o e-mail para definir a senha;
- os administradores recebem um aviso.

Sem e-mail no cadastro, o login não é criado e o processo trava como antes.

### Autorização da Factory

- Tabela `factory_authorizations` (`partyId`, `scope` = `book` | `book_item` | `product`, `refId`, quem autorizou, `revokedAt`). Ao tirar a autorização, a linha continua gravada para o histórico. Regras puras em `src/lib/supplier-primacy.ts`; serviço em `src/lib/services/supplier-primacy.ts`; ação em `src/app/app/actions/factory-authorization.ts`.
- O que cada autorização cobre:
  - a do book cobre todos os itens do book;
  - a do item cobre só aquele item;
  - a do produto cobre só aquele produto do catálogo;
  - numa cotação com vários itens, a Factory precisa estar autorizada em todos.
- Onde se autoriza:
  - na página do book, no quadro "Autorização da Factory", para a fábrica do book e para o responsável, quando ele é do tipo Factory;
  - na consulta (`/app/supplier-requests/<id>`), para o item;
  - no produto (aba Compra e fornecedores), no quadro "Factories autorizadas para este produto".
- O que a Factory sem autorização não faz:
  - recebe consulta;
  - responde (`answerSupplierRequest`);
  - negocia ou conversa na consulta;
  - envia a amostragem;
  - recebe convite de cotação de compra. `inviteRecipient` recusa com `factory_not_authorized`, e na Estratégia ela aparece com a pendência "Factory sem autorização".

  Com login, ela vê a consulta com o aviso de que só consulta.

## 4. O que ficou de fora

- A Factory que lança o próprio book (Meus books) continua lançando: isso não age sobre um book nem sobre um produto da Wellmix. Para o book dela fechar, porém, é preciso a autorização do book ou um Supplier.
- Na consulta, a Factory sem autorização vê os formulários de responder, mas o servidor recusa o envio com o aviso. Esconder esses formulários fica para uma próxima rodada.
- Books já fechados e consultas já abertas para uma Factory continuam como estão, mas a Factory só responde depois de autorizada.
