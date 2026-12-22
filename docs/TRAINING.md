# Treinamento do Portal

## A regra que vale hoje

- Treinamento do Portal (capelo na barra vermelha entre o seletor de idiomas e as mensagens, mesmo estilo dos ícones; página `/app/training` só com o título, aberta a todo login, da equipe e de fora, sem controle de telas; PT, EN e ZH). Vídeos, quizzes e provas por login ficam para depois. Treinamento do Fornecedor em prévia (dono, 07/12/2026, seção 5): os 12 módulos em vídeo, com prática e quiz, em português e em chinês, num iframe da página, só para os administradores e os logins do Well (`canSeeTrainingPreview`) até o dono liberar; arquivos no bucket privado `training` do Supabase Storage, servidos pela rota `/app/training/<curso>/<língua>/<arquivo>` e subidos por `scripts/training-upload.mjs`. Curso de cada login e acompanhamento (dono, 15/12/2026, seção 7): o curso pelo papel e pelas telas (Equipe com Book ou Consulta, Cadastrar produto, Fornecedor, Despachante; administrador todos), cursos a mais por pessoa ou perfil liberados pelos administradores e pelo Well no painel (`settings` `training.grants`), a chave `trainingReleased` (padrão Não: só administradores e Well até liberar), o andamento gravado pelo player na rota `/api/training/progress` (tabela `training_progress`, limites de tempo e das 2 tentativas da prova final no servidor, nada na visão por perfil) e o painel `/app/training/panel` com números, pessoas, detalhes por módulo e CSV (`src/lib/training.ts`, `src/lib/training-progress.ts`, `src/lib/training-panel.ts`, `src/lib/services/training.ts`). Portal de treinamento (dono, 10/12/2026, seção 6): o quadro abre a entrada `inicio` com o mapa das trilhas e os cursos (Equipe do Book à Consulta, Cadastrar produto, Fornecedor pt/zh, Despachante), gerada por `treinamentos/_pipeline/portal_treinamento.py` e subida inteira por `training-upload.mjs --tree`. Quiz do módulo só para praticar e prova final com nota, 3 tentativas e aviso ao Well na reprovação (dono, 15/12/2026, seção 7.7). Boas-vindas ao portal (dono, 15/12/2026, seção 7.6): o curso `boas-vindas` (pt/zh, um módulo e o quiz final) é de todo login, também do cliente, e vem primeiro. Usuários da empresa (dono, 19/12/2026, seção 7.13): o curso `usuarios-empresa` (pt/zh, um módulo) ensina a criar e cuidar dos acessos do time e é só do usuário master de cada empresa parceira (`TRAINING_MASTER_COURSE`, `master` nas regras de curso), fora da liberação a mais. Telas liberadas pelo treinamento (dono, 20/12/2026, seção 8): com a chave `trainingGate` (e o `trainingReleased`), quem não é administrador nem do Well só abre a tela do menu com o curso dela concluído (boas-vindas em toda tela, mais o curso próprio pelo `TRAINING_GATE_PATHS`, `src/lib/training-gate.ts`); o item travado fica com o cadeado e leva ao curso, e o endereço direto cai no Treinamento (`requireScreen`).

<!-- fim da regra -->

Pedido do dono (16/11/2026): uma tela "Treinamento do Portal", aberta pelo ícone de capelo na barra vermelha do alto. A finalidade é oferecer, mais adiante, vídeos, quizzes e provas, para cada pessoa fazer o treinamento com o próprio login. Nesta etapa entram só a página vazia e o acesso pela barra.

## 1. O que tem hoje

- **Ícone na barra vermelha**:
  - um capelo, entre o seletor de idiomas (PT, EN, ZH) e o ícone de mensagens;
  - mesmo tamanho (36 px), cor e espaçamento do ícone de mensagens e do sino: os três usam a mesma classe (`HEADER_ICON` em `src/app/app/layout.tsx`);
  - "Treinamento do Portal" é o texto de ajuda (`title`) e o nome acessível (`aria-label`) do botão;
  - aparece em todos os tamanhos. No celular (abaixo de 768 px), o seletor de idiomas fica no menu (como antes), e o capelo fica na barra, logo antes das mensagens.
