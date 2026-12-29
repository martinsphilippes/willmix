> Levantamento de 21/12/2026 (Banco, dados e Configurações), feito só lendo o Supabase de produção (SELECT e o advisor de segurança). Resumo, decisões e o que já saiu: docs/LIMPEZA_GO_LIVE.md. O ponto U1 (amostras emergenciais de teste e o agente de carga) foi corrigido no código no mesmo dia.

# Auditoria do banco, dos dados e das Configurações (21/12/2026)

Fatia "esquema, dados e configurações" da limpeza do go-live. Responde aos itens
"a confirmar no banco" de `docs/LIMPEZA_GO_LIVE.md` (seção 5) e
`docs/limpeza-go-live/*.md`.

- Banco: Supabase `rokbtrvkzllowyqzcauq`, só `SELECT` (e o `get_advisors` de
  segurança, só leitura). Nada foi gravado, alterado ou apagado. Nenhum
  arquivo do repositório foi mexido.
- Código: `src/lib/db/schema.ts` (119 tabelas em `TABLES`), `src/lib/settings.ts`
  (`DEFAULT_SETTINGS`, 112 chaves), `vercel.json`, `src/app/api/jobs/*`.
- Contagens exatas (`count(*)`), às ~17 h UTC de 21/12/2026.

---

## 0. Urgente antes do uso de hoje (3 pontos)

| #   | O que                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Evidência         | Recomendação                                                                                                                                      |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| U1  | **As 5 amostras emergenciais de teste vão virar Solicitações de Booking aéreas enviadas ao agente de carga real.** Os pedidos 10000034 a 10000038 (`portalOnly`, `sampleUrgent`) estão com o marco `booking` ativo e o agente NEXT SHIPPING (login ativo, criado hoje). `ensureAirBookings()` roda quando um login da Wellmix abre `/app/production/booking-requests` (page.tsx:66), não filtra `portalOnly`, cria a solicitação `status: "sent"` e chama `notifyAgent`. Hoje `freight_bookings` tem 0 linhas (ninguém abriu a tela ainda). | SQL 3.6           | Antes de alguém abrir a tela: tirar os testes (decisão P4 do dono) **ou** filtrar `portalOnly` em `ensureAirBookings`/`candidatesOf` (só código). |
| U2  | **Tabelas de cópia no `public` sem RLS e legíveis pela chave anon** (Data API): `backup_carriers_20261207` (12 transportadoras com e-mail, telefone e dados bancários), `backup_partners_20261203` (25 linhas JSON de parceiros) e `backup_sankhya_settings_20261203` (progresso antigo da carga; sem credencial). O advisor do Supabase marca `rls_disabled_in_public` (nível ERROR). As outras 8 `public.backup_*` têm RLS ligado, sem política (fechadas).                                                                               | SQL 3.9 e advisor | Ligar o RLS nessas três (ou movê-las para um esquema `backup`), com o sim do dono. É DDL, mas não apaga nada.                                     |
| U3  | **Pedido de homologação aparece como trabalho real.** A área `order` (e `production`, `finance`) já está liberada no `settings.rollout`. Os 16 pedidos `portalOnly` (10000023 a 10000038, 18 produtos `[TESTE]` cada) têm 877 itens pendentes, dos quais não retidos e obrigatórios: 127 da Wellmix, 87 do fornecedor (NINGBO HOME-IN, que tem login real ativo), 12 da companhia marítima e 12 do cliente (a própria Wellmix, sem login).                                                                                                  | SQL 3.3 a 3.5     | Já é a P4 do dono. Recomendo apagar com cópia (`backup_homolog_<data>`), depois do sim.                                                           |

---

## 1. Tabelas do esquema × código

Contagem dos literais `"<tabela>"` em `src/` (sem `schema.ts`), separando quem
cria (`create`/`upsertMany`) de quem lê (`list`/`get`/`count`/`listColumns`).
Os arquivos de reset e de exclusão (`data-reset`, `portal-test-reset`,
`catalog-reset`, `product-delete`, `supabase-copy`, `seed`) não contam como uso.
Script: `scratchpad/work/creates.mjs` e `tables-usage.mjs`.

### 1.1 Sem uso de verdade (ninguém cria linha nova)

| Tabela               | Linhas em produção                                                    | Código                                                                                             | Doc                                                                                 | Recomendação                                                                                                                                                                                                      |
| -------------------- | --------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `payment_plans`      | **3** (as formas antigas de 16/11: "10% no pedido; 90% no embarque"…) | nenhuma leitura nem escrita; só 2 comentários                                                      | CUSTOMER_PAYMENT seção 9: trocadas por `payment_conditions`                         | Nenhum pedido (`orders.customerPaymentPlan` = 0) nem encomenda (`orderTerms.paymentPlan.planId` aponta para `payment_conditions`) usa as 3. **Apagar com cópia** (sim do dono, P12); tirar do `schema.ts` depois. |
| `supplier_lines`     | 0                                                                     | nenhuma leitura nem escrita                                                                        | PARTNER_FAMILIES: saiu em 03/12                                                     | **Só tirar do código** (tipos e `schema.ts`). Tabela vazia: dá para apagar junto, com o sim do dono.                                                                                                              |
| `stages`             | 0                                                                     | só leitura com `options.legacy` (`order-milestones.ts:434`), listas de reset e `LOAD_ORDER_TABLES` | MILESTONES fase 5g                                                                  | **Só tirar do código** (o ramo `legacy` e `requirements.stageId`, que está nulo em 100% das 26.426 linhas).                                                                                                       |
| `purchase_schedules` | 0                                                                     | 5 leituras e 2 updates, **nenhum create**                                                          | "programação de compra antiga"                                                      | Vazia e sem quem a crie. **Só tirar do código** (leituras em `actions.ts:562`, `new-request-screen.tsx:265`, `order-cancel.ts`, `product-cycle.ts`, `sourcing.ts`).                                               |
| `manufacturer_cards` | 0                                                                     | 5 leituras, **nenhum create**                                                                      | RFQ_STANDBY: "o cartão do fabricante fica no produto (os já enviados continuam lá)" | Nenhum foi enviado. **Só tirar do código** (`party-record.tsx:283`, `production.ts:95`, `documents.ts:480`, `manufacturer-cards.ts`).                                                                             |

