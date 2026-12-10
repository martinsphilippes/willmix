# Treinamento do Portal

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