- **A página** (`/app/training`):
  - abre dentro do layout do portal (barra vermelha, menu lateral e "Voltar");
  - mostra só o título "Treinamento do Portal". A área de conteúdo fica em branco (`data-training-content`).
- **Idiomas:** o título e o texto do ícone em PT, EN e ZH ("Treinamento do Portal", "Portal Training", "门户培训"), em `src/i18n/modules/training.ts` (`nav.training` e `training.title`).

## 2. Quem abre

- **Todo login:** a equipe Wellmix, os clientes, os fornecedores (Trading, Factory, Supplier, GP e os tipos criados no painel) e os demais parceiros (agências, despachante, armador, transportadora, assessoria de comex, agente de carga, certificadora, jurídico).
- **Só exige estar logado**, como a troca de senha: a página não entra no controle de telas (`src/lib/auth/screens.ts`). Por isso não há caixa para tirar o acesso em Funções e acessos nem em Acessos externos, e as funções gravadas em produção não mudam. Mesmo o Comprador, que tem o Início desligado, abre.
- **Endereço direto:**
  - quem está logado abre `/app/training` direto;
  - sem login, a entrada pede o login (`/login?next=/app/training`) e depois volta ao Treinamento;
  - no primeiro acesso com senha provisória, a troca de senha vem antes, como em toda tela.

## 3. Onde está

- Rota: `src/lib/training.ts` (`TRAINING_PATH`).
- Página: `src/app/app/training/page.tsx`.
- Ícone: `TrainingLink` em `src/app/app/layout.tsx`.
- Textos: `src/i18n/modules/training.ts`.
- Testes:
  - `tests/unit/training.test.ts`: os textos nos três idiomas e a página fora do controle de telas.
  - `tests/e2e/training.spec.ts`: as 16 contas de demonstração, da equipe e de fora, abrem pelo ícone e pelo endereço, cada uma no idioma do próprio login (PT, EN e ZH); o endereço sem login; a troca de idioma; e a barra em 11 tamanhos (desktop, notebook, iPads em pé e deitados e celulares, até 320 px). A barra fica numa faixa só, com 56 px, os ícones do mesmo tamanho, centrados e na ordem idiomas → capelo → mensagens → sino, sem passar da largura da tela.

Sem mudança no banco.

## 4. Fica para depois (próximas etapas)

- Vídeos, quizzes e provas, cada pessoa com o próprio login.
- Para decidir com o dono quando a etapa vier:
  - o que cada perfil precisa fazer;
  - se há treinamento obrigatório (por exemplo, antes de liberar uma tela);
  - como guardar o andamento e as notas de cada login;
  - quem cria e publica o conteúdo.

## 5. Treinamento do Fornecedor em prévia (dono, 07/12/2026)

Pedido do dono: colocar no portal o treinamento em vídeo do fornecedor (o mesmo das páginas publicadas, atualizado para o portal de 07/12/2026) para o Well olhar e dar retorno antes de liberar aos usuários. "Gestor", nas palavras do dono, é o login do Well e os administradores.

