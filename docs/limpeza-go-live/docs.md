> Levantamento de 21/12/2026 (Documentação e regras), feito só lendo o código no commit 72f1f21 (antes da limpeza). Os números de linha valem para esse commit. Resumo, decisões e o que já saiu: docs/LIMPEZA_GO_LIVE.md.

# Auditoria das regras e da documentação do portal Wellmix (21/12/2026)

Escopo: `CLAUDE.md`, `AGENTS.md`, `README.md`, `PERFORMANCE_AUDIT.md` e os 90 arquivos de `docs/*.md` (~17,1 mil linhas), com uma olhada rápida em `docs/videos/` e no código só para confirmar se uma regra escrita ainda vale. Somente leitura: nada foi editado nem commitado.

Convenção: `arquivo:linha`. As citações são literais (cortadas com "…").

---

## 0. Resumo executivo

1. A regra "evolução aditiva (não remover telas, rotas, campos ou dados)" está em 2 lugares do `CLAUDE.md` e se repete em mais 8 documentos. Ela mistura quatro coisas diferentes: dados, telas, código e colunas. Na prática virou "o antigo sai da tela e fica no código": itens aposentados filtrados por `isRetired*`/`RETIRED_*`, duas ordens de marcos, telas sem entrada, textos e código de funções que já saíram, e código deixado "para uma limpeza seguinte". O próprio dono já reclamou disso (`docs/ARTWORK.md:9`: "como pode fazer um processo novo, tela nova e ainda existir um processo antigo?! A empresa é uma só!").
2. O marcador "vale por cima" aparece em **79 linhas** (12 delas no `CLAUDE.md`). Ele vem empilhado: seções marcadas "vale por cima" que já foram superadas por outra também marcada "vale por cima" (`docs/ARTWORK.md:3` e `:39`, `docs/SAMPLE_ORDER.md:3`). O texto antigo continua escrito como se valesse, no mesmo documento ou em outro.
3. Achei **20 conflitos** que levam a construir a coisa errada. Os mais perigosos:
   - a ordem do pedido de compra (contrato antes da Embalagem; aprovações e validação da arte retiradas) continua errada nos documentos de referência (`PURCHASE_ORDER.md` 1a, `MILESTONES.md`, `ORDER_SIGNATURE.md` 2c);
   - as TOPs do Sankhya: o `CLAUDE.md` diz 1101 e 1003 numa linha e 1100 em outra;
   - a agência designada pela Wellmix × o bolsão das agências;
   - a carga dos pedidos do Sankhya, que está pausada mas aparece como ativa;
   - o pedido direto da Estratégia, que saiu da tela mas está em 10 lugares e ainda no código.
4. Os documentos que o `CLAUDE.md` manda ler **primeiro** (`SCOPE.md`, `WORKFLOW.md`, `OPEN_DECISIONS.md`, `APPWRITE.md`, `AMBIENTE.md`) estão entre os mais desatualizados: falam de RFQ, de sinal do cliente, do fornecedor aprovando a arte, do Appwrite como banco e de "Supabase não utilizado".
5. O `CLAUDE.md` tem 132 linhas e ~48 KB. 87 delas são bullets de índice com histórico de decisões. Há conflitos internos (linhas 42 × 44 × 47, 14 × 62, 58 × 42, 69/71 × 24/89, 88 × 47, 52 × 53) e nenhum glossário dos nomes atuais. A tela que o `CLAUDE.md` chama de "Consulta" se chama **Pre-order** desde 16/12 (`QUOTATION.md:168`), e isso não está no `CLAUDE.md`.

---

## 1. A política de não apagar

### 1.1 Onde está escrita (citações exatas)

| Onde                                                  | Texto                                                                                                                                                                                                        |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `CLAUDE.md:96` (Regras fixas)                         | "evolução aditiva conforme `docs/EVOLUTION_PLAN.md` (não remover telas, rotas, campos ou dados)"                                                                                                             |
| `CLAUDE.md:123` (Exceções da "Entrega sem perguntar") | "Mudança que apaga ou altera dados, telas, rotas ou campos existentes." (é motivo para parar e avisar o dono em vez de mesclar)                                                                              |
| `CLAUDE.md:107`                                       | "A migração é só aditiva, com o que falta do `supabase/schema.sql`" (publicação do esquema; esta é razoável e deve ficar)                                                                                    |
| `docs/EVOLUTION_PLAN.md:3`                            | "Regra desta etapa: **preservar → analisar → reaproveitar → complementar → integrar → testar**. Nada foi removido: telas, rotas, campos, tabelas e fluxos anteriores continuam iguais. Tudo aqui é aditivo…" |
| `docs/EVOLUTION_PLAN.md:622` (Decisões técnicas)      | "**Aditivo sempre**: `ADD` antes de `DROP/RENAME`; enums só ganham valores; nenhum registro é apagado."                                                                                                      |
| `docs/EVOLUTION_PLAN.md:642`                          | "## Recomendações futuras (não executadas por serem remoções ou mudanças de comportamento)"                                                                                                                  |
| `docs/EVOLUTION_PLAN.md:660`, `:821`, `:1951`         | "**Removido (decisão do dono, 11/11/2026, exceção autorizada à evolução aditiva)**" / "**Substituição autorizada** (exceção à evolução aditiva…)" / "**Removido (exceção autorizada à evolução aditiva)**"   |
| `docs/HANDOVER.md:51`                                 | "evolução aditiva (nada é removido: telas, rotas, campos, dados)"                                                                                                                                            |
| `docs/ACCESS.md:20` e `:85`                           | "(nada foi removido)" / "Nenhuma tela, rota, campo ou dado foi removido."                                                                                                                                    |
| `docs/FLOW_MENU.md:24`                                | "Fora ela, nenhuma tela ou rota foi removida." (falso hoje: saíram Die Cut, Linhas, Formas de pagamento, Booking antigo, Superplan…)                                                                         |
| `docs/PARTNER_TYPES.md:20`                            | "`supplier_partner` continua na lista de tipos do esquema, porque a evolução é aditiva."                                                                                                                     |
| `docs/SCOPE.md:17`                                    | "O fluxo do pedido não mudou; tudo foi acrescentado em volta dele."                                                                                                                                          |
| `docs/APPWRITE.md:45`                                 | "O banco que já a tem fica como está (a publicação só acrescenta); apagá-la é decisão do dono." (tabela `bookings`)                                                                                          |
| `AGENTS.md`                                           | Não tem a regra (só o aviso do Next.js).                                                                                                                                                                     |

### 1.2 O que diz, ao pé da letra

- "Não remover telas, rotas, campos ou dados" põe **na mesma frase** coisas que pedem cuidados diferentes:
  - dados de produção, que de fato não podem sumir sem cópia;
  - telas e rotas, que deveriam ser **trocadas**;
  - campos, que é ambíguo: campo da tela ou coluna do banco?
- Junto com a exceção da linha 123 (apagar ou alterar tela, rota ou campo = parar e avisar o dono), a regra tornou a remoção cara para quem programa. O caminho mais barato passou a ser **esconder**: tirar do menu, filtrar da tela e manter no código.
- O `EVOLUTION_PLAN.md` nasceu como regra "desta etapa" (a Prioridade Agora, de outubro/novembro). Virou regra permanente por estar citado nas "Regras fixas". As remoções que o dono pediu passaram a ser registradas como "exceção autorizada", o que reforça a leitura de que remover é a exceção.

### 1.3 Como foi aplicada (evidências)

**Padrão A: "sai da tela, fica no código" (filtros de aposentado).**

