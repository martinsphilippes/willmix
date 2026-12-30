# Configurações em abas, Formas de pagamento em Cadastros e Integração Sankhya (dono, 02/12/2026)

## A regra que vale hoje

- Configurações (dono, 02/12/2026): a tela `/app/settings` em abas por assunto (Book e consulta, Encomendas e vendas, Pedido e produção, Entrega e containers, Preços e fiscal, IA e marketing, Acesso e manutenção) com o `TabBar` da ficha do produto, um formulário só e um Salvar numa barra fixa (`saveSettingsAction` não mudou; `TabInvalidOpener` abre a aba do campo inválido); Formas de pagamento virou item de Cadastros (desde 03/12/2026, **Condições de pagamento**, `/app/payment-conditions`: as condições do Sankhya com parcelas, alçada, juros e "Venda TS", a única fonte da forma de pagamento do cliente; docs/CUSTOMER_PAYMENT.md, seção 9) e a Integração Sankhya, item próprio do rodapé do menu, abaixo de Configurações (`navFor`, `navFooterFor`, `OWN_LINK_SUBPAGES`), nos endereços de sempre. Campo novo das Configurações entra na aba do assunto dele; no E2E, `openSettingsTab` abre a aba antes de mexer no campo.

- **Prazo de cada atividade** (dono, 24/12/2026): grupo no fim das abas Book e Pre-order, Trade Sales e vendas, Pedido e produção e Entrega e containers, com um campo por atividade (`activityDueDays`, `ActivityDueGroup`); vazio volta ao padrão. A regra está em docs/SLA_PANEL.md. Atividade nova entra em `ACTIVITY_DUES` (`src/lib/activity-due.ts`) e o campo aparece sozinho na aba dela.
- **Carga de teste** (dono, 23/12/2026): botão no alto das Configurações, `/app/settings/test-seed`, só o administrador (docs/CARGA_TESTE.md).
- **Sugestões** (dono, 25/12/2026): botão no alto das Configurações, `/app/settings/suggestions`, só o administrador (docs/SUGESTOES.md).

<!-- fim da regra -->

Três pedidos do dono sobre `/app/settings`. Nenhum endereço mudou e a
gravação é a mesma (`saveSettingsAction`, com os mesmos `name` e `data-*`
dos campos).

## 1. O que mudou

| Antes                                                                | Agora                                                                                     |
| -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Botão "Formas de pagamento" no cabeçalho das Configurações           | Item **Formas de pagamento** em **Cadastros**, logo depois de Clientes                    |
| Abas do Sankhya na mesma barra das Configurações (com a aba "Geral") | Item **Integração Sankhya** no rodapé do menu, logo abaixo de Configurações, independente |
| Um formulário só, em duas colunas, com os assuntos misturados        | **Abas por assunto**, com os campos em grupos; um formulário só e um Salvar               |

Os textos do portal que mandavam a "Configurações → Sankhya", "Configurações →
Processos" e "Configurações → Formas de pagamento do cliente" passaram a dizer
"Integração Sankhya → …" e "Cadastros → Formas de pagamento" (pt, en e zh).

## 2. Formas de pagamento (Cadastros)

> Desde 03/12/2026 o item é **Condições de pagamento** (`/app/payment-conditions`): as condições do Sankhya com a parte do portal (parcelas, alçada, juros e "Venda TS"); o endereço antigo e a aba "Condições de pagamento" da Integração Sankhya levam para lá (docs/CUSTOMER_PAYMENT.md, seção 9).

- Desde 03/12/2026, Cadastros → Condições de pagamento (`/app/payment-conditions`, docs/CUSTOMER_PAYMENT.md seção 9); o endereço antigo `/app/settings/payment-plans` leva para lá. Só o administrador abre
  a página, então só ele vê o item (`navFor`, grupo `nav.group.registry`).
- O link "Voltar às configurações" saiu da página; vale o "Voltar" do topo,
  como nas outras telas de Cadastros.
- Go-live gradual (docs/GO_LIVE.md): o endereço fica na área **Cadastros**
  (`registry` em `ROLLOUT_AREAS`; o prefixo mais longo vence o de
  `/app/settings`).
- As formas, as parcelas e a alçada não mudaram (docs/CUSTOMER_PAYMENT.md).

## 3. Integração Sankhya (item próprio)