- **Onde:** nesta página, abaixo da área de conteúdo (que segue em branco para todos), o quadro "Treinamento do Fornecedor" com o selo de prévia, a troca de língua (Português, ou 中文 com legenda em português; `?lang=pt|zh`, padrão pelo idioma do login), o player num iframe e "Abrir em tela cheia".
- **Quem vê:** os administradores e os logins do Well, a mesma regra da Gestão do projeto (`canSeeTrainingPreview` = `canSeeProjectManagement`, `src/lib/training.ts`). Para os outros logins a página fica como antes, e os arquivos respondem "não encontrado". A visão por perfil do administrador segue o perfil escolhido.
- **O conteúdo:** 12 módulos com vídeo, prática (simulação pelos quadros) e quiz, do convite de book à invoice. O andamento do quiz fica no navegador de quem faz (localStorage, chave `treino:Fornecedor:…`), como no artifact.
- **Arquivos:** no Supabase Storage, bucket privado `training`, em `fornecedor/<pt|zh>/` (a página do player, o guia rápido, `assets/` com os dados, o player e os quadros, e os vídeos 720p). A rota `/app/training/<curso>/<língua>/<arquivo>` (`src/app/app/training/[course]/[lang]/[...path]/route.ts`) confere o login, aceita só curso, língua e nomes conhecidos (`trainingObjectPath`) e repassa o pedaço pedido do vídeo (Range) a partir do Storage (`src/lib/services/training-files.ts`). No modo memória não há arquivo (só a regra de acesso é testada).
- **Atualizar os vídeos:** no ramo dos treinamentos, depois de `empacotar.py --artefato` e `apresentar_fornecedor.py`, rodar `node scripts/training-upload.mjs <pasta do papel> fornecedor <pt|zh>` com `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY`; regrava por cima.
- **Liberar para os usuários:** decisão do dono depois do retorno do Well. É trocar `canSeeTrainingPreview` (por exemplo, por uma chave nas Configurações ou pelo tipo de login: fornecedores e a equipe) e tirar o selo de prévia.
- **Testes:** `tests/unit/training.test.ts` (quem vê e os caminhos aceitos) e `tests/e2e/training.spec.ts` ("Treinamento do Fornecedor em prévia": o administrador vê o player e troca a língua; o comprador e o fornecedor não veem e recebem 404 nos arquivos).

Sem mudança no banco de dados (o bucket é do Storage).

## 6. Portal de treinamento com todos os cursos (dono, 10/12/2026)

Pedido do dono: "vamos ter um portalzinho de treinamento", com os cursos dos usuários do dia a dia da fase 1 do go-live.

- **Entrada.** O quadro da seção 5 passa a abrir a página de entrada (`/app/training/inicio/<pt|zh>/index.html`). Ela tem o mapa das trilhas (que etapas do processo cada curso ensina, com a fase 1 marcada) e um card por curso com os módulos, a duração, o andamento dos quizzes e os botões "Começar" e "Guia rápido". Cada curso tem "Todos os treinamentos" no alto, que volta para a entrada.
- **Cursos.**
  - `equipe`: do Book à Consulta, para o GP e o Comprador.
  - `cadastro`: Cadastrar produto.
  - `fornecedor`: em português e em chinês.
  - `despachante`: Mesa do NCM.
  - Curso ainda sem pacote aparece como "Em produção", sem link.
- **Quem vê.** Continua a mesma regra da prévia: administradores e logins do Well (`canSeeTrainingPreview`), até o dono liberar.
- **Arquivos.** A pasta é gerada no ramo dos treinamentos (`treinamentos/_pipeline/portal_treinamento.py`, catálogo em `treinamentos/_config/portal.json`) com o mesmo desenho do bucket. Ela sai também como `.zip`, para subir em outra plataforma. A subida é `node scripts/training-upload.mjs --tree <pasta>`. A rota e a checagem do login são as da seção 5 (`TRAINING_COURSES` ganhou `inicio`, `equipe`, `cadastro` e `despachante`).

## 7. Curso de cada login, andamento e painel de acompanhamento (dono, 15/12/2026)

Pedido do dono: "cada tipo de usuário e de permissão tenha acesso ao seu curso correspondente, e o Well tb precisa ver em um painel quais são os usuários e quem completou ou não completou o treinamento, notas, tempo que demorou, etc. [...] e pra pessoa poder acessar só a parte dela". E: "usuários com permissão de admin podem ver todos os treinamentos, os demais ficam de acordo com seu papel, mas o Well e outros adms têm que poder adicionar ou liberar mais módulos de treinamento e/ou permissões caso queiram". Pronto para o dono ver antes de ir ao ar (PR de rascunho).

### 7.1 Quem vê qual curso (`src/lib/training.ts`)

