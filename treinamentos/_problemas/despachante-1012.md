# Problemas do portal achados no treinamento do Despachante (10/12/2026, `wellmix` 8d01d0ef)

Achados ao montar o treinamento da Mesa do NCM (`/app/ncm-items`, login despachante@comex.com), no modo memória, com o caminho de dados `_demo/e2e/caminho-ncm.spec.ts` (pontos `ncm-base`, `ncm-s1` a `ncm-s3`). O coordenador junta no `problemas-encontrados.md`.

## D1. Três nomes para a mesma tela

O aviso do sino diz "Abra NCM dos books", o menu diz "NCM dos books" e o título da página é "NCM dos itens de book". Sugestão: um nome só (o do menu).

## D2. Nome dos grupos de parecidos em inglês e fora de ordem

Os grupos vêm das palavras do nome do item, em ordem alfabética: "cup glass", "bowl glass", "glass jar". Para o despachante, "Classificar NCM: cup glass" soa estranho. Sugestão: as palavras na ordem do nome ("glass cup").

## D3. Texto do marcador do cabeçalho com a marca crua

A caixa de marcar do cabeçalho da tabela tem o `aria-label` "Marcar os filtrados ({n})", sem trocar o `{n}` (o botão ao lado mostra o número certo). Aparece para leitor de tela.

## D4. "Marque ao menos um item." continua depois de marcar

Depois do erro "Marque ao menos um item.", marcar os itens não limpa o aviso; ele só some no próximo "Aplicar aos marcados".

## D5. Coluna das sugestões cortada em 1920 px

Com as colunas de filtros e fotos, a tabela passa da largura da tela e a coluna das sugestões de NCM fica cortada à direita; é preciso rolar de lado para ver a semelhança.

## D6. "Com NCM" mostra o papel, não a pessoa

Na situação "Com NCM", a célula de quem aplicou mostra "Despachante · data", não o nome do login (Diego Despachante). Para conferir quem aplicou, o nome ajudaria.

## D7. Completar só a LI exige digitar o NCM de novo

Depois de cada "Aplicar aos marcados", o "NCM a aplicar" fica em branco, e o portal só aplica com um NCM ("needNcm"). Para completar só a LI de itens que já têm NCM, o despachante precisa digitar de novo o mesmo NCM. Sugestão: aceitar só a LI quando todos os marcados já têm NCM (ou preencher o NCM quando os marcados têm o mesmo). O treinamento ensina o caminho de hoje (Módulo 4, "Completar a LI").

## D8. A linha mostra a LI com o rótulo longo

Na coluna NCM, a LI aparece como "LI (licença de importação): Sim, antes do embarque", quebrada em quatro linhas numa coluna estreita, o que deixa a linha alta.
