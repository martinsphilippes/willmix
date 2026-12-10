# Problemas do portal achados no treinamento da Equipe: Book à Consulta (10/12/2026, `wellmix` 8d01d0ef)

Achados ao montar o treinamento "Equipe Wellmix" (GP e Comprador na fase 1 do go-live: books, Seleção, Consulta e o pedido da consulta), no modo memória, com o caminho de dados `_demo/e2e/caminho-equipe.spec.ts` (pontos `eq-base` a `eq-m10-base`) e o login `operador@wellmix.com`. O coordenador junta no `problemas-encontrados.md`.

## E1. Pendências: a coluna TIPO mostra a chave crua

Em "Minhas pendências", as linhas "Decidir a resposta do fornecedor" mostram no TIPO `tasks.group.supplier_request` (chave do dicionário sem tradução). Aparece no Módulo 1; o vídeo não fala da coluna.

## E2. Página do pedido da consulta: "Invalid Date" na Composição e o aviso dos 98% não abre

Em `/app/supplier-requests/<id>/order`, a Composição de containers mostra "Programação 1 · Invalid Date" e "Programação 2 · Invalid Date" no cabeçalho (na Consulta e na Seleção as datas saem certas). Junto, o aviso do "Criar pedido" na tela (modal com onde ainda cabem itens e "Criar assim mesmo" de 98% a 100%) não abre: com 28% o clique vai ao servidor, que recusa com `?error=container_occupancy` e o aviso no alto da página; com 98% o pedido é criado direto, sem o modal. Provavelmente a mesma causa (as datas das entregas chegam ao componente num formato que ele não lê). O Módulo 10 mostra o aviso do servidor e o "Invalid Date" aparece no vídeo, sem ser citado.

## E3. Depois de criar o pedido, "Fornecedor e condições" perde o Incoterm e a moeda; "Fora deste pedido" lista os itens do pedido

Na mesma página, logo depois de "Pedido de compra #1 criado", o quadro "Fornecedor e condições" mostra Incoterm "—" e Moeda "—" (antes, FOB e USD). E o quadro "Fora deste pedido" lista os três itens que entraram no pedido, com a quantidade antiga da consulta (pote 2.400, quando o pedido tem 18.960) e a situação "já está num pedido de compra". Confunde: parece que ficaram de fora.

## E4. Lista de Consultas, aba Encerradas: containers e valor da consulta, não do pedido

Depois do pedido criado com as quantidades ajustadas (pote de 2.400 para 18.960 peças, 98% por container), a linha da consulta em "Encerradas" segue com "2 × 40HC · 28%", 38,3 CBM e "FOB USD 18.024,00". Pode ser a regra (números da consulta), mas na hora de conferir parece errado.

## E5. Texto de ajuda da importação cita um botão que não existe

`sheetImport.uploaded` diz "clique em Importar e cadastrar", mas o botão da tela de importação do book é "Importar book".

## E6. Overview do Backlog: FORNECEDOR do book é a fábrica, não o Supplier

Em "Books e solicitações em Backlog", o Book nº 2 aparece com "Foshan Glass Factory" na coluna FORNECEDOR, mas o Supplier do book é a Shenzhen Supplier A (docs/SUPPLIER_PRIMACY.md: quem age é o Supplier).

## E7. Seleção, aba "Com Solicitação Aberta": coluna CONSULTA diz "Solicitação nº 1 aberta"

O filtro e o resumo dizem "Consulta nº 1", e a coluna CONSULTA de cada linha diz "Solicitação nº 1 aberta". O nome antigo ("Solicitação") ainda aparece em vários lugares da Consulta ("Produtos desta solicitação", "Solicitação recusada.", "Solicitação aberta: 4.800 peças" no Histórico).

## E8. Conversa do produto na Consulta: o quadro "Conversa" da lateral fica fora da tela

Na tela do produto (`?view=item`), o `summary[data-request-chat-toggle]` "Conversa (1)" está aberto (`aria-expanded=true`) mas fora da área visível da coluna da direita; o caminho que funciona é o balão do Quadro comparativo, que abre a conversa num modal. O vídeo usa o balão.

## E9. Menu do usuário continua aberto depois de "Trocar senha"

Ao clicar em "Trocar senha" no menu do usuário, a página `/app/password` abre com o menu ainda aberto por cima. Pequeno.

## E10. Treinamento do Portal (capelo) só com o título para quem não é administrador

`/app/training` mostra só o título para o login da equipe (os vídeos estão em prévia só para os administradores). Esperado pelo docs/TRAINING.md; registrado porque o Módulo 1 mostra o capelo.

## Não são problemas (conferido)

- Mensagens (`/app/messages`) não lista a conversa da consulta: a conversa é por produto, dentro da Consulta (docs/CHAT_IDENTITY.md).
- Na carga de vários books, o Supplier de todos os books só oferece "Em branco" neste ambiente: o Supplier vem de cada planilha.
- "Sem previsão" e "Sankhya sem credencial neste ambiente": o Sankhya não está configurado no modo memória; os vídeos dizem isso.

## E11. Composição de containers na Seleção fica com a data antiga da 1ª programação

- Tela: Seleção de itens → aba Seleção, depois de "Gerar programação" e trocar a "Data da 1ª programação" (24/01/2027 → 08/02/2027).
- O que acontece: os cartões das programações mostram "Pedido em: 08/02/2027", mas o quadro "Composição de containers" ao lado continua com "Programação 1 · 24/01/2027" até salvar.
- Impacto: pequeno (o vídeo M7 mostra as duas datas ao mesmo tempo por alguns segundos).