| Login                                                                         | Curso pelo papel                                                      |
| ----------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Todo login (equipe, fornecedores, parceiros e clientes)                       | Boas-vindas ao Portal Wellmix (português e chinês), primeiro da lista |
| Administrador                                                                 | Todos                                                                 |
| Equipe Wellmix que abre o Book ou a Consulta (`booking`, `quotes`)            | Equipe: do Book à Consulta                                            |
| Equipe Wellmix que abre o Cadastrar produto (`productRegistration`)           | Cadastrar produto                                                     |
| Fornecedor (Fornecedor, Trading, Supplier, Factory: papel `supplier`)         | Fornecedor (português e chinês)                                       |
| Despachante (`broker`)                                                        | Despachante: Mesa do NCM                                              |
| Usuário master da empresa parceira (o primeiro login do cadastro; seção 7.13) | Usuários da empresa (português e chinês), logo depois das boas-vindas |
| Os outros (cliente, agências, armador…)                                       | Só as boas-vindas, até ganharem um curso a mais                       |

- As telas são as do menu (`screensFor`), então mudar as funções da pessoa muda o curso dela.
- **Cursos a mais** (seção 7.3) somam aos do papel: por pessoa ou por perfil inteiro (papel, como `role:customer`, ou função, como `fn:planner`).
- **Liberação:** Configurações → Acesso e manutenção → "Treinamento liberado para os usuários" (`trainingReleased`, padrão Não). Com Não, só os administradores e os logins do Well veem os cursos (todos, em prévia) e o painel; os outros veem a página em branco, como antes. Com Sim, cada login vê os cursos dele.
- **Visão por perfil** do administrador: mostra os cursos do perfil escolhido, com o aviso de que nada é gravado.
- A rota dos arquivos (`/app/training/<curso>/<língua>/…`) abre só os cursos do login (`canOpenTrainingFiles`); a entrada com todos os cursos (`inicio`) só na prévia. O resto recebe "não encontrado".

### 7.2 A página e o painel

- **`/app/training`:** "Meus cursos", um card por curso com os módulos, a duração, as línguas, a situação (Não começou, Em andamento, Concluído, Reprovado na prova final), a barra de andamento, os módulos concluídos e a nota da prova final. "Começar", "Continuar" ou "Rever" abre o player do curso na própria página (`?course=<curso>&lang=<língua>`), com "Voltar aos cursos" e "Abrir em tela cheia". Para os administradores e o Well, o link "Painel de acompanhamento" no alto e, embaixo, a entrada com todos os cursos (seção 6).
- **`/app/training/panel`** (administradores e Well, fora da visão por perfil):
  - o aviso de liberado ou não;
  - os números: pessoas com curso, concluíram, em andamento, não começaram, reprovados, nota média na prova final, dias até concluir e tempo assistido (médias);
  - a tabela por curso;
  - a tabela de pessoas: uma linha por login e curso, com empresa e papel, origem (pelo papel, liberado a mais ou "fora do perfil hoje", quando a pessoa tem andamento num curso que não tem mais), língua, situação, andamento, módulos concluídos, vídeos vistos, prova final e tentativas, média dos exercícios (só prática), tempo ativo, início, última atividade, concluído em, dias até concluir e os detalhes (cada módulo: parte do vídeo vista, práticas, nota do quiz, aprovado em; cada tentativa da prova final);
  - filtros por curso, situação, quem (equipe Wellmix ou parceiros e clientes) e busca por nome, e-mail ou empresa;
  - "Baixar CSV" com os mesmos filtros (`/app/training/panel/export`).
  - O administrador só aparece na tabela com andamento (ele tem todos os cursos).

### 7.3 Liberar cursos a mais

No painel, o quadro "Liberar cursos a mais":

- a pessoa (lista com busca) ou o perfil (papel ou função) e os cursos marcados;
- "Liberados hoje" lista o que já foi liberado, para mudar os cursos ou tirar tudo (nenhum marcado);
- gravado em `settings`, chave `training.grants` (`{ users: { <id do login>: [cursos] }, profiles: { "role:x" | "fn:y": [cursos] } }`), pela Server Action `saveTrainingGrantAction` (`src/app/app/actions/training.ts`, zod, só administradores e Well, registro em `audit_log` com a ação `training.grants`).