- Endereço de sempre: `/app/settings/sankhya` (`?tab=load`, `orders`,
  `payment`, `process`, `explore`). Só o administrador.
- Item no rodapé do menu (`navFooterFor`), logo abaixo de Configurações, com
  o ícone das duas setas. Acende em `/app/settings/sankhya` e em
  `/app/product-registration/sankhya` (campos e listas do Cadastrar produto).
- **Configurações não acende** nesses endereços nem em Formas de pagamento
  (`OWN_LINK_SUBPAGES` em `src/lib/nav.ts`). O passo Cadastrar produto também
  não acende nos campos do Sankhya, para não ficarem dois itens acesos.
- A tela tem o título **Integração Sankhya** em todas as abas (o subtítulo
  diz o que a aba trata) e a barra só com as abas dela: Integração, Carga,
  Pedidos, Condições de pagamento, Processos e Explorar dados. A aba "Geral",
  que voltava às Configurações, saiu.
- No cabeçalho, o botão **Campos do cadastro de produto** leva a
  `/app/product-registration/sankhya`; lá, o botão "Integração Sankhya" volta.
- Os seletores de teste e os avisos seguem valendo: `data-settings-tab`
  (ex.: `orders`) e a âncora `#orders-load`.

## 4. Configurações em abas

O mesmo `TabBar` da ficha do produto (`src/components/tab-panels.tsx`): os
painéis (`[data-tab-panel="<aba>"]`) ficam todos na página e a barra mostra um
por vez. Trocar de aba não recarrega nem perde o que foi digitado, e a aba
aberta é lembrada (inclusive depois de salvar).

| Aba (id)                             | O que tem                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Book e consulta** (`book`)         | Book: prazo do convite, trabalhar o book na tela do book, prazo do book travado, itens por importação de book (`bookingMaxItems`, padrão 200, docs/BOOKING.md), peso máximo da caixa master e o que acontece acima dele (`cartonWeightLimitKg`, em branco = sem limite; `cartonWeightLimitMode`, alerta ou impedimento; docs/SUPPLIER_REQUESTS.md, "Peso da caixa na Seleção"). Consulta: SLA da negociação, prazo da amostragem, prazo de cadastro e fiscal  |
| **Encomendas e vendas** (`vendas`)   | Encomendas: cliente cria solicitação, SLA da encomenda, lembretes da confirmação, busca automática pausada. Cotação de compra: prazo em horas, encomenda vira cotação sozinha. Venda e pós-venda: frete de entrega padrão, TOP de venda, Venda TS sem parcelas, prazo de atendimento da carteira, pós-venda                                                                                                                                                   |
| **Pedido e produção** (`pedido`)     | Arte e certificação (arte pela agência e os prazos), Contrato e sinal, Produção e lembretes, Prazo por marco, Inspeção (prazos, tentativas e tolerâncias), Conformidade e importação (aviso e período da certificação, importadora), Prazo de entrega e ETA (docs/PRODUCTION.md), Portos de destino e de embarque (docs/INSPECTION_SHEET.md, seção 11), Fechamento automático da Solicitação de Container (docs/FREIGHT_BOOKING.md) e Pagamento ao fornecedor |
| **Entrega e containers** (`entrega`) | Transportadoras; NCMs com LPCO, dias do faturamento e quem confirma a entrega; Containers (ocupação, vários clientes, tipos)                                                                                                                                                                                                                                                                                                                                  |
| **Preços e fiscal** (`precos`)       | Preço ao cliente (margem geral, por linha e por cliente, frete e câmbio), Tributos da importação e links, e a Tabela fiscal TEC/TIPI                                                                                                                                                                                                                                                                                                                          |
| **IA e marketing** (`ia`)            | Modo e modelo da IA, prompts e modelos da OpenAI, Marketing (studio e kit) e o Teste da IA                                                                                                                                                                                                                                                                                                                                                                    |
| **Acesso e manutenção** (`acesso`)   | Conta corrente no menu do fornecedor, **Financeiro com a Wellmix para os parceiros** (nasce desligada, docs/PARTNER_DASHBOARDS.md), Treinamento, o modo fixo do pagamento, o **E-mail dos avisos** (chave, provedor e modelos; seção 6) e, fora do formulário, o e-mail de teste, as Ferramentas de implantação e manutenção (um bloco por ferramenta, à vista) e as Contas de demonstração. O botão Fases do go-live fica só no cabeçalho                    |