- `RETIRED_ACTIONS`: ações `approval.*` e `dumping.release` "continuam listadas … sem efeito" (`QUOTE_FLOW.md:20`, `ACCESS.md:157`).
- `RETIRED_INSPECTION_KEYS` e `isRetiredInspectionItem` (`INSPECTION_SHEET.md:274`, `:428`).
- `RETIRED_ART_KEYS` (`ARTWORK.md:13`).
- `isRetiredArtReview` (`FLOW_MENU.md:599`).
- `isRetiredPreProductionApproval` (`PRODUCTION.md:75`).
- Passos `samples_brazil`/`samples_china` "não valem mais … Nada é apagado" (`SAMPLE_FLOW.md:113`).
- Em todos os casos, o item pendente do caminho antigo deixa de ser obrigatório e é filtrado das telas. Os "adotadores" (`adoptArtLanes`, `adoptInspectionSheet`, `adoptSamplePickupLanesFor`) rodam a cada abertura de tela ou no job diário, sem prazo para acabar.

**Padrão B: duas regras para a mesma coisa.**

- Duas ordens de marcos:
  - `CONTRACT_FIRST_DEPS` para o pedido de compra;
  - `LEGACY_MILESTONE_ORDER` "o clássico e a carga do Sankhya" (`FLOW_MENU.md:575`). A carga está oculta desde 15/12, e nenhum caminho atual cria pedido "clássico" (`INQUIRY_ORDER.md:178-186` lista os caminhos que criam pedido).
- Duas listas de telas e ações por data de gravação da função: `LEGACY_SCREENS`, `LEGACY_ACTIONS`, `knownScreens` (`REQUEST_SCREENS.md:67`, `PURCHASE_DEMAND.md:80`).
- O tipo `supplier_partner` vale como `trading` (`PARTNER_TYPES.md:20`).
- A chave de tela `quotes` mantida "porque renomear apagaria o que está gravado nas funções" (`QUOTE_FLOW.md:20`).

**Padrão C: código deixado "para uma limpeza seguinte".**

- `INQUIRY_ORDER.md:188`: "Ficou no código, sem entrada na tela, para sair numa limpeza seguinte: `createDirectPurchaseOrder` e `orderFromStrategy`…". Os dois ainda existem (`src/lib/services/purchase-order.ts`, `purchase-strategy.ts`).
- `INQUIRY_ORDER.md:186`: "Importação antiga do Sankhya (`sankhya-import`) … a conferir com o dono se ainda é usada".
- `MILESTONES.md:262-270`: a fase 5f (apagar a tabela `stages` e as colunas antigas) está planejada e não foi feita. Aqui o processo foi o certo (com cópia e o "ok" do dono); só não foi concluído.

**Padrão D: rotas antigas.**

- Algumas viraram redirecionamento de poucas linhas, que é o padrão certo: `/app/lines` → Famílias; `/app/orders/[id]/die-cut` → passo Embalagem; `/app/settings/payment-plans` → Condições.
- Outras ficaram como tela inteira sem entrada: `/app/booking/invite/[itemId]` (285 linhas). Desde 26/11 a Seleção não leva mais a ela (`BOOKING_INVITES.md:8`).
- Telas fora do menu de todos (`MENU_HIDDEN`): Solicitações do cliente, Sourcing, Marketing, Pós-venda, Histórico comercial (`ARQUITETURA.md:105`) e Revisão (`FLOW_MENU.md:14`).

**Padrão E: textos e configurações de funções que já saíram** (conferido no código).

- Módulos i18n: `packaging-brief.ts` (715 linhas; o briefing de embalagem saiu em 11/11), `rfq.ts`, `rfq-standby.ts`, `quote-flow.ts`, `die-cut-step.ts`, `sourcing-standby.ts`.
- Configurações `packagingBriefAt`, `packagingBriefRequired`, `quotationExpirationDays` e `downPaymentPercent`: continuam documentadas como vigentes (`OPEN_DECISIONS.md:11-22`).
- `orderTerms.originPort`: "ficou só no tipo, para as gravadas nesse intervalo" (`CLAUDE.md:71`), depois de uma mudança desfeita no mesmo dia.
- Regras de Processos de "Etapa antiga — sem efeito", esperando o dono trocar uma a uma (`PROCESSES.md:12`, `:22`).

**Padrão F: o Appwrite parado e a infra dele no ar.**

- `appwrite.config.json` e scripts `appwrite:*` no `package.json`.
- Workflows `appwrite-schema.yml` e `appwrite-admin-login.yml` (só manuais).
- Skills Appwrite citadas como obrigatórias (`CLAUDE.md:94`).
- Regra do SDK `TablesDB` (`CLAUDE.md:96`).

**Padrão G: documentação.**

- Nada é tirado; o novo entra por cima, com "vale por cima", "saiu", "histórico" e, às vezes, texto riscado (`PRODUCT_REGISTRATION.md:306`, `:398`).
- Afirmações de que "nada foi removido" ficaram falsas (tabela 1.1).

**Contra-evidências: dados foram apagados, com e sem cópia.**

- Com cópia: limpeza do go-live (`GO_LIVE.md:106-120`, esquema `backup_golive_20261202`) e parceiros de teste (`CLAUDE.md:89`, `backup_partners_20261203`).
- Sem cópia mencionada:
  - dados do Superplan (`BOOKING.md:319`);
  - cópias de venda `saleHeaders/Items/Links` (`CLAUDE.md:89`);
  - pedido #10000003 desfeito: "o pedido, o item, as 36 pendências … foram apagados" (`INQUIRY_ORDER.md:168`);
  - 34.332 avisos (`GO_LIVE.md:111`).
- Ou seja, a regra **não protegeu os dados de modo uniforme**: às vezes com cópia, às vezes sem. Ao mesmo tempo, impediu a remoção do código e das telas. É o contrário do que se quer.

**O que o dono disse quando viu o resultado** (indica a intenção dele):

- `ARTWORK.md:9`: "como pode fazer um processo novo, tela nova e ainda existir um processo antigo?! A empresa é uma só!"
- `INQUIRY_ORDER.md:172`: "caminho antigo ou alternativo sai do sistema."
- `FLOW_MENU.md:320`: "(…/die-cut) que deve ser removida definitivamente do portal".
- `INSPECTION_SHEET.md:391`: "pediu para **não manter nada do que havia**".

### 1.4 Proposta de política nova (para o dono decidir; não é decisão)