### 7.4 O andamento

O player é a página estática do bucket, dentro do iframe; não tem Server Action. Por isso grava pela rota `/api/training/progress`, no mesmo endereço do portal, com o login da sessão. Exceção à regra das Server Actions: só esta rota, com zod e checagem do login e do curso.

- **Quando o player manda** (`treinamentos/_pipeline/pacote/player.js`, bloco "portal Wellmix", só quando o endereço é `/app/training/<curso>/<língua>/`):
  - ao abrir o módulo, com o roteiro do curso (módulos, duração do vídeo, práticas e nota mínima);
  - a cada 30 s, o tempo ativo (vídeo tocando ou mexendo na tela no último minuto, com a aba à vista) e o ponto mais longe do vídeo;
  - a prática concluída;
  - a nota do quiz do módulo;
  - cada tentativa da prova final.
- **Limites no servidor** (`src/lib/training-progress.ts`): o tempo de cada sinal não passa do tempo real desde o anterior (mais 5 s) nem de 2 min; a prova final guarda cada tentativa uma vez, até 3; o vídeo conta como visto a partir de 90%.
- **Tentativas entre navegadores:** o player lê do servidor as tentativas já feitas e as soma às do navegador, então outro navegador não dá tentativa nova. A tentativa terminada que não chegou ao servidor (rede caiu) é enviada de novo na próxima abertura.
- **Situação do curso:**
  - concluído: aprovado na prova final (no curso sem prova final, como as boas-vindas, todos os módulos concluídos);
  - reprovado: as 3 tentativas sem a nota mínima;
  - andamento: (módulos concluídos + prova final) ÷ (módulos + 1); módulo concluído = quiz do módulo feito, com qualquer nota.
- **Nada é gravado** na visão por perfil, sem login ou num curso que o login não abre.
- **Tabela `training_progress`:** uma linha por login e curso (índice único `userId` + `course`), com o roteiro (`outline`), os módulos (`modules`), as tentativas (`finalAttempts`), a melhor nota, o tempo ativo e as datas.

### 7.5 Testes e publicação

- **Testes:** `tests/unit/training-tracking.test.ts` (regras de curso, liberação, visão por perfil, arquivos, eventos, limites, resumo e painel) e `tests/e2e/training.spec.ts`. O E2E tem o teste "liberado": o fornecedor vê só o curso dele e grava o andamento pela rota; o despachante vê o dele e o cliente só as boas-vindas; o painel mostra quem concluiu; o administrador libera um curso a mais e depois tira; no fim, a liberação volta para Não.
- **Publicação:** a tabela nova vai ao Supabase com a mescla (migração aditiva). O player novo sobe com `scripts/training-upload.mjs --tree` (só os `assets/player.js` mudaram). A chave nasce desligada: nada muda para os usuários até o dono ligar.

### 7.6 Boas-vindas ao portal (dono, 15/12/2026)

- Curso `boas-vindas`, para todo login: o que é o portal, para que serve, o que a pessoa ganha e um passeio pelas telas de todo dia (entrada, Minhas pendências, menu, avisos, mensagens, Treinamento e idioma), com dados de demonstração e sem nada interno (preço, cliente, fornecedor, ERP ou regra).
- Um módulo de cerca de 4 minutos, com o quiz do módulo (3 perguntas, só prática), sem prova final (curso de um módulo só: conclui com o quiz do módulo feito), em português e em chinês (narração em chinês e legenda em português).
- Vem primeiro na lista de cada login e no catálogo (`TRAINING_COURSE_IDS`, `TRAINING_CATALOG`); o andamento conta no painel como os outros cursos.
- Pastas no ramo dos treinamentos: `treinamentos/boas-vindas` e `boas-vindas-zh`, no grupo "Para todos" de `_config/portal.json`; no Storage, `training/boas-vindas/<pt|zh>/`.

