# Fotos e vídeos do produto

## A regra que vale hoje

Dono, 23/12/2026: "termos todas as fotos dos produtos realmente de forma padronizada no Portal" e "não deixarmos imagens e vídeos se perderem no processo sem pertencer ao produto".

- A aba **Fotos e medições** do produto (`/app/products/<id>`) mostra **todas** as fotos e vídeos do produto, por tipo, cada um com a etapa de onde veio, a data e o pedido.
- **Nada é copiado**: a coleção é montada na hora (`productMedia`, `src/lib/services/product-media.ts`), lendo o arquivo onde o passo o guardou. O que já tinha sido enviado aparece, e o que for enviado amanhã também.
- O tipo de cada arquivo sai do mapa `src/lib/product-media.ts`. **Ponto novo de envio entra no mapa** ou na lista dos que não são do produto: o teste `tests/unit/product-media-rule.test.ts` reprova o que ficar de fora.
- Todo vídeo fica em **Vídeos**, venha de onde vier.
- A foto trocada ou recusada continua, no fim do tipo, como **Versão anterior**. A foto de uma caixa com vários produtos aparece em cada um, com **Com outros produtos**.
- A mesma imagem que passa de uma etapa a outra (a do Book vira foto do cadastro) aparece uma vez, com a etapa de onde veio. "Mesma" é o mesmo arquivo; duas fotos só parecidas ficam as duas, e a mesma foto enviada em dois tipos fica nos dois.
- **Quem vê**: a Wellmix vê tudo. Quem é de fora e abre a ficha vê só as fotos do cadastro, como antes. A vitrine e o cliente não mudam. Exceção: a agência com um trabalho iniciado vê, na tela do trabalho, as fotos e os vídeos de todas as etapas, menos Conversas e ocorrências e Outras (dono, 23/12/2026; docs/AGENCY_POOL.md).
- **Foto não segura o pedido** (dono, 23/12/2026): a Ficha mestre fecha com os dados (docs/PURCHASE_ORDER.md); a foto que falta aparece em âmbar, como aviso, nesta aba.
- **As fotos da Ficha mestre** (dono, 23/12/2026, "Troca as 5"): balança, alta resolução, embalagem e etiqueta (`MASTER_PHOTOS`), contadas do que os passos juntaram. Saíram régua, lado, outro ângulo e original, que nenhuma etapa preenchia. Produto que não passou pelo processo recebe balança, alta resolução e embalagem à mão, no mesmo quadro.
- **Fora da Ficha mestre** (dono, 23/12/2026): fotos reais, medidas, caixas e fechamento da bateria (`OUTSIDE_MASTER`). Ficam num quadro recolhido, para nada se perder.

## O mapa

| Tipo                    | O que entra                                                                                                                                                                                       |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Foto comercial          | Sankhya; foto da agência no passo Artwork; pedido de nova foto                                                                                                                                    |
| Alta resolução          | Foto em alta do passo Embalagem                                                                                                                                                                   |
| Fotos reais             | Agência na China                                                                                                                                                                                  |
| Na balança              | Sankhya; 1ª foto do Book; amostra; inspeção (foto 1); Pre-order de compra                                                                                                                         |
| Na balança com água     | Amostra                                                                                                                                                                                           |
| Produto                 | Outras fotos do Book; origem China do Sankhya; produto pedido por foto; amostragem da Pre-order e da Pre-order de compra; amostra fora da caixa (antiga); inspeção antiga                         |
| Cores e variações       | Inspeção (foto 3); foto da variação no cadastro                                                                                                                                                   |
| Medidas                 | Fotos de medida, das medições e do quadro da Ficha mestre                                                                                                                                         |
| Embalagem               | Amostra; inspeção (foto 2, os 6 lados)                                                                                                                                                            |
| Etiqueta (EAN)          | Inspeção (foto 4)                                                                                                                                                                                 |
| Caixas                  | Inspeção (fotos 5 e 6, DUN); caixas da amostra (Montagem de caixas e as numeradas antigas); chegada no show room                                                                                  |
| Fechamento da bateria   | Inspeção (foto 8)                                                                                                                                                                                 |
| Artes e die cut         | Arte do Sankhya; imagem da variação na Seleção de itens (também a trocada na Pre-order); arte do book do GP; die cut da Embalagem; arte, arte corrigida e arte final do Artwork; kit de marketing |
| Vídeos                  | Book; amostragem; amostra; Montagem de caixas; inspeção; agência na China                                                                                                                         |
| Conversas e ocorrências | Fotos das conversas do produto e da Pre-order; erro na arte; lote de divergência                                                                                                                  |
| Outras                  | Imagem de item de checklist que não está no mapa                                                                                                                                                  |

## O que não é do produto

Cartão de visita, certificado e memorial, contrato assinado, documentos de embarque, comprovantes e notas, lacre e container do recebimento, evidência de multa, foto de visita ao cliente, planilhas, imagem gerada por IA (não é o produto) e o anexo da conversa geral (é do pedido ou da empresa, não de um produto).

A imagem do Book ou da Seleção cujo item não virou produto continua no Book e na Pre-order; entra no produto quando ele é cadastrado.

A foto do pedido inteiro (itens antigos sem produto) entra só quando o pedido tem um produto só.

## Histórico

Levantamento de 23/12/2026 em produção: 55.979 imagens e vídeos. As 11.707 imagens de produto fora da ficha eram cópias antigas da carga diária do Sankhya, trocadas pela atual (todos os produtos delas têm foto). As cerca de 540 soltas são de planilhas de Book, quase todas de novembro a 18/12, sem item que as use. Nada foi apagado nem alterado.