> **Política de mudanças: um caminho só, dados preservados** (proposta, 21/12/2026; substituiria "evolução aditiva" no `CLAUDE.md:96` e o item 3 das Exceções em `CLAUDE.md:123`)
>
> **Princípio.** O portal tem um caminho só para cada coisa. Quando o dono troca uma tela, um passo ou uma regra, o novo entra e o antigo sai **na mesma entrega**: da tela, do menu, das Pendências, dos avisos, do código, dos textos e da documentação. O que se preserva são os **dados e o histórico**, não o caminho antigo.
>
> **1. Dados de produção** (registros, arquivos, histórico, auditoria)
>
> - Nunca apagar nem reescrever em massa sem as três coisas:
>   - **cópia antes** (esquema `backup_<assunto>_<aaaammdd>` no Supabase ou exportação);
>   - o **"sim" do dono para aquela operação**, com a contagem do que vai sair;
>   - **registro** na Auditoria e no documento do assunto (o que saiu, quantos, onde está a cópia).
> - O que já aconteceu (pedido, aprovação, assinatura, envio ao Sankhya) continua visível como histórico e não volta a ser pendência.
> - Dados de teste (cópias "só no portal", pedidos de homologação) saem pelo mesmo rito, com a lista dos números.
> - _Exemplo em termos de negócio:_ "apagar os 16 pedidos de homologação 10000023 a 10000038" = cópia, contagem e sim do dono, como foi feito na limpeza do go-live de 02/12.
>
> **2. Telas e rotas substituídas**
>
> - A tela nova entra e a antiga **sai**: página, ações, textos nas três línguas, item de menu, contadores, Pendências, avisos e testes.
> - O endereço antigo vira só um **redirecionamento** para a tela nova, para os links de avisos e e-mails já enviados. Ele fica 90 dias e depois sai, ou fica de vez quando o dono disser que clientes ou fornecedores guardam aquele link.
> - **Tela sem entrada não existe:** se nenhum menu, botão ou aviso leva a ela, ela ganha entrada ou sai.
> - Tirar do menu (`MENU_HIDDEN`) só vale para tela **ainda não lançada**, com o motivo e a previsão. Não é o jeito de aposentar.
> - _Exemplo:_ o quadro Die Cut saiu e o endereço dele virou um redirecionamento para a Embalagem: certo. O convite de book concorrente perdeu a entrada em 26/11 e a tela continua inteira: pela regra nova, ou volta a ter entrada ou sai.
>
> **3. Código de caminho aposentado** (regra, passo, item, aprovação, ação, botão)
>
> - Sai na mesma entrega que traz o substituto. **Não ficam duas regras para a mesma coisa** (duas ordens de marcos, duas formas de aprovar a arte).
> - Exceção: o código necessário para **mostrar registros antigos** (um pedido antigo, um item concluído com a chave antiga). Esse código fica isolado e marcado "lê registros de antes de dd/mm; sai até dd/mm", com prazo de até 60 dias ou até a migração dos registros abertos.
> - Os itens pendentes do caminho antigo nos pedidos abertos são **migrados uma vez**, por rotina com relatório e o sim do dono. Não ficam sendo "adotados" a cada abertura de tela.
> - Ações e telas aposentadas saem da lista de permissões depois de limpas das funções gravadas, com a prévia de quem ganha e quem perde acesso.
> - _Exemplo:_ o pedido direto da Estratégia saiu da tela em 01/12, e o código ficou "para uma limpeza seguinte". Pela regra nova, teria saído em 01/12.
>
> **4. Campos e colunas do banco**
>
> - Coluna sem uso **sai do código** (tipos, telas, ações, leituras) na mesma entrega e **fica no banco** até a limpeza.
> - Apagar coluna ou tabela (`DROP`) só numa entrega própria de limpeza do banco, com cópia, contagem e o sim do dono, como a fase 5f dos marcos (`MILESTONES.md:262`).
> - A publicação do esquema no dia a dia continua só aditiva: coluna nova sempre opcional, como hoje (`CLAUDE.md:107`).
> - Valor de enum sem uso: sai do código e fica no banco até a limpeza.
>
> **5. Documentação**
>
> - Cada documento começa pela **Regra vigente** e termina com o **Histórico**.
> - Quando uma decisão substitui outra, a regra vigente é **reescrita** e o texto antigo vai para o Histórico, com a data e o que mudou. Não se acumula "vale por cima" no meio do texto.
> - O `CLAUDE.md` traz só as regras fixas, o glossário dos nomes e o índice. Não traz histórico.
> - O documento de assunto que saiu do portal vai para `docs/historico/`.
>
> **6. Quando parar e pedir o sim do dono** (no lugar de `CLAUDE.md:123`, terceiro item)
>
> - **Pede o sim antes de mesclar:**
>   - apagar ou reescrever dados de produção;
>   - apagar coluna ou tabela;
>   - tirar tela, passo ou regra que o dono **não** mandou tirar.
> - **Não precisa parar:** tirar a tela, o código e os textos antigos que o próprio dono mandou substituir (a decisão dele já é o sim). O PR lista o que saiu.

Perguntas que a proposta deixa para o dono:

- os prazos (90 dias para o redirecionamento, 60 dias para a leitura antiga);
- se quer aprovar cada limpeza do banco ou uma por mês;
- se o "sim" pode vir por mensagem ou só na tela do PR.

### 1.5 Onde o texto teria de mudar, se a proposta for aceita

- `CLAUDE.md:96`, `:123`.
- `docs/EVOLUTION_PLAN.md:3`, `:622`, `:642`, e os rótulos "exceção autorizada" em `:660`, `:821`, `:1951`.
- `docs/HANDOVER.md:51`, `docs/ACCESS.md:20` e `:85`, `docs/FLOW_MENU.md:24`, `docs/PARTNER_TYPES.md:20`, `docs/SCOPE.md:17`, `docs/APPWRITE.md:29` e `:45`.

---

## 2. Regras superadas e conflitos (do mais perigoso ao menos)

Formato de cada conflito: regra antiga (onde, citação curta) → regra nova (onde) → risco → reescrever?

### 2.1 Ordem do pedido de compra: contrato antes da Embalagem, aprovações retiradas, sem validação da arte — **reescrever**

- **Antigo:**
  - `PURCHASE_ORDER.md:38-62` (seção 1a, diagrama e tabela): o "Contrato" depende das raias e da arte validada; aparecem "Validação da arte | Operador responsável" e a "Assinatura da Wellmix … raias concluídas **e** pedido de amostras definido".
  - `PURCHASE_ORDER.md:63`: "o Comprador o material de arte (Preparação) … o Planner a pré-produção (Inspeção)".
  - `MILESTONES.md:31-38`: "Contrato | Pedido novo, Certificação, Arte".
  - `MILESTONES.md:272-288`: tabela das aprovações com `approval_art_material` (Comprador) e `approval_pre_production` (Planner).
  - `MILESTONES.md:189`, `:292`: "Arte … só com o Material de arte inteiro concluído … e a aprovação do Comprador".
  - `ORDER_SIGNATURE.md:113-127` (2c): "a assinatura vem depois da arte e do selo".
  - `ARTWORK.md:15`: "o 'Enviar para assinatura' pede a arte de todos os produtos".
  - `ARTWORK.md:11`, `:39-41` ("vale por cima"): "o **Marketing da Wellmix** aprova".
  - `FLOW_MENU.md:393` e `:411`: "Wellmix (Marketing): aprova ou devolve".
  - `WORKFLOW.md:27`, `:30`, `:54-60`: o fornecedor aprova a arte; a assinatura vem depois da arte.
  - `DESKS.md:14`: "Marketing | Artes a validar".
  - `SCOPE.md:26`: "aprova a arte".
- **Vigente:**
  - `FLOW_MENU.md:571-589` (17/12): 1 Pedido novo, 2 Contrato, 3 Certificação, 4 Embalagem, 5 Sinal, 6 Artwork pronto "sem revisão nem validação da Wellmix", 7 Pré-produção.
  - `FLOW_MENU.md:599` (18/12): "Não existe mais validação da arte pela Wellmix".
  - `ARTWORK.md:13` (05/12): saiu `approval_art_material`.
  - `PRODUCTION.md:71-75` (18/12): saiu `approval_pre_production`.
  - `CLAUDE.md:60`.
- **Risco:** os documentos "de referência" (Pedido de compra, Marcos, Assinatura) descrevem outra ordem. Quem criar um passo novo ou um aviso vai encaixá-lo na ordem errada ou recriar aprovações.

### 2.2 TOP do pedido de importação (1101 → 1100) e da amostra (1003 → 1100 com A) — **reescrever (ERP real)**

- **Antigo:**
  - `CLAUDE.md:42`: "nasce como 1101 … na TOP 1101 … pedido de amostras como filho na TOP 1003 … TOP 1101 definitivo".
  - `CLAUDE.md:47`: "amostra na 1003".
  - `INQUIRY_ORDER.md:77`: "o pedido nasce como **1101**".
  - `INQUIRY_ORDER.md:130`, `:143`; `:219`: "**TOP 1101, definitivo.**"
  - `INQUIRY_ORDER.md:205`, `:220`.
  - `INQUIRY_ORDER.md:235` e `:294`: "a conferência olha as TOPs 1101 e 1003".
  - `INQUIRY_ORDER.md:315` (seção 15, a própria "vale por cima"): "a amostra segue na TOP 1003".
  - `SANKHYA_INTEGRACAO.md:282`: "`CACSP.incluirNota` na 1101".
  - `SANKHYA.md:222`: "pedido de importação (1101)".