### 7.7 Quiz do módulo e prova final (dono, 15/12/2026)

- **Quiz do módulo: só para ensinar.** Não vale nota nem reprova: no fim, o player mostra quantas a pessoa acertou ("4 de 5"), o porquê de cada resposta e o que rever; fazer o quiz conclui o módulo, com qualquer resultado. O painel guarda a média só como informação ("Média dos exercícios (só prática)").
- **Prova final: vale nota e reprova.** O "Quiz final" virou "Prova final" no player. São **3 tentativas** (antes, 2), cada uma com um novo sorteio de 5 perguntas; vale a melhor nota; sem a nota mínima na terceira, a pessoa fica **reprovada** e a prova fecha.
- **Aviso ao Well.** Quando a terceira tentativa reprova, o portal avisa os logins do Well (`PROJECT_MANAGEMENT_EMAILS`; sem login ativo do Well, os administradores), no sino e pelos canais do aviso, com o nome, o curso e a melhor nota, e o link para o painel com os reprovados do curso (`trainingJustFailed`, `warnIfFailed` em `src/lib/services/training.ts`). A pessoa vê na tela que a Wellmix foi avisada.
- **No ramo dos treinamentos:** `TENTATIVAS = 3`, os textos novos (com o chinês em `textos.zh.json`) e o nome "Prova final" nos `dados.js`; `testar_pacote.mjs` confere o quiz do módulo sem nota.

### 7.8 Etiqueta "Extra" e velocidade do vídeo (dono, 15/12/2026)

- O curso liberado a mais (por pessoa ou perfil, seção 7.3), fora do curso do papel, aparece no card da pessoa com a etiqueta **Extra** (`TrainingAccess.extra`, `trainingAccessFor`) e no painel com a mesma etiqueta ao lado de "Liberado a mais". O administrador e o Well veem todos os cursos sem etiqueta.
- O player tem a velocidade do vídeo abaixo das legendas: 1x, 1,25x, 1,5x e 2x (`treinamentos/_pipeline/pacote/player.js`, `velocidades`), lembrada no navegador entre os módulos. O andamento conta pela posição do vídeo, então assistir em 2x conta o vídeo inteiro.
- Primeira liberação a mais em produção (dono, 15/12/2026): o curso Fornecedor para uma Compradora, para ver o lado do fornecedor na consulta, na negociação e na amostragem.

### 7.9 Próxima etapa no fim do quiz e "Rever o curso" (dono, 15/12/2026)

- Todo quiz termina com o botão da próxima etapa (`botaoSeguir` no player): o próximo módulo ("Próximo: Módulo N · …"), "Ir para a prova final" e, no último passo (prova aprovada, reprovada ou fechada, ou o último módulo do curso sem prova), "Voltar aos cursos" (no portal; fora dele, "Voltar ao Módulo 1").
- Curso concluído não mostra "Continuar": no card do portal o botão é "Rever o curso" (status Concluído ou Reprovado), e na página com todos os cursos (prévia dos administradores e do Well) também, com "Curso concluído" no lugar do progresso, quando todos os quizzes dos módulos foram feitos e a prova final foi aprovada ou usou as 3 tentativas.

### 7.10 "Ver como" na visão geral (dono, 15/12/2026)

- Na página do treinamento, o Well e os administradores (quem tem a prévia) ganham o seletor "Ver como", com busca: "Geral: todos os cursos" (o padrão, a visão de sempre), um tipo de usuário (papel, como Fornecedor ou Despachante, ou função da equipe, como Comprador) ou uma pessoa.
- Escolhido o tipo de usuário, a página mostra só os cursos que ele recebe, pela mesma regra do acesso (`trainingCoursesFor`, com os cursos liberados a mais para o papel ou a função e a etiqueta "Extra"); escolhida a pessoa, os cursos dela, com o progresso e o status de cada um ("Cursos de …").
- É só consulta, pelo endereço (`/app/training?como=role:<papel>|fn:<função>|user:<id>`): nada é gravado e o player abre como sempre para quem está vendo. A escolha inválida volta para a visão geral (`trainingViewAs`, `src/lib/services/training.ts`).

