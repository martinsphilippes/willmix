# Relatório de inspeção por produto (planilha FOR-CI-0001_02)

Pedido do dono em 29/11/2026: na etapa de Inspeção, o fornecedor (supplier)
envia **cada foto da planilha** "Inspection Report" (FOR-CI-0001_02),
**informa o que o portal ainda não tem** de cada produto do pedido, e a
Wellmix e o fornecedor veem **a tabela da planilha no nível dos produtos do
pedido**, para a Wellmix **validar e dar o passo como concluído**.

Tela: pedido → cartão **Relatório de inspeção** →
`/app/orders/<id>/inspection-sheet`. Abrem a Wellmix e o fornecedor do
pedido; o cliente e os outros parceiros nunca.

## 1. A tabela

Uma linha por produto do pedido (`order_items`), com as 29 colunas da
planilha na ordem dela. A coluna do produto fica fixa à esquerda, com a
situação da linha.

### Colunas de foto (D a H), divididas em grupos

| Coluna da planilha                                       | Grupos de foto (chave)                                                        |
| -------------------------------------------------------- | ----------------------------------------------------------------------------- |
| D. Item dentro da embalagem (Front – Back – Sides)       | Frente (`packed_front`), Verso (`packed_back`), Laterais (`packed_sides`)     |
| E. Item fora da embalagem; no sortimento, fotos exigidas | Item fora da embalagem (`unpacked`), Sortimento: cada variação (`assortment`) |
| F. Item na balança                                       | Sem a embalagem (`scale_unpacked`), Com a embalagem (`scale_packed`)          |
| G. Caixa master na balança, com as marcações             | Caixa master na balança (`master_scale`), Marcações da caixa (`master_marks`) |
| H. Item sem fundo (transparente), PSD ou PNG             | Arquivo sem fundo (`cutout`)                                                  |

- Cada grupo aceita até 8 fotos e precisa de pelo menos uma para a linha ser
  enviada. O grupo **Sortimento** só é obrigatório quando o item do pedido
  tem mais de uma cor ou a variação informa o sortimento.
- A coluna F da planilha diz "sem a embalagem", mas o exemplo preenchido traz
  as duas fotos (com e sem a embalagem na balança); por isso os dois grupos.
- As fotos são reduzidas no aparelho (como as outras fotos do portal). O
  arquivo sem fundo sobe como veio (PNG ou PSD), para não perder a
  transparência.
- Os arquivos ficam no pedido (`documents`, visibilidade "supplier"): tirar a
  foto do grupo não apaga o arquivo.

### Colunas de dado (A a C e I a AC)

| Coluna                                                | De onde vem                                                              |
| ----------------------------------------------------- | ------------------------------------------------------------------------ |
| Track Number                                          | `orders.sankhyaTrackId` (só o portal)                                    |
| Wellmix Code                                          | SKU do produto (só o portal)                                             |
| Factory Code                                          | variação do pedido ou `products.supplierSku`; sem ele, o fornecedor      |
| Produto: comprimento, largura, altura (sem embalagem) | variação ou cadastro; sem eles, o fornecedor                             |
| Embalagem: comprimento, largura, altura               | o fornecedor (o portal não tem a embalagem da peça)                      |
| EAN-13                                                | `products.ean`; sem ele, o fornecedor (13 dígitos)                       |
| DUN-14 master e inner                                 | o fornecedor (14 dígitos; o da inner é opcional)                         |
| Currency (USD/RMB) e Price                            | preço do item do pedido; sem ele, o fornecedor                           |
| Peças na caixa master e na inner                      | variação ou cadastro; sem elas, o fornecedor (inner é opcional)          |
| Order of the Carton                                   | conta: peças do pedido ÷ peças na master, para cima                      |
| Order Pieces                                          | quantidade do item do pedido (só o portal)                               |
| CBM (por caixa)                                       | variação ou cadastro (ou as medidas da caixa master); senão o fornecedor |
| CBM Total                                             | conta: CBM por caixa × caixas do pedido                                  |
| G.W e N.W da peça                                     | variação ou cadastro; sem eles, o fornecedor                             |
| G.W e N.W da caixa master                             | o fornecedor                                                             |

Regras:

- **O que o portal já tem aparece pronto e não é digitado**; o fornecedor só
  vê campo aberto no que falta (em amarelo enquanto vazio). Zero no cadastro
  conta como dado que falta.
- O relatório **guarda só o que o fornecedor informou**
  (`inspection_sheets.values`) e **não altera o cadastro do produto nem o
  pedido** (ver "Decisões em aberto").