- **Vigente:**
  - `INQUIRY_ORDER.md:308-321` (15/12, pedido na 1100).
  - `SAMPLE_ORDER.md:63` (17/12): "a TOP 1003 não é mais usada".
  - `CLAUDE.md:44`.
  - Código: `src/lib/inquiry-order-terms.ts:17` (`top: 1100`) e `:21-22` ("De 02/12 a 17/12/2026 era a 1003").
- **Risco:** o `CLAUDE.md` se contradiz em três linhas. Quem mexer no envio ao Sankhya pode "corrigir" para 1101 ou 1003 e criar notas erradas no ERP, ou duplicadas, porque a conferência de duplicidade olha as TOPs.

### 2.3 Agência designada pela Wellmix × bolsão das agências — **reescrever**

- **Antigo:**
  - `CLAUDE.md:62`: "com o atalho para designar a agência no pedido sem ela (`orderPartnersHref`)".
  - `FLOW_MENU.md:410`: "Sem agência no pedido … designe em Parceiros do pedido".
  - `ARTWORK.md:5`: "ganha o atalho para designá-la em Parceiros do pedido".
  - `ARTWORK.md:15`: "trocar a agência no pedido passa a arte…".
  - `PARTNER_FAMILIES.md:182`: "o pedido novo herda a agência da família do grupo".
  - `ACCESS.md:264`: "O pedido novo herda a agência da linha".
  - `PURCHASE_ORDER.md:28`: "Quando há uma só agência e uma só certificadora ativas, elas são designadas sozinhas".
  - `OPEN_DECISIONS.md:47`: "exatamente um parceiro ativo de cada tipo, é designado automaticamente".
  - `WORKFLOW.md:56-68`.
  - `CLAUDE.md:77` e `:89`: "a agência de arte … ficam na família".
  - `ARTWORK.md:35-36` ("Sem agência no pedido, o aviso pede para designá-la").
- **Vigente:** `AGENCY_POOL.md:3-7` (18/12) e `CLAUDE.md:14`.
- **Risco:** reintroduzir o botão "designe a agência", herdar a agência pela família ou mostrar avisos errados.

### 2.4 Carga dos pedidos do Sankhya: pausada e oculta — **reescrever**

- **Antigo:**
  - `CLAUDE.md:88`: "Rodada diária … depois os pedidos em três fases: copiar as views…, refazer o ensaio… e carregar os pedidos".
  - `SANKHYA_INTEGRACAO.md:556` em diante (seção 9.6, que está **depois** da 9.8 que a supera).
  - `GO_LIVE.md:125-131`: "conferir a carga diária dos pedidos do Sankhya … hoje são 513 abertos".
  - `REMINDERS.md`, seção 4.
  - `CLAUDE.md:57`: Reposição vinda do Sankhya, descrita como viva.
  - `SANKHYA.md:88`, `:195` (TOP → etapa); `WORKFLOW.md:148`.
- **Vigente:** `SANKHYA_INTEGRACAO.md:538-547` (15/12): os pedidos `snk-…` ficam ocultos, a carga não roda e as `snk-r…` ficam como a última carga as deixou. Também `CLAUDE.md:47`.
- **Risco:** "consertar" a rodada dos pedidos, abrir a fase Pedido do go-live pensando que a carga está ativa, ou prometer ao usuário dados de reposição atualizados.

### 2.5 Pedido de compra direto da Estratégia — **reescrever e tirar o código**

- **Antigo:**
  - `CLAUDE.md:58`: "…ou o pedido direto, resumo e resultado…"; "'Gerar pedido de compra' num painel".
  - `PURCHASE_ORDER.md:32-34` (seção 1b).
  - `OPEN_DECISIONS.md:72`: "'Fornecedor da última compra' gera o pedido de compra direto".
  - `TURNS.md:40-41`.
  - `PURCHASE_DEMAND.md:91`, `:130` (D3), `:438`: "continua na Estratégia para a reposição".
  - `INQUIRY_ORDER.md:160`: "segue com o seu painel próprio".
  - `FLOW_MENU.md:107-108`, `MILESTONES.md:343`, `ORDER_LEVEL_LISTS.md:137`, `LINHA_DE_VISAO.md:154`.
- **Vigente:** `INQUIRY_ORDER.md:170-188` (01/12, "Um caminho só"), o aviso no topo de `PURCHASE_DEMAND.md:3` e `CLAUDE.md:42`.
- **Risco:** o `CLAUDE.md` descreve as duas coisas. O código (`createDirectPurchaseOrder`, `orderFromStrategy`) continua lá. Um agente pode "religar" o painel.

### 2.6 Inspeção: seções 1–9 × seção 10; vídeo da produção e declaração de conformidade — **reescrever**

- **Antigo:**
  - `INSPECTION_SHEET.md:13-388` (seções 1 a 9, ~375 linhas).
  - `PRODUCTION.md:39-48`: "fotos sem e com embalagem, foto na balança, peso medido e o **vídeo da produção** … **Declaração de conformidade**".
  - `CLAUDE.md:53`: "(pedido de compra) vídeo e declaração → Wellmix valida".
  - `CLAUDE.md:50`: "inspeção pelo mapa (vídeo, conformidade, tentativas)".
  - `OPEN_DECISIONS.md:66`.
  - `WORKFLOW.md:31`, `:152-158` (inspeção cega, fila de revisão).
- **Vigente:** `INSPECTION_SHEET.md:389-430` (20/12, "vale por cima das seções 1 a 9"; o dono pediu "não manter nada do que havia"; 10.4: o vídeo substitui o vídeo da produção e a declaração).
- **Risco:** pedir de novo ao Supplier evidências que saíram, ou travar a aprovação pela declaração.

### 2.7 Amostragem bloqueia? — **reescrever**

- **Antigo:**
  - `OPEN_DECISIONS.md:63`: "bloqueia produto e pedido de compra até a amostra aprovada".
  - `SUPPLIER_SAMPLING.md:19`: "**Bloqueia até a aprovação**".
  - `SUPPLIER_SAMPLING.md:3` (aviso de 22/11): "só vence a cotação quem tem a amostra aprovada".
  - `CLAUDE.md:36`: "só com a marca da Wellmix o fornecedor vê a amostragem e algo espera a amostra".
- **Vigente:** `SUPPLIER_SAMPLING.md:101-118` ("Necessita amostragem", desmarcada por padrão; 10/12: "Nada espera a amostra") e `PRODUCT_REGISTRATION.md:393-398`.

### 2.8 Pedido de amostras: documento à parte → filho do pai → 5 filhos — **reescrever**

- **Antigo:**
  - `SAMPLE_ORDER.md:7-24`: "**Decidir sempre**: antes de a Wellmix assinar o contrato, ela gera o pedido de amostras ou marca 'sem amostras'".
  - `OPEN_DECISIONS.md:65`; `PURCHASE_ORDER.md:59-60`.
  - `SAMPLE_FLOW.md:1-40`: 4/1 dentro do pedido, com envio por rastreio.
  - `CLAUDE.md:50`: "amostras depois da inspeção (Brasil 4 × 3 × Nm, China 1 × 3 × Nm)".
  - O aviso de `SAMPLE_ORDER.md:3` aponta para "Pedido de amostras filho do pai", que **também** foi superado no mesmo dia.
- **Vigente:** `SAMPLE_ORDER.md:68-74` (cinco pedidos Amostra e as emergenciais), `SAMPLE_FLOW.md:100-140` (18 a 21/12) e `CLAUDE.md:44`, `:45`.

### 2.9 Briefing da arte: no passo × na Seleção — **reescrever**

- **Antigo:**
  - `ARTWORK.md:5` (17/12, "vale por cima"): "com o material na mão, a vez é da Wellmix escrever o briefing".
  - `FLOW_MENU.md:408` (item 2).
  - `CLAUDE.md:62`: "com o material na mão a vez é da Wellmix escrever o briefing".
- **Vigente:** `FLOW_MENU.md:424-431` (17/12, depois), `SUPPLIER_REQUESTS.md:611`. O `CLAUDE.md:62` traz as duas versões no mesmo bullet.