### 7.11 Painel de acompanhamento interativo (dono, 16/12/2026)

- `/app/training/panel` ficou interativo, só nesta tela (nada mais mudou): o retrato geral num gráfico de rosca (concluíram, em andamento, não começaram, reprovados) com os números do alto, que filtram as pessoas ao clicar; um card por curso com a barra das situações e a nota média, que filtra pelo curso; "Precisa de atenção" com os reprovados na prova final, quem está em andamento, do mais parado para o menos, com o total de dias sem atividade (sem limite, dono, 16/12/2026; o cartão do curso em andamento mostra o mesmo total) e quem ainda não começou; e as pessoas uma por linha, com busca na hora, Equipe/Parceiros, ordem (última atividade, andamento, nome) e um cartão por curso.
- Clicar no curso da pessoa abre o painel lateral com os números, a linha do tempo módulo a módulo (vídeo visto, prática, quiz e a data de aprovação) e as tentativas da prova final. Os filtros vão para o endereço (`?course=&status=&kind=&q=`) e para o "Baixar CSV".
- O componente é `src/app/app/training/panel/_components/training-board.tsx`; os dados chegam prontos do servidor (`toBoardRow` na página). A liberação de cursos a mais segue igual, no fim da página.

### 7.12 Painel do time para o fornecedor (dono, 18/12/2026)

- O login de fornecedor (Supplier, Trading, Factory, Fornecedor) com a empresa no cadastro (`partyId`) ganha, depois da liberação (`trainingReleased`), o mesmo painel do Well em `/app/training/panel`, com o título "Treinamento do meu time" e só as pessoas da empresa dele: os logins com o mesmo `partyId` (`trainingAccessFor` devolve `panel` e `panelParty`; `trainingPanelScope` filtra as linhas na página e no CSV).
- Sem a liberação de cursos a mais (isso segue dos administradores e do Well), sem o aviso de liberação e sem os botões Equipe/Parceiros; os cards de curso só com os cursos que o time tem. Na página do Treinamento, o botão vira "Treinamento do meu time".
- A visão por perfil continua sem painel e sem gravar. Testes: `tests/unit/training-tracking.test.ts` (regra) e `tests/e2e/training.spec.ts` (o fornecedor vê a linha dele e não a de outra empresa).

### 7.13 Usuários da empresa: curso só do usuário master (dono, 19/12/2026)

Pedido do dono: "atualizar os vídeos de treinamento das equipes externas, para saberem como criar os acessos do time"; e, em seguida, "este módulo só quem precisa ter acesso é o usuário master da empresa".

- Curso `usuarios-empresa`, de um módulo (cerca de 3 minutos), com o quiz do módulo e 5 perguntas no quiz final: o que é o usuário master, criar um usuário (menu da conta → Usuários da empresa → Novo usuário, login e senha provisória para passar à pessoa) e cuidar dos acessos (Desativar, Reativar, Trocar login e Nova senha), como está em docs/EQUIPE_ACESSOS.md, seção 15.
- **Quem vê:** só o usuário master de cada empresa parceira, logo depois das boas-vindas (`TRAINING_MASTER_COURSE`; `trainingRoleCourses`, `trainingCoursesFor` e `trainingAccessFor` recebem `master`, que vem do `isCompanyMaster` na página e do `companyMasterIds` no painel). Os outros logins da empresa, o cliente e a equipe da Wellmix não o veem, e os arquivos respondem "não encontrado". Os administradores e o Well veem, como todos os cursos. Vale a chave `trainingReleased`, como nos outros.
- **Fora da liberação a mais:** o curso não aparece nas caixas do painel (`TRAINING_GRANT_COURSES`) e o que vier gravado com ele é ignorado (`parseTrainingGrants`).
- **Línguas:** português (gravado com o master de uma empresa do Brasil, `despachante@comex.com`) e chinês com legenda em chinês ou em português (o master de uma empresa da China, `supplier.a@china.com`), por causa do idioma pelo país (docs/ARQUITETURA.md).
- **No ramo dos treinamentos:** pastas `treinamentos/usuarios-empresa` e `usuarios-empresa-zh`, ponto de dados `ue-base` (`_demo/preparar-usuarios-empresa.mjs`), o curso no grupo "Parceiros" de `_config/portal.json` e na expressão do `player.js`; no Storage, `training/usuarios-empresa/<pt|zh>/`.
- **Testes:** `tests/unit/training-tracking.test.ts` ("Usuários da empresa: só o master…").

