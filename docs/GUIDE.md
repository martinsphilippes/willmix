# Guia Wellmix no portal

Pedido do dono (15/12/2026): o Guia Wellmix, o assistente que responde dúvidas do portal, do Treinamento do Portal e da Plataforma Wellmix (feito como artifact do claude.ai), dentro do portal:

- num **balão** no canto de baixo da tela, para os administradores, os logins do Well e a Maria Luiza;
- **dentro do Treinamento** (`/app/training`), para as mesmas pessoas;
- **fechado durante a prova final** de um curso ("não pode ter acesso na hora de a pessoa fazer o quiz final");
- não fica na Gestão do projeto.

Também pedido no mesmo dia: cada resposta tem o botão **"Verificar as fontes"**, além da lista recolhida dentro da resposta.

## 1. Quem usa

`canUseGuide` (`src/lib/guide/index.ts`) libera o Guia para:

- todo administrador;
- os logins do Well, os mesmos da Gestão do projeto: `well@wellmix.com.br` e `well_wellmix@wellmix.com`;
- os e-mails de `GUIDE_EMAILS`, hoje `marialuiza.wensel@wellmix.com.br` (Maria Luiza Wensel Fabricio).

Para abrir a mais gente, acrescente o e-mail em `GUIDE_EMAILS`; o teste `tests/unit/guide.test.ts` confere a lista.

A regra vale sempre pelo login de verdade (`getSessionUser`). Na visão por perfil, o administrador continua com o Guia.

Quem **ensina** o Guia (o "dono" do artifact), com "Está certo", "Corrigir" e as Lições, é só o administrador e os logins do Well (`isGuideOwner`). As lições valem para todos que usam o Guia quando quem ensina liga a opção nas Lições.

O Guia abre com o perfil já escolhido pelo papel do login (`guideProfileOf`): Administrador ou Well, Equipe, Fornecedor ou Despachante. A pessoa pode trocar.

## 2. Onde aparece

- **Balão** (`GuideBubble`, `src/components/guide-bubble.tsx`, no layout do portal). Fica no canto de baixo, à direita, acima das barras fixas de Salvar. Abre um painel com o Guia e com "Abrir em tela cheia". No celular, o painel ocupa a tela. Sai da frente quando o painel de chat está aberto. O Guia carrega na primeira vez que abre e mantém a conversa enquanto a página está aberta.
- **Treinamento**:
  - na lista de cursos, o quadro "Guia Wellmix: tire as suas dúvidas" com o Guia (`GuideTrainingPanel`);
  - no curso aberto, o atalho "Perguntar ao Guia" ao lado de "Abrir em tela cheia", que abre o balão (`GuideOpenButton`).
- **Página própria**: `/app/guide/frame`, aberta pelo "Abrir em tela cheia".

O Guia está em `ROLLOUT_ALWAYS`: aparece em qualquer fase do go-live.

## 3. Prova final: Guia fechado

A página do player de cada curso (servida pelo portal em `/app/training/<curso>/<língua>/…`) ganha um vigia, o `EXAM_WATCH_SCRIPT` de `src/lib/guide/exam-watch.ts`.

**Quando a prova final conta como aberta.** O vigia olha a tela a cada segundo. A prova está aberta quando:

- o player está no módulo da prova (esconde a aba "Vídeo" e mostra o painel do quiz); ou
- o botão "Prova final" está marcado nos módulos.

**Enquanto ela está aberta:**

- **Na tela.** O vigia avisa a página do portal (`postMessage` `wmGuideExam`) a cada segundo. O balão, o painel e o Guia do Treinamento somem e descarregam, e só voltam 4 s depois do último aviso.
- **No servidor.** O vigia avisa a cada 30 s (`POST /api/guide/exam`) e a trava vale 75 s depois do último aviso (`GUIDE_EXAM_LOCK_SECONDS`). Com ela, a IA do Guia recusa as perguntas desse login com `exam_lock` (423), também em outra aba ou na tela cheia. O Guia mostra "O Guia fica fechado enquanto a prova final do Treinamento está aberta".

**Quando ela fecha.** Sair da prova (outro módulo, voltar aos cursos, fechar a aba) solta a trava na hora. Se a aba cair no meio da prova, a trava solta sozinha em 75 s.