### 2.10 Die Cut, pedido mínimo e foto em alta — **reescrever**

- **Antigo:**
  - `PURCHASE_ORDER.md:56`: "Faca, foto em alta, MOQ, prazo | Fornecedor (quadro Die Cut)".
  - `PURCHASE_ORDER.md:139-161` (2b, o quadro Die Cut).
  - `MILESTONES.md:35`, `:280`.
  - `TURNS.md:55`: "Material de arte (Die Cut)".
  - `INTERACOES.md:91`: "Material de arte (`/app/orders/<id>/die-cut`)" (roteiro do E2E I2).
  - `CHAT_IDENTITY.md:48`.
  - `ARQUITETURA.md:60` e `:62` (o histórico ainda ocupa um parágrafo longo).
  - `ARTWORK.md:12`: "A foto em alta … não segura a arte".
  - `FLOW_MENU.md:390`: "a foto em alta não segura (dono, 05/12)".
- **Vigente:**
  - `FLOW_MENU.md:318-324` (17/12, o quadro saiu);
  - `FLOW_MENU.md:408` (17/12, a arte espera o die cut **e** a foto em alta);
  - `FLOW_MENU.md:419` (`moq_confirmed` não nasce mais).

### 2.11 Formas de pagamento × Condições de pagamento — **reescrever**

- **Antigo:**
  - `SETTINGS.md:1`, `:11`, `:15-19`, `:39` (título e seção 2 "Formas de pagamento (Cadastros)").
  - `FLOW_MENU.md:22`: "Em Cadastros entrou também **Formas de pagamento**".
  - `GO_LIVE.md:61`: "Produtos, Clientes, Formas de pagamento, Linhas…".
  - `ORDER_TERMS.md:269`: "formas **ativas** de Configurações → Formas de pagamento do cliente (`/app/settings/payment-plans`)".
  - `CUSTOMER_PAYMENT.md:13`; `CLAUDE.md:69` ("formas configuráveis") e `:71` (11.10).
- **Vigente:** `CUSTOMER_PAYMENT.md:103-127` (seção 9, 03/12) e `CLAUDE.md:24`, `:89`.

### 2.12 Linhas × Famílias, e o termo "Linha de produto" com dois sentidos — **reescrever e criar glossário**

- **Antigo:**
  - `ARQUITETURA.md:24`, `:99`: "Cadastros: Clientes, Produtos, Linhas".
  - `ACCESS.md:41`, `:113`, `:264`; `GO_LIVE.md:61`.
  - `FLOW_MENU.md:31`, `:36`: "Linha de produto e divisão".
  - `WORKFLOW.md:28`, `:171`; `PURCHASE_ORDER.md:68` (`product_lines.requiredCertifications`); `REQUEST_SHEET.md:32`; `SLA_PANEL.md:18`, `:57`; `PURCHASE_FLOW.md:29`.
- **Vigente:** `PARTNER_FAMILIES.md:176-184` (03/12) e `CLAUDE.md:77`, `:89`.
- **Ambiguidade nova:** desde 17/12, "Linha de produto" na capa do book é o **Cód. Linha do Sankhya** (`BOOKING.md:376`, `PRODUCT_REGISTRATION.md:553`). Mas `GP_BOOK.md:20` diz "Linha de produtos (família)" e `FREIGHT_BOOKING.md:40` diz "'Linha de produto' lida como a família". Três sentidos para o mesmo termo.

### 2.13 Matriz de acesso × "Quem faz o quê" — **reescrever**

- **Antigo:** `ACCESS.md:28` (Cadastro ✓ em Booking) e `ACCESS.md:31` (Ger. produto ✓ e Planner ✓ em Cadastrar produto). Também `ACCESS.md:37`: "Embalagem (briefings)", tela que saiu em 11/11.
- **Vigente:** `PRODUCT_REGISTRATION.md:302-309` (01 e 04/12): o GP não cadastra, o Cadastro não tem o Book, o Planejamento não cadastra, o Comprador cadastra.
- **Risco:** acertar os padrões de função a partir da matriz desfaz a decisão do dono.

### 2.14 Nomes de tela que mudaram e não estão no `CLAUDE.md` — **criar glossário**

- **"Consulta" virou "Pre-order"** (`QUOTATION.md:168-174`, 16/12). O `CLAUDE.md` usa "Consulta" 9 vezes (ex.: `:11` "Fase 1: Books, Consulta"; `:36`, `:42`) e não registra a troca. O `GO_LIVE.md:48` também usa "Consulta". "Pre-order" também é a **Pre-order 1100 do Sankhya** (`PURCHASE_DEMAND.md`, Reposição). São dois sentidos.
- **Outros nomes:**
  - "Produto novo" virou "Cotação" e depois "Backlog";
  - "Entrada" virou "Compras";
  - "Encomendas" virou "Trade Sales" (o cliente segue vendo Encomendas);
  - "Vendas" virou "Comercial";
  - "Material de arte" virou "Embalagem";
  - "Arte" virou "Artwork pronto".
- **Onde os nomes antigos continuam:** `ARQUITETURA.md:91-99`, `FLOW_MENU.md:11-19` (a própria nota diz "A tabela abaixo descreve o bloco como era"), `CLAUDE.md:59` e `:63`, `GO_LIVE.md:58`, `MILESTONES.md:29` ("Os textos abaixo seguem com o nome antigo").
- **Vigente:** `FLOW_MENU.md:489-512`, `:636-640`, `QUOTATION.md:131`, `:168`.

### 2.15 RFQ, cotação antiga, sinal do cliente — **reescrever SCOPE, WORKFLOW e OPEN_DECISIONS**

- **Antigo:**
  - `SCOPE.md:9`: "SOLICITAÇÃO → RFQ → COTAÇÕES → SELEÇÃO → SINAL → PEDIDO"; também `:24-27`, `:35`.
  - `WORKFLOW.md:7-13`, `:64-79` ("Embalagem já na RFQ").
  - `OPEN_DECISIONS.md:11-15`, `:21-23` (`packagingBriefAt`, `quotationExpirationDays`, `downPaymentPercent`).
  - `ARQUITETURA.md:29`: "Solicitações e RFQ".
  - `README.md:3`; `HANDOVER.md:9`, `:70`; `PURCHASE_FLOW.md` inteiro (dumping na cotação); `CERTIFICATION.md:36`, `:42`, `:133`; `ACCESS.md:58`; `PROCESSES.md:9`; `DASHBOARDS.md:14`.
- **Vigente:** `QUOTE_FLOW.md:3-5`, `QUOTATION.md`, `PURCHASE_ORDER.md:3-9`.
- **Risco alto:** o `CLAUDE.md:7` manda ler `SCOPE.md`, `WORKFLOW.md` e `OPEN_DECISIONS.md` primeiro, como "o que o sistema faz e as regras".

### 2.16 Appwrite × Supabase — **reescrever**

- **Antigo:**
  - `AMBIENTE.md:9-10`: "Supabase | conectado, não utilizado | Decisão: um único backend (Appwrite)".
  - `AMBIENTE.md:14-15`; `ARQUITETURA.md:16-19`; `README.md:5`; `HANDOVER.md:17`, `:57-60`.
  - `CLAUDE.md:9`, `:94`, `:96` (`appwrite.config.json`, `TablesDB`, skills).
- **Vigente:** `CLAUDE.md:5`, `:105-109`; `SUPABASE.md`.

### 2.17 Pedidos filhos nascem no dia × na confirmação, em espera — **ajustar** (baixo)

- **Antigo:** `PURCHASE_ORDER.md:31` ("cada rodada nasce como pedido filho no dia combinado") e `INQUIRY_ORDER.md:157`.
- **Vigente:** `INQUIRY_ORDER.md:162-165` (seção 9, 01/12).

### 2.18 Telas que saíram da Integração Sankhya continuam descritas — **mover para o Histórico** (baixo)