`sankhya_projection` também não tem create no código: é gravada pela função
`public.sankhya_projection_refresh()` (SQL). Está em uso (ver 3.8).

### 1.2 Tabelas vazias de funções que existem (só informativo)

0 linhas, mas com quem cria e quem lê: `after_sales`, `agency_locks` (nova, 18/12),
`ai_suggestions`, `art_issues`, `booking_gp_offers` (nova), `booking_invites`,
`booking_locks`, `cart_items`, `cert_appointments`, `cert_memorials`,
`certifications`, `commission_entries/events/payments`, `customer_attendances`,
`divergence_lots`, `freight_bookings` (nova, hoje), `freight_quotes`,
`freight_tariffs`, `import_batches`, `inspection_results`, `marketing_kits`,
`measurements`, `order_shipping` (nova), `partner_types`, `party_addresses` (nova),
**`party_families`**, `payments`, `penalties`, `product_lookups`,
`product_variants`, `purchase_decisions`, `purchase_quote_responses`,
`purchase_quotes`, `purchase_snapshots`, `purchase_strategy_sends`, `real_media`,
`receivings`, `review_items`, `sales_offers`, `sales_orders`, `sales_returns`,
`sheet_readings`, `shipping_docs`, `showroom_receipts`, `sku_inspections`,
`sourcing_items`, `stock_count_items`, `stock_counts`, `stock_reservations`,
`supplier_product_sheets`, `supplier_visits`, `trade_activities`,
`video_watches`.

Dois pontos de atenção:

- **`party_families` vazia (0 linhas)**: nenhum parceiro tem a família
  ("Grupo de produto") no cadastro. O Book do GP convida os Suppliers da família
  do book por essa tabela (`gp-book.ts:130`, `familySuppliers`), e a cotação de
  compra e a Estratégia também (`purchase-quote.ts`, `purchase-strategy.ts`).
  Com ela vazia, o book do GP enviado não convida ninguém e a cotação pela
  família não acha parceiros. **Preencher (decisão/ação do dono), não é limpeza.**
- `sourcing_items`, `supplier_visits`, `measurements`: o Sourcing inteiro está
  vazio em produção (P14 do dono: em espera ou saiu?).

### 1.3 Tabelas citadas como aposentadas, conferidas

| Assunto                                               | Situação no banco                                                                                                                        |
| ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Superplan                                             | Sem tabela; a chave `superplan` já não está em `settings`. `booking_lots.businessType` está vazio em 140/140.                            |
| RFQ / `quotes` / `approvals` / `packaging_briefs`     | As tabelas não existem mais no banco.                                                                                                    |
| `purchase_sheets`                                     | **Viva** (19 linhas, 41 leituras): é a ficha de compra do produto e do pedido. Manter.                                                   |
| Cópias das views de venda (`saleHeaders/Items/Links`) | Apagadas: `sankhya_stage_rows` só tem `purchase*`. Restam os marcadores de progresso delas em `public.backup_sankhya_settings_20261203`. |
| `payment_plans`, `supplier_lines`, `stages`           | Ver 1.1.                                                                                                                                 |

---

## 2. Colunas sem uso nas tabelas principais

Método: cada coluna de `TABLES` procurada como palavra inteira em `src/` (fora do
`schema.ts`). Script `scratchpad/work/cols.mjs`. Só listo o que aparece em 0 ou 1
arquivo, conferido à mão e com a contagem de valores preenchidos no banco.

### 2.1 Nenhum código lê nem grava (0 referências)

| Coluna                                                         | Preenchidas   | Nota                                                                                                               | Recomendação                                                                                  |
| -------------------------------------------------------------- | ------------- | ------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------- |
| `products.masterGrossWeightKg`                                 | 0 / 16.928    | INSPECTION_SHEET diz que a validação copia `master*WeightKg`, mas `INSPECTION_PRODUCT_FIELDS` não tem esses campos | **A confirmar**: falta ligar no relatório de inspeção (é o que o doc diz) ou tirar do código. |
| `products.masterNetWeightKg`                                   | 0             | idem                                                                                                               | idem                                                                                          |
| `orders.sankhyaImportProcesses`                                | 0 / 3.359     | nunca gravada                                                                                                      | Só tirar do código.                                                                           |
| `booking_lots.sourceKind`                                      | 0 / 140       | o próprio esquema diz "fica, sem uso" (24/11)                                                                      | Só tirar do código.                                                                           |
| `purchase_sheets.dumpingReleasedAt`, `dumpingReleasedByUserId` | (não contado) | ação `dumping.release` aposentada (`RETIRED_ACTIONS`)                                                              | Só tirar do código.                                                                           |

### 2.2 Só a reposição/reset usa (1 arquivo)

| Coluna                                   | Preenchidas | Arquivo                                               | Recomendação              |
| ---------------------------------------- | ----------- | ----------------------------------------------------- | ------------------------- |
| `users.importerId`, `parties.importerId` | 0 / 0       | só `catalog-reset.ts`                                 | Só tirar do código.       |
| `requirements.stageId`                   | 0 / 26.426  | ramo `legacy` + 10 lugares que gravam `stageId: null` | Tirar junto com `stages`. |

### 2.3 Só gravadas pela carga dos pedidos do Sankhya (pausada desde 15/12), nunca lidas

`orders.sankhyaChangedAt`, `sankhyaQuality` (2.016 preenchidas),
`sankhyaInspectedAt`, `sankhyaReceipt`, `sankhyaReceivedAt`, `shipmentState`
(3.327), `order_items.shippedQty` (45.715), `receivedQty`, `pendingQty`: todas só
em `sankhya-orders-plan.ts`. São de pedidos `snk-` ocultos. **Manter** até o dono
decidir o futuro desses pedidos (P13).

### 2.4 Só gravadas pela carga dos cadastros, nunca lidas

`parties.sankhyaCustomer` (a linha inteira da view de clientes: **26 MB dos 56 MB**
de dados da tabela, 26.900 linhas), `matrixCode` (26.684), `sankhyaCustomerAt`,
`sankhyaSupplierAt`: só em `sankhya-import.ts`. São a "linha da view" que
ECONOMIC_GROUPS guarda para conferência. **Manter (a confirmar)**; só vale lembrar
que toda leitura de `parties` sem `listColumns` traz esse peso.

