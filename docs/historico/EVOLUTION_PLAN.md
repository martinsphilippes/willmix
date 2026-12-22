# Plano de evolução incremental

> **Histórico: não descreve o portal de hoje.** Diário das ondas de outubro e novembro, com a regra aditiva que deixou de valer em 21/12/2026. Hoje: CLAUDE.md, "Um caminho só, dados preservados".

> **Histórico.** A regra "aditivo sempre" deste documento foi substituída em 21/12/2026 pela regra "um caminho só, dados preservados" (CLAUDE.md, seção de mesmo nome; docs/LIMPEZA_GO_LIVE.md, D0). O que segue é o registro das etapas.

Regra desta etapa: **preservar → analisar → reaproveitar → complementar → integrar → testar**. Nada foi removido: telas, rotas, campos, tabelas e fluxos anteriores continuam iguais. Tudo aqui é aditivo e compatível com registros antigos (colunas novas são opcionais; registros antigos ficam com `null`).

## Classificação dos requisitos (Prioridade Agora)

| #   | Requisito                          | Situação encontrada                                                                                | Decisão                                                                                                                                                                     |
| --- | ---------------------------------- | -------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 8   | Sourcing / compras na China        | Não existia (o fluxo começava na solicitação)                                                      | **Novo**: `supplier_visits`, `sourcing_items`, `product_photos`, `measurements`; telas em `/app/sourcing`                                                                   |
| 9   | Experiência mobile para sourcing   | PWA/manifest já existia; formulários eram de mesa                                                  | **Ampliado**: formulários mobile-first, `PhotoInput` com câmera e compressão no aparelho                                                                                    |
| 10  | Histórico de visitas               | Não existia                                                                                        | **Novo**: `supplier_visits` (participantes, produtos encontrados, próxima visita, follow-up)                                                                                |
| 11  | Importação do sistema chinês       | Existia CSV direto para parceiros/produtos/linhas (`services/import.ts`), sem preview nem matching | **Ampliado**: `import_batches` com XLSX/CSV → mapeamento → preview → decisão por linha (criar/atualizar/ignorar). O CSV direto antigo continua funcionando                  |
| 12  | Ficha completa do produto          | `Product` tinha só nome, SKU, linha, especificação                                                 | **Ampliado**: 25 colunas opcionais (fornecedor, MOQ, preço, caixas, pesos, dimensões, CBM, material, cor, Pantone, fotos, origem, data da negociação). Sem segundo cadastro |
| 13  | Foto original como evidência       | Documentos já tinham versionamento; fotos eram só por requisito de pedido                          | **Novo**: `product_photos.kind` (original × commercial) com `derivedFromPhotoId`; a original nunca é substituída                                                            |
| 14  | Evidências de dimensões            | Não existia                                                                                        | **Novo**: `product_photos.kind` dimension_front/side/depth/height/scale/other. Sem LiDAR                                                                                    |
| 15  | Evidência de peso                  | Só requisito `weight` por pedido                                                                   | **Novo**: `measurements` (declarado × medido, unidade, foto, responsável, data)                                                                                             |
| 16  | Snapshot da negociação             | Pedido copiava só FOB e preço de venda                                                             | **Novo**: `purchase_snapshots` criado ao nascer o pedido; retroativo sob demanda (`ensureSnapshot`)                                                                         |
| 17  | Programação de compra              | Não existia                                                                                        | **Novo**: `purchase_schedules`, ligado a produto/cliente/pedido                                                                                                             |
| 18  | Container e CBM                    | Não existia                                                                                        | **Novo**: `containers` + `container_items`; tipos e capacidades em `settings.containerTypes` (nada fixo em 68 m³); cálculo determinístico em `src/lib/logistics/cbm.ts`     |
| 19  | Mix de produtos                    | —                                                                                                  | Vários itens por container; o mesmo cliente pode ter vários produtos                                                                                                        |
| 20  | Regra de consolidação              | —                                                                                                  | Documentada e codificada: clientes diferentes não são juntados automaticamente (`containerAllowMultiCustomer = false`)                                                      |
| 21  | Financeiro do fornecedor           | Conta corrente existia (`/app/account`) com pedidos, pagamentos, saldo e confirmação               | **Ampliado**: trilha visualizado/confirmado por pagamento, câmbio e comprovante na tabela                                                                                   |
| 22  | Confirmação de visualização        | Não existia (só `notifications.readAt`)                                                            | **Novo**: `acknowledgements` (viewed ≠ confirmed) para documentos e pagamentos                                                                                              |
| 23  | Inspeção cega                      | Fornecedor via o peso declarado; comparação só de peso                                             | **Ampliado**: inspetor informa só o encontrado; esperado vem do snapshot e fica oculto; requisitos extras opcionais na inspeção                                             |
| 24  | Comparação comprado × inspecionado | Só peso vs. preparação                                                                             | **Ampliado**: `inspection_results` com peso líquido/bruto, dimensões, CBM da caixa, caixas, material, cor; tolerâncias em settings                                          |
| 25  | Gates e fila de revisão            | Bloqueio de etapa + `blockReason` só para peso                                                     | **Novo**: `review_items` (esperado × encontrado, regra, responsável, ação) alimentado pela inspeção, preço zerado e container; tela `/app/reviews`                          |
| 26  | IA ≠ regra de negócio              | —                                                                                                  | Princípio registrado abaixo; nenhuma regra determinística usa IA                                                                                                            |
| 27  | Dashboard financeiro/operacional   | Control Tower tinha buckets por etapa; financeiro em `/app/finance`                                | **Ampliado**: `loadTowerTotals` reutiliza o financeiro (nenhuma segunda Control Tower)                                                                                      |
| 28  | Visão comercial                    | Não existia                                                                                        | **Novo, só com dados reais**: vendido × disponível por container = itens com pedido × sem pedido (volume)                                                                   |

## Classificação dos requisitos (Segunda Onda)

| #   | Requisito                                     | Situação encontrada                                             | Decisão                                                                                                                                                                                                                                                            |
| --- | --------------------------------------------- | --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 30  | NCM / tributação                              | Nenhum campo ou tabela                                          | **Novo**: `tax_classifications` (candidatas por heurística de palavras-chave, despachante, manual ou IA quando houver) com validação humana obrigatória; só a validada vai para `products.ncm` e para o snapshot. Rota `/app/products/[id]/tax` para o despachante |
| 31  | Integração mais profunda com o sistema chinês | Sem API, exportação estruturada ou webhook conhecidos           | **Desconsiderado por ora**: XLSX/CSV continua o método oficial (`docs/INTEGRATIONS.md` traz a lista do que verificar antes de automatizar). Nada de scraping                                                                                                       |
| 32  | Certificações e compliance                    | Nada além do checklist da linha                                 | **Novo**: `certifications` (produto ou fornecedor, documento, validade), `product_lines.requiredCertifications`; gate na criação do pedido (item de revisão + requisito `compliance_check`); certificação a vencer vira exceção na Control Tower                   |
| 33  | Pós-venda                                     | `CLOSED` era o fim                                              | **Novo, sem mudar `STAGE_KEYS`**: `after_sales` aberto ao concluir DELIVERED; pendência do cliente; Wellmix encerra                                                                                                                                                |
| 34  | Análise de oportunidade                       | Nenhuma                                                         | **Novo, determinístico**: faixas de preço (`products.priceTiers`) → custo marginal até a próxima faixa com fórmula exibida; espaço livre em container do cliente → caixas que cabem. Nada estimado por IA                                                          |
| 35  | Reposição                                     | Fluxo de solicitação já existia                                 | **Reutilizado**: `createFollowUpRequest` cria a solicitação (origem `replenishment`) a partir do pedido; nenhum segundo motor de compras                                                                                                                           |
| 36  | Nova proposta                                 | Idem                                                            | **Reutilizado**: mesma função com origem `proposal`; pré-preenchida com produto, quantidade e especificação                                                                                                                                                        |
| 37  | Histórico comercial                           | Financeiro e Control Tower existiam; nada por cliente × produto | **Novo**: `loadCommercialHistory` (compras, quantidade, custo, datas, frequência média, reposições, interesse em recompra); FOB só para a Wellmix                                                                                                                  |
| 38  | Sourcing sob demanda                          | Solicitação sem produto já era possível                         | **Ampliado**: origem `sourcing_demand` cria item de sourcing para o time na China; promovido, o produto volta à solicitação e a RFQ segue normal                                                                                                                   |

### Desconsiderado (já atendido ou fora desta onda)

- **Cadastro de fornecedor, produto, cliente, pedido, pagamento, documento, notificação**: já existem; foram ampliados, não recriados.
- **Workflow de pedidos e etapas**: preservado por inteiro; `STAGE_KEYS` não mudou (pós-venda virá como entidade própria, não como etapa nova, para não migrar pedidos abertos).
- **Aplicativo nativo**: o PWA responsivo resolve; fora do escopo.
- **Medição 3D/LiDAR**: estrutura preparada (`product_photos.kind`), sem implementação.
- **Motor automático de consolidação entre clientes**: proibido por regra de negócio.
- **Estoque/“disponível” fora de container**: não há dados; a visão comercial só calcula sobre itens de container sem pedido.
- **Segunda parcela do fornecedor, extrato por período, câmbio de referência**: continuam no `BACKLOG_FUTURO.md`.

## Classificação dos requisitos (Visão de Produto)

| #   | Requisito                   | Situação encontrada                                                     | Decisão                                                                                                                                                                                                                                                                                                 |
| --- | --------------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 40  | IA de cadastro por foto     | Fotos e ficha existiam; nenhuma sugestão automática                     | **Novo**: `ai_suggestions` + `src/lib/integrations/ai.ts` (modos `api` com `ANTHROPIC_API_KEY`, `mock` rotulado, `manual`). FOTO → ANÁLISE → SUGESTÃO → HUMANO CONFIRMA campo a campo → CADASTRO. Material e dados comerciais só entram se o operador escolher; preço/MOQ/dimensões nunca são sugeridos |
| 41  | Prompts por Product Line    | Nenhum prompt no sistema                                                | **Novo, centralizado**: `src/lib/ai/prompts.ts` (Prompt Base + Linha + Produto + Contexto) e `product_lines.prompts` (descrição, marketing, imagem, atributos exigidos, regras). Atributos exigidos são conferidos por código (`checkRequiredAttributes`), não por IA                                   |
| 42  | Marketing studio            | Fotos comerciais (`product_photos.kind = commercial`) existiam          | **Novo, alimentado pela ficha**: `marketing_kits` (conceito, slogan, descrição, campanha, cores, Pantone, prévias, arquivos finais); textos sugeridos por IA com confirmação; reutiliza documentos e fotos                                                                                              |
| 43  | Prévia do marketing         | Nenhuma                                                                 | **Novo**: prévias visíveis ao cliente a partir da oferta; arquivos finais só depois da liberação (`canViewKitDocument`)                                                                                                                                                                                 |
| 44  | Venda de kit de marketing   | Nenhuma                                                                 | **Novo, reutilizando `payments`**: preço por kit com padrão em `marketingKitDefaultPrice` (nada de R$ 200 fixo); compra cria pagamento `customer_in` (modo manual); Wellmix confirma e libera                                                                                                           |
| 45  | Plataforma multi-importador | Wellmix implícita em `WELLMIX_ROLES` e nas configurações globais        | **Preparado, sem virar SaaS**: `users.importerId` e `parties.importerId` (nulos = Wellmix), `importerName` nas configurações e estratégia registrada em `docs/ARQUITETURA.md`. Nenhum filtro mudou                                                                                                      |
| 46  | Cliente com ou sem RADAR    | Nenhum campo                                                            | **Novo**: `parties.operationMode` (importação própria, via trade, outra) + `radar`; o pedido copia a modalidade (`orders.operationMode`); importação própria sem RADAR abre item de revisão (`customer.radarMissing`). Cadastro antigo = "não informado", sem gate                                      |
| 47  | Ciclo contínuo              | Fluxo terminava no pedido; pós-venda e reposição vieram na Segunda Onda | **Ampliado**: `loadProductCycle` reúne sourcing → produto → solicitações → pedidos → pós-venda → reposição → kits por relacionamento; macrofluxo em `docs/SCOPE.md`                                                                                                                                     |
| 48  | Princípio de dados          | Produto já era a origem da ficha e do snapshot                          | **Reutilizado**: nada duplicado; kit, sugestão e ciclo apontam para o produto; snapshots continuam onde a história importa                                                                                                                                                                              |

## Implementado na Visão de Produto

- Esquema aditivo (34 tabelas): `ai_suggestions`, `marketing_kits`; `product_lines.prompts`; `parties.operationMode/radar/radarNotes/importerId`; `users.importerId`; `orders.operationMode`; `documents.kitId`; `payments.kitId`.
- `src/lib/ai/prompts.ts` (prompts centralizados, conferência determinística de atributos), `src/lib/integrations/ai.ts` (adaptador api/mock/manual), `services/ai-suggestions.ts`, `services/marketing.ts`, `services/operations.ts`, `services/product-cycle.ts`; gate de operação em `createOrderFromRequest`; acesso a arquivos de kit em `canAccessDocument`.
- Configurações: `aiMode`, `aiModel`, `marketingEnabled`, `marketingKitDefaultPrice`, `marketingKitCurrency`, `radarGateEnabled`, `importerName`.
- Actions em `src/app/app/actions/vision.ts`; 7 testes novos (29 no total).

### Busca de produto por foto ou link (nova solicitação)

- `/app/requests/new` ganhou "Encontrar o produto por foto ou link" (cliente e Wellmix). A foto dispara a busca sozinha; o link é lido com segurança (Open Graph e JSON-LD, sem endereços internos, tempo e tamanho limitados).
- Catálogo: mesma foto por impressão digital visual (dHash via `sharp`, sem IA; `documents.imageHash`), mesma foto do link, nome ou SKU parecido com o do link e, com IA, produto reconhecido na lista do catálogo. "Usar este produto" seleciona o item.
- Sem produto: cada campo (nome, descrição, especificação) recebe várias sugestões com a origem (link, catálogo, IA). "Nenhuma dessas" vem marcado; nada é preenchido sem a escolha da pessoa. Sem correspondência, "produto fora do catálogo" vem marcado.
- A foto enviada vira anexo da solicitação e o link vai para a observação. Registro em `product_lookups`. Serviços: `services/product-lookup.ts`, `services/image-hash.ts`, `integrations/link-preview.ts`.
- Reconhecer o mesmo produto em outra foto (ângulo, mão, fundo diferentes) é trabalho da IA: a foto do cliente e as fotos do catálogo (rotuladas com o id) vão juntas na mesma chamada, e só confiança média/alta vira correspondência. A impressão digital continua achando a mesma foto sem IA. Medido: descritores simples (cor, contorno) não separam o produto do fundo quando as fotos são tiradas no mesmo lugar; modelo local (CLIP) não cabe numa função da Vercel (motor de 536 MB).
- Relacionados: além do mesmo produto, a busca lista os cadastrados da mesma família (grupos da tabela de NCM: "iPhone" e "Celular" caem em smartphones) ou com palavra significativa em comum (plural tratado; cores e termos de anúncio ignorados). Sugestões de preenchimento vêm só do que parece ser o mesmo produto.
- Mercado Livre: link lido pela API oficial (`/items`, `/products`, `/categories`: título, fotos, marca, modelo, cor, categoria); a página só é lida se a API não responder, e título que é só o nome da loja ("Mercado Libre") não conta como produto. `MERCADOLIVRE_ACCESS_TOKEN` é opcional, para quando a API exigir autenticação.
- Limite: muitos marketplaces chineses bloqueiam a leitura automática do link (a tela avisa).
- Escolher um produto da Wellmix preenche nome, descrição e especificação com a ficha e mostra as fotos do cadastro (até 8; principal primeiro). O cliente abre só as fotos de produto ativo; uma original com versão comercial dá lugar a ela, e a original segue como evidência para a Wellmix (`catalogShowcasePhotos` e `canAccessDocument` em `services/documents.ts`). Fornecedor e fotos só de sourcing continuam fechados.

### Ficha de compra na Preparação (planilha COMPRAS)

- Nova tabela `purchase_sheets` (uma por pedido) com todos os campos da planilha: data, local, fornecedor, nº da loja em Yiwu, telefone, código do item na fábrica, FOB/EXW, moeda U$/RMB, preço, MOQ, peças por caixa master e inner, peso líquido e bruto por peça, CBM e medidas da caixa master, capacidade (ml), embalagem, cor/sortimento, material, função/energia, início da produção, programação em até 3 lotes, NCM, I.I., IPI e descrição para e-commerce.
- Calculado, não digitado (`services/purchase-sheet-calc.ts`): peças e CBM por lote, totais, containers (CBM ÷ capacidade do tipo escolhido em Configurações) e datas de saída (início da produção + intervalos acumulados). Conferido com os números da planilha.
- Tela `/app/orders/[id]/purchase-sheet`, pensada para o celular: rascunho pré-preenchido com o cadastro do produto, a cotação e o fornecedor; salvar a qualquer momento; fotos por tipo, várias por tipo (balança, régua, lado, outros ângulos, origem, prompt, cartão de visita), guardadas no pedido e nunca no catálogo do cliente.
- Checklist padrão da Preparação: só "Ficha de compra", que se conclui sozinha com os obrigatórios e as 2 fotos obrigatórias (balança e régua/medida com escala). Fotos: uma linha por tipo, verde com check quando enviada; escolher ou tirar a foto já envia (redução no aparelho em paralelo, envio em paralelo no servidor). Cada miniatura tem a lixeira (com confirmação) para quem pode enviar fotos: a foto sai da ficha e dos documentos do pedido, o arquivo é apagado e a exclusão fica na auditoria. O peso comparado na inspeção é o peso líquido por peça da ficha (pedidos antigos sem ficha usam o item "Peso (kg)"). Dieline, foto profissional, peso, foto na balança e etiqueta saíram do checklist a pedido: a ficha os substitui. O item "Ficha de compra" não aceita envio direto.
- Acesso: Wellmix e fornecedor do pedido editam; despachante do pedido edita só NCM/I.I./IPI; cliente nunca vê.
- Dados existentes: `npm run appwrite:purchase-sheet` (simulação; `-- --apply` grava) deixa só a ficha nas linhas com o checklist padrão antigo e, nos pedidos com Preparação em aberto, adiciona a ficha e remove os cinco itens antigos quando estão vazios. Item já enviado fica.
- Próximos passos: importar a planilha (.xlsx) direto na ficha, exportar a ficha em Excel, aplicar os dados conferidos na ficha do produto e gerar `purchase_schedules` a partir dos lotes.

### Sinal por Pix e comprovante do cliente

- Proposta aguardando sinal mostra "Pague com Pix": QR Code, Pix copia e cola com botão de copiar, recebedor, chave, valor e referência da solicitação (`WMX` + id). Código BR Code estático do Banco Central gerado no servidor (`services/pix.ts`, CRC16 conferido com o manual), sem banco: a confirmação continua manual.
- A chave (CPF, CNPJ, e-mail, celular +55 ou aleatória, validada no servidor) fica em Configurações (admin). Sem chave, ou com valor fora de BRL, a tela explica e não mostra Pix.
- Recebedor e cidade não aparecem mais na tela. São obrigatórios dentro do código, mas só informativos: quem paga vê, na confirmação do banco, o titular real da chave. O sistema usa o que já estiver salvo; se estiver vazio, usa o nome da importadora e "BRASIL" (`pixReceiver`).
- O cliente anexa o comprovante (foto ou PDF) na própria solicitação (`submitDownPaymentProofAction`; só o login que vê a solicitação, só aguardando sinal). O pagamento segue pendente, a Wellmix é avisada, vê o comprovante e confirma; a pendência sai do cliente e a da Wellmix diz que o comprovante chegou. Fornecedor não abre o comprovante.

### Pagamento ao fornecedor

- Na etapa "Pagamento ao fornecedor" o painel mostra o valor a pagar: FOB do pedido menos o que já foi registrado na mesma moeda (`services/supplier-payment.ts`).
- A confirmação de recebimento pelo fornecedor conclui a etapa inteira: o item "Pagamento ao fornecedor registrado" ainda pendente é marcado como concluído pela confirmação do fornecedor (valor `supplier_confirmed`, auditado). A Wellmix pode registrar o pagamento depois, para a conta corrente.
- Três ações de um clique: copiar os dados de transferência para o banco (beneficiário, banco, conta/IBAN, SWIFT, valor e referência `WELLMIX PO #N`, em inglês), pedir ao financeiro por e-mail (`mailto:`) ou pedir por WhatsApp (`wa.me`). Cada uma registra o pagamento como pendente, conclui o item "Pagamento ao fornecedor registrado" e avisa o fornecedor.
- O registro manual com valor, câmbio e comprovante continua, recolhido em "Já pagou?", e grava o pagamento como confirmado.
- O fornecedor confirma o recebimento também de pagamentos pendentes, o que fecha a etapa. Pendente não conta como pago na conta corrente.
- Dados bancários do fornecedor ficam no cadastro do parceiro (`bank*`, só para fornecedores). O e-mail e o WhatsApp do financeiro ficam em Configurações (admin).
- Aprovação automática na conta exige API de banco ou de pagamentos com credencial. Não há, então não foi simulada.
- **Fora do fluxo, pela condição do fornecedor** (substitui a etapa): a condição de pagamento é configurada no cadastro de cada fornecedor (parcelas em % do FOB, marco e dias) e copiada no pedido quando ele nasce. A etapa `SUPPLIER_PAYMENT` ficou sem requisitos e conclui sozinha, inclusive nos pedidos antigos (`OFF_FLOW_STAGES` no motor); o pedido vai da Preparação para a Embalagem. O pagamento mora em Gestão → Contas a pagar, no card "Pagamento ao fornecedor" do pedido e na "Previsão de pagamentos" da conta corrente do fornecedor (onde ele confirma o recebimento). As ações rápidas pagam a parcela da vez (referência `WELLMIX PO #N 1/2`) e recusam o clique duplo (`installment_changed`). Detalhes em `docs/WORKFLOW.md`.

### Nova medição na inspeção

- Reprovar a revisão da inspeção agora pede uma nova medição. As medidas e a foto na balança voltam a "reprovado" para o fornecedor reenviar, e a etapa fica em andamento. Os valores antigos continuam no item e na auditoria (`inspection.remeasure_requested`).
- A nova medição é comparada de novo:
  - divergente: bloqueia e reabre a revisão;
  - dentro da tolerância: fecha a revisão sozinha, e a etapa conclui quando os obrigatórios estiverem feitos.
- "Nova medição" (medidas e fotos) aparece enquanto a inspeção estiver aberta, bloqueada ou em andamento, e não só quando bloqueada. Isso destrava pedidos que ficaram parados depois de uma reprovação.

### Relatório da inspeção

- O card "Resultado da inspeção" (só Wellmix) agora é um relatório calculado na hora a partir dos itens da etapa (`services/inspection-report.ts`). Funciona também em pedidos que já passaram da inspeção e nos que não têm snapshot. Ele mostra:
  - o resultado: aprovada, aprovada com divergência aceita, divergente ou nova medição solicitada;
  - cada medida enviada com esperado × encontrado, tolerância e situação;
  - as fotos;
  - a decisão da revisão: quem, quando e a observação;
  - as divergências registradas, abertas e resolvidas, com quem resolveu;
  - a linha do tempo tirada da auditoria.
- Referência da comparação (`inspectionReference`): a ficha de compra vale primeiro para peso líquido e bruto, unidades por caixa, CBM e material. O snapshot completa as medidas da peça e a cor.
  - A comparação que bloqueia a etapa usa a mesma referência, então pedidos sem snapshot, mas com ficha, também são comparados.
  - A regra antiga de peso declarado fica só para pedidos sem ficha, para não abrir duas revisões do mesmo peso.
- O link para a fila de revisão só aparece quando há item aberto.

### SLA de resposta da cotação

- O antigo "Prazo desejado" da solicitação passa a ser o **prazo de resposta da Wellmix (SLA)**. O campo é o mesmo (`requests.deadline`), e ele já era o vencimento da tarefa da Wellmix e da Control Tower.
- A Wellmix define em Configurações quantos dias úteis tem para responder (`quoteSlaBusinessDays`, padrão 5, de 1 a 60). A conta usa dias de segunda a sexta, a partir de hoje no horário de Brasília, sem feriados (`src/lib/sla.ts`).
- O prazo é calculado no servidor (`createRequest`):
  - o cliente vê o prazo preenchido e não pode alterar, e qualquer data enviada por ele é ignorada;
  - a Wellmix vê o padrão e pode ajustar uma solicitação específica.
- Vale para nova solicitação e para recompra/nova proposta. Solicitações antigas ficam com o prazo que já tinham.

### Produto do catálogo e estoque na nova solicitação

- Ao escolher um produto existente, o quadro acima ("Produto ainda não está no catálogo") muda para um quadro verde marcado: "Produto do catálogo Wellmix". Ele traz um atalho para voltar a "fora do catálogo".
- O estoque vem de dados lançados (`availableStockByProduct` em `services/containers.ts`): itens de container sem pedido, em containers não encerrados.
  - Com estoque, o quadro diz "Em estoque na Wellmix". Só a Wellmix vê a quantidade e quanto está a caminho; o cliente vê apenas que há estoque.
  - Sem estoque, o quadro diz que a Wellmix cota com o fornecedor.
- Limite: não há baixa de estoque por venda fora de pedido. Containers encerrados saem da conta.

### Excluir solicitações (uma, várias ou todas)

- Na lista de solicitações há uma caixa em cada linha, "Selecionar todas" (no cabeçalho e na barra), "Excluir selecionadas (N)" e um botão de lixeira por linha. Toda exclusão pede confirmação antes.
- Excluir não apaga dados (`deleteRequests` em `services/requests.ts`):
  - a solicitação passa para `CANCELLED`, status que já existia;
  - as cotações em aberto (convidadas ou respondidas) são encerradas como `rejected`, e somem das pendências do fornecedor;
  - a ação fica na auditoria como `request.delete`.
- As excluídas saem da lista e ficam no filtro "Ver excluídas".
- Quem pode excluir: a Wellmix, qualquer solicitação; o cliente, só as dele (`canViewRequest`). Só vale para solicitação que ainda não virou pedido.
- Solicitação com pedido criado aparece com a caixa desabilitada, porque o pedido continua. Cancelar pedido é outra decisão: exige status novo de pedido e regras para pagamentos e containers.

### RFQ pela ficha de compra e valor ao cliente automático

- **Resposta da RFQ:** o fornecedor responde preenchendo a ficha de compra completa, a mesma da Preparação. Os campos obrigatórios estão em `SHEET_REQUIRED_FIELDS`; as fotos são opcionais nessa fase.
  - O formulário tem "Salvar rascunho" e "Enviar cotação". Só envia com a ficha completa, e o preço e a moeda da cotação vêm da ficha.
  - A Wellmix pode completar NCM, imposto de importação e IPI na ficha da cotação.
- **Onde a ficha fica:** a ficha da cotação fica em `purchase_sheets`, com `orderId` = id da cotação (`services/quote-sheet.ts`). Não há coluna nova: os ids são únicos entre tabelas. Ao confirmar o sinal, a ficha da cotação escolhida é copiada para o pedido, e a Preparação nasce preenchida, faltando só as fotos.
- **Componente compartilhado:** os campos da ficha viraram o componente `PurchaseSheetFields`, usado no pedido e na cotação.
- **Valor ao cliente:** na seleção do fornecedor, o valor vem calculado (`src/lib/pricing.ts`, funções puras):
  - FOB = preço da ficha × quantidade × câmbio;
  - mais o frete: o informado pelo transportador ou o estimado (CBM total × frete por CBM das Configurações);
  - mais o imposto de importação sobre o CIF e o IPI sobre CIF + II. Os percentuais vêm da ficha ou da classificação fiscal validada do produto;
  - mais a margem.
- **Margem facultativa:** vale a do cliente; se não houver, a da linha; se não houver, a geral. Tudo é editável em Configurações → Preço ao cliente.
- **Câmbio:** do dia, 1x por dia: PTAX do Banco Central, AwesomeAPI ou Banco Central Europeu, nessa ordem; o botão "Buscar" de Configurações força na hora e a tela mostra a fonte e o motivo de falhas (`docs/INTEGRATIONS.md`).
- **Edição e registro:**
  - a tela mostra a memória de cálculo e o que faltou (CBM, II, IPI, câmbio, frete);
  - o operador pode ajustar o valor;
  - o servidor refaz a conta e grava a memória na auditoria (`quote.select`).
- **Variação cambial:** se o câmbio mudou desde a proposta, a solicitação mostra a variação e o botão "Atualizar proposta com o câmbio de hoje" (`proposal.refresh`).
  - A atualização mantém margem, frete e um eventual ajuste manual, e o sinal acompanha o novo valor. O cliente é avisado.
  - Fica bloqueada depois que o cliente envia o comprovante do sinal.
- **Fora da conta:** PIS, COFINS, ICMS, seguro e despesas portuárias não entram no custo importado; ficam cobertos pela margem.

### Início do cliente

- O cliente entra em `/app/requests` (o `/app` redireciona). No topo: atalho grande para nova solicitação, "Precisa da sua ação" (sinal a pagar, recebimento a confirmar, compra a avaliar; só aparece quando há algo) e "Pedidos em andamento" (etapa, progresso, com quem está o próximo passo, prazo da etapa e chegada prevista do container quando informada). Abaixo, as solicitações.
- A página de pendências continua em `/app/tasks` (item "Pendências" do menu do cliente), com ajuda escrita para o cliente. Demais papéis não mudam. Serviço: `services/customer-home.ts`.

### Telas entregues na Visão de Produto

- `/app/lines`: "Prompts e regras (IA)" por linha (prompts de descrição, marketing e imagem; atributos exigidos; regras), com badges-resumo.
- `/app/products/[id]`: cards "Atributos exigidos pela linha" (conferência determinística: presente, faltando, manual), "Sugestão por foto (IA)" (foto escolhida, contexto, sugestão rotulada mock/api com modelo, prompt em auditoria; aplicação campo a campo com caixas desmarcadas, material e cor por escolha explícita, descarte com nota) e "Ciclo do produto" (sourcing de origem, solicitações, pedidos com pós-venda e recompra, kits, programações). `/app/sourcing/items/[id]`: a mesma sugestão por foto.
- `/app/marketing` (Wellmix: todos os kits com filtros; cliente: os seus a partir da oferta), `/app/marketing/new` (produto, cliente, preço padrão das configurações) e `/app/marketing/[id]` (studio: produto e imagens comerciais da ficha, textos do kit, sugestão de textos por IA confirmada, prévias, arquivos finais, linha do tempo prévia → oferta → compra → pagamento → liberação e ações por situação; cliente compra, acompanha e baixa depois da liberação).
- `/app/parties/[id]` (cliente): "Modalidade de operação" (importação própria, via trade, outra; RADAR; observações) com aviso quando importação própria sem RADAR; badge na lista de parceiros; pedido mostra a modalidade para Wellmix, cliente, despachante e jurídico.
- `/app/settings`: seção "IA, marketing e operação" com o modo efetivo da IA (api/mock/manual) sem expor a chave.

### Validação da Visão de Produto

Lint, typecheck, 29 testes unitários, E2E do caminho principal sobre o banco anterior à onda e sobre seed novo, build de produção, esquema publicado no Appwrite (aditivo); isolamento conferido no navegador pelos revisores com admin, operador, cliente, fornecedor, despachante, agência, armador, transportador e jurídico.

## Implementado na Segunda Onda

- Esquema aditivo publicado (32 tabelas): `tax_classifications`, `certifications`, `after_sales`; `products.ncm`/`priceTiers`; `product_lines.requiredCertifications`; `requests.origin`/`sourceOrderId`; `sourcing_items.requestId`/`priceTiers`; `purchase_snapshots.ncm`.
- Serviços: `taxes.ts`, `compliance.ts`, `after-sales.ts`, `history.ts`, `opportunities.ts`; `requests.ts` (`createFollowUpRequest`, sourcing sob demanda, gate de conformidade); `sourcing.ts` (promoção devolve o produto à solicitação); `tasks.ts` (pendências de pós-venda e de demanda); `control-tower.ts` (certificação a vencer); `engine.ts` (pós-venda ao concluir a entrega).
- Configurações: `afterSalesEnabled`, `complianceGateEnabled`, `certificationExpiryWarningDays`.
- Configurações expostas em `/app/settings` (seção "Conformidade e pós-venda").
- 7 testes novos (22 no total).

### Telas entregues na Segunda Onda

- `/app/products/[id]`: seções "Classificação fiscal (NCM)" (sugestão heurística por palavra-chave, candidatas manuais/do despachante, validar/rejeitar; só a validada vai para o produto), "Certificações e compliance" (exigido pela linha × válido, vencendo, documento, validar/vencer/rejeitar) e "Oportunidade" (faixas de preço editáveis e custo marginal até a próxima faixa, com a fórmula; containers do cliente com espaço).
- `/app/products/[id]/tax`: página só de classificação fiscal para Wellmix e despachante (sem preço, fornecedor ou cliente); o pedido linka para ela (Wellmix e despachante).
- `/app/lines`: certificações obrigatórias por linha (badges + formulário). `/app/parties/[id]` (fornecedor): certificações do fornecedor. `/app/account` (fornecedor): registra as próprias certificações, que entram pendentes.
- `/app/sourcing` e `/app/sourcing/items/[id]`: badge "Demanda de cliente" com link à solicitação, faixas de preço do item (copiadas na promoção), vínculo manual item ↔ solicitação em aberto sem produto.
- Pedido: card "Pós-venda" (cliente avalia: nota 1–5, experiência, problemas, custos percebidos, sugestões, interesse em repor; Wellmix vê e encerra), card "Comprar de novo / Nova proposta" (solicitação derivada pré-preenchida), badge de origem e link ao pedido de origem (só para quem pode abri-lo). `/app/requests/[id]` mostra a mesma origem.
- `/app/requests/new`: "produto fora do catálogo" cria a solicitação como sourcing sob demanda (item de sourcing + pendência da Wellmix).
- `/app/after-sales` (Wellmix): avaliações por situação, nota, problemas e interesse. `/app/history` (Wellmix filtra por cliente; cliente vê o seu): produto → compras → quantidade → custo (FOB só Wellmix) → frequência → reposição.
- Acesso a documentos: certificado (PDF) abre para o despachante e para o fornecedor dono do cadastro/produto; cliente e outros fornecedores não.

### Validação da Segunda Onda

Lint, typecheck, 22 testes unitários, E2E do caminho principal sobre o banco antigo (`.data-e2e` anterior à onda) e sobre seed novo, build de produção, esquema publicado no Appwrite (aditivo).

## Implementado na Prioridade Agora

- Esquema aditivo (`src/lib/db/schema.ts`): colunas novas em `parties`, `products`, `documents`; 12 tabelas novas; `PARTY_EXTRA_DEFAULTS`, `PRODUCT_EXTRA_DEFAULTS`, `DOCUMENT_EXTRA_DEFAULTS` para criar registros sem conhecer cada coluna nova.
- Camada de dados: coluna `json_large` (longtext) para planilhas; `appwrite-push` acrescenta valores a enums existentes e extensões ao bucket; `AppwriteStore.list` pagina (não trunca mais em 500) e traduz `id` nos filtros.
- Serviços: `sourcing.ts`, `import-batches.ts` (+ `xlsx.ts` sem dependências), `snapshots.ts`, `inspection.ts`, `reviews.ts`, `acknowledgements.ts`, `containers.ts`, `logistics/cbm.ts`; `control-tower.ts` ganhou totais e exceções de revisão.
- Motor: contexto `inspectionExtendedChecks`; hook de comparação após cada medida da inspeção; aprovação/liberação resolvem os itens de revisão; preço zerado gera item de revisão na criação do pedido.
- Configurações novas (`src/lib/settings.ts`): tolerâncias de dimensão/CBM/quantidade, `inspectionExtendedChecks`, `reviewOnZeroPrice`, `containerTypes`, `containerAllowMultiCustomer`, `containerMaxOccupancyPercent`.

### Telas entregues nesta onda

- `/app/sourcing` (itens e visitas), `/app/sourcing/visits/new|[id]`, `/app/sourcing/items/new|[id]`: mobile-first, câmera com compressão no aparelho, galeria por tipo de foto, medições, promoção a produto, descarte sem apagar.
- `/app/products/[id]` (ficha completa, fotos, medições, programação de compra → nova solicitação pré-preenchida); `/app/products` com colunas novas; `/app/parties/[id]` com contato/WeChat, visitas e produtos do fornecedor.
- `/app/import` (lote XLSX/CSV ao lado do CSV direto antigo) e `/app/import/[batchId]` (mapeamento → conferência → decisão → resumo).
- `/app/containers` e `/app/containers/[id]` (ocupação, peso, visão comercial, itens por pedido ou estoque, regra de consolidação); `/app/reviews` (fila com filtro e histórico); Control Tower com faixas Financeiro e Operação e visão comercial por container; `/app/settings` com as chaves novas.
- Pedido: snapshot da compra (Wellmix), resultado da inspeção, itens em revisão, nova medição (`?remeasure=1`), containers do pedido, trilha enviado → visualizado → confirmado em pagamentos e documentos; conta corrente com comprovante, câmbio e trilha.
- `src/app/app/error.tsx`: limite de erro amigável (papel sem acesso ou falha) em vez da tela padrão.

### Validação da onda

Lint, typecheck, 15 testes unitários, E2E do caminho principal sobre o banco antigo (registros sem as colunas novas) e sobre seed novo, build de produção, esquema publicado no Appwrite (`npm run appwrite:push`, aditivo).

## Cotação de frete pela companhia marítima

- Ao enviar a cotação com a ficha de compra, cada companhia marítima ativa recebe um pedido de frete (`freight_quotes`): notificação, pendência em "Minhas tarefas" e item "Fretes" no menu. Reenvio com carga diferente volta o pedido a pendente.
- A tela `/app/freight/[id]` mostra só a carga (quantidade, caixas, CBM, peso bruto, medidas, incoterm, origem, embalagem, container, início da produção, NCM). Preço, fornecedor e cliente não aparecem. Acesso: Wellmix ou a própria companhia (`canViewFreight`).
- O frete informado (o menor, convertido para reais pelo câmbio do dia) entra no custo importado: pré-preenche "Frete do transportador" na escolha do fornecedor. O operador pode digitar outro valor, que prevalece. Sem resposta, vale o frete por CBM.
- **Quem informa o frete é a companhia marítima** (decisão do dono, 10/11/2026; substitui o "operador pode digitar outro valor" do item acima): na escolha do fornecedor o frete marítimo é só leitura. Com a resposta da companhia marítima, mostra o valor dela como "fixado"; sem resposta, a conta segue com o frete estimado por CBM e a tela diz que é estimado. Um valor de frete enviado pelo formulário da escolha é ignorado no servidor. A Wellmix continua podendo registrar o frete em nome da companhia, na tela do pedido de frete (fica na auditoria). O pedido de frete agora sai sempre que a cotação é enviada (`answerQuote`): com a ficha, só com o preço confirmado (cotação que nasce do Booking) ou registrada pela Wellmix. Sem a ficha, a carga vem do cadastro (variação pedida > produto: peças por caixa master, CBM da caixa, peso bruto), a mesma regra do volume no valor ao cliente (`quoteCargo`); sem volume nem caixas em lugar nenhum, o pedido sai quando a ficha trouxer a carga.
- Escolher um fornecedor ou excluir a solicitação encerra os pedidos de frete das outras cotações.
- Tabela nova: precisa rodar o workflow "Publicar esquema Appwrite" (ver `docs/historico/APPWRITE.md`).
- Próximos passos possíveis: frete por mais de um modal (rodoviário no Brasil, despachante), validade do frete com alerta, comparação de companhias na própria tela.

## Ficha completa na RFQ; Preparação automática

- A resposta da RFQ exige a ficha inteira, como a Preparação: campos com *, 1º lote da programação e as fotos da balança e da régua (fotos da cotação: `product_photos.orderId` = id da cotação; documento sem pedido/solicitação, visível só à Wellmix e a quem enviou).
- Ao confirmar o sinal, ficha e fotos da cotação escolhida vão para o pedido (o documento passa a ser do pedido, visível aos parceiros).
- Ordem da ficha (pedido e RFQ): campos, fotos e, por último, o botão de salvar/enviar, que fica fora do `<form>` e aponta para ele pelo atributo `form` (o card de fotos tem formulários próprios). O React só leva nome/valor de botão que está dentro do formulário, por isso Enviar e Rascunho da RFQ têm ações próprias (`formAction`). Enviar ou excluir foto não navega (`runInPlace`): a página atualiza no lugar e o que foi digitado nos campos não se perde. Pedido na Preparação cuja ficha já está completa pela regra atual (ex.: a regra das fotos mudou depois de salvar) se conclui ao abrir o pedido, para quem pode preencher o requisito.
- Quando a Preparação começa (após "Pedido conferido"), se a ficha está completa os requisitos se cumprem na hora e a etapa se conclui sozinha (`syncPreparationFromSheet` no `activateStage`). Pedidos antigos ou cotações registradas sem ficha seguem com a Preparação normal, que mostra o que falta.

## Cancelamento de pedido; todas as fotos da ficha obrigatórias

- **Fotos da ficha:** as 5 fotos do produto (balança, régua, lateral, ângulos, original) são obrigatórias na RFQ e na Preparação (`REQUIRED_SHEET_PHOTOS`); requisitos do tipo foto são sempre obrigatórios. Foto de referência (prompt) e cartão de visita não são do fornecedor e saíram da ficha (`LEGACY_SHEET_PHOTO_KINDS`): a Wellmix cuida delas depois (catálogo/sourcing); fotos antigas desses tipos seguem visíveis e excluíveis na ficha, sem contar como obrigatórias.
- **Quem cancela:** só o administrador, em qualquer etapa (`cancelOrder`). Nada é apagado: o pedido passa a `CANCELLED` (novo valor de `orders.status`), guarda a etapa em que estava (`cancelStageKey`), motivo, observação, quem e quando; etapas não concluídas viram `cancelled` (novo valor de `stages.status`); o pedido sai dos containers e os fretes em aberto da solicitação são cancelados. Cliente, fornecedor e parceiros são avisados; com número no Sankhya, a Wellmix recebe o lembrete de cancelar lá. Pedido cancelado não avança: requisito, aprovação e desbloqueio são recusados.
- **Acerto financeiro:** texto livre (`cancelSettlement`), opcional no cancelamento e editável depois pelo admin; o portal não calcula devolução. Pedido cancelado sai de "a receber"/"a pagar", das listas abertas, da Control Tower, do compliance e das pendências de ERP; o histórico de pagamentos continua.
- **Pedido do cliente:** o cliente (o login solicitante) pede o cancelamento com motivo até o produto entrar em produção: etapas Pedido criado, Preparação ou Pagamento ao fornecedor e antes da data de início da produção da ficha. A Wellmix vê o alerta no pedido e recusa com resposta ou cancela (o pedido fica `approved`). Colunas novas em `orders`: `cancelledAt`, `cancelledByUserId`, `cancelReason`, `cancelNote`, `cancelSettlement`, `cancelStageKey`, `cancelRequestStatus`, `cancelRequestedAt`, `cancelRequestedByUserId`, `cancelRequestReason`, `cancelRequestResponse`.

## Programação de entregas na solicitação (lotes viram "programações")

- Na nova solicitação, cada produto tem "+ Programação de entregas": a quantidade é dividida em programações (1, 2, 3… até 6) com intervalo fixo (30, 45, 60 dias ou outro) a partir da 1ª data prevista; cada programação tem quantidade editável e data prevista calculada (1ª data + intervalo × (n − 1)); "+ Programação" acrescenta uma coluna; a quantidade da solicitação passa a ser a soma. Guardada em `requests.schedule` (JSON, coluna nova; `src/lib/workflow/request-schedule.ts`), mostrada na solicitação e na cotação (tabela: n, quantidade, previsão).
- A ficha de compra (cotação e pedido) nasce com essas programações: mesmo intervalo entre elas e, com peças por caixa conhecidas (ficha mestre ou produto), as caixas master de cada uma (arredondadas para cima). Na ficha, os "lotes" passaram a se chamar "Programação 1, 2, 3…" (até 6; linhas aparecem conforme o uso, com "+ Programação"), e cada linha mostra o pedido do cliente ("Pedido do cliente: 1.000 un em 20/11/2026") para o fornecedor bater as caixas com a entrega.
- Nada foi removido: `purchase_sheets.lots` continua o mesmo JSON (agora até 6 posições; registros antigos com 3 são completados com vazios).

## Ficha de compra mestre no cadastro do produto

- Cada produto do catálogo tem a sua **ficha de compra mestre**: a mesma ficha do pedido e da cotação (fornecedor, preço, MOQ, caixa, medidas, pesos, cor com Pantone, material, embalagem, NCM…), editada na tela do produto (card "Ficha de compra do produto (mestre)", com a conta ao vivo). Guardada em `purchase_sheets` com `orderId = id do produto` (um registro por produto; sem coluna nova) — `src/lib/services/product-sheet.ts`.
- **Pré-preenchimento**: cotação (RFQ) e ficha do pedido de um produto do catálogo nascem com os **dados do produto** da ficha mestre (caixa, medidas, pesos, embalagem, cor com Pantone, material, energia, NCM e impostos, container; datas e lotes são de cada compra). Os dados **comerciais** do fornecedor de referência (nome, loja, telefone, código na fábrica, incoterm, moeda, preço, MOQ, observações) ficam só na ficha mestre: nunca vão para a cotação de outro fornecedor (isolamento entre fornecedores). As **fotos do cadastro** (as 5 da ficha) contam como enviadas na cotação e no pedido ("Coberta pelo cadastro do produto"), sem copiar nem reapontar documentos: o arquivo continua só no catálogo, com o acesso de sempre. Ordem: ficha da cotação desta compra > pedido anterior com o mesmo fornecedor (a ficha mestre completa o que ela não tem) > ficha mestre > colunas do produto; ficha mestre com campo em branco mostra a coluna do produto. Só produto desconhecido pela Wellmix (ou sem ficha) exige preenchimento do zero.
- **Um dado, dois lugares**: preço, moeda, MOQ, caixa, medidas, pesos, cor e material também são colunas do produto (listas, precificação). Salvar a ficha mestre espelha nelas; salvar o produto pelo formulário espelha na ficha mestre. Nenhum campo foi removido.
- **Aprender com a compra**: na ficha de um pedido ou cotação, a Wellmix tem "Atualizar cadastro do produto com esta ficha" (copia os campos preenchidos, campo em branco não apaga o que a mestre já tem; fotos do cadastro sobem na tela do produto, porque documentos de pedido/cotação têm acesso próprio). Lista de produtos ganhou a coluna "Ficha mestre" (completa/parcial/—, só campos; as fotos aparecem à parte na tela do produto). Campos espelhados respeitam o tamanho das colunas do produto; o texto livre "pantone" só é trocado quando há cores escolhidas.
- **Bloco Fornecedor vem dos cadastros**: na ficha da cotação e do pedido (e no rascunho da mestre), "Local" vem da cidade do cadastro do fornecedor, "Nº da loja" de `parties.storeNumber` (coluna nova, editável na tela do parceiro, bloco Sourcing), "Telefone" do telefone do cadastro e "Código do item na fábrica" do "Código no fornecedor" do produto, só quando o produto é desse fornecedor (produto sem fornecedor não é de ninguém: nada entra nem sai dele pela ficha). O cadastro prevalece sobre ficha mestre e fichas anteriores, e uma ficha gravada com esses campos em branco mostra o valor do cadastro. Ao salvar a ficha da cotação ou do pedido, o que o cadastro não tinha é gravado nele (cidade, nº da loja, telefone no fornecedor; código no produto), sem sobrescrever nada; só Wellmix ou o próprio fornecedor; o nº da loja vai em separado para cidade e telefone entrarem antes de o esquema ser publicado. O card Fornecedor diz o que falta no cadastro e, para a Wellmix, tem atalhos "Completar cadastro do fornecedor/produto".
- **Sugestões de NCM na ficha**: abaixo do campo NCM da ficha (mestre no produto, cotação e pedido, para quem edita a alfândega) aparecem o NCM do cadastro do produto, as classificações validadas e sugeridas do card Tributos e as candidatas por palavra-chave × tabela fiscal, com II e IPI da tabela; "Usar" preenche NCM, II e IPI do formulário (`src/lib/services/ncm-suggestions.ts`, nada gravado até salvar a ficha). A classificação oficial continua no card Tributos.
- **Pantone no cadastro do produto**: o campo Pantone do produto virou o mesmo seletor da ficha (busca por número ou nome, amostra com RGB e hex, chips até 20), guardado em `products.colorPantones` (JSON, coluna nova); o texto `pantone` recebe os códigos e a Cor, se vazia, também. Produto antigo sem cores mostra as da ficha mestre; salvar o produto adota-as. Espelho nos dois sentidos com a ficha mestre (só quando há cores, para não apagar nada antes de a coluna existir); cotação e pedido de produto do catálogo nascem com as cores.
- **Cor pelo Pantone, na ordem natural**: nas fichas (pedido, cotação e mestre) o seletor "Cores Pantone" fica acima de "Cor / sortimento", e no cadastro do produto acima de "Cor". Cada cor escolhida entra na hora no texto da cor como "PANTONE <código>" (separado por " / ") e sai ao ser removida; o que a pessoa escreveu à mão (ex.: "BRANCO") fica, e o texto não passa do limite do campo (200 na ficha, 60 no produto) — `src/lib/pantone/color-text.ts`. Campo obrigatório que estava vermelho ("Preencha este campo") volta ao normal assim que é preenchido pelo Pantone, sem esperar salvar (`data-resolved` no `FieldRow`). A lista de cores fecha ao escolher (ela cobriria a Cor logo abaixo); clicar na busca abre de novo. No servidor continua a regra antiga: cor vazia com Pantone escolhido recebe os códigos.
- **Cabeçalho e menu limpos**: cabeçalho em duas faixas (marca e conta em cima, menu embaixo). Para a Wellmix, Control Tower, Pendências, Solicitações e Pedidos ficam à vista e as demais telas entram em três grupos (Operação, Cadastros, Gestão) com lista suspensa; o grupo fica destacado quando a tela atual está dentro dele. Nome, papel, e-mail e Sair ficam no menu do avatar; idioma e conta de demonstração seguem no cabeçalho; um sino mostra as notificações não lidas (a tela Notificações continua no menu). Listas e painel fecham ao escolher um item, com Esc (foco volta ao botão) e ao clicar fora; a lista perto da borda abre alinhada à direita; o painel do celular é modal (resto da página inerte) e fecha ao crescer a tela. Foco de teclado visível em branco no cabeçalho (regra global de foco passou para `@layer base`). No celular, um botão abre o painel com todo o menu, idioma, conta demo e Sair. Os outros papéis (poucas telas) continuam em linha. Modelo do menu em `src/lib/nav.ts` (testado): nenhuma tela saiu nem se repetiu.
- **Datas em ordem no pedido**: a previsão de chegada não pode ser antes da data de embarque, nem a previsão de entrega antes da chegada do navio; vale nos dois sentidos (mudar o embarque para depois da chegada é recusado). Regra no motor do workflow (`DATE_ORDER` em `engine.ts`), com `min`/`max` nos campos de data da tela do pedido e mensagens próprias.
- **Ficha organizada**: grade de 2 colunas na ficha do pedido e da cotação: Fornecedor | Produto (primeiro quem vende, depois o que se compra), Caixa e embalagem | Preço e condições, Programação de compra | Fotos (linhas finas, botão de adicionar junto do nome); Alfândega e E-commerce em largura total. O `<form>` da ficha é `display: contents` para os cards entrarem na grade sem aninhar os formulários das fotos. A tabela de programações começa com uma linha; "+ Programação" abre outra (até 6) e o × de cada linha a remove (as de baixo sobem).

## Programação da ficha ao vivo e sugestão para fechar o container

- Na ficha de compra, lotes, peças, CBM, datas de saída e containers passam a ser recalculados a cada tecla no navegador (`SheetSchedule`, `src/components/sheet-schedule.tsx`), com a **mesma função** do servidor (`planSheet`): peças por caixa, CBM da caixa, medidas, início da produção e container são lidos do próprio formulário; o servidor continua recalculando ao salvar (fonte da verdade). Nada muda nos campos nem nos nomes (`lot1Interval`, `lot1Cartons`…).
- **Fechar o container**: com 4,6 containers, a ficha mostra que o último está 60% ocupado, quantas caixas (e peças, e m³) faltam para fechar 5 sem passar, e quantas tirar para fechar em 4; os botões "Completar para 5" / "Reduzir para 4" aplicam o ajuste no último lote com caixas. Regra em `suggestContainerFill` (`purchase-sheet-calc.ts`): caixas inteiras, nunca acima do alvo (chega o mais perto possível por baixo); testes em `tests/unit/sheet-fill.test.ts`. O E2E confere a conta ao vivo e a sugestão.
- **Fechar o container para cima e para baixo, a qualquer momento**: a sugestão mostra sempre as duas direções quando dá — "Aumentar para K: +N caixas" (o próximo container em que cabe pelo menos uma caixa inteira; caixa maior que a sobra do último pula para o seguinte) e "Reduzir para L: −M caixas" (o container inteiro de baixo, sem zerar a programação) — também quando já fecha exato (5 → 6 ou 4). Tirar caixas começa pela última programação e sobe; pôr vai na última com caixas (`spreadCartons`). Aviso na hora quando o CBM da caixa master é improvável (≥ 1 m³, ou mais que o dobro/metade da medida da caixa): "0,050" digitado como "50" virava 40 containers.
- **Quantidade do pedido segue as caixas** (caixas × peças por caixa master, `sheetTotalPieces`): na cotação, o valor ao cliente é calculado com as peças da programação (sem programação, a quantidade pedida); ao escolher a cotação, a solicitação passa a essa quantidade (auditoria `request.quantity_from_sheet`) e o pedido nasce com ela; na ficha do pedido, quando a **Wellmix** salva com outras caixas (até a embalagem, antes da inspeção), o item do pedido muda de quantidade e FOB e valor ao cliente acompanham pelo preço por unidade (que não muda), com auditoria `order.quantity_from_sheet` e aviso ao cliente. O fornecedor que muda as caixas na ficha do pedido não altera o valor do cliente: a Wellmix é avisada (uma vez por mudança) e confirma ao salvar. Só vale para unidade em peças (un, pç, pcs, peças, 个…; "cx" ou "kg" ficam como pedidos, `isPiecesUnit`). Fornecedor já pago: nada muda sozinho, abre item de revisão `order.quantity_after_payment` para o acerto à mão. Pedido no Sankhya ou com caixas em container: a Wellmix é avisada para atualizar lá. O frete pedido à companhia marítima usa a mesma carga do preço (`quotedQuantity`), e a escolha da cotação confere que a quantidade é a da conta que a Wellmix viu (`pricedQuantity`; mudou no meio, `sheet_changed` pede para refazer). A ficha mostra ao vivo "Quantidade do pedido: 3.000 → 2.750 un (−250)". O sinal já pago não muda; o saldo segue o novo valor.
- **A ficha nunca perde o que foi digitado**: (1) números como as pessoas digitam, iguais no navegador e no servidor (`src/lib/number-input.ts`): "1.000" e "1,000" caixas = 1000, "1.234,56" = "1,234.56", "0,050" = 0,05, unidade no fim ignorada ("0,4 kg", "24 pcs", "24个", "45 dias"); antes, "1.000" no MOQ virava 1 e "1.000,00" derrubava o envio; (2) campo que não dá para ler não derruba mais o envio: fica de fora, o resto é salvo e a tela aponta o campo com link (`?error=invalid_fields&fields=…`, leitura em `src/app/app/actions/sheet-form.ts`); NCM aceita espaço e traço; (3) rede de segurança no navegador (`FormDraftGuard`): o que se digita fica guardado nesta aba e, se o envio falhar por qualquer motivo, os campos voltam preenchidos (o React reinicia o formulário ao fim do envio, o que antes fazia a tela voltar em branco). Sai o bloqueio `pattern` dos campos numéricos, que impedia enviar "1.000" ou "0,4 kg". Vale para as fichas da cotação, do pedido e mestre do produto.
- **Cadastro do produto acompanha a ficha** (`completeMasterFromSheet`): a cotação não mexe no cadastro (a ficha mestre preenche as cotações de todos os fornecedores, e os dados de um concorrente não podem aparecer para outro na mesma RFQ); pedido criado e ficha do pedido salva pela Wellmix atualizam a ficha mestre com a compra de verdade; o fornecedor do pedido, ao salvar a ficha, só completa o que falta (do fornecedor principal, ou de produto sem principal; de outro fornecedor, só completa); dados comerciais (preço, MOQ, código) só do fornecedor principal. Produto fora do catálogo: na ficha do pedido, "Cadastrar no catálogo" (escolhendo a linha) cria o produto com o fornecedor do pedido como principal e a ficha como mestre, e solicitação, item e ficha passam a apontar para ele (`registerProductFromOrderSheet`). A próxima cotação/pedido do produto já nasce preenchida pela ficha mestre.
- **Revisão da ficha e do cadastro (correções)**: (1) a ficha mestre criada pela compra nasce com o que o produto já tinha (antes nascia só com os campos que mudaram e escondia caixa, pesos, material e NCM do cadastro na próxima cotação); fichas mestre já gravadas assim mostram e usam as colunas do produto no que estiver em branco; (2) salvar a ficha de um pedido leva ao cadastro só o que mudou naquele salvamento, e pedido encerrado ou cancelado não mexe no cadastro (salvar o NCM de um pedido antigo desfazia preço, MOQ e caixa atualizados depois); a auditoria da ficha mestre guarda antes e depois de cada campo; (3) cotação já decidida (escolhida ou recusada) e sem ficha salva não mostra o cadastro do produto, que pode já ter os dados da compra com o vencedor; (4) cadastrar produto pela ficha do pedido usa um id fixo por pedido (clique duplo ou dois usuários não criam dois produtos) e, se a cópia da ficha falhar, o erro aparece e uma nova tentativa refaz; (5) NCM vai para o produto só com 8 dígitos ("9503.00.21"). Testes em `tests/unit/sheet-to-product.test.ts`.
- **Quantidade depois de pagar o fornecedor**: com pagamento ao fornecedor registrado, a ficha não muda o pedido sozinha e diz isso na hora ("salvar não muda o pedido"); a Wellmix confere o acerto e usa **"Aplicar a quantidade"** na ficha (quantidade, FOB e valor ao cliente pelas caixas, auditoria com `afterPayment`, cliente avisado, revisão resolvida). A revisão `order.quantity_after_payment` abre uma vez por mudança (salvar outro campo não a reabre) e tem nome em pt/en/zh na fila. Unidades contadas por conjunto (kit, jogo, par, set, peça(s), unidade(s), 套, 双…) acompanham as caixas como "un"; "cx" e "kg" não. Cotação já respondida: mudar as caixas na ficha (rascunho) pede o frete de novo à companhia marítima com a carga nova.
- **Rede de segurança da ficha, versão 2** (`FormDraftGuard`): o que mudou é guardado **no momento de qualquer envio da página** (inclusive de outro formulário: foto, cadastro, produto) e inclui os campos fora do `<form>` (prazo e condições da cotação), as linhas novas da programação, o que os botões Completar/Reduzir/Gerar mudaram e as cores Pantone. Volta quando a ficha não foi salva com sucesso (erro, campo ilegível, sessão expirada e novo login, outro formulário enviado), com aviso e "Descartar e ver o que está salvo". Só o que esta aba enviou, do mesmo usuário, há menos de 30 minutos (rascunho antigo ou de outra pessoa não aparece). Números: unidade no fim só se for conhecida (kg, pcs, cx, m³, dias, %, moeda…) (também compostas, como "50 pcs/ctn", "50件/箱", "0,4 kg/pc", e contadores chineses 片/张/条/瓶/包/盒/袋, "30日"); "2 mil", "10k", "1万" e "5OO" são apontados em vez de virar 2, 10, 1 e 5; capacidade em ml é inteira ("1.000 ml" = 1000); programação ou peças por caixa ilegível: nenhum dos dois muda (a quantidade do pedido não muda pela metade).
- **Erro de campo diz qual campo**: "Algum campo tem valor inválido" vinha sem dizer qual. Agora o valor recusado volta com o nome do campo (`?fields=`) e cotação, ficha do pedido, pedido, produto, solicitação e frete mostram "Confira o valor de: <rótulo>", com borda vermelha no campo e um clique que leva até ele (abre o bloco fechado, se for o caso). Na cotação, Enter num campo ia para "Enviar cotação" (o botão padrão do formulário) e, sem o prazo de produção, voltava com o aviso genérico: Enter agora vai para o próximo campo, e enviar sem prazo coloca "Prazo de produção (dias)" no "falta preencher" com link ("30 dias" vale 30). Prazo e condições têm os mesmos limites na solicitação e na cotação; campos de texto do produto limitam o tamanho no navegador; valor em dinheiro "1.000" (pt-BR, até 2 casas) é mil, não 1; frete aceita "1.250,00".
- **Especificação do produto se monta sozinha** (`src/lib/product-spec.ts`): com os dados do cadastro (material, cor e Pantone, medidas, peso por unidade, caixa master com peças, caixa interna, medidas e CBM) e da ficha mestre (embalagem, capacidade, energia), uma informação por linha ("Material: Aço inox 304", "Caixa master: 24 peças · 6 por caixa interna · 60 × 40 × 30 cm · 0,072 m³"); texto todo em maiúsculas vira frase, siglas (PVC, ABS, LED…) e "PANTONE <código>" ficam. Só dados do produto: nada comercial (preço, MOQ, fornecedor, código), porque a especificação vai para a solicitação, a cotação de qualquer fornecedor, a IA de NCM e o marketing. Na tela do produto, o campo acompanha ao vivo o que se preenche até ser editado à mão ("Texto editado à mão" + "Montar de novo com os dados do produto"); vazio ou ainda automático, o servidor monta ao salvar e atualiza quando a ficha mestre, a ficha do pedido ou o cadastro pela ficha mudam os dados (texto escrito à mão nunca muda; comparação com o texto automático dos dados de antes, sem coluna nova). Texto em português (é o do catálogo).
- **Fotos do produto sem o envio avulso**: a pedido do usuário, sai do card Fotos o quadro "Adicionar fotos" com tipo e legenda (confuso: a miniatura parecia salva antes do segundo botão, e repetia a lista acima). O card fica com a lista das 5 fotos da ficha mestre (cada tipo com o próprio botão, salva na hora) e a galeria com as fotos já enviadas (abrir, foto principal). Fotos antigas, a ação `addProductPhotosAction` (usada pela lista) e os tipos de foto continuam; fotos comerciais seguem vindo do sourcing.
- **Ficha sem conta à mão**: (1) **Total de caixas** do atalho "Gerar programação" vem calculado (`cartonTotalFor`): as programações de hoje; senão a programação pedida pelo cliente (cada uma arredondada para cima); senão a quantidade pedida (item do pedido ou solicitação, `targetQuantity`) ÷ peças por caixa master, para cima. Só quando a unidade conta peças ("100 cx" e "50 kg" ficam sem conta). A conta aparece embaixo ("5.000 un ÷ 48 por caixa = 105 caixas; as caixas fecham 5.040 peças, 40 a mais"), acompanha a ficha enquanto o painel está aberto e, faltando "Peças por caixa master", o painel diz e leva até o campo; total digitado à mão deixa de acompanhar e um link volta ao calculado. (2) **CBM da caixa master pelas medidas** (C × L × A ÷ 1.000.000, 4 casas, como no cadastro do produto): com as três medidas o campo mostra o calculado e não se digita (fica abaixo das medidas); faltando alguma, digita-se. O servidor grava o mesmo (`withBoxCbm` em `saveSheet`, `saveQuoteSheet` e na ficha mestre, com a medida que não veio no envio tirada da ficha; `parseSheet` não recusa um CBM ilegível quando há medidas). Fichas antigas com CBM diferente das medidas passam a valer o das medidas no próximo salvamento. O aviso "CBM muito alto" com medidas diz para conferir as medidas (provável mm em vez de cm). (3) **"Preencha este campo" some ao preencher** (`MissingLive`, no layout): a linha em vermelho deixa de ser pendente assim que o campo tem valor e volta se ficar vazio; no aviso "Faltam: …" o item fica riscado até salvar (Programação 1 também). Linha com regra própria marca `data-resolve-self` (cor com Pantone).
- **Depois de enviar a cotação, o próximo passo**: o fornecedor que envia a ficha vai para as Pendências (`/app?sent=<cotação>`), com a confirmação no topo: "Cotação enviada. Aguarde a decisão da Wellmix.", produto, nº da solicitação, preço e prazo; o lembrete de que dá para corrigir e reenviar até a decisão; o botão "Responder a próxima: …" (a próxima RFQ pelo prazo) ou "Nenhuma outra cotação esperando resposta"; e "Ver a cotação enviada". O resumo só aparece para a própria cotação respondida (`sentQuoteView` confere `canViewQuote`); o rascunho guardado da ficha enviada é apagado (`ClearDraft`). A Wellmix, quando envia em nome do fornecedor, continua na cotação.
- **Revisão da ficha sem conta à mão (correções)**: (1) completar o cadastro pela ficha (modo "completar", de fornecedor que não é o principal ou ficha do pedido salva pelo fornecedor) trata a caixa como um grupo: se o cadastro já tem CBM ou alguma medida, a ficha não mexe em nenhuma delas (antes, medidas novas recalculavam e trocavam o CBM do produto, ou misturavam medidas de duas caixas); adotar (Wellmix, principal) troca a caixa inteira. (2) Medidas que dão menos de 0,0001 m³ (digitadas em metros) não viram CBM 0: vale o CBM informado (`cbmFromDimensions` devolve nulo). (3) Ficha que abre com medidas e sem CBM salvo (pré-preenchida pelo cadastro, ou antiga) não fica com "Preencha este campo" no CBM já calculado; o aviso de vazio confere de novo a cada tela e a cada volta de envio. (4) A volta do rascunho mantém o CBM digitado quando o rascunho também apagou uma medida. (5) "Usar o calculado" deixa o foco no total. (6) Quem só lê a ficha vê o CBM salvo (e "Pelas medidas: …" se for outro) e não recebe instrução para preencher; quem edita, com CBM salvo diferente das medidas, vê "Salvo hoje: … ao salvar, vale o das medidas".
- **Caixa inner, embalagem e medidas na ficha** (`src/lib/carton.ts`, `src/components/carton-hints.tsx`; ficha de compra, ficha mestre, cadastro do produto e item do sourcing): (1) **Peças por caixa inner** ganha opções em um toque com os números que fecham a master (os divisores de 1 até master − 1; com 10 na master: 1, 2 e 5; master com muitos divisores mostra o 1 e os 11 maiores) e **"Sem caixa inner"**, gravado como **0** (vazio continua "não informado"); embaixo, a conferência ao vivo: "5 caixas inner × 2 = 10 peças por master", "10 peças não dividem em caixas inner de 3 (sobram 1)", inner maior que a master, ou igual à master (= sem inner). Só aviso: nada bloqueia o envio. (2) **Embalagem**: tipos comuns em um toque, no termo das fábricas (COLOR BOX, WHITE BOX, BROWN BOX, GIFT BOX, PVC BOX, BLISTER, OPP BAG, PE BAG; nome traduzido na dica), e aviso quando o texto é só uma cor ("preto", "black", "黑色"). (3) **Caixa master grande demais**: aviso junto das medidas a partir de 120 cm num lado ou 0,4 m³ por caixa (antes só a partir de 1 m³, na programação), com quantas caixas cabem no container escolhido ("200 × 30 × 100 cm dá 0,6 m³ … num 40HC cabem só ~113 caixas"). (4) Inspeção: referência 0 ("Sem caixa inner") bate com 0 encontrado e diverge de caixas inner encontradas (antes, referência 0 nunca batia); inner igual à master vale como sem inner dos dois lados (do lado encontrado, contra a master encontrada, se medida), no portão e no relatório (`compareReferenceMeasure`); sem tolerância com referência 0; revisão e bloqueio dizem "0 (sem caixa inner)"; o resumo "Comprado" e a tabela da inspeção mostram "Sem caixa inner" em vez de 0.
- **Botões de arquivo e foto no iPad/iPhone** (`FileAutoInput`, `PhotoInput`): o campo de arquivo ficava escondido (`sr-only`) dentro de um `<label>` e o toque no rótulo não abria o seletor no Safari do iPad/iPhone ("Escolher arquivo" da arte da embalagem). Agora o próprio campo de arquivo, invisível (`opacity-0`), cobre o botão inteiro: o toque cai direto nele, sem depender do rótulo. Vale para todos os anexos de requisitos e todos os botões de foto. O E2E confere que o ponto tocado no botão é o campo de arquivo e envia a arte pelo seletor.
- **Requisito de arquivo aceita foto ou arquivo** (`RequirementForm`): a arte da embalagem e os demais anexos do checklist (BL, documentos, comprovantes) mostram dois botões lado a lado (empilhados e com a largura da tela no celular): "Tirar ou escolher foto", com a mesma lógica da foto do produto (`PhotoInput`: câmera ou galeria, reduzida no aparelho, até 2400 px para continuar legível, envio automático e, se ainda grande, envio direto ao armazenamento com `uploadedPhotoId`), e "Escolher arquivo" (PDF, AI, CDR, PSD, ZIP…, sem redução). `submitRequirementAction` aceita `uploadedPhotoId` (só imagem vira documento).
- **Datas do embarque em ordem** (`DATE_ORDER` em `engine.ts`, `BoundedDateInput`): a previsão de chegada só aceita data depois de a data de embarque ser enviada (regra `first`: no servidor, `ship_date_first`; na tela, "Aguardando a data de embarque" no lugar do campo) e nunca antes dela. O calendário recebe `min`/`max` das outras datas do pedido; digitada fora do limite, a data mostra o aviso na hora ("A previsão de chegada não pode ser antes da data de embarque (21/10/2026).") e o navegador bloqueia o envio (`setCustomValidity`); o servidor confere de novo nos dois sentidos, como antes. Evita o beco sem saída de uma chegada enviada antes do embarque, que depois recusava a data de embarque real.
- **Datas em ordem (correções da revisão)**: pedido de antes da regra com a chegada já enviada e o embarque pendente não trava mais: o embarque real vale e a chegada volta a ser pedida (status pendente, nota "Refazer…", auditoria `requirement.reopen`); a data de embarque não recebe limite máximo nesse caso. Container: chegada prevista (ETA) nunca antes da saída prevista (ETD), ao criar e ao editar (`eta_before_etd`). Aviso de data com a pontuação de cada língua (`orders.error.boundWithDate`).
- **Margem com câmbio estimado e efeito do câmbio desde a venda** (`finance.ts`, `finance-fx-text.ts`; tela Financeiro e card Financeiro do pedido): "câmbio pendente" agora só aparece quando não há câmbio nenhum. O que já foi pago ao fornecedor usa o câmbio real informado em cada pagamento; o que falta pagar (ou tudo, antes do primeiro pagamento) é estimado pelo câmbio do dia (PTAX; sem ele, o último, o manual ou a média já paga). Custo e margem estimados levam "~" e o câmbio usado fica à vista ("~5,4000 · câmbio de 17/10", "real (pagamentos)" + "saldo a ~5,4000"); a margem consolidada diz quantos pedidos estão estimados. Com o câmbio da venda (gravado na proposta: seleção ou atualização), a margem mostra também "câmbio desde a venda: −R$ 400,00" (vermelho perda, verde ganho) e o total no topo. Pedido cancelado e venda na mesma moeda do FOB ficam fora do efeito. A Control Tower continua sem buscar câmbio (só totais).
- **Margem com câmbio (correções da revisão)**: o câmbio de um pagamento ao fornecedor é **R$ por 1 unidade da moeda do pagamento** (como a PTAX; o campo diz isso). O custo é feito em reais e levado à moeda da venda no fim (venda fora de reais fica estimada, com "reais → US$ a ~5,4000"). Pagamento em outra moeda que não a do FOB não soma mais como se fosse a do FOB: fica fora de "pago"/"a pagar" (como na conta corrente do fornecedor), aparece à parte ("+ ¥ 3.600,00") e abate o FOB pelo câmbio do dia, estimado; sem câmbio do dia, "câmbio pendente". Pago sem câmbio aparece como tal ("pago sem câmbio: US$ 700,00 a ~5,4000 — informe o câmbio"), não como saldo. O efeito do câmbio desde a venda compara as mesmas unidades do FOB que entraram no custo (pagamento a mais ou FOB reduzido depois de pago não viram "perda de câmbio"), leva "~" quando o custo é estimado, some quando é zero e usa o câmbio médio do custo na dica. Pedido cancelado só conta o que foi pago (sem custo estimado nem margem). Percentual da margem com "~"; fontes do câmbio sem parênteses dentro de parênteses (e com os do chinês). A tela do pedido não busca câmbio nem lê a auditoria para o cliente (`loadOrderFinance(order, { estimate })`).
- **Limpar dados de teste (Configurações → Limpar dados de teste, só admin)** (`data-reset.ts`, `/app/settings/reset`): apaga as vendas de teste para recomeçar os testes: solicitações, cotações, pedidos (etapas, requisitos, itens, fichas de pedido e cotação, snapshots), pagamentos, containers, inspeções, revisões, pós-venda, fretes, multas, documentos de venda com os arquivos, notificações, sugestões da IA, kits de marketing e o histórico (auditoria) do que saiu; a numeração de solicitações e pedidos recomeça do #1. Fica: catálogo de produtos (fichas mestres, fotos, fornecedores do produto, certificações, NCM), sourcing, programações de compra, clientes, fornecedores, usuários, linhas, configurações e tabela fiscal; o que fica e apontava para uma venda perde só a ligação (foto do produto tirada num pedido, item de sourcing pedido por uma solicitação, programação que virou pedido volta a planejada, histórico de cotações do fornecedor do produto). A tela mostra antes quanto de cada tipo sai e pede a palavra APAGAR; o servidor confere papel e palavra de novo e registra `data.reset` na auditoria. Pode ser rodada de novo (se parar no meio, continua). Decisão do dono: apagar só as vendas; o botão fica para próximas rodadas de teste e sai quando o sistema entrar em uso real.
- **Correções da revisão dos PRs 97/98**: aplicar material ou cor da IA grava na ficha mestre só esses dois campos (antes copiava o cadastro inteiro do produto, cujas colunas são mais curtas: cortava cores Pantone da ficha, voltava um NCM antigo e cortava o material). O rascunho dos formulários não guarda a especificação automática (era devolvida como texto digitado e virava "manual" com texto velho) e passa a guardar caixas de marcar ("Ativo" desmarcado e não salvo não volta sozinho a marcado quando o formulário é refeito). Item de sourcing salvo volta com `?saved=1` (sem aviso falso de rascunho devolvido). Categoria e descrição da sugestão, quando editadas, já marcam o "Aplicar". Câmbio de pagamento já salvo pode ser corrigido ("Corrigir câmbio", auditado); câmbio inválido mostra mensagem própria; o histórico da conta corrente nomeia `payment.fx`. Pedido cancelado com venda e FOB na mesma moeda conta também o pago em outra moeda (convertido, estimado).
- **Sugestão da IA: resultado onde a pessoa está**: depois de "Aplicar selecionados", aviso verde na própria seção da IA ("Sugestão aplicada: … já aparecem no cadastro, no alto da página"); erro de pedir, aplicar ou descartar uma sugestão aparece na própria seção (`?from=ai#ai`), não só no topo da página, longe de quem está lá embaixo. O histórico mostra os campos aplicados no idioma da tela (antes "category, material").
- **Vitrine do cliente (Explorar) com carrinho** (`catalog-explore.ts`, `catalog-price-calc.ts`, `cart.ts`, `actions/cart.ts`, `explore-ui.tsx`, `/app/explore`, `/app/explore/[id]`, `/app/explore/cart`; tabela `cart_items`): a tela principal do cliente deixou de ser a lista de solicitações e virou uma vitrine no estilo das lojas (Mercado Livre/JoomPro): busca sem acento, categorias pelas linhas de produto, ordem (relevantes, menor/maior preço, novidades), cards com foto, preço estimado em R$ por unidade, pedido mínimo, selos "Pronta entrega" (estoque) e "Você já comprou" e a quantidade no próprio card (−, digitar, +, a partir do pedido mínimo) com "Adicionar N un" acompanhando a quantidade, sem precisar abrir o produto. Página do produto com galeria, preço por quantidade (faixas negociadas), quantidade com −/+ de um em um e caixa para digitar o total (começa no pedido mínimo e não desce dele: o − trava no mínimo e um valor menor digitado volta ao mínimo ao sair do campo; o serviço também recusa, `cart_below_moq`), personalização e "Adicionar ao carrinho" ou "Solicitar orçamento agora". Carrinho (no banco, por login, como as solicitações: outro login da mesma empresa não vê) com quantidade, personalização, subtotal e total estimados; ao enviar, cada produto vira uma solicitação de orçamento, todas no mesmo lote, pelo mesmo caminho da tela de solicitação (RFQ, proposta, sinal e pedido seguem iguais), e os itens enviados saem do carrinho. **Preço estimado** = a mesma conta da proposta (FOB da ficha mestre ou do cadastro, faixa pela quantidade, frete marítimo por CBM, seguro, II e IPI da ficha/tabela/classificação, PIS, COFINS, ICMS e a margem do cliente/linha), pelo câmbio do dia; só aparece com a conta completa: faltando câmbio, frete por CBM, CBM/caixa, II, IPI ou ICMS, o produto fica "Preço sob consulta" (preço menor que o real frustraria o cliente na proposta). O cliente nunca vê fornecedor, preço de compra, código da fábrica nem as faixas de compra; a Wellmix tem o link "Vitrine do cliente" (Cadastros), vê a vitrine com a margem padrão e, em cada produto sem preço, o que falta para ele aparecer. Menu do cliente: "Explorar" + "Meus pedidos" (Orçamentos, Pedidos, Pendências, Notificações, Histórico, Marketing); `/app` leva o cliente à vitrine. Nenhuma tela saiu: a lista de solicitações e a nova solicitação (para produto fora do catálogo, com foto/link) continuam, com o atalho "Não encontrou? Peça um produto" na vitrine. A limpeza de dados de teste apaga os carrinhos.
- **Disputa de fornecedores com pesos nas Configurações** (`supplier-ranking-calc.ts`, `supplier-ranking.ts`, `supplier-ranking-card.tsx`; chave `supplierRankingWeights` em `settings`, sem coluna nova): com duas ou mais cotações respondidas, a solicitação mostra o card "Disputa de fornecedores" logo abaixo da comparação. Cada cotação ganha de 0 a 100 pontos por critério, comparada com a melhor (menor é melhor: preço por peça, dias até chegar, prazo de produção, frete marítimo por peça; MOQ atende a quantidade = 100, acima perde na proporção), e a nota é a média pelos pesos. O card diz o vencedor e **por que ganhou** ("Ganhou por: menor preço (US$ 2,35 por peça)"): só conta como motivo o critério em que ele foi melhor que todas as outras com dado; à parte, onde perdeu, onde empatou com a melhor e onde só ele informou. MOQ só aparece como "atende a quantidade" quando atende; senão, "menor MOQ". Empate na nota é avisado e a Wellmix decide. O vencedor vem primeiro e já selecionado na escolha do fornecedor (a Wellmix pode trocar; registrar uma cotação na própria página reabre a escolha no novo vencedor). Dado que falta por algo fora do fornecedor não pune ninguém: preço na mesma moeda (CNY = RMB) compara direto, sem câmbio; moedas diferentes vão para R$ pelo câmbio do dia, e sem a taxa de alguma o preço sai da disputa; o frete marítimo por peça só entra quando todas têm (informado ou estimado por CBM). Entrega = dias civis até o início da produção + produção da 1ª remessa + trânsito da companhia marítima, este só quando todas têm o trânsito (senão todas contam até a saída, e o card avisa). MOQ (em peças) só compara quando a solicitação é em peças. Critério sem dado em nenhuma cotação fica fora da conta; dado que cabe ao fornecedor (preço, programação, MOQ) e falta numa só faz ela levar 0 nele. Pesos em Configurações → "Disputa de fornecedores (pesos)" (só admin; 0 a 100 cada, pelo menos um acima de zero; zero tira o critério). Junto: no frete da área de importação, "transportador" virou "companhia marítima" e "frete" virou "frete marítimo" (pt/en/zh); o transportador terrestre (papel e etapa Transporte) continua com o nome dele.
- **Disputa de fornecedores: concluir a decisão** (pedido do dono, 10/11): enquanto a escolha está aberta, cada linha da disputa tem o botão "Escolher" (`pick-quote-button.tsx`), que seleciona aquele fornecedor no formulário da escolha logo abaixo (`SellPriceCalculator`) e leva a tela até ele; a linha escolhida mostra "Escolhido ✓". No empate, o aviso diz como decidir: tocar em "Escolher" e depois no botão que conclui ("Enviar para aprovação" ou "Selecionar"). Nada muda no servidor: a decisão continua sendo o envio do formulário.
- **Cartão do fabricante por produto, confirmado a cada negociação** (`manufacturer-cards.ts`, `manufacturer-cards.tsx`; tabela `manufacturer_cards`; colunas `quotes.manufacturerCardId`, `manufacturerCardConfirmedAt`, `manufacturerCardConfirmedByUserId`): o cartão (foto) diz quem fabrica o produto. Fica no produto, vários por produto (por fornecedor e ao longo do tempo); a solicitação sem produto guarda o cartão na própria cotação. Na resposta da cotação o fornecedor envia um cartão novo (já fica confirmado) ou escolhe um que já enviou para o produto; **sem cartão confirmado a cotação não é enviada** (`manufacturer_card_required`). A IA lê o cartão (empresa, contato, telefone, e-mail, loja, endereço da fábrica e se é fábrica); sem IA o cartão fica guardado sem os dados. Cartão sem endereço de fábrica aparece como "possível intermediário". Quem enviou ou a Wellmix corrigem os dados lidos (auditado). A Wellmix vê todos os cartões do produto, por fornecedor, com quantas cotações confirmaram cada um. Isolamento: o fornecedor só vê e usa os próprios cartões; cliente nunca vê nenhum (nem a foto). Limpeza de testes: o cartão do produto fica (perde só a ligação com a cotação de teste); o de cotação sem produto sai com a foto. Revoga a decisão anterior de tirar o cartão de visita da ficha: agora ele é obrigatório, por decisão do dono, para a Wellmix saber quem fabrica.
- **Cartão do fabricante vem sozinho da planilha do Booking** (pedido do dono, 10/11/2026; `bringCardToQuote` em `manufacturer-cards.ts`): a importação da ficha técnica já guardava a imagem da coluna do cartão (`SUPPLIER BUSINESS CARD`, coluna AG do modelo) como foto `business_card` do produto, mas a cotação pedia o cartão de novo. Agora, ao mandar o produto ao fornecedor (Booking ou RFQ) e ao abrir uma cotação ainda sem cartão, o cartão entra sozinho e já confirmado: o mais recente já apresentado para o produto por aquele fornecedor ou, sem nenhum, o da planilha (vira um registro em `manufacturer_cards` com `source = "sheet"`, apontando para a mesma foto, sem copiar o arquivo; empresa, loja e telefone vêm das colunas da planilha; a IA não é chamada). Só para o **fornecedor do próprio produto**: numa disputa o concorrente não recebe o cartão. Só em cotação ainda não respondida; o fornecedor continua podendo enviar outro ou trocar. Produto sem cartão na planilha continua pedindo o envio (a regra `manufacturer_card_required` não mudou). Acesso ao arquivo: além da Wellmix e de quem enviou, o fornecedor dono do cartão (`canAccessDocument`); outro fornecedor e o cliente nunca. Sem mudança de esquema. Muda a regra anterior de "confirmar a cada negociação": a confirmação passa a ser automática, com troca livre.
- **Ficha pela foto do quadro** (`sheet-reading.ts`, `sheet-reading-calc.ts`, `sheet-board-reader.tsx`; tabela `sheet_readings`): o fornecedor (na cotação) ou a Wellmix (cotação, ficha do pedido e ficha mestre do produto) envia a foto do quadro que o fornecedor preenche à mão na loja (com o produto, a balança, a régua e o cartão). A IA transcreve o quadro (data, local, fornecedor, loja, telefone, código, FOB/EXW, moeda e preço, qtd/caixa, qtd/inner, pesos, CBM, capacidade, embalagem, cores, material, função, MOQ) e preenche só os campos vazios da ficha. Preço só entra com a moeda escrita (RMB 4 não vira US$ 4). Onde a ficha já tem outro valor, fica **divergente** (quadro × ficha), à vista do fornecedor e da Wellmix; só a Wellmix decide ("Vale o do quadro" grava o valor do quadro na ficha; "Vale o da ficha" mantém), com registro no histórico (`sheet.resolve_divergence`). A decisão vale para o valor que a ficha tinha: se a ficha mudar de novo, volta a divergir. A foto fica guardada como prova (só quem enviou e a Wellmix abrem; cliente e outros fornecedores nunca). A limpeza de dados de teste apaga as leituras de cotações e pedidos com a foto; as da ficha mestre ficam. Decisão do dono: quem envia é o fornecedor ou a Wellmix; MOQ (e qualquer campo) divergente fica identificado e a Wellmix diz qual vale.
- **Prazo de produção da cotação vem da programação 1** (`leadTimeFromLots`, `lead-time-auto.tsx`; resposta da RFQ): o fornecedor não digita mais o "Prazo de produção (dias)". Ele é o "Saída em (dias)" da programação 1 da ficha (dias entre o início da produção e a saída da 1ª remessa), mostrado só para leitura e atualizado ao vivo enquanto a programação muda; ao enviar, o servidor grava esse valor na cotação (o que vier digitado é ignorado). Antes eram dois números para a mesma coisa, que podiam não bater. O quadro "Responder cotação" fica só com as condições de pagamento. Cotações antigas mantêm o prazo gravado; o registro manual de cotação pela Wellmix na solicitação (sem ficha) continua pedindo o prazo. Revisão: a programação do cliente preenche caixas e intervalos da ficha da cotação, mas não o "Saída em (dias)" da programação 1 (é o prazo de produção, só o fornecedor diz; antes vinha o intervalo de entregas do cliente e o prazo podia ser enviado sem o fornecedor informar). Prazo 0 ("pronto no início da produção") aparece nas telas (antes sumia em algumas); o prazo segue a mesma regra da ficha (sem teto próprio que recusasse o envio sem apontar campo); o valor fica num `<output>` ligado ao rótulo e anunciado quando muda.
- **Margem com câmbio (segunda revisão)**: o câmbio principal marcado "real (pagamentos)" vem só de pagamentos na moeda do FOB com câmbio informado; pago em reais ou em outra moeda mostra o câmbio médio do custo com "~" (depende do câmbio do dia). Pagamento ao fornecedor já feito (confirmado ou recebido) sem câmbio ganha "Informar câmbio" no card Pagamentos do pedido (só Wellmix, R$ por 1 unidade da moeda, auditado como `payment.fx`; não vale para pagamento em reais): o custo dele deixa de ser estimado, e o aviso "pago sem câmbio … informe o câmbio no pagamento" passa a ter onde ser atendido. Pedido cancelado na mesma moeda mostra só o que foi pago como custo. O câmbio do formulário de pagamento diz a unidade no próprio campo ("R$ por 1 un."), sem desalinhar a linha.
- **Margem com câmbio (terceira revisão: cada câmbio com o seu nome)**: a coluna Câmbio (tela Financeiro e financeiro do pedido) confundia a cotação do dia com câmbio informado ("câmbio de 09/11" ao lado de "informe o câmbio no pagamento"). Agora: **câmbio do banco** é o informado nos pagamentos, com o dia ("câmbio do banco, pago em 05/11"; vários: "média do banco (2 pagamentos), o último em 09/11"); **cotação automática de dd/mm** é a buscada sozinha todo dia, só para estimar ("a pagar: ~5,4000 (cotação automática de 17/10)", "pago sem câmbio: ~…"); **câmbio da venda: 5,0465** é o da proposta. Pagamento ao fornecedor já feito, em moeda estrangeira, sem o câmbio do banco sai das notas e vira uma linha à parte em destaque, "Falta o câmbio do banco do pagamento de US$ 6.800,00 (05/11)" (vários: "de 2 pagamentos (US$ …)"), com o botão **Informar câmbio** na própria linha do Financeiro: abre um campo por pagamento, salva pela mesma ação de sempre (`setSupplierPaymentFxAction`, só admin, auditada) com `back=finance` (valor fixo, nunca um endereço) e volta para a mesma linha (`/app/finance?row=<pedido>&fx=saved#fx-<pedido>`, com "Câmbio salvo; custo e margem recalculados." ou o erro ali mesmo). No pedido, a mesma linha leva a `#payments`. Para o aviso quase não aparecer: em "Marcar como pago" e "Já pagou? Registrar", o câmbio vira **Câmbio do banco (R$ por 1 USD)**, em destaque, com "O que o banco cobrou. Sem ele, o custo fica estimado." e a cotação automática do dia **só como referência** (o campo fica vazio; não é preenchido sozinho porque o banco cobra mais que a cotação e a margem pareceria melhor do que é). Continua opcional: quem marca como pago nem sempre tem o câmbio do banco na mão, e um número inventado para passar seria pior que o aviso. Pagamento em reais não mostra o campo. `OrderFinance` ganhou `missingFx`, `bankFx` e `fxToday`; sem coluna nova no banco.
- **Sugestão da IA: escolha que desmarca e aplicação que aparece** (`ai-choice-input.tsx`, `applyProductSuggestion`): a opção sugerida (material, cor) desmarca com outro toque ou "Limpar", para voltar a deixar em branco; escolher uma opção ou digitar "Outro" já marca o "Aplicar" do campo (e limpar desmarca), e "Aplicar" marcado sem valor pede o valor antes de enviar. Material e cor aplicados vão também para a ficha mestre (antes ficavam só no produto, e a ficha os desfazia ao ser salva). Categoria, material e cor sugeridos são cortados no tamanho das colunas (80, 120 e 60), em vez de derrubar a aplicação no Appwrite. Os formulários do produto (cadastro e ficha mestre) e do item de sourcing são refeitos quando os dados mudam no servidor: antes continuavam mostrando o valor antigo depois de aplicar (parecia que nada tinha mudado, e salvar desfazia); o que foi digitado e não salvo volta pelo rascunho (`FormDraftGuard`).
- **"Como funciona" recolhido em todas as telas** (`PageHelp`): a caixa de ajuda chega sempre fechada, numa barra fina ("Como funciona · Ver +"), e a tela abre direto no trabalho; um toque abre a explicação e "O que fazer aqui" ("Fechar" recolhe). O texto continua na página (abre sem ir ao servidor) e nas três línguas.
- **Revisão do envio da cotação (correções)**: (1) o rascunho da ficha enviada é apagado uma vez por envio (marca com a data da resposta), então voltar à confirmação pelo "Voltar" do navegador não apaga uma edição nova ainda não enviada; (2) o `?sent=` só é lido quando tem formato de id, e o resumo nunca derruba as Pendências (id que o banco recusa vira "sem aviso"); (3) completar o cadastro termina uma caixa pela metade quando a ficha traz a mesma caixa inteira (medidas que já existem iguais), e o CBM sai das medidas; caixa diferente, ficha pela metade ou cadastro com CBM continuam sem mudança; (4) o CBM da volta do rascunho não reaparece depois que as medidas se completam de novo.
- **Tela Cotações do fornecedor** (`/app/quotes`, no menu Pedidos, antes de Pedidos e Conta corrente): todas as cotações dele, com filtros Para responder (pelo prazo), Enviadas (aguardando a decisão; dá para abrir, corrigir e reenviar), Escolhidas e Não escolhidas; produto, nº da solicitação, quantidade, prazo ou data do envio, valor e prazo enviados, e o botão Responder/Abrir. Assim a cotação enviada nunca some (antes, depois de enviada, só a confirmação levava de volta a ela). A Wellmix vê todas, com o fornecedor (`quotesForUser`: fornecedor só as dele; demais papéis não têm). A confirmação do envio ganhou "Ver todas as cotações". A especificação da solicitação aparece uma informação por linha na cotação e na solicitação.
- **Sinal em porcentagem**: na escolha do fornecedor, o campo Sinal era um valor em dinheiro com "30%" só como exemplo, e o número digitado virava o valor do sinal. Agora é "Sinal (% do valor ao cliente)": o "%" fica fixo, aceita só de 0 a 100 (acima vira 100) e já vem com a porcentagem das configurações; embaixo aparece o valor do sinal ao vivo ("= R$ 11.200,00 de sinal"). O servidor calcula o valor (valor ao cliente × %), recusa fora de 0 a 100 e continua aceitando o valor direto de quem chama o serviço com ele; a atualização da proposta mantém a mesma proporção.
- **Sinal na moeda da proposta, com a base à vista**: o valor ao cliente é calculado em reais (custo importado + margem do pedido inteiro) e o seletor "Moeda" era independente: escolher dólar gravava o número em reais como se fosse dólar, e o sinal ia junto. Agora o valor ao cliente segue a moeda escolhida: em reais, o calculado; em outra moeda, o calculado convertido pelo câmbio do dia (o mesmo da conta), com a linha "Em USD (câmbio 5,4000)" na memória de cálculo; sem câmbio do dia para a moeda, a tela avisa e o valor é digitado nessa moeda. Trocar a moeda volta ao calculado. O sinal fica na mesma moeda e mostra a base: "= US$ 3.951,79 de sinal (30% de US$ 13.172,64) · restante US$ 9.220,85". A memória gravada guarda o câmbio usado na venda (`sellFxRate`). A memória de cálculo também mostra a carga ("12,54 m³ ≈ 0,2 × 40HC") e avisa quando passa de 10 containers (provável CBM ou medida da caixa errada na ficha).
- **Frete informado, próximo passo**: a companhia marítima, ao informar o frete, vai para a lista de fretes (`/app/freight?sent=<id>`) com a confirmação no topo (produto, valor, trânsito, validade; "a Wellmix já foi avisada; dá para atualizar até ela fechar a proposta"), o botão "Informar o próximo: …" ou "Nenhum outro pedido de frete esperando valor", e "Ver o frete enviado". Só o frete da companhia dele, já informado (`sentFreightView` com `canViewFreight`; id estranho não derruba a tela). A Wellmix, informando por ela, continua no pedido de frete.
- **Painel de Pedidos**: a lista mostrava só os pedidos (e, no ambiente da Wellmix, todos estavam cancelados, então parecia só ter cancelados). Agora mostra todos os pedidos com a etapa em que estão (o cancelado mostra a etapa em que parou, `cancelStageKey`) e a situação (em andamento, bloqueado, concluído, cancelado); para a Wellmix, também as solicitações que ainda não viraram pedido (solicitado, RFQ aberta, cotações recebidas, aguardando sinal, canceladas/excluídas), com cliente e fornecedor escolhido. Filtro em todas as colunas (nº, produto, cliente, fornecedor por texto sem acento; etapa, situação, progresso, prazo e atualização por lista), ordenação por qualquer coluna, contador "N de M", "Limpar filtros", e os filtros ficam no endereço (voltar, recarregar ou mandar o link mantém). Cliente, fornecedor e parceiros continuam vendo só os pedidos que já viam (`pipelineFor`).
- **Revisão do painel de Pedidos (correções)**: link com `?sort=` desconhecido não derruba mais a tela (só colunas conhecidas); o filtro de etapa guarda a etapa sem tradução (`stage:PREPARATION`), então trocar o idioma ou abrir o link em outro idioma continua filtrando; o endereço é atualizado de um jeito que o Next acompanha; "Atrasados", "Vencem em 7 dias" e "Hoje" usam o dia de Brasília (como nas Pendências), não o dia em UTC.
- **Revisão da tela Cotações (correções)**: cotação nunca enviada e depois encerrada mostra "Não respondida" (antes "Enviada em —" e o prazo do rascunho como se fosse enviado); cotação de solicitação cancelada/excluída fica entre as não escolhidas com "Solicitação cancelada" (antes podia aparecer como escolhida); filtro sem resultados continua destacado.
- **NCM na ficha**: ficha nova (cotação e pedido) pega o NCM confirmado na solicitação (o da sugestão da IA confirmada pela Wellmix), formatado, antes do NCM do cadastro. As sugestões do campo NCM incluem o confirmado na solicitação e as sugestões guardadas da IA/tabela, também para produto fora do catálogo. Wellmix abrindo uma ficha sem NCM dispara a sugestão da IA (uma vez, como na solicitação); sem nenhuma sugestão, o campo leva às sugestões da solicitação. I.I. e IPI vazios mostram a alíquota da tabela TEC/TIPI pelo NCM (é ela que a conta usa). Para o fornecedor, o bloco é só leitura com "Preenchido pela Wellmix"; campos só leitura do portal ficaram mais legíveis (texto escuro).
- Peças de interação: `data-ready` no seletor Pantone e na programação sinaliza hidratação (o E2E espera por ele antes de digitar); leitura dos outros campos é adiada para depois do `onChange` do React (senão a re-renderização devolvia o valor antigo ao campo).

## Cores Pantone com RGB na ficha de compra

- Abaixo de "Cor / sortimento", a ficha ganhou "Cores Pantone": busca por número ou nome (ex.: 185, Reflex Blue, 19-4052), filtro por escala e cada resultado com amostra, código, RGB e hex; as escolhidas viram chips (até 20) e ficam em `purchase_sheets.colorPantones` (JSON `[{code, hex}]`, coluna nova). Se "Cor / sortimento" ficar vazio e houver Pantone escolhidas, o texto é preenchido com os códigos ("PANTONE 185 C / PANTONE Black C"), então o campo obrigatório continua válido e legível fora do portal. A ficha da cotação (RFQ) usa o mesmo campo e ele é copiado para a ficha do pedido como os demais.
- Tabela local `src/lib/pantone/colors.json` (5.972 cores, ~220 KB, carregada no navegador só quando o campo recebe foco): Solid Coated (1.341), Solid Uncoated (1.341), Metallics (294), Pastels & Neons (196) e Fashion, Home + Interiors TCX (2.800), gerada uma vez a partir dos pacotes abertos `pantoner` (MIT) e `pantone-tcx` (ISC); origem e licenças em `src/lib/pantone/LICENSES.md`. Nenhuma chamada externa. O servidor confere o código na própria tabela (`parsePantoneRefs`): o hex vem da tabela, não do navegador; código fora da tabela só entra com hex válido (ficha antiga continua editável).
- **Aviso**: PANTONE e os nomes das cores são marcas da Pantone LLC; os valores sRGB são aproximação em tela (a própria Pantone avisa isso) e a referência oficial é o leque físico ou o Pantone Connect. Para usar as cores em material publicado (embalagem, marketing) com a marca Pantone, vale a licença da Pantone; no portal os códigos são referência de compra.
- Erro "Unknown attribute" do Appwrite (coluna nova ainda não publicada) agora vira o código `schema_outdated` em qualquer Server Action; a ficha mostra "publique o esquema Appwrite e salve de novo". Fichas sem cor Pantone seguem salvando antes da publicação: o campo oculto só entra no formulário quando há cores escolhidas ou o usuário mexeu nelas.

## Ficha de compra compacta

- A ficha de compra (Preparação do pedido e resposta da RFQ) virou um formulário denso: um campo abaixo do outro, rótulo à esquerda em largura fixa, caixa do tamanho do que se digita (data, número, texto curto, texto longo), letra menor (13 px) e caixas mais baixas; no celular o rótulo fica em cima. Altura × Largura × Comprimento numa linha; os lotes da programação viraram uma tabela compacta (uma linha por lote) com os totais numa faixa só. Nenhum campo, nome ou regra mudou (o E2E preenche a ficha pelos mesmos nomes).
- Peças novas e reutilizáveis no kit (`src/components/ui.tsx`): `inputDenseClass`, `FieldRow` (tamanhos xs/sm/md/lg/full, dica ao lado, obrigatório com asterisco) e `Card dense`; `MoneyInput` ganhou `size="sm"`. Os demais formulários seguem com `Field`/`Input`; podem migrar tela a tela.

## Pendências pelo prazo, com filtros

- A lista de pendências (`/app/tasks` e o início do cliente) vem do serviço já ordenada pelo prazo: atrasadas primeiro, depois as que vencem hoje, até 7 dias, mais adiante e, por último, as sem prazo; empate mantém a ordem de origem. O prazo é lido como dia civil em Brasília: uma pendência que vence hoje "vence hoje" (selo amarelo) e só fica atrasada no dia seguinte (`daysUntil`, `dueBucket` em `src/lib/services/tasks.ts`).
- Filtros como links (`?due=overdue|today|week|later|none` e `?type=<etapa ou tipo>`), com contagem em cada chip; só aparecem os chips com pendências. "Tipo" agrupa requisitos pela etapa (na ordem do fluxo) e as demais pendências pelo tipo (abrir RFQ, responder cotação, escolher fornecedor, confirmar sinal, pagar sinal, frete, revisão, sourcing, pós-venda). Funciona sem JavaScript e a URL filtrada pode ser compartilhada.
- Cada pendência mostra a etapa traduzida ("Pedido #3: Preparação", antes a chave crua) e o prazo relativo ("vence em 7 dias", "atrasada há 2 dias"). `Task` ganhou `stageKey`, `group`, `due` e `daysLeft`; nada foi removido.

## Pendências em linhas (tabela)

- A tela Pendências (`/app/tasks`, o início dos parceiros e as pendências no início do cliente) deixou os cartões e passou a usar a mesma tabela das outras listas (Pedidos, Control Tower): uma pendência por linha, com as colunas Pendência (link), Detalhe, Tipo (etapa ou tipo da pendência), Prazo (data, selo "Atrasado"/"vence hoje" e o prazo relativo) e o botão Abrir na linha. A ordem pelo prazo e os filtros por prazo e tipo (chips como links) não mudaram. Cada linha leva `data-task-row`, `data-task-due` e `data-task-group` (o E2E procura a linha da RFQ por `[data-task-row]`).
- O briefing de embalagem continua agrupado na etapa "Arte e embalagem" (a pendência nasce com a etapa), tanto no chip quanto na coluna Tipo.
- **Faca (die-cut) com o fornecedor escolhido**: a faca deixou de ser da agência. Só o fornecedor escolhido a envia, depois da comparação das cotações, pela cotação escolhida ou pelo pedido (cartão "Faca da embalagem", pendência, aviso na escolha e lembrete); a agência é avisada quando chega e passa a ser cobrada só da arte e dos arquivos; a Wellmix pode enviar no lugar dele. Nada removido: faca já enviada pela agência continua no briefing; só novos envios seguem a regra nova. Sem coluna nova no banco.
- Revisão: o título da linha tem cara de link (cor da marca e sublinhado, como o nº em Pedidos) e o selo "Atrasado"/"vence hoje" fica ao lado dele, para a 1ª coluna bastar no celular; o Detalhe quebra linha; o botão Abrir leva o título só para leitor de tela. No início do cliente as pendências ficam em largura inteira, com os pedidos em andamento embaixo (a tabela não cabia em meia coluna).

## Painel de SLA: cartões como filtros e tabela embaixo

- Os cartões de totais do Painel de SLA (`/app/sla`) ficaram menores (`Stat` com `compact`) e viraram filtros (`?show=`): tocar num deles abre, embaixo, na mesma tela, a tabela em linhas daquele grupo (atrasadas, vencem hoje, próximos 7 dias, depois e sem prazo, parceiros atrasados). Sem escolha, a tabela mostra todas as pendências da pessoa escolhida (`?u=` continua valendo). O cartão "Etapas no prazo (30 dias)" abre a tabela das etapas por trás do indicador (`SlaBoard.recentStages`: pedido, etapa, cliente, prazo, concluída em, no prazo ou fora). As listas em cartões por grupo saíram; nenhuma informação foi removida (cada coluna da tabela corresponde a um dado que a lista mostrava), e o grupo "Depois e sem prazo" ganhou cartão.

## Vários produtos numa solicitação só (lote)

- A tela "Nova solicitação" aceita vários produtos: uma linha por produto ("+ Adicionar outro produto", "Remover"), cada uma com "fora do catálogo", produto do catálogo (preenche com a ficha), nome, descrição, especificação, anexos, quantidade e unidade; prazo e observação valem para todas. Os campos levam o prefixo `p<n>.` (`p0.productId`, `p0.quantity`…), lidos por `parseRequestItems` (`src/app/app/actions/request-items.ts`); a busca por foto/link e a programação de compra preenchem só a primeira linha.
- **Decisão: uma solicitação por produto, agrupadas num lote**, em vez de uma solicitação com vários itens. Cada produto pode ter fornecedor, cotação, preço, ficha de compra, NCM e inspeção próprios, e toda a esteira (RFQ → cotação → seleção → sinal → pedido → etapas) é por solicitação/pedido; um "pedido com vários itens" exigiria refazer essa esteira inteira. Com 2 ou mais produtos, `createRequestBatch` cria as solicitações com o mesmo `requests.groupId` (coluna opcional nova, índice `by_group`) e audita `request.batch`; com um produto, é a solicitação comum, sem lote (a coluna nem vai ao banco, então o caminho de um produto continua funcionando antes do esquema ser publicado).
- Validação antes de gravar (limites iguais às colunas; no máximo 30 produtos por formulário). Se um produto falhar no meio do lote (erro do banco), as solicitações já criadas desse lote são canceladas (sem apagar, auditoria `request.batch_rollback`) e o erro volta à tela, para reenviar sem duplicar. Antes de o esquema ser publicado, um lote de 2+ produtos recebe o erro "publique o esquema Appwrite" e nada é criado.
- Anexos são conferidos (tipo, tamanho) antes de criar qualquer solicitação; se algo falhar depois de criadas (anexo, busca por foto/link, programação), o usuário vai para o que foi criado com o aviso, em vez de voltar ao formulário vazio (reenviar duplicaria). A busca por foto/link e a programação de compra ficam ligadas à solicitação da linha 1 (a que recebeu o preenchimento), mesmo que outras linhas venham antes; se a linha 1 foi removida, nada é ligado. A reversão cancela pelo lote (inclusive a solicitação gravada cuja etapa seguinte falhou).
- Na lista, cada solicitação do lote mostra o selo "Lote · N produtos", que filtra a lista pelo lote (`?group=`); ao enviar o lote, a lista abre já filtrada com o aviso "N solicitações criadas num lote". Na solicitação, um aviso lista os outros produtos do lote (só os que o usuário pode ver: `canViewRequest`). Nada muda no fluxo de cada solicitação.

## Campo de dinheiro em todo o portal

- `MoneyInput` (`src/components/money-input.tsx`) é o campo único para valores: símbolo da moeda na frente (R$, ¥, US$, €), formatação ao sair do campo e número normalizado num campo oculto (as Server Actions com `num()` não mudam). A moeda vem do seletor próprio (`currencyName`), de um seletor já existente no formulário (`watchField`) ou é fixa (`currency`). Aplicado em: custos do desembaraço, frete da companhia marítima, recebimento do cliente, multa, cotação registrada à mão, sinal, kit de marketing, preço do produto (catálogo e programação), sourcing, pagamento ao fornecedor, frete por CBM (Configurações), preço da ficha de compra e calculadora do valor ao cliente (venda e frete, sempre em Real).
- Trocar a moeda converte o valor (dono, 21/11/2026; docs/PURCHASE_DEMAND.md, "Conversão ao trocar a moeda"): o `MoneyInput` com seletor de moeda, a resposta da cotação de compra e a negociação com o fornecedor convertem pelo câmbio do dia do portal (`/api/fx`), com o aviso e o "Manter". Aditivo: nenhum campo, ação ou dado muda; o servidor recebe o valor como antes.

## Custos do desembaraço em dinheiro

- "Custos previstos" e "Custos realizados" (etapa Desembaraço) têm seletor de moeda (Real, Yuan, Dólar, Euro) e campo de valor com o símbolo da moeda escolhida; o valor é formatado ao sair do campo. Guardado no `value` do requisito como `"BRL 1234.56"` (`src/lib/workflow/money.ts`); o tipo no esquema segue `number`, e um valor antigo só numérico continua válido e aparece como foi digitado. Na tela, o valor sai formatado (R$ 1.234,56).

## Arquivos grandes (arte da embalagem)

- A Server Action na Vercel aceita ~4 MB por requisição. Arquivo de requisito acima disso sobe do navegador direto ao Appwrite Storage: `createUploadTokenAction` devolve um JWT curto (15 min) da sessão do usuário (`users.createJWT`), o SDK web sobe em pedaços com progresso, e `submitRequirementAction` recebe só `uploadedFileId`; `registerUploadedDocument` confere existência, tamanho (≤ 50 MB, teto do Appwrite Cloud) e tipo e cria o documento. Bucket: `create("users")`, 50 MB, extensões de arte (PSD, EPS, CDR, TIFF). Modo memória: só o envio pelo servidor (4 MB), com aviso.
- Download em fluxo (`streamFile`): `/api/files/[id]` repassa o corpo direto do armazenamento, sem carregar o arquivo inteiro na memória.

## Tributos da importação no valor ao cliente

- **Tabela fiscal (TEC + TIPI):** upload da planilha oficial (XLSX/CSV, título acima do cabeçalho, linhas "Ex" ignoradas, "NT" = 0%) e robô mensal pelos links oficiais (`/api/jobs/fiscal`). Fica como JSON no armazenamento; metadados em `settings.fiscalTable`. Cada upload substitui só a sua parte e informa quantas alíquotas mudaram (auditoria `fiscal.import`). Tabela incompleta ou com mais de 90 dias: aviso.
- **NCM da solicitação:** do cadastro do produto (validado) vale direto; sem ele, a IA (modo API) e as palavras-chave × tabela sugerem, automaticamente na primeira abertura pela Wellmix e no botão "Sugerir com IA". A Wellmix confirma (o NCM precisa existir na tabela carregada). Confirmar leva o NCM ao cadastro do produto quando ele não tem. Colunas novas em `requests`: `ncm`, `ncmSource`, `ncmConfirmedByUserId`, `ncmConfirmedAt`, `ncmSuggestions`.
- **NCM da solicitação pelo despachante:** quem classifica é o despachante; a Wellmix continua podendo confirmar no cartão da solicitação. Toda solicitação aberta (antes do pedido) sem NCM, nem nela nem no cadastro do produto, vira pendência "Classificar NCM" de cada despachante com login ativo e empresa (`ncmPendingRequests`, tipo `ncm_classify`), e o envio que cria as solicitações manda um aviso só (um lote não vira um aviso por produto). A pendência abre `/app/requests/[id]/ncm`, uma tela só do NCM (`ncmWorkFor`): o mesmo cartão de sugestões e confirmação, mais nome, descrição, especificação, material, cor e o HS que o fornecedor informou. O despachante não abre a solicitação e não vê cliente, fornecedor, quantidade nem preço. Ele confirma e pede sugestões só enquanto a solicitação está aberta e sem pedido (`ncm_closed` depois; no pedido, os dados aduaneiros são os da ficha). Ao confirmar, o analista responsável é avisado, o cartão da Wellmix mostra quem confirmou e o cadastro do produto recebe o NCM, então a próxima solicitação do mesmo produto não gera pendência. Sem esquema novo (usa `requests.ncm*`).
- **Custo importado:** valor aduaneiro (FOB + frete + seguro) + II (TEC) + IPI (TIPI, sobre aduaneiro + II) + PIS-importação 2,1% + COFINS-importação 9,65% (gerais, editáveis) + ICMS por dentro (alíquota do estado, em Configurações). Valor digitado na ficha pela Wellmix continua prevalecendo sobre a tabela. Na seleção, NCM, II e IPI usados vão para a ficha escolhida (e dela para o pedido).
- Registros de proposta antigos (sem os novos campos) seguem com a conta anterior.
- Próximos passos possíveis: AFRMM (8% do frete marítimo) e taxa Siscomex; PIS/COFINS diferenciados por NCM; Ex-tarifários e antidumping como ajuste com motivo; CBS/IBS quando a reforma tributária passar a cobrar (2027).

## Pedido cancelado não aparece mais como ativo

- Cancelar o pedido não muda a solicitação (ela continua ORDERED: na solicitação, CANCELLED quer dizer "excluída"). As telas que mostram a solicitação perguntam se o pedido dela foi cancelado (`src/lib/services/order-status.ts`: `cancelledOrderIds`, `requestDisplayStatus`, `requestStatusTone`) e mostram o selo vermelho "Pedido cancelado": lista de Solicitações, página da solicitação (selo, etapa "Pedido criado" como cancelada e aviso com link ao pedido, para quem pode ver o pedido), "Comprar de novo / nova proposta" na página do pedido e o ciclo do produto. Vale para pedidos cancelados antes desta regra.
- `cancelOrder` agora também encerra o que ficaria pendurado: itens de revisão abertos (descartados, "Pedido cancelado"), pós-venda aberto (encerrado), programação de compra ligada ao pedido (cancelada, o vínculo fica) e o cliente do container quando o pedido era o último pedido nele. Para pedidos cancelados antes: Pendências não mostra "Avalie a compra" nem revisões deles, o Control Tower não conta as revisões deles, a fila de Revisões mostra esses itens como descartados (com selo "Cancelado") e a programação de compra aparece como cancelada.
- Números: pedido cancelado não conta em Vendido, custo, margem e "sem câmbio" (Financeiro e faixa do Control Tower), nem em "Comprado (FOB)"; o que foi recebido ou pago continua contando. Na conta corrente do fornecedor, o FOB do pedido cancelado não entra no total nem no saldo (pagamentos feitos continuam listados). O histórico comercial não conta o pedido cancelado como compra nem o usa em "Comprar de novo". Pedido cancelado não pede mais o lançamento no ERP.

## Lote de solicitações numa linha só

- Os produtos pedidos juntos (mesmo `requests.groupId`) aparecem como **uma linha** na lista de Solicitações (cliente e Wellmix): nomes dos produtos, selo "N produtos", quantidade de cada um, a situação de cada produto (com contagem quando se repete) e o prazo mais próximo (`src/lib/services/request-groups.ts`). "Abrir" leva à nova página do lote, `/app/requests/batch/[groupId]`, com os produtos dentro: quantidade, situação, prazo, pedido (quando houver e o usuário puder ver) e "Abrir" de cada um. A caixa da linha do lote marca de uma vez os produtos que ainda podem ser excluídos, e a lixeira exclui o lote (o que já virou pedido continua).
- Por dentro nada mudou: cada produto segue com a própria cotação, fornecedor e pedido (decisão de "uma solicitação por produto, agrupadas num lote"). Mesmo isolamento da lista: a página do lote só mostra o que o usuário pode ver (`canViewRequest`); nada visível dá 404.
- Ao enviar uma solicitação com vários produtos, a tela abre a página do lote (antes, a lista filtrada `?group=`, que continua funcionando). A página de cada produto ganhou o link "Ver o lote completo". Quando só um produto do lote fica numa das listas (ex.: o outro foi excluído), ele aparece em linha comum com o selo do lote, que leva à página do lote.

## Número da solicitação e RFQ do lote inteiro

- Toda solicitação nasce com um **número** (`requests.number`, contador próprio `request_number`, índice `by_number`), desde o envio. Os produtos do mesmo lote dividem o mesmo número: o 1º produto reserva o número depois das checagens de permissão e os demais o repetem. O número aparece na lista de Solicitações (coluna "Nº", também na linha do lote), no título da página do lote ("Solicitação nº X · N produtos"), no cabeçalho de cada produto, na cotação do fornecedor e no pedido (link para a solicitação quando o usuário pode vê-la). O pedido continua com o próprio número (#N): uma solicitação com vários produtos gera um pedido por produto.
- **RFQ do lote inteiro** (só Wellmix): a página do lote ganhou o cartão "Abrir RFQ do lote". Os fornecedores marcados uma vez valem para todos os produtos do lote ainda em cotação (Solicitado, RFQ aberta, Cotação recebida); cada produto ganha a sua cotação (o fornecedor continua respondendo produto a produto, com a sua ficha), mas cada fornecedor recebe **um aviso só** com a lista dos produtos e o número da solicitação (`openBatchRfq`). Quem já fornece os produtos aparece primeiro ("fornece N dos produtos"); quem já foi convidado em todos fica marcado e travado; convidar de novo não duplica cotação nem aviso. A tabela do lote mostra, para a Wellmix, quantas cotações de cada produto já foram respondidas. A página de cada produto do lote tem o link "Abrir a RFQ do lote inteiro" enquanto algum produto do lote ainda não teve a RFQ aberta (Solicitado); depois de aberta em todos, o link some e o cartão do lote vira "Convidar mais fornecedores" ("Convidar selecionados", sem os campos de embalagem, como na página do produto): RFQ aberta não se abre de novo, só se convida quem faltou. A RFQ por produto continua igual.
- Validação no servidor: a RFQ (por produto e do lote) só aceita fornecedores ativos cadastrados como fornecedor (`invalid_supplier`, os mesmos que a tela lista); lista vazia = `no_suppliers`; lote sem produto em cotação = `invalid_status`. Se um produto falhar no meio da RFQ do lote, os fornecedores ainda são avisados das cotações já criadas e a nova tentativa avisa só as novas. Sem fornecedor ativo, o cartão explica e leva à lista de fornecedores. A coluna de cotações conta só as respondidas de fato (rejeitada sem resposta não conta).
- Antes de publicar o esquema ("Publicar esquema Appwrite"), a solicitação nasce sem número (a gravação tenta com o número e, se o banco ainda não tem a coluna, grava sem ele) e as telas mostram "—". **Solicitações antigas também ganham número**: o mesmo botão, logo depois de criar a coluna, roda `scripts/appwrite-backfill-request-numbers.ts` (regra em `src/lib/request-numbering.ts`), que numera as que estão sem número na ordem de criação (o lote divide um número; produto de lote sem número herda o do lote), começando depois do maior número em uso, e ajusta o contador `request_number` para as novas continuarem a sequência. Só preenche número vazio; rodar de novo não muda nada (`npm run appwrite:backfill-request-numbers` para rodar à mão). O contador não é atômico (mesmo limite do número do pedido): dois envios no mesmo instante podem, raramente, repetir um número; não há índice único porque o lote divide o número.

## Canceladas e excluídas num lugar só

- Na lista de Solicitações, as solicitações encerradas ficam juntas, fora da lista principal, em "Ver canceladas e excluídas (N)": as excluídas (status CANCELLED, selo "Excluída", antes "Cancelada") e as que tiveram o pedido cancelado (selo vermelho "Pedido cancelado"). Antes, a excluída aparecia como "Cancelada" numa tela e a de pedido cancelado ficava na lista principal, o que confundia. O selo "Excluída" vale em todas as telas que mostram a situação da solicitação. Endereço do filtro sem mudança (`?view=deleted`).

## Menu da Wellmix só com grupos

- A barra do menu da Wellmix passou de 7 itens (4 links soltos + 3 grupos) para 4 grupos com lista suspensa: **Início** (Control Tower, Pendências, Notificações), **Pedidos** (Solicitações, Pedidos, Sourcing, Revisões, Fretes, Containers: do pedido do cliente à entrega), **Cadastros** e **Gestão** (sem mudança). A logo continua levando ao Control Tower em um clique e o sino às notificações. Nenhuma tela saiu nem se repetiu (`tests/unit/nav.test.ts`); no celular, o painel mostra os mesmos grupos como títulos, com o dia a dia no começo. O cliente também ficou só com grupos: **Início** (Solicitações, que é a tela inicial dele, Pendências, Notificações) e **Pedidos** (Pedidos, Histórico, Marketing); a logo leva às Solicitações. Fornecedores e parceiros também: **Início** (Pendências, Notificações) e **Pedidos** com a tela própria do papel (fornecedor: Pedidos e Conta corrente; companhia marítima: Fretes e Pedidos; jurídico: Pedidos e Multas). Grupo com uma tela só vira link direto (agência, despachante e transportador veem "Início ▾" e o link "Pedidos"), para não abrir uma lista de um item.

## Mensagens por item e painel lateral de chat

- **Assunto por item**: além de Geral, solicitação e pedido, a conversa de uma empresa pode ter um assunto por **produto do pedido** (`conversation_topics.kind = "item"`, colunas opcionais `orderItemId` e `productId`, índices `by_order` e `by_product`). Mesmas regras do pedido (só empresa participante; quem é de fora só o que vê); o item tem de ser do pedido (`item_not_in_order`). `openTopic` aceita `orderItemId`; `topicLabel` mostra "Item #5 · STONE MARBLE A4".
- **Painel lateral** (`src/components/chat-drawer.tsx`, montado no layout de /app): um ícone de chat em cada linha (`ChatOpenButton`) do Control Tower, de Pedidos (linha e itens da linha escolhida), de Solicitações (linha e lote, pela primeira solicitação do lote), de Cotações, de Embalagens, de Pendências e do Painel de SLA, e ao lado de cada item na tabela de itens do pedido (no cabeçalho até 27/11/2026, quando a lista dos produtos saiu do subtítulo; ver "Pedido: sem a lista dos produtos abaixo do título"). `chatTargetFromHref` e o evento ficam em `src/lib/chat-target.ts` (módulo sem "use client", para os Server Components chamarem). Tocar abre a conversa por cima da tela, sem sair dela: escolhe **com quem** (as empresas do pedido/da solicitação; quem é de fora fala só com a Wellmix) e **sobre o quê** (pedido inteiro ou um item), mostra as mensagens, envia texto (Enter envia) e marca como lido; atualiza a cada 20 s. Fotos e arquivos também pelo painel (ver "Mensagens: fotos, imagens e arquivos"; antes, só na tela de Mensagens). Server Actions que devolvem dados (`src/app/app/actions/chat.ts`: contexto, abrir, ler, enviar, marcar lido); o acesso é conferido no serviço (`chatContext`, `topicThread`).
- Sem JavaScript o ícone não faz nada e os botões "Conversar" de sempre continuam. Publicar o esquema para as colunas novas existirem em produção; até lá, abrir um assunto de item responde "esquema desatualizado" (os assuntos de pedido e solicitação continuam).

## Acessos por pessoa: Equipe em linhas e telas marcadas uma a uma

- Gestão → Equipe e divisões deixou de ser uma tabela de formulários: a lista da equipe é em linhas (nome, cargo, divisão, responde a, funções como etiquetas e quantas telas o login abre) e cada linha tem "Editar acessos", que abre a página da pessoa (`/app/team/[id]`) com três blocos: Dados (cargo, divisão, a quem responde), Funções (com uma linha dizendo o que cada uma faz) e Telas (todas as telas do portal nos grupos do menu, uma caixa por tela; o básico sempre marcado).
- Regra (docs/ACCESS.md): "Padrão das funções" (telas seguem as funções) ou "Personalizado" (valem só as caixas marcadas, mais o básico; o administrador pode liberar qualquer tela, inclusive Financeiro). Coluna nova e opcional `users.screens` (lista; nula = padrão); `screensFor` lê a lista se existir. Nada foi removido: a divisão das linhas de produto e "Distribuir agora" continuam na mesma tela; a Server Action é a mesma (`saveTeamMemberAction`), agora também com `screensMode` e as caixas `screens`.
- Publicar o esquema (Action "Publicar esquema Appwrite") para a coluna existir em produção; até lá, salvar os acessos responde "esquema desatualizado" e todos seguem o padrão das funções.

## Notificações em linhas; aviso resolvido sai da lista

- A tela Notificações (`/app/notifications`) trocou os cartões pela tabela padrão de linhas finas, um bloco por seção (Precisa de você, Atenção, Novidades): Tipo (selo), Aviso (assunto e texto), Com quem (agora é com você / com a Wellmix / com: papel), Quando, e os botões Resolver/Abrir (marca como lido e leva ao lugar) e Excluir.
- Aviso resolvido (lido) sai da lista: por padrão só os não lidos aparecem; "Mostrar as lidas (N)" (`?read=1`) traz de volta, em cinza, e "Ocultar as lidas" volta ao padrão. Quando só há lidos, a tela diz "Nenhum aviso novo. N já lido(s)." com o link. O sino do cabeçalho, "✓ N" (marcar todas como lidas) e "Excluir todas" não mudaram. Nada foi removido: todo aviso continua gravado e visível pelo link.

## Excluir notificações

- Na tela de Notificações, cada aviso tem "Excluir" (sai da lista na hora, sem confirmação) e o topo tem "Excluir todas" (pergunta antes). Cada usuário só exclui os próprios avisos da lista (canal in-app): o serviço `deleteInAppNotifications` (`src/lib/services/notifications.ts`) filtra pelo usuário logado, então um id de outra pessoa não é encontrado. Os registros de e-mail e WhatsApp do mesmo aviso ficam como histórico do envio; cada exclusão grava uma linha na auditoria (`notification.delete`, com a quantidade). Server Actions em `src/app/app/actions/notifications.ts`.
- **Notificações com tipo e "com quem está"** (`notifications.kind`/`actor`, `src/lib/notification-view.ts`, `src/i18n/modules/notifications.ts`): a tela deixou de ser uma lista igual. Três blocos: "Precisa de você" (sua vez: botão "Resolver" em destaque), "Atenção" (atraso, problema, cancelamento) e "Novidades" (o que andou; "Concluído" em verde). Cada cartão diz o tipo e com quem está o assunto agora ("Agora é com você", "com a Wellmix", "com: Fornecedor"); "Resolver/Abrir" marca como lido e leva ao lugar (`openNotificationAction`, só caminhos do portal). Os textos passaram a ser montados no idioma de quem recebe (`notify({ text: (t) => … })`): o fornecedor chinês lê em chinês, o cliente em português; a etapa aparece pelo nome ("Entrega precisa de você"), nunca pela chave (`DELIVERED`), com os itens pendentes traduzidos e valores com moeda formatados ("R$ 159.780,92"). Avisos antigos sem tipo são classificados pelo assunto. Nenhum aviso saiu; "Excluir" e "Excluir todas" continuam.
- **Cadastro de produtos pela planilha da ficha técnica** (`src/lib/services/product-sheet-import.ts`, `/app/products/import`, `/app/products/import/[batchId]`, `actions/product-sheet-import.ts`; leitor de imagens em `services/xlsx.ts` `readImages`): em Cadastros → Produtos, "Importar ficha técnica" sobe a planilha do modelo SUPPLIER INFO (.xlsx, ou .xls do Excel 97-2003 pelo leitor próprio `services/xls.ts`, com as fotos; Excel 95 ou planilha com senha pede "salvar como .xlsx"/tirar a senha) ou o link de uma planilha do Google Sheets compartilhada com o link (`services/google-sheet.ts`) e cadastra os produtos na hora, sem mapear colunas: o cabeçalho é reconhecido por sinônimos (inglês do modelo, português, chinês), com duas linhas quando há subcolunas (SIZE → LENGTH/WIDTH/HEIGHT); linhas seguidas com o mesmo código, descrição, tamanho e preço viram um produto só com as cores juntas; o nome é "nome base + descrição (OBS) + tamanho" (ou a coluna NAME); preço, moeda (do cabeçalho "PRICE / U$" ou da tela), caixa master, inner, pesos, CBM, embalagem, cor, material, função, MOQ, FOB/EXW, data, local, loja e telefone entram na ficha mestre (`saveProductSheet`, que espelha nas colunas do produto); as medidas da planilha são do produto (a caixa continua faltando até alguém medir); a imagem da coluna PHOTO entra como foto do fornecedor (tipo `supplier`: imagem do produto no catálogo, principal provisória até a primeira original/comercial, que toma o lugar dela; a foto original, evidência da equipe, continua pendente na ficha) e a do cartão vira o cartão do fornecedor (`addPhotos`); fornecedor que não existe é cadastrado (nome, nº da loja, telefone, cidade) e o existente ganha o que lhe falta; o vínculo produto × fornecedor leva o código da fábrica. Importar de novo atualiza os mesmos produtos (mesmo nome na mesma linha) sem duplicar produto, fornecedor nem foto. O resultado lista cada produto com fornecedor, preço, fotos e **o que falta** (a mesma regra da ficha mestre: medidas da caixa, as outras fotos da ficha…), e o lote fica em `import_batches` (entidade `product_sheets`) com o arquivo guardado. Limites: 2.000 linhas e 80 produtos por planilha (cada produto são ~20 gravações; mais não cabe numa requisição). Planilha com fotos passa do teto da requisição na Vercel (~4 MB): acima de 3,5 MB o navegador sobe o arquivo direto ao armazenamento (`SheetFileInput`, o mesmo mecanismo das fotos) e a ação recebe só o id; até 50 MB. Mesmo nome na mesma linha só atualiza se for do mesmo fornecedor (de outro, vira produto novo com o fornecedor no nome); grupo que falha depois de criar o produto conta como erro, mas o produto fica no resultado.
- O botão "✓ N" (marcar todas como lidas) ganhou título e rótulo para leitor de tela. `SubmitButton` ganhou `confirmText` opcional (pergunta antes de enviar).

## Mensagens (chat interno)

- **Chat da Wellmix com as empresas parceiras** (`src/lib/services/messages.ts`, `actions/messages.ts`, `/app/messages`, `src/components/messages-live.tsx`, `src/components/chat-buttons.tsx`, `src/i18n/modules/messages.ts`; tabelas aditivas `conversations`, `conversation_topics`, `messages` e `message_reads`). Decisão do dono: **uma conversa por empresa** (`partyId`), vista e respondida por todos os logins dela; login sem empresa (ex.: jurídico) tem conversa própria (`userId`). Admin e operadores veem todas; quem é de fora só a da própria empresa (isolamento no serviço, testado). Cada conversa tem o assunto **Geral** e, quando alguém clica em "Conversar com a Wellmix" / "Conversar com a empresa" na solicitação ou no pedido, um assunto daquela solicitação ou pedido, só com empresa participante (cliente ou fornecedor convidado na solicitação; cliente, fornecedor, companhia marítima, transportador, agência e despachante no pedido); quem é de fora só abre assuntos de solicitações e pedidos que ele mesmo vê (`canViewRequest`, cotação do fornecedor, `canViewOrder`). No pedido, a Wellmix tem um botão por empresa participante. "Nova conversa" (Wellmix) lista as empresas por tipo (Cliente, Fornecedor, Marítimo, Transportador, Agência, Despachante, Jurídico) e os logins sem empresa.
- Tela em duas colunas no computador (lista de conversas ou de assuntos à esquerda, conversa à direita) e uma embaixo da outra no celular; abas dos assuntos com as não lidas; envio no lugar (`runInPlace`, o que está digitado em outro lugar não se perde); a tela se atualiza a cada 20 s enquanto está visível (sem websocket). Item **Mensagens** no menu de todos os papéis, com o selo das não lidas (`unreadCountFor`).
- Lido: a tela marca o assunto aberto como lido por uma Server Action pequena quando há mensagens novas (a página não marca nada sozinha), e os avisos do sino daquele assunto junto. Aviso de mensagem nova só no sino (`notify` ganhou `inAppOnly`: sem e-mail nem WhatsApp), no máximo um não lido por assunto e destinatário até ele ler. A empresa escreveu: avisa a Wellmix; a Wellmix escreveu: avisa os logins da empresa que veem o assunto.
- Antes de publicar o esquema, a lista e o selo voltam vazios (`isSchemaMissing`); enviar mostra "esquema desatualizado".
- **Anexos**: "Anexar arquivo ou foto" na conversa envia na hora, junto com o texto digitado (texto opcional quando há arquivo; sem texto, a mensagem mostra o nome do arquivo). Até ~4 MB vai pelo formulário; acima disso sobe direto ao armazenamento (`FileAutoInput`, até 50 MB). O documento ganha `conversationTopicId` (coluna opcional de `documents`, só nos anexos) e nenhum vínculo com pedido ou solicitação: `canAccessDocument` libera só quem vê o assunto (`canOpenTopic`: Wellmix e a empresa da conversa; nos assuntos de solicitação/pedido, só quem vê a solicitação/o pedido). O acesso é conferido antes de qualquer arquivo ser gravado. Imagens aparecem na conversa; outros arquivos, como link.
- **Cotação do fornecedor**: botão "Conversar com a Wellmix" (fornecedor) / "Conversar com o fornecedor" (Wellmix), que abre o assunto da solicitação na conversa do fornecedor.
- **Limpar dados de teste** apaga também conversas, assuntos, mensagens, leituras e os anexos (com o arquivo); a tela mostra a linha "Mensagens do chat".
- **Limpar dados de teste** apaga também os briefings de embalagem (`packaging_briefs`) e os arquivos ligados só ao briefing ou só à cotação (`documents.packagingBriefId`, `documents.quoteId`), que antes ficavam sem dono; arquivo do catálogo que tinha essa ligação fica e só a perde.

## Mensagens: aviso evidente para quem é de fora e tradução automática

- **Problema** (relato do dono): a Wellmix mandou mensagem a um fornecedor e, no login do fornecedor, ela não aparecia em lugar nenhum à vista: "Mensagens" ficava dentro do grupo "Início" do menu e o aviso era um entre muitos no sino. E o fornecedor fala outro idioma.
- **Balão de Mensagens no cabeçalho** (todos os papéis), ao lado do sino, com o número de não lidas em destaque; leva a `/app/messages`, que abre sozinho o assunto com novidade. O item "Mensagens" do menu continua.
- **Faixa "Nova mensagem da Wellmix"** embaixo do cabeçalho, em toda tela de quem é de fora (fornecedor, cliente, parceiros), enquanto houver mensagem não lida: quem escreveu, o assunto, a hora e o começo da mensagem, já no idioma de quem lê, com o botão "Abrir e responder" direto no assunto (e "Ver todas" com novidade em mais de um assunto). Some ao ler e na própria tela de Mensagens (`unreadDigest` em `messages.ts`, `src/components/unread-messages-bar.tsx`). A Wellmix continua com a Controladoria de mensagens.
- **Tradução automática** (`src/lib/services/message-translation.ts`, regras de exibição em `src/lib/message-translation.ts`, prompt `translationPrompt` em `src/lib/ai/prompts.ts`): depois do envio (`after()`, quem envia não espera a IA), a IA descobre o idioma e traduz para pt, en e zh; o resultado fica na mensagem (coluna opcional `messages.translation`) e serve a todos. Quem lê vê a mensagem do outro lado no idioma da própria tela, com "Traduzido automaticamente do chinês · Ver original"; quem escreveu vê o que escreveu e "Traduzido automaticamente para chinês · Ver tradução". A Wellmix lê em português (o idioma do lado dela). Logo depois do envio aparece "Traduzindo…". Mensagem antiga (enviada antes da tradução automática) ou que não chegou a traduzir é traduzida quando alguém abre a conversa (`translateShown`, até 10 por vez, depois da resposta; a próxima atualização da conversa já traz o texto). Falha da IA: "Tentar de novo" (tela de Mensagens e painel lateral; só quem vê o assunto, conferido no serviço). Numa conversa em que os dois lados usam o mesmo idioma do portal, nada aparece. A mesma mensagem não é pedida duas vezes ao mesmo tempo, e com a coluna ainda não publicada a IA descansa 10 minutos.
- **Sem IA, nada inventado**: modo manual não traduz e todos veem o original; modo mock grava uma tradução de exemplo rotulada como "Tradução de exemplo (modo de teste)"; falha da IA grava o motivo (`ai.error.*`, mostrado só à Wellmix) e o original continua visível. Mensagem só com números, sinais ou link, e anexo sem texto, não vão para a IA. O texto da mensagem vai numa caixa no prompt, com a regra de nunca seguir instruções escritas nele.
- **Aviso do sino**: o começo da mensagem só vai no aviso de quem usa o mesmo idioma de quem escreveu; os outros veem o assunto e leem a tradução na conversa.
- **Esquema**: `messages.translation` (JSON, opcional). Antes de publicar, o envio continua normal (a coluna não é enviada na criação) e a mensagem só fica sem tradução.
- **Correção da faca com o fornecedor**: a pendência "Faca (die-cut) da embalagem" saía em português para o fornecedor chinês e o tipo mostrava a chave crua `tasks.group.packaging_brief` (a agência também via). `Task.text` (chave e valores) deixa a tela de Pendências traduzir título e detalhe; o tipo ganhou o texto nos três idiomas.

## Etapas da solicitação: rastreio até o sinal, com prazos

- **Pedido do dono**: rastrear na Control Tower e no processo tudo o que acontece a partir da solicitação (solicitações, RFQ aberta, cotações recebidas, faca, comparação, valor calculado, aprovação do pré-custo, proposta com a aprovação do cliente). Decisões dele: a faca só o fornecedor escolhido manda, depois da comparação; "valor calculado" é um marco da escolha (sem clique a mais); o cliente ganha "Aprovar proposta" e o sinal só é pedido depois; prazos ajustáveis.
- **Etapas** (`src/lib/request-stages.ts`, função pura; leitura em `src/lib/services/request-stages.ts`): Solicitação nova → RFQ aberta → Cotações recebidas → Comparação de cotações → Valor calculado → Aprovação do pré-custo → Proposta ao cliente → Sinal, e a Faca (die-cut) correndo ao lado a partir da escolha. Tudo sai do que já existe (cotações, aprovação, auditoria `quote.select` e `payment.confirm`, briefing da embalagem); a aprovação reprovada devolve a escolha ao comprador; sem aprovação ligada, a etapa "não se aplica".
- **Prazos em dias úteis** (Configurações → "Prazos das etapas da solicitação", `requestStepDays`): abrir a RFQ 1, fornecedores responderem 3, comparar 1, cada nível da aprovação 1, cliente aprovar a proposta 2. "Cotações recebidas" termina quando todos responderam ou vence o prazo da RFQ. Atraso em vermelho.
- **Tela da solicitação** (só a Wellmix): cartão "Etapas da solicitação" com responsável, prazo, data de conclusão e o botão de mensagem por linha (fornecedores na RFQ, o fornecedor escolhido na faca, o cliente na proposta e no sinal).
- **Control Tower, bloco 1**: quadros novos "Cotações recebidas" (cotação chegando dentro do prazo da RFQ), "Proposta ao cliente" e "Faca (die-cut)" (ao lado, depois da escolha); "Em cotação", "Cotações para escolher" e "Aprovação do preço" passam a "RFQ aberta", "Comparação de cotações" e "Aprovação do pré-custo". A viagem do pedido (Progresso de Pedidos) ganhou os passos "Cotações recebidas" e "Proposta ao cliente" (21 passos, de 5% em 5%). O próximo passo da tela Solicitações ganhou "Cliente aprovar a proposta".
- **Aprovação da proposta** (`src/lib/services/proposal-approval.ts`, `approveProposalAction`): o cliente da solicitação vê "Aprovar proposta" no cartão da proposta; só depois aparecem o Pix e o envio do comprovante. A Wellmix vê "Aguardando o cliente aprovar a proposta" e pode "Registrar aprovação do cliente" (telefone, e-mail, WhatsApp). O comprovante enviado e o sinal confirmado contam como aprovação. Pendência do cliente: "Aprovar proposta" antes de "Pagar sinal"; a Wellmix é avisada quando o cliente aprova; o aviso da proposta pede a aprovação. Colunas opcionais `requests.proposalApprovedAt` e `proposalApprovedByUserId` (só gravadas na aprovação).

## Mensagens: fotos, imagens e arquivos

- **Pedido do dono**: "tem que ser possível colocar fotos, imagens, arquivos" nas mensagens. Antes, só a tela de Mensagens tinha "Anexar arquivo ou foto" (um arquivo por vez); o painel lateral, aberto de qualquer linha, mandava só texto, e foto mandada aparecia ali só como link.
- **Botões "Foto" e "Arquivo"** na tela de Mensagens e no painel lateral (`ChatAttachButtons`, `src/components/chat-attach.tsx`), vários de uma vez. "Foto" abre a câmera ou a galeria e reduz cada foto no aparelho (lado maior até 2048 px, JPEG; GIF e SVG ficam como estão), para chegar rápido na rede lenta da fábrica; "Arquivo" manda como está (PDF, planilha, Word, vídeo, arte, foto original). No computador dá para **arrastar** arquivos para a conversa (aviso "Solte aqui"; com o painel aberto por cima da tela de Mensagens, só o painel recebe) e **colar um print** (Ctrl+V) na caixa de texto, que ganha data e hora no nome.
- **Uma mensagem por arquivo**, na ordem escolhida, como no WhatsApp; o texto digitado vai junto com o primeiro e a caixa se limpa. Andamento "Enviando 2 de 5…" (com % no envio direto); o que chega no meio de um envio entra na fila. Recusa mostra o nome e o motivo ("pagina.html: Tipo de arquivo não aceito…") e os outros arquivos seguem. Envio pelo `useChatUpload` (`src/components/chat-upload.ts`) e pela Server Action `chatSendFileAction` (`src/app/app/actions/chat.ts`, devolve dados): até ~3,5 MB o arquivo vai no formulário; maior, sobe direto ao armazenamento (`uploadDirect`) e a mensagem leva só o id. Teto de 50 MB por arquivo, como antes.
- **Na conversa** (`ChatAttachmentView`, `src/components/chat-attachment.tsx`): foto em miniatura (tocar abre grande) nos dois lugares; arquivo em cartão com ícone, nome, tipo e tamanho ("MP4 · 300 KB"). Miniatura só para imagens que todo navegador mostra (PNG, JPEG, WebP, GIF, AVIF, SVG; `isPreviewImage` em `src/lib/file-kinds.ts`); TIFF, HEIC e PSD viram cartão em vez de imagem quebrada. `MessageView.attachment` ganhou `size`.
- **Tipos a mais só no chat** (`CHAT_EXTRA_MIME` em `documents.ts`): Word, PowerPoint, texto, GIF e vídeo (MP4, MOV, WebM, 3GP). Os documentos do processo (pedido, solicitação, cadastro) seguem com os tipos de antes. O `.zip` do Windows (`application/x-zip-compressed`) passa a valer em todo lugar, como o `.zip` que já valia.
- **Segurança**: o acesso não mudou (o arquivo só abre para quem vê o assunto, conferido antes de gravar). `/api/files` ficou mais rígido para todos os documentos: SVG sempre baixa (nunca abre como página, porque pode trazer código), `X-Content-Type-Options: nosniff` e, menos no PDF, `Content-Security-Policy` com `sandbox` (o arquivo aberto na aba não roda nada como o portal). Foto e PDF continuam abrindo na aba.
- **Sem mudança no banco**: nenhuma coluna nova.

## Mensagens: vídeo na conversa e resposta a uma mensagem marcada

- **Pedido do dono**: "não estou conseguindo subir vídeos" e "marcar alguma mensagem na conversa, tipo arrastar para o lado, e responder àquela mensagem específica".
- **Vídeo**:
  - O botão "Foto" virou **"Foto ou vídeo"** (câmera ou galeria, fotos e vídeos, vários de uma vez). A foto continua reduzida no aparelho e o vídeo vai como está.
  - **O vídeo toca na própria conversa**, com play, tela cheia e "Baixar vídeo · MOV · 23 MB" embaixo. Formatos: MP4, MOV do iPhone e WebM; 3GP aparece como arquivo. `isPlayableVideo` em `src/lib/file-kinds.ts`; `MessageView.attachment.isVideo`.
  - **Arquivo em pedaços** (`Range`, `src/lib/http-range.ts`): o Safari (iPhone, iPad, Mac) só toca vídeo se o servidor entregar a parte pedida. `/api/files` responde 206 com `Content-Range`, avisa `Accept-Ranges: bytes`, devolve 416 para pedaço fora do arquivo e limita cada pedaço a 8 MB (o navegador pede o resto).
  - O armazenamento lê só o pedaço (`streamFile(key, range)`): no Appwrite com o cabeçalho `Range`; se ele mandar o arquivo inteiro ou recusar o pedaço (um byte só), o portal recorta (`sliceStream`).
  - O acesso ao arquivo é o mesmo de antes. A trilha "visualizou" conta uma vez por vídeo (o pedaço do começo).
  - **Teto de 50 MB** (limite do plano do Appwrite Cloud), mais ou menos 1 minuto de vídeo. Acima disso aparece "Vídeo grande demais (máximo 50 MB, mais ou menos 1 minuto). Grave um vídeo mais curto ou mande em partes." Para vídeos maiores, o plano do Appwrite precisa subir (decisão do dono, com custo); aí basta aumentar `MAX_DOCUMENT_BYTES` e `BUCKET_MAX_BYTES`.
- **Responder a uma mensagem marcada** (`src/components/chat-reply.tsx`, regras puras em `src/lib/chat-reply.ts`):
  - **Marcar:** arrastar a mensagem para a direita (dedo ou mouse; aparece a seta ↩). No computador também há o botão "↩" ao passar o mouse. Vale na tela de Mensagens e no painel lateral.
  - **Em cima da caixa de texto** aparece "Respondendo a {nome}" com o começo da mensagem e ✕ para desistir. A caixa já fica pronta para digitar.
  - **A resposta mostra a citação** (quem escreveu e o começo do texto, ou "📷 Foto", "🎬 Vídeo", "📎 nome"). Tocar nela leva à mensagem original e a destaca em amarelo.
  - **Com arquivo:** a marcação vai junto com o primeiro arquivo.
  - **Idioma:** a citação aparece no idioma de quem lê quando a mensagem citada já foi traduzida. Uma citação mais antiga que as 200 mensagens da tela também aparece.
  - **Começar o arraste** em cima da citação ou de um link também vale. Só os controles do vídeo e os campos não arrastam, e um toque parado continua abrindo a foto ou a citação.
- **Segurança da resposta:**
  - o serviço só aceita marcar uma mensagem do mesmo assunto (`reply_not_found`), conferido antes de gravar o anexo;
  - na leitura, a citação só aparece se for do mesmo assunto. Um dado adulterado apontando para outra conversa não mostra nada (teste).
- **Esquema**: coluna opcional `messages.replyToMessageId` (só gravada nas respostas). Antes de publicar, a resposta vai como mensagem comum, sem a citação e sem perder o texto.

## Mensagens: vídeo de 1 minuto ou mais (reduzido no aparelho) e extensões do armazenamento

- **Pedido do dono**: vídeo do iPad recusado com "Não foi possível enviar o arquivo" (`File extension not allowed`) e "receber vídeos de pelo menos 1 minuto".
- **Causa**: o armazenamento (bucket `arquivos` do Appwrite) só aceita a lista de extensões dele, e vídeo (.mp4, .mov), Word, PowerPoint, texto, GIF e XML (DI/DUIMP) ficaram fora quando o portal passou a aceitá-los. A lista agora mora em um lugar só (`BUCKET_EXTENSIONS`, `src/lib/db/schema.ts`), usada pelo `appwrite:push` e pelo `appwrite.config.json`; o teste `bucket-extensions` falha se um tipo aceito no portal ficar sem extensão no bucket. O nome guardado no armazenamento leva a extensão em minúsculas (`IMG_1.MOV` → `IMG_1.mov`); o nome mostrado continua o original. Vale depois de publicar o esquema.
- **Vídeo reduzido no aparelho, como no WhatsApp** (`src/components/video-shrink.ts`, conta em `src/lib/video-plan.ts`): o teto continua 50 MB por arquivo (plano do Appwrite), e um minuto de vídeo do iPhone/iPad passa disso. Antes de enviar, o navegador converte o vídeo para MP4 H.264 em até 720p e até 30 quadros por segundo, com a taxa ajustada à duração (2,5 Mbit/s em 720p; vídeo longo desce a taxa e depois para 960 e 640 px) e o som copiado como está. Um minuto fica com ~20 MB; cabem até uns 10 minutos. Usa o WebCodecs do navegador (Safari 16.4+, Chrome 94+, Firefox 130+) pela biblioteca `mediabunny` (MPL-2.0, carregada só quando um vídeo precisa ser reduzido).
- **Quando reduz**: pelo "Foto ou vídeo", todo vídeo bem mais pesado que a versão reduzida (envio rápido, como a foto); pelo "Arquivo", arrastar ou colar, só o vídeo acima de 50 MB (o que cabe vai como está, com a qualidade original). Andamento "Reduzindo o vídeo 1 de 1… 42%" e depois "Enviando…".
- **Quando não dá**: aparelho que não consegue reduzir manda o original se couber; se passar de 50 MB, avisa para atualizar o navegador, mandar pelo computador ou gravar mais curto. Vídeo longo demais (mais de ~11 minutos) pede para mandar em partes. Imagem ou som que o aparelho não lê nunca vira vídeo mudo: manda o original.
- **Conferido**: vídeo de 70 s em 1080p com 80 MB virou 22,8 MB (720p, 30 fps, H.264 + AAC, 70 s) em 16 s no Chrome; vídeo girado (em pé) sai na mesma posição; na tela de Mensagens, vídeo de 53 MB foi reduzido, enviado e tocou na conversa.
- **Sem mudança no banco**: só o bucket ganha extensões (publicar o esquema).

## Selo de certificação: do pedido à certificadora e da certificadora à arte

- **Pedido do dono**: o login da certificadora (OCP) ficava com "Nenhuma pendência". O pedido gerado (RFQ ganha por um fornecedor) tem de ir para ela gerar o selo de certificação; o selo fica anexado ao pedido e vai para a agência, que o aplica na arte criada em paralelo. Especificação em `docs/CERTIFICATION.md`.
- **Dois passos novos no cartão Certificação** (`IMPORT_STEPS` em `src/lib/services/import-flow.ts`): **Selo de certificação** (faz o OCP, sem validação, arquivo + número opcional, visível à agência) e **Selo aplicado na arte** (faz quem faz a arte: a agência do pedido ou, sem ela, a Wellmix; a Wellmix valida). Papel novo de passo `agency` e tipo de entrada `file_text` (arquivo obrigatório, texto opcional).
- **Todo pedido precisa de selo, desde que nasce** (decisão do dono): as linhas do selo aparecem no cartão Certificação de todo pedido e a pendência já vale em "Conferência" (marca `seal` do passo); sem certificadora no pedido, a pendência fica com a Wellmix ("designar a certificadora do selo"). Memorial, laudo e registro continuam com OCP designado, ficha pedindo ou passo começado, a partir da Preparação. Aviso ao OCP em `createOrderFromRequest` e quando é designado depois em Parceiros (`notifySealRequested`, `notifySealPartner`).
- **Entrega à agência**: selo enviado avisa quem faz a arte e cria a pendência; selo trocado com a arte já enviada reabre o passo da arte (`handOverSeal`). O selo entra no zip "Baixar todas as artes" e a tela do briefing mostra a situação do selo.
- **Pendências**: tipos novos `cert_step` e `cert_validate` ("Certificação", também para memorial, laudo e registro, que antes saíam como "Embarque e desembaraço"), link para `#certification`, título e detalhe traduzidos; a agência passa a receber pendências de passo; a Wellmix recebe a do passo da agência só quando é ela quem faz a arte.
- **Também**: aviso de "feito" no próprio cartão (`?certStep=`), certificação pedida na ficha mostrada no cartão, Control Tower ("Certificação pendente" conta os passos do selo), painel "certificações em andamento" corrigido (passo sem validação conclui ao ser enviado), auditoria com o nome do cartão certo, e erro claro quando o valor novo do enum ainda não foi publicado (`schema_pending`).
- **Decisões do dono (10/11/2026)**: todo pedido precisa de selo; sem trava na aprovação da arte por enquanto; a ligação com a tela Booking (fila de produtos antes da solicitação, em outro ramo) fica aguardando ela entrar. O selo já fica depois dela no fluxo, porque nasce com o pedido.
- **A certificadora vê o pedido completo** (decisão do dono): foto e código nos itens, data, a ficha de compra do pedido inteira para ler (`sheetAccess` dá leitura à certificadora do pedido; público `certifier` de `PurchaseSheetFields`, com todos os blocos abertos e sem o bloco Preço; os campos de preço não saem do servidor, `CERTIFIER_HIDDEN_FIELDS`), as fotos de vitrine do produto e os certificados já registrados do produto e do fornecedor (`canAccessDocument`). Preço, pagamentos e cliente continuam fora (mudou em 10/11/2026: ver a última seção).
- **Ajustes da revisão**: o aviso do selo diz "agora é com você" a quem recebe; com o pedido recém-criado, o que começou pelo cartão (memorial) segue virando pendência; arte reaberta por selo trocado pede arquivo novo; o aviso de validar não vai só para quem enviou; com a arte feita pela Wellmix nas configurações, a agência do pedido só acompanha; a certificação pedida na ficha só aparece para a Wellmix e a certificadora.
- **Nada removido**: os três passos antigos, as âncoras e os avisos continuam iguais. Memorial, laudo e registro sem OCP designado mas já começados agora também geram pendência (como o cartão já mostrava).
- **Esquema**: dois valores novos em `import_steps.key` (`cert_seal`, `cert_seal_art`); **publicar o esquema** antes do primeiro envio em produção.

## Solicitação sem o cartão "Embalagem (faca e arte)"

- **Pedido do dono**: o cartão da embalagem saiu da tela da solicitação da Wellmix. O briefing continua nascendo com a RFQ e é acompanhado em Embalagem (`/app/packaging`), pela agência e pela Wellmix; a faca segue com o fornecedor escolhido e a escolha da agência continua no formulário "Abrir RFQ". Nenhuma rota, dado ou regra mudou: só o cartão deixou de aparecer nessa tela.

## Superplan: viabilidade do produto e preço de venda

> Histórico. A tela Superplan saiu em 24/11/2026 (decisão do dono; ver "Superplan removido: preços pela API de preço do Sankhya" no fim deste arquivo).

- **Pedido do dono**: uma tela Superplan em Pedidos, no lugar da planilha SuperPlan, para avaliar se um produto é viável e por quanto a Wellmix deve vender. (A especificação saiu junto com a tela; hoje, docs/BOOKING.md, "Previsão de preço do item".)
- **Tela** `/app/superplan` (só o administrador; `superplan` em `ADMIN_ONLY`): escolher um produto do cadastro preenche preço, caixa, peso, volume (ou medidas da caixa) e II/IPI pelo NCM; câmbio do dia, container, despesas padrão e tipo de negócio vêm do sistema. A conta é refeita a cada tecla (`computeSuperplan`, `src/lib/superplan.ts`) e mostra: caixas e peças por container, custo do container item a item, custo por peça, preço mínimo (custo × markup), preços de tabela, atacado, loja e WD, impostos e lucro da venda, e o sinal verde/amarelo/vermelho com o preço e o markup para bater a meta ("Testar esse preço"). "Como o Superplan calcula" explica cada passo na própria tela.
- **Correções em relação à planilha** (decisão do dono): impostos da importação sobre o valor real da compra e da venda sobre o preço cheio; AFRMM, THC, taxa do CE e frete rodoviário uma vez só; só caixas inteiras; o tipo de negócio preenche markup, comissão, despesas e meta; os impostos pagos na importação viram crédito na venda. No exemplo da planilha, o custo por peça vai de R$ 26,16 para R$ 30,67, e o tipo UD-China-Mercado (markup 1,8) dá 16% de lucro contra a meta de 22% (precisa de markup 2,05).
- **Parâmetros** (embaixo da tela, só o administrador grava; `saveSuperplanParamsAction`): os 30 tipos de negócio da planilha, despesas padrão por container (THC e CE marcados "no valor aduaneiro"), frete e frete rodoviário padrão, dólar futuro (oficial + R$ 0,25), câmbio do frete (+3,02%), AFRMM (8% + R$ 700), fatores de preço e impostos da venda (ICMS efetivo 1,5%, PIS 1,65%, COFINS 7,6%, IR 2,6%, CSLL 1,08%, para acertar com o contador). Linha sem nome sai; linha vazia do fim cria uma nova; valor inválido não grava nada e aponta o campo; antes e depois na auditoria (`settings.superplan`). Configurações → Tributos ganhou o link para eles.
- **Sem mudança no banco**: chave nova `superplan` na tabela `settings` (lida com `superplanParams`, que completa o que faltar). Nenhuma tela, rota ou campo saiu.

## Superplan: faca, MOQ, prazo e foto em alta logo depois da viabilidade

> Histórico. A tela Superplan saiu em 24/11/2026 (decisão do dono; ver "Superplan removido: preços pela API de preço do Sankhya" no fim deste arquivo).

- **Pedido do dono**: a faca (die-cut) vem logo depois da análise de viabilidade no Superplan. Do próprio Superplan abre-se a faca para o fornecedor e, no mesmo ato, a RFQ com o fornecedor ganho, a partir da simulação. O fornecedor envia faca, MOQ, prazo e foto em alta; a proposta espera os quatro. Fluxo novo, ao lado da solicitação comum, que não muda. (A especificação saiu junto com a tela.)
- **Superplan**: cartão "Viável? Abrir faca e RFQ com o fornecedor" (só o administrador, com produto do cadastro): fornecedor ganho (os do produto primeiro), cliente ou compra para estoque e quantidade (padrão: as peças do container). Com prejuízo ou conta incompleta, não abre. O servidor refaz a conta com os parâmetros do sistema (`openSuperplanRfq`, `src/lib/services/superplan-rfq.ts`).
- **Cotação**: cartão "Superplan: faca, MOQ, prazo e foto em alta" (`#superplan`) para o fornecedor ganho e a Wellmix. MOQ e prazo vêm sugeridos (cadastro e últimas cotações) e só contam depois de confirmados; faca vai para o briefing da embalagem (versões, aviso à agência) e a foto em alta para as fotos da cotação (`hd`). Com os quatro, a cotação fica respondida e a Wellmix é avisada (alerta se MOQ ou prazo mudaram).
- **Bloqueio**: `selectQuote` e `submitForApproval` recusam (`superplan_items_missing`) enquanto faltar algum item. Etapas da solicitação: a faca vem logo depois da "Solicitação nova".
- **Banco (aditivo)**: `requests.origin` ganhou `superplan`; `quotes.moq` (inteiro, opcional, só gravado nesse fluxo). Publicar o esquema (`npm run appwrite:push`). Nenhuma tela, rota ou campo saiu.

## Ficha: medidas da caixa master opcionais com CBM

- Com o CBM da caixa master preenchido (ex.: veio na planilha do fornecedor), altura, largura e comprimento da caixa saem do "falta preencher" (`missingForCompletion`); o frete e a cubagem usam o CBM. Sem CBM, as três medidas continuam obrigatórias. Com as três medidas, o CBM continua sendo calculado por elas (`withBoxCbm`).

## Gerar programação na ficha de compra

- Atalho "Gerar programação" acima das programações da ficha (Preparação do pedido e resposta da cotação): total de caixas master, nº de programações (1 a 6), intervalo (30/45/60 dias ou outro) e 1ª saída em dias depois do início da produção (acompanha o intervalo até ser editada). "Gerar" (ou Enter, sem enviar a ficha) divide as caixas igualmente, com o resto nas primeiras (`generateLots` em `src/lib/services/purchase-sheet-calc.ts`), e preenche as linhas; peças, CBM, datas, containers e a sugestão do container se recalculam na hora, como se tivesse sido digitado. Mostra "= N peças · M m³" enquanto digita o total, avisa quando vai substituir linhas preenchidas e tem "Desfazer" até a próxima edição de uma linha.
- Só preenche campos do formulário: nenhuma escrita nova no servidor, que valida as programações ao salvar como sempre. O atalho abre já com o total, o nº de linhas e os intervalos que a ficha tem (ou com a programação pedida pelo cliente convertida em caixas).
- A linha 1 marcada em vermelho ("falta preencher") sai do vermelho assim que ganha caixas e intervalo, sem esperar salvar.
- O intervalo padrão do atalho vem da 2ª linha (entre programações); o da 1ª linha é o prazo de produção e vira a "1ª saída", que fica como está ao trocar o intervalo. Depois de gerar, o foco vai para "Desfazer" e o aviso é anunciado ao leitor de tela; Esc devolve o foco ao botão do atalho.
- Campo "outro" do intervalo (no atalho e na programação de entregas da Nova solicitação): só passa a valer quando algo é digitado. Antes, só passar pelo campo (Tab ou "próximo" do teclado do celular) trocava o intervalo; na solicitação ele virava 0 dias e o envio era recusado.

## Arte e embalagem invertida

- A agência faz e envia a arte (sem agência no pedido, a Wellmix); o fornecedor confere e aprova para produzir, ou reprova com observação e a arte volta para quem a fez (com aviso).
- A aprovação só aparece e só vale depois de a arte chegar ("Aguardando a arte"; o servidor recusa com `art_missing`). Corrige o caso em que a aprovação ficava "Concluída" com a arte pendente.
- O fornecedor é avisado quando a arte chega; a pendência dele só aparece então.
- Designar a agência no pedido passa a arte pendente para ela; pedidos em andamento passam para o fluxo novo sozinhos (`services/packaging.ts`), sem mexer no que já foi enviado.
- Configuração `agencyValidationEnabled` agora quer dizer "Arte da embalagem feita pela agência" (desligada: a Wellmix envia a arte); a aprovação pelo fornecedor vale sempre.
- Revisão adversarial (corrigido antes do PR): aviso a parceiro sem empresa no pedido (ex.: agência retirada) não vai mais para todas as empresas daquele papel, vai para a Wellmix (e `notify` deixa de fora parceiros com empresa nula); reprovada, a arte vai para quem a faz hoje; decisão só com a etapa aberta e uma vez só (o fornecedor não desfaz a aprovação depois); aprovação duplicada por passadas simultâneas vira uma; histórico dos pedidos antigos continua "Aprovação da arte pela agência"; mudar a configuração não tira a arte de quem já a tem (só designar a agência no pedido move, com aviso); textos do login e das configurações atualizados.

## Condição de pagamento ao fornecedor; pagamento fora do fluxo do pedido

- Cadastro do fornecedor: card "Condição de pagamento ao fornecedor" (só Wellmix) com parcelas (% do FOB, marco: pedido gerado, embarque ou entrega ao cliente, dias depois), atalhos prontos, total ao vivo (só salva com 100%), observação. Colunas novas (opcionais): `parties.paymentTerms` (JSON), `parties.paymentTermsNote`, `orders.supplierPaymentTerms` (JSON, cópia no pedido). Sem as colunas publicadas, o pedido nasce normalmente (a cópia é ignorada) e salvar a condição avisa para publicar o esquema.
- A etapa "Pagamento ao fornecedor" não segura mais o pedido: sem requisitos nos pedidos novos e concluída sozinha nos antigos (ao abrir o pedido, Pendências, Contas a pagar ou no job diário). Some da linha do tempo e dos cards de etapa; a numeração das etapas segue a posição na tela.
- Contas a pagar (`/app/payables`, Gestão): parcelas de todos os pedidos, vencidas primeiro, cards por situação com total por moeda, filtros por situação e fornecedor (links/GET), total do filtro e lista de fornecedores sem condição com atalho para configurar.
- Pedido: card "Pagamento ao fornecedor" com a condição (de onde veio), parcelas com vencimento e situação, totais pago/solicitado/a pagar e, para a Wellmix, o pagamento da parcela da vez (aberto quando vence em 7 dias ou já venceu); "Usar a condição atual do cadastro" quando o cadastro mudou. O fornecedor do pedido vê a previsão, sem dados do banco nem ações; o cliente não vê nada.
- Conta corrente do fornecedor: "Previsão de pagamentos" com a condição combinada e as parcelas ainda não recebidas; o botão "Confirmar recebimento" vale também para pagamentos solicitados (como no pedido).
- Pendências da Wellmix: parcelas vencidas ou que vencem em 7 dias (tipo "Pagar fornecedor"); a etapa antiga não vira pendência. Job diário (`/api/jobs/reminders`): libera pedidos parados e manda à Wellmix um resumo das parcelas vencidas/da semana.
- Cancelamento pelo cliente: a janela continua "até a produção ou até haver pagamento ao fornecedor feito", agora contando a Embalagem; nos pedidos antigos, o recebimento confirmado na etapa também fecha.
- Revisão adversarial (corrigido antes do PR): pagamentos quitam as parcelas pela ordem do vencimento e a condição é salva nessa ordem; pedidos pagos no fluxo antigo não voltam a cobrar; "Marcar como pago" no pedido ao banco/financeiro (sem pagamento em dobro); "Já pagou?" também sem FOB; pendência "Confirmar recebimento" para o fornecedor; liberação da etapa antiga sem duplicar (chamadas simultâneas esperam a mesma passada), sem derrubar a tela e cobrindo etapa bloqueada ou concluída com o pedido parado; o editor recusa na hora parcela fora da regra; o botão de salvar mantém a proteção contra clique duplo; total de "Todas" em Contas a pagar removido e pedido cancelado conta só o que foi pago; observação da condição avisa que o fornecedor vê; erro de "Usar a condição atual" aparece no topo.
- Corrigido junto: tabelas com coluna de ação (texto só para leitor de tela) alargavam a página no celular (ex.: Cotações); o contêiner da tabela agora segura esse texto.
- Revisão final (PR seguinte ao #84): a condição do pedido não muda depois de haver pagamento lançado, e o primeiro pagamento de parcela fixa no pedido a condição que valia (o "Parcela 1/2" não troca de marco); pedidos antigos confirmados pela etapa contam como recebidos só os pagamentos lançados até aquela confirmação; lembrete ao fornecedor e resumo à Wellmix sem repetir no mesmo dia; editor recusa % acima de 100 digitado com 3 casas; a espera de 10 minutos da liberação vale também quando há pedido sem nada a refazer.

## Variações de produto (fase 1: base)

Um produto do catálogo pode ter variações (modelo, tamanho, acabamento), cada uma com preço, MOQ, caixa, pesos, medidas, CBM, cores, material, embalagem, código de fábrica e foto; a especificação completa, o modelo de dados e as regras das próximas fases (solicitação/cotação/pedido e vitrine/carrinho) estão em `docs/PRODUCT_VARIANTS.md`. Nesta fase: tabela aditiva `product_variants` e colunas opcionais (`variantId`/`variant`) em fotos, solicitações, itens de pedido, snapshots e carrinho (índice do carrinho trocado por `drops` no publicador); `src/lib/variants.ts` (chave, snapshot, variação de referência) e `services/product-variants.ts` (upsert por chave, ativar/desativar, foto, `syncProductFromVariants`: o produto e a ficha mestre espelham a variação de menor preço); `effectiveMoq(variação, ficha, cadastro)`; importação da ficha técnica com a opção "Resultado" (padrão: um produto com variações, uma por grupo de linhas, com a foto da coluna PHOTO como foto da variação; "um produto por linha" mantém o comportamento anterior) e resultado com a lista das variações; seção "Variações" no cadastro do produto (tabela, editar, desativar/reativar, adicionar) e, na lista de produtos, "a partir de" e o selo "N variações"; a foto de uma variação é visível ao cliente como as outras do catálogo, sem o teto de 8 bloquear o acesso. Nada foi removido: produto sem variação funciona como antes.

## Banco pausado no login

- Quando o projeto Appwrite está pausado por inatividade (plano gratuito), `/api/auth/session` responde 503 com `code: "paused"` (`isProjectPaused` em `src/lib/auth/login-errors.ts`) e a tela de login explica que a senha não é o problema, que o banco só volta quando for reativado e como o administrador reativa (console do Appwrite → projeto → Restore). Antes dizia "tente de novo em alguns minutos", o que não resolve uma pausa. Outras falhas do banco seguem com a mensagem anterior; senha errada continua 401 sem revelar o estado do banco. Senha com menos de 8 caracteres no modo Appwrite (o mínimo do Appwrite) é senha errada: antes o Appwrite respondia "argumento inválido" e a tela dizia que o banco estava fora. Regra da pausa e prevenção em `docs/AMBIENTE.md`.

## Reutilizado

`uploadDocument` (versionamento e visibilidade), `audit`, `notify`/`notifyWellmix`, `getSettings`, `loadFinance`, `loadControlTower`, `createRequest`/RFQ (para reposição e sourcing sob demanda na Segunda Onda), kit de componentes `ui.tsx`, `PageHeader` com ajuda contextual, dicionários pt/en/zh.

## Ampliado

`Party`, `Product`, `Document`, `StageContext`/`STAGE_TEMPLATES` (INSPECTION), `submitRequirement`/`decideRequirement`/`unblockStage`, `createOrderFromRequest`, `TowerException`, seed de demonstração, navegação (`navFor`), `docs/`.

## Pendente (próximas ondas)

- Segunda Onda: NCM/tributação com validação humana, integração mais profunda com o sistema chinês (só se houver API oficial), certificações por linha, pós-venda (entidade própria após DELIVERED), análise de oportunidade com fórmula reproduzível, reposição e “nova proposta” reaproveitando solicitação/RFQ, sourcing sob demanda.
- Visão de Produto, próximos passos: geração de imagem comercial por IA (hoje só o prompt de imagem), cobrança do kit por gateway (hoje manual), importador como entidade própria quando houver um segundo importador (ver `docs/ARQUITETURA.md`), medição 3D/LiDAR.

## Decisões técnicas

- **Aditivo sempre**: `ADD` antes de `DROP/RENAME`; enums só ganham valores; nenhum registro é apagado.
- **IA ≠ regra**: cálculo, saldo, CBM, tolerância, comparação, workflow, autorização e validação são código determinístico e auditável. IA fica para sugestões (descrição, categoria, leitura de imagem) sempre com confirmação humana.
- **IA sem credencial = manual, nunca inventada**: sem `ANTHROPIC_API_KEY` o adaptador é manual (a tela explica); `aiMode = MOCK` devolve um exemplo com "(mock)" em todo campo, para demonstração e testes. Toda sugestão guarda prompt, origem e modelo e só vira cadastro pelo formulário de confirmação.
- **Portal compacto**: campos, rótulos, botões, cards, tabelas e avisos de lista vazia ficam no tamanho compacto da ficha de compra em todas as telas (campo de 32 px, letra 13 px; componentes base em `ui.tsx`, campo de valor compacto por padrão). Tela por tela, cards e tabelas relacionados ficam lado a lado em telas grandes (iPad e computador) e os campos curtos (número, data, código, moeda, NCM, %) têm a largura do conteúdo; no celular tudo continua em uma coluna, sem rolagem lateral. Ex.: no produto, NCM ao lado de Certificações, Atributos ao lado da sugestão por foto, Programação ao lado de Despachante na ficha mestre, Fotos ao lado de Medições; "Quantidade analisada" estreita com "Analisar" ao lado. Nenhum campo, botão, texto, ação ou marcação de teste saiu (conferido automaticamente arquivo por arquivo).
- **Fotos sobem sempre (iPad)**: o campo de foto reduz no aparelho com dois decodificadores (`createImageBitmap` e, se falhar, a tag <img>, que lê HEIC no Safari) e reduz de novo até ~1,2 MB por foto. Lote acima do teto da requisição na Vercel (~3,5 MB, com folga) sobe direto ao armazenamento com o token da sessão e o formulário leva só os ids (`uploadedPhotoId`); as ações de foto do produto, da ficha do pedido/cotação e do sourcing registram esses ids (só imagem; id usado uma vez). O envio mostra o progresso e, se falhar, o motivo embaixo do botão; o erro do envio pelo card Fotos do produto aparece no próprio card. Junto: adotar no cadastro a ficha de um fornecedor que não é o principal leva só os dados do produto (o código, preço e MOQ dele vão para o vínculo dele), e trocar o principal guarda no vínculo do antigo o preço atual do produto.
- **Fotos da ficha mestre à vista**: no card Fotos do produto, a lista "Fotos da ficha mestre" mostra as 5 fotos que a ficha exige (balança, medida com escala, medida lado, outro ângulo, original): verde quando já tem, vermelha com "Falta enviar" quando falta, e envio direto do tipo certo em cada linha. As 5 fotos passaram a contar para a ficha mestre ficar "completa" (antes ficavam à parte), no cadastro do produto e na lista de produtos; o aviso "faltam" da ficha mestre leva até a linha da foto. Pedidos e cotações do produto continuam usando essas fotos sem pedir de novo.
- **Ficha leva até o que falta**: nas fichas (mestre do produto, do pedido e da cotação), o aviso "faltam" lista cada campo como link que rola até ele, dá foco e destaca; logo depois de salvar com pendências (ou de o envio da cotação ser recusado por ficha incompleta), a tela já vai para o primeiro campo vazio. Campos obrigatórios vazios ficam com rótulo e caixa em vermelho e "Preencha este campo"; a programação 1 e as fotos obrigatórias que faltam também ficam em vermelho. Quem só lê a ficha não vê o destaque. Corrigido junto: escolher o fornecedor de um produto que não tinha principal apagava preço, moeda, MOQ e código; agora esses dados ficam (não são de outro fornecedor).
- **Vários fornecedores por produto**: tabela `product_suppliers` (aditiva; índice único produto+fornecedor). O principal continua em `products.supplierId` (ficha mestre, código e preço de referência); a lista guarda cada fornecedor com o seu código do item na fábrica, a última cotação (preço, moeda, MOQ, prazo) e o histórico (cotações respondidas e escolhidas). Quem responde uma cotação de produto do catálogo entra sozinho (`answerQuote`); escolher a cotação soma no histórico (`selectQuote`). No cadastro do produto, o card "Fornecedores deste produto" lista todos (principal primeiro), edita o código de cada um, inclui um fornecedor cadastrado, troca o principal (código, preço, moeda e MOQ do antigo ficam no vínculo dele; produto e ficha mestre passam a ter só os do novo, vindos do vínculo dele ou vazios; o mesmo vale ao trocar o fornecedor pelo formulário do cadastro, onde o que o usuário digitou no mesmo envio prevalece) e retira os demais. Na ficha mestre, "Nome do fornecedor" virou seletor dos fornecedores cadastrados (os do produto primeiro): ao escolher, local, nº da loja, telefone e código vêm do cadastro e, ao salvar, ele vira o principal (valores que ainda eram do anterior são trocados pelos do escolhido, e só o bloco do escolhido completa o cadastro dele); nome antigo digitado à mão continua como opção. Na RFQ os fornecedores do produto aparecem primeiro ("já fornece"); a página do fornecedor lista os produtos em que ele é principal e os que fornece; a lista de produtos mostra "+N". Isolamento: cada fornecedor recebe na própria ficha só o código, o preço e o MOQ dele; corrigido o rascunho da cotação/pedido sem ficha mestre, que levava preço e MOQ do principal para qualquer fornecedor convidado. Antes de publicar o esquema, a lista mostra só o principal e o vínculo automático não derruba a cotação.
- **Idioma em tudo**: ao trocar o idioma (pt/en/zh), mudam também placeholders e exemplos, rótulos das configurações, nomes de documentos, metadados da página (`lang`, título) e a tela de erro; datas, números, percentuais e moedas seguem o idioma (`t.intl` = pt-BR, en-US ou zh-CN) em todas as telas, inclusive nos componentes de cliente, que recebem a tag Intl por propriedade. O campo de valor aceita o que o usuário digita no idioma dele ("1.234,56" e "1,234.56" valem o mesmo). Textos gravados em dados (resumos de auditoria, motivos da fila de revisão) continuam em português por serem registro, não interface.
- **Embalagem em paralelo com a RFQ**: tabela aditiva `packaging_briefs` (um briefing por solicitação) aberta por `openRfq`/`openBatchRfq` (ou em `selectQuote`, conforme `packagingBriefAt`), serviço `src/lib/services/packaging-brief.ts` (regras puras em `packaging-brief-calc.ts`), pendência `packaging_brief` no grupo "Arte e embalagem", telas `/app/packaging` e `/app/packaging/[id]` (agência e Wellmix), cartão e campos na solicitação e no lote, bloco "Arquivos da embalagem" no pedido. A transferência ao pedido conclui o item "Arte" sem mexer no motor além de `activateStage` considerar obrigatórios já concluídos. Nada do fluxo anterior saiu: `packagingBriefAt = order` volta ao comportamento antigo.
- **Multi-importador por preparação, não por refatoração**: colunas `importerId` nulas (= Wellmix) hoje; a separação real vem com entidade `importers`, configurações por importador e filtro em `canView*` quando houver um segundo importador.
- **Modalidade de operação é dado do cliente e snapshot do pedido**: nenhum cliente é presumido com ou sem RADAR; só o cadastro explícito dispara o gate.
- **Snapshot em vez de referência**: o pedido guarda o que foi comprado; o cadastro mestre pode evoluir.
- **Inspeção cega**: o esperado nunca aparece ao inspetor; o motivo do bloqueio detalhado é visível só para a Wellmix.
- **Container**: capacidade por tipo em settings; consolidação entre clientes proibida por padrão; “disponível” só existe para itens sem pedido dentro do container.
- **Server Actions divididas** em `src/app/app/actions.ts` (existentes) e `src/app/app/actions/*.ts` (novas), com os mesmos helpers (`zod`, `assert*`, `audit`, `run`).
- **Dicionários por módulo** em `src/i18n/modules/*.ts`, fundidos em `dictionaries.ts`; o teste de paridade pt/en/zh cobre tudo.
- **Fotos no celular**: compressão no aparelho (`PhotoInput`) e `serverActions.bodySizeLimit` de 10 MB; na Vercel o corpo da requisição tem teto de ~4,5 MB, por isso a compressão é obrigatória, não opcional.
- **Limites conhecidos**: `nextNumber` não é atômico (colisão vira 409 no índice único); datas no Appwrite voltam com `+00:00`; MemoryStore não valida enum/tamanho (erros de esquema só aparecem em produção ou no E2E com `E2E_REUSE=1`).

## Recomendações futuras (não executadas por serem remoções ou mudanças de comportamento)

- Correspondência de fornecedor na importação por nome em chinês (hoje só por nome cadastrado, CNPJ e e-mail): acrescentar um nome alternativo ao parceiro.
- Programação de compra como cards no celular (a tabela rola na horizontal).
- Excluir container vazio em planejamento (hoje só encerra).
- Unificar `savePartyAction` com os campos de contato/WeChat (hoje um segundo formulário na tela do parceiro).

- Unificar `checkWeightDivergence` (peso declarado × medido) dentro de `compareInspection` quando todos os pedidos abertos tiverem snapshot.
- Reduzir as 3 notificações por evento (in-app, e-mail e WhatsApp mock) quando houver provedor real.

## Booking: os produtos antes da solicitação

- **Pedido do dono**: uma tela Booking, alimentada pela ficha técnica importada, em que cada linha da ficha é um produto (não uma variação), com filtro em qualquer coluna; é o que acontece antes da solicitação. Especificação completa em `docs/BOOKING.md`.
- **Tela** `/app/booking` (Pedidos → Booking; Wellmix com as funções comprador, gerente de produto, planner, cadastro e diretorias) e `/app/booking/[id]`: uma linha por produto com tudo o que veio da planilha, cartões das etapas (Novo, Em análise, Aprovado, Oferecido, Reservado, Virou solicitação, Descartado), filtro e ordenação em toda coluna (o filtro mora no endereço), 100 por página, e a barra de ações para as linhas marcadas (cliente e quantidades, mover, responsável, analisar no Superplan, gerar solicitação; este Booking saiu em 11/11/2026 e o Superplan em 24/11/2026).
- **Importação**: a ficha técnica ganhou a opção "Mandar para o Booking (um produto por linha)", que passa a ser a primeira e a marcada para quem abre o Booking; as outras duas continuam. Linhas com o mesmo código e só a cor diferente são um produto. O resultado de uma importação antiga ganhou "Mandar para o Booking" (relê o arquivo guardado; o produto com variações fica como está).
- **Vitrine**: produto que a planilha criou fica fora de tudo o que o cliente vê (vitrine, página do produto, carrinho, nova solicitação, busca por foto, fotos e documentos, kit novo) até ser aprovado no Booking. Produto que já existia entra como Aprovado (continua na vitrine). Só acrescenta restrição; produto sem linha no Booking segue igual.
- **Superplan** (saiu em 24/11/2026): ganhou o peso líquido ao lado do bruto, o peso bruto estimado (líquido + folga da embalagem, parâmetro novo, 8%) quando a ficha não traz o bruto, a Média do despachante como informação (não entra em conta nenhuma) e "Gravar no Booking". A mesma função monta a simulação na tela e na análise de várias linhas.
- **Banco**: tabela nova `bookings` (aditiva). Nenhuma coluna nova nas tabelas que já existiam; nenhuma tela, rota, campo ou dado saiu.
- **Removido (decisão do dono, 11/11/2026, exceção autorizada à evolução aditiva)**: o Booking antigo inteiro saiu (telas `/app/booking/products` e `/app/booking/[id]`, "Mandar para o Booking" na importação, "Gravar no Booking" no Superplan, bloco do Booking na Control Tower, preço desejado e fotos do Booking na cotação, tabela `bookings` no esquema). Vale o Booking por planilha (docs/BOOKING.md, docs/SUPPLIER_REQUESTS.md).

## Adicionar produto a uma solicitação antes do pedido

- Wellmix (só ela, decisão do dono) tem "Adicionar produto" na solicitação e no lote enquanto a solicitação não virou pedido nem foi cancelada (`REQUESTED`, `RFQ_OPEN`, `QUOTATION_RECEIVED`, `SUPPLIER_SELECTED`, `WAITING_DOWN_PAYMENT`). Abre o formulário de nova solicitação em modo `?addTo=<id>`: sem escolher cliente, solicitante, prazo ou observação (vêm da solicitação; prazo = SLA) e sem a busca por foto.
- Cada produto vira uma solicitação do MESMO lote (`groupId`; a solicitação sozinha passa a ser lote), com o mesmo número, cliente e solicitante (`addProductsToRequest` em `src/lib/services/requests.ts`). Cada um tem a própria cotação e vira o próprio pedido no sinal, como os demais produtos de um lote (decisão do dono: um pedido por produto). Falha no meio cancela (sem apagar) os produtos criados nessa chamada.
- Depois de adicionar, a tela vai para o lote, com o aviso e a RFQ do lote para os produtos novos.

## Painel de SLA por operador

- Especificação em `docs/SLA_PANEL.md`. Carteira de clientes (`parties.ownerUserId`), cargo e chefe (`users.jobLevel`, `users.managerUserId`), tela **Painel de SLA** (`/app/sla`, toda a Wellmix) e **Equipe e carteira** (`/app/team`, só admin). Pendências ganharam `customerId` (em memória) para cair no dono da carteira; atrasos de parceiros aparecem à parte para cobrança; % de etapas no prazo em 30 dias. Nenhuma tela ou regra antiga mudou: Pendências continua igual para todos.

## Telas por papel e por função (limpeza de acesso)

- Especificação em `docs/ACCESS.md`. Uma lista só de telas (`src/lib/auth/screens.ts`) e uma regra só (`screensFor`): admin vê tudo; operador vê o básico (Control Tower, Pendências, SLA, Notificações, Mensagens) mais as telas das funções marcadas em Equipe e divisões; cliente, fornecedor e parceiros têm a lista fixa do papel (as mesmas telas de antes). **Financeiro é só do administrador** (Financeiro, Contas a pagar, conta corrente, totais em dinheiro do Control Tower, painel Financeiro, pagamentos e margem no pedido, confirmação do sinal, condição de pagamento do fornecedor).
- Menu (`navFor(user)`), guarda das páginas (`requireScreen`, volta ao início com aviso), Server Actions (`assertScreen`/`assertAnyScreen`; as de pagamento, `assertRole(["admin"])`), Control Tower (faixa Financeiro e valores só com a tela Financeiro; aviso de acesso negado e de login sem função) e Equipe e divisões (coluna "Telas" calculada, aviso de login sem função).
- Nada removido: toda rota continua existindo; quem não a abre volta ao início com `?denied=tela`. Operadores já cadastrados veem só o básico até o admin marcar as funções.

## Solicitação: sai a tabela de comparação de cotações

- **Pedido do dono** (10/11/2026): a tabela "Comparação de cotações" (uma linha por fornecedor, com preço, prazo, condições, situação e os campos "Registrar cotação" pelo fornecedor) sai da tela da solicitação, para toda a equipe Wellmix.
- **Fica**: o cartão "Comparação de cotações" (âncora `#quotes-compare`, usada pelo Booking) com o ranking dos fornecedores e o formulário de escolha (valor ao cliente e sinal). Ele aparece quando há ranking ou cotação respondida para escolher.
- **Onde ver o que estava na tabela**: preço, prazo, condições, negociação e frete de cada cotação continuam na página da cotação (`/app/quotes/{id}`) e na tela Cotações; a Wellmix registra a resposta no lugar do fornecedor pela ficha da cotação. A Server Action `answerQuoteAction` continua (nada saiu do servidor).

## Cotação: sai o bloco "Programação de compra"

- **Pedido do dono** (10/11/2026): na tela em que o fornecedor responde a cotação (a análise do Booking), o bloco "Programação de compra" (início da produção, container, lotes) não aparece mais. A programação é do **pedido**, onde a compra está confirmada.
- **Cotação**: `PurchaseSheetFields` com `hideSchedule` (o bloco e a linha dele na tabela de blocos somem). O que já estava gravado na programação fica como está: o formulário não envia mais esses campos (`parseSheet` não mexe em campo ausente). "Início da produção" e "1º lote" deixam de ser exigidos para enviar (`QUOTE_UNREQUIRED`, `missingForQuote`).
- **Prazo de produção**: volta a ser informado direto, em dias (campo `leadTimeDays`, de 1 a 3650), em "Responder cotação". Sem ele o envio para em `lead_time_required`; valor ilegível aponta o campo. Cotações antigas sem o campo seguem valendo pelo "Saída em (dias)" da programação 1 (`leadTimeFromLots`).
- **Disputa de fornecedores** (guardada com a RFQ): o prazo é o da cotação e, sem data de início, a produção conta a partir de hoje (a "entrega" continua comparável).
- **Pedido**: nada muda na ficha de compra do pedido. Como a programação não vem mais da cotação, o fornecedor a preenche na Preparação (a ficha do pedido aponta "Início da produção" e "1º lote da programação" como o que falta); o resto da ficha e as fotos continuam vindo da cotação.
- Testes: `tests/unit/quote-lead-time-action.test.ts`, `tests/unit/quote-sheet.test.ts`; o E2E preenche a programação no pedido.

## Solicitação: dados em linha e sem a linha do tempo resumida (Wellmix)

- **Pedido do dono** (10/11/2026): na tela da solicitação, o cartão "Solicitações" mostra os dados em linha (uma coluna por informação, inclusive cada item da especificação), com `RequestInfoTable`, o mesmo padrão da cotação, na largura toda.
- O cartão "Linha do tempo" (5 passos resumidos) sai para a equipe Wellmix, que acompanha pelas "Etapas da solicitação". O cliente não tem as Etapas, por isso continua vendo a linha do tempo resumida.

## Pedido: fornecedor e parceiros veem só as próprias linhas em "Etapas do pedido"

- **Pedido do dono** (10/11/2026): na tabela "Etapas do pedido", o fornecedor (e cada parceiro) vê só o que é responsabilidade do próprio login. Regra pura em `src/lib/order-view.ts` (`stageRowFor`, `partRowFor`, `ORDER_PART_ROLES`), com teste em `tests/unit/order-view.test.ts`.
- **Etapa**: aparece quando o papel responde por ela ou tem item a preencher nela; o parceiro continua vendo a etapa que só lê (ex.: o despachante e o Embarque). **Parte do pedido**: fornecedor vê Documento do pedido, Ficha de compra e Produção e inspeção; a certificadora, a Certificação; a agência, as Artes; comex, despachante e agente de carga, Embarque e desembaraço. Pagamento ao fornecedor e Recebimento são só da Wellmix.
- A numeração das etapas continua a do fluxo inteiro (a mesma que a Wellmix vê). Wellmix e cliente continuam vendo todas as linhas. Os cartões de baixo e as permissões não mudaram: é só a tabela.

## "Como funciona" fora de todas as telas (10/11/2026)

Pedido do dono: retirar todos os "Como funciona" da ferramenta. Um interruptor só, `PAGE_HELP_ENABLED` em `src/components/page-help.tsx` (desligado): a caixa do cabeçalho (`PageHeader` → `PageHelp`) deixa de aparecer em todas as telas, e o bloco "Como funciona" da página do produto na vitrine também. Os textos (`help.*`, `explore.product.how.*`) e o componente ficam guardados; para voltar, basta ligar o interruptor. As explicações curtas dentro das etapas do pedido e o guia do Booking não mudam.

## Pedido: sai o índice "Ir para"

- **Pedido do dono** (10/11/2026): a barra "Ir para:" (atalhos para Resumo, Itens, Etapas, Pagamento ao fornecedor, Produção, Documentos…) sai do alto da tela do pedido, para todos os logins. As seções e as âncoras (`#order-stages`, `#production`…) continuam; a tabela "Etapas do pedido" já leva a cada parte pelo "Abrir".

## Solicitação: a linha do tempo resumida sai também para o cliente

- **Pedido do dono** (10/11/2026): o cartão "Linha do tempo" da solicitação sai para todos os logins (antes, só para a Wellmix). A situação continua no selo do alto da tela; a Wellmix acompanha pelas "Etapas da solicitação".

## Control Tower: a lista do quadrado aparece logo abaixo dele

- **Pedido do dono** (10/11/2026): a lista de pedidos de um quadrado ficava no fim da tela, longe do quadrado. Agora nenhuma lista aparece ao abrir a Control Tower; tocar num quadrado mostra a lista logo abaixo do bloco dele ("Antes de virar pedido", "Onde o pedido está agora", "Acontece ao mesmo tempo", "Problemas") ou, nas "Visões gerais", logo abaixo delas. Tocar de novo no quadrado escolhido fecha a lista.
- "Exceções" fica na largura toda, abaixo das visões gerais. `TowerBoardView` ganhou `detail` (a lista do quadrado escolhido); a visão geral "Pedidos ativos" não vem mais escolhida por padrão.

## Pedido: fornecedor entra pelo documento, certificadora vê tudo, arquivo assinado grande

- **Decisões do dono** (10/11/2026).
- **Fornecedor entra pelo documento do pedido**: na lista de pedidos, a linha do fornecedor abre `/app/orders/<id>/purchase-order` (`pipelineFor`). No alto do documento ele vê "Suas pendências neste pedido" (as de `pendingTasksFor` daquele pedido, cada uma com o atalho para onde se resolve) e o link "Etapas e pendências do pedido". Nenhuma tela saiu: a tela do pedido continua existindo para ele (já só com as linhas dele) e é onde parte das pendências se resolve.
- **Certificadora vê tudo do pedido** (substitui o "sem preço nem cliente" da entrega do selo): cliente, FOB e preço dos itens na tela do pedido, a ficha com o bloco Preço e o documento do pedido para ler (`canViewOrderDocument`); assinar continua só da Wellmix e do fornecedor (`signOrderDocument` recusa). `CERTIFIER_HIDDEN_FIELDS` ficou vazia e é o ponto para tirar campos depois.
- **Documento assinado grande**: entregue pela #218 (`FileAutoInput`, `signedFileKey`): arquivo acima do teto da requisição sobe direto ao armazenamento. Nada apaga esse arquivo com o tempo: ele só sai com a limpeza de dados de teste.
- Testes: `tests/unit/cert-seal.test.ts`, `tests/unit/order-signature.test.ts`.

## Início da produção automático (contrato assinado + prazo das Configurações)

- **Pedido do dono** (10/11/2026): ninguém digita o "Início da produção". É uma parametrização das Configurações (`productionStartDays`, dias depois do contrato assinado; padrão 0 = o dia da assinatura) e o prazo começa a contar quando o contrato fica assinado (a assinatura do fornecedor, a segunda, no documento do pedido).
- **Regra** em `productionStartFor` (`order-signature.ts`): dia da assinatura do fornecedor (Brasília) + `productionStartDays`. Ao assinar, `applyProductionStart` grava a data na ficha de compra e no acompanhamento da produção (de onde contam os follows de 5, 15 e 25 dias) e registra na auditoria; falha aqui não derruba a assinatura (a tela mostra a data calculada do mesmo jeito).
- **Telas**: na ficha de compra (Programação de compra) e no cartão Produção do pedido o campo fica só para ler, com a explicação; antes da assinatura fica em branco e as datas de saída aparecem depois. O campo deixou de ser obrigatório (`SHEET_REQUIRED_FIELDS`), então não trava mais a ficha. `saveSheet` e `savePlan` ignoram a data digitada quando o pedido tem documento para assinar.
- **Pedido antigo**, sem documento para assinar: continua com a data informada à mão (nada se perde). Data já gravada antes da regra fica como está até a assinatura.
- **Em aberto**: reassinatura (assinatura devolvida e refeita) recalcula a data pelo dia da nova assinatura; mudar o prazo nas Configurações não mexe em pedido já assinado com a data gravada.
- Testes: `tests/unit/order-signature.test.ts`, `tests/unit/production.test.ts`; o E2E confere o campo automático.

## Programação de compra é da Wellmix (sai da ficha do fornecedor)

- **Pedido do dono** (10/11/2026): quem faz a Programação de compra (lotes, caixas, container) é a Wellmix; ela não deve aparecer para o fornecedor nem ser pendência dele.
- **Fornecedor**: o bloco "Programação de compra" não aparece na ficha de compra do pedido (`PurchaseSheetFields`, público `supplier`); o item "Ficha de compra" conclui sem ela (`supplierMissing`, `syncRequirements`) e o "Falta: ..." do pedido deixa de citar o 1º lote. O que ele mandar nesses campos não é gravado (`SCHEDULE_FIELDS` em `saveSheet`).
- **Wellmix**: vê e preenche a programação na ficha do pedido; para ela o 1º lote continua aparecendo como pendência da ficha. O item "Ficha e imagens validadas pelo comprador" só conclui com a programação feita (`scheduleDone` no `submitRequirement`; erro `schedule_required` com o caminho). Pedido sem ficha de compra não tem essa trava.
- Nenhuma tela ou campo saiu: a programação continua na ficha, agora só para a Wellmix (e para a certificadora ler). A ficha mestre do produto não mudou.
- **Em aberto**: programação que o fornecedor já tinha gravado em pedidos em andamento continua lá (a Wellmix confere); se o despachante ou outro parceiro deve ver a programação.
- Testes: `tests/unit/purchase-sheet.test.ts`, `tests/unit/sheet-prefill.test.ts`, `tests/unit/sheet-quantity.test.ts`, `tests/unit/workflow.test.ts`; o E2E faz a programação como Wellmix.

## Início da produção: prazo por fornecedor (só o administrador)

- **Decisão do dono** (10/11/2026): o prazo "dias depois do contrato assinado" é de **cada fornecedor**, e quem informa é o administrador. Sem ajuste manual da data no pedido.
- **Onde**: no cadastro do fornecedor (`/app/parties/<id>`), cartão "Início da produção" (só o administrador vê e grava; `saveSupplierProductionStartAction`, `setSupplierProductionStartDays`, com auditoria). Em branco, vale o padrão das Configurações (`productionStartDays`).
- **Dado**: guardado em Configurações, na chave `productionStartDaysBySupplier` (fornecedor → dias), para não exigir publicação de esquema. `productionStartFor` usa o prazo do fornecedor do pedido e, sem ele, o padrão.
- Vale para as próximas assinaturas: pedido já assinado, com a data gravada, não muda quando o prazo muda.
- Teste: `tests/unit/order-signature.test.ts`.

## Control Tower: Exceções e Visão comercial por container abrem por quadrado

- **Pedido do dono** (10/11/2026): os cartões "Exceções" e "Visão comercial por container" deixam de ficar abertos no fim do painel. Cada um ganhou um quadrado em "Visões gerais" (com a contagem); tocar abre o cartão logo abaixo (`/app?filter=exceptions` e `/app?filter=commercial`), tocar de novo fecha. Nada saiu: o conteúdo e as permissões são os mesmos (a visão comercial continua só para quem tem o Financeiro). Código em `src/components/control-tower.tsx`.

## "Pedido criado" passa a se chamar "Pedido pré-aprovado"

- **Pedido do dono** (10/11/2026): a primeira etapa do pedido e a situação da solicitação que virou pedido se chamavam "Pedido criado", mas o pedido só está de fato criado depois das assinaturas do documento, quando vai para a produção. O nome passa a ser "Pedido pré-aprovado" (en "Order pre-approved", zh "订单预批准").
- **Onde mudou** (só texto): etapa `ORDER_CREATED`, situação `ORDERED` da solicitação, programação de compra do catálogo, próximo passo do Booking, aviso ao fornecedor, ajuda da tela de solicitações, recusa da assinatura, pendência da arte e o item de revisão "sem valor FOB". As chaves do código e do banco (`ORDER_CREATED`, `ORDERED`) não mudaram: nenhum dado foi alterado.

## Programação de compra vira pendência do administrador

- **Decisão do dono** (10/11/2026): quem faz a Programação de compra é a Wellmix, o administrador. Pedido na Preparação, com ficha de compra e ainda sem o 1º lote, aparece em "Minhas pendências" do administrador como "Fazer a programação de compra: pedido #N", com o atalho para a ficha e o prazo da etapa. Some quando o 1º lote é gravado.
- Pendência derivada (não é item de etapa): `pendingTasksFor` em `src/lib/services/tasks.ts`, tipo `purchase_schedule`. A trava na validação da ficha (`schedule_required`) continua.
- Teste: `tests/unit/purchase-sheet.test.ts`.

## Pendências do fornecedor: etapas em faixa de fluxo

- **Pedido do dono** (10/11/2026): os quadrados das etapas em "Minhas pendências" do fornecedor ficam pequenos, um ao lado do outro, com seta entre eles, como um fluxo de processo (`SupplierSteps` em `src/components/task-list.tsx`). Cada um mostra o número da etapa, o nome e a contagem quando há pendência; o texto do que fazer aparece ao escolher a etapa (e na dica do quadrado). Em tela estreita a faixa rola para o lado. Filtros e contagens não mudaram.
- **Cores por situação** (dono, 10/11/2026): cada etapa da faixa usa as cores dos selos do sistema: vermelha com alguma pendência atrasada, amarela com pendência no prazo, verde concluída ou sem nada a fazer. Legenda logo abaixo da faixa; a etapa escolhida ganha um contorno escuro.

## Produção: nome e endereço da fábrica entram sozinhos

- **Pedido do dono** (10/11/2026): no cartão Produção do pedido, quando o fornecedor é a fábrica, o nome e o endereço da fábrica não precisam ser digitados: só o ETD. O nome vem do cadastro do fornecedor; o endereço, do cartão do fabricante confirmado na cotação e, sem ele, do cadastro (endereço, cidade, país). `supplierFactory` em `src/lib/services/production.ts`.
- Os campos já aparecem preenchidos na tela e continuam editáveis; salvar como "Fábrica" com eles em branco grava os do fornecedor. Passar a "Trade" limpa o que era do próprio fornecedor (a fábrica é outra empresa e tem de ser informada; a inspeção continua exigindo o endereço).

## Pendências da agência: filtros por etapa, como os do fornecedor

- **Pedido do dono** (10/11/2026): a tela "Minhas pendências" da agência ganha a mesma faixa de etapas do fornecedor (quadrados em fluxo, cores por situação, legenda). O caminho dela tem três etapas: **Arte na cotação** (briefing de embalagem), **Arte do pedido** (item de arte da etapa Arte e embalagem) e **Selo na arte** (selo de certificação a aplicar). O grupo da pendência da agência vira `agency.<etapa>` (`AGENCY_STEPS` em `tasks.ts`); só a lista da própria agência muda. O componente da faixa (`SupplierSteps` em `task-list.tsx`) passou a receber o caminho de quem vê.
- Teste: `tests/unit/packaging-brief.test.ts`.

## Aprovação do pré-custo: administrador aprova todos os níveis de uma vez

- **Pedido do dono** (10/11/2026): com a conta do administrador, dá para aprovar todas as etapas da aprovação do pré-custo num clique. No cartão "Aprovação do pré-custo", quando ainda há mais de um nível pela frente, o administrador vê o botão "Aprovar todos os níveis" (o "Aprovar" continua, para um nível só). Cada nível fica registrado no nome dele e na auditoria; o último segue o caminho normal (grava a escolha do fornecedor). Só o administrador pode (`decideApproval` com `allLevels`, `decideAllLevelsAction`).
- Teste: `tests/unit/approval-deferred.test.ts`.

## Certificação: quadro em destaque "Memorial (selo)"

- **Pedido do dono** (10/11/2026): no cartão Certificação do pedido, o envio do selo ganha um quadro em destaque no alto, com o nome **Memorial (selo)** (o passo `cert_seal` mudou de rótulo; o dado é o mesmo). O quadro diz que, ao anexar, o arquivo fica vinculado ao pedido, o pedido segue e a agência passa a ver o selo. Depois de enviado, o quadro fica verde, com o link do arquivo; a certificadora ainda pode enviar de novo. Na tabela, as linhas do selo vêm primeiro e a linha do passo aponta para o quadro.
- `ImportFlowCard` ganhou `featured` e `featuredHint`. O texto da certificadora que ainda dizia "sem preço" foi corrigido (ela vê o preço desde a decisão anterior).
- O E2E envia o selo pelo quadro.
- **Selo e memorial no mesmo quadro** (dono, 10/11/2026): o quadro em destaque passou a ter dois campos, **Selo** (`cert_seal`, o que libera o pedido e vai para a agência) e **Memorial descritivo** em PDF (`cert_memorial`, opcional). A certificadora do pedido também anexa o memorial, e o que ela anexa já vale (não pede validação). Laudo e registro saíram da tela e ninguém ganha mais pendência de começar memorial, laudo ou registro: o PDF basta para a próxima etapa. Pedido antigo com laudo ou registro já preenchidos continua mostrando e seguindo o caminho dele (nenhum dado some).

## Busca enquanto digita nas listas

- **Pedido do dono** (10/11/2026): o campo de busca filtra sozinho a cada pausa na digitação, sem apertar "Buscar". Componente `LiveSearch` (`src/components/live-search.tsx`), colocado dentro do formulário de busca (GET): o resultado continua no endereço, o botão continua valendo e a paginação volta ao início. Ligado em Fornecedores e Clientes (`_party-accounts/list.tsx`), Produtos, Solicitações, Estoque, Seleção do Booking e Vitrine. Ficou de fora a tela de produtos do Booking (o campo dela é recriado a cada busca e perderia o cursor).

## Control Tower: a faca (die-cut) vai para o bloco do pedido

- **Pedido do dono** (11/11/2026): o quadrado "Faca (die-cut)" estava em "Antes de virar pedido" e contava solicitações. No fluxo novo a faca é do pedido: o fornecedor manda no começo de "Arte e embalagem", antes de a agência fazer a arte. O quadrado passa para "Onde o pedido está agora", entre "Validação da ficha" e "Arte da embalagem" (`ordDieline` no lugar de `reqDieline`).
- Conta os pedidos em "Arte e embalagem" cuja faca obrigatória ainda não chegou (briefing do pedido); com a faca, o pedido passa a "Arte da embalagem". Cada pedido continua num quadrado só. Solicitação esperando a faca aparece só no quadrado da etapa dela (decisão do dono: sem quadrado de faca na cotação). O Progresso da lista de Pedidos não muda (a faca conta no passo "Arte da embalagem").

## Tela inicial (login) sem a explicação do fluxo

- **Pedido do dono** (10/11/2026): a tela de login deixa de mostrar "O fluxo de importação" (os dois parágrafos, os passos numerados, "Quem usa o portal" e a nota das etapas). O painel da marca fica só com o logotipo, o nome do portal e o lema. Os textos continuam no dicionário (`src/i18n/help.ts`) e nada mudou no login. Código em `src/app/login/page.tsx`.

## Aplicativo (PWA) e responsividade em qualquer aparelho

- **Pedido do dono** (10/11/2026): transformar o sistema em PWA, responsivo em notebook, MacBook, iPad, iPhone e Galaxy. Especificação em `docs/PWA.md`.
- **Novo**: service worker (`public/sw.js`, só arquivos públicos e a tela sem conexão), tela "Sem conexão" (`public/offline.html`), convite para instalar (`src/components/pwa-install.tsx`), atalhos do ícone e janela própria no manifesto, viewport de tela toda com margens seguras e campos de 16 px no iPhone/iPad.
- **Correção**: a tabela de blocos da ficha de compra estourava a página no celular (`purchase-sheet-fields.tsx`).
- Nada foi removido; dados do portal nunca ficam guardados no aparelho. Teste: `tests/unit/pwa.test.ts`.

## Control Tower pelo processo de hoje (11/11/2026)

- **Pedido do dono**: a torre mostra o processo verificado em código (Booking, seleção e solicitação ao fornecedor, pedido de compra com três raias, contrato com as duas assinaturas, produção e inspeção, embarque, porto, entrega e encerrado), por etapa e com os pontos de ação em cima, cada perfil vendo só o que pode resolver. O fluxo antigo (solicitação do cliente, RFQ, ficha de compra) saiu da torre; o Financeiro continua acima de tudo.
- **Pedidos importados do Sankhya** (sem `orders.flow`): aparecem pela etapa da TOP, só como visibilidade (sem raias, contrato, atraso nem bloqueio do portal).
- **Substituição autorizada** (exceção à evolução aditiva, decisão do dono): os 50 quadrados passo a passo e o componente `tower-board.tsx` saíram; o Progresso da lista de Pedidos passou a usar os mesmos passos (`journey.ts`: pedido criado, preparação, contrato; as solicitações do cliente continuam com os passos de antes). Nenhuma tabela, rota ou coluna mudou. Detalhes em docs/WORKFLOW.md ("Control Tower: por etapa").

## Fornecedores e Clientes: criar o acesso no cartão "Logins da empresa"

- **Pedido do dono** (11/11/2026): na tela do fornecedor (e do cliente), aba Informações, o cartão "Logins da empresa" ganha o formulário "Criar acesso": nome, login ou e-mail, senha (já vem uma sugestão) e idioma. O login nasce preso àquele cadastro, com o papel dele (fornecedor ou cliente), pela mesma regra de sempre (`createPortalLogin`). Só a Wellmix vê o formulário. Depois de criar, a tela volta para o mesmo cartão com a confirmação; login repetido ou inválido mostra o aviso ali.
- `createUserAction` aceita o campo `from` (só `/app/suppliers/<id>` ou `/app/customers/<id>`) para voltar à tela de origem. O formulário de `/app/parties/<id>` continua igual.

## Equipe: criar logins novos da equipe Wellmix

- **Pedido do dono** (11/11/2026): a tela Gestão → Equipe e divisões só listava os logins que já existiam; não havia onde criar um. Novo cartão "Novo login da equipe" (só o administrador): nome, login (e-mail ou nome de usuário), senha (vem uma sugestão), tipo de acesso (equipe ou administrador) e o lugar na hierarquia (cargo, divisão, a quem responde e funções). Opção de pedir a troca da senha no primeiro acesso (marcada por padrão).
- Depois de criar, abre "Editar acessos" da pessoa, onde as telas podem ser marcadas uma a uma (docs/ACCESS.md). A hierarquia e as regras de acesso já existiam (cargo, chefe, divisão, funções, telas personalizadas); faltava criar o login.
- `createTeamLoginAction` (`src/app/app/actions/team.ts`) usa `createPortalLogin` (a mesma criação dos acessos de fornecedor e cliente: conta de login + cadastro, desfeita se uma das duas falhar) e `setTeamMember`. Login repetido, login inválido e senha curta voltam com o motivo. Auditoria: `user.create` e `team.member`. Sem mudança no banco.

## Seleção de itens: a aba Itens só agrupa

- **Pedido do dono** (11/11/2026): a aba Itens da Seleção (`/app/booking/selection`) é a tela de agrupamento; não deve abrir solicitação. Saíram dela o quadro "Abrir solicitação ao fornecedor" e as colunas "Escolher" e "Alternativa" (que só serviam a ele). Ficam a busca, os filtros, a caixa "Agrupar" e a cesta "Agrupar para seleção".
- A solicitação ao fornecedor continua abrindo na aba Seleção, com o grupo (item escolhido, alternativas, quantidade e o que a Wellmix precisa). Nada mudou no servidor nem no banco. E2E: `booking-selection.spec.ts` e `booking-supplier-request.spec.ts` agrupam antes de abrir.

## Produto: todas as caixas recolhidas

- **Pedido do dono** (11/11/2026): na tela do produto (`/app/products/[id]`), as outras caixas ficam minimizadas como as quatro do cadastro: Fornecedores, Variações, Ficha de compra (mestre, com o selo da situação na barra), Fotos, Medições, Oportunidade de compra, NCM, Certificações, Atributos, Sugestão por foto e Ciclo. Nada saiu da tela; só mudou a forma de ver.
- `FoldSection` (`src/components/fold-section.tsx`) é a caixa; `FoldMemory` (`src/components/fold-memory.tsx`) lembra as abertas por produto na aba do navegador (a tela volta igual depois de salvar) e abre a caixa quando um link (#âncora) ou um campo que falta leva para dentro dela. Sem mudança no servidor nem no banco. E2E: `gotoProduct` abre as caixas antes de usar a tela.

## Solicitação ao fornecedor: conversa na coluna da direita, embaixo do Booking

- **Pedido do dono** (11/11/2026): na tela da solicitação ao fornecedor (`/app/supplier-requests/<id>`), o cartão "Negociação e conversa" sai da coluna larga e vai para a coluna da direita, embaixo do cartão Booking, em formato compacto (formulários um embaixo do outro). Para o fornecedor, que não tem o cartão Booking, a conversa fica no fim da mesma coluna. Nada mudou na negociação em si. Código em `supplier-requests/[id]/page.tsx` e `_components/negotiation.tsx`.

## Solicitação ao fornecedor: tabela, linha do tempo e chat flutuante

- **Pedido do dono** (11/11/2026): a tela abre numa tabela dos produtos (fornecedor e Wellmix), com condições iniciais e finais; a conversa sai do cartão "Negociação" e vira um chat flutuante no canto inferior direito; o histórico vira a linha do tempo. O cartão "Negociação" continua na coluna da direita, embaixo do Booking (item acima), só com a contraproposta e a resposta a ela. Detalhes em docs/SUPPLIER_REQUESTS.md.

## Solicitação ao fornecedor: uma solicitação só, com vários produtos

- **Pedido do dono** (11/11/2026): ao abrir a solicitação de um ou de vários grupos na Seleção, chegavam ao fornecedor várias solicitações (uma por produto). Agora os produtos abertos juntos para o mesmo fornecedor viram **uma solicitação só**: um número, uma linha na lista, um aviso, e os produtos dentro (2.1, 2.2…).
- Aditivo: `supplier_requests.batchId` (novo, opcional). O registro continua um por produto, com a sua resposta, negociação e decisão. As antigas, sem `batchId`, continuam uma por produto (nenhum dado muda). Detalhes em docs/SUPPLIER_REQUESTS.md ("Uma solicitação, vários produtos").

## Seleção de itens: blocos resolvidos em cima, com solicitação aberta embaixo

- **Pedido do dono** (11/11/2026): na aba Seleção, os blocos ficavam misturados. Agora há três partes, cada uma com título e contagem: em cima os resolvidos que esperam a solicitação, depois os blocos por resolver e, separados embaixo, os que já têm solicitação aberta. Só a ordem da tela mudou; nada no servidor nem no banco.

## Barra da Wellmix fixa no alto em todas as telas

- **Pedido do dono** (11/11/2026): o cabeçalho do portal (marca, idioma, conta e menu) fica fixo no alto e não some ao rolar (`sticky top-0` em `src/app/app/layout.tsx`). A altura dele fica na variável `--wm-header` (`globals.css`: uma faixa no celular, duas a partir do tablet), usada para os saltos de seção caírem abaixo dele (`scroll-padding-top`) e para os painéis laterais que acompanham a rolagem (Control Tower, vitrine e carrinho; e o Superplan, até sair em 24/11/2026) ficarem abaixo dele. Na impressão o cabeçalho volta a ser comum.

## Outros parceiros: Trading, Factory, Supplier e GP, tipos criados no painel e Gestão de telas

- **Pedido do dono** (11/11/2026): quatro tipos novos em destaque (Trading, Factory, Supplier, GP), criar tipos pelo painel, usuários com login em cada um (entram com as telas do Fornecedor) e a Gestão de telas para liberar, copiar e comparar telas entre tipos de login externo. Decisões do dono: são parceiros à parte (não entram como fornecedor nas operações); o seletor DEMO fica desligado em produção. Detalhes em docs/PARTNER_TYPES.md e docs/PARTNER_ACCESS.md.
- **Correção**: o Novo parceiro aberto por Outros parceiros vinha com "Fornecedor" marcado (padrão do formulário compartilhado). Agora vem o tipo do filtro, ou nada marcado; Cliente e Fornecedor só aparecem quando a tela é aberta por eles.
- **Segurança**: telas internas e telas de outra classe de login ficam no catálogo, mas não podem ser liberadas a um perfil para o qual não foram revistas (algumas não filtram os dados para outro papel).
- Aditivo: tabela `partner_types`, `parties.partnerTypeId`, valores novos em `parties.type`; a configuração de telas fica em `settings` (`partnerAccess`). Acordos comerciais e comissões: só o levantamento (docs/PARTNER_TYPES.md).

## Outros parceiros: gerar login de acesso à vista

- **Pedido do dono** (11/11/2026): a criação do login já existia no cadastro do parceiro, mas ficava escondida no meio da tela. Agora há o botão "Gerar login de acesso" no topo do cadastro, a coluna "Login de acesso" na lista (quantos logins o parceiro tem, ou o link para gerar) e o cadastro novo abre direto no quadro de acesso. Sem mudança no servidor nem no banco.

## Acordos comerciais, comissões e liquidação

- **Pedido do dono** (11/11/2026): Gestão → Acordos e comissões. Acordo padrão por tipo de parceiro e exceção individual; regras combináveis (percentual por linha, sobre venda, custo ou recebido, com faixas; fixo; por unidade; bônus por sucesso; piso e teto); precedência com conflito bloqueando a ativação; versões com vigência; simulador com o mesmo cálculo da apuração; apuração única por pedido, acordo e beneficiário, disparada pelos eventos do pedido; aprovação; liquidação manual parcial ou total; estorno ligado ao original no cancelamento; auditoria. Só o administrador.
- Aditivo: tabelas `commission_agreements`, `commission_entries`, `commission_payments`, `commission_events`; rota `/app/commissions` (tela Financeiro). O que ficou de fora está em docs/COMMISSIONS.md ("Ainda não").

## Gestão de telas: liberar telas de outro tipo de login

- **Pedido do dono** (11/11/2026): a Gestão de telas não deixava liberar a um perfil uma tela feita para outro tipo de login. Destravado: qualquer tela de login externo vai para qualquer perfil (conceder e copiar). Antes, cada tela foi conferida aberta por outro papel; só Multas mostrava dados de todos e foi corrigida (fora a Wellmix e o jurídico, cada login vê só as multas da própria empresa).
- As telas cujo conteúdo é só do papel de origem (vitrine, solicitações, solicitações ao fornecedor, fretes…) abrem sem dados em outro perfil; a Gestão de telas avisa na linha. Adaptar o conteúdo é decisão tela a tela (docs/PARTNER_ACCESS.md).
- Pontas fechadas: Pendências, Mensagens e Notificações conferem a tela do perfil; o cliente sem a vitrine não entra em ciclo de redirecionamento; o tarifário não quebra para login sem empresa; o cartão do fabricante só é editado por login de fornecedor da própria empresa.
- **Revisão independente antes de publicar** (cinco frentes: telas do cliente, telas de parceiro, telas comuns, ações do servidor e o próprio diff). Corrigido o que ela achou: a Nova solicitação mostrava o catálogo de produtos (sem preço) a qualquer perfil com a tela Solicitações, e agora só abre para o cliente e a Wellmix (a ação também recusa antes de consultar produto); o envio de um requisito do pedido confere quem pode preencher antes de gravar o arquivo; arquivo já registrado não é apagado por um reenvio recusado; login sem empresa não casa com pedido sem parceiro.
- Revogar passou a valer também fora da página: ações do chat, das mensagens e dos avisos, o painel, os ícones e os botões de conversa, a faixa de mensagem nova e o sino seguem o perfil; sem Pendências o início fica só com a saudação; o carrinho, o zip das artes e as telas de NCM e classificação fiscal do despachante conferem a tela. Em Multas, os botões de situação ficam com a Wellmix e o jurídico; no Tarifário, outro perfil vê a tela vazia em vez de erro. Para os perfis de fábrica (nada mudado na Gestão de telas), as telas e os dados seguem como estavam; a única diferença visível é o link de evidência da tela Multas, que o jurídico via e não abria (arquivo interno) e agora só aparece para a Wellmix.
- **Acertos finais da revisão** (só para perfil alterado na Gestão de telas; o padrão de fábrica não muda): os Orçamentos do cliente não mostram pendências sem a tela Pendências, nem pedidos em andamento sem Pedidos; o "Comprar de novo" do pedido entregue pede a tela Solicitações; o documento do pedido não lista as pendências do fornecedor sem Pendências; o aviso de mensagem nova no sino não vai para perfil sem Mensagens.
- **Em aberto, para o dono decidir**: na página do pedido, o cliente e o fornecedor ainda veem todas as multas daquele pedido, com o nome do responsável (falha antiga, apontada pela revisão). Corrigir muda o que eles veem hoje; ficou registrado em docs/PARTNER_ACCESS.md ("Em aberto").

## Booking: o login de Trading abre a tela e vê só os bookings dele

- **Pedido do dono** (11/11/2026, urgente): os logins de Trading têm de ver a tela Booking. Escopo confirmado por ele: só os bookings da empresa dele, sem os de outros fornecedores e sem a análise de viabilidade e margem da Wellmix.
- A Trading (`type:trading`) passa a nascer com as telas do Fornecedor **mais o Booking**, no menu em Pedidos. Vê os bookings em que a empresa dela é o responsável ou o fornecedor e, dentro de cada um, os itens da planilha (código, nome, preço, MOQ, caixa, cubagem, medidas, material). Só leitura. Booking de outra empresa não abre nem pelo endereço; importar, Seleção de itens e convite continuam só da Wellmix. Detalhes em docs/BOOKING.md ("Booking do Trading").
- **Gestão de telas**: o Booking deixou de ser "interna da Wellmix" e pode ser liberado a outro perfil (Factory, Supplier, GP, Fornecedor…). É a primeira tela interna **adaptada** (`ADAPTED`): só entra nessa lista a tela que ganhou uma visão própria para o login externo. Perfil de Trading já alterado na Gestão de telas ganha o Booking sozinho; depois da gravação seguinte, vale o que o administrador marcar (`extrasDecided`).
- Aditivo: nenhuma tabela, coluna, rota ou tela saiu ou mudou para a Wellmix; a visão do externo é um serviço à parte (`src/lib/services/booking-partner.ts`), e as rotinas do Booking continuam recusando quem não é da Wellmix. Sem mudança no banco.
- **Correção achada no caminho** (defeito antigo, de 29/10/2026): todo parceiro criado em "Novo parceiro" nascia **inativo**, porque a caixa de status só existe na edição e a ação lia a falta dela como "desligado". Parceiro inativo não entra nas listas de escolha (responsável pelo booking, convite, parceiros do pedido), então a Trading recém-criada não podia virar responsável de um booking. Agora o cadastro novo nasce ativo; na edição continua valendo a caixa. Os cadastros que já nasceram inativos não foram mexidos (é dado de produção: o dono ativa na tela do parceiro ou pede).
- **Fica para o dono decidir**: a Trading enviar o próprio booking pela tela, ver as fotos dos itens e ser avisada quando um booking passa a ser dela.

## Booking: o Trading lança o booking dele

- **Pedido do dono** (11/11/2026, com a tela do Trading vazia): tem de ser possível lançar o booking que o Trading faz; ele só vê os bookings dele.
- Botão **Lançar booking** na tela Booking do login externo: sobe a planilha (as colunas de sempre) e a moeda. O booking nasce em rascunho, com a empresa dele como responsável e sem dono interno; quem da Wellmix abre o Booking é avisado e segue como em qualquer booking. Ele acompanha na lista dele ("Em conferência na Wellmix", "Conferido pela Wellmix"); corrigir, fechar e cancelar continuam com a Wellmix. Detalhes em docs/BOOKING.md ("Booking do Trading").
- Pode lançar quem tem a tela e é de um cadastro ativo que responde por booking (fornecedor, Trading, Factory, Supplier, GP, tipo criado no painel). Cliente, agência e os demais só consultam.
- **Regra de "os dele" mais apertada**: o booking é de quem **responde** por ele (o responsável; sem responsável, o fornecedor), a mesma regra de para quem vão as solicitações. Antes valia "responsável ou fornecedor": com o lançamento, a fábrica citada na planilha de uma trading veria o preço da trading. Em produção nenhum booking tinha responsável e só a Trading tinha a tela, então ninguém perdeu acesso a nada.
- **Travas**: 20 lançamentos por empresa em 24 horas; chave de arquivo enviada por login externo tem de ser de um arquivo recém-subido (vale também para a resposta ao convite, docs/historico/BOOKING_INVITES.md).
- Aditivo: `/app/booking/import` passa a mostrar o formulário do parceiro para o login externo que pode lançar (antes voltava para a lista); a Wellmix continua com a tela dela. As regras de responsável foram para `src/lib/booking-lots.ts` (o serviço as reexporta). Sem mudança no banco.
- **Fica para o dono decidir**: o parceiro corrigir ou cancelar o booking que lançou, ver as fotos dos itens, baixar um modelo de planilha e ser avisado quando um booking passa a ser dele ou é conferido.

## Booking do parceiro: conferir os campos e "Enviar para Wellmix Conferir"; Factory, GP e Supplier

- **Pedido do dono** (12/11/2026, depois de lançar o Booking nº 3 pelo login da Trading): ao lançar, os campos têm de ficar abertos para digitar, já preenchidos pela planilha, com um botão "Enviar para Wellmix Conferir"; e os tipos Factory, GP e Supplier de Outros parceiros recebem esse Booking.
- **Lançar virou dois passos**. Carregar a planilha cria o booking **em preenchimento** (situação nova `preparing`, antes do rascunho): todos os campos da planilha aparecem numa tabela, abertos e preenchidos, e cada um grava ao sair dele; os obrigatórios em branco ficam destacados. **"Enviar para Wellmix Conferir"** dá o número ao booking, passa para rascunho, roda a aproximação de NCM e avisa quem da Wellmix abre o Booking. Antes do envio ele pode **descartar**. Detalhes em docs/BOOKING.md ("Booking do Trading").
- **A Wellmix não vê o booking antes do envio** (lista, tela, Seleção, NCM do despachante, convites, painel) e as rotinas dela o recusam. O número só é gasto no envio, para a sequência dos bookings não ter buracos.
- **Factory, Supplier e GP** nascem com a tela Booking, como a Trading (`PROFILE_EXTRA`). O Fornecedor e os tipos criados no painel continuam recebendo pela Gestão de telas.
- O que mudou para quem já usava: o booking que o parceiro carrega não vai mais direto para a Wellmix; fica com ele até o envio (o Booking nº 3, já enviado, não muda). O aviso à Wellmix saiu do carregamento e foi para o envio.
- Aditivo: situação nova no enum (`BOOKING_LOT_STATUSES`), sem coluna nova; a coluna é texto no Supabase (nada a publicar) e o `appwrite.config.json` foi gerado de novo. Nenhuma tela, rota ou campo saiu.
- **Fica para o dono decidir**: a Wellmix devolver o booking para o parceiro corrigir; fotos dos itens e modelo de planilha para o parceiro; avisos ao parceiro; lembrete do booking carregado e não enviado; a Wellmix enxergar os bookings ainda em preenchimento.

## Booking: a coluna Capacidade mostra e aceita o tamanho (letras)

- **Achado do dono** (12/11/2026): ao carregar a planilha de porta-retratos, a coluna "Capacidade (ml)" vinha vazia, com a planilha preenchida.
- **Causa**: nesses produtos a coluna traz um tamanho ("8X10", "A4"), não mililitros. O leitor guardava o texto em `sizeText`, mas nenhuma tela do booking o mostrava e o campo só aceitava número.
- A coluna passou a se chamar "Capacidade (ml ou tamanho)": mostra os mililitros ou o tamanho e aceita os dois ao digitar. Vale para o parceiro e para a Wellmix (tela do booking, Seleção de itens e solicitação ao fornecedor). Para fechar o booking, o tamanho vale como capacidade. Detalhes em docs/BOOKING.md ("Capacidade: mililitros ou tamanho").
- Os bookings já carregados passam a mostrar o tamanho sem novo envio. Sem mudança no banco; a cópia do item da solicitação ganhou o campo opcional `sizeText`.
- **Em aberto**: a ficha de compra e a ficha do produto continuam só com mililitros.

## Login de Trading aparecia como "Fornecedor"

- **Achado do dono** (12/11/2026): no pé do menu, embaixo do nome, o login da Trading mostrava "Fornecedor".
- **Causa**: Trading, Factory, Supplier, GP e os tipos criados no painel entram com o papel do Fornecedor (as telas saem do perfil do tipo), e o menu mostrava o nome do papel.
- Agora aparece o **nome do tipo** (o que o administrador deu, no idioma de quem lê): embaixo do nome no menu, no cartão da conta e, na ficha do parceiro, na lista de logins e no campo "Papel". O Fornecedor de verdade e os outros papéis continuam com o nome do papel. Regra em `loginTypeLabel` (docs/PARTNER_TYPES.md, regra 13).
- Só o nome mostrado mudou: o papel gravado no login continua `supplier`, as telas e as permissões são as mesmas. Sem mudança no banco.
- O cadastro e o catálogo de tipos do login são lidos uma vez por página (a sessão e o rótulo usam a mesma leitura).
- **Não muda**: as telas que citam o papel de uma etapa ou de um aviso ("Fornecedor" como responsável no pedido) continuam com o nome do papel.

## Programação de compra: o gerador parte da quantidade, com ajuste por rodada e margem de 5%

- **Pedido do dono** (12/11/2026, com a tela da Seleção): "o gerador de programação tem que ser todo baseado na quantidade de produto; a quantidade dita quantos containers"; um botão em cada rodada para aumentar ou diminuir as peças e encher o container que não está cheio; e 5% de margem para o container contar como cheio. Confirmado por ele: informa-se o número de rodadas; "Containers por rodada" fica só informativo; cheio é de 95% a 100% (nunca acima da capacidade).
- **O que estava errado**: o gerador "pela cubagem" (feito no mesmo dia) pedia os containers por rodada e montava uma rodada por container cheio: 3.000 peças viravam uma rodada só, e o atalho para completar o container ficava no gerador, só para a última rodada. A regra que o dono já tinha é a da ficha de compra (total + nº de programações, containers calculados, "Aumentar/Reduzir" para fechar o container).
- **Agora** (docs/PURCHASE_SCHEDULE.md, seção 1): total de peças + número de rodadas → rodadas iguais em caixas master inteiras; os containers saem da conta; cada rodada mostra a ocupação do container e os botões **Aumentar** e **Diminuir**; com 95% ou mais o container conta como cheio. "+ Rodada" e "×" passaram a redividir em caixas inteiras. O resumo do gerador acompanha as rodadas da tela.
- **Complemento do dono** (mesmo dia): mexer nas caixas da programação tem de mudar as peças em consequência. Aumentar, Diminuir ou digitar numa rodada atualizam as peças dela, a quantidade somada, o "Total de peças" do gerador e o "Containers por rodada", mesmo com outro número digitado no gerador antes.
- O que saiu da tela (pedido do dono): o campo editável "Containers por rodada" (virou informativo) e os atalhos "Completar o container" / "Só rodadas cheias" do gerador (viraram os botões de cada rodada). Nada mudou no que é gravado: a programação continua sendo as peças de cada rodada, o intervalo e a 1ª data. Sem mudança no banco.
- **Em aberto**: a conta é só de cubagem (o peso máximo do container não entra); a ocupação e os ajustes aparecem só na Seleção (a solicitação ao fornecedor e o pedido pai mostram as peças).

## Programação de compra: o cálculo escrito de volta, os dois botões em toda rodada e os containers à vista

- **Achado do dono** (12/11/2026, com a tela em produção): "ficou faltando, você tirou coisa que não deveria": o cálculo escrito tinha sumido, as rodadas estavam sem "− diminuir" e "+ aumentar" e a quantidade de containers não aparecia ("Containers por rodada: —").
- **Causa**: nenhum item do grupo estava marcado como escolhido, e nessa situação o gerador escondia tudo (a conta usa a caixa master e o CBM do item escolhido) e mostrava só um aviso. Além disso, a entrega anterior tinha tirado a linha da ocupação e o "− Diminuir" só aparecia quando a rodada passava de um container.
- **Agora** (docs/PURCHASE_SCHEDULE.md, seção 1):
  - bloco **Cálculo** sempre escrito: a caixa do item, caixas, m³ e containers do total, o arredondamento, os containers de cada rodada com a ocupação e os containers no total; vale também como prévia antes de gerar;
  - sem item marcado, a conta usa o primeiro item do grupo com caixa master e CBM, dizendo qual; o rádio marcado é lido também ao abrir a página;
  - **+ Aumentar** e **− Diminuir** em toda rodada (o que não se aplica aparece desligado, com o motivo);
  - "Containers por rodada" mostra quantos containers cada rodada precisa (inteiro; "1 a 2" quando diferem) e cada rodada diz a quantidade de containers e a ocupação.
- Nada muda no que é gravado. Sem mudança no banco.
- **Lição**: o que o dono já tinha na tela (a conta escrita) não sai numa troca de regra sem ele pedir; e uma tela não pode ficar vazia por falta de um passo anterior: ou faz a conta com o que há e diz o que assumiu, ou diz o que falta no lugar de sumir.

## Programação de compra: campo "Containers no total"

- **Pedido do dono** (12/11/2026): além de "Containers por rodada", mostrar os containers no total, sem tirar nada da tela.
- Campo informativo novo ao lado de "Containers por rodada": a soma dos containers de todas as rodadas (`containersPerRound().needed.total`), que acompanha as rodadas da tela e a prévia. Só acréscimo: nenhuma linha do Cálculo, botão ou campo saiu. Sem mudança no banco.

## Booking: na caixa "Dados do booking" o campo Fornecedor passa a se chamar Fábrica

- **Pedido do dono** (13/11/2026): "nessa caixa onde tem escrito Fornecedor troque para Fábrica".
- Na caixa "Dados do booking" da tela do booking (`/app/booking/lots/[id]`): o rótulo do campo virou **Fábrica**, e os textos da própria caixa que citavam o mesmo campo acompanharam ("Sem fábrica", "Digite para buscar a fábrica", "Nenhuma fábrica encontrada", "Cidade da fábrica." e, no Responsável, "A fábrica do booking" e "Vazio: vão para a fábrica."). A busca do Responsável, que dizia "buscar o fornecedor", passou a dizer "buscar o responsável".
- Só texto, nos três idiomas (`bookingLots.detail.*` e `bookingLots.partner.*`); o campo continua sendo o fornecedor do cadastro (`supplierId`). Sem mudança no banco.
- **Não mudou** (fora da caixa): a coluna "Fornecedor" e o "Sem fornecedor" da lista de bookings, os avisos da tela, a Seleção de itens e a solicitação ao fornecedor.

## Booking: na caixa "Dados do booking" o "Responsável pelo booking" passa a se chamar Fornecedor

- **Pedido do dono** (13/11/2026, logo depois de o campo Fornecedor virar Fábrica): "troca o responsável pelo booking por Fornecedor".
- Na caixa "Dados do booking" os dois campos ficam assim: **Fábrica** (quem fabrica; `supplierId`) e **Fornecedor** (para quem vão as solicitações dos itens: a Trading, a Factory, o Supplier, o GP ou o próprio fornecedor; `partnerId`; vazio = a fábrica). A busca do campo voltou a dizer "Digite para buscar o fornecedor".
- Só texto, nos três idiomas (`bookingLots.partner.title`, `.search` e `.noMatch`). Sem mudança no banco nem na regra de para quem vão as solicitações.
- **Não mudou** (fora da caixa): os textos das outras telas que dizem "responsável pelo booking" (amostragem, programação de compra, solicitação ao fornecedor) e o campo "Responsável" da mesma caixa, que é a pessoa da Wellmix dona do booking.

## Programação de compra: o campo "Rodadas" do gerador passa a se chamar "Programações"

- **Pedido do dono** (13/11/2026, com a foto do campo): "troca esse nome de Rodadas para Programações".
- Só o rótulo desse campo do gerador (`purchaseRounds.gen.rounds`) e o aviso dele ("Informe de 1 a 12 programações."), nos três idiomas. Nada mais mudou na tela nem na regra. Sem mudança no banco.
- **Ficou como estava** (aguardando o dono dizer se quer trocar também): os cartões "Rodada 1, 2…", "+ Rodada", "Intervalo entre rodadas", "Data da 1ª rodada", "Containers por rodada", a explicação e as linhas do Cálculo, que continuam dizendo "rodada".

## Etapa Booking passa a se chamar Book em todas as telas

- **Pedido do dono** (13/11/2026): "essa etapa do Booking inicial (...) onde tem escrito Booking seja alterado para Book (todas as palavras que sejam da responsabilidade desta etapa)". Para o chinês, perguntado, respondeu: "Book em tudo, menos na área de marítimo/navio".
- **Só texto, nos três idiomas**: 138 textos em português, 140 em inglês e 140 em chinês (Booking → Book, bookings → books; no chinês também 订舱, 订舱表, 订舱单, 预订 e 预订单 → Book), mais as mensagens novas do histórico e das pendências desta etapa (`src/lib/services/booking-*.ts`, `supplier-requests.ts`, `supplier-request-product.ts`, `tasks.ts`).
- **Ficou como estava**: a reserva no navio do embarque (`importFlow.step.booking`, `importFlow.ph.booking`, `containers.codeHint`, `board.card.ordBooking`) e os nomes internos (endereços `/app/booking`, chaves, tabelas, permissões). Nenhuma tela, rota, campo ou dado removido ou alterado; sem mudança no banco. O que já estava gravado (avisos, histórico) mantém o texto antigo.
- **Guarda**: `tests/unit/book-wording.test.ts` (texto novo com "Booking" nesta etapa falha) e o E2E confere o título "Book nº N", "Dados do book", "Fechar o book" e o menu "Book". Detalhes em docs/BOOKING.md, "Nome na tela: Book".

## Seleção de itens: "Gravar a escolha do grupo" em cima e "Prompts de IA" abaixo, na largura toda

- **Pedido do dono** (13/11/2026, com a foto da tela e a descrição da prévia): os dois cartões ficavam lado a lado, cada um com metade da largura; os campos da programação quebravam em três linhas e os prompts ficavam empilhados numa coluna estreita.
- Agora "Gravar a escolha do grupo" fica em cima e "Prompts de IA para o fornecedor" logo abaixo, cada um na largura toda da área de conteúdo. Dentro deles: os campos do gerador da programação (Total de peças, Programações, Container, Containers por rodada, Containers no total e "Gerar programação") numa linha só, e os três prompts lado a lado, com mais linhas à vista.
- A distribuição segue a largura do próprio cartão (`@container`), não a da janela: vale com o menu lateral aberto ou recolhido. Em cartão estreito (tablet em pé, celular) os campos do gerador vão para 3 ou 2 colunas e os prompts ficam um por linha.
- Só desenho: nenhum campo, texto de botão, regra ou dado mudou (o texto de Configurações que dizia "painel ao lado" passou a dizer "abaixo"). Sem mudança no banco.
- Teste: o E2E da seleção confere a ordem dos cartões, os três prompts na mesma linha e os seis campos do gerador na mesma linha. Ele passou também a informar o câmbio manual em Configurações antes de importar os bookings: o custo por peça (R$) dependia de os sites públicos de câmbio responderem de onde o teste roda.

## Programação de compra: a explicação do gerador fala em "total de caixas" e "datas programadas"

- **Pedido do dono** (13/11/2026, com o texto pronto): a explicação do gerador passa a começar com "Digite o total de caixas e o número de datas programadas" (antes: "o total de peças e o número de rodadas"). O resto da frase ficou como estava.
- Só esse texto (`purchaseRounds.gen.hint`), nos três idiomas. Nada mudou na conta nem nos campos. Sem mudança no banco.
- **Ficou como estava, para o dono decidir**: o campo logo abaixo continua se chamando "Total de peças" e continua recebendo peças (a conta arredonda para caixas master inteiras). A explicação agora fala em caixas e o campo em peças: ou o campo passa a receber caixas (muda a conta: caixas × peças por caixa master), ou só o nome dele muda, ou fica assim.

## Seleção de itens: sai a coluna "Alternativa" da tabela do grupo

- **Pedido do dono** (13/11/2026, com a foto da tabela): remover só a coluna "Alternativa", a segunda, entre "Escolher" e "Foto": o cabeçalho e as caixas de seleção, com "Foto" logo à direita de "Escolher", sem espaço vazio. Limitar à exibição dessa tabela e preservar a escolha do item principal, a ordem das demais colunas, os dados já salvos e as regras de negócio.
- **O que saiu**: o cabeçalho e a célula com a caixa em `src/app/app/booking/selection/page.tsx` (aba Seleção; a aba Itens já não tinha a coluna). É uma remoção de tela pedida pelo dono, a única desta entrega.
- **Por que não muda regra nem dado**: a caixa não alterava o que era gravado. A escolha grava os itens do grupo (`group`) e o ganhador; marcar "Alternativa" só repetia ids que já estavam no grupo. Ao abrir a solicitação, todos os outros itens do grupo vão como alternativas (`openGroupRequests`), como antes.
- **Ficou como estava**: a coluna "Escolher" e a escolha do ganhador, a ordem e o conteúdo das outras colunas, a ação de gravar (ainda aceita `alternatives`), o texto "Alternativa" no dicionário, as alternativas na solicitação ao fornecedor e tudo o que já estava salvo. Sem mudança no banco.
- **Teste**: o E2E confere que a caixa e o cabeçalho não existem mais, que "Foto" vem logo depois de "Escolher", que cada linha tem o mesmo número de colunas do cabeçalho e, adiante, que o outro item do grupo continua aparecendo como alternativa na solicitação.

## Programação de compra: o total do gerador passa a ser digitado em caixas

- **Decisão do dono** (13/11/2026, depois de a explicação passar a dizer "total de caixas"): "o campo passa a receber caixas". Antes o campo se chamava "Total de peças" e a conta lia o número como peças, o que desencontrava do texto.
- O campo do gerador chama-se **"Total de caixas"** e recebe caixas master inteiras. A conta multiplica pelas **peças por caixa master** do item escolhido e continua em peças: a "Quantidade (peças)" e os cartões das rodadas não mudaram. A linha do Cálculo passou a dizer as duas coisas ("2 rodada(s) · 300 caixas (14.400 peças) · …").
- O campo acompanha a tela como antes, agora em caixas: sem nada digitado mostra as peças da quantidade (ou da planilha) em caixas inteiras, para cima; mexer numa rodada atualiza o número.
- Item **sem peças por caixa master**: caixas não viram peças. O gerador avisa e indica "+ Programação de compra", onde as peças de cada rodada são digitadas (antes ele dividia as peças igualmente). Item só **sem o CBM** da caixa: as caixas são divididas igualmente, sem conta de containers.
- Regra em `src/lib/purchase-rounds.ts` (`piecesFromCartons`, `cartonsFromPieces`); tela em `src/components/selection-quantity.tsx`. Textos nos três idiomas (`purchaseRounds.gen.total`, `.errorTotal`, `.result`, `.noItem`, `.noCarton` e o novo `.noPieces`). Sem mudança no banco: a programação gravada continua em peças.
- Testes: `tests/unit/purchase-rounds-plan.test.ts` (conversão) e o E2E da seleção (1.250 caixas = 60.000 peças em 3 rodadas; o campo acompanhando as rodadas em caixas).

## Seleção de itens: "Com solicitação aberta" em lista compacta

- **Pedido do dono** (13/11/2026, com a foto da tela): os cartões da parte "Com solicitação aberta" ocupavam muito espaço. Viraram uma lista compacta, com uma linha de largura total por grupo comparado: o nome do grupo, o link "Solicitação nº N aberta", o resumo do item escolhido (quantidade, programação de compra quando houver e preço) e "Rever a escolha".
- Cada linha começa recolhida. A seta abre, embaixo da própria linha, os itens comparados que não foram escolhidos, com os dados que os cartões mostravam (nome, fornecedor e preço); outro toque recolhe. O link da solicitação fica fora do botão da seta: abre a solicitação sem abrir a linha.
- A unidade da lista é o grupo: dois grupos na mesma solicitação (ex.: 6604-7 e 6604-4 na nº 3) continuam em linhas separadas.
- **Só a apresentação dessa parte**: os cartões de "Por resolver" e dos resolvidos que esperam a solicitação, os vínculos com as solicitações, os dados gravados e "Rever a escolha" (mesmo endereço) não mudaram. Nenhuma tela, rota, campo ou dado removido; sem mudança no banco.
- Dois cuidados a mais, só nessa lista: a linha aberta mostra o grupo inteiro mesmo com busca ou filtro na tela (antes os itens fora do filtro sumiam do cartão), e o item sem descrição aparece pelo código da fábrica (antes, "—").
- Peças: `RequestedGroups` (`src/app/app/booking/selection/_components/requested-groups.tsx`), `ExpandRow` (`src/components/expand-row.tsx`) e `otherGroupItems` (`src/lib/booking-selection.ts`). As colunas seguem a largura da lista (`@container`): uma linha só a partir de 48rem (iPad deitado), duas no iPad em pé, três no celular.
- Testes: `tests/unit/booking-selection.test.ts` (itens não escolhidos) e o E2E `booking-supplier-request.spec.ts` (linha recolhida, seta abre e recolhe, link não abre a linha e leva à solicitação, grupo inteiro com a tela filtrada, "Rever a escolha").

## Solicitação ao fornecedor: colunas "Programações" e "Peças por programação"

- **Pedido do dono** (13/11/2026, com a foto da tabela): na tabela "Produtos desta solicitação" (Compras → Solicitações ao fornecedor → detalhes), o cabeçalho "Rodadas" passa a "Programações" e "Peças por rodada" passa a "Peças por programação".
- Só os dois rótulos em português dessa tabela (`supplierRequests.table.col.rounds` e `.perRound`). Inglês e chinês, a ordem das colunas, os valores, as contas e o resto da tela não mudaram. Sem mudança no banco.

## Seleção de itens: "Quantidade (peças)" ao lado de "Total de caixas", sincronizados

- **Pedido do dono** (13/11/2026, com a foto do cartão no tablet): no cartão "Gravar a escolha do grupo", mover "Quantidade (peças)" do alto do cartão para a mesma linha de "Total de caixas", imediatamente à direita, com a mesma largura, altura e estilo e os rótulos alinhados; sincronizar os dois nos dois sentidos pelas peças por caixa master do item escolhido (10 caixas de 48 = 480 peças); com a programação fechada, manter "Quantidade (peças)" acessível para gravar a escolha sem rodadas; o mesmo valor nos dois modos; em branco continua valendo a quantidade da planilha.
- **Posição e tamanho**: o campo saiu do alto do cartão (um campo só, o mesmo `data-selection-quantity`) e entrou na linha do gerador, com a mesma coluna e a mesma classe de "Total de caixas". A dica dele vem logo abaixo da linha. Com sete controles na linha, o botão "Gerar programação" só cabe ao lado dos campos em tela larga; em tablet deitado com o menu aberto e em janela de 1280 ele desce para a linha de baixo (os seis campos continuam numa linha só).
- **Sincronização**: `quantityFields` e `parseCount` em `src/lib/purchase-rounds.ts` (regra pura, com teste). Caixas → peças = caixas × peças por caixa; peças → caixas inteiras, para cima. Guarda-se só o último campo digitado; o outro sai da conta, inclusive quando o item escolhido muda.
- **Nos dois modos**: fechada, as peças são a quantidade da escolha (vão no formulário; Enter grava, como antes). Aberta, a quantidade gravada continua sendo a soma das rodadas e os dois campos são o total do gerador (vale em "Gerar programação" ou Enter; acompanham as rodadas quando elas mudam). O campo deixou de ser só leitura com a programação aberta, porque passou a ser entrada do gerador.
- **Ficou como estava**: a escolha do item na tabela, Programações, Container, os dois informativos de containers, o Cálculo, os cartões das rodadas com Aumentar e Diminuir, "O que a Wellmix precisa", "Gravar escolha", "Gerar programação" e a regra do servidor (em branco = quantidade da planilha; com programação = soma das rodadas). Nenhum texto mudou. Sem mudança no banco.
- **Teste**: `tests/unit/purchase-rounds-plan.test.ts` (a regra dos dois campos) e o E2E da seleção (posição, largura e altura iguais, rótulos alinhados, conversão nos dois sentidos, Enter nos dois modos, fechar a programação mantendo o valor, gravar 10 caixas = 480 peças e reabrir a escolha).

## Solicitação ao fornecedor: "Situação" e "SLA" no fim da tabela, fixas com "Ações"

- **Pedido do dono** (13/11/2026, com a foto da tabela): em "Produtos desta solicitação" (Compras → Solicitações ao fornecedor → detalhes), a situação do produto e o SLA ficavam no meio da tabela e sumiam na rolagem. Passam para o fim, na ordem **Situação | SLA | Ações**, e o conjunto fica fixo à direita na rolagem horizontal.
- **Indicadores compactos**: em "Situação", o selo da situação e, na aprovada, a amostragem embaixo (rótulo pequeno e selo menor, que quebra a linha quando o texto é longo); em "SLA", o estado em destaque ("Atrasada" ou "No prazo") e a data e a hora do prazo numa segunda linha menor.
- **Só a posição e a apresentação dessas duas colunas**: a "Situação" das condições finais ("Aceita"…) continua no lugar dela; a ordem das outras colunas, os dados, as regras de SLA e da amostragem e os botões de mensagem e de abrir o produto não mudaram. Nenhuma tela, rota, campo ou dado removido; sem mudança no banco.
- **Onde fixa**: a partir de 1024px de tela (iPad deitado e computador). No iPad em pé e no celular as três colunas tomariam quase toda a largura ao lado do menu; ali só "Ações" fica fixa, como antes.
- Texto novo nos três idiomas: `supplierRequests.table.onTime` ("No prazo"). O `Badge` aceita `className` para o selo menor.
- Peças: `src/app/app/supplier-requests/_components/supplier-table.tsx` (variáveis `--pin-*` e classes `PIN`). Detalhes em `docs/SUPPLIER_REQUESTS.md`, "Situação, SLA e ações fixas à direita".
- Teste: o E2E `booking-supplier-request.spec.ts` confere a ordem das três colunas, que elas não saem do lugar ao rolar (com 2 e com 3 botões), o SLA em duas linhas e a situação com a amostragem.

## Pedido de compra: "Preparação, arte e certificação" na visão do fornecedor

- **Pedido do dono** (13/11/2026, com a foto da seção): o fornecedor via na seção as tarefas de todas as raias (faca, foto em alta, MOQ, prazo, arte, validação da arte, certificado e arte final). Agora vê **só três por produto**: a faca (die cut) e a foto em alta, com os mesmos controles de envio, e o prazo de produção confirmado (dias).
- **Prazo já preenchido**: o campo traz o prazo registrado para o item na solicitação ao fornecedor (a resposta dele, com o que a negociação mudou). Só traz o valor: a confirmação segue o envio de sempre. Sem prazo registrado, campo vazio e editável com "Enviar"; já confirmado, a linha mostra o valor confirmado.
- **Textos**: para o fornecedor, a ajuda da seção e a frase do atalho do Die Cut falam só das três tarefas (pt/en/zh: `dieCut.stageHelp.supplier`, `dieCut.orderHint.supplier`).
- **Só a visão do fornecedor nessa seção**: as tarefas, os dados e as regras continuam os mesmos; a Wellmix e os outros papéis veem a seção como antes. O MOQ continua obrigatório e o fornecedor confirma no quadro Die Cut (ou a Wellmix). Nenhuma tela, rota, campo ou dado removido; sem mudança no banco.
- Peças: `supplierSeesLaneRequirement` e `isLeadTimeKey` (`src/lib/purchase-lanes.ts`), `negotiatedTerms` (`src/lib/services/die-cut-step.ts`, agora exportado) e a página do pedido. Detalhes em `docs/PURCHASE_ORDER.md`, seção 2c.
- Testes: `tests/unit/die-cut-step.test.ts` (o que o fornecedor vê), `tests/unit/purchase-order.test.ts` (um produto com prazo registrado e outro sem; confirmar segue o envio de sempre) e o E2E do caminho principal.

## Solicitação ao fornecedor: coluna compacta "Situação / SLA" com o prazo atrás do "+"

- **Pedido do dono** (13/11/2026, com imagem de referência): na tabela "Produtos desta solicitação", a situação e o SLA ficam numa coluna compacta, **"Situação / SLA"** (eram duas colunas, "Situação" e "SLA"). À direita do selo do SLA (**Atrasada** ou **No prazo**), na mesma linha, um botão pequeno **"+"**; a data e a hora do prazo começam recolhidas.
- **"+"** mostra a data e a hora embaixo do selo, dentro da célula, e vira **"−"**; **"−"** recolhe. Cada linha abre sozinha e a coluna mantém a largura.
- O mesmo vale para **No prazo** (o pedido mostrava o atrasado; a data recolhida vale para os dois, para a coluna ficar compacta em todas as linhas). **Confirmado pelo dono** no mesmo dia: "Pode deixar o + também no No prazo".
- **Não mudou**: "Mais detalhes" do produto, os botões de "Ações" (mensagem, abrir o produto e, para o fornecedor, confirmar, renegociar e recusar), a amostragem na situação aprovada e as regras do SLA (`slaOf`). "Situação / SLA" e "Ações" continuam fixas à direita a partir de 1024px. Sem mudança no banco.
- Textos novos nos três idiomas (`supplierRequests.table.col.statusSla`, `.slaShow`, `.slaHide`). Testes: `tests/unit/sla-due-toggle.test.ts` (começa recolhido, "+" à direita do selo) e o E2E da solicitação (abre, mostra a data embaixo, vira "−", recolhe, largura igual). O E2E da solicitação passou a informar o câmbio manual em Configurações (`setManualFx` em `tests/e2e/helpers.ts`), porque a simulação da proposta dependia de os sites públicos de câmbio responderem de onde o teste roda.

## Programação de compra: só calcula e gera com um item marcado em "Escolher"

- **Pedido do dono** (13/11/2026, com as fotos da tela no tablet: "Total de caixas" 1.360 e "Programações" 5 preenchidos, nenhum item marcado e a conta feita com "COMB · YI KAI", o primeiro do grupo): exigir que um item do grupo esteja marcado na coluna "Escolher" antes de calcular ou gerar a programação; sem item, "Gerar programação" desligado, resultados em branco e o aviso "Selecione um item na tabela para gerar a programação de compra"; tirar o uso automático do primeiro item do grupo com caixa master e CBM; validar também na geração e na gravação; trocar ou desmarcar o item invalida os resultados e a programação ainda não gravada; preservar as programações gravadas e o resto da tela.
- **Tela** (`src/components/selection-quantity.tsx`): a caixa da conta é só a do item marcado. Sem ele, o gerador mostra o aviso, "Gerar programação" e "+ Programação de compra" ficam desligados (e "+ Rodada" e "×", com a nova opção `blocked` de `RequestScheduleFields`), Enter não gera e os informativos e o Cálculo ficam em branco. Saiu a conta com o item "assumido" e o aviso de rodadas geradas com a caixa de outro item, que deixou de acontecer.
- **Troca de item** (`scheduleOnItemChange`, regra pura com teste): a programação ainda não gravada do item anterior sai da tela; a gravada volta ao marcar de novo o item da escolha gravada (a não ser que o usuário a tenha desligado com ele marcado). Nada muda no banco até "Gravar escolha".
- **Servidor** (`saveSelectionGroup`): além de exigir o item marcado (como antes), recusa o escolhido que não é um dos itens do grupo comparado, com ou sem programação (`supplier_request_choose`).
- **Textos**: novo `purchaseRounds.gen.selectItem` nos três idiomas; saíram `purchaseRounds.gen.itemAssumed`, `.assumedNote`, `.noItem` e `.regen`, que só serviam à conta com o item assumido.
- **Ficou como estava**: com o item marcado, o gerador, a conta, os campos de quantidade sincronizados, os cartões das rodadas com Aumentar e Diminuir, "Gravar escolha" e as programações já gravadas (nenhum dado alterado). Sem mudança no banco.
- **Testes**: `tests/unit/purchase-rounds-plan.test.ts` (troca de item), `tests/unit/selection-groups.test.ts` (escolhido fora do grupo é recusado) e o E2E da seleção (o cenário das fotos bloqueado, Enter sem efeito, marcar o item libera; trocar de item tira as rodadas e voltar não traz o que não foi gravado). A volta da programação gravada foi conferida no navegador de teste (gravar, rever a escolha, trocar e voltar).

## Die Cut: pedido mínimo e prazo confirmados viram resumo, com "Editar"

- **Pedido do dono** (13/11/2026, com a foto da tela do fornecedor): no quadro Die Cut, depois de salvar, o bloco "Pedido mínimo (MOQ) · Prazo de entrega" mostrava "Feito" e continuava com o formulário e o botão "Confirmar pedido mínimo e prazo", como se fosse preciso confirmar de novo.
- **Confirmado**: no lugar do formulário, um resumo de leitura: o selo verde **Confirmado** (no título do bloco, no lugar de "Feito"), os valores salvos no formato do idioma (**132.000 peças · 15 dias**) e quem confirmou, com a data. Sem o botão de confirmar e sem o "Confira os números". A linha "Negociado" continua, com os números no mesmo formato.
- **Editar**: o fluxo deixa corrigir enquanto a Preparação está aberta (o serviço regrava e avisa a Wellmix se o valor mudou), então fica um botão secundário **Editar**, que abre o mesmo formulário com os valores salvos (foco no primeiro campo) e **Cancelar** para voltar ao resumo. Etapa fechada: só o resumo.
- **Registro salvo**: o estado vem dos dois requisitos concluídos; recarregar ou voltar ao quadro mostra o resumo. Depois de salvar, o bloco remonta (chave = data dos envios) e volta ao resumo.
- **Envio**: o botão fica desativado enquanto grava. Recusa não troca de tela: o erro aparece junto ao formulário (campo recusado marcado) e o que foi digitado fica. As regras de validação, o aviso de salvo no topo e as outras tarefas do pedido (die-cut, foto em alta, página do pedido) não mudaram. Nenhuma tela, rota, campo ou dado removido; sem mudança de banco.
- Textos novos nos três idiomas: `dieCut.terms.confirmedBadge`, `dieCut.terms.values`, `dieCut.terms.editAria` ("Editar" e "Cancelar" usam `common.edit` e `common.cancel`).
- Peças: `confirmDieCutTermsAction` passa a devolver o erro ao formulário (`DieCutTermsState`, em `src/app/app/actions/die-cut-step.ts`), o bloco é `src/app/app/orders/[id]/die-cut/_components/die-cut-terms.tsx`, `formatTermsNumber` (`src/lib/die-cut-step.ts`) e `errorTextFor` (`src/i18n/error-text.ts`, o mesmo texto de erro do topo da página). Detalhes em `docs/PURCHASE_ORDER.md`, seção 2b.
- Testes: `tests/unit/die-cut-terms.test.ts` (resumo com e sem "Editar", formulário, nada), `tests/unit/die-cut-step.test.ts` (formato "132.000 peças · 15 dias" e texto do erro) e o E2E do caminho principal (resumo depois de salvar e ao recarregar, "Editar" com os valores salvos, "Cancelar", recusa com o valor digitado e o erro no formulário sem trocar de tela, botão desativado enquanto grava e o resumo de volta).

## Pedido de compra: etapa nº 2 "Die-Cut" na visão do login Trading

- **Pedido do dono** (13/11/2026, com as fotos do pedido no login da trading: as três tarefas concluídas e a etapa ainda "Em andamento"): no login Trading, a etapa nº 2 se chama **"Die-Cut"**, mostra **"Responsável: Fornecedor"** (também quando a etapa passa para um operador da Wellmix) e calcula o andamento **só com as tarefas do fornecedor** (faca, foto em alta e prazo de produção de cada produto). Com todas feitas, a linha e o card mostram o selo verde "Concluído" e 100%; faltando alguma, o progresso é parcial.
- **Na hora e com os registros gravados:** a conta usa o que já está salvo, então pedidos que já tinham tudo enviado aparecem concluídos. O último envio devolve a tela atualizada, e recarregar mantém o estado.
- **Só a visão Trading da etapa nº 2:** a etapa de verdade, o andamento global do pedido, a visão interna da Wellmix, as tarefas de arte, embalagem e certificação dos responsáveis designados e a visão dos outros tipos de fornecedor ficam como estavam. Nenhuma tela, rota, campo ou dado removido; sem mudança no banco.
- Peças: `supplierLaneView` (`src/lib/purchase-lanes.ts`) e a página do pedido (linha da tabela e card). Textos novos nos três idiomas: `purchaseOrder.dieCut.title` e `purchaseOrder.dieCut.done`. Detalhes em `docs/PURCHASE_ORDER.md`, seção 2d.
- Testes: `tests/unit/die-cut-step.test.ts` (parcial, completo, etapa bloqueada, pendente ou cancelada, sem tarefa do fornecedor) e `tests/unit/purchase-order.test.ts` (pedido em nome da trading: 0%, 33% e 100% com "Concluído", com a etapa real ainda em andamento). Conferido no navegador de teste: o último envio atualiza a tela sem recarregar, recarregar mantém, celular e chinês; a Wellmix e um fornecedor que não é trading continuam vendo a etapa como antes.

## Equipe e acessos: "Excluir acesso" nos acessos de uma pessoa

- **Pedido do dono** (13/11/2026, com a foto de "Acessos de Designer"): opção "Excluir acesso" para o administrador; confirmação com nome e e-mail explicando a perda do acesso; depois de confirmar, tirar o vínculo, tirar a pessoa da lista de acessos ativos e impedir que sessões abertas continuem; preservar acessos da mesma conta a outras equipes; validar no servidor; impedir a exclusão do último administrador ativo; preservar histórico, registros e autoria; registrar na Auditoria; voltar à lista com "Acesso excluído com sucesso"; com falha, mostrar o erro e manter a lista igual ao que está gravado.
- **Aditivo**: exclusão lógica (o login fica inativo, `users.active`, coluna que já existia). Nenhum dado, tela, rota ou campo removido; sem mudança no banco. A lista da equipe, a escolha de chefe, a distribuição e os avisos já liam só os ativos.
- **Decisões tomadas sem pergunta** (avisadas ao dono): o administrador não exclui o próprio acesso (evita se trancar fora; outro administrador faz); quem respondia à pessoa e as pendências dela não são mexidos (a caixa avisa e indica onde ajustar); sem "reativar" por enquanto.
- Detalhes em `docs/ACCESS.md`, seção "Excluir acesso".
- Testes: `tests/unit/team-delete.test.ts` (permissão, próprio acesso, fora da equipe, último administrador com sessão antiga e com exclusão simultânea, sessão aberta, Auditoria, exclusão desfeita sem o registro na Auditoria, nada apagado, destinos da tela) e `tests/e2e/team-delete.spec.ts` (confirmação com nome e login, cancelar, confirmar, mensagem na lista, sessão aberta cai, login recusado, Auditoria, próprio acesso desligado).

## Produção: item próprio no menu e tela nova (primeira etapa)

- **Pedido do dono** (13/11/2026, com a foto do bloco "Produção" do pedido): um item **Produção** no menu lateral, logo abaixo de **Pedidos de compra** e antes de **Revisão**, que abre uma tela nova com o título "Produção" e rota própria (`/app/production`), no layout padrão, com o item aceso no menu quando a tela está aberta.
- **Lugar no menu**: o pedido dizia "fora de Pedidos e entrega", mas também "logo abaixo de Pedidos de compra e antes de Revisão", que ficam dentro do grupo. Valeu a posição exata: o item entrou no grupo **Pedidos e entrega**, entre os dois (fácil de mover se o dono preferir um item solto).
- **Acesso** (padrão do portal, `src/lib/auth/screens.ts`): tela nova `production` no catálogo, com a rota, o rótulo e o lugar em **Equipe e acessos → Funções e acessos → Telas e links** (grupo dos pedidos, logo depois de Pedidos). O menu mostra e o endereço abre só para quem tem a tela; sem ela, o endereço volta ao início com o aviso de sempre (`requireScreen`). Padrão de fábrica: administrador, diretorias e as funções **comprador** e **planner** (quem acompanha produção, ETD e follow, docs/ACCESS.md). As outras funções recebem quando o administrador marca. Função com telas já gravadas pelo administrador não ganha a tela sozinha: ele marca em Telas e links. Tela interna da Wellmix: não entra em perfil externo (bloqueada na Gestão de telas).
- **Primeira etapa**: só a tela, a rota e o item do menu. A tela diz que está em construção e que, por enquanto, a produção de cada pedido fica nos detalhes do pedido (com o link para Pedidos de compra). O bloco "Produção" do pedido, o follow da produção e as inspeções não mudaram. Nenhuma tela, rota, campo ou dado removido; sem mudança de banco.
- Textos novos nos três idiomas: `nav.production` e `production.page.subtitle`, `.soon`, `.orders`.
- Testes: `tests/unit/nav.test.ts` (posição no menu, quem vê, item aceso), `tests/unit/screens.test.ts` (rota, Telas e links, padrão por função, recusa sem a tela), `tests/unit/partner-access.test.ts` (interna) e o E2E `tests/e2e/production-screen.spec.ts` (menu, tela, item aceso, Telas e links e o endereço sem a tela).

## Excluir acesso: passar subordinados e pendências na própria confirmação

- **Pedido do dono** (14/11/2026, escolhendo entre as melhorias sugeridas): na confirmação de "Excluir acesso", a opção de passar os subordinados ao chefe de quem sai e redistribuir as pendências dela. Sem botão de reativar (o dono não quer); Wellmix e WellKids continuam divisões da mesma equipe.
- **Tela**: duas caixas, marcadas por padrão e só quando se aplicam: "Passar as N pessoa(s) que respondem a ela para <chefe>" e "Redistribuir as N pendência(s) aberta(s) dela pela divisão". Desmarcada, aparece o que fazer depois (o aviso de antes). Na lista, embaixo de "Acesso excluído com sucesso", o resumo do que passou e, em amarelo, o que ficou sem responsável.
- **Regras**: as mesmas de "Responde a" (`setTeamMember`) e de "Distribuir agora" (`distributeUnassigned`, agora com o escopo opcional `fromUserId`, só as pendências de quem saiu; o botão "Distribuir agora" segue igual). Cada passagem vai para a Auditoria. Sem chefe ativo, os subordinados ficam como estavam (aviso). As opções rodam depois da exclusão gravada; se falharem, a exclusão fica e a lista diz o que conferir.
- **Aditivo**: nenhuma tela, rota, campo ou dado removido; sem mudança no banco.
- **Decisão sem pergunta** (avisada ao dono): as duas caixas começam marcadas.
- Testes: `tests/unit/team-delete.test.ts` (chefe de destino, subordinados passados com cargo e divisão mantidos e Auditoria, sem chefe ativo nada muda, redistribuição só das dela com as sem destino contadas, falha depois da exclusão, resumo levado à lista) e `tests/e2e/team-delete.spec.ts` (caixa marcada, aviso ao desmarcar, resumo na lista e o novo chefe na linha).

## Equipe e acessos: descrição da função "Comex (interno)"

- **Pedido do dono** (14/11/2026): nos acessos de uma pessoa e em "Funções e acessos", a função "Comex (interno)" mostrava o texto cru "function.desc.comex_internal" no lugar da descrição (a função veio sem o texto).
- **Correção**: a descrição nos três idiomas ("rastreia o container todo dia, da fábrica ao embarque; acompanha containers e fretes"). As duas telas passam a usar `functionDescription` (`src/lib/auth/function-access.ts`): sem texto no dicionário, não mostram nada em vez da chave crua.
- **Teste**: `tests/unit/function-texts.test.ts` confere nome e descrição de toda função de fábrica em pt, en e zh, para uma função nova não voltar a aparecer crua.
- Nenhuma tela, rota, campo ou dado removido; sem mudança no banco.

## Pedido: o operador da Wellmix vê só as próprias tarefas em "Etapas do pedido"

- **Pedido do dono** (14/11/2026, com a foto do login Comprador): na página do pedido, a tabela "Etapas do pedido" do operador da Wellmix mostra só as tarefas a fazer que cabem ao login, tarefa a tarefa, inclusive dentro das etapas e das subetapas compartilhadas (Certificação, Ficha de compra, Artes da embalagem, Documento do pedido...). Usa o encaminhamento que o pedido já tem (responsável interno, designer do pedido, parceiros, ações das funções) e as travas das pendências.
- **Futuras em cinza** (decisão do dono, 14/11/2026, ao confirmar o PR): as tarefas do login que ainda esperam outro item ou a etapa começar aparecem em cinza, em vez de sumir; viram destaque quando ficam disponíveis. "Em andamento" = há tarefa dele liberada; "Pendente" (cinza) = só futuras. O administrador continua com a linha inteira (confirmado) e o tarifário do Embarque fica com quem tem tarefa na etapa (confirmado).
- Cabeçalho da etapa só com tarefa do login dentro dela (liberada ou futura), numeração original; situação, andamento e contagem só das tarefas dele; a etapa sai quando ele conclui a última, mesmo com outros pendentes. "Ver detalhes", "Abrir todas as etapas" e o card aberto seguem o filtro. Sem tarefa (nem futura): "Nenhuma tarefa sua neste pedido" e o responsável interno.
- **Aditivo**: só a tabela e os detalhes abertos por ela, para o operador. O administrador, os parceiros, o andamento global, as pendências, os avisos e as permissões não mudaram. Nenhuma tela, rota, campo ou dado removido; sem mudança no banco. Textos novos nos três idiomas: `orderView.mine.hint`, `orderView.mine.empty`, `orderView.mine.owner`.
- Peças: `src/lib/services/order-timeline.ts`, `requirementWaiting` (`src/lib/services/tasks.ts`), `holdersRoute` (`cert-art-routing.ts`), `artIssueTasks(user, { orderId })` e a página do pedido. Detalhes em `docs/PURCHASE_ORDER.md`, seção 2e.
- **Consequência para o operador**: a etapa sem tarefa dele some com o card dela; ferramentas da Wellmix que moram no card (como o tarifário de frete do Embarque) ficam com quem tem tarefa na etapa e com o administrador; o operador segue com a tela Tarifário de frete no menu. O E2E principal passou a conferir isso: no Embarque, o operador que não é o responsável interno vê "Nenhuma tarefa sua neste pedido" e nenhum card; o card do Embarque com o tarifário é conferido com o administrador.
- Testes: `tests/unit/order-timeline.test.ts`. Conferido no navegador de teste com os logins Comprador (responsável interno: memorial, ficha de compra e validação da arte quando disponível), Designer (a arte quando liberada; some depois de enviada), outro Comprador e o pedido do Administrador sem parceiros (sem tarefa), e o administrador (linha inteira).

## Produção: item pai do primeiro nível no menu

- **Pedido do dono** (14/11/2026, com a foto do menu): "Produção" sai de dentro de **Pedidos e entrega** e vira item do **primeiro nível**, logo abaixo desse grupo, com ícone e o mesmo alinhamento dos outros itens principais. Aparece uma vez só no menu.
- **Item pai**: Produção vai receber várias etapas como subitens. Por enquanto o próprio item abre a tela (`/app/production`), como um link do primeiro nível. Quando os subitens entrarem (`PRODUCTION_STEPS` em `src/lib/nav.ts`), o item vira grupo no padrão dos expansíveis: o nome continua abrindo a tela e a **seta** ao lado abre e recolhe os subitens; na tela do pai ou de um subitem, o grupo já vem aberto. Menu recolhido: só o ícone, que abre a tela.
- **Peças**: `NavGroup.href` (grupo com tela própria) e `parentGroup` em `src/lib/nav.ts`; `ParentGroupRow` em `src/components/app-nav.tsx` (link do nome + botão da seta com `aria-expanded`); ícone novo `factory`; textos da seta nos três idiomas (`nav.group.show`, `nav.group.hide`).
- **Não mudou**: a rota, a tela e as permissões (Telas e links, padrão por função, interna da Wellmix). Só a estrutura do menu.
- Testes: `tests/unit/nav.test.ts` (primeiro nível, logo abaixo de Pedidos e entrega, uma vez só, com ícone), `tests/unit/app-nav-parent.test.ts` (item pai sem e com subitens: link, seta, aberto na tela do pai, subitem aceso) e o E2E `tests/e2e/production-screen.spec.ts` (ordem no menu, fora do grupo, ícone, só Produção acesa).

## Programação de compra: "rodada" vira "programação" nos textos

- **Pedido do dono** (14/11/2026): "rodada = programação". Em todos os textos em português da programação de compra (`src/i18n/modules/purchase-rounds.ts`), "rodada" passa a "programação" e "rodadas" a "programações": na Seleção de itens ("Programação 1", "+ Programação", "Intervalo entre programações", "Data da 1ª programação", "Containers por programação"), nos resumos, nas colunas, no pedido pai e nos filhos ("Programação 2 de 3 do pedido pai", "Gerar as programações do dia") e nos avisos. Os registros novos da auditoria da escolha do grupo e da solicitação ao fornecedor também dizem "em N programações".
- **Só o nome na tela, em português**: as chaves, o código, as regras e o banco não mudaram; inglês e chinês ficam como estavam (como na troca das colunas da solicitação, #350). A palavra "rodada" com outro sentido continua: tentativas da inspeção por SKU, rodadas da amostragem, negociação da cotação e execuções técnicas (Sankhya, resumos, cópia do banco).
- Teste: o E2E da seleção confere "a quantidade é a soma das programações".

## Menu lateral sem "Mensagens" e "Notificações" (só os ícones do cabeçalho)

- **Pedido do dono** (14/11/2026, com a foto do menu): ocultar do menu lateral esquerdo os itens "Mensagens" e "Notificações", com os contadores e o espaço das duas linhas, e manter os ícones de Mensagens e Notificações no canto superior direito, com os contadores, os links e as permissões de hoje.
- **Como ficou:** a barra lateral (computador e tablet) e o menu do celular (o painel do botão "Menu") deixam de desenhar as duas linhas, para todos os logins. No alto ficam Control Tower e Pendências (ou só Pendências/Início, conforme o login), e os grupos seguem iguais, na mesma ordem.
- **Não muda:** os ícones do cabeçalho (balão de mensagens e sino, com os números), as telas `/app/messages` e `/app/notifications`, os links, as permissões por função e por login, o "Voltar" e o painel lateral de chat. Nenhuma tela, rota, campo ou dado removido; sem mudança no banco.
- **Como:** `SIDEBAR_HIDDEN` e `sidebarNav` em `src/lib/nav.ts`; o layout (`src/app/app/layout.tsx`) passa a lista filtrada só para a barra lateral e o menu do celular. A lista completa (`navFor`) continua com as duas, porque o ícone de mensagens do cabeçalho e o "Voltar" saem dela. Para voltar a mostrar, basta tirar o endereço de `SIDEBAR_HIDDEN`.
- **Testes:** `tests/unit/nav.test.ts` (nenhum papel vê as duas na barra; o resto do menu fica igual e na mesma ordem; a lista completa não muda) e o E2E `home-screens.spec.ts` (computador: nada das duas no menu e os ícones levam às telas; celular: ícones no alto e o menu aberto sem as duas).
- Os roteiros de vídeo (`docs/videos`) que citam Mensagens e Notificações no menu ficam para a próxima revisão dos roteiros.

## E2E sobre a versão compilada (memória do servidor de teste)

- **Pedido do dono** (14/11/2026): investigar por que a suíte E2E caía no meio. O servidor de teste (`next dev`) era derrubado pela falta de memória da sessão (12 GB) durante o caminho principal, inclusive na base sem nenhuma mudança nova.
- **Causa**: o compilador do modo de desenvolvimento (Turbopack), não o código do portal. Medição com os 5 primeiros testes:
  - a base de antes das últimas mesclas também passava de 11 GB, então não foi um PR específico; a suíte só cresceu até passar do limite;
  - o JavaScript do servidor tem limite de 2 GB e não estourou;
  - a limpeza total do cache do Turbopack (`turbopackMemoryEviction: "full"`) não resolveu: o servidor morreu a 11,6 GB;
  - compilado (`next build` + `next start`), o pico foi de 572 MB, em 2 minutos contra cerca de 5.
- **Mudança**: `npm run test:e2e` compila o portal e testa a versão compilada (`playwright.config.ts`), em modo memória com dados isolados, como antes. Isso também confere o mesmo código que vai para a Vercel. `E2E_DEV=1` volta ao `next dev` para depurar. Nada mudou no portal.
- Docs: `docs/AMBIENTE.md` (Testes) e `docs/historico/HANDOVER.md`.

## Book: lista de pendências quando "Fechar e analisar" para por campos vazios

- **Pedido do dono** (14/11/2026, com a foto do aviso "Há itens com campos obrigatórios vazios"): o aviso passa a listar os itens incompletos, agrupados por item (nome e código; sem eles, a linha), com todos os campos obrigatórios que faltam em cada um, usando os nomes das colunas da tabela.
- **Cada campo é clicável**: leva ao item, mostra a linha mesmo em outra página da tabela ou escondida pela busca, rola até o campo, dá o foco e destaca a célula. Nada é recarregado: o que já foi digitado continua.
- **Mesma validação**: a lista sai de `bookingLotPending`, a mesma regra que trava o fechamento e monta o "Falta para fechar"; nenhuma exigência nova, a mesma contagem. Cada campo gravado atualiza a tela e a lista; sem pendências, o aviso diz para fechar de novo, e "Fechar e analisar" segue o fluxo normal.
- **Aditivo**: só o aviso do fechamento e a capacidade da tabela de mostrar uma linha pedida (`TABLE_REVEAL_EVENT`, `src/components/table-tools.tsx`; nenhuma outra tabela muda). Nenhuma tela, rota, campo ou dado removido; sem mudança no banco. Textos novos nos três idiomas: `bookingLots.incomplete.*`.
- Peças: `incompleteBookingItems` (`src/lib/booking-lots.ts`), `src/components/booking-pending-list.tsx`, a página do Book e o destaque da célula em `globals.css`. Detalhes em `docs/BOOKING.md`, item 6.
- Testes: `tests/unit/booking-pending-list.test.ts` (mesmos itens e contagem da validação, vários campos no mesmo item, nome e código ou a linha, página da linha) e `tests/e2e/booking-pending-list.spec.ts` (Book com 16 itens incompletos, dois campos no mesmo item, item na segunda página, item escondido pela busca: cada link leva ao campo certo; gravar atualiza a lista; sem pendências, fecha).

## Pedido: cartões de valores sem corte em qualquer largura

- **Pedido do dono** (14/11/2026, com a foto dos cartões): no alto do pedido, "Valor de compra (FOB)", "A pagar ao fornecedor" e "Margem" saíam cortados (ex.: "RMB 339.187,50" e "~ -R$ 287.929,23", com o sinal numa linha e o número na outra).
- **Grade pela área de conteúdo**: os cartões seguem a largura real da área (container query), com o menu lateral aberto ou recolhido: 1, 2, 3, 4 e, cabendo, todos por linha (de 4 vai direto a 7, sem sobrar linha com um ou dois soltos). Cada degrau garante cartões de pelo menos ~158 px. O cliente, com três cartões, nunca tem mais colunas que cartões.
- **Valor**: a moeda numa linha menor ("R$", "RMB"; "~ R$" quando estimado) e, embaixo, o número inteiro numa linha só, com todos os dígitos, separadores e casas e o sinal junto ("-287.929,23"). Uma regra só para o tamanho, igual em todos os cartões: o maior número do conjunto cabe na largura do cartão, até 22 px. Primeiro caem cartões por linha; o número só diminui um pouco (no pior caso, dezenas de milhões num celular de 360 px, 15 px).
- **Não mudou**: rótulos, cores, valores, cálculos e quem vê cada cartão. Só o layout (`src/components/color-cards.tsx`); o pedido passa valor e moeda em vez do texto pronto.
- **Conferido no navegador**: 26 tamanhos de aparelho (celulares em retrato e paisagem, iPads, notebooks, MacBooks e desktops) e todas as larguras de 320 a 1920 px, de 16 em 16, com o menu aberto e recolhido. Casos: RMB longo (12.345.678,90), negativo em reais (-287.929,23 e -12.345.678,90) e zerados. Nenhum corte e nenhuma rolagem horizontal.
- Teste: `tests/unit/color-cards.test.ts` (moeda à parte e sinal no número, degraus de colunas, mesmo tamanho em todos os cartões, grade pela área de conteúdo).

## Performance: listas por keyset, resumos refeitos sozinhos e Pedidos sem todos os itens (14/11/2026)

Auditoria de performance (`docs/historico/PERFORMANCE_AUDIT.md`), com evidência de produção (`pg_stat_statements`, `EXPLAIN` somente leitura, erros da Vercel).

- **PR #396:**
  - As listas do Supabase pegam a página seguinte pelo fim da anterior (keyset), e não mais por OFFSET. No EXPLAIN de uma página de `order_items`, o tempo caiu de 672 ms para 6 ms.
  - As listas não pedem mais a contagem exata.
  - Os resumos por pedido são refeitos sozinhos depois de um deploy que muda o formato. Antes, as telas ficavam no caminho antigo até a madrugada.
- **Este PR:**
  - As telas leem só as partes do resumo que usam (`jsonKeys`).
  - O formato 9 do resumo traz `itemCount`.
  - A tela Pedidos lê os itens inteiros só dos pedidos da página. Com filtro de produto, lê nome e variação de todos. Antes eram 184 mil itens a cada abertura.
  - O Histórico comercial lê só as colunas usadas de pedidos e itens; com cliente escolhido, só os itens dele. Das solicitações, lê só as de reposição e proposta. O laço quadrático (16 mil × 16 mil) virou mapa.
  - Revisões, Pós-venda e Multas leem só os pedidos citados, e não mais os 16 mil.
- **Não mudou:** telas, filtros, ordem, colunas, cálculos e permissões. Os testes de equivalência comparam o resultado com o painel que lê todos os itens e com o caminho antigo.
- **Ajuste aditivo:** a chave `itemCount` em `order_summaries.facts`, sem coluna nova. Depois do deploy, a reconstrução começa sozinha.

## Performance: Parceiros, Clientes e Fornecedores paginados no servidor (14/11/2026)

- **Problema medido.** Com o volume de produção, as listas mandavam todas as linhas ao navegador. Medido no servidor compilado, com 32 mil parceiros sintéticos:

  | Tela         | HTML   | Tempo |
  | ------------ | ------ | ----- |
  | Parceiros    | 108 MB | 5 s   |
  | Clientes     | 281 MB | 19 s  |
  | Fornecedores | 54 MB  | 4 s   |

- **O que mudou.** Acima de 200 linhas, busca, ordem e página acontecem no servidor (`src/lib/server-table.ts`, 50 por página), com as mesmas regras da tabela padrão sobre a lista inteira. Os parâmetros ficam no endereço (`q`, `sort`, `page`).
- **Depois.** Parceiros: 258 KB em 0,25 s. Clientes: 625 KB em 0,3 s. Fornecedores: 560 KB em 0,1 s.
- **Não mudou:**
  - colunas, filtros por tipo e situação, busca do campo da lista, ações por linha e exportação;
  - o lote ativar/desativar; "Selecionar todos" marca as linhas da página, e o lote já aceitava no máximo 500;
  - a lista curta, que continua inteira na tabela padrão.
- Testes: `tests/unit/server-table.test.ts`. Conferido no navegador sobre os 26 mil clientes sintéticos: ordem pelo cabeçalho nos dois sentidos, página seguinte com a ordem mantida, busca ao digitar e "Selecionar todos". Também conferido que uma lista curta continua na tabela padrão.

## Performance: links de arquivo e de exportação sem pré-carregamento (14/11/2026)

- **Problema.** Em produção, o Next pré-carrega todo `<Link>` que aparece na tela. Para um link de rota de API ou de exportação, o pré-carregamento executava a rota sem ninguém clicar:
  - baixava o arquivo (`/api/files/...`; os logs da Vercel mostravam `/api/files/[id].rsc`, com 6 erros "body disturbed or locked");
  - montava a exportação inteira (clientes, fornecedores, produtos, solicitações, estoque) a cada abertura da lista.
- **O que mudou.** `TextLink` e `LinkButton` não pré-carregam endereços `/api/...` nem `.../export` (`routeHandlerHref` em `src/components/ui.tsx`). Clicar continua igual. Teste: `tests/unit/link-prefetch.test.ts`.

## Performance: Histórico, Contas a pagar, Solicitações, Financeiro e Configurações sem a lista inteira (14/11/2026)

- **Problema medido.** Medido no servidor compilado, com dados sintéticos do volume de produção (16 mil pedidos, 16 mil solicitações, 32 mil parceiros, 17 mil produtos):

  | Tela                | HTML   | Tempo  |
  | ------------------- | ------ | ------ |
  | Histórico comercial | 266 MB | 25,7 s |
  | Contas a pagar      | 182 MB | 14,7 s |
  | Solicitações        | 134 MB | 16,6 s |
  | Financeiro          | 129 MB | 14,9 s |
  | Configurações       | 62 MB  | 2,2 s  |

  Em Configurações, o peso vinha de um campo de margem para cada cliente. Clientes levava 31,9 s de servidor: a conta de cada cliente percorria todos os pedidos.

- **O que mudou:**
  - Nas listas longas, ordem e página passam ao servidor, com as mesmas regras da tabela padrão (`src/lib/server-table.ts`). A busca e os filtros continuam os da tela.
  - No Histórico, o filtro de cliente passa a ser pela busca, como no Marketing (antes, um seletor com 26 mil clientes).
  - No Financeiro, a linha que volta do "Informar câmbio" abre na página dela.
  - Em Configurações, com o cadastro grande, a margem por cliente mostra os clientes que já têm margem, e a busca inclui outro (`MarginCustomers`). Os campos têm o mesmo nome e a gravação não muda.
  - Contas dos clientes e fornecedores: dados agrupados uma vez por empresa, na mesma ordem (as somas não mudam).
  - Solicitações: mapas no lugar de buscas na lista inteira por linha.
- **Depois:**

  | Tela           | HTML   | Tempo |
  | -------------- | ------ | ----- |
  | Histórico      | 890 KB | 1,1 s |
  | Contas a pagar | 951 KB | 2,6 s |
  | Solicitações   | 516 KB | 0,7 s |
  | Financeiro     | 491 KB | 1,4 s |
  | Configurações  | 242 KB | 0,2 s |
  | Clientes       | —      | 1,7 s |

- **Não mudou:** colunas, cálculos, totais (sobre todas as linhas da aba), ações por linha, lote e permissões. A lista curta continua inteira na tabela padrão.

## Performance: vitrine, tabela de preços, avaliação de fornecedores e fluxo de caixa em páginas (14/11/2026)

- **Problema medido.** Servidor compilado, dados sintéticos do volume de produção:

  | Tela                                                                           | HTML  | Tempo  |
  | ------------------------------------------------------------------------------ | ----- | ------ |
  | Vitrine (`/app/explore`), com os 17 mil produtos em cartões, também no celular | 72 MB | 4,3 s  |
  | Tabela de preços                                                               | 34 MB | 5,7 s  |
  | Avaliação de fornecedores                                                      | 24 MB | 4,5 s  |
  | Fluxo de caixa, com 43 mil parcelas dentro dos "detalhes" fechados             | 53 MB | 11,4 s |

- **O que mudou:**
  - A vitrine mostra 60 cartões por página. Busca, categoria e ordem valem para o catálogo inteiro. O produto que acabou de ir para o carrinho abre na página dele, e a volta do carrinho mantém a página.
  - Tabela de preços e avaliação: acima de 200 linhas, busca, ordem e página no servidor. O CSV da tabela de preços continua inteiro.
  - Fluxo de caixa: o detalhe de cada período mostra 50 parcelas por vez, com ‹ › (`?open=<período>&page=N`).
- **Depois:**

  | Tela             | HTML   | Tempo  |
  | ---------------- | ------ | ------ |
  | Vitrine          | 340 KB | 0,75 s |
  | Tabela de preços | 172 KB | 4,1 s  |
  | Avaliação        | 297 KB | 3,2 s  |
  | Fluxo de caixa   | 228 KB | 4,4 s  |

  O tempo que resta é o cálculo sobre todos os pedidos, não a página.

## Performance: campos com busca no lugar das listas com o cadastro inteiro (14/11/2026)

- **Pedido do dono** (14/11/2026): trocar pelas buscas os seletores grandes das 7 telas apontadas na auditoria (`docs/historico/PERFORMANCE_AUDIT.md`, "Pendências").
- **Problema medido.** Servidor compilado, dados sintéticos do volume de produção (26 mil clientes, 32 mil empresas, 17 mil produtos). Cada tela mandava ao navegador uma lista de seleção com o cadastro inteiro:

  | Tela                            | HTML    | Tempo  | Lista                                       |
  | ------------------------------- | ------- | ------ | ------------------------------------------- |
  | Nova solicitação                | 14,1 MB | 1,15 s | clientes e produtos, com a ficha de cada um |
  | Novo kit de marketing           | 11,9 MB | 1,25 s | clientes e produtos                         |
  | Mensagens                       | 8,6 MB  | 0,77 s | todas as empresas e logins sem empresa      |
  | Containers                      | 6,7 MB  | 0,51 s | clientes                                    |
  | Marketing (filtro)              | 5,3 MB  | 0,49 s | produtos                                    |
  | Superplan (saiu em 24/11/2026)  | 4,1 MB  | 0,30 s | produtos                                    |
  | Produtos (filtro de fornecedor) | 2,0 MB  | 0,36 s | fornecedores                                |

- **O que mudou.** Os seletores viraram campos com busca (a partir de 2 letras, até 20 resultados), com o mesmo `name` de antes num campo escondido: formulários, filtros pelo endereço e Server Actions não mudam.
  - Componente único `SearchPicker` (`src/components/search-picker.tsx`); o `PartyPicker` passa a usá-lo, com o mesmo comportamento.
  - Produto: `ProductPicker` e a rota `/api/products/search` (nome ou código; o código igual ao digitado vem primeiro). Cada campo oferece o mesmo que a lista antiga: todos os produtos no filtro do Marketing, os ativos no Superplan (tela que saiu em 24/11/2026), os ativos fora do Booking na nova solicitação e no novo kit. Cada escopo só para quem abre a tela que o usa; o cliente só busca no catálogo, e só com "Cliente pode criar solicitação" ligado (`src/lib/services/product-search.ts`).
  - Nova solicitação: a ficha do produto escolhido (nome, descrição, especificação, fotos, estoque, mínimo e variações) vem de `/api/products/fill`, com as mesmas regras de antes (`src/lib/services/request-product-fill.ts`); a do produto que já chega escolhido (vitrine, busca por foto, programação de compra) vem pronta. Enquanto a ficha chega, a linha mostra "Carregando a ficha do produto…"; se não chegar, o campo volta vazio com o aviso. O cliente da Wellmix é escolhido por busca, e "Compra para estoque (sem cliente)" virou uma caixa ao lado (mesmo valor no campo `customerId`). O solicitante continua uma lista (são poucos logins de cliente), montada sem ler os 26 mil clientes.
  - Mensagens: o destinatário da conversa nova é buscado em `/api/messages/targets` (as mesmas empresas e logins da lista antiga, com o tipo ao lado do nome; valor `party:<id>` ou `user:<id>`).
  - Containers e novo kit: cliente por busca; a empresa interna "Estoque Wellmix" continua escolhível, como na lista antiga (`includeStock`). Marketing: produto do filtro por busca e nomes dos produtos só dos kits mostrados. Superplan: escolher na busca carregava a conta (a tela saiu em 24/11/2026). Produtos: fornecedor do filtro por busca; a lista lê só id e nome dos fornecedores.
  - Fotos do catálogo de poucos produtos (o escolhido, uma página da vitrine) são lidas só desses produtos, e não a tabela inteira de fotos (mesmo resultado).
- **Depois** (mesmo servidor e base; mediana de 3 leituras):

  | Tela                  | HTML   | Tempo  |
  | --------------------- | ------ | ------ |
  | Nova solicitação      | 87 KB  | 0,12 s |
  | Novo kit de marketing | 73 KB  | 0,14 s |
  | Mensagens             | 69 KB  | 0,08 s |
  | Containers            | 80 KB  | 0,10 s |
  | Marketing             | 94 KB  | 0,12 s |
  | Superplan (saiu)      | 474 KB | 0,12 s |
  | Produtos              | 529 KB | 0,28 s |

  As buscas: 30–70 ms locais; no banco de produção (só leitura), 24–52 ms por consulta de produto e até 102 ms de empresa, sem índice novo.

- **Não mudou:** o que é gravado, as ações, as permissões das telas, as regras do catálogo (Booking, desativados) e do estoque (o cliente vê só "em estoque"). Quem é de fora com a tela Containers (Gestão de telas) busca só clientes, o que a lista da tela mostrava.
- Testes: `tests/unit/search-pickers.test.ts` (escopos, quem busca, código exato primeiro, ficha, destinatário), `tests/unit/search-routes.test.ts` (quem cada rota atende) e `tests/e2e/search-pickers.spec.ts` (novo kit, nova solicitação com estoque e ficha, Superplan (cena que saiu com a tela em 24/11/2026), filtro de fornecedor, Containers e Mensagens); o caminho principal escolhe o produto da nova solicitação pela busca.

## Seleção de itens: abas "Blocos Sugeridos" e "Com Solicitação Aberta"

- **Pedido do dono** (14/11/2026, com as fotos da tela no iPad): duas abas novas no cabeçalho da Seleção de itens, na mesma linha de "Itens" e "Seleção", nesta ordem: **Itens → Seleção → Blocos Sugeridos → Com Solicitação Aberta**. Cada bloco foi para a sua aba e saiu de onde aparecia (embaixo da aba Seleção); cada aba mostra só o conteúdo dela.
- **Blocos Sugeridos** (`?tab=blocks`): o quadro "Blocos sugeridos" como era (resolvidos esperando a solicitação, "Por resolver", "Comparar e selecionar" e os botões "Abrir solicitação dos marcados" e "de todos"). Os filtros continuam valendo para os blocos.
- **Com Solicitação Aberta** (`?tab=requested`): a lista compacta como era (uma linha expansível por grupo, o link da solicitação e "Rever a escolha"). A lista não depende dos filtros, então a aba não mostra o quadro de filtros; eles seguem no endereço para as outras abas.
- **Seleção** fica com o grupo aberto para comparar. Sem grupo aberto, diz isso e leva a Blocos Sugeridos ou a Itens. **Itens** não mudou.
- **Ações:** as mesmas. Depois de gravar a escolha, a tela vai para Blocos Sugeridos (antes: para a parte de baixo da Seleção), onde o grupo aparece resolvido; abrir as solicitações também volta para essa aba. "Gravar e gerar com IA" continua na Seleção, com o grupo aberto. Sem mudança no banco; nenhum dado, rota ou campo removido (`?tab=selection` continua abrindo a Seleção).
- Peças: `SELECTION_TABS` e `parseSelectionTab` (`src/lib/booking-selection.ts`), a página (`src/app/app/booking/selection/page.tsx`), o retorno das ações (`selectionBack` em `src/app/app/actions/supplier-requests.ts`) e textos novos nos três idiomas (`supplierRequests.selection.tab.blocks`, `.tab.requested`, `.groupNone`, `.requestedEmpty`). Detalhes em `docs/SUPPLIER_REQUESTS.md`, "Seleção de itens".
- Testes: `tests/unit/booking-selection.test.ts` (as quatro abas e a aba do endereço) e os E2E da seleção (ordem das abas, Seleção sem grupo, filtros nos blocos, Blocos Sugeridos sem a lista e Com Solicitação Aberta sem os blocos e sem os filtros, gravar levando a Blocos Sugeridos).

## Solicitação: "Conversar com a empresa" abre o chat numa caixa flutuante

- **Pedido do dono** (14/11/2026, com a foto da solicitação no iPad): na tela de detalhes da solicitação de produto novo, o botão "Conversar com a empresa" levava à página Mensagens. Agora abre o chat rápido numa **caixa flutuante no canto inferior direito** da própria tela, já na conversa da empresa sobre esta solicitação: histórico, campo de mensagem, fotos e arquivos.
- **Sem sair da tela:** o endereço, a rolagem e os dados da página não mudam ao abrir ou fechar a caixa, e a tela de baixo continua usável (sem fundo escuro). Com a caixa já aberta na mesma conversa, o botão só a traz para frente, com o que já foi digitado.
- **Tamanho:** no computador e no tablet, 24rem de largura no canto inferior direito; no celular, a largura da tela, abaixo do cabeçalho. Com o teclado do celular aberto, a caixa sobe e cabe na área visível (`visualViewport`, `keyboardOverlap`), com o campo de mensagem à vista. "Abrir em Mensagens" fecha a caixa e leva à página Mensagens.
- **Reaproveita o chat de sempre:** `ChatDrawer` (`src/components/chat-drawer.tsx`) com `floating` no evento `CHAT_EVENT` (`src/lib/chat-target.ts`), aberto pelo botão `ChatFloatingForm` (`src/components/chat-floating-form.tsx`). Os ícones de conversa das outras telas continuam abrindo o painel lateral; "Conversar com a Wellmix" (cliente) e os botões do pedido não mudaram. Sem JavaScript, o botão continua indo para Mensagens. Permissões iguais: só quem tem a tela Mensagens vê o botão, e o serviço confere o acesso. Sem mudança no banco.
- Testes: `tests/unit/chat-target.test.ts` (mesma conversa e teclado) e o E2E `request-chat-floating.spec.ts` (abrir, enviar, trazer para frente com o rascunho, fechar sem mudar o endereço e a rolagem, a conversa na página Mensagens e o celular).

## Primeiro acesso: seguir sem trocar a senha provisória

- **Pedido do dono** (14/11/2026, com a foto da tela "Primeiro acesso: escolha a sua senha"): "Tem que ser possível seguir sem alterar senha". Até aqui, um login criado com senha provisória só via a troca de senha até trocar (decisão de 11/11/2026).
- **Como ficou**: o cartão do primeiro acesso ganha, embaixo do formulário, o botão secundário **"Continuar sem trocar a senha"**, com a explicação "Dá para trocar depois, no menu da sua conta (Trocar senha)". O aviso amarelo agora recomenda trocar, sem obrigar. Ao continuar, a marca `mustChangePassword` some, a tela aberta segue no mesmo endereço e o portal não pede mais a troca (nem ao recarregar, nem ao entrar de novo). A senha provisória continua valendo.
- **Rastro**: a auditoria registra `user.password_change_skipped` (quem seguiu sem trocar). Só vale para o próprio login (`skipPasswordChangeAction`, `src/app/app/actions/password.ts`).
- **Não mudou**: a troca de senha (primeiro acesso e "Trocar senha"), as regras da senha nova, a criação de login com a troca marcada (Equipe e acessos) e o banco (a coluna é a mesma).
- Textos nos três idiomas: `password.first.hint` (agora recomenda), `password.first.skip`, `password.first.skipHint`. Docs: `docs/ACCESS.md`.
- Testes: `tests/unit/password-change.test.ts` (a marca some, a senha provisória continua valendo, uma auditoria só) e o E2E `tests/e2e/first-access.spec.ts` (login novo com a troca marcada, "Continuar sem trocar a senha", mesma tela, não pede mais ao recarregar nem ao entrar de novo, "Trocar senha" disponível).

## Detalhe do pedido: Documentos no alto e Embarque e desembaraço no fim

- **Pedido do dono** (14/11/2026, com as fotos da tela do pedido no login Despachante): "Documentos" sobe para logo depois da tabela "Etapas do pedido", antes dos demais blocos; o quadro "Embarque e desembaraço" vai para o fim da tela, como a última seção antes do rodapé.
- **Como ficou** (`src/app/app/orders/[id]/page.tsx`): os mesmos blocos, só em outra ordem, para todos os logins. A seção Etapas do pedido continua com a etapa aberta embaixo da tabela (quando há uma em andamento), e Documentos vem logo depois dela. As outras seções seguem na ordem de antes, inclusive a Certificação. A linha "Embarque e desembaraço" continua no mesmo lugar dentro da tabela Etapas do pedido.
- **Atalhos**: são as âncoras de sempre e acompanham os blocos. A linha da tabela leva a `#import-flow` (agora no fim) e o link "Documentos" da Certificação leva a `#order-documents` (agora embaixo das etapas).
- **Não mudou**: quem vê cada bloco, os arquivos e as versões, e "Confirmar leitura": abrir o arquivo registra "Visualizado"; confirmar continua sendo o botão. Nenhuma tela, rota, campo ou dado saiu.
- Docs: `docs/WORKFLOW.md` (tela do pedido em linhas).
- Testes: no E2E do caminho principal, o login Despachante confere a ordem (Documentos logo depois de Etapas do pedido, a Certificação no meio, Embarque e desembaraço por último) e os dois atalhos no desktop, no iPad e no celular. O mesmo trecho confere que abrir o arquivo registra "Visualizado" sem confirmar e que "Confirmar leitura" confirma.

## Parceiros em três abas: Cadastros, Tipos de parceiro e Acessos externos

- **Pedido do dono** (14/11/2026, com três imagens de referência): reorganizar a gestão de acessos externos em Cadastros → Parceiros, com as permissões reais do código e da configuração como fonte.
- **Abas** (`PartiesHeader`, `src/app/app/parties/_components/parties-header.tsx`): **Cadastros** (`/app/parties`), **Tipos de parceiro** (`/app/parties/types`) e **Acessos externos** (`/app/parties/access`, a antiga Gestão de telas). Os endereços de sempre continuam e abrem a aba certa, inclusive com tipo (`?type=`), perfil (`?profile=`), tela (`?view=screen&screen=`) e os antigos `?view=copy` e `?view=compare`, que abrem o painel correspondente. Acessos externos só aparece (e só abre) para o administrador; Tipos de parceiro é lido por quem abre Cadastros, como antes.
- **Cadastros**: a fileira de botões de tipo virou um **filtro com busca** (`FilterCombobox`), aplicado sem recarregar a página (`AutoApply`). A busca continua um campo só: o da tabela nas listas curtas (como nas outras tabelas do portal) e, nas listas longas (produção, com milhares de parceiros), o campo "Buscar parceiro" do quadro de filtros, no servidor. Ficaram Importar CSV, + Novo parceiro (com o tipo filtrado), a coluna "Login de acesso" (Gerar login de acesso) e os atalhos para Clientes e Fornecedores.
- **Tipos de parceiro**: tabela compacta (tipo, situação, login permitido, parceiros, Configurar telas), busca, **+ Novo tipo** num painel lateral e, no menu **⋯** de cada linha, **Editar**, **Renomear** e **Inativar/Reativar** (com confirmação). Cada um muda só o que é seu e o servidor completa o resto com o que está gravado (`updatePartnerType`): renomear não apaga descrição nem tradução; inativar não muda nome, identificador nem os cadastros que já usam o tipo; num tipo de fábrica, gravar não troca o inglês e o chinês pelo nome em português. "Configurar telas" abre Acessos externos no perfil do tipo.
- **Acessos externos**: as visões **Por tipo ou perfil** e **Por tela** no mesmo quadro. Por tipo ou perfil: uma busca (nome ou endereço), o filtro de situação (Liberada, Fora do menu, Bloqueada, Interna), as telas em **módulos recolhíveis** e, em cada linha, Tela, Situação, Abre, No menu e Origem; "Feita para" e os endereços no detalhe da linha. Tipo de parceiro e papel de login separados nas listas ("Supplier" é tipo; "Fornecedor" é papel). "No menu" só fica marcado com a tela aberta. Barra de salvar com o perfil afetado e os logins; o aviso de sucesso vem depois da gravação no servidor. Por tela: quem abre, se aparece no menu, a origem e os logins ativos, com **Editar** levando ao perfil já na tela.
- **Comparar e Copiar em painéis laterais** (`SidePanel`): comparar mostra "Abre" e "No menu" separados, só as diferenças (ou todas), sem gravar nada. Copiar escolhe origem, destino, telas e modo (adicionar ou substituir) e mostra a **prévia tela a tela** (atual → depois, em Abre e No menu), calculada no servidor com a mesma conta da aplicação; "Aplicar cópia" pede confirmação, mexe só no destino e nas telas escolhidas, fica desligado sem mudança e recusa se a configuração mudou depois da prévia (`partner_access_stale`). Fechar um painel devolve a visão e os filtros de antes; no celular o painel ocupa a largura inteira.
- **Origem**: "Padrão", "Liberada à mão", "Cópia de …", "Tirada do menu à mão" e "Bloqueada fora do padrão" (só leitura: não cria acesso). Tirar ou devolver uma tela ao menu passa a contar como mudança à mão (`setProfileScreens`).
- **Não mudou**: a regra de quem abre o quê (`resolveProfile`, `screensFor`, `requireScreen`, as guardas das ações), a precedência (padrão do papel ou do tipo, gravado por perfil), o escopo por empresa, as ações existentes e o banco (a configuração continua em `settings.partnerAccess`; nada novo). Nenhuma tela, rota ou campo removido.
- Peças: `src/lib/partner-access.ts` (`compareAccess`, `copyPreview`, `changesKey`, `blockedFromDefault`), `src/lib/partner-access-view.ts` (endereço, painéis e endereços antigos), `src/lib/services/partner-access.ts` (`previewCopyRows`, cópia com `expect`), `src/lib/services/partner-types.ts` (`updatePartnerType`, `editableTypeNames`), ações em `src/app/app/actions/partner-access.ts` e `partner-types.ts`, as três páginas e `src/app/app/parties/access/_components/`, componentes `side-panel`, `filter-combobox`, `row-menu`, `auto-apply` e `access-matrix`, textos em `partner-access.ts` e `partner-types.ts` (pt/en/zh). Docs: `docs/PARTNER_ACCESS.md` e `docs/PARTNER_TYPES.md`.
- Testes: `tests/unit/partner-access-panels.test.ts` (comparação, prévia, endereços antigos, prévia velha, tipos sem perder tradução) e os E2E `partner-access-panels.spec.ts` (Trading e Factory: gravar, recarregar, ocultar × bloquear, revogação com a sessão aberta, comparar, copiar, Factory intacta, painel no celular; um parceiro não abre o booking de outra empresa; tipos pelo menu ⋯), `partner-access.spec.ts` e `partner-types.spec.ts` (adaptados às abas e ao filtro).

## Menu lateral: botão de recolher inteiro abaixo do cabeçalho

- **Pedido do dono** (14/11/2026, com a foto do iPad): parte da seta de expandir e recolher a barra lateral ficava encoberta pelo cabeçalho vermelho com o menu recolhido. O botão fica numa área própria no alto da barra, logo abaixo do cabeçalho, inteiro e clicável durante a rolagem e nos dois estados.
- **Causa**: a barra era "sticky" com a altura da tela. No iPad, o `body` reserva no fim a margem da barra de início (`env(safe-area-inset-bottom)`, cerca de 20 px). No fim da página, essa margem empurrava a barra para cima e o alto dela (com o botão) entrava embaixo do cabeçalho. Reproduzido no Chromium pondo a mesma margem à mão: o botão subia 12 px para baixo do cabeçalho.
- **Como ficou** (`AppSidebar`, `src/components/app-nav.tsx`, no layout de todas as telas): a barra é fixa abaixo do cabeçalho, e um bloco vazio com a mesma largura (e a mesma transição) guarda o lugar dela na linha. O pé da barra respeita a barra de início e a lateral respeita o recorte da câmera.
- **Botão**: área própria no alto (`data-sidebar-toggle-area`), no centro com a barra recolhida e à direita com ela aberta. Ícone « discreto, 44 px de toque (antes 32 px). Rótulo acessível e dica "Expandir menu"/"Recolher menu", conforme o estado.
- **Não mudou**: os itens do menu, os grupos, o que fica guardado (`wm-nav-collapsed`, `wm-nav-open`) e o menu do celular em pé (o botão do cabeçalho).
- Docs: `docs/ARQUITETURA.md` (menu lateral) e `docs/PWA.md` (responsividade).
- Testes:
  - Unitário `tests/unit/sidebar-toggle.test.ts`: barra fixa com o espaço na linha, área do botão à direita com a barra aberta, 44 px e o rótulo.
  - E2E `tests/e2e/sidebar-toggle.spec.ts`: com a margem do iPad, no alto, no meio e no fim da página, nos dois estados, o botão fica inteiro abaixo do cabeçalho, clicável, no centro ou à direita, com o rótulo do estado, e alterna pelo próprio botão no fim da página. Medido no desktop, no iPad em pé e deitado e no celular deitado. No celular em pé, o menu abre pelo botão do cabeçalho.

## Pedido → Certificação: sem os cartões repetidos e o "Resolver" no produto certo

- **Pedido do dono** (14/11/2026, com a foto da tela Pedido → Certificação no login admin): os cartões dos pedidos embaixo da tabela (na foto, os pedidos #16280 e #16281) repetiam os itens que já estavam na lista. Tirar esse bloco para todos os pedidos, manter as abas, os filtros e os contadores, e usar o "Resolver" da linha como entrada na certificação daquele produto, no pedido certo, inclusive com mais de um produto no pedido.
- **Como ficou**: a tela do passo da Certificação mostra só a lista, com uma linha por produto. O contador do menu, os filtros e o Overview contam as mesmas linhas. O "Resolver" abre o pedido no passo já no produto da linha, com a foto e o arquivo para enviar (para quem pode) e "Ver tudo do pedido neste passo"; depois do envio, a tela volta ao mesmo produto. As linhas do pedido inteiro (memorial, selo) abrem no quadro do passo. No celular, a coluna do "Resolver" fica fixa à direita quando a tabela rola de lado (em todos os passos e no Overview), já que os cartões de baixo não estão mais nesta tela.
- **Não mudou**: o detalhe do pedido, a aba Todos no passo (uma linha por pedido), as permissões de envio e validação, as Server Actions e o banco. Os outros passos (Arte, Die Cut, Inspeção…) seguem com os cartões embaixo da lista. Nenhuma tela, rota, campo ou dado saiu: os cartões continuam na tela de cada pedido.
- Peças: `src/lib/flow.ts` (`isListOnlyStep`, `isPerProductStep`, `splitByProduct`, `casesInStep`, `productOfCase`, `countByStep`, `caseHref`, `orderInStepHref`), `src/lib/services/flow.ts` (`flowCasesOf`, `flowBlockSummary`), a tela do passo e a do pedido no passo (`src/app/app/flow/`), `src/components/flow-cases.tsx` e `flow-order-step.tsx`, `flowReturnTo` em `src/app/app/actions/helpers.ts`, textos em `src/i18n/modules/flow.ts` (pt/en/zh). Docs: `docs/FLOW_MENU.md`.
- Testes: `tests/unit/flow-certification.test.ts` (pedido com dois produtos: duas linhas, o "Resolver" de cada um no seu produto, contadores iguais à lista, o detalhe só com o produto e o envio do arquivo dele, aviso para produto de outro pedido, outra empresa não abre; regra pura e endereço de volta) e o E2E do caminho principal (login da certificadora: lista sem os cartões, abas e filtros, "Resolver" no produto, envio do certificado pelo detalhe e volta ao mesmo produto).

## Book: na caixa "Dados do book" o Fornecedor fica à esquerda e a Fábrica à direita

- **Pedido do dono** (13/11/2026, com a foto da caixa): inverter só a posição dos dois blocos da primeira linha da caixa "Dados do book" (`/app/booking/lots/[id]`).
- Agora a primeira linha é: à esquerda **Fornecedor** (dono do book: o campo editável e a ajuda "As solicitações dos itens deste book vão para ele. Vazio: vão para a fábrica.") e à direita **Fábrica** (o nome da fábrica e a linha "Da planilha: …"). Cada bloco foi inteiro: rótulo, valor e texto de ajuda. No celular, em uma coluna, o Fornecedor vem primeiro.
- Só a ordem dos dois blocos na tela: nenhum texto, campo, vínculo (`supplierId`, `partnerId`) ou regra de para quem vão as solicitações mudou. Origem, Data, Status, Planilha, Responsável, Itens e Carregado em ficam onde estavam. Sem mudança no banco.
- Teste: o E2E (`importAndClose`) confere que os dois primeiros rótulos da caixa são Fornecedor e Fábrica, nessa ordem e lado a lado.

## Equipe e acessos simplificada; Telas e links e Ações aplicadas pela mesma regra

- **Pedidos do dono** (14/11/2026, com a foto da tela e depois com as duas imagens de referência): o card de telas deve reagir na hora ao cargo e às funções; o Início livre no Personalizado, sem "(sempre)"; Funções e acessos com o menu ⋯ (renomear e restaurar o nome), Telas e links e Ações no mesmo painel, linhas compactas por módulo, busca e um "Salvar permissões" só; Editar acessos em painel lateral na lista, com a prévia de "Acessos efetivos" (telas e ações) e a origem de cada permissão; função salva valendo para os logins com ela, inclusive com a sessão aberta; tela controla a abertura e ação controla a execução.
- **Feito**: detalhes em docs/ACCESS.md, "Equipe e acessos: painel lateral, permissões por módulo e aplicação". Em resumo: `function-permissions.tsx` e `function-list.tsx` (Funções e acessos), `team-access-drawer.tsx` e `team-access-editor.tsx` (painel lateral e página da pessoa), `permission-modules.ts` (seções pelos módulos do menu), `screen-picker.ts` (regra da prévia, a mesma do servidor), `access-stamp.ts` e `access-watcher.tsx` (sessões abertas).
- **Personalizado por exceções**: a coluna nova `users.screenExceptions` (`{ added, removed }`) guarda só o que o administrador marcou ou desmarcou à mão; o resultado é o que as funções liberam agora com as exceções por cima. Em produção não havia login personalizado (conferido em 14/11/2026), então nada foi convertido; a lista antiga (`users.screens`) continua valendo como antes, se aparecer.
- **Cargo**: o portal não tem telas nem ações por cargo; a prévia é recalculada ao trocar o cargo e fica igual. Fica para o dono decidir se quer permissões por cargo.
- **Mudou na tela ou na regra**: o rótulo "(sempre)" saiu; no Padrão das funções as caixas de telas ficam só leitura; o formulário de renomear foi para o menu ⋯ (com "Voltar ao padrão" e "Desativar"); "Ver valores e margem" passou a depender só da ação (quem abre Financeiro sem a ação deixa de ver valores nas outras telas); as ações do pré-custo e do dumping (funções que saíram em 11/11/2026) não aparecem mais para marcar e ficam gravadas como estavam. Nenhuma tela, rota ou dado removido: a página `/app/team/[id]` continua, com o mesmo editor e o "Excluir acesso"; "Linha de produto e divisão" continua na aba própria.
- **Banco**: coluna nova `users.screenExceptions` (jsonb, opcional), publicada no Supabase depois do merge (só aditiva).

## Arte no padrão da Certificação; telas dos passos só com a lista para a Wellmix

- **Pedido do dono** (14/11/2026): em Pedido → Arte, a mesma simplificação da Certificação (#428); depois, "em outras telas também, semelhantemente, no acesso dos ADMs e gestores". O dono escolheu o padrão do "Resolver": o pedido no passo, já no produto (o da Certificação), e confirmou a contagem da Arte por produto.
- **Arte** (todos os logins): só a lista, uma linha por produto, menu, abas, filtros e Overview contando as linhas; o "Resolver" abre `/app/flow/order/art/<pedido>?item=<item>` com os botões da tarefa para quem pode agir, e a ação volta ao mesmo produto.
- **Wellmix (administradores e operadores)**: todas as telas de passo só com a lista; o trabalho fica no pedido no passo (ou na tela focada), aberto pelo "Resolver", com os mesmos cartões e formulários. Os parceiros seguem com os cartões nos outros passos deles.
- **Pedido no passo só com o que dá para fazer agora**: a tarefa que espera outra (validação × arte; arte final × validação e certificado) diz o que falta, sem os botões, com a mesma regra do detalhe do pedido (`laneWaiting` saiu da página do pedido para `src/lib/requirement-waiting.ts`).
- **Não mudou**: rotas e telas (o pedido no passo e o detalhe do pedido continuam com tudo), formulários, Server Actions, permissões, banco e esquema. `FlowArtworkWork` saiu: só a tela Arte usava.
- Peças: `PER_PRODUCT_STEPS`, `LIST_ONLY_STEPS` e `listOnlyFor` em `src/lib/flow.ts`; a tela do passo; o relatório da inspeção no pedido no passo com `data-flow-inspection-report`. Testes: `tests/unit/flow-certification.test.ts` e o caminho principal. Docs: `docs/FLOW_MENU.md`.

## Programação de compra: um gerador só, sem teto de datas, e a Nova solicitação com o bloco da Seleção

- **Pedido do dono** (14/11/2026): na Nova solicitação (`/app/requests/new`), o bloco completo "Programação de compra" da Seleção de itens no lugar da "Programação de entregas"; um gerador só no portal; esconder a linha duplicada de quantidade e unidade; sem o teto de seis datas; com caixas que não dão uma por data, dizer quantas faltam.
- **Mudou na tela**: o bloco tem sempre o quadro, o título "Programação de compra" e a explicação, ligado ou desligado (nas duas telas); os textos da Nova solicitação são os da Seleção (intervalo entre programações, data da 1ª programação, "Pedido em", "Sem programação (pedido único)"); o cartão de cada programação separa os containers previstos do percentual ocupado; na solicitação aberta, a tabela se chama "Programação de compra". Na Nova solicitação, a linha "Quantidade" e "Unidade" saiu da tela: o pedido único se digita em "Quantidade (peças)" do bloco, com o pedido mínimo.
- **Mudou na regra**: sem teto de 6 (solicitação) nem de 12 (Seleção) datas; só o técnico, `MAX_SCHEDULE_ROUNDS` = 120, nas duas telas e no servidor. Com menos caixas que datas, nada é gerado: o aviso diz quantas caixas faltam, com "Aumentar o total" e "Reduzir as datas" (antes ficavam menos datas, sem perguntar).
- **Nada foi removido**: `p<n>.quantity` e `p<n>.unit` continuam no formulário (ocultos; a unidade é "un") e no envio; rotas, Server Actions, permissões, banco e esquema iguais. A ficha de compra continua com os lotes dela (até 6), agora com a mesma distribuição (`splitEvenly`).
- Peças: `purchaseScheduleLabels` em `src/components/generate-labels.ts`; `roundsShortage` e `MAX_SCHEDULE_ROUNDS`; `SelectionQuantity` (aviso, pedido mínimo) e `RequestScheduleFields` (quadro sempre à vista). Testes: `tests/e2e/request-schedule-generator.spec.ts`, `tests/e2e/schedule-both-screens.spec.ts`, `tests/unit/request-schedule-generator.test.ts` e `tests/unit/purchase-rounds.test.ts`. Docs: `docs/PURCHASE_SCHEDULE.md`.

## Programação de compra: cada programação em caixas

- **Pedido do dono** (14/11/2026, depois da publicação do bloco): nos cartões das programações, a quantidade de caixas; o campo de peças travado (só as caixas se editam); a conta pelas peças que vêm na caixa.
- **Mudou na tela**: com as peças por caixa master do produto, cada cartão traz "Caixas" (editável), "Peças" travada (caixas × peças por caixa) e a conta escrita; o total diz as caixas; a linha do volume do cartão diz só os m³. Sem as peças por caixa master, as peças continuam editáveis.
- **Nada foi removido**: o formulário continua mandando as peças de cada programação (`schedule.qty.N`) e o servidor grava como antes; rotas, Server Actions, banco e esquema iguais.
- **Depois (mesmo dia)**: "Quantidade (peças)" do gerador também travada; só "Total de caixas" se digita. O pedido mínimo da Nova solicitação sobe para caixas inteiras (2.000 de 48 = 42 caixas = 2.016 peças). Nada removido: a quantidade em peças continua indo no formulário.

## Nova solicitação: Histórico de compras do cliente

- **Pedido do dono** (14/11/2026, com as fotos da Nova solicitação no iPad): um card "Histórico de compras do cliente" na coluna da esquerda, embaixo de "Encontrar o produto por foto ou link", no espaço vazio, sem mudar a largura do formulário. Os pedidos do cliente escolhido, do mais recente para o mais antigo, 10 por vez com "Carregar mais"; trocar o cliente limpa e carrega o novo; sem cliente, "Selecione um cliente para ver o histórico"; compra para estoque esconde o card. Linha compacta (número, data, situação, valor com moeda) e, expandida, os produtos com código, peças, caixa, medidas, cubagem, descrição, dados técnicos e valores de venda; dado histórico ausente "—", ficha atual marcada; programação com o pai como compra e os filhos no detalhe.
- **Como ficou**: detalhes, a origem de cada campo e o que ainda falta nos dados em docs/PURCHASE_HISTORY.md. O dado gravado no pedido vem antes da ficha atual, que aparece com o selo "Ficha atual"; medida zerada conta como não preenchida. Cada pedido expandido tem "Abrir o pedido #n (nova aba)".
- **Permissões**: as de sempre, no servidor: Wellmix vê qualquer cliente; o login do cliente vê só os pedidos dele (sem a folha do fornecedor); valor de venda só com "Ver valores e margem" na Wellmix (a regra das listas e do Histórico comercial) e, para o cliente, a dos pedidos dele; custo (FOB, preço do fornecedor) nunca. Parceiros não leem nada.
- **Não mudou**: o formulário, os campos, as ações e o banco (só leitura, sem esquema novo). O campo de cliente ganhou o aviso de "nome apagado" (`onDeselect`) para o card; os outros usos do campo com busca seguem iguais. No celular e no iPad em pé, o card vem depois do formulário.
- Peças: `src/lib/services/purchase-history.ts`, `src/app/api/purchase-history/route.ts`, `src/components/customer-purchase-history.tsx`, `src/components/request-customer-context.tsx`, `request-customer-field.tsx`, `search-picker.tsx`, `party-picker.tsx`, a página `src/app/app/requests/new/page.tsx`, textos em `src/i18n/modules/purchase-history.ts` (pt/en/zh). Testes: `tests/unit/purchase-history.test.ts`, `tests/e2e/search-pickers.spec.ts` e o caminho principal.

## Venda ao cliente por pedido e por produto

- **Pedido do dono** (14/11/2026, depois do histórico de compras do cliente): "deve ser gravada tanto por pedido como por produto". Decisões: digitar no pedido, por produto; total = soma automática; quem grava é uma ação nova configurável.
- **Como ficou** (docs/ORDER_SALE.md): o card "Venda ao cliente" no detalhe do pedido, depois de "Itens do pedido", com preço por produto, subtotal, total e a moeda do pedido, recalculados enquanto se digita. O total do pedido (`orders.sellPrice`) é a soma quando todos os produtos têm preço; enquanto falta algum, a tela mostra a soma parcial e o total antigo do pedido (se houver) fica como estava.
- **Permissão**: ação nova "Gravar a venda ao cliente" (`sale.record`, grupo de valores, módulo Financeiro), padrão só o administrador. Vê quem vê valores na Wellmix e o cliente do pedido, só leitura. Toda gravação vai para a Auditoria (`order.sale_recorded`).
- **Usado em**: quantidade nova pela ficha de compra (total = preço × quantidade nova), histórico de compras do cliente, Histórico comercial e ficha de vendas do cliente (o preço do produto no lugar da média do pedido).
- **Não mudou**: nenhuma tela, rota, campo ou dado saiu; Financeiro, comissões e containers seguem lendo o total do pedido. A rodada da programação (pedido filho) não ganha venda própria: aponta para o pai.
- **Banco**: coluna nova `order_items.sellUnitPrice` (double, opcional), publicada no Supabase depois do merge (só aditiva).

## Busca de cliente e fornecedor pelo código do Sankhya e pelo CNPJ

- **Pedido do dono** (15/11/2026, na Nova solicitação): achar o cliente pelo código dele, além do nome; depois "sim, faça a busca pelo código e pelo CNPJ".
- **Como ficou**: nos campos de cliente e fornecedor com busca (`PartyPicker`, `/api/parties/search`), quem é da Wellmix acha a empresa pelo nome (como antes), pelo código do parceiro no Sankhya (igual ao digitado) e pelo CNPJ/CPF (só os números ou com a pontuação; o documento inteiro ou a raiz de 8 dígitos do CNPJ, que traz as filiais). A lista mostra "Cód. 4455 · CNPJ 12.345.678/0001-90" ao lado do nome. Ordem: o código igual, depois o documento, depois o nome, sem repetir. Na Nova solicitação, o campo diz "Nome, código ou CNPJ".
- **Quem é de fora** (telas liberadas na Gestão de telas): continua só pelo nome e não vê o documento (o CPF é dado pessoal).
- **Não mudou**: o campo, o valor gravado (o id da empresa), as ações e o banco. O documento continua como foi gravado (só números na carga do Sankhya; como digitado no cadastro pelo portal): a busca acha os dois.
- Peças: `src/lib/services/party-search.ts` (`searchParties` com `identifiers`, `formatTaxId`), `src/app/api/parties/search/route.ts` (o texto ao lado do nome), `partyPickerLabels(t, true)` e os textos em `src/i18n/modules/party-picker.ts` (pt/en/zh). Testes: `tests/unit/search-routes.test.ts` e o E2E das buscas.

## Seleção de itens: a linha do escolhido não passa do card

- **Pedido do dono** (15/11/2026, com a foto da aba Blocos Sugeridos no iPad): no card "Resolvidos, esperando a solicitação", o preço do item escolhido ("Escolhido · 102.000 peças · 2 programações a cada 45 dias · US$ 0,839") vazava da faixa verde e da borda do card.
- **Causa**: o resumo do escolhido e o preço não encolhiam; com o resumo longo, a linha ficava mais larga que o card (e o nome do item escolhido sumia, espremido).
- **Como ficou** (`src/app/app/booking/selection/page.tsx`): cada item do card numa linha com o nome, o fornecedor e o preço; nome e fornecedor encolhem com reticências e o preço fica sempre inteiro à direita. No escolhido, o resumo (peças, programações, cores) fica embaixo, na faixa verde, e quebra a linha. O escolhido passa a mostrar também o fornecedor, como os outros itens.
- **Não mudou**: os dados do card, os botões, a aba "Com Solicitação Aberta" (que já quebrava a linha) e o banco.
- Docs: `docs/SUPPLIER_REQUESTS.md` (Blocos sugeridos).
- Testes: o E2E `tests/e2e/selection-colors.spec.ts` confere, no computador, no iPad e no celular, que nenhuma parte da linha do escolhido passa da borda do card (com o código antigo, passava 100 px).

## Nova solicitação: Cliente → Programação → Produtos, 1ª data em 120 dias e datas editáveis

- **Pedido do dono** (15/11/2026, com 3 fotos da tela no iPad): (1) a ordem Cliente → Programação → Produtos, com o bloco inteiro "Programação de compra do pedido" logo abaixo de Cliente e Solicitante, antes do título "Produtos"; (2) a 1ª data a partir do lançamento + 120 dias corridos (o 120º incluso), à vista junto ao campo, os dias antes desabilitados no calendário e a regra também no servidor; (3) cada data da lista editável sozinha e fixada, sem deslocar as outras; trocar o intervalo recalcula só as automáticas; datas fora de ordem apontadas antes de enviar; a data de cada programação gravada, igual ao reabrir e usada nos produtos e nos pedidos filhos.
- **Como ficou**: docs/PURCHASE_SCHEDULE.md ("Nova solicitação: ordem, 120 dias e datas editáveis").
- **Não mudou**: nenhuma tela, rota, campo ou dado saiu. Solicitações já gravadas continuam com as datas delas. A Seleção de itens e a solicitação ao fornecedor seguem como estavam.
- **Banco**: sem coluna nova (campo opcional `manual` dentro do JSON `requests.schedule`).
- Testes: `tests/unit/request-order-plan-dates.test.ts` e `tests/e2e/request-order-plan-dates.spec.ts`.

## Solicitação: ficha completa na seção "Solicitações"

- **Pedido do dono** (15/11/2026, com a foto da Solicitação nº 1 do bastão lança-bolhas no iPad): completar o preenchimento automático da seção "Solicitações" com os dados do cadastro, do Book e dos registros comerciais; uma linha por produto com os dados principais e "Ver ficha completa" na própria linha (Produto, Embalagem e cubagem, Valores, Pagamento), sem cortar colunas no iPad e no celular; "Não informado" sem dado; calculado diferente de gravado; permissões comerciais no servidor.
- **Como ficou** (docs/REQUEST_SHEET.md): a linha antiga com uma coluna por linha da especificação deu lugar a uma linha por produto (esta solicitação e as do lote que o login vê) e à ficha completa, cada dado com o selo da origem (Solicitação, Programação, Pedido, Negociação, Book, Ficha atual, Calculado). As medidas do texto saem com os eixos e a unidade; caixas e cubagem pelas regras do gerador; o total de peças é o da programação gravada (aviso se a quantidade gravada for diferente).
- **Permissões**: custo, compra, negociação e condições do fornecedor só para quem tem "Ver valores e margem"; a venda também (o cliente vê a dele); a ficha técnica (códigos, caixa, medidas, ficha atual) só para a Wellmix; o cliente vê o que a solicitação dele gravou. O resumo de valores da variação que aparecia para toda a Wellmix na linha antiga agora segue essa regra (preço só com "Ver valores e margem"; MOQ, caixa e CBM na ficha).
- **Não mudou**: o bloco "Programação de compra" abaixo da tabela, anexos, solicitante do cliente, NCM, rotas, ações e o banco (só leitura, sem esquema novo). O componente antigo (`RequestInfoTable`) continua no código.
- Peças: `src/lib/request-spec-parse.ts`, `src/lib/services/request-sheet.ts`, `src/components/request-sheet-table.tsx`, a página `src/app/app/requests/[id]/page.tsx`, textos em `src/i18n/modules/request-sheet.ts` (pt/en/zh). Testes: `tests/unit/request-sheet.test.ts` e `tests/e2e/request-sheet.spec.ts` (o lote nasce pela programação do pedido, `[data-order-plan-count]`).
- **Depois (15/11/2026)**: com a forma de pagamento do cliente no pedido (#467, docs/CUSTOMER_PAYMENT.md), a seção "Venda ao cliente" do Pagamento mostra a forma escolhida (com a situação da alçada), as parcelas com o valor, o sinal e o prazo da última parcela, pela regra de quem vê do pedido. Só leitura, sem esquema novo.

## Histórico de compras do cliente: seletor Pedido | Produto

- **Pedido do dono** (15/11/2026, com a foto do card na Nova solicitação): um seletor "Pedido | Produto" no topo do card "Histórico de compras do cliente", com Pedido por padrão e uma visão por vez no mesmo card.
- **Pedido:** a lista do Sankhya de sempre, com a expansão do pedido.
- **Produto:** abre direto pelo seletor. Mostra os produtos dos pedidos da lista pelo código no Sankhya, com o nome à esquerda e o total do período à direita. Embaixo, a quantidade de cada data, da mais recente para a mais antiga, com pedidos do mesmo dia somados e as unidades do Sankhya.
- **Período:** os pedidos já lidos na lista (10 de início; "Carregar mais pedidos" amplia).
- **Troca de cliente:** atualiza a visão.
- **Como:** `sankhyaCustomerProducts`, `customerItemsSql` e `productHistory` (`src/lib/services/sankhya-customer-history.ts`), `view=products` na rota `src/app/api/purchase-history/sankhya/route.ts` e `ProductsPanel` no card (`src/components/sankhya-purchase-history.tsx`).
- **Não mudou:** a visão Pedido e a expansão, as permissões, o histórico gravado no portal (login do cliente e sem Sankhya) e o resto da Nova solicitação. Sem mudança no banco.
- Docs: `docs/PURCHASE_HISTORY.md` seção 11.
- Testes: `tests/unit/sankhya-history-products.test.ts` e `tests/e2e/purchase-history-products.spec.ts`.

## Histórico de compras do cliente, aba Produto: Ordenar e valor total

- **Pedido do dono** (15/11/2026, com a foto da aba Produto): um seletor "Ordenar" no canto superior direito, ao lado do "Período consultado". As opções são "Mais un.", "Menos un.", "Maior valor" e "Menor valor". Cada produto mostra as unidades e o valor total, um embaixo do outro, à direita.
- **Como ficou:**
  - Por unidades: a quantidade total pedida no período.
  - Por valor: a soma dos valores líquidos dos itens, após descontos. Sem valor: "—" e o produto no fim das ordens por valor.
  - As datas de cada produto não mudam. A ordem fica ao voltar de Pedido e ao trocar de cliente.
  - Valores só com "Ver valores e margem". Sem ela, só as ordens por unidades.
- **Como:**
  - O valor vem de `VALOR_ITEM_APOS_DESCONTO_BRL` em `customerItemsSql` e é somado em `productHistory`.
  - `sankhyaCustomerProducts` devolve `money`.
  - `sortProducts` fica em `src/lib/sankhya-product-sort.ts`.
  - O seletor e os totais ficam no `ProductsPanel`.
- **Não mudou:** a visão Pedido, o agrupamento pelo código do produto e a soma do mesmo dia. Sem mudança no banco.
- Docs: `docs/PURCHASE_HISTORY.md` seção 11.
- Testes:
  - `tests/unit/sankhya-history-products.test.ts`: valor por produto, item sem valor, sem permissão e as quatro ordens, com a ordem por unidades diferente da ordem por valor.
  - `tests/e2e/purchase-history-products.spec.ts`: as quatro ordens na tela, os dois totais, a coluna estreita (iPad em pé e deitado e celular) e o login sem valores.

## Gerar programação: "Resultado da programação" numa faixa

- **Pedido do dono** (15/11/2026): embaixo de "Gerar programação", nas duas telas (Nova solicitação e Seleção de itens), trocar o texto corrido do "Cálculo" pelo título "Resultado da programação" e uma faixa horizontal compacta com três grupos: Caixa master e capacidade, Por programação e Total programado. No total, "Ocupação equivalente" no lugar de "Containers previstos".
- **Como ficou**: docs/PURCHASE_SCHEDULE.md, item "O resultado fica sempre à vista".
- **Não mudou**: os campos e botões de cima (inclusive "Containers por programação" e "Containers no total"), os cartões de cada programação, a geração, a ocupação por programação, as datas e a gravação. Nenhuma rota, Server Action, permissão ou dado mudou; sem mudança no banco.
- **Saiu da tela**: as linhas do texto do Cálculo (a caixa, o total, cada programação e os containers no total) e o aviso do arredondamento para caixas inteiras. Os mesmos números estão na faixa e nos campos de cima.
- **Dados novos na tela, sem mudança no banco**: a caixa inner e o peso líquido por peça. Na Seleção vêm do item do Book; na Nova solicitação, do produto (`innerBoxQty`, `netWeightKg`), com a variação e a ficha mestre.
- **Como**: `scheduleResult` e `equivalentPercent` (`src/lib/purchase-rounds.ts`), textos `purchaseRounds.res.*` e a faixa em `SelectionQuantity`. A sombra da rolagem fica em `src/app/globals.css`.
- Testes:
  - `tests/unit/schedule-result.test.ts`: as contas, acima de 100%, "<1", os grupos e campos na tela, a caixa inner com e sem quantidade e as três bases do peso.
  - `tests/e2e/schedule-result-strip.spec.ts`: as duas telas, a troca de 20GP, 40GP e 40HC, a caixa inner com e sem quantidade, o peso por peça e a faixa no celular.

## Resultado da programação: peso bruto por peça e tudo à vista

- **Pedido do dono** (16/11/2026, com a foto da Nova solicitação no iPad), em "Resultado da programação → Caixa master e capacidade":
  - o campo "Peso bruto por peça" logo depois de "Peso líquido por peça", no mesmo padrão (rótulo, valor e kg);
  - o peso bruto já cadastrado, com a lógica do líquido, e "—" sem o dado, sem estimar;
  - todos os campos à vista, sem corte, sobreposição ou rolagem para o lado dentro do quadro.
- **Como ficou**: docs/PURCHASE_SCHEDULE.md, item "O resultado fica sempre à vista" (o campo, de onde vem o peso e "Largura").
- **De onde vem o bruto**: a mesma fonte do líquido em cada tela.
  - **Seleção de itens**: G.W./PC do item do Book.
  - **Nova solicitação**: a variação, senão o cadastro do produto (`grossWeightKg`), senão a ficha mestre (`grossWeightPcKg`).
  - **Sem estimativa**: a estimativa do bruto pelo líquido (`estimatedGrossKg`, só no Superplan, que saiu em 24/11/2026) não entra aqui.
- **Mudou na faixa**: a faixa não rola mais para o lado. Grupos e campos quebram a linha quando não cabem, e o líquido e o bruto quebram juntos.
  - Isso troca a opção A, decidida pelo dono em 15/11/2026, pela B, que ele pediu agora.
  - A sombra da rolagem saiu de `src/app/globals.css`.
- **Não mudou**: as contas, os outros campos e grupos, os botões, os cartões das programações, a geração e a gravação. Nenhuma rota, Server Action, permissão ou dado mudou; sem mudança no banco.
- **Como**:
  - **Componente**: `SelectionQuantity` (`src/components/selection-quantity.tsx`). O tipo `SelectionWeight` vale para os dois pesos (era `SelectionNetWeight`, usado só ali). `fieldUnits` monta os blocos que quebram juntos.
  - **Textos**: `purchaseRounds.res.grossWeight*` (pt/en/zh).
  - **Dados**: `grossWeightKg` em `ProductFill` e na variação (`src/lib/services/request-product-fill.ts`).
- Testes:
  - `tests/unit/schedule-result.test.ts`: o bruto com a base no rótulo, "—" sem valor ou com zero, a ordem dos campos e os dois pesos no mesmo bloco. Também a faixa sem rolagem e `fieldUnits`.
  - `tests/e2e/schedule-result-strip.spec.ts`: o bruto nas duas telas (Book 0,35 kg; boneca 0,35 kg; piscina 3,6 kg). Em celular, iPad em pé, iPad deitado e computador confere quatro pontos:
    - a faixa sem rolagem;
    - cada campo dentro do quadro, sem corte nem sobreposição;
    - o bruto na mesma linha do líquido, logo à direita;
    - a página sem rolagem para o lado.

## Book: cabeçalho congelado e preenchimento em massa nos itens

- **Pedido do dono** (16/11/2026), em todos os logins que abrem o Book (tela da Wellmix e "Meus books → Book" do parceiro):
  - **Cabeçalho congelado**: os títulos e uma linha de preenchimento ficam presos abaixo da barra vermelha, saem com a tabela no fim e acompanham as colunas na rolagem para o lado.
  - **Preenchimento em massa**: uma caixa em cada linha e uma no cabeçalho (todas), um campo vazio acima de cada coluna editável e "Carregar", que grava nas linhas marcadas.
  - **Aviso**: quantos itens foram atualizados; na falha, quais não gravaram, com "Tentar de novo".
- **Como ficou**: docs/BOOKING.md, "Tabela dos itens: cabeçalho congelado e preenchimento em massa".
- **Não mudou**: a edição de cada célula, as permissões e as regras de gravação. O preenchimento em massa usa a mesma leitura (`bookingItemPatch`, agora também na célula) e os mesmos serviços do NCM.
  - Na tela da Wellmix continuam a busca, a ordem e as páginas da tabela. A ordem pela coluna "#" saiu, porque o título dela leva a caixa "todas": a ordem original volta no terceiro clique de qualquer título.
  - Nenhuma rota ou dado saiu. Sem mudança no banco: a auditoria ganha a ação `booking_item.bulk`.
- **Mudou na tabela**:
  - **Larguras**: cada coluna tem largura fixa, a do campo dela com folga. Os títulos quebram em linhas em vez de alargar a coluna.
  - **Colunas presas**: a caixa e o número da linha ficam presos à esquerda. Na tela da Wellmix, a coluna das fotos também, logo depois delas (pedido do dono no mesmo dia).
  - **`TableTools`**: ganhou `stickyHead` e `stickyBar`, só nas telas que pedem. A busca marca `data-table-filtered` nas linhas que esconde.
- Testes:
  - `tests/unit/booking-bulk-fill.test.ts`: regra de cada campo, valor válido, linhas 2, 5 e 8 com USD, várias colunas, valor recusado, item de outro book, NCM e book travado.
  - `tests/unit/booking-partner.test.ts`: o "Carregar" do parceiro.
  - `tests/e2e/booking-bulk-fill.spec.ts`: desktop (cabeçalho preso, linhas 2, 5 e 8, recarregar, várias colunas, valor inválido, todas, rolagem para o lado, fim da tabela), falha com "Tentar de novo", iPad em pé e deitado (emulado no Chromium) e a Trading em "Meus books".

## Encomendas: o pedido inteiro em cada linha

- **Pedido do dono** (16/11/2026, com as fotos da tela no iPad), na tabela de Produto novo → Encomendas:
  - a coluna Pedido logo depois da Foto;
  - Produtos com o início do nome de todos os produtos do pedido;
  - a Foto em grade, uma miniatura por produto diferente;
  - a Quantidade com a soma das peças do pedido.
  - Tudo calculado por pedido, nos pedidos de um produto e de vários, sem pesar a tabela.
- **Por quê**: em produção quase toda solicitação tem pedido (16.268 de 16.274). Esses pedidos somam 185 mil itens, até 233 num pedido, mas a linha mostrava só o produto da solicitação.
- **Como ficou**: docs/FLOW_MENU.md, "Encomendas" → "Tabela da Wellmix".
- **Não mudou**: filtros (situação, tipo, busca), as demais colunas, as ações, as páginas e a visão do cliente. Nenhuma rota, campo ou dado saiu; sem mudança no banco.
- **O que muda na tela**:
  - **Título**: "Produto" vira "Produtos" (só na Wellmix).
  - **Número de fotos**: o número no canto da foto de um produto não aparece mais nesta lista, para não ser lido como número de produtos. O clique continua abrindo todas as fotos do produto.
  - **Ordenação na lista grande** (mais de 200 linhas): Produtos e Quantidade seguem pela solicitação. Ordenar pelo total do pedido nela exige o resumo do pedido guardar o total (`order_summaries`).
- **Desempenho**:
  - Itens, produtos e fotos são lidos só das linhas da página.
  - Antes, os produtos e as fotos de todas as solicitações da lista eram lidos a cada abertura; agora, só os da página.
- **Componentes**: `PhotoGallery` ganhou `tiles` (a grade) e `badge` e continua igual nas outras telas.
- Testes:
  - `tests/unit/request-composition.test.ts`: pedido com vários itens, produto repetido, unidades, lote, pedido sem itens, início do nome.
  - `tests/e2e/requests-composition.spec.ts`: ordem das colunas; lote de dois produtos com a foto real e a inicial, os nomes, 1.207 un e a galeria; e o pedido de um produto só.

## RCA do cliente no cadastro e na Nova solicitação

- **Pedido do dono** (15/11/2026, com as fotos da Nova solicitação e de Cadastros → Parceiros no iPad): o campo "RCA responsável" no cadastro do cliente; na Nova solicitação, o "RCA do cliente" ao lado do "Solicitante", o solicitante preenchido com quem está criando e o seletor de antes como "Login do cliente com acesso". Decisões: o RCA é o vendedor do Sankhya (TGFVEN, pelo código) e o Sankhya manda (a carga sobrescreve o portal).
- **Como ficou**: docs/CUSTOMER_RCA.md.
- **Não mudou**: nenhuma tela, rota, campo ou dado saiu. O seletor `requestedForUserId` é o mesmo (rótulo novo, só com os logins do cliente escolhido; o servidor já recusava os de outro cliente). A gravação de `createdByUserId` e `requestedForUserId` no servidor é a de antes. Os clientes já carregados mostram o vendedor que veio do Sankhya sem migração de dados.
- **Banco**: coluna nova `parties.rcaCode` (opcional, migração só aditiva) e a lista de vendedores em `settings` (chave `sankhyaSellers`).
- **Correção junto**: nos campos com busca (cliente, fornecedor, produto), voltar ao campo logo depois de sair dele fechava a lista sozinha (o fechamento da saída, 150 ms depois, ainda valia). Agora voltar ao campo cancela esse fechamento (`src/components/search-picker.tsx`).
- Testes: `tests/unit/customer-rca.test.ts` e `tests/e2e/customer-rca.spec.ts`.

## Parceiros dentro de Equipe Acessos e Parceiros

- **Pedido do dono** (15/11/2026): levar a área Parceiros (Cadastros → Parceiros, com as abas Cadastros, Tipos de parceiro e Acessos externos) para dentro de Equipe e acessos; renomear o item do menu, o título da área e os pontos de navegação que a citam para "Equipe Acessos e Parceiros"; tirar Parceiros de Cadastros; manter os links antigos e as permissões.
- **Como ficou** (docs/FLOW_MENU.md, "Equipe Acessos e Parceiros"):
  - Um item no rodapé do menu: abre a Equipe para quem abre Equipe e Parceiros para quem só abre Parceiros, e acende nas telas das duas.
  - Seções da área: Equipe, Funções e acessos, Linha de produto e divisão e Parceiros, no padrão de abas da área (`src/components/team-area-nav.tsx`).
  - Dentro de Parceiros, as três abas de sempre.
  - Os textos que citavam o caminho da área ("Gestão → Equipe → Funções e acessos", "Equipe e acessos", "Equipe e divisões") passaram a "Equipe Acessos e Parceiros", em pt/en/zh.
- **Não mudou**:
  - Nenhuma rota mudou: `/app/parties`, `/app/parties/types`, `/app/parties/access`, `/app/parties/<id>`, `/app/parties/new`, `/app/customers`, `/app/suppliers` e `/app/team` abrem as mesmas telas, com os mesmos filtros e parâmetros; nada a redirecionar.
  - Telas, ações, dados e permissões continuam os mesmos.
  - O agrupamento das telas na configuração de acessos (`SCREEN_GROUPS`, que põe Parceiros em Cadastros) ficou como estava.
- **Banco**: sem mudança.
- Testes: `tests/unit/nav.test.ts` ("Equipe Acessos e Parceiros") e `tests/e2e/team-partners-area.spec.ts`.

## Cadastros → Clientes (clientes fora de Parceiros)

- **Pedido do dono** (15/11/2026): levar a área de Clientes de Equipe Acessos e Parceiros → Parceiros → Cadastros para uma página própria em Cadastros → Clientes; tirar os clientes da lista de Parceiros (também em "Todos os tipos"); o endereço antigo `/app/parties?type=customer` abrindo Clientes com a busca; mesma fonte de dados e as permissões de antes.
- **Como ficou** (docs/FLOW_MENU.md, "Cadastros → Clientes"):
  - Cadastros → Clientes abre `/app/customers`, a tela Clientes que já existia (só clientes, busca, filtros, lote, exportação, ficha e editar), com o Login de acesso de cada cliente (embaixo do nome) e o Importar CSV que vinham de Parceiros.
  - Parceiros lista só fornecedores e demais tipos; o filtro e o subtítulo não levam mais à lista de clientes.
  - `/app/parties?type=customer` redireciona para `/app/customers` com `q` e a ordem por nome.
- **Não mudou**: os cadastros, IDs, RCA, logins, solicitações, pedidos e o seletor de cliente; a ficha e o cadastro do cliente; as permissões (Clientes para quem abre Parceiros); nenhuma rota saiu.
- **Banco**: sem mudança.
- Testes: `tests/unit/nav.test.ts` ("Cadastros → Clientes") e `tests/e2e/customers-registry.spec.ts`; ajustados `tests/e2e/team-partners-area.spec.ts` e `tests/e2e/partner-access.spec.ts`.

## Acessos externos: a tela de entrada com o nome do que o parceiro vê

- **Pedido do dono** (15/11/2026, com a foto do perfil Trading): no gerenciador de acessos externos, a linha "Control Tower" aparecia como "Sempre aberta" para a Trading, mas o login da Trading não vê o Control Tower. Isso confundia.
- **Por quê**: a tela de entrada (`/app`) é uma só. Na equipe Wellmix ela mostra o Control Tower; no login externo, a página de entrada dele: as Pendências, ou a vitrine e as solicitações no cliente. O gerenciador usava o nome da Wellmix para essa linha.
- **Como ficou**: nos perfis externos a linha passou a se chamar "Início (Pendências do login)", "Início" ou "Início (vitrine ou solicitações)", com a dica "Na equipe Wellmix esta tela é o Control Tower" (docs/PARTNER_ACCESS.md).
- **Não mudou**: a regra da tela (sempre aberta e travada), os acessos, o menu dos parceiros e o nome "Control Tower" na equipe Wellmix (Funções e acessos e o menu dela). Sem mudança no banco.
- Testes: `tests/unit/access-home-label.test.ts` e `tests/e2e/team-partners-area.spec.ts`.

## Vitrine (`/app/explore`) pelas caixas de acesso

- **Pedido do dono** (16/11/2026): colocar a vitrine em Acessos externos, para o administrador configurar a caixa de acesso de qualquer perfil e da equipe, e deixá-la pré-configurada para os clientes.
- **Por quê**: a vitrine já estava no catálogo de Acessos externos (módulo Cadastros, "Vitrine do cliente") e o perfil Cliente já a abria por padrão. Mas ela ficava fora do menu de todos no código (`MENU_HIDDEN`, 12/11/2026), então as caixas não mudavam o menu.
- **Como ficou**: a vitrine saiu de `MENU_HIDDEN`, e o menu segue as caixas (docs/PARTNER_ACCESS.md):
  - Cliente: "Explorar" no menu por padrão.
  - Parceiros: pela caixa em Acessos externos.
  - Equipe: por função, em Funções e acessos; as funções que já abriam a tela a veem em Cadastros.
- **Não mudou**: quem abre a vitrine (o padrão do Cliente e das funções); os dados (em produção, nenhum perfil gravado mexia na vitrine e o Cliente segue o padrão). Sem mudança no banco.
- Testes: `tests/unit/nav.test.ts` ("Vitrine pelas caixas de acesso") e `tests/e2e/team-partners-area.spec.ts`.

## Meus books → Book: tabela de consulta com um dado por coluna

- **Pedido do dono** (16/11/2026): na tabela de consulta "Itens do book" (book já enviado, login externo), separar os dados agrupados em colunas, na ordem Nº da linha, Nome do item, SKU / Código da fábrica, Valor, Moeda, FOB/EXW, MOQ, Peças por caixa master, Peças por caixa inner, CBM, Comprimento, Largura, Altura (cm), Capacidade (ml), Tamanho, Cor(es), Material, Embalagem; Nº do item na coluna dele; "—" sem dado; divisórias verticais discretas; cabeçalho fixo abaixo da barra do Portal; rolagem lateral dentro da tabela; a coluna de fotos congelada.
- **Como ficou** (docs/BOOKING.md, "Tabela de consulta, depois de enviado"): cada célula vem do campo do registro (os valores já eram gravados separados; só a tela os juntava), validado em produção. Depois das colunas pedidas, os demais campos que o parceiro preencheu. Nº da linha e Foto congelados; cabeçalho preso logo abaixo da barra e alinhado às células, pelo mesmo mecanismo das tabelas do Book da Wellmix (`Table stickyHead`), com a busca, a ordem e as páginas da tabela padrão.
- **Decisões do dono** (16/11/2026): o parceiro vê as fotos e os cartões dos itens dos books da empresa dele, também os que a Wellmix carregou por ele (regra nova de acesso ao arquivo, `partnerSeesBookingPhoto`, só aditiva); item com tamanho em texto e mililitros juntos mostra a capacidade do cadastro do produto (ficha mestre), "—" quando em branco ou sem produto; vale para notebook, iPad e qualquer aparelho.
- **Não mudou**: a tela de edição do book (em preenchimento), o título, o cabeçalho com Fornecedor e Fábrica, "Voltar aos books", a lista de books, as demais permissões e o banco (o registro do book não muda; a capacidade conferida é só leitura).
- Peças: `SentItems` em `src/app/app/booking/_components/partner-booking.tsx`; as fotos, a capacidade conferida (`capacityMlShown`) e a regra de acesso (`partnerSeesBookingPhoto`, chamada por `canAccessDocument` em `src/lib/services/documents.ts`) em `src/lib/services/booking-partner.ts`; os títulos em `src/i18n/modules/booking-lots.ts` (pt/en/zh). Testes: `tests/unit/booking-partner.test.ts` (fotos e acesso, capacidade) e `tests/e2e/partner-access.spec.ts` (cada valor na sua coluna, ordem e alinhamento dos títulos, cabeçalho preso a 56 px e, no iPad, a rolagem lateral com nº e foto parados).

## Book: INNER opcional na tabela de itens

- **Pedido do dono** (16/11/2026): na tabela de edição de itens de "Produto novo → Books", tornar opcional o INNER (peças por caixa inner): sem asterisco, vazio não impede salvar o item, enviar o Book para conferência nem fechar, grava sem valor (sem zero), preenchido mantém as validações, e a consulta mostra "—". No mesmo pedido, a coluna FOTO presa na rolagem para o lado: já entregue no #513 (com a primeira coluna, "#", também presa e a FOTO logo depois dela) e conferida aqui com o teste do dono.
- **INNER**: saiu de `BOOKING_ITEM_REQUIRED` (`src/lib/booking-lots.ts`), a lista que dá o asterisco, o destaque, o "Falta para fechar", a Conferência de cada item, a contagem de campos em branco do parceiro e a trava de fechar. Vazio já gravava nulo (planilha e tela); as regras de número ficam. Os textos de ajuda da importação deixaram de pôr asterisco no qty/inner.
- **Aditivo**: nenhuma tela, rota, campo ou dado removido; sem mudança no banco. As outras telas que leem o INNER já tratavam o vazio ("—" ou sem a parte do inner).
- Testes: `tests/unit/booking-lots.test.ts` (INNER vazio da planilha fica nulo, não falta, apagar grava nulo, "0"/"-3"/"abc" recusados, "24" aceito, o Book fecha) e `tests/e2e/book-items-table.spec.ts` (INNER sem asterisco, sem destaque e fora do que falta, apagar grava vazio, número inválido recusado, fecha com INNER vazio, consulta com "—"; e o teste do dono para as fotos: até a última coluna e depois a página para baixo, fotos à vista, por cima das outras colunas e alinhadas às linhas e ao título, no desktop e na tela do iPad).

## Minhas pendências do fornecedor e da Trading: a linha do tempo vai até a Invoice

- **Pedido do dono** (16/11/2026, com a foto da tela do login da Trading): continuar a faixa "Etapas que chegam até você" depois do Die Cut: Ficha de compra → Aprovar a arte → Assinar o pedido → Confirmar sinal → Inspeção → Amostra → Transportadora → Carregamento → Invoice. Na Invoice o serviço da Trading termina. Usar o que o sistema já tem, sem lógica paralela, e manter o visual.
- **Como ficou** (`src/lib/supplier-steps.ts`, docs/ARQUITETURA.md): a faixa tem 13 etapas, as de antes até Assinar o pedido e as novas no lugar de "Produção e inspeção" e "Embarque". Cada pendência cai na etapa pelo passo do menu dela (o mapa do processo, o mesmo do menu lateral e dos marcos do pedido):
  - Confirmar sinal (P12): "Confirmar recebimento" do pagamento da Wellmix, na Conta corrente; o sinal e as outras parcelas se confirmam ali.
  - Inspeção (R3, R4?): fotos, peso, vídeo, conformidade e o SKU reprovado a corrigir. É a antiga "Produção e inspeção", com o nome do pedido do dono.
  - Amostra (R12 a R14): retirada, envio ao Brasil e à China e a devolução da amostra da China.
  - Transportadora (R17 a R20): na compra EXW, transportadora, previsão e custos de origem; o container vazio na fábrica, com fotos e vídeos.
  - Carregamento (R7, R21, R25, R26): carregamento, check list de carga, packing list, lacre e o container lacrado no porto.
  - Invoice (R22, R22?): a invoice, o refazer quando não bate com o packing list e, no fluxo antigo, a conferência e a invoice assinada.
- **Acertos do mesmo caminho**: o aceite do pedido de amostras (P17) é do contrato e passou de "Aprovar a arte" para "Assinar o pedido", ainda levando ao pedido. A divergência no recebimento, depois da Invoice, fica no filtro "Tipo", em "Lote com divergência", que ganhou o nome nos três idiomas.
- **Textos**: a introdução diz "do Book até a Invoice"; a nota embaixo da faixa diz que na Invoice o serviço termina e que depois dela (BL, embarque, desembaraço, transporte e entrega ao cliente) nada depende dele.
- **Não mudou**: o visual da faixa (quadrados em fluxo, cores e legenda), os filtros, a coluna "Com você desde", as etapas até Assinar o pedido, as pendências da Wellmix e dos outros papéis e o menu lateral. O link antigo `?type=supplier.shipping` (etapa Embarque) mostra as etapas que a substituíram. Sem mudança no banco.
- Testes: `tests/unit/supplier-steps.test.ts`, `tests/unit/supplier-tasks.test.ts`, os passos da origem, das amostras e dos documentos do embarque em `tests/unit/purchase-order.test.ts`, `tests/unit/supplier-terms-service.test.ts`, `tests/unit/production.test.ts` e `tests/e2e/supplier-timeline.spec.ts`.

## Pendências do fornecedor: sem Ficha de compra e Aprovar a arte (dono, 17/12/2026)

- **Pedido do dono**: na tela inicial do Supplier (`/app`) apareciam as etapas "5 Ficha de compra" (`/app/tasks?type=supplier.sheet`) e "6 Aprovar a arte" (`?type=supplier.art`), que não existem mais no fluxo dele; conferir também se a Ficha de compra é um passo do Mapa.
- **O que a conferência achou**: a "Ficha de compra" não é passo do Mapa. Era o item do checklist antigo da Preparação (`purchase_sheet`, planilha COMPRAS) do pedido clássico; o pedido de compra não o tem (`laneRequirements` o deixa de fora), e a caixa, as medidas e as fotos vêm da cotação, do Cadastrar produto e do Relatório de inspeção. A faixa ligava a etapa a P9 (NCM correto?) e P14 (Cadastro do produto novo), que são do Cadastro (cadastro:R, gp:A), sem o fornecedor. A "Aprovar a arte" saiu do Mapa na revisão de 04/12/2026 (P5 e P5?: só o Marketing da Wellmix aprova) e do sistema em 05/12/2026 (`art_approval` em `RETIRED_ART_KEYS`, docs/ARTWORK.md, "Um processo só"). Em produção (17/12/2026), nenhum item do fornecedor em aberto cai nessas duas etapas: a ficha de compra nunca ficou aberta nos 12 pedidos de compra, e as 15 aprovações de arte em aberto são as aposentadas (não obrigatórias) dos pedidos do Sankhya, que estão ocultos.
- **Como ficou** (`src/lib/supplier-steps.ts`): a faixa tem 11 etapas (Book, Solicitação, Amostragem, Die Cut, Assinar o pedido, Confirmar sinal, Inspeção, Amostra, Transportadora, Carregamento, Invoice). Pedidos, Cadastro e Arte não dão mais etapa ao fornecedor: um item antigo que ainda caia ali segue sem etapa, no grupo do marco, como os outros fora do caminho. O link guardado `?type=supplier.sheet` ou `?type=supplier.art` abre a lista inteira (`isRetiredSupplierGroup`).
- **Não mudou**: o menu lateral do fornecedor (Pedidos continua lá, para ele acompanhar os pedidos), as telas, os itens gravados, as outras etapas e os textos (os nomes das duas etapas ficam no dicionário). Sem mudança no banco.
- Testes: `tests/unit/supplier-steps.test.ts`, `tests/unit/supplier-tasks.test.ts` e `tests/e2e/supplier-timeline.spec.ts`.

## Produto novo: TS - Trading Sales e Venda - Encomenda

- **Pedido do dono** (16/11/2026): duas telas iguais à Nova solicitação da imagem, cada uma com o seu tipo de operação (TS ou Venda por encomenda) e as regras que já existiam; no Produto novo, logo abaixo do Overview; acesso pelo controle de telas de sempre (Comprador só TS; administrador, Gestor e Liderança as duas; os demais pela configuração), no menu, na rota e nas operações do servidor; a Nova solicitação de Encomendas sem nenhuma mudança.
- **Como ficou** (docs/REQUEST_SCREENS.md): rotas `/app/new-request/ts` e `/app/new-request/sale`, telas `requestTs` e `requestSale`, o mesmo formulário (`renderNewRequest`) com o tipo fixo pela tela e gravado pelo servidor; Venda com BRASIL (a regra que já existia); sem compra para estoque nem "Adicionar produto"; rascunhos por tela. Gestor = Gerente de produto; Liderança = as duas diretorias.
- **Aditivo:** nenhuma tela, rota, campo ou dado removido. A página de Encomendas virou uma chamada ao formulário compartilhado, com o mesmo comportamento (`mode` nulo). As funções já gravadas recebem as telas novas pelo padrão (`knownScreens`/`LEGACY_SCREENS`), sem alterar o `settings`. As consultas do formulário passaram a aceitar as telas novas além de Encomendas (`canOpenNewRequest`). Sem mudança no banco.
- Testes: `tests/unit/request-screens.test.ts`, `tests/unit/order-terms.test.ts` e `tests/e2e/request-screens.spec.ts`.

## TS e Venda: programações como entregas previstas ao cliente

- **Pedido do dono** (16/11/2026): nas telas TS - Trading Sales e Venda - Encomenda, deixar claro que cada programação é a data em que o cliente deve receber o pedido (não a de produção, embarque ou saída), com o padrão dado ("Datas previstas de recebimento pelo cliente", "Data prevista do 1º recebimento", "Programação 1 — Recebimento previsto: 16/03/2027", "Quantidade de entregas programadas", "Intervalo entre recebimentos previstos" e a data prevista de recebimento no cabeçalho de cada programação na Composição de containers).
- **Como ficou** (docs/REQUEST_SCREENS.md, seção 6): textos em `deliverySchedule.*` (pt, en e zh) aplicados por cima dos de sempre só nas telas TS e Venda; dois rótulos opcionais nos componentes (`receipt` e `roundDate`).
- **Aditivo:** nenhum cálculo, regra de data, distribuição, composição, nome técnico, tela, rota ou dado mudou; a Nova solicitação de Encomendas e as outras telas seguem com os textos de antes.
- Testes: `tests/unit/delivery-schedule-labels.test.ts` e `tests/e2e/request-screens.spec.ts`.

## Encomendas e Reposição: "+ Adicionar", TS e Venda fora do menu, lista só do que ainda é encomenda

- **Pedido do dono** (16/11/2026): (1) TS - Trading Sales e Venda - Encomenda estavam no menu de forma equivocada; saem do menu e passam a abrir pelos botões "+ Adicionar" de Encomendas (`/app/requests`, TS) e de Reposição (`/app/replenishment`, Venda), respectivamente; (2) o bloco "Abrir reposição" da Reposição sai, e o caminho natural é o botão; (3) a lista de Encomendas tinha elementos demais: o que já virou pedido não é mais da etapa de encomenda, e sim do Pedido em diante.
- **Decisões do dono ao pedir** (16/11/2026): a ordem do texto vale (Encomendas abre TS, Reposição abre Venda); a entrada da Reposição na tela Venda aceita compra para estoque e grava a origem reposição, para a solicitação cair na fila de Reposição.
- **Como ficou:** docs/REQUEST_SCREENS.md (seções 2 e 7) e docs/FLOW_MENU.md. Lista de Encomendas: `byStatus` sem as solicitações com pedido (`requestDisplayStatus` = ORDERED), cartões de situação sem "Viraram pedido" (`LISTED_SITUATIONS`).
- **Aditivo:** nenhuma tela, rota, campo ou dado removido; as rotas e o acesso de TS e Venda seguem iguais (endereço direto); o menu só acende Encomendas e Reposição nelas. Quem não abre TS segue com a Nova solicitação de Encomendas pelo mesmo botão. `openReplenishment` segue no código. A exportação CSV de Encomendas não mudou (ainda leva as que viraram pedido). Sem mudança no banco.
- Testes: `tests/unit/request-screens.test.ts`, `tests/unit/request-list.test.ts`, `tests/unit/nav.test.ts` e os E2E `request-screens`, `purchase-demand`, `purchase-strategy` e `purchase-quote`.

## Treinamento do Portal: o capelo na barra vermelha

- **Pedido do dono** (16/11/2026): uma tela "Treinamento do Portal" e um ícone de treinamento (capelo) na barra vermelha, entre o seletor de idiomas e o ícone de mensagens, com o mesmo tamanho, cor e espaçamento dos outros ícones e "Treinamento do Portal" como texto de ajuda e nome acessível; a tela aberta dentro do layout do portal para todo login (equipe, clientes, fornecedores e demais parceiros), também pelo endereço; nesta etapa, só o título, com a área de conteúdo em branco, em PT, EN e ZH. Mais adiante: vídeos, quizzes e provas por login.
- **Como ficou** (docs/TRAINING.md): rota `/app/training` que só exige o login (fora do controle de telas), `TrainingLink` no cabeçalho com a mesma classe do ícone de mensagens e do sino (`HEADER_ICON`) e os textos em `src/i18n/modules/training.ts`.
- **Aditivo:** tela e rota novas; nada removido. O ícone de mensagens e o sino passaram a usar a constante `HEADER_ICON`, com a mesma classe de antes. Sem mudança no banco nem nas permissões gravadas.
- Testes: `tests/unit/training.test.ts` e `tests/e2e/training.spec.ts`.

## Encomendas mais rápida, exportação e fila de Reposição sem o que virou pedido

- **Pedido do dono** (16/11/2026): a exportação de Encomendas ainda trazia o que virou pedido; a tela estava lenta; a fila de Reposição listava as reposições já pedidas.
- **Causa da lentidão:** a tela lia todas as solicitações (~16 mil, quase todas do histórico, já pedidas) e, para saber quais pedidos estavam cancelados, buscava cada pedido (~160 consultas em partes de 100), para depois esconder quase tudo. Os cartões de situação eram contados sobre essa lista inteira.
- **Como ficou** (`src/lib/services/request-list-data.ts`): o banco devolve só as encomendas em andamento (`status` fora de pedido e excluída, índice `requests_by_status`); as encerradas (excluídas e com pedido cancelado) só ao abrir "Ver canceladas e excluídas", e o link conta sem trazer as linhas; o lote (`?group=`) lê só o lote; o selo "lote de N" lê só os lotes da página. Os cartões contam a lista já carregada (poucas linhas), sem consulta a mais. Exportação: a mesma leitura e o filtro de tipo (encomenda ou reposição), que a tela já mandava. Reposição: `listDemands` pede ao banco só as abertas.
- **Aditivo:** nenhuma tela, rota, campo ou dado removido; sem mudança no banco.
- Testes: `tests/unit/request-list-data.test.ts`.

## Nova solicitação (TS e Venda): revisão completa dos textos das programações

- **Pedido do dono** (16/11/2026, com a foto da tela TS): deixar claro em todos os textos que cada programação é a data em que o cliente deve receber o pedido (não produção, embarque nem saída), com o padrão "Datas previstas de recebimento pelo cliente", "Data prevista do 1º recebimento", "Programação 1 — Recebimento previsto: 16/03/2027", "Quantidade de entregas programadas", "Intervalo entre recebimentos previstos" e a data prevista de recebimento no cabeçalho de cada coluna da Composição de containers.
- **Situação**: o mesmo padrão já tinha sido aplicado nas telas TS e Venda (`docs/REQUEST_SCREENS.md`, seção 6). A revisão conferiu todos os textos que as duas telas recebem (bloco do pedido, cartões de cada produto, gerador, Composição de containers, recusas do envio, em pt, en e zh) e achou só a recusa da etapa depois de criar (`after_create`) ainda com "programação" sem o sentido de entrega: ganhou a versão `deliverySchedule.error.after_create` ("anexo, foto da busca ou entregas programadas ao cliente"), que as telas TS e Venda já preferem.
- **Fica como está**: o histórico de compras do cliente na lateral (rodadas da programação de compra dos pedidos antigos, cuja data não é a de recebimento pelo cliente) e a Nova solicitação de Encomendas.
- **Aditivo**: só textos; cálculos, intervalos, regras de datas, distribuição das quantidades, Composição de containers e nomes técnicos não mudam. Sem mudança no banco.
- Testes: `tests/unit/delivery-schedule-labels.test.ts` (toda recusa do envio que fala de programação tem a versão das entregas, nos três idiomas) e `tests/e2e/request-screens.spec.ts` (a recusa depois de criar em TS e Venda com o texto novo; Encomendas com o de sempre).

## Control Tower não abria depois do login (indicador vencido)

- **Relato do dono** (16/11/2026): um login não conseguia entrar pelo aplicativo instalado (PWA).
- **Causa:** a senha estava certa; o que caía era `/app`, a tela depois do login. ~4.900 pedidos tinham o prazo do marco Arte no mesmo minuto (11:40 UTC). O indicador pronto da Control Tower venceu e cada abertura de `/app` tentava refazer os resumos desses pedidos antes de responder: estourava memória ou os 300 s, nada era gravado e a próxima abertura tentava de novo. O "Reconstruir resumos" de Configurações caía no mesmo passo final.
- **Destravado na hora:** a validade do indicador `tower` em `kpi_snapshots` foi estendida por 2 horas (dado derivado).
- **Como ficou** (docs/RESUMOS.md): vencido, a tela mostra o último agregado e reconstrói depois da resposta; a reconstrução refaz as vencidas em lotes (200) e no máximo 1.000 por rodada.
- **Aditivo:** sem mudança no banco nem em telas.
- Testes: `tests/unit/tower-kpis-stale.test.ts`.

## Parceiros: ligação entre Tipos de parceiro e Acessos externos

- **Pedido do dono** (16/11/2026), depois da análise das duas abas (as duas ficam: Tipos cuida do cadastro da categoria e do login permitido; Acessos externos, das telas de cada perfil): fazer os ajustes de ligação entre elas.
- **Como ficou:**
  - **Acessos externos → Tipos:** "Editar tipo" ao lado do nome do perfil abre o painel "Editar" do tipo em Tipos de parceiro. Vale nos perfis de tipo e nos papéis dos tipos antigos (Agência, Despachante…); Cliente e Fornecedor ficam sem o link.
  - **Tipos → Acessos externos:** além do "Configurar telas" da linha, o painel Editar/Renomear de um tipo com perfil de telas traz o mesmo link.
  - **Perfil inexistente no endereço:** aviso com o perfil pedido e o mostrado, e o link para Tipos de parceiro (antes, a aba trocava para o primeiro perfil sem avisar).
  - **Contagens explicadas:** em Tipos, "Parceiros" conta cadastros de empresa (não logins); em Acessos externos, "logins ativos" são as pessoas que entram com o perfil.
- **Aditivo:** nenhuma tela, rota, campo, permissão ou dado mudou; só links e textos. Docs: docs/PARTNER_ACCESS.md e docs/PARTNER_TYPES.md.
- Testes: `tests/unit/partner-access-panels.test.ts` (endereços, aviso e o tipo por trás de cada perfil) e `tests/e2e/partner-access-panels.spec.ts` (ida e volta entre as abas, aviso e explicações).

## Equipe: cadastro de Áreas (Marketing, Comex...) com cadastro em massa

- **Pedido do dono** (16/11/2026): cadastrar em massa os "Cargos" da lista (Marketing, Showroom, Financeiro, Comercial, Contabil Fiscal, Tecnologia da Informação, Compras, Comex, Recursos Humanos, Presidência, Operações e Processos, Processos Projetos), em que "Cargo" é a área; sem duplicar o que já existe ("Processos/Projetos" vale por "Processos Projetos"), preservando Admin, Master, Funções, permissões e vínculos.
- **Situação encontrada**: não havia cadastro de áreas. O "Cargo" da equipe é o nível (Analista a Diretor) e "Admin" e "Master" são logins de administrador. O dono escolheu criar o cadastro de Áreas (docs/ACCESS.md, "Áreas e cargos da equipe").
- **Como ficou**: seção Áreas em Equipe Acessos e Parceiros (`/app/team?tab=areas`) com nova área, renomear, desativar/reativar e cadastro em massa (só as que faltam, com o resumo); campo "Área" em Editar acessos e no Novo usuário; coluna "Área" na lista da equipe; Auditoria de tudo.
- **Aditivo:** tabela nova `team_areas` e coluna nova `users.areaId` (opcional). Cargo, Funções, permissões, logins e telas existentes não mudam; a seção nova entra entre Equipe e Funções e acessos.
- Testes: `tests/unit/team-areas.test.ts`, `tests/e2e/team-areas.spec.ts` e a ordem das seções em `tests/e2e/team-partners-area.spec.ts`.

## Equipe: Cargos ligados às Áreas e o campo de Analista a Diretor como "Nível"

- **Pedido do dono** (16/11/2026): cadastrar a lista "AREA" com 44 nomes (Designer Gráfico Sênior, Vendedor Key Accounts, Analista Financeiro Jr...). Eram cargos, não áreas; o dono escolheu **cargos ligados às áreas** e o nome **Nível** para o campo de Analista a Diretor (docs/ACCESS.md, "Áreas e cargos da equipe").
- **Como ficou**: seção Cargos (`/app/team?tab=positions`) com novo cargo, renomear, área na própria linha, desativar/reativar, filtro por área e cadastro em massa (área na mesma linha por tabulação ou ";"; linha de título ignorada, também nas Áreas); campo "Cargo" em Editar acessos e no Novo usuário, com a área vindo do cargo; coluna "Cargo" na lista; trocar a área do cargo leva quem tem o cargo; contagem de cargos por área na aba Áreas.
- **Aditivo:** tabela nova `team_positions` e coluna nova `users.positionId` (opcional). O campo de Analista a Diretor só mudou de rótulo (Cargo → Nível, aprovado pelo dono); valores, regras do painel de SLA, funções, permissões e logins não mudam.
- Testes: `tests/unit/team-positions.test.ts`, `tests/e2e/team-positions.spec.ts`, ordem das seções em `tests/unit/nav.test.ts` e `tests/e2e/team-partners-area.spec.ts`, e o cadastro em massa das Áreas com a linha de título em `tests/unit/team-areas.test.ts`.

## Equipe: importar os logins da planilha, com o "a conferir"

- **Pedido do dono** (16/11/2026): depois dos cargos, criar os logins de cada pessoa da planilha (Nome, Cargo, Área, Email) ligados ao cargo, à função e à área; o que der para entender, ligar; o que tiver dúvida, deixar no portal para o detalhamento à mão da função. Senha provisória igual para todos, com a troca pedida no primeiro acesso (a pessoa pode pular, como hoje).
- **Como ficou**: Equipe → "Importar da planilha" (`/app/team/import`) com "Conferir" (prévia sem gravar) e "Criar os logins" (lotes de 25, continua de onde parou); funções e nível sugeridos pelo cargo; "a conferir" gravado no login com o motivo, selo e filtro na lista e "Conferido" em Editar acessos (docs/ACCESS.md, "Importar equipe").
- **Aditivo:** coluna nova `users.reviewNote` (opcional); nenhum login existente perde nada (quem já tem login só recebe cargo e área se não tinha; funções e telas ficam).
- Testes: `tests/unit/team-import.test.ts` e `tests/e2e/team-import.spec.ts`.

## Equipe Externa: lista com filtro em cada coluna, busca e logins (etapa 1 da reorganização)

- **Pedido do dono** (16 e 17/11/2026; docs/EQUIPE_ACESSOS.md): reorganizar Equipe Acessos e Parceiros em Equipe Interna e Equipe Externa; o dono autorizou começar pela Equipe Externa. Colunas Nome | Tipo | Situação | Login de Acesso | País | E-mail, filtro em cada coluna (texto em Nome e E-mail, opções dos dados no resto), busca em toda a tabela com os logins só para o administrador, filtros antes da paginação, Limpar filtros, painel dos logins de cada parceiro com o estado de cada um, e gerar login só do administrador.
- **Como ficou**: `/app/parties` com a busca, os filtros, a ordem e a página sempre no servidor; painel `?panel=logins&party=…` que fecha voltando à lista como estava; `createUserAction` só para o administrador; os avisos de fornecedor sem acesso e o da Nova solicitação pedem ao administrador.
- **Aditivo:** mesma rota e mesma permissão para abrir; os parâmetros de antes (`type`, `q`, `sort`, `page`) continuam. Muda, por decisão do dono, quem gera login: só o administrador (o Comprador, o Catálogo e as diretorias deixam de gerar; os logins existentes ficam). Sem mudança no banco.
- Testes: `tests/unit/partners-list.test.ts`, `tests/unit/partner-login-admin.test.ts`, `tests/e2e/external-team.spec.ts` e `tests/e2e/table-tools.spec.ts` (na Auditoria).

## Estados de cadastro e login: desativar, reativar e a regra "cadastro e login ativos" (etapa 2)

- **Pedido do dono** (17/11/2026; docs/EQUIPE_ACESSOS.md, R7): desativar e reativar; o acesso só com o cadastro e o login ativos; o administrador vê qual está inativo e a pessoa recebe a mensagem ao tentar entrar.
- **Como ficou**: desativar e reativar login de parceiro e cliente no painel Login de Acesso (só o administrador, com a Auditoria); a entrada confere a senha antes de dizer o motivo; a sessão aberta cai na próxima página com o motivo na tela de entrada; a regra "cadastro e login ativos" começa desligada e só vale depois que o administrador a liga, vendo antes a lista de quem deixa de entrar.
- **Aditivo:** nada muda na implantação (a regra começa desligada; os logins continuam como estão). A entrada de um login desativado passa a mostrar o motivo depois da senha certa (antes, "Credenciais inválidas"). Sem mudança no banco (a regra fica em `settings`).
- Testes: `tests/unit/access-state.test.ts` e `tests/e2e/access-states.spec.ts`.

## Tipos e acessos: uma aba com os tipos e os perfis de login (etapa 3)

- **Pedido do dono** (17/11/2026; docs/EQUIPE_ACESSOS.md, R6): reunir cadastro e edição de tipos, regras de login e os modos "Por tipo ou perfil" e "Por tela" em "Tipos e acessos", com Tipo de parceiro e Perfil de login como coisas diferentes.
- **Como ficou**: as abas Tipos de parceiro e Acessos externos viraram uma aba Tipos e acessos com duas partes; a lista de tipos mostra o perfil de login de cada tipo; o botão Tipos e acessos na Equipe Externa.
- **Aditivo:** mesmos endereços, telas, painéis e permissões; a ligação tipo → perfil não mudou. Sem mudança no banco.
- Testes: `tests/e2e/external-team.spec.ts` e os das abas atualizados.

## Clientes com telas próprias em Cadastros (etapa 4)

- **Pedido do dono** (17/11/2026; docs/EQUIPE_ACESSOS.md, R4): clientes com as próprias telas, sem passar por Parceiros.
- **Como ficou**: Novo cliente em `/app/customers/new` e o cadastro em `/app/customers/<id>/edit` (o mesmo cadastro de antes, agora em Clientes); desativar e reativar login na ficha; Acessos dos clientes para o administrador.
- **Aditivo:** os endereços de antes levam para os novos, com os parâmetros; as permissões e os dados são os mesmos. Sem mudança no banco.
- Testes: `tests/e2e/customer-screens.spec.ts` e os ajustes nos testes que criavam cliente.

## Equipe Interna: lista, atalhos, painéis e Gestão de telas (etapa 5a)

- **Pedido do dono** (17/11/2026; docs/EQUIPE_ACESSOS.md, seção 7): duas telas na área (Equipe Interna e Equipe Externa), a lista Nome | Cargo | Área | Função | Responde a | Telas com o atalho de cada informação, a Gestão de telas nos dois modos e o "#" resolvido.
- **Aditivo:** as seções, as telas, os endereços (`/app/team?tab=…`, `/app/team/<id>`) e as permissões são os de sempre; o painel da pessoa é o Editar acessos de antes, agora pelo endereço. Os "#" antigos são convertidos ao chegar. Sem mudança no banco.
- Testes: `tests/unit/team-list.test.ts`, `tests/unit/screen-origin.test.ts` e `tests/e2e/internal-team.spec.ts`.

## Equipe Interna: prévia de impacto e sugestão do cargo (etapa 5b)

- **Pedido do dono** (17/11/2026; docs/EQUIPE_ACESSOS.md, seção 8, R1 e D13): antes de salvar uma função, quem ganha e perde telas e ações; o cargo sugere funções e nível.
- **Aditivo:** salvar uma função passa por uma confirmação quando alguém é afetado; as regras, as telas e os dados são os de sempre. A Auditoria ganha o impacto no "depois" de `team.function_permissions`. Sem mudança no banco.
- Testes: `tests/unit/access-impact.test.ts`, `tests/unit/function-impact-action.test.ts`, `tests/e2e/team-access.spec.ts` e `tests/e2e/internal-team.spec.ts`.

## Painel de SLA: cargo, função e área; saúde da árvore; mudanças de acesso da equipe (etapa 5c)

- **Pedido do dono** (17/11/2026; docs/EQUIPE_ACESSOS.md, seção 9, R9, R1, D2 e D5).
- **Aditivo:** a tabela da equipe ganhou colunas; o relatório da árvore (administrador) e as mudanças de acesso (gestor e administrador) só leem. A árvore, os números e as permissões são os de sempre. Sem mudança no banco.
- Testes: `tests/unit/sla-panel.test.ts`, `tests/unit/team-list.test.ts` e `tests/e2e/internal-team.spec.ts`.

## Login da equipe separado de "estar na equipe" e Reativar (etapa 5d)

- **Pedido do dono** (17/11/2026; docs/EQUIPE_ACESSOS.md, seção 10, D8 e R7).
- **Aditivo:** coluna nova `users.loginSuspended` (vazia = login ativo, o de sempre); suspender o login não tira a pessoa da equipe; quem saiu pode voltar. Nada é apagado.
- Testes: `tests/unit/access-state.test.ts` e `tests/e2e/internal-team.spec.ts`.

## Rascunho do Novo parceiro no banco (etapa 5e)

- **Pedido do dono** (17/11/2026; docs/EQUIPE_ACESSOS.md, seção 11, D11).
- **Aditivo:** tabela nova `form_drafts`; o formulário guarda sozinho e recupera com "Descartar"; o cookie de 5 minutos continua lido. Nada é apagado nem muda de lugar.
- Testes: `tests/unit/form-drafts.test.ts` e `tests/e2e/party-draft.spec.ts`.

## Busca nas listas grandes e o produto novo na ficha (17/11/2026)

- **Pedido do dono** (17/11/2026, opções 1 a 4): o produto "Teste AGORA" não aparecia no "Buscar na tabela" de Produtos, que só olhava os 50 produtos da página. (1) Produtos com uma busca só, a da tela, no catálogo inteiro; (2) o "+ Novo produto" abre a ficha do produto criado com o aviso; (3) ordem "Mais recentes primeiro"; (4) a mesma regra nas outras listas divididas em páginas (docs/ARQUITETURA.md, "Lista paginada no servidor sem a busca da página").
- **Conferido em cada lista que divide em páginas no servidor:** Solicitações, Equipe Externa, Equipe Interna, Clientes, Fornecedores, Histórico comercial, Financeiro, Contas a pagar, Tabela de preços, Scorecard de fornecedores, Pedidos e a Vitrine não têm a busca que só olha a página (a busca é no servidor, na lista inteira, ou a lista curta vem inteira na tabela). No Fluxo de caixa a tabela é por semana, com todas as semanas na tela. Corrigidas: Produtos, Auditoria (com mais de uma página) e "Todos no passo" (busca própria em todo o passo, docs/FLOW_MENU.md). Notificações (as 100 últimas do login) e Importações (os 50 últimos lotes) mostram só as recentes, de propósito, e ficaram como estavam.
- **Aditivo:** nenhuma tela, rota, campo ou dado sai; a ordem de sempre (nome) e a busca de cima continuam; o que sai é a caixa e as páginas da tabela que só olhavam a página, nessas três listas. Sem mudança no banco.
- Testes: `tests/unit/product-list.test.ts`, `tests/unit/flow-step-page.test.ts`, `tests/e2e/products-search.spec.ts` e `tests/e2e/happy-path.spec.ts` (busca da aba "Todos no passo").

## Novo produto pela ficha em branco, com aprovação

- **Pedido do dono** (17/11/2026; docs/NEW_PRODUCT.md): o quadro curto "Novo produto" da lista saiu; "+ Novo produto" abre a ficha completa em branco (`/app/products/new`), e o produto criado vai para as Pendências do administrador ou do superior (o "Responde a"), que aprova ou recusa. Criado pelo administrador, nasce ativo, sem aprovação (D2).
- **Aditivo:** rota nova e colunas novas e opcionais em `products` (`approvalStatus`, `approvalRequestedByUserId`, `approvalRequestedAt`, `approvalDecidedByUserId`, `approvalDecidedAt`, `approvalNote`), com o índice parcial `products_by_approval`. Produto de antes fica com a aprovação vazia e segue igual; a ficha do produto usa os mesmos campos (agora num componente só). A ação curta antiga continua, criando pela mesma regra. Nada é apagado.
- Testes: `tests/unit/product-approval.test.ts` e `tests/e2e/new-product.spec.ts`.

## Equipe: "Aguardando e-mail" para quem veio da planilha sem e-mail

- **Pedido do dono** (17/11/2026), depois de criar os 54 logins da planilha: deixar as 4 pessoas sem e-mail aguardando, com a possibilidade de pôr o e-mail à mão pelo portal.
- **Como ficou**: a importação guarda quem vem com nome e sem e-mail em "Aguardando e-mail" (cargo, área, funções, nível e o "a conferir" sugeridos); na Equipe Interna, o atalho "N aguardando e-mail" abre o painel com "E-mail ou nome de usuário", "Senha provisória" e "Criar login", e "Tirar da lista" (docs/ACCESS.md, "Importar equipe").
- **Aditivo:** tabela nova `team_pending`; nada muda nos logins existentes nem nas telas de antes (o painel novo entra na lista de painéis da Equipe Interna).
- Testes: `tests/unit/team-import.test.ts` e `tests/e2e/team-pending.spec.ts`.

## Grupo de produto (família) no cadastro do parceiro (18/11/2026)

- **Pedido do dono** (18/11/2026; docs/PARTNER_FAMILIES.md, decisões 1 a 3): a seção "Linhas atendidas" do Fornecedor dá lugar a "Grupo de produto (família)". A seção também aparece na Trading, no Supplier e na Factory. As famílias marcadas convidam o parceiro para a cotação de compra das linhas delas, e a vencedora de qualquer um dos quatro tipos vira o fornecedor da solicitação.
- **Aditivo:**
  - tabelas novas `product_families` (o 1º nível da árvore de grupos do Sankhya, pelo código) e `party_families`;
  - colunas novas `product_lines.familyCode` e `supplier_lines.familyConvertedAt`;
  - os vínculos antigos viram famílias uma vez só e ficam no banco, junto com a ação e o serviço antigos;
  - o fornecedor principal e os fornecedores dos produtos continuam na cotação;
  - nada é apagado.
- **Muda:** o que a tela mostra: a seção antiga sai da ficha do Fornecedor, a pedido do dono.
- Testes: `tests/unit/party-families.test.ts`, `tests/e2e/party-families.spec.ts` e `tests/e2e/purchase-quote.spec.ts`.

## Condição de pagamento, início da produção e fatura da Trading, do Supplier e da Factory (dono, 18/11/2026)

- **Pedido do dono**: a Trading, o Supplier e a Factory vencem a cotação de compra e viram o fornecedor do pedido, mas os três quadros do fornecedor na ficha só aceitavam o Fornecedor. Sem a condição de pagamento, o pedido ficava parado esperando o sinal ou a conta corrente.
- **Como ficou**: a ficha (`/app/parties/<id>`) mostra os três quadros para os quatro tipos, e o servidor aceita os quatro (`servesFamilies`). Os outros tipos continuam recusados. Detalhes em docs/PARTNER_FAMILIES.md, "Condição de pagamento, início da produção e fatura".
- **Aditivo:** nenhuma coluna nova; nada sai nem muda para o Fornecedor.
- Testes: `tests/unit/supplier-settings-types.test.ts` e `tests/e2e/partner-order-settings.spec.ts`.

## Estratégia de Compra por produto (dono, 18/11/2026)

- **Pedido do dono**: depois de Encomendas, a Estratégia de Compra com um produto por linha, a escolha e os destinatários de cada produto (última compra ou outros parceiros: Fornecedor, Trading, Supplier e Factory da família), o resumo, o envio aos parceiros pelo portal e o resultado por destinatário com reenvio sem duplicar. Decisões D1 a D7 em docs/PURCHASE_DEMAND.md, "Estratégia de Compra por produto".
- **Como ficou**: "Enviar para cotação" em Encomendas (e na página do lote); a Estratégia na mesma rota `/app/purchase-strategy`, redesenhada por produto, logo depois de Encomendas no menu e com tela própria `purchaseStrategy`; resultado em `/app/purchase-strategy/sends/[id]`; os parceiros vêm do "Grupo de produto (família)" do cadastro (docs/PARTNER_FAMILIES.md); Trading, Supplier e Factory cotam, respondem e podem vencer.
- **Muda regra existente (autorizado pelo dono)**: a encomenda passa a entrar na fila só depois do envio (D1); cotar deixa de passar pela aprovação da Diretoria antes (D2); os rótulos das escolhas mudaram ("Cotar com outros fornecedores", "Pedido direto com o fornecedor da última compra (sem cotação)"). Nada foi apagado: o pedido direto, a aprovação dele, as estratégias e cotações antigas, a rota e a tela de cotações continuam.
- **Aditivo:** colunas `requests.strategySentAt`/`strategySentByUserId` e `purchase_decisions.recipientIds`/`sendId`; tabela `purchase_strategy_sends`; índice único `purchase_quote_responses (quoteId, supplierId)` (vazia em produção); a escolha nova `quote_last`.
- Testes: `tests/unit/strategy-send.test.ts`, `tests/e2e/purchase-strategy.spec.ts` e `tests/e2e/purchase-quote.spec.ts`.

## Carteira e atendimento ao cliente (Trade e Comercial, PR 1)

- **Pedido do dono** (17 e 18/11/2026; docs/TRADE_COMERCIAL.md): levar o painel do Projeto Campineira para o portal, começando pelo controle de dias de cliente sem atendimento. Decisões: o atendimento só vale confirmado por quem atendeu e por quem foi atendido; prazo único (30 dias) que o administrador muda; pendência só dos clientes acompanhados; grupos montados à mão; "Gerir carteira e trade" só do administrador por padrão.
- **Aditivo:** tabelas novas `customer_groups` e `customer_attendances`; colunas novas e opcionais `parties.customerGroupId` (com índice) e `users.sellerCode`; `parties.ownerUserId` (que já existia, sem uso) passa a ser o responsável escolhido; configuração nova `attendanceSlaDays`; telas novas (`/app/portfolio`, a ficha do cliente na carteira, os grupos e a página pública `/atendimento/<código>`); tela nova `portfolio` (padrão da função Vendas) e ação nova `trade.manage`; dois tipos novos de pendência. Nada é apagado; nenhuma tela, rota ou campo muda de lugar. Antes de o esquema ser publicado, as leituras novas voltam vazias (sem quebrar as telas de hoje).
- Testes: `tests/unit/portfolio.test.ts` e `tests/e2e/portfolio.spec.ts`.

## De quem é a vez: responsabilidade e Pendências em todos os fluxos

- **Pedido do dono** (18/11/2026): se existe uma ação, mostrar a ação e de quem é a vez e pôr a ação nas Pendências de quem pode executá-la; "Em aberto" para tudo que ainda depende de ação, inclusive aguardando o cliente; a situação e o filtro por quem está com a vez; a mesma regra em todas as telas (docs/TURNS.md).
- **Como ficou**:
  - Fonte única: `src/lib/turn.ts` e `requestNextStep` (request-list.ts), alimentada por `request-turns.ts` (estratégia, cotação, negociação, amostragem e o login que confirma) e, no pedido, pelo responsável do marco (`resp`).
  - Encomendas: a Situação é quem está com a vez, o Próximo passo é a ação com quem, "Em aberto" inclui a venda aguardando o cliente, e há o filtro "Com quem está" (também no CSV).
  - O detalhe e o lote mostram a vez e o Próximo passo; a coluna e o filtro "Com quem está" estão em Pedidos, com o selo no detalhe do pedido; cotações e negociação usam os mesmos textos.
  - Pendências novas: "Confirmar pedido" (o login do cliente que confirma), "Login do cliente a definir" (administrador) e "Decidir a resposta do fornecedor" (quem decide a solicitação).
  - Painel de SLA: venda aguardando o cliente com o prazo vencido.
- **Textos**: "Solicitação nova: aguardando a Wellmix" virou "Analisar a solicitação" (a situação já diz de quem é a vez). A negociação passou de "Esperando o fornecedor/a Wellmix" para "Aguardando fornecedor/Wellmix". O "com quem" do Próximo passo ficou "com o fornecedor" (antes "com: Fornecedor").
- **Não mudou**: as situações gravadas (ficam na dica), as regras de cada fluxo, as permissões e as pendências de antes. Sem mudança no banco: tudo é calculado na leitura, e os registros em andamento já mostram a vez.
- Testes: `tests/unit/turns.test.ts`, `tests/unit/turns-flow.test.ts`, `tests/unit/supplier-request-negotiation.test.ts` ("de quem é a vez"), `tests/unit/orders-filter.test.ts`, `tests/unit/request-next-step.test.ts` e `tests/e2e/turns.spec.ts`.

## Plano de ação Trade (Trade e Comercial, PR 2)

- **Pedido do dono** (19/11/2026; docs/TRADE_COMERCIAL.md, "Entregue no PR 2"): trazer o "Plano de ação Trade" do painel do Projeto Campineira para o portal, junto com a base de vendas e o painel.
- **Aditivo:** tabela nova `trade_activities`; telas novas (`/app/portfolio/plan`, `/app/portfolio/plan/<id>` e a exportação CSV); item novo no menu Vendas; tipo novo de pendência (`trade_activity`); quadro "Ações de trade" nas fichas do cliente e do grupo. Nada é apagado; nenhuma tela, rota ou campo muda de lugar.
- Testes: `tests/unit/trade-plan.test.ts` e `tests/e2e/trade-plan.spec.ts`.

## Base de vendas do Sankhya e painel do cliente e do grupo (Trade e Comercial, PRs 3 e 4)

- **Pedido do dono** (19/11/2026; docs/TRADE_COMERCIAL.md, "Entregue nos PRs 3 e 4"): as telas do painel do Projeto Campineira dentro do portal, com os dados do Sankhya (opção A), junto com o Plano de ação.
- **Aditivo:** tabelas novas `customer_sales_monthly` e `customer_sales_loads`; rota nova `/app/portfolio/panel` (e a exportação CSV); job noturno `/api/jobs/customer-sales` no `vercel.json`; item novo no menu Vendas; coluna "Última compra" na carteira; atalhos nas fichas do cliente e do grupo. Nada é apagado; nenhuma tela, rota ou campo muda de lugar. O painel lê só a base gravada (o Sankhya é lido pela carga).
- Testes: `tests/unit/customer-sales.test.ts`, `tests/unit/sales-panel.test.ts` e `tests/e2e/sales-panel.spec.ts`.

## Rascunho: "Concluir e enviar" é o botão, também para o administrador (dono, 21/11/2026)

- **Pedido do dono** (21/11/2026, com o print de Encomendas): os rascunhos 4 e 8 não davam para concluir; o "Concluir e enviar" da Próxima ação precisa ser um botão que leve ao lugar certo para concluir e enviar (docs/ORDER_LEVEL_LISTS.md, seção 9, "Concluir e enviar pelo botão").
- **Causa**: os rascunhos eram de outro login de administrador ("Well"), e só quem salvou continuava; na lista, "Concluir e enviar" era só texto.
- **Como ficou**:
  - Na lista de Encomendas, "Concluir e enviar" é o botão que abre o formulário da tela de onde o rascunho veio, com tudo o que foi salvo. Nos detalhes, o Próximo passo e o "Continuar edição" levam ao mesmo lugar.
  - Quem continua: quem salvou e o administrador (`canContinueDraft`), pela mesma regra na lista, nos detalhes, no formulário, no salvamento e no envio.
  - O rascunho continua de quem salvou.
  - O envio sai com o número do rascunho, com quem envia como solicitante.
- **Aditivo**: um campo novo na lista (`ListedDraft.canContinue`) e dois textos (o aviso no formulário e o aviso nos detalhes, reescrito). Nada é apagado: nenhuma tela, rota, campo ou dado muda. Sem mudança no banco.
- **Não mudou**: quem não é administrador continua só com os seus rascunhos; a Reposição continua só de quem salvou.
- Testes: `tests/unit/request-screens.test.ts`, `tests/unit/request-draft-details.test.ts` e `tests/e2e/request-draft-details.spec.ts`.

## A ação da vez leva ao lugar de agir: amostragem e negociação (dono, 24/11/2026)

- **Pedido do dono** (24/11/2026, print da cotação nº 59842): em "Validar a amostragem" tinha que ser possível clicar e ir ao lugar certo para validar a amostragem.
- **Como ficou**: nos passos da solicitação ao fornecedor, o texto da ação é um link para o mesmo lugar da pendência (`supplierRequestStepHref`):
  - responder ou decidir abrem a solicitação;
  - enviar ou validar a amostragem abrem o produto no quadro da amostragem.
- **Onde**: na lista de cotações (Wellmix; o fornecedor, quando a vez é dele), na coluna Vez da tabela dos produtos e na Próxima ação de Encomendas (com `NextStep.supplierRequestId`; só para quem abre a Cotação). Detalhes em docs/TURNS.md, seção 3.
- **Correção**: na lista de cotações do fornecedor, a vez mostrava a chave crua do texto ("…turn.[object Object]") desde o PR #675; voltou a mostrar a parte.
- **Aditivo**: campos opcionais `NextStep.supplierRequestId` e `PurchaseProgress.supplierRequests[].id`; nenhuma tela, rota, campo ou dado muda; sem mudança no banco.
- Testes: `tests/unit/supplier-request-sampling.test.ts` (o link igual ao da pendência), `tests/unit/turns.test.ts` (o passo com a solicitação certa), `tests/unit/purchase-quote.test.ts` (Encomendas com a solicitação da vencedora) e `tests/e2e/booking-supplier-request.spec.ts` (a Wellmix clica em "Validar a amostragem" e cai no quadro da amostragem).

## Superplan removido: preços pela API de preço do Sankhya (dono, 24/11/2026)

- **Pedido do dono** (24/11/2026): tirar o Superplan inteiro e usar em todo lugar a API de preço do Sankhya que a Nova solicitação já usa (cotação V2 `FN_AD_ENC_COTACAO_V2_WELL` e a inversa para o preço máximo de compra; `src/lib/integrations/price-forecast.ts`).
- **Removido (exceção autorizada à evolução aditiva)**: a tela `/app/superplan` (calculadora e parâmetros), o "Abrir o Superplan" em Configurações, a tela `superplan` no controle de acesso, a conta do portal (`src/lib/superplan*.ts`, `superplan-analysis.ts`) e a reanálise dos books pela tabela fiscal.
- **Book**: ao fechar o book, no "Refazer a previsão" e quando o NCM de um item muda, cada item vai à API com a própria ficha e o NCM (nunca o CODPROD). O resultado fica em `booking_items.analysis` com `source: "price_forecast"` (`src/lib/booking-forecast.ts`, `src/lib/services/booking-price-forecast.ts`), só para a Wellmix com "Ver preço de compra". Os retratos antigos, sem `source`, não aparecem mais (a tela pede para refazer a previsão).
- **Negociação**: a estimativa da contraproposta chama `/api/price-forecast/booking-item` (ida: custo e venda prevista; volta: preço máximo de compra para um preço de venda desejado).
- **Sem o Sankhya configurado**: nada é previsto (modo manual).
- **Fica**: o valor `superplan` de `requests.origin`, só para ler as solicitações antigas ("Viabilidade (antiga)"). (Saiu no mesmo dia, abaixo: não havia nenhuma.)
- Detalhes em docs/BOOKING.md, "Previsão de preço do item".

## Previsão do Sankhya: sem o FOB/EXW, sem o botão de refazer e sem os dados antigos do Superplan (dono, 24/11/2026)

- **Respostas do dono** (24/11/2026), às perguntas depois do Superplan sair: "1 - não vai para o Sankhya" (o FOB/EXW e o valor do EXW); "2 - mantém do jeito que está" (a previsão na negociação); "3 - apaga os dados antigos do Superplan, o que precisamos vem do Sankhya"; "4 - não precisa ter esse botão de calcular no Sankhya, só trazer em todos esses já fechados o cálculo do Sankhya".
- **FOB/EXW**: deixou de ir na consulta ao Sankhya (`INCOTERM`), no book, na ficha negociada e na contraproposta (`bookingItemForecastQuery`, `productInput`).
- **Sem botão**: o "Refazer a previsão" do book saiu (ação e serviço). No lugar, o job `/api/jobs/booking-forecasts` (diário às 23:17 UTC; de hora em hora desde 25/11/2026, abaixo) pede a previsão dos itens dos books fechados que ainda não a têm, ou que ficaram sem ela porque o Sankhya não estava disponível ou não respondeu; a primeira rodada pôs a previsão do Sankhya no book que já estava fechado. A previsão também passou a gravar item por item (o que volta fica gravado mesmo se a função parar no meio).
- **Removido (pedido do dono)**: em produção, os 20 retratos antigos da conta do portal em `booking_items.analysis`, a data deles em `booking_lots.analyzedAt` e a chave `superplan` da tabela `settings`; no código, a origem `superplan` de `requests.origin` (nenhuma solicitação a usava) e o texto "Previsão antiga".
- **Não mudou**: a previsão na negociação (só sem o FOB/EXW), a previsão ao fechar o book e ao trocar o NCM, as permissões.
- Testes: `tests/unit/booking-forecast.test.ts` e `tests/unit/booking-forecast-job.test.ts` (novo).

## Lista de Books: linha fina com "ver mais" (dono, 24/11/2026)

- **Pedido do dono** (24/11/2026, print da lista de Books com o Supplier em sete linhas): colapsar o que deixa a linha alta, com botão de abrir e fechar, e letras menores, para a linha ficar fina.
- **Como ficou**:
  - letra de 12 px e espaçamento menor;
  - texto longo numa linha com "ver mais" e "ver menos", pelo mesmo `ClampText` das outras tabelas finas, em Loja / Supplier, Fornecedor, Origem, Tipo de item, Planilha e Responsável;
  - "Com quem está", "Há quanto tempo", Trabalhados e as datas sem quebra de linha (docs/BOOKING.md, "Lista de Books: linha fina").
- **Aditivo**: só a apresentação da tabela (`BookingLotsTable`); os dados, a busca, a ordem e as ações são os mesmos; sem mudança no banco.

## Venda ao cliente: preços WD e Wellmix pela API, caixas, cubagem e containers (dono, 24/11/2026)

- **Pedido do dono:** o preço do card "Venda ao cliente" vem da API de preço (cotação V2 do Sankhya), WD e Wellmix lado a lado, fixos; no card, caixas, cubagem e containers. Decisões: o nível do Wellmix é o do pedido (sem nível, o padrão do Sankhya), e a venda gravada é a do formato escolhido no seletor WD | Wellmix. Detalhes em docs/ORDER_SALE.md, "Preços pela API".
- **Muda o que a tela mostra (pedido do dono):** com o Sankhya ligado, o preço não se digita mais e a moeda da venda é o Real. Sem o Sankhya, o card de sempre continua.
- **Aditivo:** colunas opcionais `order_items.saleQuote` (a cotação do dia) e `orders.saleFormat` (o formato gravado); a rota `GET /api/orders/[id]/sale-prices`; a ação `recordOrderSaleFormatAction`. Nada é apagado: a venda digitada, a ação dela, os preços e os totais gravados continuam.
- Testes: `tests/unit/order-sale-quote.test.ts` e o caminho principal do E2E.

## Rota da entrega na cotação V2: a escolha do pedido, senão VIA_DEPOSITO (dono, 25/11/2026)

- **Achado**: a primeira rodada do job da previsão do Book (24/11/2026, 23:17 UTC) mandou os 20 itens do book nº 1 ao Sankhya, e todos voltaram com "informe rota PORTO_CLIENTE ou VIA_DEPOSITO": a cotação V2 passou a exigir a rota, e o Book (e a compra para estoque) iam sem ela.
- **Pedido do dono**: "na hora que foi criado o pedido tem que puxar a escolha do que foi preenchido, porém o default vem como VIA_DEPOSITO, e a compra para estoque também".
- **Como ficou**: a rota segue a escolha de quem chama o transportador; sem a escolha (compra para estoque, pedido sem quem chama, item do Book e negociação), `VIA_DEPOSITO` (`DEFAULT_DELIVERY_ROUTE`, `src/lib/order-terms.ts`; `forecastQuery` e `bookingItemForecastQuery`).
- **Job de hora em hora** (antes, uma vez por dia): o item sem a previsão vai na rodada seguinte; o que deu erro no Sankhya, de novo só uma vez por dia (`FORECAST_RETRY_MS`). Os 20 retratos com o erro da rota foram limpos no banco para irem na primeira rodada depois da publicação.
- **Não mudou**: a escolha de quem chama na Nova solicitação, o FOB/EXW fora do Sankhya, as permissões.
- Testes: `tests/unit/booking-forecast.test.ts` (rota do pedido e padrão, erro uma vez por dia) e `tests/unit/booking-forecast-job.test.ts`.

## Pedido: sem a lista dos produtos abaixo do título (dono, 27/11/2026)

- **Pedido do dono**: "em qualquer que seja a tela do portal, vamos remover a lista de produtos que fica no subtítulo do título da página", com o exemplo do pedido #67975 (`/app/orders/snk-t67975`), que listava abaixo de "Pedido #67975" os 42 produtos com a quantidade ("LUVA DE LIMPEZA SILICONE · 4800 UN ; ESCOVA …").
- **Onde estava**: só na página do pedido (`src/app/app/orders/[id]/page.tsx`). Os subtítulos das outras telas foram conferidos e nenhum lista os produtos; as telas de um produto só (ficha de compra do item, NCM da solicitação, tela de um produto da cotação) dizem qual é o produto e ficam como estão.
- **Como ficou**: o subtítulo do pedido só com os selos (marco, vez, atraso, solicitação de origem, origem e pedido de origem). Os produtos, a quantidade e a conversa de cada um seguem na tabela de itens do pedido (o ícone de chat por item já estava lá).
- **Não mudou**: dados, rotas, permissões, a tabela de itens e a conversa por item.
- Teste: `tests/e2e/happy-path.spec.ts` confere que o subtítulo do pedido não tem o nome do produto.

## Pedido: venda e pagamento na lateral, linha do tempo recolhida e o restante num clique (dono, 27/11/2026)

- **Pedido do dono**, na tela do pedido (ex.: `/app/orders/snk-t67975?item=…#order-items`):
  1. "Venda ao cliente" e "Pagamento do cliente" recolhidos, um acima do outro, na lateral direita, sem fixar, abrindo para ver o que já se via.
  2. "Linha do tempo do pedido": o detalhamento do bloco recolhido; só o clique num bloco abre as etapas dele.
  3. A tela só até "Marcos do pedido"; o que vem abaixo some, para levar cada um a fazer as pendências na tela da sua área, mas com a opção de ver com um clique.
- **Como ficou**:
  1. Lateral direita (`data-order-aside`) a partir de 1280 px (20rem; 24rem a partir de 1536 px). Em tela estreita, os dois quadros recolhidos vêm no alto. Cada quadro é um `AsideFold` (`src/app/app/orders/[id]/_components/aside-fold.tsx`) com a âncora e o `data-order-section` de antes (`order-sale`, `customer-payment`), e abre sozinho na volta de uma ação dele. A tabela da venda e os formulários do pagamento seguem a largura do quadro (`@container`), não a da tela. A lateral só aparece para quem vê um dos dois (as regras de antes; `customerPaymentVisible`).
  2. Blocos da linha do tempo como botões (`src/components/order-progress-blocks.tsx`): um clique mostra o relatório, o "Voltar ao Overview" e os marcos do bloco (`data-order-progress-detail`); outro recolhe. O bloco em foco (`?from=` ou o atual) segue em cor.
  3. "Ver o restante do pedido" (`OrderRest`, `src/app/app/orders/[id]/_components/order-rest.tsx`): documentos, cartões das partes, produção, recebimento, containers, financeiro, multas, retrato, cancelamento e embarque. Aberto, o cookie `orderRest` guarda o pedido (`src/lib/order-rest.ts`): o restante segue aberto na volta das ações dele, e outro pedido abre recolhido. A âncora de outra tela ou de um marco (`#production`, `#receiving`, `#samples`, `#import-flow`…) abre o restante e rola até ela (`RevealHashTarget`).
- **Não mudou**: dados, rotas, permissões, quem vê cada quadro e as ações.

## Pedido: venda e pagamento abertos na lateral, venda com até 3 produtos à vista (dono, 28/11/2026)

- **Pedido do dono**: "o bloco lateral \"Venda ao cliente\" vamos deixar ele começar aberto, mas mostrando no máximo 3 produtos e o subtotal geral, com scroll para rolar e ver os demais. E o \"Pagamento do cliente\" também inicia aberto por padrão."
- **Como ficou**: os dois quadros da lateral (`AsideFold`) começam abertos e recolhem com um clique. Na venda, a lista mostra até 3 produtos (`SALE_VISIBLE_ROWS`, `src/app/app/orders/[id]/_components/order-sale.tsx`); a altura vai até o topo do 4º, medida na tela e refeita quando a largura muda (`useVisibleRows`, `src/components/visible-rows.ts`), com o aviso "Mais N produtos: role a lista." (`orderSale.more`). O total (a soma), a soma parcial e o botão de salvar ficam fora da rolagem. Vale no formulário do preço digitado e no dos preços do Sankhya (WD e Wellmix). Com até 3 produtos, nada muda.
- Também (27/11/2026, na verificação): a foto da amostra escolhida antes de a página ficar pronta se perdia. Corrigido no `FileAutoInput` (envia a escolha que ficou no campo quando a página fica pronta) e no Histórico da solicitação (o modal da resposta do fornecedor saiu de dentro de um `<p>`, que fazia a hidratação falhar e o React redesenhar a tela).

## Pedido: blocos brancos, itens e marcos recolhíveis, restante fecha a cada visita (dono, 28/11/2026)

- **Pedido do dono**: "Ver o restante do pedido" fecha a cada visita; sem a borda cinza da `div` de dentro da "Venda ao cliente"; blocos brancos em "Resumo do pedido" e "Itens do pedido", este recolhível; em "Marcos do pedido", cada etapa (Pedido, Produção, Entrega) recolhível, aberta por padrão só a que está em andamento.
- **Como ficou**:
  - Restante: sai o cookie `orderRest` (e `src/lib/order-rest.ts`); o quadro sempre carrega recolhido, também na volta de uma ação sem âncora. A âncora de outra tela ou de um marco continua abrindo sozinha (`RevealHashTarget`).
  - `OrderSection` com `boxed` (bloco branco: Resumo e, no mesmo dia, também "Marcos do pedido", na visão da Wellmix e na dos parceiros) e `collapsible` (bloco branco que recolhe pelo título e começa aberto: Itens, `data-order-section-toggle`).
  - `OrderMilestoneTimeline`: cada bloco num `<details>`; aberto o bloco com um marco em andamento e o que tem um marco já aberto (tarefa liberada do login ou `?stage=`), para a tarefa não ficar escondida; o título recolhido mostra "x de y concluídos" (`milestone.block.progress`). Vale para a Wellmix e para os parceiros.