- **Antigo:** `SANKHYA.md:72-200` (Carga com amostra, "explorar dados") e `SANKHYA_INTEGRACAO.md:368`, `:386`, `:637` ("Pedidos do Sankhya (ensaio)").
- **Vigente:** `SANKHYA.md:54-70` (03/12).

### 2.19 Superplan — **resíduo** (baixo)

- **Onde:** `MAPA_PROCESSO.md:43`, `:62`, `:303-304` ("B3 Estudo de viabilidade (Superplan) … done … Superplan"). Esse arquivo é gerado do `data.json` do mapa: corrigir na fonte. Também `WORKFLOW.md:72` e `APPWRITE.md:37`.
- **Vigente:** `BOOKING.md:310-319`.

### 2.20 Frases "nada foi removido" — **apagar as frases**

`EVOLUTION_PLAN.md:3`, `FLOW_MENU.md:24`, `ACCESS.md:20`, `:85`, `HANDOVER.md:51`, `SCOPE.md:17`. Hoje são falsas e reforçam a política velha.

### 2.21 Conflitos internos do próprio `CLAUDE.md` (lista para conferência)

| Linhas                            | Conflito                                                          |
| --------------------------------- | ----------------------------------------------------------------- |
| 42 × 47 × 44                      | TOP 1101 × 1100; amostra 1003 × 1100/A                            |
| 14 × 62 (e 77, 89)                | bolsão × "designar a agência" e "agência na família"              |
| 58 × 42                           | pedido direto vigente × saiu                                      |
| 59 × 36 (× QUOTATION 10, ausente) | "Cotação/Produto novo/Entrada" × "Backlog/Consulta" × "Pre-order" |
| 69, 71 × 24, 89                   | formas de pagamento × Condições de pagamento                      |
| 53 × 52                           | "vídeo e declaração" × seção 10 (o vídeo substitui)               |
| 50 × 44, 45                       | amostras 4/1 dentro do pedido × cinco pedidos de amostra          |
| 88 × 47                           | rodada diária dos pedidos × carga pausada                         |
| 36 × SUPPLIER_SAMPLING 10/12      | "algo espera a amostra" × nada espera                             |
| 62 (dentro do mesmo bullet)       | briefing no passo × na Seleção                                    |
| 9, 94, 96 × 5, 109                | Appwrite × Supabase                                               |
| 63                                | blocos do menu com os nomes antigos                               |

### 2.22 Por que o marcador "vale por cima" não serve

- São 79 linhas com o marcador. Algumas seções marcadas já foram superadas:
  - `ARTWORK.md:39` ("Quem aprova a arte", 04/12, vale por cima), superada em 17 e 18/12;
  - `ARTWORK.md:3` (17/12, vale por cima), superada no mesmo dia pela Seleção e em 18/12 pelo bolsão;
  - `SAMPLE_ORDER.md:3`, que aponta para uma seção superada no mesmo dia;
  - `SANKHYA_INTEGRACAO.md`, em que a 9.6 vem depois da 9.8 que a supera.
- Quem lê do começo, como um agente, aplica o primeiro texto que encontra.

---

## 3. Documentos obsoletos ou só históricos

Recomendação: criar `docs/historico/`. Todo documento movido para lá ganha no topo "**Histórico — não descreve o portal de hoje** (vigente em: …)".