### 2.5 Uma referência, mas com uso (não mexer)

`orders.cancelRequestedByUserId`, `splitDoneAt`, `paymentPlanStatus`,
`chargeNotices`; `order_items.sourceItemId`; `requests.ncmConfirmedAt`,
`sentForm`; `supplier_requests.registrationChat`; `booking_lots.gpIndication`,
`gpSupplierId`, `gpFactoryId`; `booking_items.ncmMatchProductIds`, `ncmByUserId`,
`manufacturerOkByUserId`; `products.approval*`; `parties.rcaPortal`,
`customerContactsUpdated*`; `purchase_quotes.chosenNote`, `emptyNotifiedAt`;
`production_tracks.startAckByUserId`. O arquivo lê e grava. Nada a fazer.

Sem colunas raras: `import_steps`, `order_milestones`, `requirements`,
`documents`, `product_suppliers`, `selection_groups`, `containers`,
`container_items`, `inspection_sheets`, `notifications`, `product_photos`.

---

## 3. Dados de produção

### 3.1 Contagem por tabela (`public`, exata)

Maiores: `sankhya_stage_rows` **748.230** (2,0 GB), `product_suppliers` 140.930
(114 MB), `container_items` 39.239, `documents` 55.695, `order_items` 46.291,
`product_photos` 35.603, `text_translations` 34.305, `audit_log` 33.127,
`parties` 32.719 (96 MB), `stock_movements` 29.503, `requirements` 26.426,
`customer_sales_monthly` 18.698, `products` 16.928, `notifications` 8.937,
`sankhya_projection` 7.801, `order_milestones` 3.992, `booking_items` 3.797,
`orders` 3.359, `order_summaries` 3.359, `import_steps` 2.216, `containers`
1.542, `product_lines` 1.080, `requests` 576, `materials` 312, `process_events`
291, `payment_conditions` 218, `settings` 133, `booking_lots` 140, `step_touches`
114, `economic_group_shares` 100, `users` 98, `acknowledgements` 69,
`team_positions` 53, `project_docs` 46, `supplier_requests` 43, `stock_locations`
34, `selection_groups` 28, `purchase_sheets` 19, `product_families` 19,
`conversation_topics` 15, `team_areas` 14, `production_tracks` 6,
`customer_groups` 2, `booking_batches` 2, `inspection_sheets` 2, `tax_classifications`
2, `factory_authorizations` 2, `counters` 5, `training_progress` 5,
`message_reads` 5, `conversations` 4, `messages` 4, `team_pending` 4,
`payment_plans` 3, `request_drafts` 3, `kpi_snapshots` 4, `commission_agreements` 1,
`delivery_round_shares` 1, `form_drafts` 1, `product_chat_messages` 1,
`customer_sales_loads` 2. As demais (1.2): 0.

Banco inteiro: **2,95 GB**, dos quais `sankhya_stage_rows` 2,0 GB (68 %) e o log do
pg_cron 144 MB.

### 3.2 Objetos do banco fora do `schema.ts`

Todas as 119 tabelas do `schema.ts` existem no banco. Fora dele:

**No esquema `public` (11 tabelas, expostas à Data API):**

| Tabela                                 | Linhas              | Tamanho | RLS                    | Doc                           |
| -------------------------------------- | ------------------- | ------- | ---------------------- | ----------------------------- |
| `backup_carriers_20261207`             | 12                  | 48 kB   | **desligado, anon lê** | EQUIPE_ACESSOS                |
| `backup_partners_20261203`             | 25                  | 56 kB   | **desligado, anon lê** | EQUIPE_ACESSOS, PARTNER_TYPES |
| `backup_sankhya_settings_20261203`     | 4                   | 128 kB  | **desligado, anon lê** | nenhum                        |
| `backup_dedupe_20261111_parties`       | 565                 | 400 kB  | ligado                 | SANKHYA                       |
| `backup_dedupe_20261111_product_lines` | 98                  | 56 kB   | ligado                 | SANKHYA                       |
| `backup_dedupe_20261111_products`      | 4.341               | 3,6 MB  | ligado                 | SANKHYA                       |
| `backup_dedupe_20261111_rows`          | 606                 | 408 kB  | ligado                 | SANKHYA                       |
| `backup_parties_20261204`              | 5.783               | 12 MB   | ligado                 | EQUIPE_ACESSOS                |
| `backup_settings_20261204`             | 1 (`teamFunctions`) | 16 kB   | ligado                 | EQUIPE_ACESSOS                |
| `backup_team_pending_20261204`         | 4                   | 16 kB   | ligado                 | EQUIPE_ACESSOS                |
| `backup_team_users_20261204`           | 61                  | 40 kB   | ligado                 | EQUIPE_ACESSOS                |

**Esquemas de cópia (fora da Data API, sem grant para anon):**

- `backup_golive_20261202` (30 tabelas; a maior é `notifications`, 34.332 linhas,
  11 MB; `audit_log` 495, `documents` 327, `booking_items` 206, `users` 83,
  `requirements` 86…). Doc: GO_LIVE.
- `backup_testcopy_20261217` (15 tabelas pequenas: `requirements` 214, `audit_log`
  27, `order_milestones` 18…). Doc: PRODUCT_REGISTRATION.
- `backup` (5 tabelas: `incoterm_book137_20261216` 41; `project_docs_20261201`
  212, `…b` 224, `…c` 21, `project_docs_20261204_h05` 1). O último não está em
  nenhum doc.

**Linhas de cópia dentro de `settings`** (lidas por ninguém):
`teamFunctions_backup_20261114` (987 B) e `cleanup.internalGroups.20261115`
(65 KB, lista de ids de uma limpeza de 15/11).

**Funções no `public`**: `next_number`, `sankhya_projection_refresh/_job/_start`
(security definer, sem execução para anon) e o gatilho `booking_items_weight_guard`.
Todas usadas. O `pg_net` está instalado no `public` (advisor WARN).

Recomendação: as cópias com mais de 2 semanas e já documentadas
(`backup_dedupe_20261111_*`, `backup_*_20261203/04/07`, `backup.project_docs_*`,
`teamFunctions_backup_20261114`, `cleanup.internalGroups.20261115`) podem ser
**exportadas para fora do banco e apagadas, com o sim do dono**. As de dezembro
ligadas ao go-live (`backup_golive_20261202`, `backup_testcopy_20261217`) podem
ficar até o fim da homologação. O urgente é o RLS (U2).

