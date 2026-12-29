# Problemas do portal achados no treinamento do Fornecedor (10/12/2026, `wellmix` 8d01d0ef)

Achados ao refazer a trilha do fornecedor para o portal de hoje (frente "Fornecedor"). O coordenador junta no `problemas-encontrados.md`.

## F1. A amostragem pedida durante a consulta não chega ao fornecedor

Desde #955 (a aprovação do item fecha a amostragem), a amostragem corre só com o item aberto ou respondido, antes da decisão. Mas, quando a Wellmix marca "Necessita amostragem", o fornecedor não fica sabendo:

- **Pendências:** `samplingTasks` (`src/lib/services/tasks.ts`) só olha as solicitações `approved`, e `samplingOf` devolve só a amostra já aprovada. A etapa "3 Carregar a amostragem" das Pendências do fornecedor fica sempre vazia (conferido no ponto `f2-m5-base`: pote e copo respondidos, com a amostragem pedida e sem nenhum arquivo).
- **Aviso:** `notifySamplingOpened` (`src/lib/services/supplier-request-sampling.ts`) não é chamado em lugar nenhum: marcar "Necessita amostragem" não avisa o fornecedor. Só a reprovação da amostra avisa (sino).
- **Tabela da consulta:** a coluna "Amostragem" dos produtos mostra "—" com a amostra pendente.
- **Texto de ajuda da etapa:** `supplierTasks.help.sampling` ainda diz "Depois que a Wellmix aprova o produto, envie fotos e vídeos…", o contrário da regra nova.

O vídeo (Módulo 7) ensina o caminho que existe hoje: "Consultas" → solicitação → "Abrir produto" → quadro "Amostragem", e avisa que o pedido não aparece nas Pendências. Sugestão: uma pendência "Enviar a amostragem" para o fornecedor enquanto a amostra está pendente ou reprovada no item aberto ou respondido, e o aviso ao marcar "Necessita amostragem".

## F2. Aviso da amostra reprovada com ponto duplo

`sampling.notify.rejected.body` ("…amostra de {product}: {reason}. Envie novas fotos…") repete o ponto quando o motivo já termina em ponto: "A borda veio lascada em duas peças. Mande fotos de outra peça.. Envie novas fotos e vídeos pelo portal." Sugestão: tirar o ponto final do motivo antes de montar o texto.

## F3. Lista "Consultas" do fornecedor: a primeira coluna se chama "Nº do pedido"

Na lista do fornecedor (`/app/supplier-requests`), a primeira coluna das colunas padrão (#954) se chama "Nº do pedido", mas mostra o número do convite ou da solicitação (ainda não há pedido). Confunde o fornecedor. Sugestão: "Nº" ou "Nº da consulta" nessa lista.

## F4. Duas pendências iguais, "Pedido #N: Assinar o pedido", no passo Contrato

No passo "Contrato" o fornecedor tem duas tarefas: aceitar o pedido de amostras (leva a `/app/orders/<id>`, "Ações deste passo") e assinar o documento do pedido (leva a `/app/orders/<id>/purchase-order`). Nas Pendências as duas aparecem com o mesmo título, "Pedido #1: Assinar o pedido", e o mesmo detalhe ("Assine o documento do pedido no portal ou envie o PDF assinado."), sem dizer que uma é o aceite do pedido de amostras (pontos `f2-m6-contrato` e `f2-prog-filhos`). Sugestão: título e detalhe próprios para o aceite ("Aceitar o pedido de amostras").

## F5. Compra programada: o pedido nasce com outra quantidade por programação

No caminho de dados da compra programada (tigela, `caminho-pedido.spec.ts`), a solicitação tem 2 programações de 1.800 peças e o pedido pai mostra 28.476 peças em cada uma (pedido #2 com FOB USD 26.197,92). Pode ser o ajuste dos containers a 98% na criação do pedido (#958/ocupação), mas para o fornecedor a diferença aparece sem explicação no cartão "Programação de compra". Vale conferir se o fornecedor deve ver de onde veio a nova quantidade (o vídeo não cita os números do pedido pai).

## F6. Tela do passo Produção: o erro do formulário não aparece

Em `/app/flow/production/production/<pedido>` (menu Produção → Produção → "Todos no passo" → "Ver o pedido"), o formulário "Atualizar os dados da produção ou o ETD" salvo com o ETD mudado e sem o motivo volta com `?error=etd_reason_required#production`, mas a tela não mostra mensagem nenhuma: o ETD volta sozinho para a data anterior e o fornecedor não sabe por quê. No cartão "Produção" da página do pedido (`/app/orders/<id>`, aba Operação) o mesmo erro aparece ("Informe o motivo da mudança do ETD."). O vídeo (Módulo 10, capítulo 2) mostra o que acontece hoje: a data volta e "Mudanças do ETD" não aumenta. Sugestão: mostrar o `?error=` na tela do passo, como na página do pedido (vale para os outros formulários dessa tela).

## F7. Lista dos passos (fornecedor em chinês): a coluna "Próxima ação" em português

Nas listas das telas do fluxo (coluna 下一步操作, por exemplo no passo Contrato), `caseDetail` em `src/components/flow-cases.tsx` mostra o rótulo cru do item com `i.label` em vez de `requirementLabel(t, i)`. O fornecedor em chinês lê "Pedido de amostras aceito pelo fornecedor", embora a tradução `req.sample_order_supplier` exista. Aparece no Módulo 8 da versão em chinês.

## F8. Conta corrente: textos gravados em português no histórico

No histórico da conta corrente (往来账), o portal mostra ao fornecedor textos gravados em português no servidor: a forma de pagamento (`methodLabel` em `src/lib/services/supplier-payment.ts`, como "Transferência (dados copiados para o banco)"), a observação "Parcela n/m" e as confirmações "Confirmado" e "Recebimento confirmado pelo fornecedor" (`src/lib/services/acknowledgements.ts`). Aparece nos Módulos 9 e 15 da versão em chinês. Sugestão: gravar a chave e traduzir na tela.

## F9. Relatório de inspeção: a foto do produto vem quebrada para o fornecedor

No relatório de inspeção do fornecedor (Módulo 11), a foto do produto aparece como imagem quebrada (só o texto alternativo "Glass"). A foto principal do produto é um documento com `visibility: "internal"`, que o fornecedor não pode abrir, mas a tabela oferece a foto a ele. Sugestão: mostrar ao fornecedor a foto do item do book (a dele) ou liberar a foto de capa do produto para o fornecedor do pedido.