| Documento                                                                                                               | Situação                                                                                                                                        | Recomendação                                                                                                                                                                                                                                                                                                            |
| ----------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `docs/QUOTE_FLOW.md`, `docs/RFQ_STANDBY.md`, `docs/APPROVALS.md`                                                        | Três cópias **idênticas** do mesmo texto (só o título muda) sobre a RFQ removida em 11/11                                                       | **Juntar** num só (`historico/RFQ_E_COTACAO_ANTIGA.md`) e apagar os outros dois. Antes, atualizar os links (código: `permission-modules.ts`, `schema.ts`, `i18n/modules/rfq-standby.ts`, `actions/sourcing.ts`; docs: `ORDER_SIGNATURE`, `BOOKING_INVITES`, `CERTIFICATION`, `APPWRITE`, `PURCHASE_DEMAND`, `videos/*`) |
| `docs/APPWRITE.md`                                                                                                      | O Appwrite está parado desde 11/11                                                                                                              | **Histórico.** Antes, levar ao `SUPABASE.md` a lição "coluna nova sempre opcional" (`:27`) e a de permissões                                                                                                                                                                                                            |
| `docs/AMBIENTE.md`                                                                                                      | Diz "Supabase … não utilizado" e "um único backend (Appwrite)"                                                                                  | **Manter e reescrever** (conexões, modos de dados, limitações da sessão cloud). A seção "Appwrite pausado" vai para o Histórico                                                                                                                                                                                         |
| `docs/SUPABASE.md`                                                                                                      | Metade é a troca (etapas 1–5), metade é operação (publicar o esquema)                                                                           | **Manter.** As etapas da troca vão para o Histórico                                                                                                                                                                                                                                                                     |
| `docs/HANDOVER.md`                                                                                                      | "Atualizado em 24/10/2026": Appwrite, RFQ, ordem de leitura antiga                                                                              | **Histórico agora.** Reescrever depois do go-live, se o dono quiser uma passagem atual                                                                                                                                                                                                                                  |
| `docs/BACKLOG_FUTURO.md`                                                                                                | Lista do MVP ("Vertical slice 2…8"), substituída pela Gestão do projeto (Kanban)                                                                | **Histórico**, ou apagar depois de passar ao Kanban o que ainda faz sentido                                                                                                                                                                                                                                             |
| `PERFORMANCE_AUDIT.md` (raiz)                                                                                           | Auditoria de 14/11; registro de medições                                                                                                        | **Mover** para `docs/historico/` (o `ARQUITETURA.md:77`, `:79` aponta para ele: atualizar o link)                                                                                                                                                                                                                       |
| `docs/EVOLUTION_PLAN.md` (2.024 linhas)                                                                                 | Diário das ondas de outubro a novembro, com a regra aditiva                                                                                     | **Dividir:** as "Decisões técnicas" que valem (IA ≠ regra, IA sem credencial = manual, snapshot, fotos no celular, limites conhecidos), sem o "Aditivo sempre", vão para o `ARQUITETURA.md`; o resto vai para `historico/EVOLUTION_LOG.md`. Tirar das "Regras fixas"                                                    |
| `docs/SCOPE.md`                                                                                                         | Macrofluxo com RFQ, sinal do cliente e inspeção cega; papéis antigos                                                                            | **Reescrever** (é leitura obrigatória): fluxo atual Book → Seleção → Pre-order → Cadastrar produto → pedido (Master control, entregas e amostras) → Contrato → Embalagem e Sinal → Artwork → Pré-produção → Inspeção → Solicitação de Booking → …                                                                       |
| `docs/WORKFLOW.md`                                                                                                      | Quase todo legado: status de solicitação da RFQ, etapas (marcado "Legado"), fornecedor aprova a arte, Embalagem já na RFQ, Control Tower antiga | **Reescrever** só com o que vale (motor por marcos, documentos, confirmação de visualização, pagamento ao fornecedor). O resto vai para o Histórico                                                                                                                                                                     |
| `docs/OPEN_DECISIONS.md`                                                                                                | Configurações que não existem mais e decisões superadas (`:47`, `:63`, `:65`, `:66`, `:72`)                                                     | **Reescrever** como "Configurações e decisões vigentes". O que já foi decidido sai de "A confirmar"                                                                                                                                                                                                                     |
| `docs/PURCHASE_FLOW.md` (Fase B)                                                                                        | Dumping e ficha na cotação (removida); validações da Preparação                                                                                 | **Histórico** (conferir se as duas validações da Preparação ainda existem)                                                                                                                                                                                                                                              |
| `docs/BOOKING_INVITES.md`                                                                                               | Tela sem entrada desde 26/11 (`/app/booking/invite`)                                                                                            | **Perguntar ao dono:** a função volta ou sai. Até lá, aviso "sem entrada na tela" no topo                                                                                                                                                                                                                               |
| `docs/IMPORT_FLOW.md` (Fase D)                                                                                          | Passos do embarque ainda valem; não fala da Solicitação de Booking de 21/12                                                                     | **Manter e atualizar** (o passo Booking só com `freight_booking_required`)                                                                                                                                                                                                                                              |
| `docs/DASHBOARDS.md` (Fase G)                                                                                           | Indicadores de Compras citam cotação, aprovações e dumping                                                                                      | **Manter e atualizar**                                                                                                                                                                                                                                                                                                  |
| `docs/DESKS.md`                                                                                                         | Mesa do Marketing "Artes a validar", que saiu em 18/12                                                                                          | **Manter e atualizar**                                                                                                                                                                                                                                                                                                  |
| `docs/PURCHASE_ORDER.md`                                                                                                | Seções 1, 1a, 1b, 2b, 2c, 2d e 3 superadas                                                                                                      | **Reescrever** a regra vigente (é o documento do pedido de compra); o resto vai para o Histórico                                                                                                                                                                                                                        |
| `docs/MILESTONES.md`                                                                                                    | A tabela "Os 16 marcos" tem a ordem e os nomes antigos; aprovações retiradas; fases 5a–5g são diário                                            | **Reescrever** a tabela e as aprovações. As fases 5a–5g vão para o Histórico; a 5f fica como pendência do dono                                                                                                                                                                                                          |
| `docs/ORDER_SIGNATURE.md`                                                                                               | 2a superada pela 2e; 2c (assinatura depois da arte) superada                                                                                    | **Reorganizar**                                                                                                                                                                                                                                                                                                         |
| `docs/SAMPLE_ORDER.md`, `docs/SAMPLE_FLOW.md`                                                                           | Corpo de 13 e 14/11; a regra vigente está no fim                                                                                                | **Reescrever** de cima para baixo                                                                                                                                                                                                                                                                                       |
| `docs/INSPECTION_SHEET.md`                                                                                              | Seções 1–9 superadas pela 10                                                                                                                    | **Reescrever:** a 10, a 11 e a 12 como regra; as 1–9 vão para o Histórico                                                                                                                                                                                                                                               |
| `docs/SUPPLIER_SAMPLING.md`, `docs/PRODUCTION.md`                                                                       | Regras de 12 e 13/11 no alto                                                                                                                    | **Reescrever** a regra vigente                                                                                                                                                                                                                                                                                          |
| `docs/SANKHYA_INTEGRACAO.md`                                                                                            | 9.3 a 9.6 superadas pela 9.8; a 9.6 vem depois da 9.8                                                                                           | **Reordenar:** a 9.8 vira o topo de "Pedidos"; o resto vai para o Histórico                                                                                                                                                                                                                                             |
| `docs/SANKHYA_PEDIDOS.md`, `docs/SANKHYA_TRACK_ID.md`                                                                   | Análises de 20 e 21/11 para a carga, hoje pausada                                                                                               | **Manter como "análise"**, com aviso no topo (vão servir para o de-para)                                                                                                                                                                                                                                                |
| `docs/SANKHYA.md`                                                                                                       | Telas Explorar, amostra e ensaio saíram em 03/12                                                                                                | **Mover para o Histórico** as seções `:72-200`                                                                                                                                                                                                                                                                          |
| `docs/ARQUITETURA.md`                                                                                                   | Tabela de decisões (Appwrite), módulos (RFQ), menu antigo, histórico do Die Cut                                                                 | **Manter e reescrever** as seções 3, 4 e 5 (o menu passa a ser um link para `FLOW_MENU`)                                                                                                                                                                                                                                |
| `docs/FLOW_MENU.md` (640 linhas)                                                                                        | Tabela "Estrutura" desatualizada, seções superadas misturadas com as vigentes                                                                   | **Manter e reestruturar** (menu atual no alto; o resto vai para o Histórico)                                                                                                                                                                                                                                            |
| `docs/TURNS.md`, `docs/INTERACOES.md`, `docs/CHAT_IDENTITY.md`, `docs/ACCESS.md`, `docs/SETTINGS.md`, `docs/GO_LIVE.md` | Trechos superados (pedido direto, Die Cut, matriz, Formas, Linhas, nomes)                                                                       | **Atualizar os trechos** (o `GO_LIVE.md` é urgente, porque o uso começa hoje)                                                                                                                                                                                                                                           |
| `docs/PROCESSES.md`                                                                                                     | Regras "Etapa antiga — sem efeito" esperando o dono                                                                                             | **Manter.** Depois que o dono trocar as regras, tirar a seção                                                                                                                                                                                                                                                           |
| `docs/MAPA_PROCESSO.md`                                                                                                 | Gerado do `data.json` (não editar à mão); fala do Superplan e do quadro Die Cut                                                                 | **Corrigir na fonte** e gerar de novo                                                                                                                                                                                                                                                                                   |
| `README.md` (raiz)                                                                                                      | "RFQ com fornecedores…" e "**Appwrite** … em produção"                                                                                          | **Reescrever** (curto, apontando para o `CLAUDE.md`)                                                                                                                                                                                                                                                                    |
| `docs/videos/*.md` (~11,4 mil linhas)                                                                                   | Roteiros de novembro: RFQ em espera, Die Cut, Material de arte, Superplan                                                                       | **Aviso "roteiro de nov/2026, desatualizado"** ou gerar de novo. Não são regra, mas são citados pelo `CLAUDE.md:86`                                                                                                                                                                                                     |

---

## 4. `CLAUDE.md`: avaliação e proposta de estrutura

### 4.1 Diagnóstico

- São 132 linhas e ~48 KB, carregadas em **toda** sessão. As linhas 7 a 93 (87 bullets) são "documento + resumo de todas as decisões", com datas, nomes de funções e colunas, num só parágrafo. Muitos bullets têm 1.000 a 6.000 caracteres (`:42`, `:58`, `:71`, `:82` são os maiores).
- Funciona como um segundo lugar das regras, que fica velho mais depressa que os documentos. Isso explica os conflitos da seção 2.21.
- Não tem glossário dos nomes atuais × chaves × nomes antigos. Isso causa os erros de "Consulta", "Linha" e "Booking".
- As regras fixas de fato (padrões de código e de tela) estão espalhadas dentro dos bullets:
  - "tela nova entra numa área de `ROLLOUT_AREAS`" (`:11`);
  - helpers `ownsParty`… (`:12`);
  - `STEP_SCREENS` (`:23`);
  - "Campo novo das Configurações entra na aba" (`:24`);
  - `data-no-translate` (`:20`);
  - `MAP_MENU` (`:74`);
  - "Linha de visão sob pedido" (`:81`);
  - "KPIs leem tabelas agregadas" (`:85`);
  - moeda, setas, `Select search` (`:91-93`);
  - "Código novo … nunca `=== user.partyId`" (`:12`).

### 4.2 Bullets velhos (cortar ou corrigir)

