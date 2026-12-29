> Levantamento de 21/12/2026 (Caminhos antigos no código), feito só lendo o código no commit 72f1f21 (antes da limpeza). Os números de linha valem para esse commit. Resumo, decisões e o que já saiu: docs/LIMPEZA_GO_LIVE.md.

# Auditoria do legado na lógica de negócio — Wellmix (21/12/2026)

Escopo: `src/lib`, `src/lib/services`, `src/lib/integrations`, `src/lib/workflow`, `src/app/app/actions*`, `src/app/api` (e as telas só quando a lógica leva o usuário até elas). Leitura do código no commit `72f1f21`. **Nada foi alterado, nenhum banco foi consultado**: toda contagem de registros de produção está marcada "a confirmar", com o SQL de leitura sugerido.

Legenda da situação:

- **APOSENTADO-MAS-ATIVO**: o caminho antigo ainda roda para alguns registros ou usuários.
- **APOSENTADO-INERTE**: o código existe mas não é alcançado.
- **DUPLICADO-COM-CONFLITO**: duas implementações da mesma regra que podem discordar (o caso concreto está descrito).
- **DUPLICADO-SEM-CONFLITO**: só sujeira.
- **COMPAT-NECESSÁRIO**: ainda preciso para ler registros antigos.

Fontes além do código: CLAUDE.md e os docs citados; o pedido de homologação (A4) é o criado em 18/12/2026 para os testes depois da Pré-produção.

---

## 1. Risco ALTO

### A1. Regra de Processos "Assinado pelos dois → passar para a TOP 1101" roda nos pedidos de importação (TOP 1100)

- **O que é.** Quando o fornecedor assina o contrato de um pedido (ex.: a Entrega 2 de um Master control), o portal dispara o evento `order:signed` das Regras de Processos. A regra padrão é "faturar a nota ligada para a TOP 1101". Desde 15/12/2026 o pedido de importação vai ao Sankhya na **TOP 1100** e o Sankhya não marca mais a etapa pela TOP (docs/INQUIRY_ORDER.md seção 15; CLAUDE.md: "o pedido de importação nunca passa ... pelas regras de Processos").
- **Situação.** DUPLICADO-COM-CONFLITO. A barreira do pedido de importação (`importOrderOf`) existe só no ramo "incluir nota"; o ramo "faturar" (`advance`) e o "cancelar nota" não conferem. As entregas e as amostras guardam o NUNOTA da 1100 em `orders.sankhyaCode`/`erpNumber`, então `sendOrderToErp` sai cedo e `emitProcessEvent("order:signed")` roda com a nota ligada.
- **Caso concreto.** Execução no Sankhya ligada (`ordersEnabled`), regra padrão não alterada pelo administrador: a Entrega 2 é assinada → `invoiceNotes([NUNOTA da 1100], 1101)` → o Sankhya fatura o pedido 1100 para uma 1101, o oposto do combinado com o técnico. No cancelamento, a regra `order:cancelled → cancelar a nota` cancela o 1100 no Sankhya e, logo abaixo, o portal ainda avisa "cancele também no Sankhya".
- **Risco.** Alto (escreve no ERP). **A confirmar**: as regras gravadas em produção (`settings` chave `process.rules`) e `sankhya.erp.ordersEnabled`.
- **Recomendação.** Perguntar ao dono (P1); enquanto isso, a correção de código é pular `advance` e `cancel_note` para `importOrderOf(order)` ou `portalOnly`, como já é feito no `create_note`.
- **Evidência.** `src/lib/process-rules.ts:184-190` (padrão `order:signed` → `advance` 1101, `active: true`); `src/lib/services/process-engine.ts:255-264` (barreira só no `create_note`), `:279-301` (`advance` sem barreira), `:303-309` (`cancel_note`); `src/lib/services/order-signature.ts:767-769`; `src/lib/services/order-cancel.ts:229-243`; `src/lib/services/inquiry-order.ts:1213-1221` e `:1276-1280` (NUNOTA da 1100 gravado na entrega e na amostra); teste que fixa o padrão: `tests/unit/process-engine.test.ts:136-157`; o teste de importação só cobre `create_note`: `tests/unit/inquiry-order-resend.test.ts:527-544`.

### A2. Botão "Go-live do histórico do Sankhya" solta tudo o que tem `held`, também as entregas em espera e o original da inspeção parcial

- **O que é.** `held` nasceu para "histórico do Sankhya em espera até o go-live" (13/11/2026). Depois passou a marcar também as **entregas que aguardam o dia delas** (`spawnWaitingRounds`, `options.waiting`) e, desde hoje, o **pedido original parado** da inspeção parcial (`parkOriginal`). A tela Configurações → Acesso e manutenção → "Histórico em espera" (`/app/settings/go-live`) tira `held` de **todos** os pedidos, itens e marcos, sem distinguir a origem.
- **Situação.** DUPLICADO-COM-CONFLITO (um campo, três sentidos).
- **Caso concreto.** Hoje é o dia do go-live e o nome da tela convida a apertar. A única trava (`areaReleased("order")`) só vale enquanto a área "Pedido" está fora da fase; liberada a fase, o botão tira da espera as Entregas 2 a 5 de todos os Master control (as pendências delas aparecem antes do dia) e reabre o original já todo dividido em inspeções. Pior: se a liberação já foi feita antes (`released = true`), qualquer entrega em espera conta como "restante" e a tela entra sozinha no modo "rodando" (`SummaryRebuildProgress` chama `continueGoLiveAction` ao abrir a página).
- **Efeito colateral do mesmo campo.** `notify` descarta todo aviso cujo link é `/app/orders/<id>` de um pedido com `held` (regra do histórico). Os avisos de uma entrega em espera ou do original parado da inspeção parcial somem calados.
- **Risco.** Alto. **A confirmar**: estado `settings.sankhya_history_hold` (released/doneAt) e quantos pedidos `snk-` ainda têm `held`.
- **Recomendação.** Remover já a tela e as duas ações do go-live do histórico (só código: os pedidos `snk-` estão ocultos e a carga dos pedidos está pausada, então o histórico não precisa mais sair da espera por ali); restringir `isHeldOrderLink` aos pedidos `snk-` (ou a um campo próprio). Perguntar ao dono só se ele ainda conta usar essa tela (P2).
- **Evidência.** `src/lib/services/go-live.ts:54-63`, `:102-190`; `src/app/app/actions/go-live.ts:44-48`, `:77-99`; `src/app/app/settings/go-live/page.tsx:34`, `:79-88`; `src/app/app/settings/page.tsx:1531-1536`; `src/lib/services/purchase-rounds.ts:1022`, `:1060`; `src/lib/services/inspection-split.ts:447-450`; `src/lib/services/notifications.ts:96-106`.