## 8. Telas liberadas pelo treinamento (dono, 20/12/2026)

Pedido do dono: "qualquer usuário do portal (exceto admin) só ganhe acesso às telas e menu lateral daquilo que foi concluído e aprovado no quiz de treinamento. Antes de concluir todo o treinamento, mostramos que para abrir as telas (travadas, imagem de cadeado) do menu, é necessário a conclusão do treinamento".

- **Chave:** Configurações → Acesso e manutenção → Treinamento do Portal → "Telas liberadas pelo treinamento" (`trainingGate`, padrão Não). Só vale com "Treinamento liberado para os usuários" também em Sim (sem o curso à vista, ninguém conseguiria destravar). Desligar devolve tudo como estava: nada gravado muda.
- **Quem é travado:** todo login que não é administrador. Ficam de fora o administrador, os logins do Well (que conduzem o treinamento e veem tudo em prévia) e a visão por perfil.
- **Concluído:** a situação "Concluído" do curso (seção 7.4): aprovado na prova final; no curso sem prova (boas-vindas), todos os módulos feitos. Reprovado nas 3 tentativas continua travado.
- **Qual curso abre qual tela** (`TRAINING_GATE_PATHS`, `src/lib/training-gate.ts`):

  | Curso                             | Telas                                                                |
  | --------------------------------- | -------------------------------------------------------------------- |
  | Boas-vindas (base, todo login)    | Todas as telas do portal: é pedido primeiro em qualquer tela travada |
  | Equipe: do Book à Consulta        | Book (com a Seleção de itens), Consulta e o Overview do Backlog      |
  | Cadastrar produto                 | Cadastrar produto                                                    |
  | Fornecedor                        | Todas as telas do fornecedor                                         |
  | Despachante                       | Mesa do NCM                                                          |
  | Usuários da empresa (só o master) | Usuários da empresa                                                  |

  A tela pede as boas-vindas e, se tiver curso próprio entre os cursos do papel do login, também o dele. O curso liberado a mais (seção 7.3) não trava nada: é para aprender. Tela sem curso próprio (ex.: Pedidos para a equipe) abre com as boas-vindas.

- **Sempre abertas:** o início, o Treinamento, a troca de senha, as Pendências, as mensagens, os avisos, a Gestão do projeto e o Guia (`TRAINING_GATE_ALWAYS`).
- **No menu:** o item travado aparece apagado, com o cadeado, e a dica "Conclua o treinamento X para abrir esta tela"; o clique leva ao Treinamento (`?locked=<curso>`), que explica e tem "Abrir o curso". Com algum curso por concluir, o Treinamento mostra o aviso dos cadeados.
- **Endereço direto:** a guarda das páginas (`requireScreen`) leva ao Treinamento com o aviso, como faz a fase do go-live.
- **Código:** regra em `src/lib/training-gate.ts`; lente por requisição em `getCurrentUser` (`attachTraining`, `trainingGateLensOf` em `src/lib/services/training.ts`, `trainingGateOf` em `src/lib/auth/access-cache.ts`); menu pelo `trainingLockOfLink` (`src/lib/auth/phase.ts`) e o `locked` do `NavItemView` (`src/components/app-nav.tsx`). Teste: `tests/unit/training-gate.test.ts`.
- **Ainda não:** as Pendências, os avisos e as Server Actions não olham o treinamento (a tela travada não abre, mas a pendência aparece e leva ao Treinamento).
