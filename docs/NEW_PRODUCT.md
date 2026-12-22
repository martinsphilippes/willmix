# Novo produto com aprovação

## A regra que vale hoje

- Novo produto pela ficha completa em branco (`/app/products/new`, os mesmos quadros da tela do produto em `_components/product-form-cards.tsx`) no lugar do quadro curto da lista; o produto nasce inativo e vai para as Pendências do administrador ou do superior (cadeia do "Responde a"), que aprova (ativa e manda ao Sankhya) ou recusa com o motivo (corrigido, reenvia); colunas `products.approval*`, lista "Aguardando aprovação"; decisões do dono D1 a D5 (17/11/2026): o administrador não passa pela aprovação (o produto dele nasce ativo, e num recusado ele aprova direto). Ficha do produto em abas (dono, 29/11/2026, seção de mesmo nome): Cadastro, Compra e fornecedores, Fotos e medições, Fiscal e certificações, Atributos e ciclo e "Cadastro no Sankhya" (o que foi gravado em Cadastrar produto, só consulta), quadros abertos, Salvar numa barra fixa no pé e sem a "Sugestão por foto (IA)" (`src/components/tab-panels.tsx`, `_components/sankhya-registration.tsx`); a revisão dos campos fica para a segunda etapa.

<!-- fim da regra -->

Pedido do dono (17/11/2026, com as telas do iPad): o quadro curto "Novo produto" da lista de Produtos sai. Criar um produto passa a ser na tela do produto, com todas as especificações em branco para preencher. Depois de criado, o produto vai para as Pendências, para o administrador ou o superior aceitar ou negar.

## 1. O que muda na tela

| Onde                                   | Antes                                                        | Agora                                                                                                        |
| -------------------------------------- | ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------ |
| Produtos (`/app/products`)             | Quadro "+ Novo produto" com nome, SKU, linha e especificação | Botão "+ Novo produto" no alto, que abre a ficha em branco                                                   |
| Novo produto (`/app/products/new`)     | Não existia                                                  | Os mesmos quadros da tela do produto (Produto, Fornecedor e negociação, Embalagem e Observações), já abertos |
| Tela do produto (`/app/products/<id>`) | —                                                            | Quadro "Aprovação do produto novo" no alto enquanto aguarda; selo "Aguardando aprovação" ou "Recusado"       |
| Produtos, filtros                      | "Ver excluídos" com todo produto inativo                     | "Aguardando aprovação (N)" separado de "Ver excluídos"                                                       |
| Pendências                             | —                                                            | "Aprovar produto novo: <nome>" (filtro "Aprovar produto novo"); conta em Cadastros → Produtos no menu        |

Os campos da ficha ficam num componente só (`src/app/app/products/_components/product-form-cards.tsx`): um campo novo entra nas duas telas. As diferenças são poucas:

- No produto novo, o fornecedor é escolhido pela busca (são milhares).
- No lugar da caixa "Produto ativo" vem o aviso de que o produto nasce inativo.
- A origem é "Manual".

Fotos, medições, fornecedores, variações, ficha de compra mestre, NCM, certificações, atributos e IA precisam do produto gravado. Por isso ficam liberados logo depois de criar, na tela do produto, que abre sozinha.

## 2. Regras

1. **Criar.** O produto nasce **inativo** e aguardando aprovação (`products.approvalStatus = "pending"`). Também ficam gravados quem pediu e quando (`approvalRequestedByUserId`, `approvalRequestedAt`). Nome e linha são obrigatórios, como sempre. O nome de exemplo ("XPTO") é recusado.
   - **Criado pelo administrador** (D2): não passa pela aprovação. Nasce ativo, aprovado por ele mesmo (`approvalStatus = "approved"`, decidido por ele), e vai para o Sankhya na hora, como antes. Não gera pendência nem aviso.
2. **Quem aprova.** O **administrador** (sempre) ou um **superior** de quem pediu: a cadeia do "Responde a" da Equipe (`users.managerUserId`), do superior direto ao topo, a mesma árvore do Painel de SLA.
   - Quem saiu da equipe ou está com o login suspenso não aprova; a cadeia continua acima dele.
   - Quem pediu nunca aprova o próprio produto.
   - Quem aprova precisa abrir a tela Produtos, onde fica o quadro da aprovação.
3. **Pendência e aviso.**
   - O administrador vê todas as aprovações em Pendências. O superior vê as de quem está abaixo dele.
   - O aviso (sino e e-mail) vai para o primeiro superior que abre Produtos; sem ele, para os administradores.
   - No Painel de SLA, o dono da pendência é esse superior; sem ele, fica "sem dono" (administrador).
4. **Enquanto aguarda,** o produto fica fora do catálogo, da vitrine, das novas solicitações e do Sankhya:
   - Nenhuma sincronização (`syncSoon` e a rotina de pendências do ERP pulam o produto).
   - "Restaurar" da lista não o ativa.
   - A caixa "Produto ativo" da ficha fica travada, e o servidor também recusa ativá-lo por ela.
   - O botão "+ Nova solicitação" da ficha some.
   - Fotos, medições e o resto da ficha podem ser completados normalmente.
