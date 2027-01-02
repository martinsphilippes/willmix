# Visão por perfil (administrador)

## A regra que vale hoje

- Visão por perfil do administrador (dono, 03/12/2026): a chave "Visão" na barra vermelha, à esquerda do idioma, mostra o portal como uma função da equipe ou um perfil de fora (mesmo menu, telas e interações), com os dados de todos do perfil, também das empresas sem login; o login "lente" (`buildViewUser`, cookie `wm_view`, `VIEW_ID`) e os helpers `ownsParty`/`partyFilter`/`ownsUser`/`userFilter`/`ownsRequester`/`requesterScope` (`src/lib/auth/profile-view.ts`, filtro `NOT_NULL` no store); só consulta (nenhuma gravação numa ação com a visão, `CachedStore`), menos nos itens **[TESTE]**: com a carga de teste ligada (dono, 23/12/2026; docs/CARGA_TESTE.md), a visão usa o login de teste do perfil, a ação nesses itens grava como ele e abrem também as telas que a fase do go-live não liberou. Código novo que compara o parceiro ou o login dono usa esses helpers, nunca `=== user.partyId`.
- **Modo Sugestão** (dono, 25/12/2026; docs/SUGESTOES.md): continua valendo na Visão, e a sugestão é gravada no nome do administrador. É a única gravação da Visão fora dos itens [TESTE].

<!-- fim da regra -->

Pedido do dono, 03/12/2026: o administrador escolhe um perfil, da equipe ou de fora, e vê o portal exatamente como esse perfil. É o mesmo menu, com as mesmas telas e interações. Os dados que aparecem são os de todos daquele perfil juntos, também os das empresas que ainda não têm login.

## Onde fica

- A chave "Visão" fica na barra vermelha, à esquerda do seletor de idiomas. No celular, fica no painel do menu. Só aparece para o administrador.
- As opções aparecem em dois grupos:
  - **Equipe Wellmix:** as funções ativas de Funções e acessos (Comprador, Gerente de produto, Cadastro, as criadas pelo administrador…).
  - **Parceiros e clientes:** os perfis da Gestão de telas (Cliente, Fornecedor, Trading, Factory, GP, Agência, Despachante, os tipos criados no painel…).
- Com um perfil escolhido:
  - a chave fica amarela;
  - uma faixa no alto da tela avisa qual perfil está sendo visto, com o botão "Sair desta visão";
  - embaixo do nome aparece o nome do perfil.
- A troca leva ao Início, porque a tela que estava aberta pode não existir no perfil.

## Como funciona

- A escolha fica no cookie `wm_view`. Ele só vale para o login de administrador e é apagado na entrada e na saída do portal.
- Com o cookie, `getCurrentUser` devolve um login "lente" do perfil (`src/lib/services/profile-view.ts`, `buildViewUser`). Esse login tem:
  - **Papel e telas:** o papel do perfil e as telas resolvidas como as de quem tem o perfil. Na equipe, `accessFromFunctions` com a função. Fora, `resolveProfile` da Gestão de telas. A fase do go-live também vale.
  - **Id:** `VIEW_ID` (`~profile-view`). Nos perfis de fora, o parceiro também é `VIEW_ID`.
  - **A lente** (`src/lib/auth/profile-view.ts`):
    - Parceiros do perfil:
      - Cliente, Agência, Despachante e os demais papéis: qualquer parceiro.
      - Fornecedor, Trading, Factory, GP e os tipos criados no painel: os cadastros daquele tipo, com ou sem login.
    - Logins do perfil:
      - Equipe: quem tem a função.
      - De fora: os logins do papel e daqueles parceiros.
- As regras de "é meu?" passam pelos helpers da lente. Fora da lente, cada um é a mesma comparação de sempre.

| Helper                             | O que confere                                                              | Na lente                                                                                        |
| ---------------------------------- | -------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `ownsParty`                        | `x === user.partyId`                                                       | Qualquer parceiro do perfil                                                                     |
| `partyFilter`                      | Filtro do banco pelo parceiro do login                                     | A lista dos parceiros do perfil, ou `NOT_NULL` (qualquer preenchido, `not.is.null` no Supabase) |
| `ownsUser` e `userFilter`          | O login é o dono (do pedido, da pendência, da conversa, da trava do book…) | Qualquer login do perfil                                                                        |
| `ownsRequester` e `requesterScope` | A separação por login do cliente                                           | Não vale: a visão junta o que foi pedido por qualquer login, sem login ou pela Wellmix          |

## Só consulta

A visão não grava nada em nome de ninguém.

- O proxy marca o método da requisição (`x-wm-method`).
- Com o cookie da visão, nenhuma gravação passa numa ação (POST). Isso vale para criar, alterar, apagar e subir arquivo. Fica no `CachedStore`, erro `profile_view_readonly`. A tela diz que nada foi gravado e manda sair da visão (`common.profileViewReadonly`).
- A página (GET) não é barrada. O que ela grava sozinha segue como sempre.
- O idioma escolhido na visão fica só no cookie.

## O que ainda não segue a lente

- **Rascunhos e carrinho:** ficam por login (`form_drafts`, `request_drafts`, `cart`). Na visão aparecem vazios.
- **Marcas de leitura das mensagens:** não seguem a lente. Na visão, toda conversa com mensagem aparece como não lida.
- **Conferências feitas na hora:** algumas comparam o parceiro do login numa consulta própria (por exemplo, `documents.ts`, `booking-partner.ts`, `catalog-explore.ts`). Com a lente, voltam vazias ou mostram menos. Novas telas devem usar os helpers da lente.