### 3.3 Dados de teste que o usuário real pode ver

| O quê                                                                 | Quantos                                                                                                                                                                         | Como achar                                 | Risco                                                                                                        |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------ |
| Pedidos `portalOnly` (homologação, conhecidos)                        | **16**: 10000023 (Master control), 10000024–28 (entregas; 25–28 em espera), 10000029–33 (amostras, na Inspeção), 10000034–38 (emergenciais, no Booking)                         | `orders."portalOnly" is true`              | U1 e U3.                                                                                                     |
| Itens desses pedidos                                                  | 288 itens, 106 marcos, 2.709 requisitos (877 pendentes), 16 resumos, 6 `production_tracks`, 1 `inspection_sheets`, 1 `import_steps`, 20 `step_touches`, 6 documentos            | SQL 3.4                                    | Aparecem nas Pendências, nos passos e nos contadores.                                                        |
| Produtos `[TESTE]` (`portalOnly`, ativos, sem código Sankhya)         | **18** (+36 `product_photos`)                                                                                                                                                   | `products."portalOnly" is true`            | Nenhuma lista filtra `portalOnly`: podem aparecer na busca de produtos e na vitrine (a confirmar pela tela). |
| Consulta de teste                                                     | **nº 4**, 18 itens `portalOnly`, aprovados                                                                                                                                      | `supplier_requests."portalOnly" is true`   | Aparece na lista de Consultas.                                                                               |
| Encomendas ligadas aos pedidos de teste                               | 16 `requests` ORDERED                                                                                                                                                           | `requests."orderId"` → pedido `portalOnly` | Aparecem em Encomendas encerradas.                                                                           |
| Login de teste no fornecedor real                                     | **1**: "Hi Test" (`hi_test@login.wellmix.invalid`), no NINGBO HOME-IN, criado 10/12, **entrou hoje**, 102 linhas na auditoria                                                   | `users.email ~* 'test'`                    | Tudo o que ele faz conta como o Supplier (1º acesso da empresa, respostas). Decidir se fica.                 |
| Logins de demonstração (`admin@wellmix.com`, `supplier.a@china.com`…) | **0**                                                                                                                                                                           | —                                          | Não existem em produção.                                                                                     |
| Parceiros genéricos sem código Sankhya                                | ativos: "Despachante" (broker), "Gp" (gp), "Estoque Wellmix" (cliente interno, de propósito), 2 fábricas reais do book; inativos: "agencia", "Olga" e 6 transportadoras antigas | `parties."sankhyaCode" is null`            | "Despachante" e "Gp" ativos podem aparecer nas escolhas de despachante/GP. A confirmar.                      |
| Produtos com "TESTE" vindos do Sankhya                                | 8 ("TESTE", "TESTE CAMILA…", "TESTE RÁPIDO COVID"…), **todos inativos**                                                                                                         | —                                          | Nenhum. São do Sankhya.                                                                                      |
| Tipo antigo `supplier_partner`                                        | **0** parceiros; `partnerTypeId` preenchido em 0; `partner_types` vazia                                                                                                         | —                                          | O tratamento diferente no código não atinge ninguém. Só código.                                              |
| Encomendas antigas na RFQ ou no sinal                                 | **0** (status de `requests`: 542 REQUESTED da reposição do Sankhya, 32 ORDERED, 2 AWAITING_CUSTOMER)                                                                            | —                                          | Nada a migrar.                                                                                               |
| Encomenda nº 19                                                       | 2 produtos, FC DISTRIBUIDORA, aguardando o cliente desde 07/12, aberta pelo administrador                                                                                       | `requests.status = 'AWAITING_CUSTOMER'`    | Se for teste, o cliente recebe os lembretes de confirmação. A confirmar com o dono.                          |
| Acordo de comissão nº 1                                               | "3%", rascunho de 12/11                                                                                                                                                         | `commission_agreements`                    | Provável teste. A confirmar.                                                                                 |

Os pedidos reais do portal são 16: 10000007 (Master control, NINGBO HOME-IN, 18
itens), 10000008–12 (entregas, em espera), 10000013–17 (amostras, em espera) e
10000018–22 (emergenciais, no Contrato).

Contadores: `order_number` = 10000038 (o próximo pedido real será 10000039;
apagar os testes deixa o buraco 10000023–38, sem efeito), `supplier_request_number`
= 4, `request_number` = 22, `booking_lot_number` = 139.

### 3.4 Pedidos da carga do Sankhya (`snk-`)

- **3.327 pedidos** `snk-` (nº 30 a 1.397.896), nenhum `held`; 45.715 itens,
  21.134 requisitos (11.309 pendentes; **21.130 com `held = true`**), 3.825 marcos,
  2.190 `import_steps` (todos `validated`), 3.327 resumos, 1.542 containers e
  39.239 itens de container. Última carga: 15/12 (`sankhya.ordersLoad`).
- Ocultos pela regra `sankhyaLoadOrdersHidden` (`src/lib/sankhya-origin.ts`) em
  `orders`, `order_summaries`, `containers`, `order_items`, `order_milestones`,
  `requirements`, `stages`, `container_items`. **`import_steps` não está na lista**:
  as listas sem `orderId` (`flow-closed.ts:93`, `sample-flow.ts:607`,
  `flow.ts:371`, `import-flow.ts:1750`) podem trazer as linhas `snk-` (todas
  validadas, então sem pendência). Baixo risco; a confirmar.
- **Tela "Histórico em espera"**: a chave `sankhya_history_hold` não existe em
  `settings`, então a liberação nunca começou e `historyHoldActive()` é verdadeiro.
  Nenhum pedido `snk-` está em espera; 21.130 requisitos deles estão.
- Reposição do Sankhya: **542** `requests` `snk-` (REQUESTED, de 22/11 a 05/12),
  fora da regra de ocultar, de propósito (P7 do dono).

### 3.5 Usuários

98 no portal = 98 no Supabase Auth, todos casados pelo e-mail, sem duplicado.
Ativos: 3 administradores (1 inativo, o "Master Wellmix"), 64 da equipe (16
inativos), 8 clientes, 5 fornecedores (Supplier/Trading/GP), 1 agência, 1 agente
de carga. Os inativos ainda têm a conta no Auth (o portal barra a entrada).