| Linha          | Problema                                                                                     |
| -------------- | -------------------------------------------------------------------------------------------- |
| 7              | Manda ler `SCOPE`, `WORKFLOW` e `OPEN_DECISIONS` como "as regras": hoje estão desatualizados |
| 8              | `ARQUITETURA.md`, parte desatualizada (Appwrite, RFQ, menu)                                  |
| 9              | `APPWRITE.md` e `AMBIENTE.md` como leitura obrigatória (Appwrite parado)                     |
| 10             | `SUPABASE.md` descrito como "troca do Appwrite"; o que interessa é publicar o esquema        |
| 36             | "algo espera a amostra" (superado em 10/12)                                                  |
| 42             | TOP 1101 e amostra na 1003 (superadas)                                                       |
| 47             | "amostra na 1003" (superada em 17/12)                                                        |
| 50             | Amostras 4/1 e inspeção com conformidade (superadas)                                         |
| 53             | "vídeo e declaração" (superado em 20/12)                                                     |
| 57             | Reposição vinda do Sankhya, descrita como viva (congelada em 15/12)                          |
| 58             | Pedido direto e "Gerar pedido de compra num painel" (saíram em 01/12)                        |
| 59             | Menu "Cotação (antes Produto novo)" e "Entrada" (nomes antigos)                              |
| 62             | Briefing no passo e atalho para designar a agência (superados em 17 e 18/12)                 |
| 63             | Nomes antigos dos blocos do menu                                                             |
| 69, 71 (11.10) | "formas configuráveis" e "formas ativas das Configurações" (superadas pelas Condições)       |
| 88             | Rodada diária dos pedidos (pausada)                                                          |
| 94             | Skills do Appwrite                                                                           |
| 96             | `appwrite.config.json`, `TablesDB` e "evolução aditiva"                                      |

### 4.3 Bullets que se repetem

| Linhas               | O que repetem                                                         |
| -------------------- | --------------------------------------------------------------------- |
| 24 e 89              | Condições de pagamento e Integração Sankhya                           |
| 77 e 89              | `/app/lines` virou Famílias                                           |
| 25 com 26–33, 35, 42 | Bloco "do Booking ao pedido", resumido duas vezes                     |
| 36 e 59              | Cotação, Consulta, menu do fornecedor                                 |
| 60, 61, 62           | Três bullets do `FLOW_MENU` que se cruzam (Contrato, Embalagem, Arte) |
| 42, 44, 47           | Pedido de importação e pedido de amostras no Sankhya                  |
| 50, 51, 52, 53       | Inspeção em quatro bullets                                            |
| 45 e 50              | Amostras                                                              |
| 82 e 83              | Listas e tabelas padrão                                               |
| 21, 22, 73           | `EQUIPE_ACESSOS` em três bullets                                      |
| 90 a 93 e 96         | Convenções de tela, separadas das "Regras fixas"                      |

### 4.4 Estrutura proposta (esboço, sem reescrever)

```
# Wellmix
@AGENTS.md

## 1. O que é (5 linhas)
Portal Operacional de Importações; Next.js 16 / Vercel; Supabase em produção
(projeto rokbtrvkzllowyqzcauq); modo memória para dev/teste; Sankhya é o ERP.

## 2. Regras fixas (numeradas, 1–2 linhas cada, sem histórico)
 1. Preço de compra nunca para o cliente (canSeeOrderPurchasePrice/canSeePurchasePrice).
 2. Escrita só por Server Action (actions.ts / actions/*.ts) com zod e papel; leitura só no servidor.
 3. Textos em src/i18n/modules/*.ts (pt/en/zh, mesmas chaves); data-no-translate onde não traduz.
 4. Esquema em src/lib/db/schema.ts; publicação só aditiva no Supabase (docs/SUPABASE.md).
 5. Política de mudanças (link para docs/POLITICA_DE_MUDANCAS.md): um caminho só; dados preservados.
 6. Visão por perfil: ownsParty/partyFilter/… nunca `=== user.partyId`.
 7. Tela nova: área em ROLLOUT_AREAS, STEP_SCREENS (se for de passo), MAP_MENU, área do go-live.
 8. Padrões de tela: moeda (e Incoterm) antes do valor; setas entre campos; Select search > 5 opções;
    tabelas numa linha (Td/CellText); Configurações por aba; idioma pelo país.
 9. KPIs só de tabelas agregadas (docs/RESUMOS.md).
10. Supplier dono do processo; Factory só com autorização (docs/SUPPLIER_PRIMACY.md).
11. Verificação: lint + typecheck + test + E2E.
12. Integrações sem credencial: manual/mock, nunca dado falso como real.

## 3. Glossário: nome na tela ↔ chave/rota ↔ nomes antigos
 Book (booking_lots; /app/booking) ← "Booking"
 Pre-order (supplier_requests; /app/supplier-requests) ← "Consulta", "Solicitação ao fornecedor",
   "Negociação", "Cotação"  ≠ Pre-order 1100 do Sankhya (Reposição)
 Backlog (bloco) ← "Cotação" ← "Produto novo"; Compras ← "Entrada"
 Trade Sales (/app/requests) ← "Encomendas" (o cliente segue vendo "Encomendas"); Vendas TS
 Comercial (flow.block.sales) ← "Vendas"
 Embalagem (art-material) ← "Material de arte" / "Die Cut"; Artwork pronto (art) ← "Arte"
 Famílias (Categoria) (product_families) ← "Linhas"; Grupo (product_lines) ← "Linha";
   Linha de produto = Cód. Linha do Sankhya (AD_CODLINHA) na capa do book
 Condições de pagamento (/app/payment-conditions) ← "Formas de pagamento"
 Master control / Entrega N / Amostra N (order-kind.ts)
 Solicitação de Booking (freight_bookings) = booking marítimo, ≠ Book

## 4. Mapa dos documentos (uma linha por assunto, sem decisões)
 | Assunto | Documento vigente |
 Book e Seleção → BOOKING.md, SUPPLIER_REQUESTS.md; Pre-order → QUOTATION.md, INQUIRY_ORDER.md; ...
 (histórico em docs/historico/)

## 5. Entrega sem perguntar (como hoje, com o item 3 das Exceções trocado pela política)
## 6. Mensagem final (como hoje)
```

### 4.5 O que sai do `CLAUDE.md` e para onde vai

| Bullets                                                                                                | Destino                                                                                 |
| ------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------- |
| 11 a 93 (o "o que mudou e quando")                                                                     | Para o topo ("Regra vigente") de cada documento; no `CLAUDE.md` fica só a linha do mapa |
| Regras de padrão dentro dos bullets (`:11`, `:12`, `:20`, `:23`, `:24`, `:74`, `:81`, `:85`, `:90-93`) | Para a seção 2 (Regras fixas), uma linha cada                                           |
| Nomes trocados (`:36`, `:59`, `:61`, `:63` e QUOTATION 10)                                             | Para a seção 3 (Glossário)                                                              |
| `:9`, `:10`, `:94` e a parte Appwrite do `:96`                                                         | Saem; uma linha "Appwrite parado; ver docs/historico/APPWRITE.md"                       |
| `:7`                                                                                                   | Sai até `SCOPE`, `WORKFLOW` e `OPEN_DECISIONS` serem reescritos                         |
| `:86` (vídeos) e `:74`/`:75` (Gestão do projeto, Treinamento)                                          | Ficam só no mapa                                                                        |

Regra para manter a estrutura viva (proposta):

- decisão nova do dono = reescrever a "Regra vigente" do documento e mover o antigo para o "Histórico" do mesmo documento;
- o `CLAUDE.md` só muda quando nasce uma regra fixa, um nome novo ou um documento novo;
- um teste simples (como o `step-touch-rule`) pode reprovar o `CLAUDE.md` acima de N KB, ou "vale por cima" fora do Histórico.

---

## 6. Pendências do dono que esta auditoria levanta

1. Aceitar, ajustar ou recusar a política da seção 1.4, com os prazos de 90 e 60 dias.
2. Convite de book concorrente (`/app/booking/invite`): volta a ter entrada ou sai?
3. "Pedido clássico" e `LEGACY_MILESTONE_ORDER`: ainda existe algum caminho que crie esse pedido? Se não existe, a segunda ordem de marcos pode sair.
4. Importação antiga do Sankhya (`sankhya-import`): ainda é usada? (`INQUIRY_ORDER.md:186`).
5. Fase 5f dos marcos (apagar `stages` e as colunas antigas, com cópia): marcar data.
6. Regras de Processos "Etapa antiga — sem efeito": trocar ou apagar (`PROCESSES.md:22`).
7. Três sentidos de "Linha de produto" e dois de "Pre-order": confirmar os nomes do glossário.