### A3. Ferramentas de teste destrutivas ou que criam dados falsos continuam no ar

- **O que é.** (a) Configurações → "Limpar dados de teste" (`resetSalesData`: apaga solicitações, pedidos, pagamentos, notificações… e recomeça a numeração em #1), "Limpar os cadastros do Sankhya" (`resetCatalogData`) e "Apagar os testes do portal" (`resetPortalTestData`: books, consultas, produtos sem código do Sankhya, chat); qualquer administrador, com a palavra "APAGAR". (b) "Criar a cópia de teste" no Cadastrar produto (`createPortalTestCopy`): cria produto "[TESTE]" e pedido só do portal cujas pendências e avisos "seguem como os de um pedido de verdade" (docs/PRODUCT_REGISTRATION.md, "Cópia de teste só no portal"). (c) `POST /api/admin/seed`: em produção, com o `CRON_SECRET` (o mesmo que os jobs do pg_cron usam), cria as empresas de demonstração e as linhas de usuário de demonstração (inclusive `admin@wellmix.com`, papel admin; senha de demonstração `wellmix123` no código). (d) Ferramenta "Cópia Appwrite → Supabase" (essa já recusa com `already_on_supabase`).
- **Situação.** APOSENTADO-MAS-ATIVO. O dono disse que a limpeza "sai quando o sistema entrar em uso real" (pedido citado pelo coordenador; o texto não está nos docs).
- **Caso concreto.** Um administrador, conferindo a tela de manutenção, digita APAGAR e zera as vendas reais do primeiro dia; ou cria a cópia de teste de um item e o fornecedor real recebe pendências do pedido falso. A rota de seed com o segredo dos jobs reintroduz empresas falsas (Supplier A/B/C, "João lojista") que aparecem nas listas de parceiros.
- **Contas de demonstração já existentes.** Se as contas `@wellmix.com` de demonstração vieram do Appwrite na cópia, cada uma ganhou conta no Supabase Auth sem senha (docs/SUPABASE.md, item 3 da cópia): quem ler a caixa de `admin@wellmix.com` define a senha por "Esqueci minha senha". **A confirmar**: `select email, role, active from users where email in ('admin@wellmix.com','operador@wellmix.com','vendas@wellmix.com','diretoria@wellmix.com','juridico@wellmix.com','joao@lojista.com','supplier.a@china.com','supplier.b@china.com','supplier.c@china.com','agencia@design.com','despachante@comex.com','armador@maritima.com','transportadora@rodo.com','comex@assessoria.com','agente@cargo.com','ocp@certifica.com','agencia@marketing.cn');`
- **Risco.** Alto.
- **Recomendação.** Remover já as ações e os botões (a) e (c) e a ferramenta (d) (só código; nenhum dado é tocado). (b) e a desativação das contas de demonstração: perguntar ao dono (P3), porque a (b) foi pedida por ele para testes.
- **Evidência.** `src/app/app/actions/data-reset.ts:11-62`; `src/lib/services/data-reset.ts:17-40`; `src/lib/services/portal-test-reset.ts:9-40`; `src/lib/services/catalog-reset.ts:16-30`; `src/app/app/settings/page.tsx:1527-1540`; `src/app/app/actions/product-registration.ts:225`, `src/lib/services/product-registration.ts:2669`, `src/app/app/product-registration/[id]/page.tsx:797`; `src/app/api/admin/seed/route.ts:10-24`; `src/lib/seed.ts:215-226`, `:49-79`; `src/lib/demo-data.ts:17`, `:29`; `src/lib/services/supabase-copy.ts:134`.

### A4. Pedidos de homologação só do portal ainda abertos

- **O que é.** Em 18/12/2026, a pedido do dono, foi criado por SQL um Master control falso (#10000023) com Entregas #10000024–#10000028 e amostras #10000029–#10000038, tudo `portalOnly`, com 18 produtos "[TESTE]", parado na Pré-produção para testes.
- **Situação.** APOSENTADO-MAS-ATIVO no dia do uso real: o código trata `portalOnly` só para não ir ao Sankhya; pendências, avisos, Pendências do fornecedor e contagens contam esses pedidos como reais.
- **Caso concreto.** O Supplier do pedido copiado (o mesmo do #10000007) vê, no primeiro acesso, pendências de Pré-produção/Amostra de um pedido que não existe.
- **Risco.** Alto no dia do go-live (confusão do fornecedor e números errados). **A confirmar**: `select id, number, status from orders where "portalOnly" is true;`
- **Recomendação.** Perguntar ao dono (P4) antes de apagar (a nota pede isso); a regra de apagar já está descrita em docs/PRODUCT_REGISTRATION.md ("Para apagar depois").
- **Evidência.** Criação em 18/12/2026 (SQL, a pedido do dono); `src/lib/services/product-registration.ts:2669` (como a cópia nasce).

### A5. Sem `DATA_MODE`, o portal volta sozinho para o Appwrite parado

- **O que é.** `dataMode()` usa `DATA_MODE` se estiver definido; sem ele, escolhe **Appwrite** sempre que as variáveis do Appwrite existirem. O Appwrite está parado desde 11/11/2026, mas o login, os uploads diretos, a troca de senha e a criação de acesso ainda têm o ramo Appwrite.
- **Situação.** APOSENTADO-MAS-ATIVO (por configuração).
- **Caso concreto.** Uma publicação (ou um ambiente Preview) sem `DATA_MODE=supabase`, com as variáveis antigas do Appwrite ainda na Vercel, sobe lendo e gravando no banco de 11/11 sem nenhum erro visível.
- **Risco.** Médio-alto. **A confirmar**: variáveis da Vercel (`DATA_MODE`, `NEXT_PUBLIC_APPWRITE_*`, `APPWRITE_API_KEY`).
- **Recomendação.** Remover já o "cair no Appwrite" do `dataMode()` (sem `DATA_MODE`: memória, ou erro em produção). Depois, com o "ok" do dono (P12), tirar o adaptador `appwrite-store.ts`, `src/lib/appwrite/server.ts`, os ramos Appwrite de `session.ts`/`uploads.ts`/`portal-access.ts`/`password-change.ts`/`seed.ts`, `appwrite.config.json`, `scripts/appwrite-*`, o `npm run appwrite:config` do CLAUDE.md e as skills do Appwrite.
- **Evidência.** `src/lib/env.ts:31-42`; `src/lib/db/index.ts:21-34`; `src/lib/auth/session.ts:95-131`, `:165-175`, `:363-376`; `src/lib/services/uploads.ts:34-55`; `src/lib/services/portal-access.ts:102-156`; `src/lib/services/password-change.ts:39-54`; `src/components/direct-upload.ts:59-89`; `src/proxy.ts:3`.

---

## 2. Risco MÉDIO

### M1. Estratégia "fornecedor da última compra" (pedido direto saiu em 01/12/2026) ainda gera pendências sem saída

- **O que é.** A escolha "last_supplier" saiu da tela e da ação (`CHOICE = z.enum(["quote"])`), mas as decisões antigas com essa escolha continuam: a pendente vira "Aprovar estratégia" e, aprovada, o aviso diz "Gere o pedido de compra com as condições da última compra" e nasce a pendência "Gerar pedido de compra". A função que gerava o pedido (`orderFromStrategy` → `createDirectPurchaseOrder`) não tem mais nenhuma ação que a chame. "Encerrar a estratégia" só aceita a estratégia "parada" (com encomenda cancelada ou em outro pedido).
- **Situação.** APOSENTADO-MAS-ATIVO.
- **Caso concreto.** Uma estratégia nº N de novembro, aprovada, com as encomendas abertas: o Comprador vê "Gerar pedido de compra" nas Pendências todo dia, abre a Estratégia e não tem botão; "Encerrar" recusa (`strategy_not_stopped`); as encomendas ficam presas fora da fila.
- **Risco.** Médio. **A confirmar**: `select number, status, "orderId" from purchase_decisions where choice = 'last_supplier' and status in ('pending','approved') and "orderId" is null;`
- **Recomendação.** Remover depois de migrar: encerrar essas decisões (status `closed`, soltar `requests.purchaseDecisionId` para as encomendas voltarem à fila) e então apagar `orderFromStrategy`, `createDirectPurchaseOrder`, o ramo `last_supplier` de `chooseStrategy`, das pendências e das telas. Perguntar ao dono (P5).
- **Evidência.** `src/app/app/actions/purchase-demand.ts:60-61`; `src/lib/services/purchase-strategy.ts:362-367`, `:459-462`, `:490-510`, `:559-680`, `:812-857`; `src/lib/services/purchase-order.ts:381-512`.

### M2. Vídeo da produção e declaração de conformidade "revivem" na reprovação de um produto (pedidos antigos)

- **O que é.** Desde 20/12/2026 o vídeo do produto no relatório de inspeção substitui o vídeo da produção e a declaração de conformidade (`RETIRED_INSPECTION_KEYS`). A adoção dos pedidos antigos (`adoptInspectionSheet`) só roda quando alguém abre o relatório, e só aposenta o que está **pendente**; o que já estava "feito" fica obrigatório. A reprovação de um produto (`afterPurchaseRejection`, tentativa N de 3) volta para "pendente" o vídeo da produção e a declaração quando são obrigatórios.
- **Situação.** DUPLICADO-COM-CONFLITO (inspeção antiga do cartão Produção × relatório do mapa de 20/12).
- **Caso concreto.** Pedido de compra aberto antes de 20/12 com o vídeo da produção já enviado. A Wellmix reprova um produto no relatório; o vídeo da produção e a declaração voltam a pendentes e obrigatórios, aparecem para o fornecedor e seguram o marco Inspeção, embora a tela nova não peça mais esses itens.
- **Risco.** Médio. **A confirmar**: `select "orderId", key, status, required from requirements where key in ('production_video','supplier_conformity') and required is not false;`
- **Recomendação.** Remover depois de migrar: uma passada única (`required=false` nos dois itens de todo pedido aberto, também os feitos) e tirar `INSPECTION_MEDIA_KEYS`/`SUPPLIER_CONFORMITY_KEY` do reset da reprovação. Mesma ideia para os outros `RETIRED_INSPECTION_KEYS` pendentes e obrigatórios de pedidos nunca abertos (a adoção preguiçosa hoje depende de alguém abrir a tela).
- **Evidência.** `src/lib/services/production.ts:703-718`; `src/lib/services/inspection-sheet.ts:203`, `:1123-1150`, `:1186-1196`; `src/lib/purchase-lanes.ts:170`, `:180-200`, `:238-248`, `:439-444`.

### M3. Arte no bolsão das agências: Pendências do Designer da Wellmix × "Com quem está: Agência"

- **O que é.** Pelo bolsão (18/12/2026) a Wellmix não designa agência e a arte é da agência que travar o pedido. Mas a rota de quem faz a arte (`artMakerRoute`) continua a de antes: sem agência no pedido, a tarefa "Arte"/"Arte final com o selo" vai para quem tem "Fazer a arte" (`art.design`) na Wellmix, marcada "designer em falta"; com `designerUserId` gravado no pedido, o designer passa na frente até da agência que travou; com a configuração "Arte feita pela agência" (`agencyValidationEnabled`) desligada, a agência que travou nem recebe a tarefa.
- **Situação.** DUPLICADO-COM-CONFLITO (`laneTurnRole` diz "agência"; `laneRoute` diz "designer da Wellmix").
- **Caso concreto.** Pedido no bolsão: o Designer da Wellmix vê "Arte do produto X" nas Pendências e pode enviar; ao mesmo tempo uma agência trava o pedido e começa a mesma arte.
- **Risco.** Médio. **A confirmar** com o dono (P6).
- **Recomendação.** Perguntar ao dono; se só a agência faz, a rota sem agência vira "bolsão" (ninguém da Wellmix recebe a tarefa) e `designerUserId`/`agencyValidationEnabled` deixam de valer para a arte.
- **Evidência.** `src/lib/services/cert-art-routing.ts:179-206`, `:429-432`; `src/lib/workflow/templates.ts:241-246`; `src/lib/purchase-lanes.ts:296-305`; `src/lib/agency-lock.ts:9-60`.

### M4. Carga dos pedidos pausada desde 15/12: a Reposição do Sankhya congelou, e a TOP 1100 passou a ter dois sentidos

- **O que é.** `SANKHYA_LOAD_ORDERS` desligado pausa a fase de pedidos da rodada diária. A mesma carga é a que traz a **Reposição vinda do Sankhya** (Pre-order 1100 → reposições `snk-r<track>` em `/app/reposição`). E desde 15/12 a 1100 é também a TOP do pedido de importação que o portal inclui.
- **Situação.** APOSENTADO-MAS-ATIVO (reposições paradas no estado de 15/12) e DUPLICADO-COM-CONFLITO latente (1100 = Pre-order na carga × pedido do portal).
- **Caso concreto.** (1) Uma Pre-order reprovada no Sankhya depois de 15/12 continua aberta no portal e entra na fila da Estratégia (e, com "Encomenda vira cotação sozinha", pode virar cotação). Pre-orders novas não aparecem. (2) Se alguém religar `SANKHYA_LOAD_ORDERS=on` antes do de-para, um pedido do portal cujo NUNOTA não ficou gravado (envio "incerto") é lido como Pre-order 1100 e vira uma reposição a mais: compra em dobro.
- **Risco.** Médio. **A confirmar**: `select count(*) from requests where id like 'snk-r%' and status = 'REQUESTED';`
- **Recomendação.** Perguntar ao dono (P7). Não religar a variável antes do de-para da situação nova; quando religar, a reposição precisa de um critério que não seja só "TOP = 1100".
- **Evidência.** `src/lib/sankhya-origin.ts:11-21`; `src/lib/services/sankhya-daily.ts:207-221`; `src/lib/services/sankhya-orders-load.ts:395-410`, `:679-736`, `:1003-1012`; `src/lib/integrations/sankhya-orders-plan.ts:524-536`; `src/lib/inquiry-order-fixed.ts` (`IMPORT_ORDER_FIXED.top = 1100`).

### M5. Pedidos da carga do Sankhya (`snk-…`): ocultos nas listas, mas vivos pelo endereço

- **O que é.** ~6.256 pedidos da carga de 21–22/11 (docs/SANKHYA_INTEGRACAO.md) e seus itens, marcos e containers ficam fora das listas (`CachedStore`), mas a leitura por id e por `orderId` mostra tudo, e `count()` não filtra.
- **Situação.** COMPAT-NECESSÁRIO enquanto o dono não decidir (P13); APOSENTADO-MAS-ATIVO para links antigos.
- **Caso concreto.** Um aviso ou e-mail antigo com `/app/orders/snk-t…` abre o pedido com todas as ações (enviar item, cancelar), num pedido que é espelho do ERP e não deveria mais ser trabalhado no portal. Contagens por `count()` (hoje só na tela de limpeza) incluem os ocultos.
- **Risco.** Médio-baixo.
- **Recomendação.** Perguntar ao dono se esses pedidos voltam (com o de-para) ou podem ser apagados com cópia de segurança. Enquanto ficam, bloquear as ações (Server Actions) em pedido `snk-` oculto.
- **Evidência.** `src/lib/sankhya-origin.ts:20-66`; `src/lib/db/cached-store.ts:14-23`, `:121-160`, `:234-240`.

### M6. E-mail e WhatsApp em modo mock: nenhum e-mail sai, e cada aviso grava três linhas

- **O que é.** `notify` grava o aviso do sino e mais duas cópias (`email` e `whatsapp`) com status `mock`; nada é enviado (o "Esqueci minha senha" vai pelo Supabase Auth, à parte).
- **Situação.** APOSENTADO-INERTE como envio; ativo como gravação.
- **Caso concreto.** No uso massivo, o fornecedor na China só fica sabendo de uma pendência entrando no portal; a tabela `notifications` cresce três vezes mais rápido que o necessário.
- **Risco.** Médio (processo e volume).
- **Recomendação.** Perguntar ao dono se há provedor de e-mail para o go-live (P11); enquanto isso, parar de gravar as cópias mock (só código).
- **Evidência.** `src/lib/services/notifications.ts:83-86`, `:141-155`, `:265-290`; `src/lib/settings.ts:43-45` (`whatsappMode`/`emailMode` só aparecem na tela).

### M7. Configurações com chave que não faz mais nada (o administrador acha que está protegido)

- **O que é.** "Gate de compliance na criação do pedido" (`complianceGateEnabled`) e "Gate do RADAR" (`radarGateEnabled`) estão na tela de Configurações, mas as funções que os usavam (`runComplianceGate`, `runOperationGate`) só eram chamadas pela criação do pedido a partir da solicitação do cliente, que não existe mais; hoje só os testes as chamam.
- **Situação.** APOSENTADO-INERTE com tela enganosa.
- **Caso concreto.** O administrador deixa "Gate de compliance" ligado acreditando que um pedido de produto sem certificação válida abre uma revisão; não abre.
- **Risco.** Médio.
- **Recomendação.** Perguntar ao dono (P10): tirar as duas chaves da tela e as funções, ou religar as regras no `createPurchaseOrder`.
- **Evidência.** `src/lib/services/compliance.ts:215-227`; `src/lib/services/operations.ts:70-79`; `src/app/app/settings/page.tsx:1034-1043`.

### M8. Briefing da arte em dois lugares

- **O que é.** O briefing foi para a Seleção (`selection_groups.artBrief`, "vale por cima", 17/12/2026), mas o passo do pedido ainda tem o campo editável "Pedido à agência" (`orders.artBrief`, `saveArtBriefAction`), com aviso à agência.
- **Situação.** DUPLICADO-COM-CONFLITO leve (dois textos que podem dizer coisas diferentes; a agência lê os dois).
- **Risco.** Médio-baixo.
- **Recomendação.** Perguntar ao dono (P8).
- **Evidência.** `src/lib/services/art-brief.ts:141-183`, `:225-265`; `src/components/art-brief-card.tsx:109-160`; `src/app/app/actions/art-brief.ts:15-26`.

### M9. Preço máximo de compra ainda pela conta antiga (Superplan inversa)

- **O que é.** A ida (previsão de venda) usa a cotação V2 do Sankhya; a volta ("qual o preço máximo de compra para vender a X") usa `FN_AD_SUPERPLAN_INVERSA_WELL` com os 69 parâmetros antigos ("A volta continua na função inversa").
- **Situação.** DUPLICADO-COM-CONFLITO: as duas contas não são a mesma fórmula (a V2 tem rota e vendedor; a inversa não).
- **Caso concreto.** Na negociação, a tela mostra preço de venda pela V2 e "preço máximo de compra" pela inversa; aceitar o máximo pode não dar a margem que a V2 mostraria.
- **Risco.** Médio-baixo.
- **Recomendação.** Perguntar ao dono / técnico do Sankhya (P9) se existe a inversa da V2.
- **Evidência.** `src/lib/integrations/price-forecast.ts:9-27`, `:126`, `:199`, `:504-551`; `src/app/api/price-forecast/route.ts:115`; `src/app/api/price-forecast/booking-item/route.ts:71`.

### M10. Tipo antigo "Supplier" (`supplier_partner`) tratado diferente em alguns lugares

- **O que é.** Desde 26/11 Supplier e Trading são um tipo só (`trading`); `supplier_partner` "vale como trading" por `canonicalPartyType`, mas vários lugares comparam só `=== "trading"`.
- **Situação.** DUPLICADO-COM-CONFLITO (só se ainda houver cadastro com o tipo antigo).
- **Caso concreto.** Um parceiro gravado como `supplier_partner` não entra no convite de book (`INVITE_PARTNER_TYPES = ["supplier","trading"]`), não acende "Aguardando Supplier/Trading" na vez e não é marcado como trading no pipeline e na tabela do passo.
- **Risco.** Baixo-médio. **A confirmar**: `select count(*) from parties where type = 'supplier_partner';`
- **Recomendação.** Remover depois de migrar (`update parties set type='trading' where type='supplier_partner'`, com o "ok" do dono por mexer em dado); depois tirar o compat.
- **Evidência.** `src/lib/party-types.ts:17-32`; `src/lib/services/booking-invites.ts:38`; `src/lib/services/request-turns.ts:376`; `src/lib/services/step-products.ts:105`; `src/lib/services/pipeline.ts:473`.

### M11. Encomendas antigas em situações da RFQ e do sinal viram "Encomenda nova" para a equipe

- **O que é.** As Pendências da Wellmix leem solicitações em `REQUESTED`, `RFQ_OPEN`, `QUOTATION_RECEIVED`, `SUPPLIER_SELECTED` e `WAITING_DOWN_PAYMENT`; `WAITING_DOWN_PAYMENT` e `QUOTATION_RECEIVED` não são mais gravados por nada (RFQ e sinal do cliente saíram em 11/11). Sem estratégia ligada e fora da fila, a solicitação vira "Encomenda nova: <produto>" para quem não é Comprador.
- **Situação.** APOSENTADO-MAS-ATIVO (só para registros antigos).
- **Risco.** Baixo-médio. **A confirmar**: `select status, count(*) from requests where status in ('RFQ_OPEN','QUOTATION_RECEIVED','SUPPLIER_SELECTED','WAITING_DOWN_PAYMENT') and "purchaseDecisionId" is null group by 1;`
- **Recomendação.** Remover depois de migrar (encerrar ou mover essas solicitações); depois tirar `WAITING_DOWN_PAYMENT`/`QUOTATION_RECEIVED` das listas de leitura (Control Tower, painel do dono, fluxo de caixa, tarefas).
- **Evidência.** `src/lib/db/schema.ts:120-130`; `src/lib/services/tasks.ts:912-925`, `:1068-1110`; `src/lib/services/control-tower.ts:138-140`, `:351`, `:389`, `:460`; `src/lib/services/cashflow.ts:142`; `src/lib/services/owner-panel.ts:120-192`.

### M12. A situação antiga do pedido (`orders.status`, as 10 etapas) ainda decide filtros de jobs

- **O que é.** Desde a fase 5g o pedido anda pelos marcos e `orders.status` é derivado deles e "só anda para a frente". Mesmo assim alguns jobs filtram por ele.
- **Situação.** DUPLICADO-COM-CONFLITO (duas fontes da verdade).
- **Caso concreto.** O job diário `refreshAllPurchaseGates` só olha pedidos em `PREPARATION`/`PACKAGING`/`INSPECTION`: um item automático (ex.: o relatório de inspeção aprovado) de um pedido cuja situação derivada já passou para `SHIPPING` não é fechado pelo job.
- **Risco.** Baixo-médio.
- **Recomendação.** Trocar esses filtros pelo marco (`orders.milestoneKey`) ou pelo pedido aberto; faz parte da fase 5f (P12).
- **Evidência.** `src/lib/services/purchase-gates.ts:461-472`; `src/lib/services/purchase-order.ts:980-990`; `src/lib/milestones.ts:958-1070` (`MILESTONE_LEGACY_STATUS`, `legacyStatusOf`); docs/MILESTONES.md "5g" e tabela "Para a 5f".

---

## 3. Risco BAIXO e limpeza segura

### B1. A aprovação da Pré-produção pelo Planner ainda nasce em todo pedido de compra novo

- **O que é.** A aprovação saiu em 18/12 (`isRetiredPreProductionApproval` a esconde e a ciência do Supplier a fecha), mas o modelo do passo Inspeção do pedido de compra ainda cria `approval_pre_production` em cada pedido novo.
- **Situação.** APOSENTADO-MAS-ATIVO (cria lixo em todo pedido; tudo o mais já o ignora).
- **Recomendação.** Remover já a criação (`PRE_PRODUCTION_APPROVAL` do `STAGE_TEMPLATES`); manter o filtro e o fechamento para os pedidos antigos.
- **Evidência.** `src/lib/workflow/templates.ts:486-490`; `src/lib/purchase-lanes.ts:368-372`, `:421-423`, `:232-235`; `src/lib/services/production.ts:360-370`; `src/components/flow-order-step.tsx:863-866`.

### B2. "Enviar para cotação" (desde 22/11 sempre falso) e ramos que dependem disso

- **Situação.** APOSENTADO-INERTE: `awaitingStrategySend` devolve `false` sempre.
- **Recomendação.** Remover já a função, o ramo `toSend` das Pendências (com a busca dos nomes de clientes), o envio manual na Estratégia e o `SituationQuickSend`.
- **Evidência.** `src/lib/services/purchase-strategy.ts:146-154`, `:915-925`; `src/lib/services/tasks.ts:1050-1110`; `src/lib/services/pipeline.ts:484-498`; `src/lib/services/request-turns.ts:364-397`.

### B3. Agência pela família desligada por constante

- **Situação.** APOSENTADO-INERTE (`FAMILY_AGENCY_APPLIES = false`).
- **Recomendação.** Remover já `lineAgencyOf`, `applyFamilyAgency`, `setFamilyAgencyAction` e o campo "Agência" da família (perguntar ao dono só se o campo na tela de Famílias deve sumir).
- **Evidência.** `src/lib/services/line-agency.ts:15-90`; `src/app/app/actions/family-rules.ts:255`; `src/lib/services/requests.ts:812-816` (o `skipAgency` virou `void options`).

### B4. Código sem nenhum chamador em produção (só definição, ou só testes) — remover já

Conferido por índice de identificadores em `src` (lista completa abaixo; cada um tem 0 uso fora do próprio arquivo e só a definição dentro dele):

- Fluxos que saíram: `orderFromStrategy`, `closedRecipients` (`src/lib/services/purchase-strategy.ts`); `createDirectPurchaseOrder` (só chamado por `orderFromStrategy`) e `listPurchaseCandidates` (o quadro "Gerar pedido de compra", `src/lib/services/purchase-order.ts:73`, `:388`); `getDieCutView`, `confirmDieCutTerms`, `removeDieCutPhoto` e os tipos `DieCutView*` (quadro Die Cut, `src/lib/services/die-cut-step.ts:25-366`); `runComplianceGate` e `runOperationGate` (M7); `lineAgencyOf` (B3); `buildTestNote` (pedido de teste da Integração, `src/lib/integrations/sankhya-settings.ts`); `topMilestone`, `mapRow`, `TOP_STAGES` só para `IMPORT_TOPS` (`src/lib/integrations/sankhya-mapping.ts:82-112`, `:646`); `IMPORT_FLOW_TOPS`, `IMPORT_OTHER_TOPS`, `NOT_IMPORT_TOPS`, `stageTime` (`src/lib/integrations/sankhya-stage.ts`); `stageChat` (`src/lib/stage-chat.ts`); `latestInspectionResult` (`src/lib/services/inspection.ts:398`); `EXTENDED_INSPECTION_REQUIREMENTS`, `ART_APPROVAL_LABEL`, `SHIPPING_OPTIONAL_KEYS` (`src/lib/workflow/templates.ts`); `getPaymentProvider` (`src/lib/integrations/payments.ts:33`); `ManualPriceForecastAdapter` exportado sem uso externo.
- Server Actions que nenhuma tela usa: `chooseStrategyAction`, `openReplenishmentAction` (`actions/purchase-demand.ts`); `decideSupplierRequestAction`, `proposeSupplierRequestAction` (`actions/supplier-requests.ts:549`, `:738`, trocadas pelas `...StateAction`); `savePurchaseScheduleAction`, `setScheduleStatusAction` (`actions/catalog.ts:521`, `:595`, a programação de compra antiga); `saveProductAction` (`actions.ts:1411`); `saveFamilyRequirementsAction`, `setFamilyCertificationsAction`, `setFamilyAgencyAction`, `saveFamilyPromptsAction` (`actions/family-rules.ts`); `saveTeamMemberAction`, `saveFunctionScreensAction`, `saveFunctionActionsAction` (`actions/team.ts`); `saveSupplierProductionStartAction`, `saveSupplierInvoiceDaysAction` (`actions/supplier-terms.ts`); `confirmBookingManufacturerAction` (`actions/booking-lots.ts`); `runBookingBatchStepAction`; `applyNcmGroupAction`. **A confirmar**: `setFreightBookingAgentAction` (`actions/freight-booking.ts:55`) é de hoje e pode ser tela ainda por ligar.
- Exportações menores sem uso (ruído): `AGENCY_SLA_MIN_DAYS/MAX_DAYS`, `extensionOpensAt`, `pendingNcmCount`, `activeAgencyLock`, `isJourneyStep`, `isShippingId`, `releasedFor`, `assertUserMayAct`, `summariesEnabled`, `isPartnerTypeValue`, `remainingAfter`, `registrantOf`, `isComexInternal`, `isGoogleSheetUrl`, `ownConversationId`, `chatDirectory`, `listSheetNames`, `lookupName`, `sampleOrderOf`, `notifySamplingOpened`, `assertInviteManager`, `ncmLabel`, `erpReadiness`, `sameItem`, `sankhyaItemId`, `tableChanges`, `titleTypeNames`, `partnersByCode`, `isGpBook`, `gpOfferPending`, `distinctProductsByGroup`, `matchesFilter`, `REQUIREMENT_STEP_KEYS`, `QUOTE_PARTY_TYPES`, `isActionKey`, `NO_EXCEPTIONS`, `emailKey`, `evidenceField`, `memorialColumn`, `materialName`, `SUPPLIER_SHEET_FIELDS`, `STICKY_FIRST`, `rgbText`, `abc`, `mix`, `VARIATION_MAX`, `TRAINING_WATCHED_PERCENT`, `SUPPLIER_REQUEST_SLA_DEFAULT`, `sourceLabel`.
- `void artMaterial` em `preparationApprovals` (`src/lib/purchase-lanes.ts:401-409`).
- Recomendação: remover em um PR só de limpeza; os testes que só exercitam o código morto (ex.: `orderFromStrategy`, Die Cut, gates) saem junto.

### B5. Ação "Aprovar o material de arte (Comprador)" sem efeito

- **O que é.** `approve.buyer` só servia à aprovação `approval_art_material`, que não nasce mais (05/12) e está em `RETIRED_ART_KEYS`. Continua oferecida em Funções e acessos.
- **Recomendação.** Remover já: pôr `approve.buyer` em `RETIRED_ACTIONS` (some da tela, fica gravada).
- **Evidência.** `src/lib/auth/permission-modules.ts:65`, `:128-133`; `src/lib/auth/function-access.ts:78`, `:203`; `src/lib/purchase-lanes.ts:360-366`.

### B6. Configurações sem efeito ou constantes

- `sankhyaMode` (0 usos), `reviewOnZeroPrice` (0 usos), `inspectionExtendedChecks` (passado ao contexto e ninguém lê), `autoReplenishmentByStock` (só um aviso na Reposição), `paymentMode`/`whatsappMode`/`emailMode` (só exibidos), `purchaseArtReviewSlaDays` (prazo da validação da arte, que saiu), `weightTolerancePercent` (só a inspeção cega antiga e a ficha do fornecedor).
- Situação: APOSENTADO-INERTE. Recomendação: remover já as que têm 0 uso (`sankhyaMode`, `reviewOnZeroPrice`, `inspectionExtendedChecks`); as que aparecem na tela, perguntar ao dono junto com M7.
- Evidência: `src/lib/settings.ts:19-460`.

### B7. Regras de Processos que nunca disparam

- Os eventos `stage:*` (o motor não dispara desde a fase 5d) e `request:*` (só `request:CANCELLED` é emitido) continuam no editor; as padrão `request:WAITING_DOWN_PAYMENT → cotação 1002` e `request:ORDERED → pre-order 1100` nunca rodam, mas `saveProcessRules` ainda tira delas a `topQuote` da Integração.
- Situação: APOSENTADO-INERTE. Recomendação: remover do editor depois de conferir as regras gravadas (P1).
- Evidência: `src/lib/process-rules.ts:52-60`, `:170-200`; `src/lib/services/process-engine.ts:35-70`; os emissores: `order-cancel.ts:231`, `order-signature.ts:769`, `milestone-events.ts:89`, `requests.ts:939`, `order-invoicing.ts:38`.

### B8. Inspeção cega e peso declarado da Preparação (fluxo antigo)

- `compareInspection`, `inspection_results`, `checkWeightDivergence`, `inspection-report.ts` só são acionados por itens aposentados (`weight_measured`, medidas da inspeção cega) e pela ficha de compra antiga.
- Situação: APOSENTADO-INERTE para pedidos novos; COMPAT para pedidos antigos com esses itens. Recomendação: remover depois de conferir que não há pedido aberto com esses itens obrigatórios (`select "orderId", key from requirements where key in ('weight_measured','gross_weight_measured','length_measured','width_measured','height_measured','master_box_measured','inner_box_measured','master_box_cbm_measured','material_found','color_found') and status <> 'done' and required is not false;`).
- Evidência: `src/lib/workflow/engine.ts:629-636`, `:1070-1135`; `src/lib/services/inspection.ts:258-400`.

### B9. Tabelas e dados sem uso

- `supplier_lines` (vazia em produção desde 03/12, 0 uso), `payment_plans` (0 leitura; só as cópias nos pedidos), `purchase_schedules` (a programação de compra antiga: nenhuma criação desde que as ações ficaram sem tela), `stages` e colunas da fase 5f (`requirements.stageId`, `orders.currentStageId`, `orders.cancelStageKey`, `inspection_results.stageId`, `settings.stageDueDays`), colunas antigas de regras em `product_lines` (a família manda desde 03/12).
- Situação: APOSENTADO-INERTE. Recomendação: remover só com o "ok" do dono e cópia de segurança (é apagar dado; P12).
- Evidência: `src/lib/services/product-families.ts:79`; `src/lib/db/schema.ts:4908-4913`, `:8336-8342`, `:8727`; `src/lib/services/customer-payment.ts:66-74`; `src/app/app/actions.ts:559-573`; `src/lib/family-rules.ts:10-17`; docs/MILESTONES.md, tabela "Para a 5f".

### B10. Sourcing em espera

- `sourcingEnabled: false` desde 10/11: a solicitação de produto fora do catálogo nasce `sourcing_demand` sem item de Sourcing nem pendência; telas abrem pelo endereço.
- Situação: APOSENTADO-INERTE por chave. Recomendação: perguntar ao dono (P14) se é "em espera" ou "saiu".
- Evidência: `src/lib/settings.ts:21-28`; `src/lib/services/requests.ts:610-640`; `src/lib/services/tasks.ts:1292-1320`; `src/lib/nav.ts:121-128`, `:256`.

### B11. Textos de módulos que saíram

- `src/i18n/modules/rfq.ts`, `rfq-standby.ts`, `quote-sheet.ts`, `packaging-brief.ts` (715 linhas) continuam no índice, embora docs/QUOTE_FLOW.md diga que os grupos foram limpos em 15/11. Ex.: `nav.rfq` não tem uso.
- Situação: DUPLICADO-SEM-CONFLITO. Recomendação: remover as chaves sem uso (conferir as montadas por código, como `pricing.error.${code}`).

---

## 4. Compatibilidade que deve ficar (por enquanto)

| O que                                                                                                                                                                                                                                                                                                                                            | Por quê                                                                                                                                                                                                                                                                                                                                                                    | Evidência                                                                                                                                                                                                                                                                                                                |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Pedido clássico (fluxo sem `supplier_request`): modelos de etapa antigos, `LEGACY_MILESTONE_ORDER`, ficha de compra (`purchase_sheets`, `/app/orders/<id>/purchase-sheet`, tarefa "Fazer a programação de compra"), validações da Preparação, arte do pedido inteiro, adaptador genérico do Sankhya (TOP 1101 de `DEFAULT_SANKHYA_ERP.topOrder`) | Hoje só os pedidos `snk-` ocultos (e eventuais pedidos antigos do portal) usam. Todo pedido novo do portal nasce `supplier_request`. Sai inteiro se os `snk-` não voltarem como fluxo do portal (P13). **A confirmar**: `select count(*) from orders where (flow is null or flow <> 'supplier_request') and id not like 'snk-%' and status not in ('CLOSED','CANCELLED');` | `src/lib/workflow/templates.ts:345-480`; `src/lib/milestones.ts:271-279`, `:313-327`; `src/lib/services/order-milestones.ts:812-816`; `src/lib/services/tasks.ts:2095-2135`; `src/lib/integrations/sankhya.ts:30-99`; `src/lib/integrations/sankhya-settings.ts:316-334`; `src/lib/integrations/sankhya-sync.ts:473-478` |
| Arte antiga (`RETIRED_ART_KEYS`, `isRetiredArtReview`) + `adoptAllArtLanes` no job diário                                                                                                                                                                                                                                                        | Pedidos abertos com a arte do pedido inteiro ou a validação antiga                                                                                                                                                                                                                                                                                                         | `src/lib/purchase-lanes.ts:209-230`; `src/lib/services/art-lanes.ts`; `src/lib/services/reminders-job.ts:119-120`                                                                                                                                                                                                        |
| `moq_confirmed` fechado pelo portal                                                                                                                                                                                                                                                                                                              | Pedidos de antes de 17/12 (com `orderRecheckMoqLeadTime` ligado, o portal deixa de fechar e o item segura a Embalagem: avisar o dono se ele pensa em ligar)                                                                                                                                                                                                                | `src/lib/services/purchase-gates.ts:113`, `:335-372`                                                                                                                                                                                                                                                                     |
| Pedido de amostras dentro do contrato (`SAMPLE_ORDER_KEY`) e `adoptSampleOrder`                                                                                                                                                                                                                                                                  | Pedidos de antes de 17/12                                                                                                                                                                                                                                                                                                                                                  | `src/lib/workflow/templates.ts:396-410`; `src/lib/services/purchase-rounds.ts:739-779`                                                                                                                                                                                                                                   |
| Pagamento antigo ao fornecedor (`LEGACY_PAYMENT_KEYS`)                                                                                                                                                                                                                                                                                           | Pedidos pagos pela etapa antiga (provavelmente nenhum depois das limpezas: a confirmar)                                                                                                                                                                                                                                                                                    | `src/lib/services/supplier-terms.ts:187-236`                                                                                                                                                                                                                                                                             |
| Conversas antigas por empresa (só leitura)                                                                                                                                                                                                                                                                                                       | Histórico de antes de 18/11                                                                                                                                                                                                                                                                                                                                                | `src/lib/services/messages.ts:142-175`, `:346-370`, `:660-700`                                                                                                                                                                                                                                                           |
| Cópia da forma de pagamento no pedido (`OrderPaymentPlan.planId` de `payment_plans`)                                                                                                                                                                                                                                                             | Pedidos que escolheram a forma antiga                                                                                                                                                                                                                                                                                                                                      | `src/lib/customer-payment.ts:30-45`                                                                                                                                                                                                                                                                                      |
| `LEGACY_SCREENS` / `LEGACY_ACTIONS`                                                                                                                                                                                                                                                                                                              | Funções gravadas antes de 15–16/11 sem `knownScreens`/`knownActions`. Some depois de salvar cada função de novo (migração: regravar `settings.teamFunctions` com as listas)                                                                                                                                                                                                | `src/lib/auth/function-access.ts:258-386`                                                                                                                                                                                                                                                                                |
| Grupos antigos das Pendências do fornecedor (`LEGACY_GROUPS`, `RETIRED_GROUPS`), textos antigos de aviso (`notification-view.ts`)                                                                                                                                                                                                                | Links e avisos já enviados                                                                                                                                                                                                                                                                                                                                                 | `src/lib/supplier-steps.ts:60-86`; `src/lib/notification-view.ts:24-195`                                                                                                                                                                                                                                                 |
| Endereços antigos que redirecionam (`/app/lines`, `/app/settings/payment-plans`, `/app/orders/<id>/die-cut`)                                                                                                                                                                                                                                     | Links e favoritos antigos                                                                                                                                                                                                                                                                                                                                                  | as páginas de mesmo nome                                                                                                                                                                                                                                                                                                 |
| Documentos enviados ao Sankhya como 1101/1003 entre 01/12 e 17/12                                                                                                                                                                                                                                                                                | O portal confere pela chave `WMX-…` antes de reenviar                                                                                                                                                                                                                                                                                                                      | `src/lib/inquiry-order-terms.ts:13-25`; docs/INQUIRY_ORDER.md seção 13                                                                                                                                                                                                                                                   |

---

## 5. Perguntas ao dono (em termos de negócio)

- **P1. Contrato assinado e o Sankhya.** "Quando o fornecedor assina o contrato de uma entrega que já está no Sankhya como pedido 1100, o portal deve mexer nesse pedido lá? Exemplo: a Entrega 2 do pedido 10000xxx é assinada hoje; a regra padrão de Processos manda o Sankhya passar esse 1100 para 1101. E se o pedido for cancelado no portal, o portal cancela o 1100 no Sankhya sozinho ou só avisa para alguém cancelar?" (Recomendação: não mexer; só avisar.)
- **P2. Tela "Histórico em espera" (go-live do histórico do Sankhya).** "Podemos tirar essa tela? Hoje, apertar o botão tira da espera também as Entregas 2 a 5 que só deveriam começar no dia delas."
- **P3. Ferramentas de teste.** "Tiramos hoje 'Limpar dados de teste', 'Limpar os cadastros do Sankhya', 'Apagar os testes do portal' e 'Criar a cópia de teste'? E desativamos os logins de demonstração (admin@wellmix.com, supplier.a@china.com e os outros), se existirem no portal?"
- **P4. Pedido falso de homologação.** "O Master control 10000023, as entregas 10000024 a 10000028 e as amostras 10000029 a 10000038 (cópia do 10000007, com produtos [TESTE]) podem ser apagados antes de o fornecedor entrar? Eles aparecem como pendência real para ele."
- **P5. Estratégias antigas 'comprar do fornecedor da última compra'.** "As estratégias antigas que ficaram aprovadas sem pedido podem ser encerradas, com as encomendas voltando para a fila da Estratégia (para virar cotação)?"
- **P6. Arte de pedido no bolsão.** "Enquanto nenhuma agência travou o pedido, o Designer da Wellmix pode fazer a arte (hoje a tarefa aparece para ele)? E se o pedido tem um designer da Wellmix escolhido, a agência que travou ainda é quem faz a arte?"
- **P7. Reposição vinda do Sankhya.** "Desde 15/12 as Pre-orders novas do Sankhya não entram na Reposição e as reprovadas lá continuam abertas aqui. Está certo esperar o de-para da situação nova? Quando ele sai?"
- **P8. Briefing da arte.** "Além do briefing da Seleção, o passo do pedido ainda tem o campo 'Pedido à agência'. Fica (para um recado do pedido) ou sai?"
- **P9. Preço máximo de compra.** "Na negociação, o preço de venda vem da cotação V2 e o 'preço máximo de compra' ainda vem da conta antiga (Superplan inversa). Existe a volta da V2 com o técnico, ou seguimos assim?"
- **P10. Travas de compliance e RADAR nas Configurações.** "Essas duas chaves não fazem mais nada desde que o pedido nasce pela Consulta. Tiramos da tela, ou o pedido de compra deve voltar a abrir revisão quando o produto não tem certificação válida?"
- **P11. E-mail.** "Para o uso de hoje, os avisos vão só pelo sino do portal (nada por e-mail nem WhatsApp). Há um provedor de e-mail previsto? Enquanto não houver, paramos de gravar as cópias 'simuladas' de cada aviso?"
- **P12. Limpeza no banco.** "Podemos apagar, com cópia de segurança, o que ficou sem uso: as etapas antigas dos pedidos (fase 5f), os vínculos antigos fornecedor × linha (vazios), as formas de pagamento antigas e a programação de compra antiga; e desligar de vez o Appwrite?"
- **P13. Pedidos antigos do Sankhya (cerca de 6 mil, ocultos desde 15/12).** "Eles voltam ao portal quando o de-para ficar pronto, ou podem ser apagados (com cópia)? Se não voltam como pedidos trabalhados no portal, o fluxo antigo de pedido (ficha de compra, arte do pedido inteiro) sai junto."
- **P14. Sourcing.** "O Sourcing (visitas e itens encontrados na China) está 'em espera' ou saiu? Se saiu, as telas e o pedido 'produto fora do catálogo → sourcing' saem."

---

## 6. Limitações

- Nenhuma consulta ao banco de produção nem às variáveis da Vercel: os números e os estados marcados "a confirmar" precisam do SQL indicado.
- Telas, layouts e menu ficaram fora do escopo, salvo onde a lógica leva o usuário a uma tela morta.
- A lista de exportações sem uso (B4) foi feita por índice de identificadores; um nome montado em texto (ex.: chave de tradução) pode ter escapado: conferir no PR com `npm run typecheck` e os testes.
- `src/lib/services/inspection-split.ts` (de hoje) não foi auditado a fundo; só o uso de `held` (A2) entrou aqui.