### 3.6 Outros

- `notifications`: 2.991 no sino, **2.973 e-mails e 2.973 WhatsApp "mock"**
  (2/3 da tabela, D11).
- `cron.job_run_details`: **163.809 linhas, 144 MB**, desde 11/11, sem limpeza (os
  dois jobs de 30 s gravam cada execução). Nenhuma falha nas últimas 24 h.
- `sankhya_stage_rows`: 748.230 linhas, **2,0 GB**, paradas desde 15/12
  (`purchaseItems` 379.657, `purchaseLinks` 313.451, `purchaseHeaders` 28.971,
  `purchaseTracks` 26.151). `sankhya_projection` 7.801 (56 MB), também de 15/12.
  É a cópia bruta das views de compra, que a rodada diária recopia do Sankhya
  quando a carga voltar. Recomendação: **esvaziar quando o dono decidir a P13**
  (sem cópia: os dados estão no Sankhya).
- Duplicados: nenhum produto com o mesmo código Sankhya, nenhum parceiro com o
  mesmo tipo e código, nenhum login com e-mail repetido, nenhum par produto ×
  fornecedor repetido. 971 códigos Sankhya existem como cliente e como
  fornecedor ao mesmo tempo (é o desenho: clientes pela view de clientes,
  fornecedores pela TGFPAR).
- Rascunhos: 1 `form_drafts` (`selection`, do administrador, 19/12: trava outra
  seleção dele), 3 `request_drafts` (nº 16, 21 e 22, do administrador), 24
  `selection_groups` "replaced" e 4 "requested".

---

## 4. Configurações (`settings`, 133 chaves)

### 4.1 Gravadas e lidas por ninguém

| Chave                             | Valor             | Recomendação                                                                             |
| --------------------------------- | ----------------- | ---------------------------------------------------------------------------------------- |
| `sankhyaMode`                     | "MOCK" (25/11)    | Está em `DEFAULT_SETTINGS` mas nenhum código lê (D10). Tirar do código e apagar a linha. |
| `reviewOnZeroPrice`               | true (25/11)      | Idem (D10).                                                                              |
| `teamFunctions_backup_20261114`   | cópia das funções | Apagar a linha, com o sim do dono.                                                       |
| `cleanup.internalGroups.20261115` | 65 KB de ids      | Apagar a linha, com o sim do dono.                                                       |

### 4.2 Lidas só pela tela ou sem efeito (já no D10 do dono)

`complianceGateEnabled` (true) e `radarGateEnabled` (true): lidas, mas sem
efeito desde que o pedido nasce pela Consulta (legacy.md). `inspectionExtendedChecks`
(true): só a tela e um tipo em `workflow/templates.ts`. `milestoneMigrationDone` e
`milestoneParityDone`: marcadores da migração de 15/11, lidos só pela tela da
migração.

### 4.3 No código, sem linha no banco (valem os padrões)

`emailMode`, `whatsappMode` (só exibidos na tela, "MOCK"), `wellmixCanCreateRequest`
(**ninguém lê**: tirar do código), `autoReplenishmentByStock`,
`bookVideoRequiredSince`, `freightPerCbmAuto`, `freightTariffDestination`,
`fxLastError`, `fxPtaxFailedAt`, `invoiceDaysBySupplier`, `paymentMode`,
`productionStartDaysBySupplier`, `sourcingEnabled`, `stageDueDays`.

### 4.4 Estado que vale saber

- `rollout`: ativo, áreas `books`, `inquiry`, `productRegistration`, `ncm`,
  `backlogOverview`, **`order`, `production`, `finance`, `registry`** (já não é só a
  fase 1 de GO_LIVE.md).
- `trainingReleased` = true, `trainingGate` = false.
- `autoSupplierLogin` = false, `autoQuoteOrders` = true, `autoTranslateScreens` = true.
- `sankhya.ordersDaily`: rodada de hoje concluída às 06:33 UTC, só cadastros.
- `sankhya.load.productImages`: 151 fotos com falha na última passada.
- `carrierDefaultName` = "Edual" e `carrierItapoaName` = "West Log": os parceiros
  "EDUAL TRANSPORTES" e "WEST LOG" sem código estão inativos (há outros com
  código). A confirmar se o nome acha a transportadora ativa.

---

## 5. Agendamentos

| Agendador                                     | Job                                                                                                                                                                                                                              | Rota                      | Situação      |
| --------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- | ------------- |
| pg_cron `wellmix-sankhya-load` (30 s, ativo)  | chama só com `sankhya.load.server.active` ou a rodada em `registry/copy/projection/load`                                                                                                                                         | `/api/jobs/sankhya-load`  | existe        |
| pg_cron `wellmix-booking-batch` (30 s, ativo) | chama só com `booking_batches.status = 'running'`                                                                                                                                                                                | `/api/jobs/booking-batch` | existe        |
| Vercel                                        | `reminders` 11:00, `fiscal` dia 2, `summaries` 03:05 e `?missing=1` de hora em hora, `customer-sales` 04:40, `sankhya-daily` 06:00, `booking-forecasts` :17, `registration-fields` :41, `gp-books` :23, `agency-locks` :07 e :37 | 9 rotas                   | todas existem |

Rotas em `src/app/api/jobs`: as 11 estão agendadas (9 na Vercel, 2 no pg_cron).
Nenhum job chama rota que não existe; nenhuma rota de job fica sem agendamento.
Os dois jobs do pg_cron usam o token `sankhya.load.cronToken` das Configurações.

Sobra: o log do pg_cron (144 MB, 3.6). Recomendo um job de limpeza do
`cron.job_run_details` (ex.: guardar 7 dias), com o sim do dono.

---

## 6. Armazenamento

| Bucket                      | Objetos | Tamanho | Código                                                     |
| --------------------------- | ------- | ------- | ---------------------------------------------------------- |
| `arquivos` (privado, 50 MB) | 102.736 | 25 GB   | `SupabaseStore` (`BUCKET_ID`)                              |
| `training` (privado, 50 MB) | 1.363   | 465 MB  | `scripts/training-upload.mjs` e a rota `/app/training/...` |