Regras da tela:

- **Um formulário só** (`id="settings-form"`): todos os campos ficam na
  página, e a aba escondida também é enviada.
- O que tem formulário próprio (Tabela fiscal, Teste da IA, Contas de
  demonstração) e as ferramentas da aba Acesso ficam num painel da mesma aba,
  **fora** do formulário principal.
- O **Salvar** fica numa barra fixa no pé e é **a última coisa de toda aba**
  (segunda rodada do dono, 02/12/2026): está fora do formulário, depois
  desses painéis, ligado a ele pelo atributo `form`. Para o botão de fora não
  ficar em "enviando" quando a tela reabre no mesmo endereço, o
  `FormDoneSignal` (`src/components/submit-button.tsx`), posto dentro do
  formulário, avisa o fim do envio.
- **Caixas alinhadas**: as grades de campos usam a classe `field-grid`
  (`src/app/globals.css`). Cada campo ocupa três linhas da grade (rótulo,
  caixa e dica, por subgrid), então numa mesma linha as caixas começam na
  mesma altura, com rótulo de uma ou duas linhas e com ou sem dica. Os filhos
  diretos da grade têm de ser `Field`; caixa de marcar vai numa grade à parte.
- Na aba Acesso saiu o bloco "Go-live gradual" (o botão do alto basta) e as
  ferramentas deixaram de ficar num quadro recolhido.
- Os avisos de salvo e de erro ficam **acima das abas**.
- **Campo inválido numa aba escondida**: o navegador não mostra o aviso do
  que está escondido. O `TabInvalidOpener` abre a aba do primeiro campo
  inválido e refaz a conferência (só quando nenhum inválido está à vista).
- **Âncoras**: `/app/settings#<aba>` abre a aba; `#fiscal`, `#tributos`,
  `#demo` e `#ai-test` abrem a aba em que estão e a tela rola até lá (o
  `TabBar` passou a rolar até a âncora de dentro de um painel).
- Saiu o seletor desligado "Reposição automática pelo estoque": não tinha
  `name` e não gravava nada.
- Saíram em 21/12/2026 as chaves sem efeito (decisão D10 do dono,
  docs/LIMPEZA_GO_LIVE.md): "Checagens estendidas na inspeção"
  (`inspectionExtendedChecks`), "Bloqueio por conformidade"
  (`complianceGateEnabled`), "Bloqueio por RADAR" (`radarGateEnabled`) e, só
  no código, `reviewOnZeroPrice`, `sankhyaMode` e `wellmixCanCreateRequest`.
  Na aba Acesso, das ferramentas fica só a dos resumos dos pedidos: o
  histórico do Sankhya em espera (D2), a cópia do Appwrite para o Supabase e
  as limpezas de teste (D3) saíram, e os endereços levam às Configurações.
- Campo novo entra na aba do assunto dele, dentro de um `Group`; aba nova
  entra na lista do `TabBar` e ganha os painéis com o mesmo id.

## 5. Onde fica no código

- Tela: `src/app/app/settings/page.tsx` (abas, grupos e a barra de Salvar);
  `src/components/pricing-settings.tsx` e `src/components/fiscal-settings.tsx`
  (o título de cada um agora vem do quadro da aba).
- Abas: `src/components/tab-panels.tsx` (`TabBar`, `TabInvalidOpener`).
- Sankhya: `src/app/app/settings/sankhya/_tabs.tsx` (`SankhyaHeader`: título,
  atalho e abas) e `page.tsx`; o antigo `settings/_tabs.tsx` saiu.
- Menu: `src/lib/nav.ts` (`PAYMENT_PLANS_PATH`, `SANKHYA_PATH`,
  `SANKHYA_REGISTRATION_PATH`, `OWN_LINK_SUBPAGES`), ícone `sync` em
  `src/components/app-nav.tsx`; área do go-live em `src/lib/rollout.ts`.
- Textos: `src/i18n/modules/settings-tabs.ts` (pt, en, zh).
- Testes: `tests/unit/nav.test.ts`, `tests/unit/rollout.test.ts` e
  `tests/e2e/settings-tabs.spec.ts`. No E2E, `openSettingsTab(page, "<aba>")`
  (`tests/e2e/helpers.ts`) abre a aba antes de mexer num campo dela.

