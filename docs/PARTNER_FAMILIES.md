# Família, Categoria do grupo e as famílias do parceiro

## A regra que vale hoje

- **Categoria do grupo** (dono, 23/12/2026) é o nome do campo do Sankhya: o 1º nível da árvore de grupos (TGFGRU, `GRAU = 1`), gravado pelo código em `product_families`. O portal só lê; carrega sozinha quando a tabela está vazia ou pelo "Atualizar do Sankhya" do administrador. O grupo (`product_lines.familyCode`) guarda o código da Categoria dele.
- **Família** é do portal (`families`) e **agrega Categorias do grupo**. É o que todos usam: Trade Sales, book, Pre-order, Estratégia de compra, parceiros, painel comercial, regras do produto e **Solicitação de Container**.
- **O mapeamento** (`product_families.familyCode`) se ajusta em Cadastros → Famílias (`/app/registry/family`, tela `lines`), num Salvar só, com Auditoria (`family.mapping`). Vale na hora, sem mexer no que já foi gravado.
- **"-" no mapeamento** (dono, 23/12/2026): não usamos a categoria. Ela fica sem Família e sai das escolhas, como se estivesse inativa: famílias e produtos da Trade Sales, busca de produtos (Reposição e kit) e grupos do Cadastrar produto. O que já foi gravado continua; o pedido em andamento com produto dela fica sem Família e o portal não fecha o booking dele sozinho. Gravado como `familyCode = "-"` (`UNUSED_CATEGORY`).
- **As quatro de partida** são o agrupamento que a Solicitação de Container já usava: **Wellmix Glass** (WELLMIX GLASS); **Cerâmica** (CERAMICA); **Brinquedos** (BRINQUEDO, BRINQUEDO JOY, FUNS, FUNS JOY, WELLBABY, WELLBABY JOY); **UD Diversos** (as outras). Categoria nova do Sankhya entra em UD Diversos com o selo "Nova: conferir a família".
- **Escolhida a Família, só valem as Categorias do grupo dela**: o filtro "Categoria do grupo" do seletor de produtos da Trade Sales e o Grupo no Cadastrar produto saem do mapeamento.
- **Regras pela Família** (dono, 03/12/2026): o checklist da Preparação, as certificações, os prompts de IA, a agência de arte e a divisão ficam em `families` e são lidos por `lineWithRules`/`linesWithRules`.
- **Parceiro**: Fornecedor, Supplier/Trading e Factory marcam as Famílias que atendem (aba Famílias da ficha, `party_families`) e entram na cotação delas, cada um uma vez só.
- **Suppliers da Família** (dono, 23/12/2026): o mesmo vínculo (`party_families`), escolhido pelo lado da Família em Cadastros → Famílias, na célula **Suppliers** da lista (o lápis; mostra só o código do Sankhya, com o nome na dica, e a coluna **# Suppliers**, logo depois, diz quantos são) ou na aba **Suppliers** da página dela. Só Supplier/Trading; os vínculos da Factory e do Fornecedor antigo ficam na ficha deles e não mudam por aqui. Auditoria `family.suppliers`. Quem lê o vínculo: a Estratégia de compra (reposição em blocos e cotação, só os do país de origem), a Pre-order de compra, o book do GP e o do produto novo da Trade Sales. Tela nova que direciona Supplier pela Família lê daqui (`familySuppliers`).
- **Colunas da lista de Famílias** (dono, 23/12/2026), nesta ordem: Família · Categorias do grupo · Grupos · Suppliers · # Suppliers · Agência de arte · Certificações obrigatórias · Checklist · Atributos obrigatórios · Regras de validação · Prompts · Divisão.

<!-- fim da regra -->

## Como a Família funciona no código (dono, 23/12/2026)

- **Regras puras** em `src/lib/families.ts`: as quatro de partida (`DEFAULT_FAMILIES`), o agrupamento de partida (`familyOfCategoryDefault`) e o índice (`buildFamilyIndex`: `familyOf` da categoria, `categoriesOf` da Família). No servidor, `familyIndex()` em `src/lib/services/families.ts`. Quem precisa da Família de um produto vai grupo → `product_lines.familyCode` (a categoria) → `familyOf`; ninguém compara o código da categoria com o da Família.
- **O código da Família** é interno e não aparece na tela. O das quatro de partida é o código da categoria principal (70000000, 160000000, 10000000, 20000000), para os books gravados antes apontarem para a Família certa sem migração. As criadas no portal são `f5`, `f6`…
- **Onde fica gravado o código da Família**: `booking_lots.familyCode`, `party_families.familyCode`, `freight_bookings.category` e `orderTerms.productFamily`. **Onde fica o da categoria**: só `product_lines.familyCode` e `product_families.code`.
- **Família sem Categoria do grupo ativa** não aparece nas escolhas novas (`pickableFamilies`); continua onde já está gravada.
- **Produto sem Categoria do grupo** (sem grupo no Sankhya): na Trade Sales a própria linha faz o papel da Família (`ln:<id>`), como antes.
- As colunas de regras de `product_families` (`requirements`, `requiredCertifications`, `prompts`, `agencyId`, `division`) saíram do código e ficam no banco, todas vazias em produção (conferido em 23/12/2026).
- Testes: `tests/unit/families.test.ts`, `tests/e2e/family-page.spec.ts`.

As seções abaixo são de antes desta decisão: onde dizem "família" como o 1º nível do Sankhya, leia Categoria do grupo.

Desde 26/11/2026, Trading e Supplier são um tipo só, **Supplier/Trading** (chave `trading`; docs/PARTNER_TYPES.md, seção "Supplier/Trading"). Onde este documento fala de Trading ou de Supplier, vale o Supplier/Trading.

Pedido do dono (18/11/2026): em Equipe Acessos e Parceiros > Equipe Externa, ampliar o recurso "Linhas atendidas" e levá-lo ao cadastro dos parceiros **Fornecedor, Trading, Supplier e Factory**, com o título **Grupo de produto (família)**, e usar as famílias marcadas para decidir quem entra na cotação de compra.

## Decisões do dono (18/11/2026)

1. **Trading, Supplier e Factory entram na cotação de compra (B13)** como o Fornecedor. Se um deles vence, vira o fornecedor da solicitação ao fornecedor (B7) e do pedido de compra. A decisão de 11/11/2026 (docs/PARTNER_TYPES.md, "parceiros à parte") muda só para a cotação de compra.
2. **O cadastro de famílias é o que o portal já usa**: o 1º nível da árvore de grupos do Sankhya (TGFGRU, `GRAU = 1`). É a mesma família da Nova solicitação (docs/ORDER_TERMS.md, seções 10 e 11), gravada pelo código do Sankhya.
3. **Marcar uma família convida o parceiro para a cotação de compra de todas as linhas dela.**

## As duas classificações

São dois níveis da mesma árvore de grupos do Sankhya.

|               | Linhas atendidas (até 18/11/2026)                                      | Grupo de produto (família) (agora)                |
| ------------- | ---------------------------------------------------------------------- | ------------------------------------------------- |
| Nível         | O grupo do último nível (a linha de produto)                           | O grupo do 1º nível (o topo da árvore)            |
| Cadastro      | `product_lines` (carga do Sankhya, `sankhyaCode`)                      | `product_families` (carga do Sankhya, `code`)     |
| Identificador | O id da linha                                                          | O código do grupo no Sankhya (CODGRUPOPROD)       |
| Vínculo       | `supplier_lines` (fornecedor × linha), só o Fornecedor                 | `party_families` (parceiro × família), os 4 tipos |
| Em produção   | 1.080 linhas, com 240 nomes repetidos em 502 linhas (ramos diferentes) | As famílias do 1º nível, cada uma com o código    |

Nomes repetidos são grupos diferentes do Sankhya, como BRINQUEDOS 10000000 e BRINQUEDOS 110000000. A tela mostra o código ao lado do nome para distinguir.

## Regras

1. **Tipos** (`FAMILY_PARTY_TYPES`, `src/lib/party-families.ts`):
   - Fornecedor (`supplier`): "Fornecedores" no pedido do dono é este tipo;
   - Trading (`trading`);
   - Supplier (`supplier_partner`);
   - Factory (`factory`).
2. **Onde fica a seção** (âncora `#families`):
   - na ficha de Parceiros (`/app/parties/<id>`, aba Famílias) do Fornecedor, da Trading, do Supplier e da Factory, gravada pelo Salvar da ficha (a ficha do Fornecedor em `/app/suppliers/<id>`, com o botão próprio, saiu em 21/12/2026, D7a).
3. **Seleção**:
   - várias famílias por parceiro;
   - busca pelo nome da Família ou de uma Categoria do grupo dela (sem acento e sem caixa);
   - as selecionadas ficam à vista e saem pelo "×";
   - gravar troca a lista inteira daquele parceiro, e cada parceiro tem as suas;
   - ao reabrir, a ficha carrega as gravadas.
4. **Categorias à vista**: abaixo de cada Família, as Categorias do grupo que ela agrega.
5. **Família que ficou sem categoria**: continua na ficha de quem já a tinha e não aparece para os outros.
6. **Quem edita**:
   - a equipe Wellmix com a tela Cadastros (`parties`), a mesma regra das "Linhas atendidas", conferida pelo serviço;
   - o login do parceiro não vê a seção;
   - "Atualizar do Sankhya" é só do administrador, em Cadastros → Famílias (saiu da ficha do parceiro em 23/12/2026);
   - as permissões de telas e ações continuam na gestão de acessos.
7. **Auditoria**:
   - `party.families`, com a lista antes e depois;
   - `product_families.sync`, com quantas famílias foram criadas, alteradas e inativadas, quantas linhas e quantos vínculos convertidos.

## Cadastro de famílias (`product_families`)

- **Origem**: a árvore de grupos do Sankhya (`sankhyaProductGroups`), a mesma leitura da Nova solicitação, guardada por 30 minutos.
- **Quando carrega**:
  - sozinho, quando o cadastro está vazio, na primeira abertura de Cadastros → Famílias (autocorreção, como os resumos dos pedidos);
  - sem o Sankhya, tenta de novo depois de 10 minutos;
  - pelo botão "Atualizar do Sankhya" (administrador).
- **Atualização pelo código**:
  - cria a família nova, atualiza o nome e reativa;
  - a família que sumiu da árvore fica inativa;
  - nada é apagado.
- `nameKey`: a chave pelo nome, que a Nova solicitação usava até 23/12/2026.
- **Família da linha** (`product_lines.familyCode`): sobe a árvore a partir do grupo da linha (`sankhyaCode`) até o topo.
  - Na atualização, é gravada em lotes.
  - Na cotação, quando falta, é calculada na hora e gravada.

## Cotação de compra (B13)

**Quem é convidado** (`supplierIdsForLines`), cada parceiro uma vez só, mesmo que se qualifique por mais de um critério:

1. quem marcou a família de alguma das linhas da cotação;
2. o fornecedor principal dos produtos ativos das linhas (`products.supplierId`), como sempre;
3. os fornecedores ligados aos produtos cotados (`product_suppliers`), como sempre;

Entram só os parceiros ativos dos quatro tipos. O resto do fluxo não muda:

- a estratégia "cotar entre fornecedores";
- a aprovação da Diretoria de compras;
- o prazo e os lembretes;
- a contraproposta com o preço campeão e a decisão do Comprador.

**Outros pontos da cotação**:

- **Convite manual** ("Convidar outro"): a busca vai nos quatro tipos, e o tipo aparece na dica quando não é Fornecedor.
- **Vencedora**: vira o fornecedor da solicitação ao fornecedor (B7) e do pedido de compra, qualquer que seja o tipo (decisão 1).
- **Compra direta pela "última compra"** (a estratégia sem cotação): continua só com o Fornecedor.
- **Telas**:
  - a Trading, o Supplier e a Factory já tinham "Cotações de compra" no perfil de telas (Acessos externos);
  - eles entram com o papel `supplier` e veem só os próprios convites, como o Fornecedor.

## Condição de pagamento, início da produção e fatura (dono, 18/11/2026)

Quem vence a cotação vira o fornecedor do pedido (decisão 1), então os três quadros do fornecedor na ficha (`/app/parties/<id>`) valem para os quatro tipos: Fornecedor, Trading, Supplier e Factory.

- **Condição de pagamento ao fornecedor** (`#payment-terms`, quem abre o Financeiro): o pedido novo copia a condição, e as travas do pedido de compra esperam por ela (sinal ou conta corrente). Antes, só o Fornecedor gravava, e o pedido de uma Trading vencedora ficava parado nessa espera.
- **Início da produção** (`#production-start`, só o administrador): dias depois do contrato assinado. Vazio: o padrão das Configurações.
- **Fatura ativa** (`#invoice-days`, só o administrador): dias depois dos documentos do embarque conferidos. Vazio: o padrão das Configurações.
- **No servidor**: `saveSupplierPaymentTerms`, `setSupplierProductionStartDays` e `setSupplierInvoiceDays` aceitam os quatro tipos (`servesFamilies`). Os outros tipos continuam recusados.
- **Continua só do Fornecedor**: a compra direta pela "última compra" (o caminho saiu do sistema em 01/12/2026). Desde 07/12/2026 (dono), a conta de fornecedores e o preenchimento automático da ficha de compra valem para os quatro tipos (seção abaixo).
- **Testes**: `tests/unit/supplier-settings-types.test.ts` e `tests/e2e/partner-order-settings.spec.ts`.

## Fornecedor de qualquer tipo nas telas da Wellmix (dono, 06/12/2026)

Desde a reclassificação de 03/12/2026, quase todo fornecedor do Sankhya é Supplier/Trading (10.284 dos produtos ativos). O dono confirmou em 06/12/2026: a Trading é o fornecedor de onde a encomenda e a reposição são feitas. O código que só aceitava o tipo Fornecedor passou a aceitar os quatro (`isSankhyaSupplierType`, `SANKHYA_SUPPLIER_TYPES`, `src/lib/sankhya-supplier.ts`):

- **País de origem** da Nova solicitação (`product-origin.ts`).
- **Ficha do produto**: salvar a ficha, incluir fornecedor, tornar principal e gravar o código do item (`actions/catalog.ts`, `product-suppliers.ts`). O fornecedor do produto é o Supplier/Trading (ou o Fornecedor antigo), **nunca a Factory** (dono, 07/12/2026; `MAIN_SUPPLIER_TYPES`, `isMainSupplierType`).
- **Novo produto** e o filtro Fornecedor da lista de Produtos (busca com `alsoTypes`).
- **Importar ficha técnica** (o campo Fornecedor da tela, só Supplier/Trading) e a importação por planilha (`import-batches.ts`; no nome repetido, vence o cadastro reclassificado; Factory fora).
- **Avaliação de fornecedores**, busca do Estoque e Sourcing (visitas e itens).
- **Ficha do parceiro**: Nº da loja e dados bancários nos quatro tipos; o servidor só grava o campo que veio no formulário.
- **Book**: a Fábrica da planilha é reconhecida também quando o cadastro é Factory (`matchSheetSupplier`).
- **Nova conversa**: busca pela empresa acha Supplier/Trading (a Factory fica de fora, docs/SUPPLIER_PRIMACY.md).

Código novo que pergunta "é fornecedor?" pelo `parties.type` usa `isSankhyaSupplierType`, nunca `=== "supplier"` (o papel do login, `users.role`, é outro assunto).

Respostas do dono (07/12/2026):

- **Conta de fornecedores** (`/app/suppliers` e `/app/suppliers/<id>`): saiu em 21/12/2026 (D7a); o "Top fornecedores" do Painel do dono e a Avaliação de fornecedores levam à ficha de Parceiros.
- **Ficha de compra** (`sheet-records.ts`; correção do dono no mesmo dia): a cidade, o nº da loja e o telefone do bloco Fornecedor são da **fábrica**, como o que já vem dentro do book. Completam só a Factory ou o cadastro antigo de Fornecedor (o que o cadastro não tem), **nunca o Supplier/Trading**.
- **Comissões por tipo** (`buildOperation`, `commissions.ts`): o acordo por tipo Supplier/Trading (ou Factory) paga o fornecedor do pedido quando o cadastro dele é desse tipo; o tipo Fornecedor continua pagando o fornecedor do pedido, seja qual for o tipo.
- **Fornecedor que vem de dentro da planilha da ficha técnica** (nome ou nº da loja, `resolveSupplier` em `product-sheet-import.ts`): é a fábrica. Procurado entre as Factory e o Fornecedor antigo; não achado, nasce **Factory**. A Factory não vira o fornecedor principal do produto (ele fica sem, se a tela não escolheu o Supplier); o nome e a loja dela ficam na ficha mestre, que separa os produtos de mesmo nome de fábricas diferentes na reimportação (`matchProduct`). O fornecedor escolhido no campo da tela (Supplier/Trading) é o principal.
- **Book** (`createBookingLotFromSheet`): o nome de dentro da planilha vai só para a Fábrica do book (Factory); o Supplier fica em branco até a Wellmix escolher, também na importação de vários books sem o Supplier da carga (docs/BOOKING.md, "Importar vários books").

- **Limpeza dos cadastros do Sankhya** (Configurações → Limpar, `catalog-reset.ts`; saiu em 21/12/2026, decisão D3 do dono, docs/LIMPEZA_GO_LIVE.md): ficava como está; Supplier/Trading e Factory **nunca** são apagados por ela (só Fornecedor, Cliente e Transportadora sem login).

### Quadros da ficha do parceiro (dono, 07/12/2026)

Os quadros de baixo da ficha do parceiro (`/app/parties/<id>`) por tipo (`partyQuadros`, `src/lib/party-products.ts`):

| Quadro                   | Trading / Supplier | Factory                   | Fornecedor antigo |
| ------------------------ | ------------------ | ------------------------- | ----------------- |
| Produtos (paginado)      | sim                | não (nunca é a principal) | sim               |
| Visitas do Sourcing      | sim                | sim                       | sim               |
| Certificações da fábrica | não                | sim                       | sim               |

O quadro Produtos mostra o total no título ("Produtos do fornecedor (13.938)"), na paginação padrão (acima de 200 produtos, a página é do servidor, `?pp=`), a busca por nome, SKU ou código do fornecedor em qualquer ordem e sem acento (`?pq=`, `pagePartyProducts`) e o link "Ver todos no catálogo", que abre Cadastros → Produtos filtrado pelo fornecedor (`/app/products?supplier=<id>`). A página lê só as colunas do quadro (`listColumns`), não a linha inteira dos produtos.

## Dados reaproveitados e convertidos

- **Reaproveitados**:
  - a árvore de grupos do Sankhya e os códigos dela, como identificadores;
  - as linhas (`product_lines.sankhyaCode`);
  - os tipos de parceiro de sempre;
  - a regra de edição (Cadastros).
- **Convertidos**: cada vínculo antigo "Linhas atendidas" (`supplier_lines`) vira a família da linha em `party_families` na carga do cadastro.
  - Converte uma vez só e fica marcado (`supplier_lines.familyConvertedAt`).
  - O vínculo antigo fica no banco.
  - Depois de convertido, a família manda: desmarcá-la tira o parceiro da cotação, e outra atualização não a refaz.
  - O vínculo de uma linha sem grupo do Sankhya não é convertido e continua valendo na cotação como antes.
- **Em produção (18/11/2026)**: 0 vínculos em `supplier_lines` e 0 cotações de compra. Nada a converter.
- **Saiu (03/12/2026)**: a conversão, a leitura dos vínculos antigos na cotação e a ação e o serviço das "Linhas atendidas" (`setSupplierLines`). A tabela `supplier_lines` fica no banco, sem uso.

## Banco (aditivo)

- Tabela `product_families`:
  - colunas `code` (único), `name`, `nameKey`, `active`, `syncedAt`.
- Tabela `party_families`:
  - colunas `partyId`, `familyCode`, `createdByUserId`;
  - índices por parceiro e por família.
- Coluna `product_lines.familyCode`, com o índice `product_lines_by_family`.
- Coluna `supplier_lines.familyConvertedAt`.

Nada sai do banco: a tabela `supplier_lines` continua (sem leitura desde 03/12/2026).

## Regras pela Família (dono, 03/12/2026)

Decisão do dono: a "Linha" do portal (`product_lines`, ~1 mil linhas) é o **grupo** do Sankhya, o último nível da árvore (Categoria → Coleção → Sub grupo → Grupo, ligado pelo `sankhyaCode` = CODGRUPOPROD). Configurar regra grupo a grupo era trabalho demais, então:

- **As regras sobem para a família** (`product_families`, a Categoria, 1º nível): o checklist da Preparação, as certificações obrigatórias, os prompts de IA, a agência de arte e a divisão (o analista responsável). Valem para todos os produtos dos grupos da família (produto → grupo → `familyCode` → família).
- **Leitura**: `src/lib/family-rules.ts` (`rulesOfFamily`, `withFamilyRules`) e `src/lib/services/family-rules.ts` (`lineWithRules`, `linesWithRules`). Família sem regra: o checklist padrão (`DEFAULT_PREPARATION_REQUIREMENTS`) e nada mais. As colunas antigas da linha ficam no banco, mas ninguém as lê.
- **Tela**: Cadastros → **Famílias** (`/app/registry/family`), ao lado de Grupos de produto, na tabela padrão, com "Editar regras" por família (checklist, certificações, agência e IA; `src/app/app/actions/family-rules.ts`). Acesso: a tela de sempre das Linhas (`lines`, mesma chave, as funções gravadas continuam valendo). O "Atualizar do Sankhya" ali é do administrador.
- **Divisão**: Equipe Interna → **Famílias e divisões** (`/app/team?tab=lines`, `setFamilyDivision`); o "Distribuir agora" e a escolha do analista (`pickOwner`) seguem a divisão da família do produto.
- **Agência**: o pedido novo herda a agência da família do grupo (`lineAgencyOf`); ao salvar a agência na família, os pedidos abertos dos grupos dela sem agência a recebem (`applyFamilyAgency`).
- **`/app/lines` saiu**: o endereço leva para Famílias; o item do menu saiu. Na tela, a palavra "Linha" (do produto) virou **Grupo**, o nome do Sankhya (lista e filtro de Produtos, ficha, comissões e margem, tabela de preços, importação). O "Cód. da Linha" (AD_LINHA, `/app/registry/line`) é outra coisa e não mudou.
- **Banco (aditivo)**: `product_families.requirements`, `requiredCertifications`, `prompts`, `agencyId` e `division`. Vazio vale o padrão; nenhuma regra antiga foi copiada (em produção, as 1.080 linhas tinham só o checklist padrão, sem certificação, agência, divisão ou prompt).
- **Grupos, Cód. da Linha e Layouts** (`/app/registry/<kind>`): também na tabela padrão (busca, ordenação e paginação do `<Table>`), com todas as linhas.
- **Colunas da lista de Famílias** (dono, 06/12/2026; uma informação por coluna, docs/FLOW_MENU.md "Tabelas dos passos"): **Cód.** e **Família** fixos na rolagem · Grupos · Checklist · Certificações ("—" quando não há) · Agência · **Atributos obrigatórios** · **Regras de validação** (quantas) · **Prompts** (configurados ou não) · Divisão · Situação · o ícone de abrir, que abre (ou fecha) o editor das regras em cima da tabela pelo mesmo `?edit=` de antes. A antiga coluna "IA" (os três juntos) saiu.
- **Cada família numa página própria (dono, 06/12/2026)**: "Famílias: cada família numa página própria com abas e um Salvar só". O ícone de abrir da lista (`data-family-open`) leva a **`/app/registry/family/<código>`** (`src/app/app/registry/family/[code]/page.tsx`): cabeçalho com a volta para a lista, código e nome da família, Grupos, Divisão (só leitura, com o link para Equipe Interna → Famílias e divisões) e Situação; as regras em abas (`TabBar` da ficha do produto): **Checklist da Preparação**, **Certificações e agência** e **IA** (prompts de descrição, marketing e imagem, atributos obrigatórios e regras de validação). Um formulário só e um **Salvar** numa barra fixa no pé, que grava todas as abas (`saveFamilyAction`: valida tudo antes de gravar, grava e registra na auditoria só a parte que mudou e, com agência, aplica-a de novo aos pedidos abertos sem agência, como antes); o campo inválido de uma aba escondida abre a aba dele (`TabInvalidOpener`). O editor que abria em cima da tabela saiu; o link antigo `?edit=<código>` redireciona para a página, com os outros parâmetros. As ações de uma parte só (`saveFamilyRequirementsAction`, `setFamilyCertificationsAction`, `setFamilyAgencyAction`, `saveFamilyPromptsAction`) continuam, sobre os mesmos passos (`read…`/`apply…`), e voltam para a página da família. Mesma tela de acesso (`lines`) e mesma área do go-live (Cadastros, prefixo `/app/registry`). Teste: `tests/e2e/family-page.spec.ts`.

## Onde está

| Parte          | Arquivo                                                                                                                                                                                        |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Regras puras   | `src/lib/party-families.ts`                                                                                                                                                                    |
| Serviço        | `src/lib/services/product-families.ts`                                                                                                                                                         |
| Cotação        | `src/lib/services/purchase-quote.ts` (`supplierIdsForLines`, `inviteMore`)                                                                                                                     |
| Ações          | `src/app/app/actions/party-families.ts`                                                                                                                                                        |
| Telas          | `src/components/party-families-card.tsx`, `src/components/check-picker.tsx`, `src/app/app/_party-accounts/detail.tsx` (Fornecedor), `src/app/app/parties/_record/party-record.tsx` (os outros) |
| Convite manual | `src/lib/services/party-search.ts`, `src/app/api/parties/search/route.ts`, `src/components/party-picker.tsx`                                                                                   |
| Textos         | `src/i18n/modules/party-families.ts`                                                                                                                                                           |
| Testes         | `tests/unit/party-families.test.ts`, `tests/e2e/party-families.spec.ts`, `tests/e2e/purchase-quote.spec.ts`, `tests/e2e/family-page.spec.ts`                                                   |

## O que ficou de fora

- **Nova solicitação** (até 23/12/2026; hoje usa a Família): juntava as famílias pelo nome (`fm:<NOME>`), então as duas BRINQUEDOS aparecem como uma só lá. O cadastro do parceiro distingue pelo código. Levar a Nova solicitação para o código é uma decisão à parte.
- **Outras operações**: Trading, Supplier e Factory continuam fora do booking como fornecedor e do pedido fora da cotação (docs/PARTNER_TYPES.md, "Vínculo com a operação").
