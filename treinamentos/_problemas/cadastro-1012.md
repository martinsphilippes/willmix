# Problemas do portal achados no treinamento do Cadastro (10/12/2026, `wellmix` 8d01d0ef)

Achados ao montar o treinamento "Cadastrar produto" (Cadastro e Comprador; o GP só consulta e conversa), no modo memória, com o caminho de dados `_demo/e2e/caminho-cad.spec.ts` (pontos `cad-base`, `cad-gp`, `cad-s1` a `cad-s3`). O coordenador junta no `problemas-encontrados.md`.

## C1. O obrigatório da tela não é o obrigatório do servidor

A tela marca com asterisco e vermelho a Marca, o Peso bruto, as medidas da master e da inner (condicionais) e o NCM, mas "Cadastrar produto" com a execução no Sankhya desligada só recusa o Grupo (`?error=registration_required&fields=f.group`). No ponto `cad-base` (pote sem Marca e sem as medidas da master e da inner), o erro cita só o Grupo. A conferência dos obrigatórios do Sankhya só roda com o envio ligado. Para quem aprende, parece que o asterisco não vale. Sugestão: conferir os obrigatórios da tela também no cadastro só no portal (ou mostrar que eles só valem para o envio ao Sankhya).

## C2. O aviso do erro aparece fora da tela

Depois do erro, a página abre na âncora `#cadastro` e o aviso "Confira o valor de: Grupo. Toque em um item para ir até ele." fica acima, fora da área visível; a pessoa vê só o formulário. No vídeo, a cena espera e rola até o aviso. Sugestão: o aviso dentro do `form#cadastro` ou a âncora no aviso.

## C3. "Prontos para cadastrar" conta produtos com obrigatório faltando

Na lista, com os 3 produtos da consulta com Marca, Grupo e medidas faltando, os cartões mostram "Prontos para cadastrar 3" e, ao lado, "Completude média 28% · 3 com obrigatório faltando". Depois do cadastro do pote, "A cadastrar" continua 3 e "Prontos para cadastrar" vai a 2. Sugestão: "Prontos" só com o obrigatório completo, e "A cadastrar" sem o que já foi cadastrado no portal (ou explicar a contagem).

## C4. Cartão "Esperando a amostra" sempre zero

O cartão continua na lista, mas a regra da amostra mudou (só com a marca "Necessita amostragem" e a aprovação fecha a amostragem); no caminho do treino fica sempre 0. Vale conferir se ainda tem uso.

## C5. "Com quem está" e "Responsável" mostram o GP antes do primeiro rascunho

Antes do primeiro rascunho, a lista diz "Com quem está: Otávio Operador" (o GP), que não cadastra (docs/PRODUCT_REGISTRATION.md, "Quem faz o quê"). Depois do rascunho, passa a quem gravou. O vídeo explica assim, mas o natural seria mostrar o time de cadastro ("Cadastro") enquanto ninguém pegou.

## C6. Control Tower diz "Nada pendente para você" com 3 pendências

O login do Cadastro entra no Control Tower, que diz "Nada pendente para você.", enquanto o menu mostra Pendências 3 e Cadastrar produto 3. O vídeo entra pelas Pendências.

## C7. O quadro "Trazer do produto semelhante" oferece campos que não estão no formulário

Com a jarra do catálogo, o quadro lista "Unidade de venda/fatura" e "Unid. compra" (UN - UNIDADE), que saíram da tela (sempre UN, seção de 30/11/2026). Desmarcados no vídeo; não deveriam aparecer.

## C8. Rótulo da função na barra do usuário

A barra do menu mostra "Renata Cadastro · Operador Wellmix" para o login do Cadastro (e "Operador Wellmix" para o GP). O papel aparece pelo perfil técnico, não pela função.

## C9. Coluna "O que falta" estica as linhas da tabela dos produtos

Na tabela dos produtos da consulta, a coluna "O que falta" (94 px) lista todos os obrigatórios faltando, um embaixo do outro, e cada linha fica com uns 225 px de altura; a tabela passa de 1920 px e rola de lado. Sugestão: mostrar os dois ou três primeiros e "+N".

## C10. Listas do Sankhya no treino (o que o vídeo não mostra)

Sem o Sankhya, o treino semeia as listas (`sankhya.productLookups` com `demo: true`) de Marca, Marca Wellmix, Cód. linha, Sazonalidade, Composição, Cores, Pantone, Layout, Tipo de embalagem, País e Porto. Ficaram fora do vídeo, por não funcionarem no modo memória: a árvore do Grupo do Sankhya (o vídeo usa a linha do portal, com o aviso da própria tela), o "Criar novo…" do Grupo, da Linha e do Layout, os parceiros Supplier e Factory (a busca só acha parceiro com código do Sankhya; o fornecedor do treino não tem) e a Situação da embalagem, o Tipo de alimentação e o Gerente de produto como listas (sem o dicionário, viram texto). O resultado do envio ao Sankhya (CODPROD e código Wellmix) também não é mostrado: o vídeo mostra o "Não foi ao Sankhya" da tela e diz o que acontece em produção.

## C11. Campo com valor continua vermelho até sair dele

As medidas da inner e o Lead time ficam com a borda vermelha logo depois de digitados, até o foco sair do campo (`RequiredWatcher`). Pequeno, mas aparece no vídeo.
