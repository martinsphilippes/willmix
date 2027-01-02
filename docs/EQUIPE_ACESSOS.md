# Equipe, Acessos e Parceiros: reorganização

## A regra que vale hoje

Em caso de conflito, vale a decisão mais nova; entre os itens abaixo, a de cima.

- **Manuais e layouts só do Marketing** (dono, 30/12/2026): a tela `visualIdentity` nasce só na função Designer; as outras funções, as diretorias inclusive, não a recebem (docs/PRODUCT_REGISTRATION.md, "Manuais de identidade visual").
- **Usuário master da equipe externa** (dono, 19/12/2026): o primeiro login de um parceiro (o mais antigo do cadastro, `masterOf`) cria os outros logins da empresa em "Usuários da empresa" (`/app/company-users`, no menu da conta), com os mesmos acessos dele (mesmo cadastro e papel), menos criar e gerenciar usuários; o master também desativa, reativa, troca o login e dá uma senha provisória nova aos outros logins da empresa (`assertManagesLogin`, `resetCompanyLoginPassword`), nunca o próprio; cliente fica de fora e, com o master desativado, a vez não passa (`src/lib/services/company-team.ts`).
- **Transportadoras** (dono, 07/12/2026): o parceiro com `TGFPAR.TRANSPORTADORA = S` (`E_TRANSPORTADORA` da view de fornecedores) vira Transportadora na carga (só o Fornecedor comum; Trading/Factory ficam; sem a marca volta a Fornecedor; `sankhyaPartnerType`), aba própria em `/app/parties` (`type=carrier`), os campos de transportadora só com elas (também a Transportadora padrão das Configurações) e o envio ao Sankhya com `TRANSPORTADORA = S`.
- Reorganização de Equipe Acessos e Parceiros em Equipe Interna e Equipe Externa (decisões do dono R1 a R9 e D1 a D13, etapas). Equipe Externa (`/app/parties`): Nome | Tipo | Situação | Login de Acesso | País | E-mail com filtro em cada coluna, busca em toda a tabela (login só para o administrador), painel de logins; gerar login só do administrador. Desativar e reativar login e a regra "cadastro e login ativos" (desligada até o dono decidir), Tipos e acessos, Clientes com telas próprias (`/app/customers/new` e `/<id>/edit`). Equipe Interna (`/app/team`, seção 7): Nome | Cargo | Área | Função | Responde a | Telas com filtros e busca no servidor, cada informação abre um painel pelo endereço (`?panel=person|position|area|function|manager|screens&id=…`), Gestão de telas nos modos "Por usuário, cargo, área ou função" e "Por tela" (`src/lib/auth/screen-origin.ts`), "#" antigos convertidos e o "Distribuir agora" em Famílias e divisões (até 03/12/2026, Linhas e divisões). Prévia de quem ganha e perde acesso antes de salvar uma função (seção 8, `src/lib/access-impact.ts`), o cargo sugere funções e nível, e o Painel de SLA com Cargo, Nível, Função, Área e Divisão, a saúde da hierarquia (administrador) e as mudanças de acesso da equipe para o gestor (seção 9). Login da equipe separado de "estar na equipe" (`users.loginSuspended`; suspender e reativar na página da pessoa, e "Quem saiu da equipe" com Reativar, seção 10) e o rascunho do Novo parceiro no banco, por login (`form_drafts`, seção 11). Alterar e-mail do login de cliente ou parceiro na ficha (aba Informações), só o administrador, com a conta do Supabase Auth trocando junto e a mesma senha (seção 12).

- **Telas e links, uma lista só** (dono, 23 e 29/12/2026; seção 17): Funções e acessos, a página de cada pessoa e a Gestão de telas mostram e marcam os mesmos links do menu.

<!-- fim da regra -->

Pedido do dono (16 e 17/11/2026): reorganizar o módulo "Equipe Acessos e Parceiros" em duas telas, **Equipe Interna** e **Equipe Externa**, com um painel lateral reaproveitado para detalhes, configurações e gestão de telas. Antes de começar, o dono revisou o diagnóstico (R1 a R9) e as decisões (D1 a D13) no chat e autorizou a execução em etapas, começando pela Equipe Externa (opção A: a outra frente de trabalho termina Áreas, Cargos e Importar equipe antes de a Equipe Interna mudar).

## 1. Decisões do dono

