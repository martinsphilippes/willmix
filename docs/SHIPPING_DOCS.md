# Documentos do embarque (pedido de compra)

Mapa do processo, etapa Embarque (R7, R21 a R23). Decisão do dono em
14/11/2026: **o despachante não faz nada nestes documentos**; vale o mapa.
Tela: pedido → cartão **Documentos do embarque** →
`/app/orders/<id>/shipping-docs`.

Cada documento aberto conta no passo **Comex** (até 28/12/2026, "Documentos de
carga") de quem o faz. No pedido no
passo, o botão "Documentos do embarque" leva à tela.

**A invoice daqui é a do pedido de compra** (do Supplier para a Wellmix) e traz
o preço de compra. O arquivo só abre para quem vê esse preço
(`canSeeOrderPurchasePrice`): a Wellmix, o Supplier e o despachante do pedido.
O comex, o agente de carga e os outros parceiros não o abrem, nem pelo
endereço (dono, 23/12/2026); a página gerada `/app/orders/<id>/invoice` segue a
mesma regra no pedido de compra. A invoice substituída fica com a Wellmix e com
quem a enviou.

**A companhia marítima não entra no portal** (dono, 28/12/2026): o agente de
carga trata com ela por fora e faz o BL e os dados do embarque (data, ETA,
navio, "Embarque confirmado"), sempre aprovados pelo analista. Os itens gravados
com o papel antigo são lidos como do agente (`retiredRole`,
`src/lib/db/supabase-store.ts`), sem regravar nada; o login antigo não entra
(`accessBlockFor`).

**O agente de carga só carrega o draft de BL** (dono, 28/12/2026), na
Solicitação de Container (docs/FREIGHT_BOOKING.md). Ele vale como arquivo do BL
até entrar o definitivo. A invoice e o packing list são enviados aqui, depois
da estufagem.

## Sequência

| #   | Documento           | Quem faz                                            | Abre quando                                                           | Conferência                                                                                                               |
| --- | ------------------- | --------------------------------------------------- | --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| 1   | Check list de carga | Fornecedor                                          | Fotos/vídeos do container vazio enviados (cartão Container na origem) | Em cada item, as caixas que subiram no container, abatendo do pedido até zerar. Não aceita mais caixas do que faltam.     |
| 2   | Packing list        | Fornecedor                                          | Check list completo                                                   | As caixas vêm do check list (não são digitadas); ele confere peças, peso líquido e bruto. Arquivo opcional.               |
| 3   | Invoice             | Trading (entra com o login do fornecedor do pedido) | Packing list enviado                                                  | Linha a linha com o packing list. Não bateu: fica "Não bateu: refazer", a trading recebe aviso com as diferenças e refaz. |
| 4   | BL                  | Agente de carga do pedido (sem agente, a Wellmix)   | Invoice conferida                                                     | Linha a linha com a invoice. Não bateu: o agente é avisado e refaz.                                                       |

Conferência (decisão do dono): **caixas, peças, peso líquido e peso bruto,
linha a linha** (item a item). Peso bate até o centésimo de kg. Item que
falta ou sobra também é diferença.

Caixas esperadas por item = quantidade ÷ caixa master do cadastro (variante,
senão produto), arredondando para cima. Item sem caixa master no cadastro:
o check list aceita qualquer número de caixas (o item precisa ter ao menos
uma) e a tela avisa "sem caixa master no cadastro".

## O que muda no resto do pedido

- **BL conferido** conclui sozinho o passo "BL" do desembaraço (com o número
  e o arquivo), e a presença de carga segue normalmente.
- No pedido de compra **não aparecem** os passos antigos "Draft do BL",
  "Invoice e packing list" e "Invoice assinada" (do despachante e do agente);
  o passo "BL" fica só leitura (vem desta tela). Os pedidos clássicos
  continuam como antes.
- **Embarque confirmado** (etapa Embarque) só é aceito com o container
  lacrado no porto (`container_at_port`) e o BL conferido
  (`orders.error.shipping_docs_required`).

## Avisos e pendências

- Carga completa → fornecedor: fazer o packing list.
- Packing list enviado → fornecedor/trading: fazer a invoice.
- Invoice não bateu → trading: refazer (com o número de diferenças).
- Invoice conferida → agente de carga (ou a Wellmix): fazer o BL.
- BL não bateu → agente de carga: refazer.
- BL conferido → Wellmix: documentos conferidos, embarque pode ser confirmado.

Em Pendências cada documento aberto aparece para quem o faz, com link direto
para o cartão. No fornecedor e na Trading (dono, 16/11/2026): o check list de
carga e o packing list na etapa Carregamento; a invoice (e o refazer) na
etapa Invoice, a última do caminho dele.

## Dados

Tabela `shipping_docs` (uma linha por pedido e documento: `load`,
`packing_list`, `invoice`, `bl`): `lines` (item, caixas, peças, pesos e,
na invoice, preço), `entries` (lançamentos do check list), `mismatches`
(diferenças da última conferência), `status`
(`draft`/`submitted`/`accepted`/`rejected`), `number`, `containerNumber`,
`documentId`, `version`. Regras puras em `src/lib/shipping-docs.ts`; serviço
em `src/lib/services/shipping-docs.ts`; ações em
`src/app/app/actions/shipping-docs.ts`.

## Fatura ativa em N dias (R24)

Decisão do dono (14/11/2026): **N é fixo por fornecedor**. Com o BL
conferido (packing list, invoice e BL batendo), a fatura do pedido fica
ativa e o faturamento vence N dias depois.

- N fica no cadastro do fornecedor, cartão **Fatura ativa** (só o
  administrador). Vazio: o padrão de Configurações → "Fatura ativa" (0 = no
  dia). Guardado em `settings.invoiceDaysBySupplier` / `settings.invoiceDays`,
  como o prazo de início da produção.
- BL conferido → aviso ao financeiro (permissão "Numerário"; sem ninguém
  nela, os administradores) com o vencimento.
- Pendência **Registrar faturamento** (grupo Faturamento) para o financeiro,
  com o prazo; some quando o pedido é faturado ("Registrar faturamento" no
  pedido, que dispara o evento "Pedido faturado" e escreve no Sankhya pela
  regra de Processos).
- No pedido, ao lado do botão, o selo "Fatura ativa · vence dd/mm"
  (vermelho depois do vencimento).

Serviço em `src/lib/services/supplier-invoice.ts`.