- Os dois buckets estão em uso; não há bucket sobrando.
- **Nenhum documento sem arquivo** (0 de 55.695).
- **364 arquivos sem documento** no `arquivos` (382 MB), nenhum dos últimos 2
  dias: envios diretos que não viraram documento ou documentos apagados sem o
  arquivo. A confirmar se algum é lido por outra chave (lote de books por .zip,
  `booking_batches.zipFileKey`), antes de apagar.

---

## 7. Segurança (advisor do Supabase)

- **ERROR** `rls_disabled_in_public`: as 3 tabelas de cópia de U2.
- INFO `rls_enabled_no_policy` em 127 tabelas: é o desenho (só a service_role lê e
  grava; docs/SUPABASE.md).
- WARN `extension_in_public` (`pg_net`) e WARN "Leaked password protection"
  desligado no Auth (ligar é uma chave no painel do Supabase).

---

## 8. Resumo das recomendações

| Ação                                               | Itens                                                                                                                                                                                                                                                                                             | Precisa do dono                       |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| Fazer hoje                                         | U1 (filtro `portalOnly` em `ensureAirBookings` ou apagar os testes), U2 (RLS nas 3 cópias)                                                                                                                                                                                                        | U2 e apagar sim; o filtro é só código |
| Apagar com cópia                                   | pedidos, produtos e consulta de homologação (P4); `payment_plans` (3); as linhas `teamFunctions_backup_20261114`, `cleanup.internalGroups.20261115`, `sankhyaMode`, `reviewOnZeroPrice`; cópias antigas do `public`/`backup` (exportar antes); login "Hi Test" (desativar)                        | sim                                   |
| Esvaziar sem cópia (recarregável do Sankhya)       | `sankhya_stage_rows` e `sankhya_projection` (2,06 GB), depois da P13; log do pg_cron                                                                                                                                                                                                              | sim                                   |
| Só tirar do código (a coluna/tabela fica no banco) | `supplier_lines`, `stages` + `requirements.stageId`, `purchase_schedules`, `manufacturer_cards`, `orders.sankhyaImportProcesses`, `booking_lots.sourceKind`, `purchase_sheets.dumpingReleased*`, `users/parties.importerId`, chaves `sankhyaMode`, `reviewOnZeroPrice`, `wellmixCanCreateRequest` | não (pela regra D0 proposta)          |
| A confirmar                                        | `products.master*WeightKg` (ligar no relatório de inspeção ou tirar); `import_steps` fora da regra dos `snk-`; produtos `[TESTE]` na vitrine; "Despachante"/"Gp" genéricos ativos; encomenda nº 19 e acordo de comissão nº 1; 364 arquivos sem documento; transportadoras padrão pelo nome        | sim                                   |
| Manter                                             | `purchase_sheets`; colunas da carga do Sankhya (2.3, 2.4) até a P13; `backup_golive_20261202` e `backup_testcopy_20261217` até o fim da homologação                                                                                                                                               | —                                     |
| Preencher (não é limpeza)                          | `party_families` vazia: sem ela o Book do GP e a cotação pela família não convidam ninguém                                                                                                                                                                                                        | sim                                   |

---

## Anexo: SQL executado (todo só leitura)