A trava só é gravada para quem usa o Guia. O quiz de cada módulo (só prática) não fecha o Guia.

As regras do Guia já mandavam nunca dar a resposta da prova final; isso continua.

## 4. Como funciona

- **A página do Guia.** `src/lib/guide/guia.html` é a mesma página do artifact. `scripts/guide-html.mjs` gera `src/lib/guide/guia-html.ts`. Para atualizar a partir do artifact: `node scripts/guide-html.mjs <index.html do artifact>`.
- **A rota da página.** `/app/guide/frame` serve o Guia com a ponte (`withGuideBridge`, `src/lib/guide/shim.ts`). Para quem não usa o Guia, devolve "não encontrado".
- **A ponte.** Ela responde ao `window.claude.use(…)` do artifact com o login da sessão:
  - **`sample`** (a IA): cada rodada vai a `POST /api/guide/sample`, com a IA das Configurações (`getAiAdapter`; credencial da tela, chave do ambiente ou AI Gateway da Vercel) e o modelo escolhido no Guia (Opus, Sonnet ou Haiku 5.5). A chamada é crua, por `aiMessages` em `src/lib/integrations/ai.ts`. As ferramentas do Guia (`buscar`, `ler`, `guardar_licao`) rodam na página, e a ponte chama a IA de novo com o resultado, até 12 rodadas. As regras do Guia vão com cache (`guideMessages`). No modo memória (testes), a IA devolve um texto de teste; com a IA em modo manual, o Guia avisa `ai_off`.
  - **`db`**: `POST /api/guide/db`. As lições (`licoes/*`) e a configuração (`config/*`) são de todos, e só quem ensina grava. As conversas (`data/users/<login>/*`) são só do próprio login. Tudo fica na tabela `project_docs`, em coleções próprias (`guia-licoes`, `guia-config`, `guia-conv` e `guia-prova` para a trava), sem coluna nova.
  - **`user`**: o id do login e se ele ensina o Guia.
  - O ditado por voz não existe no portal; o microfone do teclado do celular funciona.
- **As rotas são route handlers.** Como no andamento do Treinamento, a página é estática e não chama Server Action. As rotas checam o login, a lista e o zod.
- **A base de conhecimento.** São três arquivos compactados em `src/lib/guide/knowledge` (`docs.json.gz`, `treinamentos.json.gz`, `plataforma.json.gz`), servidos só para quem usa o Guia por `/app/guide/conhecimento/<arquivo>`. `next.config.ts` (`outputFileTracingIncludes`) leva os arquivos para a função na Vercel.
- **Atualizar a base.** As ferramentas estão em `scripts/guide/` (ver `scripts/guide/LEIA-ME.md`):
  - `gerar-docs.mjs` lê a documentação e o código do portal;
  - `treinamentos-para-json.mjs` lê os cursos.

  Depois, compacte com `gzip -9` e grave em `src/lib/guide/knowledge`. A mesma base vai para o artifact.

- **"Abrir o curso".** No portal, o link das fontes do Treinamento leva ao curso no Treinamento do Portal (`/app/training?course=…`), não à página do claude.ai.

## 5. Verificar as fontes

Abaixo de cada resposta do Guia:

- o botão **"Verificar as fontes (N)"** abre o painel "Fontes desta resposta", com a pergunta e cada trecho usado. Cada trecho mostra o tipo (Documentação, Curso, Plataforma…), a origem, o título e o começo do texto, com "Ler o trecho inteiro" (que volta às fontes) e "Abrir o curso" ou "Abrir a Plataforma";
- a resposta que não usou nenhum trecho da base mostra **"Sem fonte da base"**, para a pessoa saber que vale conferir com "Pesquisar a fundo".

O mesmo botão está no artifact do claude.ai (versão 7).

## 6. Testes

- `tests/unit/guide.test.ts`: quem usa e quem ensina, os caminhos do banco, a trava, o vigia na página do player, a junção das mensagens, a ponte e os textos.
- `tests/e2e/guide.spec.ts`:
  - o balão do administrador, a pergunta e "Verificar as fontes";
  - a prova final, que fecha o balão e faz a IA recusar com `exam_lock`;
  - o Guia no Treinamento;
  - o operador fora da lista, que não vê o Guia e recebe 404/403.