5. **Aprovar.** O produto fica ativo (`approvalStatus = "approved"`) e segue para o Sankhya como qualquer produto novo. Quem pediu é avisado.
6. **Recusar.** Exige o motivo. O produto continua inativo (`approvalStatus = "rejected"`, com o motivo em `approvalNote`), e quem pediu é avisado com o motivo. Recusado não é pendência de ninguém.
7. **Reenviar.** Depois de corrigir, quem abre Produtos aperta "Reenviar para aprovação". O pedido volta para "pending", com quem reenviou como quem pediu (o superior dele aprova). A recusa anterior continua à vista de quem decide.
   - O **administrador** não reenvia: num produto recusado, ele vê "Aprovar produto" e aprova direto (D2). O superior não aprova um recusado; espera o reenvio.
8. **Nada é apagado.** Cada passo vai para a Auditoria: `product.create`, `product.approve`, `product.reject` e `product.approval.resubmit`.

## 3. O que não passa pela aprovação

Hoje, só o produto criado à mão pela equipe (a tela Novo produto e a ação curta antiga, que não tem mais botão), por quem não é administrador, passa pela aprovação. Ficam como estavam:

- A carga do Sankhya: o ERP é a origem do produto.
- A importação de planilha (CSV e ficha técnica).
- O produto que nasce da solicitação ao fornecedor (Booking): ele já tem a análise e a liberação dele (docs/SUPPLIER_REQUESTS.md).
- Os produtos de antes: `approvalStatus` vazio é "não passou pela aprovação".

Um produto aguardando aprovação que a carga do Sankhya ligue pelo SKU a um produto já existente lá deixa de aguardar se o ERP o ativar.

## 4. Decisões do dono (17/11/2026)

O pedido dizia "no painel Adm ou do superior". As leituras propostas foram conferidas pelo dono:

- **D1 (sim).** "Superior" é a cadeia inteira do "Responde a" (o direto e os acima), não só o direto. O aviso vai só para o direto.
- **D2 (não; mudou).** O administrador **não** passa pela aprovação: o produto que ele cria nasce ativo, e num recusado ele aprova direto (regras 1 e 7).
- **D3 (sim).** Quem aprova precisa abrir a tela Produtos (a aprovação é feita na ficha). Um superior sem essa tela não recebe a pendência; o administrador recebe.
- **D4 (sim).** Só o cadastro manual passa pela aprovação (seção 3).
- **D5 (sim).** Enquanto aguarda, o produto não vai para o Sankhya; vai ao ser aprovado.

## 5. Esquema (aditivo)

Colunas novas em `products`, todas opcionais:

- `approvalStatus`: pending, approved ou rejected.
- `approvalRequestedByUserId` e `approvalRequestedAt`.
- `approvalDecidedByUserId` e `approvalDecidedAt`.
- `approvalNote`.

Índice parcial `products_by_approval` (só onde `approvalStatus` não é nulo). Publicado no Supabase pela migração só aditiva (docs/SUPABASE.md, "Publicar o esquema").

Antes de o esquema chegar ao banco, a lista de Pendências ignora a consulta que falhar. Criar um produto pela tela nova mostra "esquema desatualizado".

## 6. Código

| Parte             | Arquivo                                                                                                                                                                      |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Regras puras      | `src/lib/product-approval.ts` (`awaitingApproval`, `pendingApproval`, `superiorsOf`, `canDecideApproval`)                                                                    |
| Serviço           | `src/lib/services/product-approval.ts` (criar, decidir, reenviar, quadro da ficha, pendências)                                                                               |
| Ações             | `createProductSheetAction` em `src/app/app/actions/catalog.ts`; `decideProductApprovalAction` e `resubmitProductApprovalAction` em `src/app/app/actions/product-approval.ts` |
| Telas             | `src/app/app/products/new/page.tsx`, `_components/approval-card.tsx` e `_components/product-form-cards.tsx`                                                                  |
| Pendências e menu | `src/lib/services/tasks.ts` (tipo `product_approve`), `src/lib/task-owner.ts` e `src/lib/flow.ts`                                                                            |
| Textos            | `src/i18n/modules/new-product.ts` (pt, en e zh)                                                                                                                              |

Testes:

- `tests/unit/product-approval.test.ts`: regras, pendências, travas, recusa, reenvio e aprovação.
- `tests/e2e/new-product.spec.ts`: da ficha em branco à aprovação, com recusa e reenvio.

## 7. Melhorias futuras

- Ação configurável "Aprovar produto novo" em Funções e acessos, para quem aprova além do superior (ex.: Gerente de produto).
- Aprovar ou recusar direto da lista de Pendências, sem abrir a ficha.
- Itens obrigatórios antes de pedir a aprovação (ex.: foto principal, NCM).
- Prazo (SLA) da aprovação, com o aviso de atraso.

## Ficha do produto em abas (dono, 29/11/2026)

