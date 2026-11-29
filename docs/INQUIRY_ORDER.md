# Pedido da consulta

Dono, 29/11/2026. Já é possível cadastrar os produtos de uma consulta (docs/PRODUCT_REGISTRATION.md). O passo seguinte: quando a decisão de cada item está tomada e os aprovados estão cadastrados, a Consulta leva a uma página de conferência, e dali nasce o pedido de compra, que vai ao Sankhya e segue no bloco Pedido.

O pedido criado é o mesmo de docs/PURCHASE_ORDER.md (comprador Wellmix, raias, contrato, programação pai e filhos). O quadro "Gerar pedido de compra" da aba Encerradas continua como está. O que é novo: o quadro na Consulta, a página de conferência e o envio do pedido ao Sankhya na hora.

## 1. Quadro "Pedido da consulta" (na Consulta)

Em `/app/supplier-requests/<id>` (a tabela dos produtos da consulta), acima da tabela, para a Wellmix que abre Pedidos e tem "Gerar pedido de compra". Aparece depois da primeira decisão.

- **Contagem:** itens, aprovados e cadastrados (sempre); sem cadastro, aguardando amostra, sem decisão, recusados e em pedido (só com algum).
- **O que falta para criar o pedido:** uma linha por item parado, com o motivo. O item sem cadastro leva a Cadastrar produto; o sem decisão ou sem amostra, ao item na consulta.
- **"Criar pedido":** aparece quando todos os itens têm decisão e todos os aprovados fora de pedido estão prontos. Antes disso, o quadro diz por que não dá.
- **"Ver os pedidos desta consulta":** quando algum item já está em pedido.

Vale para as três origens. A consulta de reposição ou de encomenda chega aqui como a solicitação da cotação vencedora, com o produto do catálogo; a de book, com o produto criado em Cadastrar produto.

### Situação de cada item (`inquiryItemState`)

| Situação           | Quando                                                                               |
| ------------------ | ------------------------------------------------------------------------------------ |
| Sem decisão        | aberta ou respondida                                                                 |
| Recusado           | recusada ou cancelada: fora do pedido                                                |
| Em pedido          | aprovada e já num pedido de compra                                                   |
| Aguardando amostra | aprovada, com "Necessita amostragem" e a amostra ainda não aprovada                  |
| Sem cadastro       | aprovada, sem produto                                                                |
| Sem CODPROD        | produto no portal sem o código do Sankhya. Só conta com a execução no Sankhya ligada |
| Pronto             | o resto                                                                              |

"Cadastrado" é o aprovado pronto ou já em pedido.

## 2. Página de conferência

`/app/supplier-requests/<id>/order`, "Confirmar o pedido da consulta nº N". Quem não gera pedido de compra volta à Consulta.

1. **Pedido da consulta:** a mesma contagem e o que falta.
2. **Fornecedor e condições:** fornecedor e CODPARC, comprador (a Wellmix do CODEMP), origem (Book, Encomenda, Reposição), moeda, incoterm, TOP do pedido de compra e se o envio ao Sankhya está ligado.
3. **Pedidos desta consulta** (quando há): número, itens, situação no Sankhya (NUNOTA, "Só no portal" ou "O envio falhou"), o que o último envio respondeu e **"Enviar ao Sankhya de novo"**.
4. **Itens do pedido:** os prontos, com foto, produto (SKU e CODPROD), variação, preço negociado (só com "Ver preço de compra"), incoterm, MOQ, prazo, peças por caixa e a **quantidade para o último ajuste**. Caixas, CBM, valor da linha e totais acompanham o que é digitado.
   - Com programação de compra, uma quantidade por entrega. Com variações de cor, as entregas ficam só para leitura (a divisão por cor é por entrega; ajusta-se na consulta).
   - Quantidade abaixo do MOQ combinado mostra um aviso, sem travar.
   - Desmarcar um item deixa-o para outro pedido. Já vêm marcados os da mesma programação do primeiro item, até 30 (limite do pedido). Programações diferentes na marcação mostram o aviso antes do envio.