```sql
-- 1. Objetos e tamanhos (todas as schemas não-sistema)
select n.nspname as schema, c.relname as table, c.reltuples::bigint as est_rows, s.n_live_tup,
       pg_total_relation_size(c.oid) as bytes, c.relkind
from pg_class c join pg_namespace n on n.oid=c.relnamespace
left join pg_stat_user_tables s on s.relid=c.oid
where c.relkind in ('r','p','v','m') and n.nspname not in ('pg_catalog','information_schema','pg_toast')
  and n.nspname not like 'pg_temp%' order by n.nspname, c.relname;

select string_agg(table_name, ' ' order by table_name)
from information_schema.tables where table_schema='public' and table_type='BASE TABLE';

-- 2. Contagem exata por tabela do public
select table_name,
  (xpath('/row/c/text()', query_to_xml(format('select count(*) as c from %I.%I', table_schema, table_name), false, true, '')))[1]::text::bigint as n,
  pg_total_relation_size(format('%I.%I', table_schema, table_name)::regclass) as bytes
from information_schema.tables where table_schema='public' and table_type='BASE TABLE' order by table_name;

-- 3. Cópia bruta do Sankhya
select dataset, count(*) n, min("updatedAt"), max("updatedAt"), pg_size_pretty(sum(pg_column_size(t.*))::bigint)
from public.sankhya_stage_rows t group by dataset order by 2 desc;
select kind, count(*), max("updatedAt")::date from public.sankhya_projection group by 1;

-- 4. pg_cron (o token mascarado)
select jobid, jobname, schedule, active,
  regexp_replace(command, '(Bearer |secret[=:]\s*)[^''" ]+', '\1***', 'gi') as command
from cron.job order by jobid;
select (select count(*) from cron.job_run_details), (select min(start_time) from cron.job_run_details),
       (select count(*) from net._http_response),
       (select count(*) filter (where status <> 'succeeded') from cron.job_run_details where start_time > now() - interval '1 day');

-- 5. Pedidos por origem, homologação e espera
select (id like 'snk-%') as from_sankhya, coalesce("portalOnly",false), coalesce(held,false), count(*), min(number), max(number)
from public.orders group by 1,2,3 order by 1,2,3;
select o.number, o.status, o."portalOnly", o.held, (select number from public.orders x where x.id=o."parentOrderId") parent,
  o."sampleIndex", o."sampleUrgent", o."splitOfOrderId" is not null, o."createdAt"::date, left(p.name,30),
  (select count(*) from public.order_items oi where oi."orderId"=o.id),
  (select count(*) from public.order_items oi left join public.products pr on pr.id=oi."productId"
    where oi."orderId"=o.id and (coalesce(oi.name,'')||coalesce(pr.name,'')) ilike '%teste%')
from public.orders o left join public.parties p on p.id=o."supplierId" where o.id not like 'snk-%' order by o.number;

-- 6. Produtos, consultas e encomendas de teste
select 'products portalOnly', count(*) from public.products where "portalOnly" is true
union all select 'products name ~ teste', count(*) from public.products where name ~* '(\[teste\]|\mteste\M|\mtest\M|demo|homolog|e2e)'
union all select 'supplier_requests portalOnly', count(*) from public.supplier_requests where "portalOnly" is true;
select id, left(name,70), active, "portalOnly", "sankhyaCode", "createdAt"::date from public.products
where name ~* '(\[teste\]|\mteste\M|\mtest\M|demo|homolog|e2e)' or "portalOnly" is true;
select coalesce("portalOnly",false), status, count(*), min(number), max(number) from public.supplier_requests group by 1,2;
select (id like 'snk-%'), status, origin, count(*), min("createdAt")::date, max("createdAt")::date from public.requests group by 1,2,3;
select r.status, (o."portalOnly" is true), count(*) from public.requests r left join public.orders o on o.id=r."orderId"
where r.origin='supplier_request' group by 1,2;

-- 7. Tudo o que pende dos pedidos de teste
with t as (select id from public.orders where "portalOnly" is true), tp as (select id from public.products where "portalOnly" is true)
select 'order_items', count(*) from public.order_items where "orderId" in (select id from t)
union all select 'order_milestones', count(*) from public.order_milestones where "orderId" in (select id from t)
union all select 'requirements', count(*) from public.requirements where "orderId" in (select id from t)
union all select 'import_steps', count(*) from public.import_steps where "orderId" in (select id from t)
union all select 'order_summaries', count(*) from public.order_summaries where "orderId" in (select id from t) or id in (select id from t)
union all select 'production_tracks', count(*) from public.production_tracks where "orderId" in (select id from t)
union all select 'inspection_sheets', count(*) from public.inspection_sheets where "orderId" in (select id from t)
union all select 'step_touches', count(*) from public.step_touches where "subjectId" in (select id from t)
union all select 'documents (order)', count(*) from public.documents where "orderId" in (select id from t)
union all select 'product_photos', count(*) from public.product_photos where "productId" in (select id from tp)
union all select 'notifications link', count(*) from public.notifications n where exists (select 1 from t where n.link like '%'||t.id||'%');
select r.status, (o."portalOnly" is true), count(*) from public.requirements r join public.orders o on o.id=r."orderId"
where o.id not like 'snk-%' group by 1,2;
select r.role, count(*) filter (where coalesce(r.held,false)=false and r.required is not false), count(*) filter (where r.held)
from public.requirements r join public.orders o on o.id=r."orderId" where o."portalOnly" is true and r.status='pending' group by 1;
select left(c.name,40), (select count(*) from public.users u where u."partyId"=c.id), left(a.name,30), o."ownerUserId" is not null, count(*)
from public.orders o left join public.parties c on c.id=o."customerId" left join public.parties a on a.id=o."agencyId"
where o."portalOnly" is true group by 1,2,3,4;

-- 8. Amostras emergenciais × Booking aéreo (U1)
select o.number, o."portalOnly", o."sampleUrgent", o."logisticsId" is not null,
  (select string_agg(m.key||':'||m.status, ', ' order by m.key) from public.order_milestones m
    where m."orderId"=o.id and m.status not in ('done','skipped'))
from public.orders o where o."sampleUrgent" is true order by o.number;
select o.number, left(p.name,30), p.type, (select count(*) from public.users u where u."partyId"=p.id and coalesce(u.active,true))
from public.orders o join public.parties p on p.id=o."logisticsId" where o."sampleUrgent" is true;

-- 9. Pedidos snk- e o que fica preso a eles
select 'order_items snk', count(*) from public.order_items where "orderId" like 'snk-%'
union all select 'requirements snk', count(*) from public.requirements where "orderId" like 'snk-%'
union all select 'requirements snk pending', count(*) from public.requirements where "orderId" like 'snk-%' and status='pending'
union all select 'order_milestones snk', count(*) from public.order_milestones where "orderId" like 'snk-%'
union all select 'import_steps snk', count(*) from public.import_steps where "orderId" like 'snk-%'
union all select 'order_summaries snk', count(*) from public.order_summaries where "orderId" like 'snk-%'
union all select 'containers snk', count(*) from public.containers where id like 'snk-%'
union all select 'requests snk', count(*) from public.requests where id like 'snk-%';
select (r."orderId" like 'snk-%'), count(*) filter (where r.held is true), count(*) from public.requirements r group by 1;
select key, status, count(*) from public.import_steps where "orderId" like 'snk-%' group by 1,2 order by 3 desc limit 20;

-- 10. Usuários e parceiros
select u.role, coalesce(u.active,true), count(*) from public.users u group by 1,2;
select u.role, u.active, u.email, u.name, p.name, p.type, p."sankhyaCode" from public.users u
left join public.parties p on p.id=u."partyId" where u.role <> 'operator';
select role, active, email, name from public.users where email ~* '(test|teste|example|e2e|demo|fake|qa)' or name ~* '(test|teste|demo|fake|e2e|homolog)';
select u.email, a.last_sign_in_at::date, (select count(*) from public.audit_log l where l."userId"=u.id)
from public.users u left join auth.users a on lower(a.email)=lower(u.email) where u.email like 'hi_test%';
select type, count(*), count(*) filter (where "sankhyaCode" is null),
  count(*) filter (where name ~* '(\mteste?\M|\mtest\M|demo|fake|e2e|homolog|exemplo|example)') from public.parties group by 1;
select type, left(name,50), "sankhyaCode", active, "createdAt"::date, (select count(*) from public.users u where u."partyId"=p.id)
from public.parties p where "sankhyaCode" is null or (type<>'customer' and name ~* '(\mteste?\M|\mtest\M|demo|fake|e2e|homolog|exemplo|example)');

-- 11. Duplicados
select 'products dup sankhyaCode', count(*) from (select "sankhyaCode" from public.products where "sankhyaCode" is not null group by 1 having count(*)>1) x
union all select 'parties dup (type,code)', count(*) from (select type,"sankhyaCode" from public.parties where "sankhyaCode" is not null group by 1,2 having count(*)>1) x
union all select 'parties code in >1 type', count(*) from (select "sankhyaCode" from public.parties where "sankhyaCode" is not null group by 1 having count(distinct type)>1) x
union all select 'users dup email', count(*) from (select lower(email) from public.users group by 1 having count(*)>1) x
union all select 'product_suppliers dup', count(*) from (select "productId","supplierId" from public.product_suppliers group by 1,2 having count(*)>1) x
union all select 'auth sem portal', count(*) from auth.users a where not exists (select 1 from public.users u where lower(u.email)=lower(a.email))
union all select 'portal ativo sem auth', count(*) from public.users u where coalesce(u.active,true) and not exists (select 1 from auth.users a where lower(a.email)=lower(u.email));

-- 12. Colunas candidatas
select 'products.masterGrossWeightKg', count(*) filter (where "masterGrossWeightKg" is not null) from public.products
union all select 'products.masterNetWeightKg', count(*) filter (where "masterNetWeightKg" is not null) from public.products
union all select 'orders.sankhyaImportProcesses', count(*) filter (where "sankhyaImportProcesses" is not null) from public.orders
union all select 'booking_lots.sourceKind', count(*) filter (where "sourceKind" is not null) from public.booking_lots
union all select 'booking_lots.businessType', count(*) filter (where "businessType" is not null and "businessType"<>'') from public.booking_lots
union all select 'users.importerId', count(*) filter (where "importerId" is not null) from public.users
union all select 'parties.importerId', count(*) filter (where "importerId" is not null) from public.parties
union all select 'requirements.stageId', count(*) filter (where "stageId" is not null) from public.requirements
union all select 'orders.customerPaymentPlan', count(*) filter (where "customerPaymentPlan" is not null) from public.orders
union all select 'requests orderTerms.paymentPlan', count(*) filter (where "orderTerms"->'paymentPlan' is not null) from public.requests
union all select 'order_items.shippedQty', count(*) filter (where "shippedQty" is not null) from public.order_items
union all select 'orders.sankhyaQuality', count(*) filter (where "sankhyaQuality" is not null) from public.orders
union all select 'orders.shipmentState', count(*) filter (where "shipmentState" is not null) from public.orders
union all select 'parties supplier_partner', count(*) filter (where type='supplier_partner') from public.parties
union all select 'parties partnerTypeId', count(*) filter (where "partnerTypeId" is not null) from public.parties;
select r.number, r."orderTerms"->'paymentPlan'->>'planId',
  (select name from public.payment_plans pp where pp.id = r."orderTerms"->'paymentPlan'->>'planId'),
  (select name from public.payment_conditions pc where pc.id = r."orderTerms"->'paymentPlan'->>'planId')
from public.requests r where r."orderTerms"->'paymentPlan' is not null;
select id, name, active, "createdAt"::date from public.payment_plans;
select pg_size_pretty(sum(pg_column_size("sankhyaCustomer"))::bigint), count("sankhyaCustomer"),
  pg_size_pretty(sum(pg_column_size("sankhyaRefs"))::bigint), count("matrixCode"), pg_size_pretty(sum(pg_column_size(p.*))::bigint)
from public.parties p;

-- 13. Configurações (valores de chave secreta mascarados)
select key, pg_column_size(value), jsonb_typeof(value), "updatedAt"::date,
  case when key ~* '(token|secret|password|credential|key$)' then '***' else left(value::text, 120) end
from public.settings order by key;
select key, value from public.settings
where key in ('rollout','sankhya.ordersDaily','sankhya.ordersLoad','orderSummaries','milestones.rulesVersion','sankhyaMode','reviewOnZeroPrice','sankhya.load.server');
select key, value, "updatedAt"::date from public.counters order by key;

-- 14. Cópias: RLS, grants, linhas
select n.nspname, c.relname, c.relrowsecurity, (select count(*) from pg_policies p where p.schemaname=n.nspname and p.tablename=c.relname),
  has_table_privilege('anon', c.oid, 'SELECT'), has_table_privilege('authenticated', c.oid, 'SELECT'),
  (xpath('/row/c/text()', query_to_xml(format('select count(*) as c from %I.%I', n.nspname, c.relname), false, true, '')))[1]::text::bigint,
  pg_size_pretty(pg_total_relation_size(c.oid))
from pg_class c join pg_namespace n on n.oid=c.relnamespace
where c.relkind='r' and (n.nspname like 'backup%' or c.relname like 'backup%') order by 1,2;
select column_name, table_name from information_schema.columns where table_schema='public'
  and table_name in ('backup_sankhya_settings_20261203','backup_partners_20261203','backup_carriers_20261207','backup_settings_20261204');
select 'sankhya_settings', key, pg_column_size(value) from public.backup_sankhya_settings_20261203
union all select 'settings', key, pg_column_size(value) from public.backup_settings_20261204;

-- 15. Funções do public
select p.proname, pg_get_function_identity_arguments(p.oid), p.prosecdef, has_function_privilege('anon', p.oid, 'EXECUTE'),
  (select string_agg(t.tgname||' on '||t.tgrelid::regclass::text, ', ') from pg_trigger t where t.tgfoid=p.oid and not t.tgisinternal)
from pg_proc p join pg_namespace n on n.oid=p.pronamespace
where n.nspname='public' and p.prokind in ('f','p') and not exists (select 1 from pg_depend d where d.objid=p.oid and d.deptype='e');

-- 16. Armazenamento
select b.id, b.public, b.file_size_limit, b.created_at::date,
  (select count(*) from storage.objects o where o.bucket_id=b.id),
  (select pg_size_pretty(coalesce(sum((o.metadata->>'size')::bigint),0)) from storage.objects o where o.bucket_id=b.id)
from storage.buckets b;
with keys as (select "storageKey" k from public.documents where "storageKey" is not null
              union select "thumbKey" from public.documents where "thumbKey" is not null)
select count(*) filter (where k.k is null), pg_size_pretty(coalesce(sum((o.metadata->>'size')::bigint) filter (where k.k is null),0)), count(*)
from storage.objects o left join keys k on k.k = o.name where o.bucket_id='arquivos';
select count(*) filter (where o.name is null), count(*) from public.documents d
left join storage.objects o on o.bucket_id='arquivos' and o.name=d."storageKey" where d."storageKey" is not null;

-- 17. Diversos
select channel, status, count(*), max("createdAt")::date from public.notifications group by 1,2 order by 3 desc;
select status, count(*), min(number), max(number) from public.booking_lots group by 1;
select pg_size_pretty(pg_database_size(current_database())), pg_size_pretty(pg_total_relation_size('public.sankhya_stage_rows')),
  pg_size_pretty(pg_total_relation_size('cron.job_run_details'));
```

Mais o `get_advisors(type: security)` do Supabase (só leitura).