## 6. E-mail dos avisos (dono, 21/12/2026; D11 de docs/LIMPEZA_GO_LIVE.md)

Nasce **desligado**. Até ligar, os avisos saem só pelo sino e nada mais é
gravado: as cópias simuladas de e-mail e WhatsApp (status `mock`, dois
terços da tabela `notifications`) pararam; as antigas ficam no banco.

Na aba **Acesso e manutenção**, só para o administrador, o quadro **E-mail
dos avisos** (dentro do formulário, gravado pelo Salvar do pé):

- **Enviar avisos por e-mail** (`emailEnabled`, padrão Não). Só liga com o
  provedor completo (servidor, porta, e-mail do remetente e, com usuário, a
  senha); senão, o erro `email_incomplete`.
- **Provedor (SMTP)**: servidor, porta, segurança (SSL/TLS na 465 ou
  STARTTLS na 587), usuário, senha ou chave da API, nome e e-mail do
  remetente e o endereço do portal nos links (em branco, o de produção da
  Vercel). São os mesmos dados do SMTP do Supabase (Authentication → Emails →
  SMTP Settings), que já envia os e-mails de acesso. Escolhemos SMTP (e não a
  API HTTP de um provedor) porque serve a qualquer provedor que o Supabase
  aceita e roda na Vercel pelas portas 465/587; o envio usa o `nodemailer`
  (versão fixa, fora do pacote da função: `serverExternalPackages`).
- **A senha é só escrita**, como a credencial da IA (docs/TRANSLATION.md,
  "Credencial e modelo da IA"): cifrada com AES-256-GCM pela chave do
  servidor na linha `email.provider` da tabela `settings`; a tela só mostra
  "Configurada em …", o campo vazio mantém a gravada e "Tirar a senha
  gravada" apaga. Não entra em `getSettings`, na tela nem na Auditoria.
- **Modelos das mensagens** (`email.templates`): um por tipo de aviso (Sua
  vez, Atenção, Aviso, Concluído: o `kind` de cada `notify`), em português,
  inglês e chinês (vale o idioma de quem recebe, como o texto do sino). O
  portal manda cerca de 200 avisos diferentes, todos pelo `notify` com
  assunto e texto prontos; o modelo do tipo os embrulha. Variáveis:
  `{nome}` (quem recebe), `{assunto}` e `{mensagem}` (o aviso de hoje),
  `{link}` (o endereço do portal) e `{pedido}` (nº do pedido, quando o link é
  de um pedido). Em branco volta ao padrão; só o que difere do padrão fica
  gravado; variável desconhecida é recusada (`email_template_invalid`).

Com a chave ligada e o provedor completo, todo `notify` (menos o `inAppOnly`,
como as mensagens do chat) também manda o e-mail ao login de quem recebe (o
login por nome de usuário fica de fora), depois da resposta (`after`), numa
conexão por aviso. A falha fica no log e na marca `email.lastFailure` (uma
gravação a cada 10 minutos por instância) e não derruba o aviso do sino nem
a operação que o gerou. Fora do formulário, **Enviar um e-mail de teste**
(`testEmailAction`) manda ao e-mail do próprio administrador, no modelo
Aviso, só com a chave ligada e o provedor salvo e completo; o resultado, com
a resposta do provedor na falha, fica em `email.lastTest` e aparece no quadro.

Auditoria: `settings.email_provider` (os campos que mudaram; a senha só
como "password"), `settings.email_templates`, `settings.email_enabled` /
`settings.email_disabled` e `settings.email_test`. Os lembretes de prazo
(docs/REMINDERS.md) e os resumos dos pagamentos a fornecedores seguem a
mesma regra; o resumo dos pagamentos deixou de usar as cópias de e-mail para
não repetir no dia e usa a marca `supplierTerms.noticesSent`.

Código: `src/lib/email-notices.ts` (regras e modelos),
`src/lib/services/email-notices.ts` (leitura, gravação, envio e teste),
`src/lib/integrations/email-transport.ts` (SMTP),
`src/app/app/settings/_components/email-notices.tsx` (quadro e teste),
`src/app/app/actions/email-notices.ts` e `src/i18n/modules/email-notices.ts`.
Testes: `tests/unit/email-notices.test.ts` e `tests/e2e/settings-tabs.spec.ts`.