- Peso bruto precisa ser maior que o líquido (peça e caixa master).
- Moeda e preço só aparecem para quem vê o preço de compra do pedido
  (`canSeeOrderPurchasePrice`): o fornecedor do pedido e a Wellmix com a
  permissão.

## 2. O fluxo

1. **Fornecedor** envia as fotos (cada uma grava na hora) e digita os dados;
   "Salvar" guarda o rascunho e "Salvar e enviar para validação" envia **as
   linhas completas** (as incompletas ficam em rascunho). A Wellmix pode
   preencher no lugar dele.
2. Linha enviada não muda mais.
3. **Wellmix** valida cada linha ("Validar", ou "Validar todas as enviadas")
   ou **devolve** com o que corrigir; o fornecedor é avisado, a linha volta a
   aceitar fotos e dados e ele reenvia.
4. Com **todas as linhas validadas**, o relatório está concluído.

Situações da linha: A preencher (`draft`), Enviado (`submitted`), Validado
(`approved`) e Devolvido (`rejected`).

## 3. No passo Inspeção do pedido de compra

Os pedidos de compra **novos** ganham dois itens no passo Inspeção, que o
sistema confere sozinho (ninguém marca à mão; o atalho leva à tela):

| Item (chave)                                                              | De quem    | Conclui quando                             |
| ------------------------------------------------------------------------- | ---------- | ------------------------------------------ |
| Relatório de inspeção enviado (`inspection_sheet_sent`)                   | Fornecedor | todas as linhas enviadas (ou já validadas) |
| Relatório de inspeção validado pela Wellmix (`inspection_sheet_approved`) | Wellmix    | todas as linhas validadas                  |

- A **declaração de conformidade** do fornecedor espera também o relatório
  enviado; a validação espera o envio.
- O passo Inspeção (e o embarque) só conclui com o relatório validado, além
  dos SKUs aprovados de docs/PRODUCTION.md.
- Linha devolvida: "enviado" volta a pendente até o reenvio.
- Prazos: o envio usa o prazo das fotos e do vídeo
  (`purchaseInspectionMediaSlaDays`) e a validação o da aprovação dos SKUs
  (`purchaseInspectionReviewSlaDays`).
- **Pedidos abertos antes desta entrega** não ganham os itens (como nas
  outras mudanças do passo): a tela do relatório abre e funciona neles, mas
  não segura o passo.

Pendências: "Preencher o relatório de inspeção" e "Corrigir o relatório de
inspeção" (fornecedor) e "Validar o relatório de inspeção" (Wellmix), no
passo Produção → Inspeção. Avisos: envio → Wellmix; devolução → fornecedor.

## 4. Onde está no código

- Regra sem banco: `src/lib/inspection-sheet.ts` (colunas, grupos de foto,
  `sheetRow`, `parseSheetValue`, `sheetProgress`).
- Serviço: `src/lib/services/inspection-sheet.ts`; ações:
  `src/app/app/actions/inspection-sheet.ts`; tela:
  `src/app/app/orders/[id]/inspection-sheet/page.tsx`.
- Tabela `inspection_sheets` (uma linha por item do pedido: `photos` por
  grupo, `values`, situação, quem enviou e quem validou).
- Itens do passo: `INSPECTION_SHEET_SENT_KEY` e
  `INSPECTION_SHEET_APPROVED_KEY` (`src/lib/purchase-lanes.ts`), conferidos
  em `src/lib/services/purchase-gates.ts`.
- Textos: `src/i18n/modules/inspection-sheet.ts` (pt, en, zh).

## 5. Decisões em aberto (dono)

1. **Copiar para o cadastro do produto** o que o fornecedor informou (EAN,
   medidas, pesos, caixa) quando a Wellmix valida a linha? Hoje fica só no
   relatório, para não mudar o cadastro nem o Sankhya sem a sua decisão.
2. **Fotos antigas do passo** ("Foto sem embalagem", "Foto com embalagem",
   "Foto na balança" e "Peso medido", uma por pedido): continuam no passo. Se
   o relatório por produto as substitui no pedido de compra, elas saem.
3. **Validação do relatório × aprovação por SKU** (cartão Produção): hoje são
   duas decisões da Wellmix no mesmo passo. Podem virar uma só.
4. **Dado que o portal tem e o fornecedor mediu diferente**: hoje o campo
   fica fechado com o dado do portal. Se o fornecedor deve poder contestar,
   entra uma coluna "medido" com a comparação.