A ficha do produto (`/app/products/<id>`) era uma página só, comprida, com os quadros recolhidos e o "Salvar" no meio. Primeira etapa da revisão pedida pelo dono:

- **Abas por tema** (`src/components/tab-panels.tsx`, painéis `data-tab-panel`): Cadastro (o formulário), Compra e fornecedores (fornecedores, variações, ficha de compra mestre e oportunidade de compra), Fotos e medições, Fiscal e certificações, Atributos e ciclo e, quando o produto passou pela tela Cadastrar produto, **Cadastro no Sankhya**. Trocar de aba não recarrega nem perde o digitado; a aba aberta é lembrada e um link com âncora abre a aba certa.
- **Quadros abertos** por padrão (`FoldSection defaultOpen`), também os do formulário.
- **Salvar numa barra fixa** no pé da tela, em qualquer tamanho de tela, dentro da aba Cadastro.
- **Cadastro no Sankhya** (`_components/sankhya-registration.tsx`): o CODPROD, o código Wellmix, o último envio e tudo o que foi gravado na tela Cadastrar produto, por seção e só o que tem valor; só consulta, com o atalho para a tela (só a Wellmix).
- **Saiu** o quadro "Sugestão por foto (IA)" desta tela (as sugestões gravadas continuam no banco).

Segunda etapa, à espera do dono: quais campos do formulário da ficha saem ou mudam (a lista está na resposta de 29/11/2026). Nenhum campo foi tirado ainda.

## Lista de produtos: uma informação por coluna (dono, 06/12/2026)

A tabela de Produtos (`/app/products`) segue o padrão de docs/FLOW_MENU.md ("Tabelas dos passos", regra 1): cada dado na sua coluna, "—" quando não há.

- **Seleção, Foto e Nome** primeiro e fixos na rolagem horizontal (`pinnedColumns`); a Categoria vem depois. O SKU fica em cinza embaixo do Nome, sem coluna própria (dono, 22/12/2026, padrão P17); a busca acha por ele.
- O Nome deixou de levar os selos: **Aprovação** (pendente ou recusado, `data-product-approval-badge`) e **Variações** (quantas, `data-product-variants`) têm colunas próprias.
- **Caixa master** virou **Qtd. caixa master** | **CBM (m³)**; **Material / cor** virou **Material** | **Cor**.
- **Fornecedor** só com o principal; os vinculados foram para **Outros fornecedores**, pelo nome (no lugar do "+N").
- "Abrir" pelo ícone padrão (`OpenLink`, `data-product-open`) no lugar do lápis, para a mesma ficha. O cabeçalho "SKU" (que saiu em 22/12/2026) passou para o i18n. A ordenação não mudou.
- **Ordem pelo cabeçalho no catálogo inteiro (dono, 06/12/2026):** clicar no cabeçalho ordena o catálogo filtrado inteiro (busca, Grupo e fornecedor), no servidor, antes de dividir em páginas (15, 25 ou 50 linhas, a escolha do aparelho), e não só a página. O endereço leva a ordem no formato das outras listas ordenadas no servidor (`?sort=coluna` crescente, `?sort=-coluna` decrescente; `&dir=desc` também vale), cada clique vai de crescente a decrescente e depois à ordem original, a página volta para 1 e a busca, os filtros, o seletor "Ordem" e a lista (excluídos, aguardando aprovação) ficam; a busca e o "Limpar" mantêm a ordem da coluna, e o seletor "Ordem" (nome ou mais recentes) desempata. Cabeçalho com a seta da ordem ativa (`SortTh` de `src/components/server-table.tsx`, `data-server-sort`/`data-table-sort`); a tabela não ordena mais só a página (`sortable={false}`). Colunas que ordenam: Nome, Aprovação, Categoria, Cód. do fornecedor, Grupo, Preço, MOQ, Qtd. caixa master, CBM, Material, Cor, Fornecedor, Origem e Ficha (completa, parcial, sem ficha; a ficha do catálogo filtrado só é lida com essa ordem, `productSheetStates` em `src/lib/services/product-sheet-state.ts`). Variações, Observações e Outros fornecedores não ordenam. **Preço** só para quem tem "Ver preço de compra": sem ela, o cabeçalho não aparece e `?sort=price` é ignorado (não dá para deduzir o preço pela ordem). Texto sem acento nem caixa e com número natural, número pelo valor (o preço pelo número, sem converter a moeda) e vazio ("—") sempre no fim, nas duas direções (`readProductSort`, `sortProductsBy` em `src/lib/services/product-list.ts`). O "Exportar" (CSV) sai na mesma ordem (seletor e coluna).

## Características na aba Cadastro (dono, 18/12/2026)

Na aba Cadastro da ficha, o quadro **Características** fica abaixo de "Fornecedores e negociação" (prop `features` do `ProductFormCards`, só na ficha; o Novo produto não muda), lido do Sankhya na hora e gravado lá pelo "Salvar ficha", só o que mudou. Regras em docs/PRODUCT_REGISTRATION.md, seção "Características na ficha do produto".