|                 | Decisão                                                                                                                                                                                                                                                                                                                                                                                                                      |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1, D1          | Cargo, Área e Função são independentes, cada um com permissões próprias, sem soma entre Cargo e Área. A Função libera telas e ações (uma ação pode valer só para uma função dentro de uma tela que várias abrem). O administrador vê tudo; as telas protegidas continuam protegidas. Antes de salvar uma regra, a prévia mostra quem é afetado e o que ganha ou perde.                                                       |
| D13             | Com Cargo e Nível separados (docs/ACCESS.md, "Áreas e cargos da equipe"): **Função** libera telas e ações; **Área** (vem do cargo) define o escopo (fila, painel e avisos da área); **Nível + Responde a** cuidam da gestão (ver a equipe abaixo, a prévia de impacto); **Cargo** sugere Funções e Nível, sem liberar nada sozinho.                                                                                          |
| D2              | "Gestor" é quem tem alguém abaixo no "Responde a" (a mesma regra do Painel de SLA). Consulta a prévia só da própria equipe; gravar é do administrador (inclui o Master).                                                                                                                                                                                                                                                     |
| R2, D4, D5      | Cargo é cadastro próprio, ligado à Área, e o campo de Analista a Diretor é o Nível (feito na outra frente, PR #538). Gestor com nível menor que o subordinado gera aviso, não bloqueio.                                                                                                                                                                                                                                      |
| R3              | "No menu" da equipe interna só para consulta; nos perfis externos continua editável.                                                                                                                                                                                                                                                                                                                                         |
| R4, D6, D7, D11 | Navegação nova e ligada, com o painel aberto por parâmetro no endereço (sem depender do "#"), mantendo `/app/team` e `/app/parties`; endereços antigos levados ao equivalente; o link de distribuição corrigido; clientes com telas próprias em Cadastros → Clientes, com a mesma permissão de Parceiros; rascunho do Novo parceiro guardado no banco.                                                                       |
| R5, D10, D12    | Consultar ≠ gravar: quem tem a tela consulta; tudo o que dá ou tira acesso (regras, ajustes individuais, perfis externos, tipos, **gerar login**, desativar e reativar login) é só do administrador. Os dados da empresa do parceiro continuam com quem abre Parceiros.                                                                                                                                                      |
| R6              | Tipo de parceiro e Perfil de login aparecem como coisas diferentes, sem mudar a ligação de hoje (cada tipo usa o próprio perfil).                                                                                                                                                                                                                                                                                            |
| R7, D8, D9      | Desativar e reativar; o acesso só funciona com o cadastro **e** o login ativos (e as permissões); a pessoa vê o motivo ao tentar entrar (só com a senha certa) e o administrador vê qual dos dois está inativo. Na equipe interna, o login separado do "estar na equipe". Os parceiros com cadastro inativo e login ativo (em produção, a agência e a certificadora) são revistos pelo administrador antes de a regra valer. |
| R8              | A busca da Equipe Externa inclui o login (e-mail ou usuário) só para o administrador, no servidor.                                                                                                                                                                                                                                                                                                                           |
| R9              | O Painel de SLA usa a árvore do "Responde a" e passa a mostrar Cargo, Nível, Função, Área e Divisão, com o relatório de referências inválidas e ciclos.                                                                                                                                                                                                                                                                      |

## 2. Etapas

| Etapa | O que                                                                                                                    | Situação            |
| ----- | ------------------------------------------------------------------------------------------------------------------------ | ------------------- |
| 1     | Equipe Externa: colunas, filtros por coluna, busca, painel de logins, gerar login só do administrador (R5, R8)           | Entregue (seção 3)  |
| 2     | Estados de cadastro e login: desativar e reativar, entrada e sessão (R7)                                                 | Entregue (seção 4)  |
| 3     | Tipos e acessos: tipos, perfis e os modos "Por tipo ou perfil" e "Por tela" (R6)                                         | Entregue (seção 5)  |
| 4     | Clientes com telas próprias (R4)                                                                                         | Entregue (seção 6)  |
| 5a    | Equipe Interna: lista, atalhos e painéis pelo endereço, Gestão de telas (dois modos), "#" antigos, distribuição (R3, R4) | Entregue (seção 7)  |
| 5b    | Prévia de impacto antes de salvar uma regra, consulta do Gestor, Cargo que sugere Funções e Nível (R1, D2, D13)          | Entregue (seção 8)  |
| 5c    | Painel de SLA com Cargo, Nível, Função, Área e Divisão e a saúde da hierarquia (R9, D5)                                  | Entregue (seção 9)  |
| 5d    | Login da equipe interna separado de "estar na equipe", desativar e reativar (D8, R7)                                     | Entregue (seção 10) |
| 5e    | Rascunho do Novo parceiro no banco (D11)                                                                                 | Entregue (seção 11) |

## 3. Equipe Externa (etapa 1)

A antiga seção Parceiros, em `/app/parties` (mesmo endereço, mesma permissão: quem abre Parceiros, que por padrão são o administrador, Comprador, Catálogo e as diretorias).

- **Colunas**, nesta ordem: **Nome** (abre o cadastro; fornecedor na ficha própria) · **Tipo** (abre o tipo em Tipos de parceiro; o Fornecedor, no perfil de telas dele, para o administrador) · **Situação** (Ativo ou Inativo, do cadastro) · **Login de Acesso** (quantos logins ativos, ou "Sem login"; os desativados aparecem ao lado) · **País** · **E-mail**. Campo vazio aparece como "—".
- **Uma informação por coluna** (dono, 06/12/2026; docs/FLOW_MENU.md "Tabelas dos passos"): **Nome** · **Tipo** · **Situação** (só Ativo ou Inativo) · **Acesso** (o aviso do cadastro inativo com login ativo: "Login ativo" com a regra R7 desligada, "Bloqueado" com ela ligada; senão "—") · **Logins ativos** (abre o painel dos logins, como o antigo Login de Acesso) · **Logins inativos** (quantos desativados, ou "—") · **País** · **E-mail** · o ícone de abrir o cadastro (`OpenLink`; o nome continua levando ao mesmo lugar). Os filtros seguem os mesmos (Situação, Logins ativos = o antigo `logins`); Acesso, Logins inativos e a coluna do ícone não têm filtro próprio. Marcadores de sempre (`data-party-status`, `data-party-access-warning`, `data-party-logins`, `data-party-logins-inactive`), cada um na coluna dele.
- **Filtro em cada coluna**, no cabeçalho: texto em Nome e E-mail; opções tiradas dos dados em Tipo (o seletor com busca de antes: Fornecedores e os tipos ativos, mais os inativos que ainda têm parceiro), Situação, Login de Acesso (0, 1, 2… logins) e País (com "Sem país"). Aplica sozinho, sem recarregar nem perder a rolagem.
- **Buscar em toda a tabela**: as seis colunas, sem acento nem caixa, junto com os filtros; para o administrador, também os logins de cada parceiro (e-mail ou usuário). Quem não é administrador não acha um parceiro pelo login.
- **Filtros antes da paginação**: busca, filtros, ordem e página no servidor, sempre (a lista tem milhares de fornecedores); 15, 25 ou 50 por página, a escolha do aparelho (P2). **Limpar filtros** aparece quando há filtro ou busca.
- **Endereço**: `q`, `name`, `type`, `status` (`active`/`inactive`), `logins` (quantidade), `country` (`-` = sem país), `email`, `sort`, `page`. Os de antes (`type`, `q`, `sort`, `page`) continuam valendo; `type=customer` segue levando a Cadastros → Clientes.
- **Painel Login de Acesso** (`?panel=logins&party=<id>`): os logins do parceiro, cada um com o estado (Ativo, Desativado, Senha provisória). Para o administrador, "Gerar login no cadastro"; para os demais, o aviso de que só o administrador gera e altera logins. Fechar (✕, Esc ou fora do painel) volta à lista como estava: busca, filtros, página e rolagem.
- **Ações no alto**: Avaliação de fornecedores (`/app/suppliers/scorecard`, só a Wellmix), Tipos e acessos e + Novo parceiro (com o tipo filtrado). A Conta de fornecedores (`/app/suppliers`) e o Importar CSV saíram em 21/12/2026 (D7a). As abas Cadastros, Tipos de parceiro e Acessos externos continuam (a etapa 3 junta as duas últimas em "Tipos e acessos").
- **Gerar login só do administrador** (R5): a Server Action `createUserAction` recusa quem não é administrador (`forbidden`), mesmo chamada direto; o formulário de login some do cadastro do parceiro e da ficha de cliente e fornecedor para os demais, com o aviso no lugar. Os avisos de "fornecedor sem acesso" (Book, Seleção de itens, Solicitação ao fornecedor) só levam ao quadro de acesso para o administrador; os demais leem "Peça ao administrador". Na Nova solicitação, cliente sem login: "Só o administrador cria o login". Os logins que já existem não mudam (em produção, os 12 logins de parceiros foram criados por administradores).
- **Peças**: regras puras em `src/lib/partners-list.ts` (`parsePartnerFilters`, `applyPartnerFilters`, `partnerFilterOptions`, `partnerListHref`), a página `src/app/app/parties/page.tsx`, o painel `src/app/app/parties/_components/logins-panel.tsx` e os textos em `src/i18n/modules/external-team.ts` (pt, en e zh). Sem mudança no banco.
- **Testes**: `tests/unit/partners-list.test.ts` (cada filtro, filtros combinados, opções pelos dados, endereço), `tests/unit/partner-login-admin.test.ts` (o Comprador é recusado no servidor e nada é criado; o administrador cria) e `tests/e2e/external-team.spec.ts` (colunas, cada filtro, filtros combinados, Limpar filtros, busca pelas colunas e pelo login só para o administrador, parceiros com zero, um e vários logins, a rolagem ao fechar o painel e o Comprador sem gerar login). A tabela padrão (`tests/e2e/table-tools.spec.ts`) passou a ser conferida na Auditoria.

### 3.1 Abas por tipo (dono, 03/12/2026)

Pedido do dono: a tabela de parceiros igual ao Sankhya, sem a mais nem a menos, sem duplicados e sem cadastros de teste, com os tipos separados em abas no lugar do seletor de tipo.

- **Abas**, acima da tabela: **Todos** · **Fornecedor** · **Trading** · **Factory** · **Outros**, cada uma com quantos cadastros tem. Fornecedor, Trading e Factory são os tipos do Sankhya (o tipo vem de lá, docs/SANKHYA.md, "Fornecedores"). Outros junta os demais (transportadora, despachante, armador, agência, jurídico, comex, logística, OCP, GP e os tipos criados no painel).
- **Seletor de tipo só em Outros**: com "Todos os outros tipos" e os tipos da aba, para escolher um. Nas outras abas, a célula do filtro de Tipo fica vazia; a coluna Tipo continua.
- **Endereço**: a aba é o mesmo `type` de antes (`type=supplier|trading|factory`; `type=others` abre Outros; um tipo de Outros, como `type=carrier`, abre Outros com o tipo escolhido). Os links de antes continuam valendo. Trocar de aba guarda a busca, os outros filtros e a ordem; a aba não conta como filtro, e Limpar filtros fica na aba.
- **+ Novo parceiro** na aba Fornecedor, Trading ou Factory já vem com o tipo marcado.
- **Peças**: `PARTNER_TYPE_TABS`, `OTHER_TYPES`, `partnerTypeTab` e `partnerTabCounts` em `src/lib/partners-list.ts`; textos `parties.typeTab.*` em `src/i18n/modules/partner-types.ts`. Sem mudança no banco.
- **Cadastros de teste**: os 9 Fornecedores, Trading e Factory criados no portal sem código do Sankhya (LU SI BAO, YI WEI, YI KAI, HAO QIAN MIRROR, MIN YAN, Nico Shi, Passinha, Philippe e Gabriela) saem com cópia em `backup_partners_20261203` (`scripts/cleanup-partners-20261203.sql`). A agência, o despachante, o GP e o OCP de teste com login ficam.
- **Novo parceiro de Fornecedor, Trading ou Factory**: o Fornecedor criado no portal é incluído no Sankhya pela sincronização (com a execução ligada) e ganha o código; o Trading e a Factory criados no portal ainda não vão ao Sankhya e ficam sem código até o tipo vir de lá.
- **Respostas do dono (03/12/2026)**: o técnico do Sankhya vai criar **duas APIs (views) de consulta** a mais, uma para Suppliers e outra para Factories; o tipo vai vir delas (o `TIPO_FORNECEDOR` da view de fornecedores segue vazio). Trading e Factory criados no portal **vão ao Sankhya**, mas só depois que essas APIs existirem, para a carga ter o caminho de volta e reconhecer o que o portal incluiu; até lá, ficam como estão.
- **Resposta do técnico do Sankhya e decisão do dono (03/12/2026; vale por cima da anterior)**:
  - Não vêm duas APIs novas. O tipo está na própria `VW_AD_FORNECEDOR_WELL`, coluna `COD_TIPO_FORNECEDOR` (FABRICA, TRADING ou SUPPLIER), e a carga já lê essa coluna: FABRICA vira Factory; TRADING e SUPPLIER viram Supplier/Trading.
  - Os fornecedores antigos estão sem tipo no Sankhya e aparecem no portal como Fornecedor. Os novos entram com o tipo pelo `TGFPAR.AD_TIPOFORN`.
  - No produto, o Supplier vai em `CODPARCFORN` e a fábrica em `CODFAB`, como já está no Cadastrar produto.
  - Decisão do dono: o cadastro da Wellmix classifica **no portal**, trocando o tipo em Equipe Externa, e o portal grava no Sankhya.
  - Supplier/Trading e Factory entram nos tipos que vão ao Sankhya (`SYNC_PARTY_TYPES`), como fornecedor (`FORNECEDOR = S`) e com o `AD_TIPOFORN`:
    - Factory vai como FABRICA;
    - Supplier/Trading vai como TRADING, ou fica SUPPLIER se o Sankhya já tinha SUPPLIER;
    - o valor vai pela opção do dicionário (TDDOPC da TGFPAR), ou a própria palavra se o dicionário não tiver (`sankhyaSupplierTypeToSend`, `supplierTypeOptionOf`).
  - O tipo vai na inclusão e, numa alteração, só quando difere do que veio do Sankhya na última carga.
  - Trocar para Fornecedor no portal não apaga o tipo no Sankhya. Se o Sankhya tiver um tipo, a carga da noite o traz de volta.
  - O parceiro editado no portal e ainda não enviado fica protegido da carga até o envio passar. O Supplier/Trading ou a Factory nascidos no portal são reconhecidos na carga pelo documento ou pelo nome.
- **Testes**: `tests/unit/partners-list.test.ts` (aba de cada tipo, Outros, contagem) e os E2E que filtravam pelo seletor passaram a usar a aba.

### 3.2 Transportadoras (dono, 07/12/2026)

Pedido do dono: a carga trazia todo parceiro da `VW_AD_FORNECEDOR_WELL` como Fornecedor, também as transportadoras. O Sankhya marca a transportadora em `TGFPAR.TRANSPORTADORA` (na view, `E_TRANSPORTADORA`).

- **Aba Transportadora** em Equipe Externa, entre Factory e Outros (`type=carrier`), como Trading e Factory. O tipo Transportadora saiu do seletor de Outros.
- **Carga** (`sankhyaPartnerType`, `carrierFlag` em `src/lib/sankhya-supplier.ts`; `carrierMatch` em `src/lib/integrations/sankhya-import.ts`):
  - o Fornecedor comum com `E_TRANSPORTADORA = S` vira Transportadora (na produção, 440 em 07/12/2026);
  - a Trading ou Factory classificada no Sankhya (`TIPO_FORNECEDOR`) ou reclassificada no portal (Despachante, Agência...) fica como está, mesmo com a marca (9 Tradings de vidro e cerâmica têm a marca hoje);
  - a Transportadora que perde a marca no Sankhya volta a ser Fornecedor;
  - a Transportadora que já existe no portal com o mesmo código é o cadastro da linha (não nasce outra);
  - pela TGFPAR (se a view falhar), a mesma regra, com a coluna `TRANSPORTADORA`.
- **Campos de transportadora**: o Transportador e o Re-despacho da Nova solicitação (Encomendas, TS, Venda e Reposição), a transportadora da ordem de venda, a sugestão pelo porto na Entrega, a confirmação do cliente e o cadastro do pedido já liam só o tipo Transportadora (e, no Sankhya, só `TRANSPORTADORA = 'S'`, `src/lib/services/delivery-carriers.ts`). Com a carga, as transportadoras do Sankhya passam a estar no portal. A "Transportadora padrão" de Itapoá e dos demais portos (Configurações → Entrega e containers) virou lista com busca das Transportadoras (o valor continua o nome do cadastro).
- **Envio ao Sankhya**: a Transportadora alterada no portal vai com `TRANSPORTADORA = S` (antes ia como `CLIENTE = S`; `partnerValues`).
- **Gêmeos juntados (dono, 07/12/2026)**: 6 transportadoras criadas no portal (FENIX LOG, BLU LOGISTICS, FITLOG, EDUAL TRANSPORTES, WEST LOG e EDUAL OPERADOR LOGISTICO) tinham um Fornecedor gêmeo com o mesmo código, sem nada ligado a ele. A Transportadora ficou com os dados do Sankhya do gêmeo (linha da view, códigos, contato e endereço que faltavam); o gêmeo ficou inativo, sem o código do Sankhya e com a nota "Juntado com a Transportadora…". Cópia dos 12 cadastros em `backup_carriers_20261207`. A BLU LOGISTICS não tem a marca de transportadora no Sankhya: pela regra acima, a carga a devolve a Fornecedor até o Sankhya ser marcado.
- **Testes**: `tests/unit/sankhya-carrier.test.ts` e `tests/unit/partners-list.test.ts`.

## 4. Estados de cadastro e login (etapa 2)

O cadastro (da empresa parceira ou cliente, `parties.active`) e o login (`users.active`) têm estados próprios. A pessoa só entra com o **login ativo** e, com a regra ligada, com o **cadastro ativo** também; as telas e as ações seguem as permissões de sempre.

| Cadastro | Login   | Entra?                        | O que a pessoa vê (só com a senha certa)                                                    |
| -------- | ------- | ----------------------------- | ------------------------------------------------------------------------------------------- |
| Ativo    | Ativo   | Sim (se as permissões deixam) | —                                                                                           |
| Ativo    | Inativo | Não                           | "Seu login está desativado. Fale com o administrador do portal."                            |
| Inativo  | Ativo   | Só com a regra desligada      | Com a regra ligada: "O cadastro da sua empresa está inativo no portal. Fale com a Wellmix." |
| Inativo  | Inativo | Não                           | "Seu login está desativado e o cadastro da sua empresa está inativo. Fale com a Wellmix."   |

- **Senha errada**: a resposta de sempre ("Credenciais inválidas"), sem dizer se a conta existe ou está desativada. O motivo só aparece depois da senha conferida.
- **Sessão aberta**: a sessão relê o login e o cadastro a cada página; bloqueada, cai na próxima página e a tela de entrada diz o motivo ("Sua sessão foi encerrada. …").
- **Reativar só um dos dois**: continua bloqueado pelo outro; o administrador vê qual falta (no painel de logins, "Login ativo, mas o cadastro está inativo"; na lista, o selo ao lado da Situação).
- **Desativar e reativar login** (só o administrador; parceiros e clientes): no painel Login de Acesso da Equipe Externa, com a confirmação antes de desativar. Nada é apagado (histórico, autoria). Auditoria `user.deactivate` e `user.activate`. O login da equipe Wellmix (separar o login do "estar na equipe", D8) entra na etapa 5, na Equipe Interna.
- **Regra "cadastro e login ativos"** (`settings.accessRules`, sem mudança no banco): começa **desligada**, como era (o login ativo entrava mesmo com o cadastro inativo). O quadro no alto da Equipe Externa (só o administrador) mostra o estado e quantos parceiros têm o cadastro inativo e login ativo; "Revisar a regra" abre o painel com a lista (cada parceiro e os logins dele) e o botão **Ligar a regra**. Ligada, esses logins deixam de entrar e as sessões abertas deles caem na próxima página; para liberar um, reative o cadastro dele. "Desligar a regra" volta ao de antes. Auditoria `access.rule_on` (com a lista dos bloqueados) e `access.rule_off`. Em produção (17/11/2026), a lista tem a agência e a certificadora: o administrador decide antes de ligar (D9).
- **Na lista**: cadastro inativo com login ativo ganha o selo "Login ativo" (regra desligada: entra) ou "Bloqueado" (regra ligada).
- **Peças**: regra pura em `src/lib/access-state.ts` (`accessBlockOf`), serviço em `src/lib/services/access-state.ts` (`accessBlockFor`, `inactivePartyLogins`, `setRequireActiveParty`, `setPartnerLoginActive`), a entrada e a sessão em `src/lib/auth/session.ts` (`signIn` confere a senha antes do motivo; `canEnter`; `sessionBlock` para a tela de entrada), a resposta 403 com o motivo em `src/app/api/auth/session/route.ts`, as ações em `src/app/app/actions/access-state.ts`, o painel da regra em `src/app/app/parties/_components/access-rule-panel.tsx` e os textos em `src/i18n/modules/access-state.ts` (pt, en e zh).
- **Testes**: `tests/unit/access-state.test.ts` (os quatro cenários, a regra desligada como antes, o login da equipe sem cadastro, só o administrador, a sessão que cai, o motivo com a senha certa e a resposta de sempre com a errada, reativar só um dos dois, a Auditoria) e `tests/e2e/access-states.spec.ts` (desativar e reativar pelo painel, a sessão aberta caindo com o motivo, a regra ligada pelo painel com a lista e desligada no fim).

## 5. Tipos e acessos (etapa 3)

- **Uma aba só**: as antigas abas Tipos de parceiro e Acessos externos viraram **Tipos e acessos**, com duas partes dentro: **Tipos de parceiro** (`/app/parties/types`; quem abre a Equipe Externa lê, só o administrador cria e altera) e **Perfis de login e telas** (`/app/parties/access`, só o administrador, com os modos de sempre **Por tipo ou perfil** e **Por tela**, comparar e copiar). Os endereços e os painéis não mudaram. Na lista da Equipe Externa, o botão **Tipos e acessos** leva para lá.
- **Tipo e perfil, coisas diferentes** (R6): o tipo diz o que a empresa é; o perfil de login diz as telas que os logins dela abrem. A lista de tipos ganhou a coluna **Perfil de login**: "Perfil próprio do tipo" (Trading, Factory, Supplier, GP e os criados no painel), "Perfil do papel X" (os tipos de antes, como Agência e Despachante) ou "Sem login" (tipo sem classe de login), com o atalho "Configurar telas" para o administrador. A ligação não mudou (cada tipo usa o perfil de sempre): deixar um tipo usar o perfil de outro é decisão futura do dono, quando ele trouxer os tipos novos.
- **Tabela de Tipos de parceiro, uma informação por coluna** (dono, 06/12/2026): na tabela padrão (`Table`, sem a busca e a paginação dela, porque a tela tem a busca própria), nas colunas **Tipo** (fixo na rolagem) · **Chave** · **Origem** (do sistema ou criado) · **Descrição** ("—" quando vazia) · Situação · Login permitido · Parceiros · **Perfil de login** (só o texto); "Configurar telas" virou o ícone de abrir na coluna de ações, ao lado do menu ⋯ (`data-partner-type-access`, administrador).
- **Peças**: `src/app/app/parties/_components/parties-header.tsx` (abas e subabas), a coluna em `src/app/app/parties/types/page.tsx` e os textos em `src/i18n/modules/external-team.ts`.
- **Testes**: `tests/e2e/external-team.spec.ts` (a aba única, o perfil de cada tipo e os dois modos) e os testes das abas atualizados (`team-partners-area`, `customers-registry`, `partner-access`, `partner-access-panels`).

## 6. Clientes com telas próprias (etapa 4)

Cadastros → Clientes passou a ter as telas do cliente, sem passar por Parceiros. A permissão é a de sempre (quem abre Parceiros: administrador, Comprador, Catálogo e diretorias).

| Tela                                         | Endereço                   | Antes                            |
| -------------------------------------------- | -------------------------- | -------------------------------- |
| Lista                                        | `/app/customers`           | igual                            |
| Ficha (conta, logins, pedidos)               | `/app/customers/<id>`      | igual                            |
| **Novo cliente**                             | `/app/customers/new`       | `/app/parties/new?type=customer` |
| **Cadastro** (edição, RCA, quadro de acesso) | `/app/customers/<id>/edit` | `/app/parties/<id>`              |

- **Endereços de antes**: `/app/parties/<id>` de um cliente e `/app/parties/new?type=customer` levam para as telas novas, com os parâmetros (avisos, erros, RCA). Notificações, a Auditoria e links salvos continuam abrindo. O cadastro de quem não é cliente segue em `/app/parties/<id>` (e o endereço de cliente com um parceiro volta para lá).
- **Gravar**: salvar o cadastro, o RCA e gerar login voltam para o cadastro em Clientes.
- **Logins do cliente**: na ficha (aba de informações), com Desativar e Reativar para o administrador (a mesma regra da Equipe Externa, R7); gerar login, só o administrador (R5). Desde 06/12/2026 (dono), só no Editar, aba Acesso; a ficha mostra a lista para consulta (seção 6.1).
- **Acessos dos clientes** (só o administrador): o botão na lista leva ao perfil de telas dos logins de cliente (Tipos e acessos → Perfis de login e telas, perfil Cliente).
- **Menu**: o cadastro e o novo cliente acendem Cadastros → Clientes (antes, o cadastro acendia Equipe Acessos e Parceiros).
- **Dados de cada cliente**: o login de cliente continua vendo só o que é dele (as solicitações e os pedidos do próprio login, nem os de outros logins da mesma empresa: `canViewRequest` e `canViewOrder` em `src/lib/auth/permissions.ts`); nada mudou nessa regra.
- **Peças**: o cadastro e o novo cadastro saíram das páginas para `src/app/app/parties/_record/party-record.tsx` e `new-party.tsx`, chamados pelas páginas de Parceiros e de Clientes; os endereços em `src/lib/customer-routes.ts`.
- **Testes**: `tests/e2e/customer-screens.spec.ts` (novo cliente, cadastro e login em Clientes, endereços de antes, Acessos dos clientes, desativar e reativar na ficha; quem não é administrador sem esses botões) e os testes que criavam cliente pelo endereço de antes, atualizados.

### 6.1 Ficha em abas e logins só no Editar (dono, 06/12/2026; vale por cima)

Decisões do dono (06/12/2026): "Ficha do cliente e do parceiro em abas, com um Salvar fixo no pé" e "Login do cliente: fica na página Editar".

- **Abas do cadastro** (`/app/parties/<id>` e `/app/customers/<id>/edit`, o mesmo `src/app/app/parties/_record/party-record.tsx`), com o `TabBar` da ficha do produto e só as abas do tipo:

  | Aba                              | Para quem                                                                           | O que tem                                                                                                                   |
  | -------------------------------- | ----------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
  | Cadastro                         | todos                                                                               | tipo, nome, país, e-mail, telefone, CNPJ, RCA (cliente), observação e Ativo                                                 |
  | Acesso                           | todos                                                                               | logins do cadastro, gerar login, desativar e reativar, alterar o e-mail do login (`#access`)                                |
  | Modalidade                       | cliente                                                                             | modalidade de operação e RADAR                                                                                              |
  | Sourcing (e banco)               | todos                                                                               | cidade, contato, endereço, WeChat; nº da loja e banco para quem pode ser o fornecedor do pedido                             |
  | Prazos e pagamento               | Fornecedor, Trading, Supplier e Factory, para o administrador ou quem abre Finanças | início da produção e fatura (administrador) e condição de pagamento (grava só o administrador; para os outros, só consulta) |
  | Grupo de produto                 | os mesmos quatro tipos, para a Wellmix                                              | as famílias atendidas (docs/PARTNER_FAMILIES.md)                                                                            |
  | Visitas, Produtos, Certificações | pelos quadros do tipo (`partyQuadros`)                                              | como antes                                                                                                                  |

- **Um Salvar**: os campos das abas Cadastro, Modalidade, Sourcing, Prazos e pagamento e Grupo de produto são um formulário só (`party-record-form`), gravado pela barra fixa no pé (`data-party-save-bar`), com o `TabInvalidOpener` das Configurações. A ação `savePartyRecordAction` (`src/app/app/actions/party-record.ts`) lê e confere tudo antes de gravar (a soma da condição dá 100%), grava só o que veio e o que mudou, com as regras de acesso das ações de cada quadro, e volta com `?saved=record`. A leitura e a gravação são as mesmas das ações antigas (`src/lib/services/party-record-save.ts`, usado por `savePartyAction`, `updatePartyExtraAction` e `saveSupplierTermsAction`, que continuam).
- **Botões próprios**: gerar, desativar e reativar o login, alterar o e-mail do login, "Trazer a lista do Sankhya" (RCA), "Atualizar do Sankhya" (famílias), a busca dos produtos e as certificações seguem com o botão deles, dentro da aba.
- **Logins só no Editar**: a aba Informações da ficha do cliente e do fornecedor (`/app/customers/<id>?tab=info` e `/app/suppliers/<id>?tab=info`, `src/app/app/_party-accounts/detail.tsx`) mostra a lista dos logins só para consulta, com "Gerenciar logins no Editar", que abre a aba Acesso do cadastro (`/app/customers/<id>/edit#access` ou `/app/parties/<id>#access`). Desativar, reativar e alterar o e-mail voltam para o cadastro (`backOf` em `src/app/app/actions/access-state.ts` aceita os dois endereços, com a âncora). As ações não mudaram.
- **Cadastro e acesso numa aba; Sourcing e banco lado a lado** (dono, 07/12/2026; vale por cima da tabela): a aba Acesso saiu e os logins ficam na aba **Cadastro e acesso**, um bloco ao lado do outro (o formulário é `contents` e os dois painéis se arrumam na mesma grade; `#access` abre essa aba); na aba Sourcing e banco, os contatos e endereço e os dados bancários são dois blocos lado a lado. Na aba Prazos e pagamento, a condição de pagamento à esquerda e os dois prazos (início da produção e fatura), um embaixo do outro, à direita.
- **Testes**: `tests/e2e/customer-screens.spec.ts` (a lista só de consulta na ficha, o atalho e desativar, reativar e alterar o e-mail no Editar), `partner-order-settings`, `party-families`, `customer-rca`, `access-states`, `external-team` e `party-quadros`, com `openPartyTab` e `savePartyRecord` em `tests/e2e/helpers.ts`.

## 7. Equipe Interna (etapa 5a)

A área ficou com **duas telas**: **Equipe Interna** (`/app/team`, quem abre Equipe: o administrador) e **Equipe Externa** (`/app/parties`). Dentro da Equipe Interna, as seções de sempre: Equipe; **Cargos, áreas e funções** (Cargos, Áreas e Funções e acessos); **Famílias e divisões** (até 03/12/2026, "Linhas e divisões"). Endereços e permissões de sempre.

- **Lista**: uma linha por pessoa, **Nome | Cargo | Área | Função | Responde a | Telas**, com a busca em toda a tabela (o Nome acha também pelo login; o filtro de texto do Nome saiu em 21/12/2026, P3) e um filtro nas outras colunas (opções tiradas dos dados no Cargo, na Área, na Função e no Responde a, com "Sem cargo", "Sem área", "Sem função" e "Sem gestor"), **Buscar em toda a tabela**, Limpar filtros e o "A conferir" da importação. Busca, filtros, ordem e página no servidor (50 por página). Campo vazio: "—".
- **Atalhos de cada linha** (o painel abre pelo endereço, `?panel=…&id=…`; fechar com ✕, Esc ou fora volta à lista como estava: busca, filtros, ordem, página e rolagem):
  - **Nome** → o painel da pessoa (Editar acessos: cargo, nível, área, divisão, responde a, funções e telas). Só o administrador grava; o servidor recusa ciclo no "Responde a".
  - **Cargo** e **Área** → o detalhe (área do cargo, cargos da área, situação), as pessoas ligadas e "Gerenciar telas neste escopo". O cargo e a área não liberam telas sozinhos (D13): o painel diz isso.
  - **Função** (um link por função quando há várias) → o detalhe, as telas e as ações que libera, as pessoas e "Editar telas e ações" (Funções e acessos).
  - **Responde a** → o gestor na hierarquia: a cadeia de reporte até o topo, os subordinados diretos, o aviso de gestor com nível menor que o do subordinado (D5, aviso e não bloqueio), o alerta de ciclo ou de gestor fora da equipe e "Editar o vínculo".
  - **Telas** → quantas telas a pessoa abre ("Todas" no administrador; "Personalizado (N telas)" com ajuste individual), abrindo a Gestão de telas já na pessoa, com os atalhos para o Cargo, a Área e as Funções dela.
- **Ações no alto**: Painel de SLA, **Gestão de telas**, **Cargos, áreas e funções**, **Famílias e divisões** (até 03/12/2026, "Linhas e divisões"), Importar da planilha e **+ Novo usuário** (os dois últimos, do administrador).
- **Gestão de telas** (o painel, `?panel=screens`), no modelo da Equipe Externa, em dois modos:
  - **Por usuário, cargo, área ou função**: escolhidos o escopo e o registro, as telas com **Tela, Situação, Abre, No menu e Origem**. Na pessoa, o acesso efetivo (consulta) e as ações com a função que libera cada uma; na função, a regra (o que ela libera para quem a tem); no cargo e na área, quantas pessoas do escopo abrem cada tela e por quê.
  - **Por tela**: as funções que liberam a tela, cada pessoa (com cargo, área, se abre e a origem) e o resumo por cargo e por área. Tela protegida (Financeiro, Contas a pagar, Conta corrente, Configurações e Equipe) aparece como **Protegida**.
  - **Origem**: Administrador (abre tudo), Início (padrão do portal), Função (as que liberam), Ajuste individual (marcada ou desmarcada) e Lista individual antiga. A conta é a mesma de cada requisição (`src/lib/auth/screen-origin.ts`, sobre `screensFor` e `accessFromFunctions`): o que o painel mostra é o que o menu, as páginas e as Server Actions deixam.
  - **No menu** da equipe interna é só consulta e acompanha "Abre" (R3); nos perfis externos continua editável.
  - **Gravar** continua no painel da pessoa e em Funções e acessos, só o administrador. A prévia de quem ganha e perde antes de salvar uma regra coletiva é a etapa 5b.
- **Endereços antigos com "#"** (o navegador converte ao chegar; `src/lib/team-list.ts`, `legacyTeamHash`): `/app/team#u-<id>` abre o painel da pessoa (depois de salvar na página da pessoa, o "#" só rola até a linha, com o aviso); `/app/team#distribute` vai para Famílias e divisões, na distribuição. As âncoras das abas (`#a-` área, `#p-` cargo, `#l-` linha) e o `#access` dos cadastros continuam rolando até o bloco.
- **"Distribuir agora"** (pedido, cartões de Artes e de importação, quando falta o analista): o link leva a `/app/team?tab=lines#distribute` (antes, `/app/team#distribute` abria a aba Equipe, sem a distribuição) e só aparece para quem abre a Equipe; os demais leem "Peça ao administrador para distribuir" (`src/components/distribute-link.tsx`).
- **Peças**: regras puras em `src/lib/team-list.ts` (filtros, endereço e "#" antigos), `src/lib/team-hierarchy.ts` (cadeia, subordinados e o aviso de nível) e `src/lib/auth/screen-origin.ts` (acesso efetivo com a origem); a tela em `src/app/app/team/page.tsx` com `_components/team-header.tsx`, `team-members.tsx`, `team-panels.tsx`, `screens-panel.tsx` e `legacy-hash.tsx`; o painel da pessoa (`team-access-drawer.tsx`) abre e fecha pelo endereço (History API, que o roteador do Next acompanha); textos em `src/i18n/modules/internal-team.ts` (pt, en e zh). Sem mudança no banco.
- **Testes**: `tests/unit/team-list.test.ts` (filtros, opções, endereço, "#" antigos, cadeia, ciclo e o aviso de nível), `tests/unit/screen-origin.test.ts` (o mesmo cálculo das requisições para vários perfis, administrador, sem função, várias funções, ajuste individual, lista antiga e as ações iguais a `can`), `tests/e2e/internal-team.spec.ts` (colunas, cada atalho, os dois modos da Gestão de telas, várias funções, ajuste individual em tela protegida, campos vazios, filtro e Limpar filtros, administrador com "Todas", "#" antigos, o painel pelo endereço e o Voltar) e os testes da área atualizados (`team-partners-area`, `team-areas`, `team-positions`, `team-access`).

## 8. Prévia de impacto e sugestão do cargo (etapa 5b)

- **Prévia antes de salvar uma função** (R1): em Funções e acessos, "Salvar permissões" primeiro pede ao servidor a prévia, que **não grava nada** (`previewFunctionImpactAction`; regra pura em `src/lib/access-impact.ts`): quem tem a função e o que cada pessoa **ganha ou perde em telas e ações** com a mudança. A conta é a mesma de cada requisição: as outras funções da pessoa, o Início, o ajuste individual e a lista antiga contam; o administrador (inclui o Master) abre e faz tudo e nunca aparece.
  - Alguém afetado: a lista ("Ganha telas…", "Perde telas…", "Ganha ações…", "Perde ações…") com **Confirmar e salvar** e **Fechar e ajustar**; só grava ao confirmar. Mudar uma caixa depois da prévia a descarta.
  - A prévia aparece **no rodapé fixo, junto do botão**, com rolagem própria, e o rodapé diz "Ainda não gravado: confira quem é afetado…"; com a prévia à vista, **Salvar permissões de novo também confirma** (21/12/2026: no fim da lista ela ficava fora da vista e o rodapé seguia em "alterações não salvas", e o dono via o Salvar "sem gravar" nas funções com gente, como a Comprador).
  - Ninguém afetado: grava direto.
  - Prévia indisponível: o aviso e "Salvar mesmo assim".
- **Consultar e gravar**: a prévia e a gravação de regras são do administrador, conferido no servidor (a ação da prévia e a de salvar recusam os demais). A consulta do Gestor ao impacto na própria equipe (D2) entra com o Painel de SLA (etapa 5c).
- **Auditoria**: `team.function_permissions` guarda no "depois" quantas pessoas têm a função (`holders`) e quem ganhou e perdeu o quê (`impact`); o resumo cita os nomes.
- **Cargo sugere Funções e Nível** (D13, "como a importação já faz"): no Editar acessos, escolhido o cargo, aparece a sugestão com as regras da Importar da planilha (`suggestFromPosition`: "Compras" → Comprador, "Comex" → Comex interno, "Coordenador" → nível Coordenador…), com **Aplicar sugestão**, que acrescenta as funções e ajusta o nível no formulário; só vale ao salvar, e some quando a pessoa já tem o sugerido. O painel do cargo mostra o que ele sugere. O cargo continua sem liberar nada sozinho.
- **Funções padrão do cargo editáveis** (dono, 21/12/2026): em Equipe → Cargos, a coluna **Funções padrão** mostra o que cada cargo sugere ("Escolhidas aqui" ou "Pela regra do nome do cargo") e o **Editar** marca as funções ativas (`team_positions.functions`; nulo = a regra pelo nome, `suggestFromPosition`; lista vazia = o cargo não sugere nada). "Usar a regra pelo nome" limpa a escolha. A escolha vale no "Aplicar sugestão" do Editar acessos, no painel do cargo e na Importar da planilha (`suggestForPosition`, `src/lib/team-import.ts`); continua só sugestão: quem já tem o cargo não ganha nem perde nada sozinho. Área não tem funções. Serviço `setTeamPositionFunctions` (`src/lib/services/team-positions.ts`, Auditoria `team.position_functions`), ação `setTeamPositionFunctionsAction`; testes em `tests/unit/team-positions.test.ts` e `tests/e2e/internal-team.spec.ts`.
- **Peças**: `src/lib/access-impact.ts` (`applyFunctionDraft`, `functionImpact`), a ação em `src/app/app/actions/team.ts`, a gravação com o impacto em `src/lib/services/team-functions.ts`, a prévia em `src/app/app/team/_components/function-permissions.tsx`, a sugestão em `team-access-editor.tsx` (dados de `access-payload.ts`) e no painel do cargo (`team-panels.tsx`); textos em `src/i18n/modules/internal-team.ts`. Sem mudança no banco.
- **Testes**: `tests/unit/access-impact.test.ts` (o rascunho como o salvar, sem mudança ninguém aparece, dar e tirar tela com várias funções e ajuste individual, ações, administrador fora), `tests/unit/function-impact-action.test.ts` (só o administrador consulta, a prévia não grava, a Auditoria guarda o impacto), `tests/e2e/team-access.spec.ts` (a prévia da Designer antes de gravar e o confirmar), `tests/e2e/internal-team.spec.ts` (a sugestão do cargo: aparece, aplica, grava e o painel do cargo) e o `saveFunction` dos testes (`tests/e2e/helpers.ts`) que confirma a prévia.

## 9. Painel de SLA: a pessoa inteira, a saúde da árvore e o que o Gestor vê (etapa 5c)

- **A árvore é a do "Responde a"** (como antes): quem vê quem e a ordem da tabela da equipe não mudaram.
- **Cada pessoa com tudo** (R9): a tabela da equipe ganhou **Cargo**, **Função** e **Área**, ao lado do **Nível** e da **Divisão** de antes. Os nomes vêm dos cadastros pelo id (renomear um cargo ou uma área aparece na próxima abertura); campo vazio, "—".
- **Saúde da hierarquia** (só o administrador; `hierarchyIssues` em `src/lib/team-hierarchy.ts`): responde a si mesmo, a quem não existe, a quem saiu (login desativado), faz parte de um ciclo, ou responde a alguém de nível menor (D5, aviso). Cada linha com **Corrigir**, que abre o painel da pessoa na Equipe Interna. Sem problema, o quadro não aparece.
- **Mudanças de acesso na equipe** (R1 e D2, consulta): o Gestor (quem tem alguém abaixo no "Responde a") vê, dos últimos 30 dias, só quem está abaixo dele: a regra de uma função que mudou (com o que cada pessoa ganhou e perdeu, da Auditoria gravada ao salvar, seção 8) e o cadastro da pessoa que mudou. O administrador vê a equipe toda. Gravar continua só com o administrador.
- **Comportamento** (R9): trocar o gestor muda a árvore na próxima abertura e as pendências continuam com a pessoa; sem gestor, a pessoa é topo; pessoa desativada sai da árvore e quem respondia a ela aparece no relatório ("responde a quem saiu") até o administrador corrigir.
- **Peças**: `src/lib/services/sla-panel.ts` (as informações de cada pessoa, `issues` e `accessChanges`), `src/app/app/sla/page.tsx` e os textos em `src/i18n/modules/internal-team.ts`. A Auditoria de `team.function_permissions` passou a guardar também a chave da função. Sem mudança no banco.
- **Testes**: `tests/unit/team-list.test.ts` (o relatório: si mesmo, inexistente, quem saiu, ciclo e nível), `tests/unit/sla-panel.test.ts` (o administrador vê a saúde da árvore e o gestor não; as funções de cada pessoa; o gestor vê as mudanças da própria equipe; quem não tem equipe, nada) e `tests/e2e/internal-team.spec.ts` (o aviso de nível com o Corrigir para o administrador; para a Gestora, a função da Sub e a mudança de acesso, sem o relatório).

## 10. Login da equipe separado de "estar na equipe" (etapa 5d)

Na equipe da Wellmix, o **cadastro na equipe** (`users.active`) e o **login** (`users.loginSuspended`, campo novo) têm estados próprios (D8 e R7). Só entra quem está na equipe **e** com o login ativo; as telas e as ações seguem as permissões de sempre.

| Na equipe | Login    | Entra? | Onde fica                                                              |
| --------- | -------- | ------ | ---------------------------------------------------------------------- |
| Sim       | Ativo    | Sim    | Na árvore do "Responde a", no Painel de SLA e na distribuição          |
| Sim       | Suspenso | Não    | Continua na árvore, no SLA e na distribuição (férias, afastamento)     |
| Saiu      | —        | Não    | Fora da árvore; as pendências foram redistribuídas no "Excluir acesso" |

- **Suspender e reativar o login** (só o administrador; o próprio login, não): na página da pessoa (`/app/team/<id>`), o quadro Login com o estado e o botão, com a confirmação antes de suspender. A sessão aberta cai na próxima página; ao tentar entrar com a senha certa, a pessoa lê "Seu login está desativado. Fale com o administrador do portal." (com a errada, a resposta de sempre). Na lista, o selo **Login suspenso** ao lado do nome. Auditoria `team.login_off` e `team.login_on`.
- **Quem saiu da equipe** (Excluir acesso): o link "Quem saiu da equipe (N)" na lista abre o painel com cada pessoa e **Reativar** (só o administrador): volta com as funções e as telas de antes; o gestor de antes só volta se ainda está na equipe (senão, sem gestor). Auditoria `team.member.reactivate`.
- **Banco**: coluna nova `users.loginSuspended` (booleano; vazio = login ativo), só acrescentada. Publicar no Supabase logo depois do merge (docs/SUPABASE.md, "Publicar o esquema"). Antes de publicar, ler continua funcionando (a coluna vazia vale "ativo"); só suspender um login depende da coluna.
- **Peças**: a regra em `src/lib/access-state.ts` (`accessBlockOf` com o login suspenso), os serviços em `src/lib/services/access-state.ts` (`setTeamLoginActive`, `reactivateTeamMember`, `formerTeamMembers`), as ações em `src/app/app/actions/access-state.ts`, a página da pessoa, a lista e o painel `FormerPanel` (`src/app/app/team/_components/team-panels.tsx`); textos em `src/i18n/modules/internal-team.ts`.
- **Testes**: `tests/unit/access-state.test.ts` (login suspenso não entra e segue na equipe, o motivo só com a senha certa, só o administrador, o próprio login não, parceiro fora; quem saiu volta e o gestor de antes só se ainda está) e `tests/e2e/internal-team.spec.ts` (suspender com a confirmação, o selo na lista, a entrada recusada com o motivo, reativar e entrar; excluir e reativar pelo painel).

## 11. Rascunho do Novo parceiro no banco (etapa 5e)

- **O que muda** (D11): o Novo parceiro (e o Novo cliente, em Cadastros → Clientes) guarda sozinho, a cada pausa da digitação, os campos de texto do cadastro (nome, país, e-mail, telefone, CNPJ e observações) num rascunho **no banco, por login** (tabela nova `form_drafts`, um por login e formulário: `party-new:partner`, `party-new:customer` e `party-new:supplier`). "Rascunho guardado às HH:MM" aparece ao lado do Salvar.
- **Ao voltar** (recarregou, fechou a aba, perdeu a conexão, voltou do atalho "+ Novo tipo"): "Rascunho recuperado (guardado em …)" com **Descartar rascunho**, e o formulário preenchido. Salvar o cadastro apaga o rascunho.
- **Acabou o limite de 5 minutos**: o atalho "+ Novo tipo" passa a guardar no rascunho do banco; o cookie de antes continua lido, para quem estava no meio do caminho.
- **Quem**: quem abre Parceiros (o mesmo de criar o cadastro); cada login só lê e apaga o próprio rascunho. Senha e campos de arquivo nunca entram.
- **Banco**: tabela nova `form_drafts` (`userId`, `form`, `payload`), só acrescentada; publicar no Supabase logo depois do merge. Os resets de dados de teste apagam os rascunhos.
- **O documento** (a outra metade da D11): `docs/FLOW_MENU.md` traz a área em duas telas (Equipe Interna e Equipe Externa) e as seções novas; este documento é o registro das etapas.
- **Peças**: `src/lib/services/form-drafts.ts`, `src/app/app/actions/form-drafts.ts`, `src/components/form-draft-autosave.tsx`, o formulário (`src/components/party-form.tsx`) e a página (`src/app/app/parties/_record/new-party.tsx`); textos em `src/i18n/modules/internal-team.ts`.
- **Testes**: `tests/unit/form-drafts.test.ts` (só os campos do cadastro, cada login o dele, vazio apaga, quem não abre Parceiros não grava, Descartar e salvar limpam) e `tests/e2e/party-draft.spec.ts` (digitar, recarregar e recuperar, descartar e salvar).

## 12. Alterar e-mail do login (dono, 20/11/2026)

Pedido do dono (20/11/2026): um login de cliente foi criado pelo balão "Quem pode agir" (docs/ORDER_LEVEL_LISTS.md, seção 10) com o e-mail do contato digitado errado ("gabrial" no lugar de "gabriela"). A cliente não entrava, e o portal não tinha como corrigir o e-mail sem desativar o login e criar outro.

- **Onde**: na ficha do cliente ou do fornecedor, aba Informações, lista de logins (`/app/customers/<id>?tab=info` e `/app/suppliers/<id>?tab=info`). Ao lado de "Desativar", o "Alterar e-mail" abre o campo com o login de hoje. "Salvar o novo e-mail" pede confirmação.
- **Onde, desde 06/12/2026 (dono; vale por cima)**: os logins só se gerenciam no Editar. O "Alterar e-mail" fica no cadastro, aba Acesso (`/app/customers/<id>/edit#access` e `/app/parties/<id>#access`), na lista de logins, ao lado de "Desativar", com a mesma ação e a conta do Supabase Auth trocando junto. A aba Informações da ficha mostra os logins só para consulta, com o atalho "Gerenciar logins no Editar" (seção 6.1).
- **Quem**: só o administrador, como gerar e desativar login (R5 e R7). Só logins de cliente ou parceiro. Os da equipe ficam pela Equipe Interna.
- **O que muda**: só o e-mail (ou o nome de usuário) com que o login entra. Continuam iguais o cadastro, o papel, as telas, a senha, a troca no 1º acesso e as encomendas em que ele é o login com acesso. O login antigo deixa de entrar.
- **Regras**:
  - o login novo tem de ser válido (e-mail ou nome de usuário);
  - tem de ser diferente do de hoje ("Esse já é o login de hoje.");
  - não pode ser de outro login ("Este e-mail já tem acesso ao portal").
- **Supabase**: a conta do Auth é achada pelo e-mail antigo e troca para o novo, já confirmado, com a mesma senha. Se a linha do portal não gravar, a conta volta ao e-mail antigo. Login que nunca teve conta no Auth ganha uma conta com o e-mail novo, e a senha se define pelo "Esqueci minha senha".
- **Auditoria**: `user.email`, com o antes e o depois.
- **Peças**:
  - `changeLoginEmail` (`src/lib/services/access-state.ts`);
  - `supabaseChangeEmail` e `supabaseUserIdByEmail` (`src/lib/auth/supabase-auth.ts`);
  - `changeLoginEmailAction` (`src/app/app/actions/access-state.ts`);
  - a ficha (`src/app/app/_party-accounts/detail.tsx`) e os textos em `src/i18n/modules/access-state.ts`; desde 06/12/2026, o cadastro (`src/app/app/parties/_record/party-record.tsx`, aba Acesso).
- **Testes**:
  - `tests/unit/login-email.test.ts`: entra com o novo e a mesma senha, e o antigo não; nome de usuário; as recusas; a troca no Auth com respostas simuladas (pelo filtro e por páginas, conta ausente, e-mail de outra conta);
  - `tests/e2e/customer-screens.spec.ts`: no Editar do cliente, aba Acesso (antes, na ficha), alterar o e-mail, entrar com o novo e o antigo dar "Credenciais inválidas".

## 13. Conferência com as planilhas da Wellmix (dono, 04/12/2026)

A Wellmix mandou três planilhas (acessos da equipe, parceiros estrangeiros e despachantes) para conferir o portal. Decisões do dono e o que foi aplicado em produção no mesmo dia (cópias antes da mudança em `backup_team_users_20261204`, `backup_team_pending_20261204`, `backup_parties_20261204` e `backup_settings_20261204`; cada mudança tem o registro na Auditoria):

- **Linhas verdes da planilha de acessos (61 pessoas)**: o portal ficou igual à planilha.
  - 22 logins novos, com senha provisória e troca no primeiro acesso. Entre eles, os 3 que estavam em "Aguardando e-mail". Cargos novos: Supervisor de Vendas, Gerente Adm Comercial, Vendedora, Key Account, Diretor Comercial, Diretora Financeira, Especialista Financeiro, Coordenador Designer e Gerente de Comex. Áreas novas: Logística e Qualidade.
  - Barbara Reis e Amanda Correia passaram para o e-mail `@wellmix.com.br`, com a mesma senha.
  - Douglas e Marcelo ficaram com o nome completo.
- **Quem não está na planilha**: acesso excluído (16 logins), do jeito de "Excluir acesso": o login fica inativo e sai da equipe, e nada é apagado. Dos dois administradores fora da planilha, `contato@belgos.co` fica e `well_wellmix@wellmix.com` teve o acesso excluído (dono, 04/12/2026: o administrador da Wellmix é `well@wellmix.com.br`). Raquel Pereira dos Santos saiu de "Aguardando e-mail".
- **Na planilha, mas não verde**: login suspenso (4), e a pessoa segue na equipe.
- **Comprador cadastra produto** (corrige a decisão de 01/12/2026): a função Comprador ganhou a tela Cadastrar produto, no padrão do código e na função gravada (docs/PRODUCT_REGISTRATION.md, "Quem faz o quê"). Com a tela, a pessoa cadastra (`canRegister`). O pedido da Consulta o Comprador já criava (`purchaseOrder.generate`).
- **Parceiros estrangeiros ativos**: os 163 que estavam como Fornecedor viraram **Supplier/Trading** (`trading`). Dois já eram. Ficaram com envio pendente ao Sankhya (`AD_TIPOFORN` = TRADING), que sai pelo envio diário ou pelo "Enviar agora" de Integração Sankhya → Processos. Até o envio passar, a carga noturna os protege. Três da planilha voltaram para Fornecedor, sem envio ao Sankhya (dono, 04/12/2026): 53615 (a própria Wellmix), 65992 PIPEFY e 61616 CACTUS COMEX. Os 5 que a planilha tem e o portal não (58639, 58737, 58335, 13981, 67762) o dono leva ao técnico do Sankhya; vêm na carga de fornecedores quando estiverem na view.
- **Despachantes** (80 MAFRA, 62030 e 55418 GREEN COAST): tipo **Despachante** (`broker`). A carga do Sankhya passou a achar o cadastro pelo código, sem criar outro Fornecedor (docs/SANKHYA.md, "Fornecedor trocado de tipo no portal").

## 14. Convite de primeiro acesso por e-mail ou link (dono, 15/12/2026)

O quadro **Primeiro acesso** fica no painel lateral que abre ao tocar no nome da pessoa na Equipe Interna (`/app/team?panel=person&id=<id>`) e na página da pessoa (`/app/team/<id>`). Só o administrador vê, para qualquer pessoa da equipe (também a si mesmo), quantas vezes quiser (link vencido, senha esquecida). Tem dois botões, cada um com confirmação:

- **Enviar convite por e-mail**: o Supabase manda o e-mail com o link do primeiro acesso. A pessoa abre, define a senha nova na tela de sempre (`/login/reset`) e entra.
- **Gerar link para copiar**: o mesmo link aparece no quadro, com o botão **Copiar**, para o administrador mandar direto à pessoa (WhatsApp, Teams…). Nenhum e-mail sai (`admin/generate_link` do Supabase).

Regras:

- Quem ainda não tem conta no Supabase Auth recebe o **convite** (a conta nasce com ele); quem já tem, o de **definir a senha**, o mesmo do "Esqueci a senha". Os textos dos e-mails são os modelos do Supabase (Authentication → Email Templates: "Invite user" e "Reset password").
- O link é de uso único e vale pelo prazo do Supabase (Authentication → Email: "Email OTP Expiration", padrão de 1 hora). Um link novo, por e-mail ou gerado, substitui o anterior da pessoa.
- O Supabase só devolve a pessoa ao endereço do link (`/login/reset` no domínio em que o administrador estava) se ele estiver na lista dele (Authentication → URL Configuration → Redirect URLs); fora dela, manda para o "Site URL". Por isso o portal leva qualquer página que receba o token no "#" (`access_token` com `type` invite/recovery, ou o erro de link vencido) para `/login/reset` com o mesmo "#" (`src/lib/auth-link.ts`, `AuthLinkRedirect` no layout raiz; caso visto em 15/12/2026: o link caiu no login pedindo a senha).
- Sem convite: login que é nome de usuário (sem e-mail) e login suspenso (no lugar dos botões, o motivo). No modo memória o envio não existe (erro `invite_unavailable`).
- Envios seguidos para o mesmo e-mail o Supabase segura (`invite_rate`); falha do serviço, `invite_failed`.
- Cada envio e cada link gerado ficam na Auditoria (`team.invite` e `team.invite_link`, com o tipo; o link não é gravado).
- Código: `src/lib/services/team-invite.ts` (`sendTeamInvite`, `teamInviteLink`, `inviteBlock`), `supabaseSendInvite` e `supabaseGenerateLink` em `src/lib/auth/supabase-auth.ts`, a ação `teamInviteAction` em `src/app/app/actions/access-state.ts` e o quadro `src/app/app/team/_components/team-invite.tsx` (na página e no `TeamAccessDrawer`).

## 15. Usuário master da equipe externa cria os usuários da empresa (dono, 19/12/2026)

O **primeiro login** criado para um parceiro é o **usuário master** daquela empresa. Ele ganha, no menu da conta (ao lado de "Trocar senha"), o item **Usuários da empresa** (`/app/company-users`), com a lista dos logins da empresa (Nome, Login, Tipo, Situação, Acessos, Criado em) e o quadro **Novo usuário** (nome, login por e-mail ou nome de usuário, senha provisória sugerida e idioma). Criado o usuário, a tela mostra o login e a senha para o master passar à pessoa, que troca a senha no primeiro acesso.

Regras:

- **Nasce com os acessos do master, menos criar usuários**: o login novo fica preso ao mesmo cadastro, com o papel do tipo da empresa. Abre as mesmas telas (o perfil de login do tipo, seção 5) e vê os mesmos dados da empresa. Só o master (e a Wellmix, como sempre) cria usuários: o login criado não vê o item do menu, o endereço dá "não encontrado" e a ação é recusada.
- **O master define o que cada pessoa vê e faz** (dono, 02/01/2027): na coluna **Acessos**, o botão abre a lista das telas da empresa, para marcar as que a pessoa abre, e a escolha entre **Vê e faz** e **Só consulta**.
  - A pessoa nunca abre uma tela que a empresa não tem. O Início não fecha. Fica gravado o que foi fechado (`users.screenExceptions.removed`); tela nova da empresa nasce aberta.
  - **Só consulta** (`users.viewOnly`): abre, lê e baixa, com um aviso no alto do portal e os botões travados. O servidor recusa toda gravação em `requireUser`; valem só ler a conversa, marcar como lido, ver o vídeo e trocar a própria senha. Abrir ou baixar não conclui o passo da empresa. Na agência, quem só consulta perde a autorização de validar.
  - O usuário novo nasce com os acessos do master, e vale na próxima página. O próprio master nunca fica limitado. Auditoria `user.company_access`.
  - Serviço `setCompanyLoginAccess`; testes `tests/unit/company-team.test.ts`, `tests/unit/view-only.test.ts` e `tests/e2e/company-users.spec.ts`.
- **Quem é o master**: o login mais antigo do cadastro, pela data de criação (`masterOf`, `src/lib/company-team.ts`), também o que o portal criou sozinho para o Supplier (`autoSupplierLogin`). Quem é o master não é gravado.
- **Quem valida na agência** (dono, 30/12/2026): só nas agências, a coluna "Valida arte e foto", em que o master autoriza outros logins a validar o trabalho do time (`users.artValidator`, `setArtValidator`; docs/AGENCY_POOL.md, "O time da agência valida").
- **Master desativado**: ninguém da empresa cria usuários; a vez não passa sozinha para o segundo login. A Wellmix cria os logins (Equipe Externa) ou reativa o master.
- **Só parceiros**: o login de cliente não tem o item (os clientes saíram de Parceiros; decisão futura do dono). A equipe Wellmix e a visão por perfil também não.
- **O master gerencia o time dele** (correção do dono, 19/12/2026): na coluna **Gerenciar** de cada usuário, ele **desativa** (com confirmação; o usuário deixa de entrar e a sessão cai), **reativa** e **troca o login** (e-mail ou nome de usuário; a senha continua). Só os outros logins do cadastro dele: nunca o próprio (para não se trancar fora) nem o de outra empresa (`assertManagesLogin` em `src/lib/services/access-state.ts`, sobre o `setPartnerLoginActive` e o `changeLoginEmail` do administrador; Auditoria `user.deactivate`, `user.activate` e `user.email` com o master como autor). Também dá uma **senha provisória nova** ("Nova senha", com a senha sugerida e a confirmação; dono, 19/12/2026): a senha de hoje deixa de valer, a sessão aberta cai, a tela mostra o login e a senha para o master passar à pessoa e ela troca no próximo acesso (`resetCompanyLoginPassword` em `src/lib/services/company-team.ts`, `supabaseAdminSetPassword`; Auditoria `user.password_reset`). Só o master, só para os outros logins da empresa dele.
- **Go-live**: o endereço fica aberto em qualquer fase (`ROLLOUT_ALWAYS`), como "Trocar senha".
- A criação fica na Auditoria (`user.create`, com o master como autor).
- **Peças**: `src/lib/services/company-team.ts` (`masterParty`, `isCompanyMaster`, `companyLogins`, `createCompanyLogin`, sobre o `createPortalLogin`), a ação `createCompanyLoginAction` (`src/app/app/actions/company-team.ts`), a tela `src/app/app/company-users/page.tsx`, o formulário `src/components/company-user-form.tsx`, o link no layout (`data-company-users-link`) e os textos em `src/i18n/modules/company-users.ts`.
- **Testes**: `tests/unit/company-team.test.ts` e `tests/e2e/company-users.spec.ts`.

## 16. Senha definida pelo administrador (dono, 21/12/2026)

Pedido do dono: "no portal seja possível o admin trocar a senha e já escrevê-la em /app/team, de um usuário qualquer do time interno".

- Onde: em Equipe Interna (`/app/team`), no painel lateral da pessoa (`?panel=person&id=…`) e na página dela (`/app/team/<id>`), o quadro **Senha**, logo abaixo do "Primeiro acesso" (seção 14). Só o administrador vê o quadro.
- O administrador escreve a senha nova (mínimo de 8 caracteres, com "Mostrar"), marca ou não **"Pedir a troca no próximo acesso"** (desmarcado de saída: a senha escrita fica valendo) e clica em **Gravar senha** (com confirmação).
- A senha já vale: no Supabase, pela conta do Supabase Auth (`supabaseAdminSetPassword`; a conta é criada se a pessoa ainda não tinha); a anterior deixa de valer e as sessões abertas da pessoa caem (`forgetUserSessions`).
- Vale para qualquer login ativo da equipe interna (administrador ou operador), também o suspenso (a senha muda, o login segue suspenso). O próprio login fica de fora: a senha de quem vê é em "Trocar senha", no menu da conta.
- Fica na Auditoria (`user.password_reset`, sem a senha).
- Código: `src/lib/services/team-password.ts` (`setTeamMemberPassword`), ação `teamPasswordAction` (`src/app/app/actions/access-state.ts`), quadro `src/app/app/team/_components/team-password.tsx`; teste `tests/unit/team-password.test.ts`.

## 17. Telas e links: uma caixa por link do menu (dono, 23/12/2026)

Pedido do dono: em `/app/team?tab=functions`, "não conseguimos ver, marcar ou desmarcar todas as Telas e links efetivamente do portal". O menu da Wellmix tinha 66 links e a tela, 35 caixas: "Pedidos" abria sete links, "Produção" dez, "Produtos" nove.

- **Uma caixa por link**, na ordem, no bloco e com o nome do menu (`MENU_LINK_GROUPS`, `src/lib/auth/menu-links.ts`). O que não está no menu hoje (Sourcing, Revisão, Pós-venda, Histórico, Marketing) diz "fora do menu hoje"; TS e Venda, "abre pelo botão + Adicionar"; Condições de pagamento e Integração Sankhya aparecem travadas (só o administrador abre).
- **O que se grava**: as telas (`screens`, como antes) e os links desmarcados dentro delas (`linksOff`, em `settings.teamFunctions`). Nada muda para ninguém até o administrador desmarcar; link novo nasce aberto para quem tem a tela dele. Sem nenhum link marcado, a tela sai da função.
- **O link desmarcado** some do menu, das Pendências e dos atalhos (`linkInPhase`), e o endereço dele recusa (`requireScreen`, pelo `x-wm-path`). Com mais de uma função, basta uma abrir. As Server Actions seguem conferindo a tela e a ação, não o link. A página de um pedido (`/app/orders/<id>`) é de todos os links de "Pedidos".
- **Por pessoa** (Editar acessos), em Gestão de telas, no painel da função e na coluna Telas (dono, 29/12/2026): a mesma lista de links. Até então a pessoa ainda via o catálogo antigo, por tela. O Personalizado marca ou desmarca link a link; `users.screenExceptions` guarda a tela inteira quando todos os links dela foram marcados (ou nenhum sobrou) e, senão, a chave do link (`orders/contract`): `markExceptionsOf`, `packExceptions` e `personLinksOff` em `menu-links.ts`, `linkAccessOf` em `screen-origin.ts`.
- **Financeiro**: Fluxo de caixa e Painel do dono pediam as telas Financeiro e Painéis juntas; agora só a do Financeiro, como o menu.
- **Funções iguais**: a tela avisa quando a função tem as mesmas telas e ações de outra. O Assistente de compras copia o Analista (docs/INQUIRY_ORDER.md, 18.3) até ter acesso próprio; antes, salvar qualquer função congelava essa cópia (`FunctionDef.follows`, `writeDefs`).
- **Link novo no menu** precisa da caixa em `MENU_LINK_GROUPS`: o teste `tests/unit/menu-links.test.ts` reprova o que faltar.

## 18. Ações que faltavam em Funções e acessos (dono, 23/12/2026)

Quatro atos eram de qualquer pessoa da equipe com a tela (ou de função fixa no código) e ganharam a caixa em "Ações". O dono pediu que nascessem marcadas para quem já podia.

| Ação                                         | Chave                    | Nasce com quem                              |
| -------------------------------------------- | ------------------------ | ------------------------------------------- |
| Validar a inspeção e os dados de embarque    | `inspection.validate`    | tem a tela Pedidos (`orders`)               |
| Autorizar a postergação da agência           | `agencyExtension.decide` | tem a tela Pedidos (`orders`)               |
| Montar e enviar a Solicitação de Container   | `freightBooking.manage`  | tem a tela Produção (`production`)          |
| Cadastrar produto (iniciar a trava e gravar) | `product.register`       | Analista de compras e Assistente de compras |

- **Função gravada antes**: vale a tela que ela tem gravada (`ACTION_FROM_SCREEN`), não o padrão do código, até o administrador salvar a função.
- **Sem a ação**: os botões somem e o servidor recusa. Na Solicitação de Container, enviar e cancelar; validar a resposta do agente segue a regra do passo Booking.
- **Pendências**: a da Solicitação de Container vai para quem tem a ação. As da inspeção e dos dados de embarque seguem com quem as recebia e agora pedem também a ação (`Task.needs`). A de Cadastrar produto segue a tela.
- **Cadastrar produto**: quem cadastra fica com a Pre-order, e criar o pedido continua só com Compras (docs/INQUIRY_ORDER.md, 18.3 e 18.4). O administrador só inicia o cadastro com a função de compras, como antes.
- **O GP** continua validando a inspeção dos books dele, sem depender da função.
- A aprovação das fotos da amostra (`sample_review`) continua com a regra do item, sem caixa própria.
- Teste: `tests/unit/screen-actions.test.ts`.