5. **Fora deste pedido:** os outros itens, com a situação.

**"Criar pedido no Sankhya"** (sem a execução ligada, "Criar pedido"): cria o pedido de compra no portal com os itens marcados e as quantidades ajustadas, inclui o pedido no Sankhya e volta à página com o resultado e o "Abrir o pedido".

## 3. Envio ao Sankhya (`sendOrderToSankhya`)

- **Quando vai:** com as credenciais e a "execução no Sankhya" ligada (Configurações → Sankhya), como em Cadastrar produto. Desligada, o pedido fica só no portal e pode ser enviado depois, na mesma página.
- **O que vai:** `CACSP.incluirNota` com a **TOP do pedido de compra** das Configurações (`topOrder`, hoje 1101), empresa, natureza, centro de resultado e condição de pagamento das Configurações (ou a do pedido), o fornecedor pelo CODPARC, cada item pelo CODPROD com a quantidade e o preço negociado, e a observação "Portal Wellmix: pedido #N · consulta nº X". É a mesma montagem das regras de Processos (`buildPortalNote`).
- **Moeda:** igual à das Configurações do Sankhya, vai o código de lá. Diferente (a consulta em RMB, as Configurações em USD), o código sai da tabela de moedas do Sankhya (TSIMOE) pelo nome; sem um nome único que sirva, o envio para com o motivo, para o preço não entrar na moeda errada.
- **Conferido antes de criar o pedido:** com a execução ligada, o fornecedor precisa do CODPARC (`inquiry_order_supplier_code`) e cada produto do CODPROD (o item fica "Sem CODPROD").
- **Uma vez só:** com o NUNOTA gravado no pedido (`orders.sankhyaCode`), nada vai de novo. As regras de Processos também pulam o pedido que já tem nota.
- **Se falha:** o pedido existe no portal, fica com `erpSyncStatus = failed`, o motivo aparece em "Pedidos desta consulta" e o botão envia de novo.
- **Registro:** cada envio (feito, desligado ou com erro) fica em `process_events` com o evento `order:sankhya_send`.

## 4. Código

| Parte                        | Arquivo                                                                                    |
| ---------------------------- | ------------------------------------------------------------------------------------------ |
| Regras puras                 | `src/lib/inquiry-order.ts`                                                                 |
| Leitura, confirmação e envio | `src/lib/services/inquiry-order.ts`                                                        |
| Entregas ajustadas no pedido | `src/lib/services/purchase-order.ts` (`PurchaseOrderLine.rounds`)                          |
| Ações                        | `src/app/app/actions/inquiry-order.ts`                                                     |
| Quadro da Consulta           | `src/app/app/supplier-requests/_components/inquiry-order-summary.tsx`                      |
| Página e tabela              | `src/app/app/supplier-requests/[id]/order/page.tsx`, `_components/inquiry-order-lines.tsx` |
| Textos                       | `src/i18n/modules/inquiry-order.ts`                                                        |
| Testes                       | `tests/unit/inquiry-order.test.ts`; `tests/e2e/booking-supplier-request.spec.ts` (passo 6) |

Sem mudança de esquema.

## 5. Em aberto (para o dono e o técnico do Sankhya)

1. **TOP:** o pedido entra direto na TOP do pedido de compra das Configurações (1101). A cadeia do Sankhya começa na pre-order 1100 (docs/SANKHYA_INTEGRACAO.md). Confirmar se o pedido do portal deve nascer como 1100 ou 1101.
2. **TRACK_ID:** o portal não envia `AD_TRACKID`. Confirmar se o Sankhya gera sozinho na inclusão pela API.
3. **Programação de compra:** vai um pedido com o total dos itens. Confirmar se cada entrega deve ser um documento próprio no Sankhya.
4. **Carga dos pedidos:** a carga do Sankhya por track vai enxergar esse documento. Conferir, no primeiro pedido enviado, que ela reconhece o pedido do portal pelo NUNOTA e não cria outro.
5. **Campos próprios (AD\_) do cabeçalho e do item** que o pedido de compra exige e a montagem ainda não envia: saem do primeiro envio de teste.
